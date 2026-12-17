/**
 * Regression tests for the UX-fix batch: readable bundle title fallback,
 * duplicate-icon demotion, workspace display-name localization, and static
 * contrast/geometry guarantees encoded in ecosys.css.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { mergePluginSources, readableBundleTitle } from '../src/shared/plugin-merge.ts'
import {
  defaultWorkspaceName,
  resolveWorkspaceDisplayTitle,
} from '../src/shared/workspace-name.ts'

const bundle = (name, extra = {}) => ({
  name,
  title: '',
  enabled: true,
  hasClientModule: true,
  hasConfigUi: true,
  rowModules: [],
  ...extra,
})

test('readableBundleTitle strips scope/prefix and casing without touching item ids', () => {
  assert.equal(readableBundleTitle('@deepseek-ai/dsh-base'), 'DSH Base')
  assert.equal(readableBundleTitle('@local/dsh-disk-monitor'), 'DSH Disk Monitor')
  assert.equal(readableBundleTitle('@deepseek-ai/dsh-client-ui-plugin-manager'), 'Plugin Manager')
  assert.equal(readableBundleTitle('@acme/reader-ui'), 'Reader UI')
  assert.equal(readableBundleTitle('@acme/my-plugin'), 'My Plugin')
  assert.equal(readableBundleTitle('   '), '')
})

test('mergePluginSources falls back to readable titles for untitled bundles', () => {
  const merged = mergePluginSources([], [
    bundle('@deepseek-ai/dsh-base'),
    bundle('@local/dsh-disk-monitor'),
  ])
  const byId = new Map(merged.map((app) => [app.itemId, app]))
  assert.equal(byId.get('bundle:@deepseek-ai/dsh-base').title, 'DSH Base')
  assert.equal(byId.get('bundle:@local/dsh-disk-monitor').title, 'DSH Disk Monitor')
  assert.equal(byId.has('bundle:@deepseek-ai/dsh-base'), true)
})

test('mergePluginSources replaces a raw package-name meta title with a readable fallback', () => {
  const merged = mergePluginSources([], [
    bundle('@deepseek-ai/dsh-base', { title: '@deepseek-ai/dsh-base' }),
  ])
  const app = merged.find((row) => row.itemId === 'bundle:@deepseek-ai/dsh-base')
  assert.equal(app?.title, 'DSH Base')
})

test('mergePluginSources drops icon URLs shared by several apps (generic fallback art)', () => {
  const shared = 'data:image/svg+xml;base64,U0hBUkVE'
  const unique = 'data:image/svg+xml;base64,VU5JUVVF'
  const merged = mergePluginSources(
    [],
    [
      bundle('@scope/alpha', { title: 'Alpha', iconUrl: shared }),
      bundle('@scope/beta', { title: 'Beta', iconUrl: shared }),
      bundle('@scope/gamma', { title: 'Gamma', iconUrl: unique }),
    ],
  )
  const byId = new Map(merged.map((app) => [app.itemId, app]))
  assert.equal(byId.get('bundle:@scope/alpha').iconUrl, undefined)
  assert.equal(byId.get('bundle:@scope/beta').iconUrl, undefined)
  // A unique real icon stays untouched.
  assert.equal(byId.get('bundle:@scope/gamma').iconUrl, unique)
})

test('workspace display names mirror DSH workspaceDisplayTitle + workspace.defaultName', () => {
  assert.equal(defaultWorkspaceName('zh-CN'), '默认工作区')
  assert.equal(defaultWorkspaceName('en-US'), 'Default workspace')
  assert.equal(defaultWorkspaceName('ja-JP'), 'デフォルトワークスペース')
  assert.equal(defaultWorkspaceName('de-DE'), 'Standardarbeitsbereich')
  assert.equal(defaultWorkspaceName('fr-FR'), 'Espace de travail par défaut')
  assert.equal(defaultWorkspaceName('es-ES'), 'Espacio de trabajo predeterminado')
  assert.equal(defaultWorkspaceName('pt-BR'), 'Espaço de trabalho padrão')
  assert.equal(defaultWorkspaceName('ru-RU'), 'Рабочая область по умолчанию')
  assert.equal(
    resolveWorkspaceDisplayTitle('default-workspace', '/home/u/default-workspace', 'zh-CN'),
    '默认工作区',
  )
  assert.equal(
    resolveWorkspaceDisplayTitle('default-workspace', '/home/u/default-workspace', 'en-US'),
    'Default workspace',
  )
  // Host-provided translation wins over the local fallback table.
  assert.equal(
    resolveWorkspaceDisplayTitle('default-workspace', '/x/default-workspace', 'en-US', 'My default'),
    'My default',
  )
  // User-renamed and ordinary workspaces read verbatim.
  assert.equal(resolveWorkspaceDisplayTitle('Project Alpha', '/x/alpha', 'zh-CN'), 'Project Alpha')
  assert.equal(resolveWorkspaceDisplayTitle('default-workspace backup', '/x/dw', 'zh-CN'), 'default-workspace backup')
  // Blank title falls back to the folder basename, localized when it is the default folder.
  assert.equal(resolveWorkspaceDisplayTitle('  ', 'alpha', 'zh-CN'), 'alpha')
  assert.equal(resolveWorkspaceDisplayTitle(undefined, 'default-workspace', 'zh-CN'), '默认工作区')
})

const css = readFileSync(new URL('../src/client/widgets/ecosys.css', import.meta.url), 'utf8')

test('widget menu uses a persistent 44px hit target with a compact visual face', () => {
  const moreBtn = css.match(/\.dsh-lp-widget-more-btn \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(moreBtn, /width:\s*44px;/u)
  assert.match(moreBtn, /height:\s*44px;/u)
  assert.match(moreBtn, /opacity:\s*0\.62;/u)
  assert.doesNotMatch(moreBtn, /opacity:\s*0;/u)
  const face = css.match(/\.dsh-lp-widget-more-btn::before \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(face, /width:\s*24px;/u)
  assert.match(face, /height:\s*24px;/u)
  assert.match(face, /top:\s*10px;/u)
  assert.match(face, /right:\s*10px;/u)
})

test('widget card is a touch-drag surface while controls keep manipulation gestures', () => {
  const card = css.match(/(?:^|\n)\.dsh-lp-widget-card \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(card, /touch-action:\s*none;/u)
  assert.match(
    css,
    /\.dsh-lp-widget-card button,[\s\S]*?\[data-lp-widget-scroll='true'\] \{\s*touch-action:\s*manipulation;/u,
  )
})

test('widget glass on wallpapers is denser without changing the default glass', () => {
  assert.match(css, /\.dsh-lp-on-wallpaper \.dsh-lp-widget-card \{\s*--lp-glass-bg: rgba\(255, 255, 255, 0\.93\);/u)
  assert.match(
    css,
    /\.dsh-lp-on-wallpaper \.dsh-lp-widget-card\[data-color-scheme='dark'\] \{\s*--lp-glass-bg: rgba\(28, 31, 38, 0\.9\);/u,
  )
  // The default light glass token stays at 0.72 so presets are untouched.
  assert.match(css, /--lp-glass-bg: rgba\(255, 255, 255, 0\.72\);/u)
})

function srgbChannel(value) {
  const s = value / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
function luminance({ r, g, b }) {
  return 0.2126 * srgbChannel(r) + 0.7152 * srgbChannel(g) + 0.0722 * srgbChannel(b)
}
function over(top, bottom, alpha) {
  return {
    r: top.r * alpha + bottom.r * (1 - alpha),
    g: top.g * alpha + bottom.g * (1 - alpha),
    b: top.b * alpha + bottom.b * (1 - alpha),
  }
}
function contrast(a, b) {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

test('static worst-case WCAG check: 0.93 light / 0.90 dark glass keeps secondary widget copy >= 4.5:1', () => {
  // Worst-case photos cover both luminance extremes plus saturated hues; a linear
  // alpha composite of an sRGB backdrop bounds every real pixel between these.
  const backdrops = [
    { r: 0, g: 0, b: 0 },
    { r: 255, g: 255, b: 255 },
    { r: 255, g: 214, b: 0 },
    { r: 255, g: 59, b: 48 },
    { r: 0, g: 200, b: 120 },
    { r: 100, g: 60, b: 255 },
  ]
  const lightGlass = { r: 255, g: 255, b: 255 }
  const darkGlass = { r: 28, g: 31, b: 38 }
  const lightSecondary = { r: 75, g: 85, b: 99 } // --lp-ink-muted light fallback #4b5563
  const darkSecondary = { r: 148, g: 163, b: 184 } // --lp-ink-muted dark fallback #94a3b8
  for (const backdrop of backdrops) {
    const lightSurface = over(lightGlass, backdrop, 0.93)
    const darkSurface = over(darkGlass, backdrop, 0.9)
    assert.ok(
      contrast(lightSecondary, lightSurface) >= 4.5,
      `light contrast over ${JSON.stringify(backdrop)} = ${contrast(lightSecondary, lightSurface).toFixed(2)}`,
    )
    assert.ok(
      contrast(darkSecondary, darkSurface) >= 4.5,
      `dark contrast over ${JSON.stringify(backdrop)} = ${contrast(darkSecondary, darkSurface).toFixed(2)}`,
    )
  }
})
