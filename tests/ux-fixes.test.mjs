/**
 * Regression tests for the UX-fix batch & Phase 1 modular Apple liquid glass
 * design system: readable bundle title fallback, duplicate-icon demotion,
 * workspace display-name localization, single-source CSS tokens, Z-index
 * ladder, liquid frosted glass optics, and reference-counted `<style>` leases.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { mergePluginSources, readableBundleTitle } from '../src/shared/plugin-merge.ts'
import {
  defaultWorkspaceName,
  resolveWorkspaceDisplayTitle,
} from '../src/shared/workspace-name.ts'
import {
  getScopedStyleLeaseCount,
  installScopedStyle,
} from '../src/client/styles/style-registry.ts'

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
  assert.equal(
    resolveWorkspaceDisplayTitle('default-workspace', '/x/default-workspace', 'en-US', 'My default'),
    'My default',
  )
  assert.equal(resolveWorkspaceDisplayTitle('Project Alpha', '/x/alpha', 'zh-CN'), 'Project Alpha')
  assert.equal(resolveWorkspaceDisplayTitle('default-workspace backup', '/x/dw', 'zh-CN'), 'default-workspace backup')
  assert.equal(resolveWorkspaceDisplayTitle('  ', 'alpha', 'zh-CN'), 'alpha')
  assert.equal(resolveWorkspaceDisplayTitle(undefined, 'default-workspace', 'zh-CN'), '默认工作区')
})

const tokensCss = readFileSync(new URL('../src/client/styles/tokens.css', import.meta.url), 'utf8')
const desktopCss = readFileSync(new URL('../src/client/styles/desktop.css', import.meta.url), 'utf8')
const widgetsCss = readFileSync(new URL('../src/client/styles/widgets.css', import.meta.url), 'utf8')
const spotlightCss = readFileSync(new URL('../src/client/styles/spotlight.css', import.meta.url), 'utf8')
const overlaysCss = readFileSync(new URL('../src/client/styles/overlays.css', import.meta.url), 'utf8')
const allCss = [tokensCss, desktopCss, widgetsCss, spotlightCss, overlaysCss].join('\n')

test('widget menu uses a persistent 44px hit target with a compact visual face', () => {
  const moreBtn = widgetsCss.match(/\.dsh-lp-widget-more-btn \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(moreBtn, /width:\s*44px;/u)
  assert.match(moreBtn, /height:\s*44px;/u)
  assert.match(moreBtn, /opacity:\s*0\.62;/u)
  assert.doesNotMatch(moreBtn, /opacity:\s*0;/u)
  const face = widgetsCss.match(/\.dsh-lp-widget-more-btn::before \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(face, /width:\s*24px;/u)
  assert.match(face, /height:\s*24px;/u)
  assert.match(face, /top:\s*10px;/u)
  assert.match(face, /right:\s*10px;/u)
})

test('widget card is a touch-drag surface while controls keep manipulation gestures', () => {
  const card = widgetsCss.match(/(?:^|\n)\.dsh-lp-widget-card \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(card, /touch-action:\s*none;/u)
  assert.match(
    widgetsCss,
    /\.dsh-lp-widget-card button,[\s\S]*?\[data-lp-widget-scroll='true'\] \{\s*touch-action:\s*manipulation;/u,
  )
})

test('Phase 1 Apple liquid frosted glass tokens replace opaque 0.93/0.90 wallpaper plates', () => {
  // Opaque wallpaper plates must be gone.
  assert.doesNotMatch(allCss, /rgba\(255,\s*255,\s*255,\s*0\.93\)/u)
  assert.doesNotMatch(allCss, /rgba\(28,\s*31,\s*38,\s*0\.9\)/u)

  // Light wallpaper liquid glass stays in 0.62..0.72 translucency with 26px saturate(185%) blur.
  const lightWpBlock =
    tokensCss.match(/\.dsh-lp-root\.dsh-lp-on-wallpaper \{([^}]*)\}/u)?.[1] ?? ''
  const lightAlpha = Number(
    lightWpBlock.match(/--lp-glass-bg:\s*rgba\(255,\s*255,\s*255,\s*(0\.\d+)\)/u)?.[1],
  )
  assert.ok(lightAlpha >= 0.62 && lightAlpha <= 0.72, `light glass alpha ${lightAlpha} out of 0.62..0.72`)
  assert.match(lightWpBlock, /--lp-glass-blur:\s*blur\(26px\)\s*saturate\(185%\);/u)
  assert.match(lightWpBlock, /--lp-glass-specular:/u)

  // Dark wallpaper liquid glass stays in 0.58..0.68 translucency.
  const darkWpBlock =
    tokensCss.match(/\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\] \{([^}]*)\}/u)?.[1] ?? ''
  const darkAlpha = Number(
    darkWpBlock.match(/--lp-glass-bg:\s*rgba\(26,\s*29,\s*38,\s*(0\.\d+)\)/u)?.[1],
  )
  assert.ok(darkAlpha >= 0.58 && darkAlpha <= 0.68, `dark glass alpha ${darkAlpha} out of 0.58..0.68`)
  assert.match(darkWpBlock, /--lp-glass-blur:\s*blur\(26px\)\s*saturate\(185%\);/u)
})

test('Phase 1 CSS architecture: single Z-index ladder, dead selectors removed, Spotlight double-header gone', () => {
  const zVal = (name) => Number(tokensCss.match(new RegExp(`${name}:\\s*(\\d+);`, 'u'))?.[1])
  assert.ok(zVal('--lp-z-drag-ghost') > zVal('--lp-z-context-menu'))
  assert.ok(zVal('--lp-z-context-menu') > zVal('--lp-z-conflict-modal'))
  assert.ok(zVal('--lp-z-conflict-modal') > zVal('--lp-z-modal'))
  assert.ok(zVal('--lp-z-modal') > zVal('--lp-z-drawer'))
  assert.ok(zVal('--lp-z-drawer') > zVal('--lp-z-folder'))
  assert.ok(zVal('--lp-z-folder') > zVal('--lp-z-spotlight'))
  assert.ok(zVal('--lp-z-spotlight') > zVal('--lp-z-toast'))

  // Dead & duplicate selectors must not linger.
  assert.doesNotMatch(allCss, /\.dsh-lp-drawer-panel\b/u)
  assert.doesNotMatch(allCss, /\.dsh-lp-modal-card\b/u)
  assert.doesNotMatch(allCss, /\.dsh-lp-modal-close\b/u)
  assert.doesNotMatch(allCss, /\.dsh-lp-btn\b/u)
  assert.doesNotMatch(spotlightCss, /\.dsh-lp-spotlight-sheet-bar\b/u)
  assert.match(spotlightCss, /\.dsh-lp-spotlight-float-close\b/u)

  // Pulse 2x1 clearance & dark host selectors remain intact.
  const pulse2x1 = widgetsCss.match(/\.dsh-lp-pulse--2x1\s*\{([^}]*)\}/u)?.[1] ?? ''
  assert.match(pulse2x1, /padding:\s*12px\s+48px\s+12px\s+16px;/u)
  assert.match(tokensCss, /body\[data-ds-dark-theme\]\s+\.dsh-lp-widget-card/u)
  assert.match(tokensCss, /body\[data-ds-dark-theme\]\s+\.dsh-lp-modal-backdrop/u)
})

test('Phase 1 reference-counted <style> injector prevents hot-reload unmount collisions', () => {
  const headChildren = []
  const fakeDoc = {
    head: {
      children: headChildren,
      querySelector(selector) {
        const match = selector.match(/data-dsh-my-desktop="([^"]+)"/u)
        if (!match) return null
        return headChildren.find((el) => el.attrs['data-dsh-my-desktop'] === match[1]) ?? null
      },
      appendChild(el) {
        headChildren.push(el)
        return el
      },
    },
    createElement(tag) {
      const node = {
        tagName: tag.toUpperCase(),
        attrs: {},
        textContent: '',
        setAttribute(k, v) {
          this.attrs[k] = v
        },
        remove() {
          const idx = headChildren.indexOf(node)
          if (idx >= 0) headChildren.splice(idx, 1)
        },
      }
      return node
    },
  }

  const disposeA = installScopedStyle('desktop', '.a { color: red; }', fakeDoc)
  assert.equal(headChildren.length, 1)
  assert.equal(getScopedStyleLeaseCount('desktop', fakeDoc), 1)

  const disposeB = installScopedStyle('desktop', '.b { color: blue; }', fakeDoc)
  assert.equal(headChildren.length, 1)
  assert.equal(getScopedStyleLeaseCount('desktop', fakeDoc), 2)
  assert.equal(headChildren[0].textContent, '.b { color: blue; }')

  // Unmounting old instance A must NOT delete active instance B's <style> node.
  disposeA()
  assert.equal(headChildren.length, 1)
  assert.equal(getScopedStyleLeaseCount('desktop', fakeDoc), 1)
  assert.equal(headChildren[0].textContent, '.b { color: blue; }')

  // Idempotent double-dispose of A has no effect on B.
  disposeA()
  assert.equal(headChildren.length, 1)
  assert.equal(getScopedStyleLeaseCount('desktop', fakeDoc), 1)

  // Disposing the final lease B cleanly removes the <style> node.
  disposeB()
  assert.equal(headChildren.length, 0)
  assert.equal(getScopedStyleLeaseCount('desktop', fakeDoc), 0)
})

test('Phase 0 React Rules of Hooks: built-in widgets never invoke hooks conditionally', () => {
  const widgetFiles = [
    '../src/client/widgets/ClockWidget.tsx',
    '../src/client/widgets/RecentSessionsWidget.tsx',
    '../src/client/widgets/WorkspacePulseWidget.tsx',
  ]
  for (const relPath of widgetFiles) {
    const src = readFileSync(new URL(relPath, import.meta.url), 'utf8')
    assert.doesNotMatch(
      src,
      /\?\s*use(?:PanelInfo|Sessions|Workspaces)\(/u,
      `${relPath} must not call hooks conditionally via ternary`,
    )
    assert.doesNotMatch(
      src,
      /use(?:PanelInfo|Sessions|Workspaces)\?\.\(/u,
      `${relPath} must not call hooks via optional chaining`,
    )
  }
})
