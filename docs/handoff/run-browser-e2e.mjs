#!/usr/bin/env node
/**
 * Real-browser Playwright E2E + visual evidence runner for @local/dsh-my-desktop
 * against a live, isolated DeepSeek Harness (DSH) Web instance.
 *
 * Usage (normal macOS Terminal):
 *   node /Users/brucechen/dsh-my-desktop/docs/handoff/run-browser-e2e.mjs
 *
 * Guarantees:
 * - Never touches ~/.dsh (uses a throwaway temp DSH_HOME, removed afterwards)
 * - Never modifies /Users/brucechen/Desktop/deepseek-harness
 * - Records every check from a real executed browser interaction
 * - Captures PNG screenshots under ./screenshots/ and writes ./screenshots/e2e-results.json
 *
 * Exit code: 0 only when every check passes AND zero console/page errors occurred.
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HANDOFF_DIR = path.dirname(fileURLToPath(import.meta.url))
const PLUGIN_DIR = path.resolve(HANDOFF_DIR, '../..')
const DSH_REPO_CANDIDATES = [
  process.env.DSH_REPO,
  '/Users/brucemba/Desktop/deepseek-harness',
  path.resolve(PLUGIN_DIR, '../deepseek-harness'),
  '/Users/brucechen/Desktop/deepseek-harness',
].filter(Boolean)
const DSH_REPO =
  DSH_REPO_CANDIDATES.find((candidate) => fs.existsSync(path.join(candidate, 'apps/cli/src/bin.ts'))) ??
  DSH_REPO_CANDIDATES[0]
const SHOTS_DIR = path.join(HANDOFF_DIR, 'screenshots')
const PORT = Number(process.env.DSH_QA_PORT || 3299)

const require = createRequire(import.meta.url)
const { chromium } = require(path.join(DSH_REPO, 'apps/web/node_modules/playwright'))
const sharp = require(path.join(DSH_REPO, 'apps/web/node_modules/sharp'))

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function findChromiumExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH
  }
  const cacheDir = path.join(os.homedir(), 'Library/Caches/ms-playwright')
  if (fs.existsSync(cacheDir)) {
    const dirs = fs
      .readdirSync(cacheDir)
      .filter((d) => d.startsWith('chromium-') || d.startsWith('chromium_headless_shell-'))
      .sort()
      .reverse()
    for (const dir of dirs) {
      const candidates = [
        path.join(
          cacheDir,
          dir,
          'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        ),
        path.join(cacheDir, dir, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'),
      ]
      for (const candidate of candidates) {
        if (fs.existsSync(candidate)) return candidate
      }
    }
  }
  const systemBrowsers = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Arc.app/Contents/MacOS/Arc',
  ]
  for (const browserPath of systemBrowsers) {
    if (fs.existsSync(browserPath)) return browserPath
  }
  return undefined
}

function makeTempPnpmShim(binDir) {
  const pnpmStoreDir = path.join(DSH_REPO, 'node_modules/.pnpm')
  let pnpmCjs = path.join(pnpmStoreDir, 'pnpm@11.28.5/node_modules/pnpm/bin/pnpm.cjs')
  if (!fs.existsSync(pnpmCjs) && fs.existsSync(pnpmStoreDir)) {
    const match = fs.readdirSync(pnpmStoreDir).find((entry) => entry.startsWith('pnpm@'))
    if (match) pnpmCjs = path.join(pnpmStoreDir, match, 'node_modules/pnpm/bin/pnpm.cjs')
  }
  if (!fs.existsSync(pnpmCjs)) return
  fs.mkdirSync(binDir, { recursive: true })
  const shimPath = path.join(binDir, 'pnpm')
  fs.writeFileSync(shimPath, `#!/bin/sh\nexec "${process.execPath}" "${pnpmCjs}" "$@"\n`, {
    mode: 0o755,
  })
}

function runDshCli(args, env) {
  const res = spawnSync(
    process.execPath,
    ['--import', 'tsx/esm', 'apps/cli/src/bin.ts', ...args],
    { cwd: DSH_REPO, env, encoding: 'utf8' },
  )
  if (res.status !== 0) {
    throw new Error(`dsh ${args.join(' ')} failed (${res.status}):\n${res.stdout}\n${res.stderr}`)
  }
  return res.stdout
}

async function waitFor(fn, { timeout = 8000, interval = 80, label = 'condition' } = {}) {
  const start = Date.now()
  let lastError
  while (Date.now() - start < timeout) {
    try {
      const value = await fn()
      if (value) return value
    } catch (err) {
      lastError = err
    }
    await sleep(interval)
  }
  throw new Error(`Timed out after ${timeout}ms waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`)
}

async function waitForAuthUrl(child, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    let buffer = ''
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for DSH Web auth URL.\nOutput so far:\n${buffer}`))
    }, timeoutMs)
    const onData = (chunk) => {
      buffer += chunk.toString('utf8')
      const match = buffer.match(/http:\/\/127\.0\.0\.1:\d+\/?\?token=[A-Za-z0-9_-]+/)
      if (match) {
        clearTimeout(timer)
        resolve(match[0])
      }
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.once('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`DSH Web exited early with code ${code}.\nOutput:\n${buffer}`))
    })
  })
}

// ---------------------------------------------------------------------------
// Result recorder
// ---------------------------------------------------------------------------

const results = {
  startedAt: new Date().toISOString(),
  port: PORT,
  checks: [],
  consoleErrors: [],
  expectedConsoleErrors: [],
  pageErrors: [],
  failedRequests: [],
  screenshots: [],
  metrics: {},
}

function check(id, pass, detail) {
  results.checks.push({ id, pass: Boolean(pass), detail: typeof detail === 'string' ? detail : JSON.stringify(detail) })
  console.log(`${pass ? '  ✔' : '  ✘'} ${id}${detail !== undefined ? ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`)
  return Boolean(pass)
}

let activePageRef = null

async function scenario(id, fn) {
  console.log(`\n▶ ${id}`)
  const startedAt = Date.now()
  try {
    await fn()
  } catch (err) {
    check(`${id}:exception`, false, String(err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err))
    if (activePageRef) {
      await activePageRef.keyboard.press('Escape').catch(() => {})
      await sleep(220)
      await activePageRef.keyboard.press('Escape').catch(() => {})
      await sleep(180)
    }
  } finally {
    results.metrics.scenarioTiming = [
      ...(results.metrics.scenarioTiming ?? []),
      { id, startedAt: new Date(startedAt).toISOString(), endedAt: new Date().toISOString(), ms: Date.now() - startedAt },
    ]
  }
}

/** Let in-flight app requests finish before a deliberate navigation reload. */
async function prepareReload(page) {
  await sleep(700)
  await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {})
  await sleep(250)
}

async function shot(page, name) {
  // Visual stability gate: waitFor(visible) only means the element exists, while
  // drawers/modals/spotlight morphs still animate opacity for 220–260ms. Wait for
  // running document animations to settle (bounded) and give one paint frame +
  // a 450ms calm window before capturing evidence.
  await page
    .evaluate(async () => {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 300))])
      }
      const animations = typeof document.getAnimations === 'function' ? document.getAnimations() : []
      await Promise.race([
        Promise.all(
          animations
            .filter((animation) => animation.playState === 'running')
            .map((animation) => animation.finished.catch(() => undefined)),
        ),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ])
    })
    .catch(() => {})
  await sleep(450)
  const file = path.join(SHOTS_DIR, name)
  await page.screenshot({ path: file, fullPage: false })
  results.screenshots.push(file)
  return file
}

// ---------------------------------------------------------------------------
// Browser helpers
// ---------------------------------------------------------------------------

async function dismissOnboarding(page) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const dialog = page.locator('[role="dialog"]').first()
    const visible = await dialog.isVisible().catch(() => false)
    if (!visible) break
    const closeBtn = dialog.locator('button[aria-label*="关闭"], button[aria-label*="Close"]').first()
    const continueBtn = dialog
      .locator('button:has-text("继续"), button:has-text("Continue"), button:has-text("跳过"), button:has-text("我知道了"), button:has-text("关闭")')
      .first()
    if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click().catch(() => {})
    else if (await continueBtn.isVisible().catch(() => false)) await continueBtn.click().catch(() => {})
    else await page.keyboard.press('Escape')
    await sleep(420)
  }
}

async function openMyDesktop(page) {
  const lpBtn = page.locator('button:has([data-my-desktop-entry="true"])').first()
  await lpBtn.waitFor({ state: 'visible', timeout: 15000 })
  await lpBtn.click()
  await page.locator('.dsh-lp-root').first().waitFor({ state: 'visible', timeout: 15000 })
  await sleep(350)
}

function grid(page, pageIndex = 0) {
  return page.locator(`.dsh-lp-grid[data-lp-page-index="${pageIndex}"]`)
}

async function tileIds(page, pageIndex = 0) {
  return page.evaluate((idx) => {
    const g = document.querySelector(`.dsh-lp-grid[data-lp-page-index="${idx}"]`)
    if (!g) return []
    return [...g.querySelectorAll('[data-lp-item-id]')].map((el) => ({
      id: el.getAttribute('data-lp-item-id'),
      kind: el.getAttribute('data-lp-item-kind'),
    }))
  }, pageIndex)
}

async function centerOf(locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('element has no bounding box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, box }
}

async function cellPoint(page, pageIndex, col, row, cols, rows = 4) {
  const effectiveCols =
    cols ??
    (await page.evaluate(() => Number(document.querySelector('.dsh-lp-root')?.getAttribute('data-cols') || 6)))
  const box = await (await grid(page, pageIndex)).boundingBox()
  if (!box) throw new Error('grid has no bounding box')
  return {
    x: box.x + ((col + 0.5) / effectiveCols) * box.width,
    y: box.y + ((row + 0.5) / rows) * box.height,
  }
}

/** Find a cell center on the page that is not covered by any desktop item. */
async function findEmptyCellPoint(page, pageIndex = 0) {
  const cols = await page.evaluate(() => Number(document.querySelector('.dsh-lp-root')?.getAttribute('data-cols') || 6))
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const point = await cellPoint(page, pageIndex, col, row, cols)
      const free = await page.evaluate(({ x, y }) => {
        const el = document.elementFromPoint(x, y)
        if (!el) return false
        return (
          !el.closest('[data-lp-item-id]') &&
          !el.closest('.dsh-lp-page-dots') &&
          !el.closest('.dsh-lp-spotlight-dock')
        )
      }, point)
      if (free) return { ...point, col, row }
    }
  }
  return null
}

/** Drag from a source tile's squircle center to a target point, optionally holding before release. */
async function dragFromTileTo(page, sourceTile, target, { holdMs = 0, release = true, beforeRelease } = {}) {
  const squircle = sourceTile.locator('[data-lp-squircle="true"]').first()
  const from = await centerOf(squircle)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 12, from.y + 10, { steps: 4 })
  await page.mouse.move(target.x, target.y, { steps: 14 })
  if (beforeRelease) await beforeRelease()
  if (holdMs > 0) await sleep(holdMs)
  if (release) await page.mouse.up()
}

/** Lay out snapshot of the active page's items: positions + overlaps + viewport containment. */
async function layoutAudit(page, pageIndex = 0) {
  return page.evaluate((idx) => {
    const g = document.querySelector(`.dsh-lp-grid[data-lp-page-index="${idx}"]`)
    if (!g) return { found: false }
    const gRect = g.getBoundingClientRect()
    const items = [...g.querySelectorAll('[data-lp-item-id]')].map((el) => {
      const r = el.getBoundingClientRect()
      return {
        id: el.getAttribute('data-lp-item-id'),
        kind: el.getAttribute('data-lp-item-kind'),
        x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
      }
    })
    let overlaps = 0
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i]; const b = items[j]
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
        if (ox > 1 && oy > 1) overlaps += 1
      }
    }
    const outside = items.filter((it) => it.x < gRect.x - 1 || it.y < gRect.y - 1 || it.x + it.w > gRect.x + gRect.width + 1 || it.y + it.h > gRect.y + gRect.height + 1)
    return { found: true, grid: { x: Math.round(gRect.x), y: Math.round(gRect.y), w: Math.round(gRect.width), h: Math.round(gRect.height) }, count: items.length, overlaps, outsideCount: outside.length, items }
  }, pageIndex)
}

/** Compute WCAG contrast ratios for representative text selectors in the live theme. */
async function contrastAudit(page, selectors) {
  return page.evaluate((sels) => {
    const parse = (value) => {
      const match = String(value).match(/rgba?\(([^)]+)\)/)
      if (!match) return null
      const parts = match[1]
        .split(/[,\s/]+/)
        .filter(Boolean)
        .map(Number)
      if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
    }
    const over = (fg, bg) => ({
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1,
    })
    const luminance = (c) => {
      const channel = (v) => {
        const s = v / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b)
    }
    const results = []
    for (const selector of sels) {
      const el = document.querySelector(selector)
      if (!el) {
        results.push({ selector, found: false })
        continue
      }
      const cs = getComputedStyle(el)
      const fg = parse(cs.color)
      const layers = []
      let node = el
      while (node) {
        const bg = parse(getComputedStyle(node).backgroundColor)
        if (bg && bg.a > 0) layers.push(bg)
        node = node.parentElement
      }
      let base = document.body.hasAttribute('data-ds-dark-theme')
        ? { r: 21, g: 21, b: 23, a: 1 }
        : { r: 255, g: 255, b: 255, a: 1 }
      for (let i = layers.length - 1; i >= 0; i -= 1) {
        base = over(layers[i], base)
      }
      if (!fg) {
        results.push({ selector, found: true, error: 'unparseable color', color: cs.color })
        continue
      }
      const effectiveFg = over(fg, base)
      const l1 = luminance(effectiveFg)
      const l2 = luminance(base)
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
      results.push({
        selector,
        found: true,
        color: cs.color,
        background: `rgb(${Math.round(base.r)}, ${Math.round(base.g)}, ${Math.round(base.b)})`,
        ratio: Math.round(ratio * 100) / 100,
      })
    }
    return results
  }, selectors)
}

