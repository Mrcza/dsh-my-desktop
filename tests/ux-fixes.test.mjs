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

test('widget menu hides cleanly at rest while keeping a 44px hit target and hover/touch reveal', () => {
  const moreBtn = widgetsCss.match(/\.dsh-lp-widget-more-btn \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(moreBtn, /width:\s*44px;/u)
  assert.match(moreBtn, /height:\s*44px;/u)
  assert.match(moreBtn, /opacity:\s*0;/u)
  assert.match(moreBtn, /pointer-events:\s*auto;/u)
  const face = widgetsCss.match(/\.dsh-lp-widget-more-btn::before \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(face, /width:\s*24px;/u)
  assert.match(face, /height:\s*24px;/u)
  assert.match(face, /top:\s*10px;/u)
  assert.match(face, /right:\s*10px;/u)
  assert.match(
    widgetsCss,
    /\.dsh-lp-widget-card:hover \.dsh-lp-widget-more-btn,[\s\S]*?opacity:\s*0\.9;/u,
  )
  assert.match(
    widgetsCss,
    /@media \(hover: none\) \{\s*\.dsh-lp-widget-more-btn \{\s*opacity:\s*0\.45;\s*\}\s*\}/u,
  )
  // WidgetCard now shares ContextMenu.tsx; legacy .dsh-lp-widget-menu-backdrop is removed.
  assert.doesNotMatch(widgetsCss, /\.dsh-lp-widget-menu-backdrop\b/u)
  const contextBackdrop =
    overlaysCss.match(/\.dsh-lp-context-menu-backdrop \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(contextBackdrop, /-webkit-app-region:\s*no-drag;/u)
})

test('widget card is a touch-drag surface while controls keep manipulation gestures', () => {
  const card = widgetsCss.match(/(?:^|\n)\.dsh-lp-widget-card \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(card, /touch-action:\s*none;/u)
  assert.match(
    widgetsCss,
    /\.dsh-lp-widget-card button,[\s\S]*?\[data-lp-widget-scroll='true'\] \{\s*touch-action:\s*manipulation;/u,
  )
})

test('Phase 1 Apple liquid frosted glass tokens provide translucent optical wallpaper glass', () => {
  // Opaque wallpaper plates must be gone.
  assert.doesNotMatch(allCss, /rgba\(255,\s*255,\s*255,\s*0\.93\)/u)
  assert.doesNotMatch(allCss, /rgba\(28,\s*31,\s*38,\s*0\.9\)/u)

  // Light wallpaper liquid glass stays translucent (0.52..0.60) with 32px saturate(190%) brightness(1.04).
  const lightWpBlock =
    tokensCss.match(/\.dsh-lp-root\.dsh-lp-on-wallpaper(?:,\s*[^{]*)?\s*\{([^}]*)\}/u)?.[1] ?? ''
  const lightAlpha = Number(
    lightWpBlock.match(/--lp-glass-bg:\s*rgba\(255,\s*255,\s*255,\s*(0\.\d+)\)/u)?.[1],
  )
  assert.ok(lightAlpha >= 0.52 && lightAlpha <= 0.60, `light glass alpha ${lightAlpha} out of 0.52..0.60`)
  assert.match(lightWpBlock, /--lp-glass-blur:\s*blur\(32px\)\s*saturate\(190%\)\s*brightness\(1\.04\);/u)
  assert.match(lightWpBlock, /--lp-glass-border:\s*rgba\(255,\s*255,\s*255,\s*0\.48\);/u)
  assert.match(lightWpBlock, /--lp-glass-specular:/u)

  // Dark wallpaper liquid glass stays airy (0.42..0.50) with 34px saturate(195%) brightness(1.08).
  const darkWpBlock =
    tokensCss.match(/\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\](?:,\s*[^{]*)?\s*\{([^}]*)\}/u)?.[1] ?? ''
  const darkAlpha = Number(
    darkWpBlock.match(/--lp-glass-bg:\s*rgba\(30,\s*34,\s*46,\s*(0\.\d+)\)/u)?.[1],
  )
  assert.ok(darkAlpha >= 0.42 && darkAlpha <= 0.50, `dark glass alpha ${darkAlpha} out of 0.42..0.50`)
  assert.match(darkWpBlock, /--lp-glass-blur:\s*blur\(34px\)\s*saturate\(195%\)\s*brightness\(1\.08\);/u)
  assert.match(darkWpBlock, /--lp-glass-border:\s*rgba\(255,\s*255,\s*255,\s*0\.14\);/u)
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
  assert.match(spotlightCss, /\.dsh-lp-spotlight-topbar\b/u)
  assert.match(spotlightCss, /\.dsh-lp-spotlight-close-btn\b/u)

  // Pulse 2x1 symmetric padding (zero permanent right dead space) & dark host selectors remain intact.
  const pulse2x1 = widgetsCss.match(/\.dsh-lp-pulse--2x1\s*\{([^}]*)\}/u)?.[1] ?? ''
  assert.match(pulse2x1, /padding:\s*16px\s+12px\s+8px\s+12px;/u)
  assert.doesNotMatch(pulse2x1, /padding:\s*12px\s+48px\b/u)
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

test('iPadOS desktop grid geometry: fixed square-ish tracks, centered stage, and 1:1 2x2 widget aspect ratio', () => {
  const px = (css, name) => Number(css.match(new RegExp(`${name}:\\s*(\\d+(?:\\.\\d+)?)px;`, 'u'))?.[1])

  // 5-col standard geometry tokens
  const iconSize = px(tokensCss, '--lp-icon-size')
  const cellW = px(tokensCss, '--lp-cell-width')
  const cellH = px(tokensCss, '--lp-cell-height')
  const colGap = px(tokensCss, '--lp-grid-col-gap')
  const rowGap = px(tokensCss, '--lp-grid-row-gap')
  const padTop = px(tokensCss, '--lp-widget-pad-top')
  const padBottom = px(tokensCss, '--lp-widget-pad-bottom')

  assert.equal(iconSize, 68)
  assert.ok(cellW >= 96 && cellW <= 104, `5-col cellWidth ${cellW}px should be in 96..104px`)
  assert.ok(colGap >= 36 && colGap <= 44, `5-col colGap ${colGap}px should be in 36..44px`)

  const insetX = (cellW - iconSize) / 2
  assert.ok(insetX >= 14 && insetX <= 16, `insetX ${insetX}px should stay in 14..16px`)

  // 2x2 widget rendered aspect ratio must stay in 0.95..1.08 (near 1:1 square)
  const w2x2 = 2 * cellW + colGap - 2 * insetX
  const h2x2 = 2 * cellH + rowGap - padTop - padBottom
  const ratio2x2 = w2x2 / h2x2
  assert.ok(
    ratio2x2 >= 0.95 && ratio2x2 <= 1.08,
    `5-col 2x2 widget ratio ${ratio2x2.toFixed(3)} (${w2x2}x${h2x2}) out of 0.95..1.08`,
  )

  // 8-col, 7-col, 4-col, and 3-col geometry overrides exist and satisfy iPadOS alignment & 2x2 square ratio
  assert.match(tokensCss, /\.dsh-lp-root\[data-cols='8'\]\s*\{/u)
  assert.match(tokensCss, /\.dsh-lp-root\[data-cols='7'\]\s*\{/u)
  assert.match(tokensCss, /\.dsh-lp-root\[data-cols='4'\]\s*\{/u)
  assert.match(tokensCss, /\.dsh-lp-root\[data-cols='3'\],\s*\.dsh-lp-root\[data-compact='true'\]\s*\{/u)

  for (const cols of [7, 8]) {
    const block =
      tokensCss.match(new RegExp(`\\.dsh-lp-root\\[data-cols='${cols}'\\]\\s*\\{([^}]*)\\}`, 'u'))?.[1] ??
      ''
    const cIcon = px(block, '--lp-icon-size')
    const cW = px(block, '--lp-cell-width')
    const cH = px(block, '--lp-cell-height')
    const cColGap = px(block, '--lp-grid-col-gap')
    const cRowGap = px(block, '--lp-grid-row-gap')
    const cInsetX = (cW - cIcon) / 2
    assert.ok(cInsetX >= 14 && cInsetX <= 16, `${cols}-col insetX ${cInsetX}px should stay in 14..16px`)
    const cW2x2 = 2 * cW + cColGap - 2 * cInsetX
    const cH2x2 = 2 * cH + cRowGap - padTop - padBottom
    const cRatio = cW2x2 / cH2x2
    assert.ok(
      cRatio >= 0.95 && cRatio <= 1.08,
      `${cols}-col 2x2 widget ratio ${cRatio.toFixed(3)} (${cW2x2}x${cH2x2}) out of 0.95..1.08`,
    )
  }

  // Fixed-track fit-content stage with safe minmax shrink & aligned widget padding
  const gridBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-grid \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(
    gridBlock,
    /grid-template-columns:\s*repeat\(var\(--dsh-lp-cols\),\s*minmax\(0,\s*var\(--lp-cell-width\)\)\);/u,
  )
  assert.match(
    gridBlock,
    /grid-template-rows:\s*repeat\(var\(--dsh-lp-rows\),\s*minmax\(0,\s*var\(--lp-cell-height\)\)\);/u,
  )
  assert.match(gridBlock, /width:\s*fit-content;/u)
  assert.match(gridBlock, /max-width:\s*100%;/u)
  assert.match(gridBlock, /height:\s*fit-content;/u)

  const widgetCellBlock =
    desktopCss.match(/(?:^|\n)\.dsh-lp-grid-cell-widget \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(
    widgetCellBlock,
    /padding:\s*var\(--lp-widget-pad-top\)\s+var\(--lp-cell-inset-x\)\s+var\(--lp-widget-pad-bottom\);/u,
  )
})

test('iPadOS icon label typography, wallpaper shadow, and footer/Spotlight vertical rhythm', () => {
  const tileBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-tile \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(tileBlock, /gap:\s*7px;/u)

  const labelBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-tile-label \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(labelBlock, /font-size:\s*12px;/u)
  assert.match(labelBlock, /font-weight:\s*500;/u)
  assert.match(labelBlock, /line-height:\s*1\.25;/u)
  assert.match(labelBlock, /letter-spacing:\s*-0\.01em;/u)
  assert.match(labelBlock, /-webkit-line-clamp:\s*2;/u)
  assert.match(labelBlock, /text-overflow:\s*ellipsis;/u)

  const wpBlock = tokensCss.match(/\.dsh-lp-root\.dsh-lp-on-wallpaper(?:,\s*[^{]*)?\s*\{([^}]*)\}/u)?.[1] ?? ''
  assert.match(
    wpBlock,
    /--lp-tile-label-shadow:\s*0 1px 2px rgba\(0,\s*0,\s*0,\s*0\.45\),\s*0 2px 8px rgba\(0,\s*0,\s*0,\s*0\.28\);/u,
  )

  const footerBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-footer \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(footerBlock, /gap:\s*14px;/u)
  assert.match(footerBlock, /padding:\s*10px 20px 24px;/u)
  assert.doesNotMatch(desktopCss, /\.dsh-lp-root\[data-compact='true'\]\s+\.dsh-lp-footer\b/u)

  const dotsSlotBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-page-dots-slot \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(dotsSlotBlock, /height:\s*32px;/u)

  const dockBlock = spotlightCss.match(/(?:^|\n)\.dsh-lp-spotlight-dock \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(dockBlock, /padding:\s*0 16px;/u)

  const pillBlock = spotlightCss.match(/(?:^|\n)\.dsh-lp-spotlight-pill \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(pillBlock, /width:\s*min\(420px,\s*100%\);/u)
  assert.match(pillBlock, /height:\s*44px;/u)
})

test('only the guarded header window-drag region declares a draggable app-region', async () => {
  const { LEADING_HOME_BUTTON_CSS } = await import('../src/client/sidebar/leading-home-button.ts')
  const { SIDEBAR_SIMPLIFY_CSS } = await import('../src/client/sidebar/sidebar-style.ts')

  const rootBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-root \{([^}]*)\}/u)?.[1] ?? ''
  assert.doesNotMatch(rootBlock, /(?:-webkit-)?app-region:\s*drag\b/u)

  const nonDesktopCss = [
    tokensCss,
    widgetsCss,
    spotlightCss,
    overlaysCss,
    LEADING_HOME_BUTTON_CSS,
    SIDEBAR_SIMPLIFY_CSS,
  ].join('\n')
  assert.doesNotMatch(nonDesktopCss, /(?:-webkit-)?app-region:\s*drag\b/u)

  const dragRegionBase =
    desktopCss.match(/(?:^|\n)\.dsh-lp-window-drag-region \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(dragRegionBase, /pointer-events:\s*none;/u)
  assert.match(dragRegionBase, /-webkit-app-region:\s*no-drag;/u)

  const toolbarBlock = desktopCss.match(/(?:^|\n)\.dsh-lp-toolbar \{([^}]*)\}/u)?.[1] ?? ''
  assert.match(toolbarBlock, /-webkit-app-region:\s*no-drag;/u)

  const scopedDragRulePattern =
    /(?:^|\n)\.dsh-lp-root\[data-desktop-active='true'\] \.dsh-lp-window-drag-region\[data-window-drag='true'\] \{([^}]*)\}/u
  const scopedDragBlock = desktopCss.match(scopedDragRulePattern)?.[1] ?? ''
  assert.match(scopedDragBlock, /pointer-events:\s*auto;/u)
  assert.match(scopedDragBlock, /-webkit-app-region:\s*drag;/u)

  const desktopCssWithoutScopedDrag = desktopCss.replace(scopedDragRulePattern, '')
  assert.doesNotMatch(desktopCssWithoutScopedDrag, /(?:-webkit-)?app-region:\s*drag\b/u)
})

