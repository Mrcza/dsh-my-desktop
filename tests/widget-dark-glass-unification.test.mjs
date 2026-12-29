/**
 * Regression test suite for unified Dark Brushed Metal & Clear Glass (`tinted`)
 * visual language across desktop widgets, folders/FolderModal,
 * WidgetGalleryDrawer previews, widget DragGhost, and edit-mode remove badges.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const read = (relPath) => readFileSync(resolve(ROOT, relPath), 'utf8')

const tokensCss = read('src/client/styles/tokens.css')
const desktopCss = read('src/client/styles/desktop.css')
const overlaysCss = read('src/client/styles/overlays.css')
const widgetsCss = read('src/client/styles/widgets.css')

const desktopGridTsx = read('src/client/desktop/DesktopGrid.tsx')
const myDesktopViewTsx = read('src/client/desktop/MyDesktopView.tsx')
const splitStageTsx = read('src/client/desktop/SplitDesktopStage.tsx')
const indexTsx = read('src/client/index.tsx')
const widgetCardTsx = read('src/client/widgets/WidgetCard.tsx')
const galleryDrawerTsx = read('src/client/widgets/WidgetGalleryDrawer.tsx')
const clockWidgetTsx = read('src/client/widgets/ClockWidget.tsx')

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

function assertBalancedBraces(css, name) {
  let depth = 0
  let minDepth = 0
  const stripped = stripCssComments(css)
  for (let i = 0; i < stripped.length; i += 1) {
    if (stripped[i] === '{') depth += 1
    else if (stripped[i] === '}') depth -= 1
    if (depth < minDepth) minDepth = depth
  }
  assert.equal(minDepth, 0, `${name} contains unexpected closing brace`)
  assert.equal(depth, 0, `${name} has unbalanced braces (final depth=${depth})`)
}

function extractMediaBlock(css, queryRegex) {
  const globalRegex = new RegExp(
    queryRegex.source,
    queryRegex.flags.includes('g') ? queryRegex.flags : `${queryRegex.flags}g`,
  )
  const blocks = []
  let match
  while ((match = globalRegex.exec(css)) !== null) {
    const start = css.indexOf('{', match.index)
    assert.ok(start >= 0)
    let depth = 0
    let closed = false
    for (let i = start; i < css.length; i += 1) {
      if (css[i] === '{') depth += 1
      else if (css[i] === '}') {
        depth -= 1
        if (depth === 0) {
          blocks.push(css.slice(start + 1, i))
          closed = true
          break
        }
      }
    }
    assert.ok(closed, `Unclosed media block matching ${queryRegex}`)
  }
  assert.ok(blocks.length > 0, `Missing media block matching ${queryRegex}`)
  return blocks.join('\n')
}

test('All 4 stylesheets have balanced braces and zero Classic (default) style regressions', () => {
  for (const [name, css] of [
    ['tokens.css', tokensCss],
    ['desktop.css', desktopCss],
    ['overlays.css', overlaysCss],
    ['widgets.css', widgetsCss],
  ]) {
    assertBalancedBraces(css, name)
    const stripped = stripCssComments(css)
    assert.equal(
      /\[data-icon-style=['"]default['"]\]/.test(stripped),
      false,
      `${name} must not override data-icon-style='default'`,
    )
    assert.equal(
      /\[data-icon-style\]/.test(stripped),
      false,
      `${name} must not use bare [data-icon-style] selectors that could affect 'default'`,
    )
  }
})

test('iconStyle and iconGlassTone propagate across grid, split stage, widget cards, and gallery drawer', () => {
  assert.match(desktopGridTsx, /readonly iconStyle\?: IconStylePreset/u)
  assert.match(desktopGridTsx, /readonly iconGlassTone\?: IconGlassTone/u)
  assert.match(myDesktopViewTsx, /iconStyle=\{iconStyle\}/u)
  assert.match(myDesktopViewTsx, /iconGlassTone=\{iconGlassTone\}/u)
  assert.match(splitStageTsx, /iconStyle=\{iconStyle\}/u)
  assert.match(splitStageTsx, /iconGlassTone=\{iconGlassTone\}/u)
  assert.match(indexTsx, /<WidgetCard[\s\S]*?iconStyle=\{iconStyle\}[\s\S]*?iconGlassTone=\{iconGlassTone\}/u)
  assert.match(indexTsx, /<WidgetGalleryDrawer[\s\S]*?iconStyle=\{iconStyle\}[\s\S]*?iconGlassTone=\{iconGlassTone\}/u)

  assert.match(widgetCardTsx, /data-glass-style=\{glassStyle\}/u)
  assert.match(widgetCardTsx, /data-icon-style=\{iconStyle\}/u)
  assert.match(widgetCardTsx, /data-icon-glass-tone=\{iconGlassTone\}/u)

  assert.match(galleryDrawerTsx, /createPortal\(/u)
  assert.match(galleryDrawerTsx, /PreviewErrorBoundary/u)
  assert.doesNotMatch(galleryDrawerTsx, /renderSlot\(/u)
  assert.match(galleryDrawerTsx, /data-icon-style=\{iconStyle\}/u)
  assert.match(galleryDrawerTsx, /data-icon-glass-tone=\{iconGlassTone\}/u)
})

test('Shared dark brushed-metal tokens are defined in tokens.css and consumed across desktop, overlays, and widgets', () => {
  const darkTokens = [
    '--lp-dark-surface-bg',
    '--lp-dark-surface-sheen',
    '--lp-dark-surface-shadow',
    '--lp-dark-surface-shadow-hover',
    '--lp-dark-sub-bg',
    '--lp-dark-sub-bg-hover',
    '--lp-dark-sub-border',
    '--lp-dark-sub-border-strong',
  ]
  for (const token of darkTokens) {
    assert.ok(tokensCss.includes(`${token}:`), `tokens.css must define ${token}`)
  }
  for (const [name, css] of [
    ['desktop.css', desktopCss],
    ['overlays.css', overlaysCss],
    ['widgets.css', widgetsCss],
  ]) {
    assert.ok(css.includes('--lp-dark-surface-bg'), `${name} must consume --lp-dark-surface-bg`)
    assert.ok(css.includes('--lp-dark-surface-sheen'), `${name} must consume --lp-dark-surface-sheen`)
    assert.ok(css.includes('--lp-dark-surface-shadow'), `${name} must consume --lp-dark-surface-shadow`)
  }
})

test('widgets.css enforces pure-CSS Clear Glass stack, zero SVG refraction, and covers all 5 built-in widgets', () => {
  const stripped = stripCssComments(widgetsCss)
  assert.equal(/oklch\(/i.test(stripped), false, 'widgets.css must not use oklch()')
  assert.equal(/backdrop-filter:\s*url\(/i.test(stripped), false, 'widgets.css must not use SVG backdrop-filter url()')
  assert.equal(stripped.includes('--lp-tint-refract'), false, 'widgets.css must not reference --lp-tint-refract-*')

  // Stacking readiness
  assert.match(widgetsCss, /\.dsh-lp-widget-card\s*\{[^}]*isolation:\s*isolate;/u)
  assert.match(widgetsCss, /\.dsh-lp-widget-inner\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*1;/u)

  // Hollow conic Fresnel rim
  assert.match(widgetsCss, /mask-composite:\s*exclude;/u)
  assert.match(widgetsCss, /-webkit-mask-composite:\s*xor;/u)
  assert.match(widgetsCss, /conic-gradient\(\s*from 225deg/u)

  // 3 glass tiers + both tones + fallback selectors
  assert.match(widgetsCss, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='light'\]\[data-glass-style='crystal'\]/u)
  assert.match(widgetsCss, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='dark'\]\[data-glass-style='crystal'\]/u)
  assert.match(widgetsCss, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='light'\]\[data-glass-style='high-contrast'\]/u)
  assert.match(widgetsCss, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='dark'\]\[data-glass-style='high-contrast'\]/u)
  assert.match(widgetsCss, /:not\(\[data-icon-glass-tone\]\):not\(\[data-color-scheme='dark'\]\)/u)
  assert.match(widgetsCss, /\[data-color-scheme='dark'\]:not\(\[data-icon-glass-tone\]\)/u)

  // All 5 built-in widgets covered + ClockWidget useId() dark dial gradient
  assert.match(clockWidgetTsx, /useId\(\)/u)
  assert.match(clockWidgetTsx, /--lp-analog-dial-fill-dark/u)
  assert.match(clockWidgetTsx, /#1d212a/u)
  assert.match(clockWidgetTsx, /#14171e/u)
  assert.match(widgetsCss, /\.dsh-lp-drawer-backdrop\[data-icon-style='dark'\] \.dsh-lp-widget-card \.dsh-lp-clock \.dsh-lp-analog-dial-bg/u)
  assert.match(widgetsCss, /\.dsh-lp-approvals\.has-pending/u)
  assert.match(widgetsCss, /\.dsh-lp-pill-btn--primary/u)
  assert.match(widgetsCss, /\.dsh-lp-deepseek-phase-pill\.is-peak/u)
  assert.match(widgetsCss, /\.dsh-lp-deepseek-timeline-cursor/u)
  assert.match(widgetsCss, /\.dsh-lp-recent-empty-cta/u)
  assert.match(widgetsCss, /\.dsh-lp-pulse-kpi/u)
  assert.match(widgetsCss, /\.dsh-lp-pulse-ws-pill/u)
})

test('desktop.css and overlays.css unify FolderModal, Gallery preview stage, widget surface, drag ghost, and edit remove badge', () => {
  for (const selector of [
    '.dsh-lp-widget-surface',
    '.dsh-lp-widget-drag-ghost',
    '.dsh-lp-jiggle-remove-btn.is-widget',
    '.dsh-lp-folder-squircle',
  ]) {
    assert.ok(desktopCss.includes(selector), `desktop.css must style ${selector}`)
  }
  assert.match(desktopCss, /\[data-icon-style='dark'\] \.dsh-lp-tile:hover \.dsh-lp-folder-squircle/u)
  assert.match(desktopCss, /\[data-icon-style='dark'\] \.dsh-lp-widget-drag-ghost/u)
  assert.match(desktopCss, /\[data-icon-style='tinted'\][\s\S]*?\.dsh-lp-widget-drag-ghost/u)
  assert.match(desktopCss, /\[data-icon-style='dark'\] \.dsh-lp-jiggle-remove-btn\.is-widget/u)
  assert.match(desktopCss, /\[data-icon-style='tinted'\][\s\S]*?\.dsh-lp-jiggle-remove-btn\.is-widget/u)

  assert.match(overlaysCss, /\[data-icon-style='dark'\] \.dsh-lp-folder-modal/u)
  assert.match(overlaysCss, /\[data-icon-style='tinted'\][\s\S]*?\.dsh-lp-folder-modal/u)
  assert.match(overlaysCss, /\.dsh-lp-folder-close/u)
  assert.match(overlaysCss, /\[data-icon-style='dark'\] \.dsh-lp-gallery-preview-stage/u)
  assert.match(overlaysCss, /\[data-icon-style='tinted'\][\s\S]*?\.dsh-lp-gallery-preview-stage/u)
})

test('Accessibility media queries cover dark & tinted widgets, folder modal, and surfaces with [data-glass-style] specificity parity', () => {
  const widgetReduced = extractMediaBlock(widgetsCss, /@media \(prefers-reduced-transparency: reduce\)/u)
  const widgetContrast = extractMediaBlock(widgetsCss, /@media \(prefers-contrast: more\)/u)
  const widgetForced = extractMediaBlock(widgetsCss, /@media \(forced-colors: active\)/u)

  assert.match(widgetReduced, /\[data-icon-style='dark'\]\[data-glass-style\] \.dsh-lp-widget-card/u)
  assert.match(widgetReduced, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='light'\]\[data-glass-style\] \.dsh-lp-widget-card/u)
  assert.match(widgetReduced, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='dark'\]\[data-glass-style\] \.dsh-lp-widget-card/u)
  assert.match(widgetReduced, /background:\s*#f4f6fa\s*!important;/u)
  assert.match(widgetReduced, /background:\s*#1c202a\s*!important;/u)
  assert.match(widgetReduced, /:not\(\[data-icon-glass-tone\]\):not\(\[data-color-scheme='dark'\]\) \.dsh-lp-widget-card \.dsh-lp-clock \.dsh-lp-analog-dial-bg/u)
  assert.match(widgetReduced, /\[data-color-scheme='dark'\]:not\(\[data-icon-glass-tone\]\) \.dsh-lp-widget-card \.dsh-lp-clock \.dsh-lp-analog-dial-bg/u)

  assert.match(widgetContrast, /\[data-icon-style='dark'\]\[data-glass-style\] \.dsh-lp-widget-card/u)
  assert.match(widgetContrast, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='light'\]\[data-glass-style\] \.dsh-lp-widget-card/u)
  assert.match(widgetContrast, /\[data-icon-style='tinted'\]\[data-icon-glass-tone='dark'\]\[data-glass-style\] \.dsh-lp-widget-card/u)

  assert.match(widgetForced, /Canvas !important/u)
  assert.match(widgetForced, /CanvasText !important/u)

  const overlayReduced = extractMediaBlock(overlaysCss, /@media \(prefers-reduced-transparency: reduce\)/u)
  const overlayContrast = extractMediaBlock(overlaysCss, /@media \(prefers-contrast: more\)/u)
  const overlayForced = extractMediaBlock(overlaysCss, /@media \(forced-colors: active\)/u)
  assert.match(overlayReduced, /\.dsh-lp-folder-modal::before/u)
  assert.match(overlayContrast, /\[data-glass-style\][\s\S]*?\.dsh-lp-folder-modal/u)
  assert.match(overlayForced, /\[data-icon-style='dark'\][\s\S]*?\.dsh-lp-gallery-preview-stage/u)
  assert.match(overlayForced, /\[data-icon-style='tinted'\][\s\S]*?\.dsh-lp-gallery-preview-stage/u)

  const desktopForced = extractMediaBlock(desktopCss, /@media \(forced-colors: active\)/u)
  assert.match(desktopForced, /\[data-icon-style='dark'\] \.dsh-lp-widget-surface/u)
  assert.match(desktopForced, /\[data-icon-style='dark'\] \.dsh-lp-widget-drag-ghost/u)
})