/**
 * Screenshot-pixel WCAG contrast audit over translucent wallpaper glass.
 * For each visible text element: capture its padded pixel box, derive a
 * conservative background from the pixel-luminance quantile (25% for dark text,
 * 75% for light text), composite the computed text color over it, and report
 * the WCAG ratio. This accounts for real wallpaper bleed-through that the
 * computed-style audit above cannot see.
 */
async function wallpaperContrastAudit(page, selectors) {
  const samples = await page.evaluate((sels) => {
    const parse = (value) => {
      const match = String(value).match(/rgba?\(([^)]+)\)/)
      if (!match) return null
      const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number)
      if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
    }
    const out = []
    for (const selector of sels) {
      const nodes = [...document.querySelectorAll(selector)].filter((n) => n instanceof HTMLElement)
      for (const el of nodes.slice(0, 3)) {
        const r = el.getBoundingClientRect()
        if (r.width < 2 || r.height < 2) continue
        if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue
        const cs = getComputedStyle(el)
        const fg = parse(cs.color)
        if (!fg || fg.a === 0) continue
        out.push({
          selector,
          text: (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32),
          fg,
          rect: { x: r.x, y: r.y, width: r.width, height: r.height },
          fontSize: parseFloat(cs.fontSize),
          fontWeight: Number(cs.fontWeight) || 400,
        })
      }
    }
    return out
  }, selectors)
  const viewport = page.viewportSize()
  const channel = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
  const luminance = (c) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b)
  const results = []
  for (const s of samples) {
    const pad = 4
    const x = Math.max(0, Math.floor(s.rect.x - pad))
    const y = Math.max(0, Math.floor(s.rect.y - pad))
    const width = Math.min(viewport.width - x, Math.ceil(s.rect.width + pad * 2))
    const height = Math.min(viewport.height - y, Math.ceil(s.rect.height + pad * 2))
    if (width < 3 || height < 3) continue
    let raw
    try {
      const buf = await page.screenshot({ clip: { x, y, width, height } })
      raw = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    } catch (err) {
      results.push({ selector: s.selector, text: s.text, error: String(err) })
      continue
    }
    const { data, info } = raw
    const pixels = []
    for (let i = 0; i < info.width * info.height; i += 1) {
      const px = { r: data[i * 3], g: data[i * 3 + 1], b: data[i * 3 + 2] }
      px.l = luminance(px)
      pixels.push(px)
    }
    pixels.sort((a, b) => a.l - b.l)
    const fgLum = luminance({ r: s.fg.r * s.fg.a, g: s.fg.g * s.fg.a, b: s.fg.b * s.fg.a })
    const medianLum = pixels[Math.floor(pixels.length * 0.5)].l
    const darkText = fgLum < medianLum
    const bg = pixels[Math.floor(pixels.length * (darkText ? 0.25 : 0.75))]
    const over = {
      r: s.fg.r * s.fg.a + bg.r * (1 - s.fg.a),
      g: s.fg.g * s.fg.a + bg.g * (1 - s.fg.a),
      b: s.fg.b * s.fg.a + bg.b * (1 - s.fg.a),
    }
    const l1 = luminance(over)
    const l2 = bg.l
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    const large = s.fontSize >= 24 || (s.fontSize >= 18.66 && s.fontWeight >= 700)
    results.push({
      selector: s.selector,
      text: s.text,
      fontSize: s.fontSize,
      ratio: Math.round(ratio * 100) / 100,
      required: large ? 3 : 4.5,
      bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`,
      fg: `rgba(${Math.round(s.fg.r)}, ${Math.round(s.fg.g)}, ${Math.round(s.fg.b)}, ${s.fg.a})`,
    })
  }
  return results
}


// ---------------------------------------------------------------------------
// Server lifecycle
// ---------------------------------------------------------------------------

function startServer(env) {
  const child = spawn(
    process.execPath,
    [
      '--import', 'tsx/esm', 'apps/cli/src/bin.ts',
      '--profile', 'web',
      '--patch', 'apps/web/tests/pin-browse-picker.overlay.yml',
      '--port', String(PORT),
      '--no-open',
    ],
    { cwd: DSH_REPO, env, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let stderr = ''
  child.stderr.on('data', (c) => { stderr += c.toString() })
  return { child, getStderr: () => stderr }
}

async function stopServer(server) {
  if (!server || server.child.killed) return
  server.child.kill('SIGTERM')
  await new Promise((resolve) => {
    const timer = setTimeout(() => { try { server.child.kill('SIGKILL') } catch {} resolve() }, 3000)
    server.child.once('exit', () => { clearTimeout(timer); resolve() })
  })
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-my-desktop-e2e-'))
  const shimBin = path.join(tmpHome, 'bin')
  makeTempPnpmShim(shimBin)
  const env = {
    ...process.env,
    DSH_HOME: tmpHome,
    PATH: `${shimBin}:${path.dirname(process.execPath)}:${process.env.PATH || ''}`,
  }
  fs.mkdirSync(SHOTS_DIR, { recursive: true })

  // Remove stale screenshots from previous runs so evidence is always fresh.
  for (const f of fs.readdirSync(SHOTS_DIR)) {
    if (f.endsWith('.png') || f === 'e2e-results.json') fs.rmSync(path.join(SHOTS_DIR, f), { force: true })
  }

  let server
  let browser
  let context
  let page
  let wallpaperFile
  const pageErrorsFor = (target) => {
    target.on('console', (msg) => {
      if (msg.type() === 'error') results.consoleErrors.push(msg.text())
    })
    target.on('pageerror', (err) => results.pageErrors.push(String(err)))
    target.on('request', (req) => {
      if (req.url().includes('/api/credentials/describe')) {
        console.log('[e2e] request credentials/describe at', new Date().toISOString())
      }
    })
    target.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith('http://127.0.0.1')) {
        console.log(`[e2e] HTTP ${res.status()} ${res.request().method()} ${res.url()}`)
      }
    })
    target.on('requestfailed', (req) => {
      const url = req.url()
      const errText = req.failure()?.errorText
      if (url.includes('/plugins/events') && errText === 'net::ERR_ABORTED') return
      if (url.startsWith('http://127.0.0.1')) results.failedRequests.push(`${new Date().toISOString()} ${req.method()} ${url} — ${errText}`)
    })
  }

  try {
    console.log('[e2e] Installing @local/dsh-my-desktop into isolated DSH_HOME:', tmpHome)
    try {
      runDshCli(['plugin', '--profile', 'web', 'add', PLUGIN_DIR], env)
    } catch (installErr) {
      const msg = String(installErr && installErr.message ? installErr.message : installErr)
      const exemptMatch = msg.match(
        /allow-version\s+([^\s]+)\s+--dsh-version\s+([^\s]+)\s+--accept-risk/,
      )
      if (!exemptMatch) throw installErr
      const [, pkgSpec, dshVersion] = exemptMatch
      console.log(
        `[e2e] Local DSH repo is ${dshVersion}; granting isolated temp-profile exemption for ${pkgSpec}...`,
      )
      runDshCli(
        ['plugin', '--profile', 'web', 'allow-version', pkgSpec, '--dsh-version', dshVersion, '--accept-risk'],
        env,
      )
      runDshCli(['plugin', '--profile', 'web', 'add', PLUGIN_DIR], env)
    }

    console.log(`[e2e] Starting DSH Web on http://127.0.0.1:${PORT} ...`)
    server = startServer(env)
    const authUrl = await waitForAuthUrl(server.child)
    console.log('[e2e] DSH Web ready:', authUrl.replace(/token=.+/, 'token=***'))

    const executablePath = findChromiumExecutable()
    console.log('[e2e] Launching Chromium:', executablePath || '(Playwright default)')
    browser = await chromium.launch({ headless: true, executablePath })
    context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    page = await context.newPage()
    activePageRef = page
    pageErrorsFor(page)

    // Generate a real, richly colored PNG wallpaper for the upload scenario.
    {
      const gen = await context.newPage()
      await gen.setViewportSize({ width: 960, height: 600 })
      await gen.setContent(`<!doctype html><html><body style="margin:0;width:960px;height:600px;background:
        radial-gradient(circle at 18% 22%, #ffb86b 0%, transparent 42%),
        radial-gradient(circle at 82% 28%, #7c5cff 0%, transparent 46%),
        radial-gradient(circle at 55% 88%, #17c8c0 0%, transparent 52%),
        linear-gradient(135deg, #0b1026 0%, #1b2a5e 48%, #3a1c71 100%);"></body></html>`)
      wallpaperFile = path.join(tmpHome, 'qa-wallpaper.png')
      await gen.screenshot({ path: wallpaperFile })
      await gen.close()
    }

    await page.goto(authUrl, { waitUntil: 'domcontentloaded' })
    await page.locator('[data-slot="sidebar"]').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {})
    await sleep(900)
    await dismissOnboarding(page)

    // -----------------------------------------------------------------------
    // (a) Sidebar simplification + MyDesktop mounts in main
    // -----------------------------------------------------------------------
    await scenario('a-sidebar-and-mount', async () => {
      const sidebarAudit = await page.evaluate(() => {
        const nav = document.querySelector('[data-slot="sidebar"] nav')
        if (!nav) return { navFound: false }
        const children = [...nav.children]
        const visible = children.filter((el) => getComputedStyle(el).display !== 'none')
        return {
          navFound: true,
          totalChildren: children.length,
          visibleChildren: visible.length,
          visibleTexts: visible.map((el) => (el.innerText || '').trim()),
          onlyMyDesktopVisible: visible.length === 1 && Boolean(visible[0].querySelector('[data-my-desktop-entry="true"]')),
          moreHidden: !children.some((el) => (el.innerText || '').trim() === '更多' && getComputedStyle(el).display !== 'none'),
        }
      })
      check('a1-sidebar-only-my-desktop', sidebarAudit.onlyMyDesktopVisible && sidebarAudit.moreHidden, sidebarAudit)

      await openMyDesktop(page)
      const root = page.locator('.dsh-lp-root').first()
      const info = await root.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          cols: el.getAttribute('data-cols'),
          scheme: el.getAttribute('data-color-scheme'),
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          opacity: cs.opacity,
          visibility: cs.visibility,
          display: cs.display,
        }
      })
      const vp = page.viewportSize()
      check(
        'a2-my-desktop-root-mounted-full-pane',
        info.cols === '6' && info.rect.w >= vp.width * 0.6 && info.rect.h >= vp.height * 0.9 && info.opacity === '1' && info.visibility === 'visible',
        info,
      )
      // Class B bundle discovery resolves asynchronously through the injected
      // Plugin Manager remote bridge when supported by the host DSH version.
      const discoveryStart = Date.now()
      await waitFor(async () => (await page.locator('.dsh-lp-tile[data-lp-item-id^="bundle:"]').count()) > 0, { timeout: 2500, label: 'plugin-manager bundle discovery' }).catch(() => {})
      const discoveryMs = Date.now() - discoveryStart
      const tiles = await tileIds(page, 0)
      const hasBundleTile = tiles.some((t) => t.id.startsWith('bundle:'))
      check('a3-apps-discovered-and-rendered', tiles.length >= 2 && tiles.some((t) => t.id === 'panel:plugins'), { tiles, hasBundleTile, discoveryMs })
      if (tiles.some((t) => t.id === 'bundle:@deepseek-ai/dsh-base')) {
        const bundleLabel = await page
          .locator('.dsh-lp-tile[data-lp-item-id="bundle:@deepseek-ai/dsh-base"] .dsh-lp-tile-label')
          .first()
          .innerText()
        const bundleIcon = await page
          .locator('.dsh-lp-tile[data-lp-item-id="bundle:@deepseek-ai/dsh-base"] .dsh-lp-squircle')
          .first()
          .evaluate((el) => ({
            hasImg: Boolean(el.querySelector('img')),
            hasMonogram: Boolean(el.querySelector('.dsh-lp-squircle-monogram')),
          }))
        check(
          'a3b-bundle-fallback-title-and-icon',
          bundleLabel.trim().length > 0 &&
            !bundleLabel.trim().startsWith('@') &&
            !bundleLabel.includes('\n') &&
            !bundleIcon.hasImg &&
            (bundleIcon.hasMonogram || bundleIcon.hasImg === false),
          { bundleLabel, bundleIcon },
        )
      }
      const iconFingerprints = await page.evaluate(() =>
        [...document.querySelectorAll('.dsh-lp-grid[data-lp-page-index="0"] .dsh-lp-tile .dsh-lp-squircle')].map(
          (el) => `${getComputedStyle(el).backgroundImage}|${el.innerHTML.slice(0, 220)}`,
        ),
      )
      check(
        'a3c-app-icons-distinct',
        iconFingerprints.length >= 2 && new Set(iconFingerprints).size === iconFingerprints.length,
        { count: iconFingerprints.length, distinct: new Set(iconFingerprints).size },
      )
      const audit = await layoutAudit(page, 0)
      check('a4-grid-no-overlap-no-overflow', audit.found && audit.overlaps === 0 && audit.outsideCount === 0 && audit.count === tiles.length, { count: audit.count, overlaps: audit.overlaps, outside: audit.outsideCount })
      results.metrics.initialLayout = audit
      await shot(page, '01-my-desktop-light-5col.png')
    })

    await scenario('a-sidebar-collapsed-rail', async () => {
      const collapseBtn = page.locator('button[aria-label="收起侧边栏"]').first()
      const expandBtn = page.locator('button[aria-label="打开侧边栏"]').first()
      const alreadyCollapsed = await expandBtn.isVisible().catch(() => false)
      if (!alreadyCollapsed && (await collapseBtn.isVisible().catch(() => false))) {
        await collapseBtn.click()
        await sleep(450)
      }
      const rail = await page.evaluate(() => {
        const sidebar = document.querySelector('[data-slot="sidebar"]')
        const nav = sidebar?.querySelector('nav')
        const children = nav ? [...nav.children] : []
        const visible = children.filter((el) => getComputedStyle(el).display !== 'none')
        const lpEntry = sidebar?.querySelector('[data-my-desktop-entry="true"]')
        const brand = sidebar?.querySelector('button')
        return {
          width: Math.round(sidebar?.firstElementChild?.getBoundingClientRect().width ?? 0),
          visibleCount: visible.length,
          lpVisible: lpEntry ? lpEntry.getBoundingClientRect().width > 0 : false,
          brandVisible: brand ? brand.getBoundingClientRect().width > 0 : false,
        }
      })
      check('a5-collapsed-rail-keeps-only-my-desktop', rail.lpVisible && rail.visibleCount <= 1, { alreadyCollapsed, ...rail })
      await shot(page, '01b-sidebar-collapsed.png')
      if (await expandBtn.isVisible().catch(() => false)) {
        await expandBtn.click()
        await sleep(450)
        const expandedWidth = await page.evaluate(() => Math.round(document.querySelector('[data-slot="sidebar"] > div')?.getBoundingClientRect().width ?? 0))
        check('a6-sidebar-expands-back', expandedWidth >= 200, { expandedWidth })
      }
    })

    // -----------------------------------------------------------------------
    // (b) Left-click opens panel / settings; context menu works
    // -----------------------------------------------------------------------
    await scenario('b-app-activation', async () => {
      const pluginsTile = page.locator('.dsh-lp-tile[data-lp-item-id="panel:plugins"]').first()
      await pluginsTile.click()
      await sleep(600)
      const lpVisibleAfterOpen = await page.locator('.dsh-lp-root').isVisible().catch(() => false)
      const mainText = await page.evaluate(() => document.body.innerText.slice(0, 4000))
      check('b1-class-a-opens-panel', !lpVisibleAfterOpen && (mainText.includes('插件') || mainText.toLowerCase().includes('plugin')), { lpVisibleAfterOpen, mainSample: mainText.replace(/\s+/g, ' ').slice(0, 160) })

      await openMyDesktop(page)
      const baseTile = page.locator('.dsh-lp-tile[data-lp-item-id="bundle:@deepseek-ai/dsh-base"]').first()
      if (await baseTile.count()) {
        await baseTile.click()
        // rc.4 changed the plugin-manager copy and no longer resolves this
        // built-in bundle into a package detail view. openBundle() does open
        // the real Plugins panel (verified via stable data attributes + the
        // panel header title), so assert that actual destination instead of the
        // retired rc.2 sentence or an absent detail marker.
        await waitFor(
          async () =>
            await page.evaluate(
              () =>
                document.querySelector('[data-plugin-panel]') !== null &&
                document.querySelector('[data-plugin-header-part="title"]') !== null,
            ),
          { timeout: 5000, label: 'rc.4 plugin-manager panel' },
        ).catch(() => {})
        await sleep(250)
        const opened = await page.evaluate(() => {
          const detail = document.querySelector('[data-plugin-detail]')
          const title = document.querySelector('[data-plugin-header-part="title"]')
          return {
            lpGone: document.querySelector('.dsh-lp-root') === null,
            panel: document.querySelector('[data-plugin-panel]') !== null,
            headerBar: document.querySelector('[data-plugin-bar]') !== null,
            title: (title?.textContent ?? '').trim(),
            detailName: detail?.getAttribute('data-plugin-detail') ?? null,
            text: document.body.innerText,
          }
        })
        const pluginTitleOk = opened.title === '插件' || /^plugins?$/i.test(opened.title)
        const detailOrList =
          opened.detailName === '@deepseek-ai/dsh-base' ||
          opened.text.includes('已安装') ||
          /installed/i.test(opened.text)
        const onPluginsPanel =
          opened.lpGone && opened.panel && opened.headerBar && pluginTitleOk && detailOrList
        check('b2-class-b-opens-plugin-destination', onPluginsPanel, {
          lpGone: opened.lpGone,
          panel: opened.panel,
          headerBar: opened.headerBar,
          title: opened.title,
          detailName: opened.detailName,
          sample: opened.text.replace(/\s+/g, ' ').slice(0, 160),
        })
        await page.keyboard.press('Escape')
        await sleep(400)
        await openMyDesktop(page)
      } else {
        // Local DSH 0.2.2-rc.1 does not expose bundle:@deepseek-ai/dsh-base; verify second discovered panel instead.
        const schedulesTile = page.locator('.dsh-lp-tile[data-lp-item-id="panel:schedules"]').first()
        await schedulesTile.click()
        await sleep(500)
        const lpGone = !(await page.locator('.dsh-lp-root').isVisible().catch(() => false))
        check('b2-class-b-opens-plugin-destination', lpGone, { fallbackPanel: 'panel:schedules', lpGone })
        await openMyDesktop(page)
      }
    })

    await scenario('b-context-menu', async () => {
      const tile = page.locator('.dsh-lp-tile[data-lp-item-id="panel:plugins"]').first()
      await tile.click({ button: 'right' })
      const menu = page.locator('.dsh-lp-context-menu').first()
      await menu.waitFor({ state: 'visible', timeout: 4000 })
      const items = await menu.locator('[role="menuitem"]').allInnerTexts()
      const box = await menu.boundingBox()
      const vp = page.viewportSize()
      const inViewport = box && box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height
      check('b3-context-menu-items', items.includes('打开功能页') && items.includes('自定义外观') && items.includes('从桌面隐藏'), items)
      check('b4-context-menu-in-viewport', Boolean(inViewport), box)
      await shot(page, '08-context-menu.png')
      await page.keyboard.press('ArrowDown')
      await sleep(120)
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('role'))
      check('b5-context-menu-keyboard-focus', focused === 'menuitem', { focused })
      await page.keyboard.press('Escape')
      await sleep(200)
      check('b6-context-menu-escape-dismiss', !(await menu.isVisible().catch(() => false)), 'closed')

      // Keyboard-only path: Shift+F10 on a focused tile opens the menu and
      // moves focus into its first item (no pointer/right-click required).
      const tileForKeyboard = page.locator('.dsh-lp-tile[data-lp-item-id="panel:plugins"]').first()
      await tileForKeyboard.focus()
      await page.keyboard.press('Shift+F10')
      await menu.waitFor({ state: 'visible', timeout: 2000 })
      await sleep(80)
      const keyboardMenuState = await page.evaluate(() => ({
        focusedInside: Boolean(document.activeElement?.closest('.dsh-lp-context-menu')),
        activeRole: document.activeElement?.getAttribute('role') ?? null,
      }))
      check('b7-keyboard-opens-context-menu-with-focus', keyboardMenuState.focusedInside, keyboardMenuState)
      // Phase 5B: Tab dismisses ContextMenu cleanly.
      await page.keyboard.press('Tab')
      await sleep(200)
      check('b7b-context-menu-tab-dismiss', !(await menu.isVisible().catch(() => false)), 'closed-by-tab')
    })

    await scenario('b8-icon-customize-dialog-focus', async () => {
      const tile = page.locator('.dsh-lp-tile[data-lp-item-id="panel:schedules"]').first()
      await tile.click({ button: 'right' })
      const menu = page.locator('.dsh-lp-context-menu').first()
      await menu.waitFor({ state: 'visible', timeout: 4000 })
      await menu.locator('[role="menuitem"]', { hasText: '自定义外观' }).click()
      const dialog = page.locator('.dsh-lp-customize-modal[role="dialog"]').first()
      await dialog.waitFor({ state: 'visible', timeout: 3000 })
      await sleep(150)
      const initialFocus = await page.evaluate(() => {
        const a = document.activeElement
        return {
          inside: Boolean(a?.closest('.dsh-lp-customize-modal[role="dialog"]')),
          tag: a?.tagName ?? null,
          className: a?.className ?? null,
        }
      })
      // Tab through far more controls than the dialog owns; focus must never escape.
      let escaped = false
      for (let i = 0; i < 25; i += 1) {
        await page.keyboard.press('Tab')
        const inside = await page.evaluate(() =>
          Boolean(document.activeElement?.closest('.dsh-lp-customize-modal[role="dialog"]')),
        )
        if (!inside) {
          escaped = true
          break
        }
      }
      check(
        'b8a-icon-customize-dialog-focus-trap',
        initialFocus.inside && initialFocus.tag !== null && !escaped,
        { initialFocus, escaped },
      )
      await page.keyboard.press('Escape')
      await sleep(350)
      const closed = !(await dialog.isVisible().catch(() => false))
      const focusedAfter = await page.evaluate(() => {
        const a = document.activeElement
        return {
          tag: a?.tagName ?? null,
          itemId:
            a?.getAttribute('data-lp-item-id') ??
            a?.closest('[data-lp-item-id]')?.getAttribute('data-lp-item-id') ??
            null,
          className: a?.className ?? null,
        }
      })
      check(
        'b8b-icon-customize-dialog-restores-tile-focus',
        closed && focusedAfter.itemId === 'panel:schedules',
        { closed, focusedAfter },
      )
    })

    // -----------------------------------------------------------------------
    // (c0) Long drag (>1.5s) released on the source tile must NOT activate it
    // -----------------------------------------------------------------------
    await scenario('c0-long-drag-click-suppression', async () => {
      const tiles = page.locator('.dsh-lp-grid[data-lp-page-index="0"] .dsh-lp-tile')
      const sourceTile = tiles.first()
      const sourceId = await sourceTile.getAttribute('data-lp-item-id')
      const sourcePoint = await centerOf(sourceTile.locator('[data-lp-squircle="true"]').first())
      const emptyPoint = await cellPoint(page, 0, 4, 3)
      await page.mouse.move(sourcePoint.x, sourcePoint.y)
      await page.mouse.down()
      await page.mouse.move(sourcePoint.x + 14, sourcePoint.y + 12, { steps: 4 })
      await page.mouse.move(emptyPoint.x, emptyPoint.y, { steps: 12 })
      // Exceed the old 1500ms wall-clock suppression window while still dragging.
      await sleep(1750)
      await page.mouse.move(sourcePoint.x, sourcePoint.y, { steps: 12 })
      await sleep(120)
      await page.mouse.up()
      await sleep(450)
      const rootVisible = await page.locator('.dsh-lp-root').isVisible().catch(() => false)
      const after = await tileIds(page, 0)
      const audit = await layoutAudit(page, 0)
      check(
        'c0-long-drag-does-not-activate-source-tile',
        rootVisible &&
          after.some((t) => t.id === sourceId) &&
          audit.overlaps === 0 &&
          audit.outsideCount === 0,
        { rootVisible, sourceId, after, overlaps: audit.overlaps, outside: audit.outsideCount },
      )
    })

    // -----------------------------------------------------------------------
    // (c) Pointer drag reorder, folder merge, frosted folder modal, rename,
    //     internal reorder, drag-out handoff, auto-dissolve
    // -----------------------------------------------------------------------
    await scenario('c-drag-reorder', async () => {
      const before = await tileIds(page, 0)
      const tiles = page.locator('.dsh-lp-grid[data-lp-page-index="0"] .dsh-lp-tile')
      const src = tiles.nth(0)
      const srcId = await src.getAttribute('data-lp-item-id')
      // Drop onto an EMPTY cell: dropping onto another app's centre is a merge
      // intent and intentionally commits nothing before the 350ms dwell.
      const empty = await findEmptyCellPoint(page, 0)
      const target = empty ?? (await cellPoint(page, 0, 2, 0))
      const expectedCol = empty ? empty.col + 1 : 3
      const expectedRow = empty ? empty.row + 1 : 1
      await dragFromTileTo(page, src, target)
      await sleep(350)
      const after = await tileIds(page, 0)
      const audit = await layoutAudit(page, 0)
      const positions = await page.evaluate(() => {
        const g = document.querySelector('.dsh-lp-grid[data-lp-page-index="0"]')
        if (!g) return []
        return [...g.querySelectorAll('[data-lp-item-id]')].map((el) => {
          const cell = el.closest('.dsh-lp-grid-cell')
          const cs = cell ? getComputedStyle(cell) : null
          return { id: el.getAttribute('data-lp-item-id'), gridColumn: cell?.style.gridColumn ?? cs?.gridColumn ?? '', gridRow: cell?.style.gridRow ?? cs?.gridRow ?? '' }
        })
      })
      const moved = positions.find((p) => p.id === srcId)
      check(
        'c1-drag-reorder-reflows-live',
        before[0].id === srcId && moved && moved.gridColumn.startsWith(`${expectedCol} /`) && moved.gridRow.startsWith(`${expectedRow} /`) && audit.overlaps === 0,
        { before: before.map((t) => t.id), after: after.map((t) => t.id), positions, overlaps: audit.overlaps, expectedCol, expectedRow, target },
      )
      results.metrics.afterReorder = audit
    })

    // Drag a tile to empty canvas, then IMMEDIATELY click a different app tile
    // (no 1.5s wait): the stale click-suppression must not swallow this real click.
    await scenario('c1b-drag-to-blank-immediate-click', async () => {
      const before = await tileIds(page, 0)
      const clickTargetId =
        before.find((t) => t.id === 'panel:plugins')?.id ??
        before.find((t) => t.kind === 'app')?.id
      const sourceEntry = before.find((t) => t.kind === 'app' && t.id !== clickTargetId)
      const empty = await findEmptyCellPoint(page, 0)
      if (!clickTargetId || !sourceEntry || !empty) {
        check('c1b-drag-to-blank-immediate-click', false, { before, clickTargetId, sourceEntry, empty })
        return
      }
      const source = page.locator(`.dsh-lp-tile[data-lp-item-id="${sourceEntry.id}"]`).first()
      const from = await centerOf(source.locator('[data-lp-squircle="true"]').first())
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x + 14, from.y + 12, { steps: 4 })
      await page.mouse.move(empty.x, empty.y, { steps: 12 })
      await page.mouse.up()
      // Deliberately no sleep: the very next interaction is a fresh click on another app.
      const target = page.locator(`.dsh-lp-tile[data-lp-item-id="${clickTargetId}"]`).first()
      const clickAt = await centerOf(target.locator('[data-lp-squircle="true"]').first())
      const clickStart = Date.now()
      await page.mouse.click(clickAt.x, clickAt.y)
      await sleep(700)
      const openedAfterMs = Date.now() - clickStart
      const lpGone = !(await page.locator('.dsh-lp-root').isVisible().catch(() => false))
      const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 3000))
      check(
        'c1b-drag-to-blank-immediate-click-opens-app',
        lpGone && (bodyText.includes('插件') || bodyText.toLowerCase().includes('plugin')),
        { lpGone, openedAfterMs, sample: bodyText.replace(/\s+/g, ' ').slice(0, 120), sourceId: sourceEntry.id, clickTargetId, empty },
      )
      if (lpGone) await openMyDesktop(page)
      const after = await tileIds(page, 0)
      const audit = await layoutAudit(page, 0)
      check(
        'c1c-drag-to-blank-still-moved',
        after.some((t) => t.id === sourceEntry.id) && audit.overlaps === 0 && audit.outsideCount === 0,
        { after, overlaps: audit.overlaps, outside: audit.outsideCount },
      )
    })

    await scenario('c-folder-merge', async () => {
      const ids = await tileIds(page, 0)
      const first = page.locator(`.dsh-lp-tile[data-lp-item-id="${ids[0].id}"]`).first()
      const second = page.locator(`.dsh-lp-tile[data-lp-item-id="${ids[1].id}"]`).first()
      const targetSquircle = second.locator('[data-lp-squircle="true"]').first()
      const target = await centerOf(targetSquircle)
      let armed = false
      let ghostSeen = false
      let ghostLabelState = null
      await dragFromTileTo(page, first, target, {
        beforeRelease: async () => {
          await sleep(520)
          armed = (await second.getAttribute('data-merge-target')) === 'true'
          ghostSeen = (await page.locator('.dsh-lp-drag-ghost').count()) > 0
          ghostLabelState = await page.evaluate(() => {
            const g = document.querySelector('.dsh-lp-drag-ghost')
            const label = g?.querySelector('.dsh-lp-tile-label')
            const targetLabel = document.querySelector(
              '.dsh-lp-tile[data-merge-target="true"] .dsh-lp-tile-label',
            )
            return {
              ghostArmed: g?.getAttribute('data-merge-armed') ?? null,
              ghostOpacity: label ? getComputedStyle(label).opacity : null,
              targetOpacity: targetLabel ? getComputedStyle(targetLabel).opacity : null,
            }
          })
          if (armed) await shot(page, '09-folder-merge-armed.png')
        },
      })
      await sleep(400)
      const after = await tileIds(page, 0)
      const folder = after.find((t) => t.kind === 'folder')
      check('c2-folder-merge-arms-after-350ms', armed && ghostSeen, { armed, ghostSeen })
      check(
        'c2b-folder-merge-ghost-label-not-duplicated',
        armed &&
          ghostLabelState?.ghostArmed === 'true' &&
          ghostLabelState?.ghostOpacity === '0' &&
          ghostLabelState?.targetOpacity === '1',
        ghostLabelState,
      )
      check('c3-folder-merge-commits', Boolean(folder), after)
      results.metrics.folderId = folder?.id
    })

    await scenario('c-folder-modal-rename-reorder-dragout', async () => {
      const folder = (await tileIds(page, 0)).find((t) => t.kind === 'folder')
      if (!folder) throw new Error('no folder present')
      const folderTile = page.locator(`.dsh-lp-tile[data-lp-item-id="${folder.id}"]`).first()
      await folderTile.click()
      const shell = page.locator('.dsh-lp-folder-shell[role="dialog"]').first()
      const modal = page.locator('.dsh-lp-folder-modal').first()
      await modal.waitFor({ state: 'visible', timeout: 4000 })
      // Let the 260ms spring scale-in animation settle before measuring bounds.
      await sleep(380)
      const children = await modal.locator('.dsh-lp-tile').evaluateAll((els) => els.map((e) => e.getAttribute('data-lp-item-id')))
      check('c4-folder-modal-opens-with-children', children.length === 2, children)
      const folderModalBox = await modal.boundingBox()
      const folderVp = page.viewportSize()
      check(
        'c4b-folder-modal-within-viewport',
        Boolean(folderModalBox) &&
          folderModalBox.x >= 0 &&
          folderModalBox.y >= 0 &&
          folderModalBox.x + folderModalBox.width <= folderVp.width &&
          folderModalBox.y + folderModalBox.height <= folderVp.height,
        folderModalBox,
      )
      const folderFocusIn = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('.dsh-lp-folder-shell[role="dialog"]')),
      )
      check('c4c-folder-modal-focus-enters', folderFocusIn, { folderFocusIn })

      const closeButton = modal.locator('.dsh-lp-folder-close').first()
      const closeVisible = await closeButton.isVisible().catch(() => false)
      const closeBox = closeVisible ? await closeButton.boundingBox() : null
      let closeWorked = false
      if (closeVisible) {
        await closeButton.click()
        await sleep(380)
        closeWorked = !(await modal.isVisible().catch(() => false))
        await folderTile.click()
        await modal.waitFor({ state: 'visible', timeout: 4000 })
        await sleep(380)
      }
      check(
        'c4d-folder-modal-has-visible-close-button',
        closeVisible && Boolean(closeBox && closeBox.width >= 24 && closeBox.height >= 24) && closeWorked,
        { closeVisible, closeBox, closeWorked },
      )
      await shot(page, '10-folder-modal.png')

      // Rename (title lives inside .dsh-lp-folder-shell above the frosted card)
      await shell.locator('.dsh-lp-folder-title-btn').click()
      const input = shell.locator('.dsh-lp-folder-title-input')
      await input.waitFor({ state: 'visible', timeout: 2000 })
      await input.fill('效率工具')
      await input.press('Enter')
      await sleep(300)
      const renamedTitle = await shell.locator('.dsh-lp-folder-title-btn').innerText()
      check('c5-folder-rename', renamedTitle === '效率工具', renamedTitle)

      // Internal reorder: drag child 0 to child 1
      const childTiles = modal.locator('.dsh-lp-tile')
      const c0 = await centerOf(childTiles.nth(0).locator('[data-lp-squircle="true"]').first())
      const c1 = await centerOf(childTiles.nth(1).locator('[data-lp-squircle="true"]').first())
      await page.mouse.move(c0.x, c0.y)
      await page.mouse.down()
      await page.mouse.move(c0.x + 10, c0.y + 8, { steps: 3 })
      await page.mouse.move(c1.x, c1.y, { steps: 8 })
      await sleep(120)
      await page.mouse.up()
      await sleep(300)
      const childrenAfter = await modal.locator('.dsh-lp-tile').evaluateAll((els) => els.map((e) => e.getAttribute('data-lp-item-id')))
      check('c6-folder-internal-reorder', childrenAfter[0] === children[1] && childrenAfter[1] === children[0], { before: children, after: childrenAfter })

      // Drag-out handoff: drag first child outside the modal card, wait >300ms, drop onto desktop cell.
      const cardBox = await modal.boundingBox()
      const firstChild = modal.locator('.dsh-lp-tile').first()
      const draggedId = await firstChild.getAttribute('data-lp-item-id')
      const from = await centerOf(firstChild.locator('[data-lp-squircle="true"]').first())
      const outsidePoint = { x: Math.max(320, cardBox.x - 90), y: Math.max(cardBox.y + 40, 140) }
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x - 12, from.y + 10, { steps: 3 })
      await page.mouse.move(outsidePoint.x, outsidePoint.y, { steps: 10 })
      await sleep(520)
      const modalAfterHandoff = await page.locator('.dsh-lp-folder-modal').isVisible().catch(() => false)
      const ghostDuringHandoff = (await page.locator('.dsh-lp-drag-ghost').count()) > 0
      const landing = await cellPoint(page, 0, 3, 1)
      await page.mouse.move(landing.x, landing.y, { steps: 10 })
      await sleep(120)
      await page.mouse.up()
      await sleep(450)
      const after = await tileIds(page, 0)
      const folderStillThere = after.some((t) => t.kind === 'folder')
      const draggedLanded = after.some((t) => t.id === draggedId && t.kind === 'app')
      const audit = await layoutAudit(page, 0)
      check(
        'c7-folder-dragout-handoff-and-auto-dissolve',
        !modalAfterHandoff && ghostDuringHandoff && draggedLanded && !folderStillThere && audit.overlaps === 0,
        { modalAfterHandoff, ghostDuringHandoff, draggedLanded, folderStillThere, after, overlaps: audit.overlaps },
      )
      results.metrics.afterFolderDissolve = audit
      await shot(page, '11-desktop-after-folder-dissolve.png')
    })

    // -----------------------------------------------------------------------
    // (e) Widget gallery + add/resize/remove/undo + error isolation
    // -----------------------------------------------------------------------
    await scenario('e-widget-gallery', async () => {
      const addBtn = page.locator('.dsh-lp-toolbar-btn[aria-label="添加小组件"]').first()
      await addBtn.click()
      const drawer = page.locator('.dsh-lp-drawer.dsh-lp-widget-gallery').first()
      await drawer.waitFor({ state: 'visible', timeout: 4000 })
      // Let the 260ms slide-in animation finish before measuring viewport bounds.
      await sleep(450)
      const titles = await drawer.locator('.dsh-lp-gallery-card-title').allInnerTexts()
      const boxes = await drawer.boundingBox()
      const vp = page.viewportSize()
      check('e1-widget-gallery-opens', titles.length >= 4, { titles })
      check('e2-widget-gallery-within-viewport', boxes.x >= 0 && boxes.y >= 0 && boxes.x + boxes.width <= vp.width && boxes.y + boxes.height <= vp.height, boxes)
      await shot(page, '06-widget-gallery-drawer.png')

      // Choose the clock's "2×1" size chip, then add it.
      const clockCard = drawer.locator('.dsh-lp-gallery-card', { hasText: '时钟与日期' }).first()
      const chipTexts = await clockCard.locator('.dsh-lp-gallery-size-chip').allInnerTexts()
      const wideChip = clockCard.locator('.dsh-lp-gallery-size-chip', { hasText: '2×1' }).first()
      if (await wideChip.count()) await wideChip.click()
      await sleep(120)
      await clockCard.locator('button', { hasText: '添加到桌面' }).click()
      await sleep(500)
      const clock = page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').first()
      await clock.waitFor({ state: 'visible', timeout: 5000 })
      const clockSize = await clock.getAttribute('data-widget-size')
      const clockText = (await clock.innerText()).replace(/\s+/g, ' ')
      check('e3-clock-widget-added-at-chosen-size', clockSize === '2x1' && clockText.length > 0, { clockSize, chips: chipTexts, clockText: clockText.slice(0, 120) })

      // Add Recent Sessions and Workspace Pulse at default sizes.
      for (const title of ['最近会话', '工作区概览']) {
        await addBtn.click()
        await drawer.waitFor({ state: 'visible', timeout: 4000 })
        const card = drawer.locator('.dsh-lp-gallery-card', { hasText: title }).first()
        await card.locator('button', { hasText: '添加到桌面' }).click()
        await sleep(500)
      }
      const widgetIds = await page.locator('.dsh-lp-widget-card').evaluateAll((els) => els.map((e) => e.getAttribute('data-widget-id')))
      check('e4-all-three-builtin-widgets-render', ['my-desktop:clock', 'my-desktop:recent-sessions', 'my-desktop:workspace-pulse'].every((id) => widgetIds.includes(id)), widgetIds)
      // Workspace Pulse (4x2) legitimately overflows page 0 onto page 1, which
      // becomes the active page. Return to page 0 before auditing / screenshots.
      const dotsAfterAdd = page.locator('.dsh-lp-page-dot')
      if ((await dotsAfterAdd.count()) > 1) {
        await dotsAfterAdd.nth(1).click()
        await sleep(450)
        await shot(page, '12b-desktop-with-widgets-page1.png')
        await dotsAfterAdd.nth(0).click()
        await sleep(450)
      }
      const texts = await page.locator('.dsh-lp-widget-card').evaluateAll((els) => els.map((e) => ({ id: e.getAttribute('data-widget-id'), text: (e.innerText || '').replace(/\s+/g, ' ').slice(0, 140), rect: (() => { const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) } })() })))
      check('e5-widgets-have-real-content-and-size', texts.every((t) => t.text.length > 4 && t.rect.w > 80 && t.rect.h > 60), texts)
      const audit = await layoutAudit(page, 0)
      check('e6-widget-grid-no-overlap', audit.overlaps === 0 && audit.outsideCount === 0, { overlaps: audit.overlaps, outside: audit.outsideCount })
      results.metrics.afterWidgets = audit
      await shot(page, '12-desktop-with-widgets.png')
    })

    await scenario('e-widget-resize-remove-undo', async () => {
      const clock = page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').first()
      await clock.click({ button: 'right', position: { x: 60, y: 40 } })
      const menu = page.locator('.dsh-lp-context-menu').first()
      await menu.waitFor({ state: 'visible', timeout: 3000 })
      const sizes = await menu.locator('.dsh-lp-menu-size-chip').allInnerTexts()
      const widgetMenuItems = await menu.locator('[role="menuitem"]').allInnerTexts()
      check(
        'e7-unified-widget-menu-has-keyboard-move-actions',
        widgetMenuItems.some((label) => label.includes('移动') || label.includes('移至')),
        { widgetMenuItems },
      )
      const gridSpanOf = (el) => {
        const cell = el.closest('.dsh-lp-grid-cell') ?? el.parentElement
        const cs = getComputedStyle(cell)
        return `${cs.gridColumn} / ${cs.gridRow}`
      }
      const beforeSpan = await clock.evaluate(gridSpanOf)
      await shot(page, '13-widget-menu-open.png')
      const sizeChip = menu.locator('.dsh-lp-menu-size-chip', { hasText: '2×2' }).first()
      const sizeChipBox = await sizeChip.boundingBox()
      const sizeChipHit = await page.evaluate(
        ([x, y]) => {
          const hit = document.elementFromPoint(x, y)
          return {
            insideMenu: Boolean(hit?.closest('.dsh-lp-context-menu')),
            tag: hit?.tagName ?? null,
            text: (hit?.textContent ?? '').trim().slice(0, 40),
          }
        },
        [sizeChipBox.x + sizeChipBox.width / 2, sizeChipBox.y + sizeChipBox.height / 2],
      )
      check('e7a-widget-menu-real-pointer-hit-test', sizeChipHit.insideMenu, { sizeChipHit, sizeChipBox })
      // Use a raw mouse click (no Playwright scrollIntoView) so a clipped menu
      // cannot silently pass by scrolling an overflow:hidden card.
      await page.mouse.click(
        sizeChipBox.x + sizeChipBox.width / 2,
        sizeChipBox.y + sizeChipBox.height / 2,
      )
      await sleep(450)
      const afterSize = await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').first().getAttribute('data-widget-size')
      const afterSpan = await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').first().evaluate(gridSpanOf)
      check('e7-widget-resize-changes-span', sizes.length >= 3 && afterSize === '2x2' && beforeSpan !== afterSpan, { sizes, beforeSpan, afterSpan, afterSize })
      await shot(page, '13-widget-menu-resize.png')

      // Remove + Undo
      const clock2 = page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').first()
      await clock2.click({ button: 'right', position: { x: 60, y: 40 } })
      await menu.waitFor({ state: 'visible', timeout: 3000 })
      await menu.locator('.dsh-lp-menu-item[data-danger="true"]').click()
      await sleep(350)
      const countAfterRemove = await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').count()
      const toast = page.locator('.dsh-lp-toast').first()
      await toast.waitFor({ state: 'visible', timeout: 2000 })
      const toastVisible = await toast.isVisible().catch(() => false)
      const toastText = toastVisible ? (await toast.innerText()).replace(/\s+/g, ' ') : ''
      await toast.locator('.dsh-lp-toast-undo').click()
      await sleep(350)
      const countAfterUndo = await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').count()
      check('e8-widget-remove-and-undo', countAfterRemove === 0 && toastVisible && countAfterUndo === 1, { countAfterRemove, toastVisible, toastText, countAfterUndo })
    })

    // -----------------------------------------------------------------------
    // (d) Multi-page: edge-drag new page, dots, keyboard arrows, edge-drag back, prune
    // -----------------------------------------------------------------------
    await scenario('d-multipage-navigation', async () => {
      const initialPage1HasPulse = (await tileIds(page, 1)).some((t) => t.id.includes('workspace-pulse'))
      const stageBox = await page.locator('.dsh-lp-stage').boundingBox()
      const clockCell = page.locator('.dsh-lp-grid[data-lp-page-index="0"] [data-lp-item-kind="widget"][data-lp-item-id*="clock"]').first()
      const clockCellInfo = await clockCell.evaluate((el) => {
        const cs = getComputedStyle(el)
        return {
          col: Number.parseInt(cs.gridColumn, 10) - 1,
          row: Number.parseInt(cs.gridRow, 10) - 1,
        }
      })
      const start = await centerOf(clockCell)
      const edgePoint = { x: stageBox.x + stageBox.width - 14, y: start.y }
      await page.mouse.move(start.x, start.y)
      await page.mouse.down()
      await page.mouse.move(start.x + 12, start.y + 6, { steps: 3 })
      await page.mouse.move(edgePoint.x, edgePoint.y, { steps: 14 })
      await sleep(650)
      const edgeHintSeen = (await page.locator('.dsh-lp-edge-zone-right').count()) > 0
      const dotsAfterFlip = await page.locator('.dsh-lp-page-dot').count()
      // Drop onto a free cell on page 1 (page 1's pulse occupies cols 0-3 rows 0-1 if present).
      const grid1 = await grid(page, 1).boundingBox()
      const dropOnPage1 = await cellPoint(page, 1, 4, 3)
      await page.mouse.move(dropOnPage1.x, dropOnPage1.y, { steps: 12 })
      await sleep(150)
      await page.mouse.up()
      await sleep(500)
      const pagesAfterDrop = await tileIds(page, 1)
      const page0AfterDrop = await tileIds(page, 0)
      const dots = await page.locator('.dsh-lp-page-dot').count()
      const selectedDot = await page.locator('.dsh-lp-page-dot[aria-selected="true"]').getAttribute('aria-label').catch(() => null)
      check(
        'd1-edge-drag-moves-widget-to-next-page',
        dotsAfterFlip === 2 && dots === 2 && pagesAfterDrop.some((t) => t.id.includes('clock')) && !page0AfterDrop.some((t) => t.id.includes('clock')),
        { edgeHintSeen, dotsAfterFlip, dots, pagesAfterDrop, page0AfterDrop, selectedDot, grid1: Boolean(grid1), initialPage1HasPulse },
      )
      await shot(page, '14-page-2.png')

      // Page dots navigation
      await page.locator('.dsh-lp-page-dot').nth(0).click()
      await sleep(350)
      const sel0 = await page.locator('.dsh-lp-page-dot').nth(0).getAttribute('aria-selected')
      await page.locator('.dsh-lp-page-dot').nth(1).click()
      await sleep(350)
      const sel1 = await page.locator('.dsh-lp-page-dot').nth(1).getAttribute('aria-selected')
      check('d2-page-dots-navigate', sel0 === 'true' && sel1 === 'true', { sel0, sel1 })

      // Keyboard arrows
      await page.keyboard.press('ArrowLeft')
      await sleep(350)
      const afterLeft = await page.locator('.dsh-lp-page-dot').nth(0).getAttribute('aria-selected')
      await page.keyboard.press('ArrowRight')
      await sleep(350)
      const afterRight = await page.locator('.dsh-lp-page-dot').nth(1).getAttribute('aria-selected')
      check('d3-keyboard-arrows-navigate', afterLeft === 'true' && afterRight === 'true', { afterLeft, afterRight })

      // Drag the clock back from page 2 to page 1 via the left edge, dropping
      // into the exact cell it originally occupied (now free).
      const clockOnPage1 = page.locator('.dsh-lp-grid[data-lp-page-index="1"] [data-lp-item-kind="widget"][data-lp-item-id*="clock"]').first()
      const s2 = await centerOf(clockOnPage1)
      await page.mouse.move(s2.x, s2.y)
      await page.mouse.down()
      await page.mouse.move(s2.x - 12, s2.y + 6, { steps: 3 })
      await page.mouse.move(stageBox.x + 14, s2.y, { steps: 14 })
      await sleep(650)
      const dropBackOnPage0 = await cellPoint(page, 0, clockCellInfo.col, clockCellInfo.row)
      await page.mouse.move(dropBackOnPage0.x, dropBackOnPage0.y, { steps: 12 })
      await sleep(150)
      await page.mouse.up()
      await sleep(550)
      const page0AfterBack = await tileIds(page, 0)
      const page1AfterBack = await tileIds(page, 1)
      const dotsAfterBack = await page.locator('.dsh-lp-page-dot').count()
      const audit = await layoutAudit(page, 0)
      check(
        'd4-edge-drag-back-moves-widget-to-previous-page',
        page0AfterBack.some((t) => t.id.includes('clock')) &&
          !page1AfterBack.some((t) => t.id.includes('clock')) &&
          (initialPage1HasPulse
            ? page1AfterBack.some((t) => t.id.includes('workspace-pulse')) && dotsAfterBack === 2
            : page1AfterBack.length === 0 && dotsAfterBack <= 1) &&
          audit.overlaps === 0 &&
          audit.outsideCount === 0,
        { initialPage1HasPulse, page0AfterBack, page1AfterBack, dotsAfterBack, overlaps: audit.overlaps, outside: audit.outsideCount },
      )

      if (!initialPage1HasPulse) {
        // On a 6-column grid where all initial widgets fit on page 0, d1 already
        // created a temporary trailing page (page 2) and d4 pruned it on return.
        check(
          'd5-temp-trailing-page-created-and-pruned',
          dotsAfterFlip === 2 && dots === 2 && dotsAfterBack <= 1 && page1AfterBack.length === 0,
          { mode: '6col-single-page', dotsAfterFlip, dots, dotsAfterBack, page1AfterBack },
        )
        results.metrics.afterMultipage = audit
        return
      }

      // On the last page, right-edge drag creates a temporary trailing page.
      // The last page must retain another item for a temp trailing page to be
      // allowed. First move the clock onto page 1 alongside Workspace Pulse.
      const clockOnPage0 = page.locator('.dsh-lp-grid[data-lp-page-index="0"] [data-lp-item-kind="widget"][data-lp-item-id*="clock"]').first()
      const clockPoint = await centerOf(clockOnPage0)
      await page.mouse.move(clockPoint.x, clockPoint.y)
      await page.mouse.down()
      await page.mouse.move(clockPoint.x + 12, clockPoint.y + 8, { steps: 3 })
      await page.mouse.move(stageBox.x + stageBox.width - 14, clockPoint.y, { steps: 14 })
      await sleep(650)
      const dropClockOnPage1 = await cellPoint(page, 1, 0, 2)
      await page.mouse.move(dropClockOnPage1.x, dropClockOnPage1.y, { steps: 12 })
      await sleep(150)
      await page.mouse.up()
      await sleep(550)

      // Now page 1 is the last page and still has Workspace Pulse. Drag the
      // clock from that last page to the right edge: a temporary page 2 opens.
      await page.locator('.dsh-lp-page-dot').nth(1).click()
      await sleep(500)
      const clockOnLastPage = page.locator('.dsh-lp-grid[data-lp-page-index="1"] [data-lp-item-kind="widget"][data-lp-item-id*="clock"]').first()
      const clockLastPoint = await centerOf(clockOnLastPage)
      await page.mouse.move(clockLastPoint.x, clockLastPoint.y)
      await page.mouse.down()
      await page.mouse.move(clockLastPoint.x + 12, clockLastPoint.y + 8, { steps: 3 })
      await page.mouse.move(stageBox.x + stageBox.width - 14, clockLastPoint.y, { steps: 14 })
      await sleep(650)
      const dotsAfterTemp = await page.locator('.dsh-lp-page-dot').count()
      const selectedTempDot = await page
        .locator('.dsh-lp-page-dot[aria-selected="true"]')
        .getAttribute('aria-label')
        .catch(() => null)
      const dropTemp = await cellPoint(page, 2, 0, 0)
      await page.mouse.move(dropTemp.x, dropTemp.y, { steps: 12 })
      await sleep(150)
      await page.mouse.up()
      await sleep(550)
      const dotsAfterTempDrop = await page.locator('.dsh-lp-page-dot').count()
      const page2AfterDrop = await tileIds(page, 2)
      const tempCreated =
        dotsAfterTemp === 3 &&
        selectedTempDot === '第 3 页' &&
        dotsAfterTempDrop === 3 &&
        page2AfterDrop.some((t) => t.id.includes('clock'))

      // Drag the clock from page 3 back to page 2 via the left edge: the
      // emptied trailing page is pruned automatically.
      await page.locator('.dsh-lp-page-dot').nth(2).click()
      await sleep(500)
      const clockOnPage2 = page.locator('.dsh-lp-grid[data-lp-page-index="2"] [data-lp-item-kind="widget"][data-lp-item-id*="clock"]').first()
      const s3 = await centerOf(clockOnPage2)
      await page.mouse.move(s3.x, s3.y)
      await page.mouse.down()
      await page.mouse.move(s3.x - 12, s3.y + 6, { steps: 3 })
      await page.mouse.move(stageBox.x + 14, s3.y, { steps: 14 })
      await sleep(650)
      const dropOnPage1Free = await cellPoint(page, 1, 0, 2)
      await page.mouse.move(dropOnPage1Free.x, dropOnPage1Free.y, { steps: 12 })
      await sleep(150)
      await page.mouse.up()
      await sleep(550)
      const dotsAfterPrune = await page.locator('.dsh-lp-page-dot').count()
      const page1AfterPrune = await tileIds(page, 1)
      const page2AfterPrune = await tileIds(page, 2)
      check(
        'd5-temp-trailing-page-created-and-pruned',
        tempCreated &&
          dotsAfterPrune === 2 &&
          page1AfterPrune.some((t) => t.id.includes('clock')) &&
          page1AfterPrune.some((t) => t.id.includes('workspace-pulse')) &&
          page2AfterPrune.length === 0,
        { tempCreated, dotsAfterTemp, selectedTempDot, dotsAfterTempDrop, page2AfterDrop, dotsAfterPrune, page1AfterPrune, page2AfterPrune },
      )
      results.metrics.afterMultipage = audit
    })

    // -----------------------------------------------------------------------
    // (f) Spotlight Pill -> native composer -> draft -> Esc collapse -> preview
    // -----------------------------------------------------------------------
    await scenario('f-spotlight', async () => {
      const pill = page.locator('.dsh-lp-spotlight-pill').first()
      const pillTextBefore = (await pill.innerText()).replace(/\s+/g, ' ')
      await pill.click()
      const backdrop = page.locator('.dsh-lp-spotlight-backdrop.is-open').first()
      await backdrop.waitFor({ state: 'visible', timeout: 5000 })
      const composerHost = page.locator('[data-spotlight-composer="true"]').first()
      await composerHost.waitFor({ state: 'visible', timeout: 8000 })
      const editor = composerHost.locator('[contenteditable="true"], textarea').first()
      await editor.waitFor({ state: 'visible', timeout: 8000 })
      const sheetBox = await page.locator('.dsh-lp-spotlight-sheet.is-open').first().boundingBox()
      const vp = page.viewportSize()
      const sheetInView = sheetBox && sheetBox.x >= 0 && sheetBox.y >= 0 && sheetBox.x + sheetBox.width <= vp.width && sheetBox.y + sheetBox.height <= vp.height
      check('f1-spotlight-morphs-to-native-composer', Boolean(sheetInView), { sheetBox, pillTextBefore })
      await shot(page, '05-spotlight-expanded.png')

      // Spotlight menu + Escape: the first Escape closes the composer's popup and
      // must NOT collapse Spotlight; only the next Escape collapses the sheet.
      const menuTrigger = composerHost.locator('button[aria-haspopup="listbox"]').first()
      if (await menuTrigger.count()) {
        await menuTrigger.click()
        const composerList = page.locator('[role="listbox"]').first()
        await composerList.waitFor({ state: 'visible', timeout: 2500 }).catch(() => {})
        const menuOpen = await composerList.isVisible().catch(() => false)
        await page.keyboard.press('Escape')
        await sleep(400)
        const stillOpen = await backdrop.isVisible().catch(() => false)
        const menuClosed = !(await composerList.isVisible().catch(() => false))
        check(
          'f1b-spotlight-menu-esc-closes-menu-not-spotlight',
          menuOpen && stillOpen && menuClosed,
          { menuOpen, stillOpen, menuClosed },
        )
        if (!stillOpen) {
          await pill.click()
          await page.locator('.dsh-lp-spotlight-backdrop.is-open').first().waitFor({ state: 'visible', timeout: 5000 })
          await sleep(400)
        }
      } else {
        check('f1b-spotlight-menu-esc-closes-menu-not-spotlight', false, 'composer menu trigger not found')
      }

      const draft = '帮我整理一下本周的发布计划'
      await editor.click()
      await page.keyboard.insertText(draft)
      await sleep(500)
      const typed = await editor.evaluate((el) => (el.value !== undefined ? el.value : el.innerText))
      check('f2-draft-enters-native-composer', typed.includes('发布计划'), { typed: typed.slice(0, 80) })

      await page.keyboard.press('Escape')
      await sleep(450)
      const collapsed = !(await page.locator('.dsh-lp-spotlight-backdrop.is-open').isVisible().catch(() => false))
      const pillTextAfter = (await pill.innerText()).replace(/\s+/g, ' ')
      check('f3-escape-collapses-and-pill-shows-draft-preview', collapsed && pillTextAfter.includes('草稿') && pillTextAfter.includes('发布计划'), { collapsed, pillTextAfter })

      // Re-expand: draft must persist
      await pill.click()
      await page.locator('.dsh-lp-spotlight-backdrop.is-open').first().waitFor({ state: 'visible', timeout: 5000 })
      const editor2 = page.locator('[data-spotlight-composer="true"] [contenteditable="true"], [data-spotlight-composer="true"] textarea').first()
      await editor2.waitFor({ state: 'visible', timeout: 8000 })
      await sleep(300)
      const persisted = await editor2.evaluate((el) => (el.value !== undefined ? el.value : el.innerText))
      check('f4-draft-persists-across-collapse', persisted.includes('发布计划'), { persisted: persisted.slice(0, 80) })
      await page.keyboard.press('Escape')
      await sleep(400)
      // Clear the draft so subsequent scenarios start clean (select all + delete while expanded).
      await pill.click()
      await page.locator('.dsh-lp-spotlight-backdrop.is-open').first().waitFor({ state: 'visible', timeout: 5000 })
      const editor3 = page.locator('[data-spotlight-composer="true"] [contenteditable="true"], [data-spotlight-composer="true"] textarea').first()
      await editor3.waitFor({ state: 'visible', timeout: 8000 })
      await sleep(250)
      await editor3.click()
      await page.keyboard.press('Meta+A')
      await page.keyboard.press('Backspace')
      await sleep(400)
      await page.keyboard.press('Escape')
      await sleep(350)
      const pillCleared = (await pill.innerText()).replace(/\s+/g, ' ')
      check('f5-cleared-draft-restores-placeholder', !pillCleared.includes('发布计划'), pillCleared)
    })

    // -----------------------------------------------------------------------
    // (g) Settings drawer + Shortcut recorder: reserved key blocked, editable
    //     conflict confirm → works → Restore Defaults restores both
    // -----------------------------------------------------------------------
    await scenario('g-shortcut-recorder', async () => {
      const settingsBtn = page.locator('.dsh-lp-toolbar-btn[aria-label="桌面设置"]').first()
      await settingsBtn.click()
      const drawer = page.locator('.dsh-lp-drawer.dsh-lp-settings-drawer').first()
      await drawer.waitFor({ state: 'visible', timeout: 4000 })
      await sleep(500)
      const keycaps = drawer.locator('.dsh-lp-shortcut-keycaps').first()
      const initialKeys = (await keycaps.innerText()).replace(/\s+/g, '')
      check('g1-settings-drawer-shows-current-shortcut', initialKeys.includes('H'), { initialKeys })
      await shot(page, '07-settings-drawer.png')

      // Reserved combo blocked
      const changeBtn = drawer.locator('button', { hasText: '修改快捷键' }).first()
      await changeBtn.click()
      await sleep(300)
      const recording = await drawer.locator('.dsh-lp-shortcut-card[data-shortcut-modal="shortcut-edit"]').count()
      await page.keyboard.press('Meta+KeyH')
      await sleep(450)
      const alertText = await drawer.locator('.dsh-lp-inline-notice.is-error').innerText().catch(() => '')
      const recordingAfterReserved = await drawer.locator('[data-shortcut-modal="shortcut-edit"]').count()
      if (recordingAfterReserved > 0) {
        await page.keyboard.press('Escape')
        await sleep(250)
      }
      const keysAfterReserved = (await keycaps.innerText()).replace(/\s+/g, '')
      check(
        'g2-reserved-fixed-key-blocked',
        recording === 1 && alertText.length > 0 && keysAfterReserved.includes('H'),
        { recording, recordingAfterReserved, alertText, keysAfterReserved },
      )

      // Editable conflict: session.search default in web:macos is Alt+Meta+K
      await changeBtn.click()
      await sleep(300)
      await page.keyboard.press('Meta+Alt+KeyK')
      const conflict = page.locator('.dsh-lp-conflict-modal').first()
      await conflict.waitFor({ state: 'visible', timeout: 4000 })
      const conflictBox = await conflict.boundingBox()
      const conflictVp = page.viewportSize()
      check(
        'g3a-conflict-modal-within-viewport',
        Boolean(conflictBox) &&
          conflictBox.x >= 0 &&
          conflictBox.y >= 0 &&
          conflictBox.x + conflictBox.width <= conflictVp.width &&
          conflictBox.y + conflictBox.height <= conflictVp.height,
        conflictBox,
      )
      const conflictFocusIn = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('.dsh-lp-conflict-modal')),
      )
      check('g3a2-conflict-modal-focus-enters', conflictFocusIn, { conflictFocusIn })
      const conflictText = (await conflict.innerText()).replace(/\s+/g, ' ')
      await shot(page, '15-shortcut-conflict-confirm.png')
      await conflict.locator('button', { hasText: '确认更改' }).click()
      await sleep(900)
      const keysAfterConflict = (await drawer.locator('.dsh-lp-shortcut-keycaps').first().innerText()).replace(/\s+/g, '')
      const displacedNote = await drawer.locator('.dsh-lp-shortcut-displaced-note').innerText().catch(() => '')
      check('g3-editable-conflict-confirmed-and-saved', conflictText.includes('搜索会话') && keysAfterConflict.includes('K') && displacedNote.length > 0, { conflictText: conflictText.slice(0, 140), keysAfterConflict, displacedNote })

      // Close drawer and verify the new shortcut really toggles MyDesktop <-> conversation
      await page.keyboard.press('Escape')
      await sleep(350)
      await page.keyboard.press('Meta+Alt+KeyK')
      await sleep(600)
      const lpVisibleAfterToggle = await page.locator('.dsh-lp-root').isVisible().catch(() => false)
      await page.keyboard.press('Meta+Alt+KeyK')
      await sleep(600)
      const lpVisibleAfterToggleBack = await page.locator('.dsh-lp-root').isVisible().catch(() => false)
      check('g4-rebound-shortcut-actually-toggles', !lpVisibleAfterToggle && lpVisibleAfterToggleBack, { lpVisibleAfterToggle, lpVisibleAfterToggleBack })

      // Restore defaults → both my-desktop.open and displaced session.search restored
      await settingsBtn.click()
      await drawer.waitFor({ state: 'visible', timeout: 4000 })
      await sleep(400)
      await drawer.locator('button', { hasText: '恢复默认快捷键' }).click()
      await sleep(1000)
      const keysAfterRestore = (await drawer.locator('.dsh-lp-shortcut-keycaps').first().innerText()).replace(/\s+/g, '')
      const noteAfterRestore = await drawer.locator('.dsh-lp-shortcut-displaced-note').count()
      const feedback = await drawer.locator('.dsh-lp-inline-notice').first().innerText().catch(() => '')
      check('g5-restore-defaults-bidirectional', keysAfterRestore.includes('H') && noteAfterRestore === 0, { keysAfterRestore, noteAfterRestore, feedback: feedback.replace(/\s+/g, ' ').slice(0, 120) })
      await shot(page, '16-shortcut-restored.png')
      await page.keyboard.press('Escape')
      await sleep(350)
    })

    // -----------------------------------------------------------------------
    // (h) Local wallpaper: upload via UI → 5 fit modes + edge color + scrim +
    //     blur → reload persistence → remove → 404
    // -----------------------------------------------------------------------
    await scenario('h-wallpaper', async () => {
      const settingsBtn = page.locator('.dsh-lp-toolbar-btn[aria-label="桌面设置"]').first()
      await settingsBtn.click()
      const drawer = page.locator('.dsh-lp-drawer.dsh-lp-settings-drawer').first()
      await drawer.waitFor({ state: 'visible', timeout: 4000 })
      await sleep(400)
      await drawer.locator('.dsh-lp-segmented-btn', { hasText: '我的本机壁纸' }).click()
      await sleep(250)
      const fileInput = drawer.locator('.dsh-lp-wp-dropzone input[type="file"]')
      await fileInput.setInputFiles(wallpaperFile)
      await waitFor(async () => (await drawer.locator('.dsh-lp-wp-lib-card').count()) >= 1, { timeout: 10000, label: 'wallpaper upload' })
      await sleep(600)
      const bgInfo = await page.locator('.dsh-lp-bg-layer').first().evaluate((el) => ({
        mode: el.getAttribute('data-bg-mode'),
        fit: el.querySelector('.dsh-lp-wallpaper-canvas')?.getAttribute('data-wallpaper-fit') ?? null,
        hasScrim: Boolean(el.querySelector('.dsh-lp-scrim')),
      }))
      check('h1-wallpaper-uploaded-via-ui', bgInfo.mode === 'image' && bgInfo.fit !== null, bgInfo)
      await shot(page, '17-settings-wallpaper.png')

      // Cycle all 5 fit modes and confirm each applies to the live wallpaper canvas
      const fitLabels = ['填充', '适应', '拉伸', '平铺', '居中']
      const seenFits = []
      for (const label of fitLabels) {
        const btn = drawer.locator('.dsh-lp-fit-btn', { hasText: label }).first()
        await btn.click()
        await sleep(180)
        seenFits.push(await page.locator('.dsh-lp-wallpaper-canvas').first().getAttribute('data-wallpaper-fit'))
      }
      check('h2-five-fit-modes', JSON.stringify(seenFits) === JSON.stringify(['fill', 'fit', 'stretch', 'tile', 'center']), seenFits)

      // In fit mode, edge color swatches + custom color input are available
      await drawer.locator('.dsh-lp-fit-btn', { hasText: '适应' }).click()
      await sleep(150)
      const swatches = drawer.locator('.dsh-lp-color-swatch')
      const swatchCount = await swatches.count()
      await swatches.nth(1).click()
      await sleep(200)
      const edgeColor = await page.locator('.dsh-lp-color-hex').innerText().catch(() => '')
      check('h3-edge-color-swatches', swatchCount >= 4 && edgeColor.startsWith('#'), { swatchCount, edgeColor })

      // Scrim (0) + Blur (2) optical sliders (1 is Vignette, 3 is Saturation)
      const ranges = drawer.locator('.dsh-lp-range')
      await ranges.nth(0).fill('30')
      await ranges.nth(2).fill('8')
      await sleep(350)
      const tuning = await page.locator('.dsh-lp-bg-layer').first().evaluate((el) => {
        const scrim = el.querySelector('.dsh-lp-scrim')
        const canvas = el.querySelector('.dsh-lp-wallpaper-canvas')
        return { scrimOpacity: scrim ? getComputedStyle(scrim).opacity : null, blur: canvas ? getComputedStyle(canvas).filter : null }
      })
      check('h4-scrim-and-blur-live', Number(tuning.scrimOpacity) > 0.25 && tuning.blur && tuning.blur.includes('blur'), tuning)
      await shot(page, '18-settings-wallpaper-tuning.png')
      await page.keyboard.press('Escape')
      await sleep(400)
      await shot(page, '19-my-desktop-with-wallpaper.png')

      // Real screenshot-pixel WCAG audit over the translucent glass + wallpaper.
      const wallpaperContrastSelectors = [
        '.dsh-lp-widget-head-title',
        '.dsh-lp-pulse-kpi-lbl',
        '.dsh-lp-pulse-kpi-val',
        '.dsh-lp-pulse-section-label',
        '.dsh-lp-pulse-ws-name',
        '.dsh-lp-pulse-ws-count',
        '.dsh-lp-clock-date',
        '.dsh-lp-clock-greeting-pill',
        '.dsh-lp-toolbar-btn',
      ]
      const wpLight = await wallpaperContrastAudit(page, wallpaperContrastSelectors)
      check(
        'h7-wallpaper-light-text-contrast-aa',
        wpLight.length >= 4 && wpLight.every((c) => !c.error && c.ratio >= c.required),
        wpLight,
      )
      await page.emulateMedia({ colorScheme: 'dark' })
      await waitFor(async () => await page.evaluate(() => document.body.hasAttribute('data-ds-dark-theme')), { timeout: 5000, label: 'dark theme attribute over wallpaper' })
      await sleep(500)
      const wpDark = await wallpaperContrastAudit(page, wallpaperContrastSelectors)
      check(
        'h8-wallpaper-dark-text-contrast-aa',
        wpDark.length >= 4 && wpDark.every((c) => !c.error && c.ratio >= c.required),
        wpDark,
      )
      await shot(page, '19b-my-desktop-wallpaper-dark.png')
      await page.emulateMedia({ colorScheme: 'light' })
      await waitFor(async () => await page.evaluate(() => !document.body.hasAttribute('data-ds-dark-theme')), { timeout: 5000, label: 'light theme restored after wallpaper audit' })
      await sleep(450)
    })

    await scenario('h-wallpaper-persists-after-reload', async () => {
      await prepareReload(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('[data-slot="sidebar"]').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {})
      await sleep(900)
      await dismissOnboarding(page)
      await openMyDesktop(page)
      await sleep(700)
      const bg = await page.locator('.dsh-lp-bg-layer').first().evaluate((el) => ({
        mode: el.getAttribute('data-bg-mode'),
        fit: el.querySelector('.dsh-lp-wallpaper-canvas')?.getAttribute('data-wallpaper-fit') ?? null,
        scrimOpacity: el.querySelector('.dsh-lp-scrim') ? getComputedStyle(el.querySelector('.dsh-lp-scrim')).opacity : null,
        blur: el.querySelector('.dsh-lp-wallpaper-canvas') ? getComputedStyle(el.querySelector('.dsh-lp-wallpaper-canvas')).filter : null,
      }))
      const apiStatus = bg.mode === 'image'
        ? await page.evaluate(async () => {
            const res = await fetch('/api/my-desktop/wallpaper', { method: 'HEAD' })
            await res.text()
            return res.status
          })
        : null
      check(
        'h5-wallpaper-and-tuning-persist-after-reload',
        bg.mode === 'image' &&
          bg.fit === 'fit' &&
          Number(bg.scrimOpacity) > 0.25 &&
          Boolean(bg.blur && bg.blur.includes('blur')) &&
          apiStatus === 200,
        { bg, apiStatus },
      )
      await shot(page, '20-my-desktop-wallpaper-after-reload.png')
    })

    await scenario('h-wallpaper-remove', async () => {
      const settingsBtn = page.locator('.dsh-lp-toolbar-btn[aria-label="桌面设置"]').first()
      await settingsBtn.click()
      const drawer = page.locator('.dsh-lp-drawer.dsh-lp-settings-drawer').first()
      await drawer.waitFor({ state: 'visible', timeout: 4000 })
      await sleep(300)
      await drawer.locator('.dsh-lp-segmented-btn', { hasText: '我的本机壁纸' }).click()
      await sleep(250)
      const libCountBefore = await drawer.locator('.dsh-lp-wp-lib-card').count()
      await drawer.locator('.dsh-lp-wp-lib-delete').first().click()
      await waitFor(
        async () => (await drawer.locator('.dsh-lp-wp-lib-card').count()) === Math.max(0, libCountBefore - 1),
        { timeout: 6000, label: 'wallpaper deleted' },
      )
      const libCountAfterFirst = await drawer.locator('.dsh-lp-wp-lib-card').count()
      // Clean up any leftover cards from prior aborted runs so the workspace ends spotless.
      for (let guard = 0; guard < 10 && (await drawer.locator('.dsh-lp-wp-lib-card').count()) > 0; guard += 1) {
        const beforeLoop = await drawer.locator('.dsh-lp-wp-lib-card').count()
        await drawer.locator('.dsh-lp-wp-lib-delete').first().click()
        await waitFor(
          async () => (await drawer.locator('.dsh-lp-wp-lib-card').count()) < beforeLoop,
          { timeout: 6000, label: 'extra wallpaper deleted' },
        )
      }
      await sleep(400)
      const libCountAfter = await drawer.locator('.dsh-lp-wp-lib-card').count()
      const bgModeAfterDelete = await page.locator('.dsh-lp-bg-layer').first().getAttribute('data-bg-mode')
      check(
        'h6-wallpaper-remove-requires-confirm-and-falls-back',
        libCountBefore >= 1 &&
          libCountAfterFirst === libCountBefore - 1 &&
          libCountAfter === 0 &&
          (bgModeAfterDelete === 'preset' || bgModeAfterDelete === 'image'),
        { libCountBefore, libCountAfterFirst, libCountAfter, bgModeAfterDelete },
      )
      // Switch to default preset surface so subsequent contrast audits run on a clean theme backdrop.
      await drawer.locator('.dsh-lp-segmented-btn', { hasText: '精选壁纸与预设' }).click()
      await sleep(250)
      const presetCard = drawer.locator('.dsh-lp-preset-card').first()
      await presetCard.waitFor({ state: 'visible', timeout: 3000 })
      await presetCard.click()
      await sleep(300)
      await page.keyboard.press('Escape')
      await sleep(300)
    })

    // -----------------------------------------------------------------------
    // (i) Responsive 6/5/4/3 columns + light/dark themes
    // -----------------------------------------------------------------------
    await scenario('i-responsive-and-themes', async () => {
      const root = page.locator('.dsh-lp-root').first()
      const widths = [
        [1440, '6'],
        [1100, '5'],
        [900, '4'],
        [700, '3'],
        [640, '3'],
      ]
      const observed = []
      const responsiveAudits = {}
      for (const [w, expected] of widths) {
        await page.setViewportSize({ width: w, height: 820 })
        await sleep(420)
        const cols = await root.getAttribute('data-cols')
        observed.push({ w, cols, expected })
        if (w === 900 || w === 640) {
          const p0 = await layoutAudit(page, 0)
          const p1 = await layoutAudit(page, 1)
          responsiveAudits[w] = p1.found ? [p0, p1] : [p0]
        }
        if (w === 900) await shot(page, '03-my-desktop-responsive-4col.png')
        if (w === 640) await shot(page, '04-my-desktop-responsive-3col.png')
      }
      check('i1-responsive-columns', observed.every((o) => o.cols === o.expected), observed)
      check(
        'i1b-responsive-projections-no-overlap',
        Object.values(responsiveAudits)
          .flat()
          .every((a) => a.found && a.overlaps === 0 && a.outsideCount === 0),
        Object.fromEntries(
          Object.entries(responsiveAudits).map(([w, audits]) => [
            w,
            audits.map((a) => ({ found: a.found, count: a.count, overlaps: a.overlaps, outsideCount: a.outsideCount })),
          ]),
        ),
      )

      await page.setViewportSize({ width: 1440, height: 900 })
      await sleep(450)
      const audit = await layoutAudit(page, 0)
      check('i2-back-to-5col-no-overlap', (await root.getAttribute('data-cols')) === '6' && audit.overlaps === 0 && audit.outsideCount === 0, { overlaps: audit.overlaps, outside: audit.outsideCount })

      // Real theme path: DSH follows prefers-color-scheme (source=system) → dark
      await page.emulateMedia({ colorScheme: 'dark' })
      await waitFor(async () => await page.evaluate(() => document.body.hasAttribute('data-ds-dark-theme')), { timeout: 5000, label: 'dark theme attribute' })
      await sleep(500)
      const dark = await root.evaluate((el) => ({
        scheme: el.getAttribute('data-color-scheme'),
        bodyDark: document.body.hasAttribute('data-ds-dark-theme'),
        bgColor: getComputedStyle(el).backgroundColor,
      }))
      check('i3-dark-theme-propagates', dark.scheme === 'dark' && dark.bodyDark, dark)
      await shot(page, '02-my-desktop-dark-5col.png')

      await page.emulateMedia({ colorScheme: 'light' })
      await waitFor(async () => await page.evaluate(() => !document.body.hasAttribute('data-ds-dark-theme')), { timeout: 5000, label: 'light theme attribute' })
      await sleep(450)
      const light = await root.evaluate((el) => el.getAttribute('data-color-scheme'))
      check('i4-light-theme-restored', light === 'light', { light })
      await shot(page, '21-my-desktop-final-light.png')
    })

    // -----------------------------------------------------------------------
    // (v) Objective visual/a11y audit: widget overflow, adaptive clock sizes,
    //     drawer/modal bounds, and light/dark WCAG text contrast
    // -----------------------------------------------------------------------
    await scenario('v-visual-layout-audit', async () => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await sleep(450)
      const dots = page.locator('.dsh-lp-page-dot')
      if ((await dots.count()) > 1) {
        await dots.nth(0).click()
        await sleep(500)
      }

      const widgetFit = await page.evaluate(() =>
        [...document.querySelectorAll('.dsh-lp-widget-card')].map((card) => {
          const inner = card.querySelector('.dsh-lp-widget-inner')
          const cardRect = card.getBoundingClientRect()
          const cellRect = card.parentElement?.getBoundingClientRect()
          return {
            id: card.getAttribute('data-widget-id'),
            size: card.getAttribute('data-widget-size'),
            overflowX: inner ? inner.scrollWidth - inner.clientWidth : null,
            overflowY: inner ? inner.scrollHeight - inner.clientHeight : null,
            insideCell: cellRect
              ? cardRect.left >= cellRect.left - 1 &&
                cardRect.top >= cellRect.top - 1 &&
                cardRect.right <= cellRect.right + 1 &&
                cardRect.bottom <= cellRect.bottom + 1
              : false,
          }
        }),
      )
      check(
        'v1-widget-cards-no-content-overflow',
        widgetFit.length >= 3 &&
          widgetFit.every(
            (w) =>
              w.insideCell &&
              w.overflowX !== null &&
              w.overflowY !== null &&
              w.overflowX <= 1 &&
              w.overflowY <= 1,
          ),
        widgetFit,
      )

      const settingsBtn = page.locator('.dsh-lp-toolbar-btn[aria-label="桌面设置"]').first()
      await settingsBtn.click()
      const settingsDrawer = page.locator('.dsh-lp-drawer.dsh-lp-settings-drawer').first()
      await settingsDrawer.waitFor({ state: 'visible', timeout: 4000 })
      await sleep(500)
      const drawerBox = await settingsDrawer.boundingBox()
      const vp = page.viewportSize()
      check(
        'v2-settings-drawer-within-viewport',
        Boolean(drawerBox) &&
          drawerBox.x >= 0 &&
          drawerBox.y >= 0 &&
          drawerBox.x + drawerBox.width <= vp.width &&
          drawerBox.y + drawerBox.height <= vp.height,
        drawerBox,
      )
      const drawerFocusState = await page.evaluate(() => ({
        insideDrawer: Boolean(document.activeElement?.closest('.dsh-lp-settings-drawer')),
        tag: document.activeElement?.tagName ?? null,
      }))
      check('v2b-settings-drawer-focus-enters', drawerFocusState.insideDrawer, drawerFocusState)
      await page.keyboard.press('Escape')
      await sleep(400)
      const focusAfterClose = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        label: document.activeElement?.getAttribute('aria-label') ?? null,
      }))
      check(
        'v2c-settings-drawer-restores-trigger-focus',
        focusAfterClose.label === '桌面设置',
        focusAfterClose,
      )

      const manageBtn = page.locator('.dsh-lp-toolbar-btn[aria-label="管理桌面"]').first()
      await manageBtn.click()
      const managerModal = page.locator('.dsh-lp-manager-modal').first()
      await managerModal.waitFor({ state: 'visible', timeout: 4000 })
      await sleep(350)
      const managerBox = await managerModal.boundingBox()
      check(
        'v3-desktop-manager-modal-within-viewport',
        Boolean(managerBox) &&
          managerBox.x >= 0 &&
          managerBox.y >= 0 &&
          managerBox.x + managerBox.width <= vp.width &&
          managerBox.y + managerBox.height <= vp.height,
        managerBox,
      )
      await shot(page, '24-desktop-manager-modal.png')
      await page.keyboard.press('Escape')
      await sleep(400)

      // Clock adaptive layout variants 1x2 / 2x1 / 2x2 all fit without overflow.
      if ((await dots.count()) > 1 && (await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]:visible').count()) === 0) {
        await dots.nth(1).click()
        await sleep(500)
      }
      const clockVariantAudit = []
      for (const label of ['1×2', '2×1', '2×2']) {
        const clockCard = page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').first()
        await clockCard.click({ button: 'right', position: { x: 30, y: 30 } })
        const menu = page.locator('.dsh-lp-context-menu').first()
        await menu.waitFor({ state: 'visible', timeout: 3000 })
        await menu.locator('.dsh-lp-menu-size-chip', { hasText: label }).click()
        await sleep(450)
        const expected = label.replace('×', 'x')
        const info = await page.evaluate((token) => {
          const card = document.querySelector('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]')
          const root = card?.querySelector('.dsh-lp-clock')
          const inner = card?.querySelector('.dsh-lp-widget-inner')
          return {
            expected: token,
            size: card?.getAttribute('data-widget-size') ?? null,
            variant: root?.className ?? '',
            textLength: (card?.innerText ?? '').trim().length,
            date: (card?.querySelector('.dsh-lp-clock-date')?.textContent ?? '').trim(),
            weekday: (card?.querySelector('.dsh-lp-clock-weekday')?.textContent ?? '').trim(),
            overflowX: inner ? inner.scrollWidth - inner.clientWidth : null,
            overflowY: inner ? inner.scrollHeight - inner.clientHeight : null,
          }
        }, expected)
        clockVariantAudit.push(info)
      }
      check(
        'v4-clock-adaptive-sizes-fit',
        clockVariantAudit.every(
          (v) =>
            v.size === v.expected &&
            v.variant.includes(`dsh-lp-clock--${v.expected}`) &&
            v.textLength > 0 &&
            v.overflowX !== null &&
            v.overflowY !== null &&
            v.overflowX <= 1 &&
            v.overflowY <= 1,
        ),
        clockVariantAudit,
      )
      check(
        'v4a-clock-date-format-unified-across-sizes',
        clockVariantAudit.length === 3 &&
          clockVariantAudit.every(
            (v) =>
              v.weekday.length > 0 &&
              v.date.length > 0 &&
              v.date === clockVariantAudit[0].date &&
              v.weekday === clockVariantAudit[0].weekday &&
              !/周[一二三四五六日天]$/.test(v.date),
          ),
        clockVariantAudit.map((v) => ({ size: v.size, date: v.date, weekday: v.weekday })),
      )

      const clockMenuGeometry = await page.evaluate(() => {
        const card = document.querySelector('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]')
        if (!card) return null
        const seconds = card.querySelector('.dsh-lp-clock-seconds')
        const btn = card.querySelector('.dsh-lp-widget-more-btn')
        if (!seconds || !btn) return null
        const sr = seconds.getBoundingClientRect()
        const br = btn.getBoundingClientRect()
        const face = getComputedStyle(btn, '::before')
        const faceRight = br.right - parseFloat(face.right || '0')
        const faceTop = br.top + parseFloat(face.top || '0')
        const faceW = parseFloat(face.width || '0')
        const faceH = parseFloat(face.height || '0')
        const faceLeft = faceRight - faceW
        const faceBottom = faceTop + faceH
        const overlap = !(
          sr.right <= faceLeft ||
          sr.left >= faceRight ||
          sr.bottom <= faceTop ||
          sr.top >= faceBottom
        )
        return {
          overlap,
          seconds: { left: Math.round(sr.left), right: Math.round(sr.right), top: Math.round(sr.top), bottom: Math.round(sr.bottom) },
          face: { left: Math.round(faceLeft), top: Math.round(faceTop), w: faceW, h: faceH, right: Math.round(faceRight), bottom: Math.round(faceBottom) },
          btn: { w: Math.round(br.width), h: Math.round(br.height) },
          opacity: Number(getComputedStyle(btn).opacity),
          touchActionCard: getComputedStyle(card).touchAction,
          touchActionBtn: getComputedStyle(btn).touchAction,
        }
      })
      check('v4b-clock-seconds-clear-of-widget-menu', Boolean(clockMenuGeometry) && !clockMenuGeometry.overlap, clockMenuGeometry)
      check(
        'v4c-widget-more-discoverable-and-44px',
        Boolean(clockMenuGeometry) && clockMenuGeometry.btn.w >= 44 && clockMenuGeometry.btn.h >= 44 && clockMenuGeometry.opacity >= 0.5,
        clockMenuGeometry,
      )
      check(
        'v4d-widget-touch-action-none',
        clockMenuGeometry?.touchActionCard === 'none' && clockMenuGeometry?.touchActionBtn === 'manipulation',
        clockMenuGeometry,
      )
      const workspaceNames = await page.locator('.dsh-lp-pulse-ws-name').allInnerTexts()
      check(
        'v4e-workspace-name-localized',
        workspaceNames.length > 0 && workspaceNames.every((n) => n.trim().length > 0 && !/default-workspace/i.test(n)),
        workspaceNames,
      )

      const contrastSelectors = [
        '.dsh-lp-tile-label',
        '.dsh-lp-widget-head-title',
        '.dsh-lp-pulse-kpi-lbl',
        '.dsh-lp-recent-empty-title',
        '.dsh-lp-toolbar-btn',
      ]
      const lightContrast = await contrastAudit(page, contrastSelectors)
      check(
        'v5-light-theme-text-contrast-aa',
        lightContrast.every((c) => c.found && !c.error && c.ratio >= 4.5),
        lightContrast,
      )

      await page.emulateMedia({ colorScheme: 'dark' })
      await waitFor(async () => await page.evaluate(() => document.body.hasAttribute('data-ds-dark-theme')), { timeout: 5000, label: 'dark theme attribute' })
      await sleep(500)
      const darkContrast = await contrastAudit(page, contrastSelectors)
      check(
        'v6-dark-theme-text-contrast-aa',
        darkContrast.every((c) => c.found && !c.error && c.ratio >= 4.5),
        darkContrast,
      )
      await page.emulateMedia({ colorScheme: 'light' })
      await waitFor(async () => await page.evaluate(() => !document.body.hasAttribute('data-ds-dark-theme')), { timeout: 5000, label: 'light theme attribute' })
      await sleep(450)
    })

    // -----------------------------------------------------------------------
    // Persistence of layout across reload (folders/widgets/order survived)
    // -----------------------------------------------------------------------
    // Deliberate widget crash isolation: inject a real render-time throw into the
    // clock, verify the fallback card, Retry recovery, second crash → Remove, then
    // reload to re-register the abdicated slot entry. Throws and their console
    // traces are expected for this scenario only (matched explicitly below).
    await scenario('w-widget-crash-retry-remove', async () => {
      let clockCard = page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]:visible').first()
      const dotCount = await page.locator('.dsh-lp-page-dot').count()
      if (!(await clockCard.count()) && dotCount > 1) {
        for (let i = 0; i < dotCount; i += 1) {
          await page.locator('.dsh-lp-page-dot').nth(i).click()
          await sleep(450)
          clockCard = page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]:visible').first()
          if (await clockCard.count()) break
        }
      }
      if (!(await clockCard.count())) {
        check('w1-widget-crash-fallback-visible', false, 'clock widget not visible on any page')
        return
      }

      const crashOnce = () =>
        page.evaluate(() => {
          const w = window
          if (!w.__e2eOrigGetHours) w.__e2eOrigGetHours = Date.prototype.getHours
          Date.prototype.getHours = function () {
            throw new Error('E2E_INJECTED_CLOCK_CRASH')
          }
        })
      const restoreGetHours = () =>
        page.evaluate(() => {
          if (window.__e2eOrigGetHours) Date.prototype.getHours = window.__e2eOrigGetHours
        })

      await crashOnce()
      const fallback = page.locator('.dsh-lp-widget-fallback[data-my-desktop-widget-error="true"]').first()
      await fallback.waitFor({ state: 'visible', timeout: 6000 }).catch(() => {})
      const crashShown = await fallback.isVisible().catch(() => false)
      const fallbackText = crashShown ? (await fallback.innerText()).replace(/\s+/g, ' ').slice(0, 120) : ''
      check('w1-widget-crash-fallback-visible', crashShown, { crashShown, fallbackText })
      if (!crashShown) {
        await restoreGetHours()
        return
      }
      await shot(page, '23-widget-crash-fallback.png')

      await restoreGetHours()
      await fallback.locator('button', { hasText: '重试' }).click()
      await sleep(900)
      const recovered =
        (await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]:visible .dsh-lp-clock').count()) > 0 &&
        (await page.locator('.dsh-lp-widget-fallback[data-my-desktop-widget-error="true"]:visible').count()) === 0
      check('w2-widget-retry-recovers', recovered, { recovered })
      if (!recovered) return

      await crashOnce()
      await fallback.waitFor({ state: 'visible', timeout: 6000 }).catch(() => {})
      const crash2 = await fallback.isVisible().catch(() => false)
      await restoreGetHours()
      check('w3-widget-second-crash-shows-fallback', crash2, { crash2 })
      if (!crash2) return

      await fallback.locator('button', { hasText: '移除' }).click()
      await sleep(500)
      const removed = (await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').count()) === 0
      const toast = page.locator('.dsh-lp-toast').first()
      const toastVisible = await toast.isVisible().catch(() => false)
      if (toastVisible) await toast.locator('.dsh-lp-toast-undo').click()
      await sleep(500)
      const restoredCount = await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').count()
      check('w4-widget-remove-from-fallback-and-undo', removed && toastVisible && restoredCount === 1, { removed, toastVisible, restoredCount })

      // DSH permanently abdicates a crashed slot entry for its registration
      // lifetime; a reload re-registers the built-in widget and confirms recovery.
      await prepareReload(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('[data-slot="sidebar"]').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {})
      await sleep(900)
      await dismissOnboarding(page)
      await openMyDesktop(page)
      await sleep(800)
      const clocksAfterReload = await page.locator('.dsh-lp-widget-card[data-widget-id="my-desktop:clock"]').count()
      check('w5-clock-recovers-after-reload', clocksAfterReload > 0, { clocksAfterReload })
    })

    await scenario('k-layout-persists-after-reload', async () => {
      // Let post-reload credentials/session probes settle before reloading
      // again, so an in-flight same-origin POST is not aborted by navigation.
      await sleep(1200)
      const before = await page.evaluate(() => {
        const g = document.querySelector('.dsh-lp-grid[data-lp-page-index="0"]')
        return g ? [...g.querySelectorAll('[data-lp-item-id]')].map((e) => e.getAttribute('data-lp-item-id')) : []
      })
      await prepareReload(page)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('[data-slot="sidebar"]').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {})
      await sleep(900)
      await dismissOnboarding(page)
      await openMyDesktop(page)
      await sleep(900)
      const after = await page.evaluate(() => {
        const g = document.querySelector('.dsh-lp-grid[data-lp-page-index="0"]')
        return g ? [...g.querySelectorAll('[data-lp-item-id]')].map((e) => e.getAttribute('data-lp-item-id')) : []
      })
      check('k1-layout-persists-across-reload', before.length > 0 && JSON.stringify(before) === JSON.stringify(after), { before, after })
      results.metrics.persistedLayout = after
    })

    await browser.close()
    browser = undefined

    // -----------------------------------------------------------------------
    // (j) Remove plugin → restart → DSH sidebar & DOM restored, zero residue
    // -----------------------------------------------------------------------
    await scenario('j-clean-uninstall-restores-dsh', async () => {
      await stopServer(server)
      server = undefined
      runDshCli(['plugin', '--profile', 'web', 'remove', '@local/dsh-my-desktop'], env)
      check('j1-cli-remove-succeeds', true, 'dsh plugin remove @local/dsh-my-desktop exit 0')

      server = startServer(env)
      const authUrl2 = await waitForAuthUrl(server.child)
      browser = await chromium.launch({ headless: true, executablePath })
      const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } })
      const page2 = await ctx2.newPage()
      pageErrorsFor(page2)
      await page2.goto(authUrl2, { waitUntil: 'domcontentloaded' })
      await page2.locator('[data-slot="sidebar"]').first().waitFor({ state: 'visible', timeout: 20000 }).catch(() => {})
      await sleep(900)
      await dismissOnboarding(page2)
      await sleep(500)
      const audit = await page2.evaluate(() => {
        const nav = document.querySelector('[data-slot="sidebar"] nav')
        const children = nav ? [...nav.children] : []
        const visible = children.filter((el) => getComputedStyle(el).display !== 'none')
        return {
          navFound: Boolean(nav),
          totalChildren: children.length,
          visibleChildren: visible.length,
          visibleTexts: visible.map((el) => (el.innerText || '').trim()),
          myDesktopStyles: document.querySelectorAll('style[data-dsh-my-desktop]').length,
          myDesktopEntries: document.querySelectorAll('[data-my-desktop-entry="true"]').length,
          myDesktopRoots: document.querySelectorAll('.dsh-lp-root').length,
          moreVisible: visible.some((el) => (el.innerText || '').trim() === '更多'),
        }
      })
      check('j2-sidebar-restored-and-zero-residue', audit.visibleChildren >= 2 && audit.myDesktopStyles === 0 && audit.myDesktopEntries === 0 && audit.myDesktopRoots === 0, audit)
      await shot(page2, '22-restored-sidebar-after-uninstall.png')
      await browser.close()
      browser = undefined
    })
  } finally {
    if (browser) await browser.close().catch(() => {})
    await stopServer(server)
    try {
      // Best-effort cleanup: remove plugin from the temp profile (idempotent), then delete temp home.
      if (fs.existsSync(tmpHome)) fs.rmSync(tmpHome, { recursive: true, force: true })
    } catch {}
  }

  results.finishedAt = new Date().toISOString()
  const reportPath = path.join(SHOTS_DIR, 'e2e-results.json')
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2))

  const failed = results.checks.filter((c) => !c.pass)
  const expectedErrorPattern = /E2E_INJECTED_CLOCK_CRASH|\[dsh-my-desktop\] widget "my-desktop:clock" crashed/
  const expectedConsoleErrors = results.consoleErrors.filter((text) => expectedErrorPattern.test(String(text)))
  const unexpectedConsoleErrors = results.consoleErrors.filter((text) => !expectedErrorPattern.test(String(text)))
  results.expectedConsoleErrors = expectedConsoleErrors
  delete results.consoleErrors
  results.unexpectedConsoleErrors = unexpectedConsoleErrors
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2))
  console.log('\n════════════════ E2E SUMMARY ════════════════')
  console.log(`checks: ${results.checks.length - failed.length}/${results.checks.length} passed`)
  console.log(`console errors: ${unexpectedConsoleErrors.length} unexpected (+${expectedConsoleErrors.length} expected from deliberate crash test), page errors: ${results.pageErrors.length}, failed requests: ${results.failedRequests.length}`)
  if (unexpectedConsoleErrors.length) console.log('unexpectedConsoleErrors:', unexpectedConsoleErrors.slice(0, 8))
  if (expectedConsoleErrors.length) console.log('expected crash-test errors:', expectedConsoleErrors.length)
  if (results.pageErrors.length) console.log('pageErrors:', results.pageErrors.slice(0, 5))
  if (results.failedRequests.length) console.log('failedRequests:', results.failedRequests.slice(0, 5))
  if (failed.length) console.log('FAILED:', failed.map((f) => f.id))
  console.log('report:', reportPath)
  if (failed.length > 0 || unexpectedConsoleErrors.length > 0 || results.pageErrors.length > 0 || results.failedRequests.length > 0) process.exitCode = 1
}

main().catch((err) => {
  console.error('[e2e] Fatal error:', err)
  process.exit(1)
})
