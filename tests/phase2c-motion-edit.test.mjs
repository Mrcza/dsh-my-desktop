import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  BLANK_LONG_PRESS_MS,
  FLIP_EASING,
  FLIP_REFLOW_DURATION_MS,
  FOLDER_CLOSE_DURATION_MS,
  GHOST_SETTLE_DURATION_MS,
  buildJiggleCssVars,
  computeFlipDeltas,
  computeFolderTransformOrigin,
  computeJiggleMotionProfile,
  resolveWidgetGhostSummary,
  shouldActivateAppInMode,
} from '../src/client/desktop/motion-state.ts'
import { MY_DESKTOP_DICTIONARIES } from '../src/client/i18n/dictionaries.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const read = (relPath) => readFileSync(resolve(ROOT, relPath), 'utf8')

test('Phase 2C motion constants match iPadOS tactile timing targets', () => {
  assert.equal(GHOST_SETTLE_DURATION_MS, 180)
  assert.equal(BLANK_LONG_PRESS_MS, 500)
  assert.ok(FLIP_REFLOW_DURATION_MS >= 200 && FLIP_REFLOW_DURATION_MS <= 320)
  assert.ok(FOLDER_CLOSE_DURATION_MS >= 160 && FOLDER_CLOSE_DURATION_MS <= 240)
  assert.match(FLIP_EASING, /^cubic-bezier\(/)
})

test('computeFlipDeltas computes exact prev-minus-next deltas and skips excluded/jitter items', () => {
  const prev = new Map([
    ['app:a', { left: 100, top: 200 }],
    ['app:b', { left: 220, top: 200 }],
    ['app:dragged', { left: 340, top: 200 }],
    ['app:still', { left: 460, top: 200 }],
  ])
  const next = new Map([
    ['app:a', { left: 220, top: 200 }], // moved +120px right -> delta -120
    ['app:b', { left: 100, top: 320 }], // moved -120px left, +120px down -> delta +120, -120
    ['app:dragged', { left: 100, top: 200 }], // excluded
    ['app:still', { left: 460.2, top: 200.1 }], // sub-pixel jitter < 0.5px
    ['app:new', { left: 580, top: 200 }], // not in prev
  ])

  const deltas = computeFlipDeltas(prev, next, new Set(['app:dragged']))
  assert.equal(deltas.size, 2)
  assert.deepEqual(deltas.get('app:a'), { dx: -120, dy: 0 })
  assert.deepEqual(deltas.get('app:b'), { dx: 120, dy: -120 })
  assert.equal(deltas.has('app:dragged'), false)
  assert.equal(deltas.has('app:still'), false)
  assert.equal(deltas.has('app:new'), false)
})

test('computeFolderTransformOrigin maps clicked folder center relative to modal shell rect', () => {
  const rect = { left: 400, top: 200, width: 416, height: 480 }
  assert.equal(computeFolderTransformOrigin({ x: 520, y: 310 }, rect), '120px 110px')
  assert.equal(computeFolderTransformOrigin(null, rect), '50% 50%')
  assert.equal(computeFolderTransformOrigin({ x: 520, y: 310 }, null), '50% 50%')
  assert.equal(
    computeFolderTransformOrigin({ x: 520, y: 310 }, { left: 0, top: 0, width: 0, height: 0 }),
    '50% 50%',
  )
  // Extreme coordinates clamp smoothly rather than exploding transform-origin
  assert.equal(computeFolderTransformOrigin({ x: 99999, y: -99999 }, rect), '936px -600px')
})

test('resolveWidgetGhostSummary prefers localized title and never exposes raw widgetId', () => {
  const localized = resolveWidgetGhostSummary('my-desktop:workspace-pulse', '4x2', '工作区脉冲')
  assert.deepEqual(localized, {
    title: '工作区脉冲',
    sizeLabel: '4×2',
    cols: 4,
    rows: 2,
  })

  const fallback = resolveWidgetGhostSummary('launchpad:workspace-pulse', '2x2')
  assert.equal(fallback.title, 'Workspace Pulse')
  assert.equal(fallback.sizeLabel, '2×2')
  assert.ok(!fallback.title.includes(':'))

  const sameAsId = resolveWidgetGhostSummary('my-desktop:clock', '2x1', 'my-desktop:clock')
  assert.equal(sameAsId.title, 'Clock')
  assert.equal(sameAsId.sizeLabel, '2×1')
})

test('shouldActivateAppInMode blocks app launches in edit mode or right after drag', () => {
  assert.equal(shouldActivateAppInMode(false, false), true)
  assert.equal(shouldActivateAppInMode(true, false), false)
  assert.equal(shouldActivateAppInMode(false, true), false)
  assert.equal(shouldActivateAppInMode(true, true), false)
})

test('CSS and component contracts: no double-dimming, iPadOS folder 34px, round close, reduced-motion jiggle off', () => {
  const widgetsCss = read('src/client/styles/widgets.css')
  assert.equal(
    widgetsCss.includes('.dsh-lp-widget-card.is-dragging'),
    false,
    'widgets.css must not double-dim .dsh-lp-widget-card.is-dragging on top of [data-drag-origin]',
  )

  const overlaysCss = read('src/client/styles/overlays.css')
  assert.match(overlaysCss, /\.dsh-lp-folder-modal\s*\{[\s\S]*?border-radius:\s*34px;/)
  assert.match(overlaysCss, /\.dsh-lp-folder-close\s*\{[\s\S]*?corner-shape:\s*round;/)
  assert.match(overlaysCss, /\.dsh-lp-folder-shell\s*\{[\s\S]*?dsh-lp-folder-open/)
  assert.match(overlaysCss, /\.dsh-lp-folder-shell\[data-closing='true'\]\s*\{[\s\S]*?dsh-lp-folder-close/)

  const folderModalSrc = read('src/client/desktop/FolderModal.tsx')
  const titleAreaIdx = folderModalSrc.indexOf('dsh-lp-folder-title-area')
  const folderCardIdx = folderModalSrc.indexOf('className="dsh-lp-folder-modal"')
  assert.ok(titleAreaIdx > 0 && folderCardIdx > titleAreaIdx, 'Folder title must sit outside above the frosted container')
  assert.match(folderModalSrc, /offsetX:\s*liveDrag\.offsetX/)
  assert.match(folderModalSrc, /offsetY:\s*liveDrag\.offsetY/)
  assert.match(folderModalSrc, /ghostWidth:\s*liveDrag\.ghostWidth/)
  assert.match(folderModalSrc, /ghostHeight:\s*liveDrag\.ghostHeight/)

  const desktopCss = read('src/client/styles/desktop.css')
  assert.match(desktopCss, /@keyframes dsh-lp-jiggle\b/)
  assert.match(desktopCss, /@keyframes dsh-lp-jiggle-drift\b/)
  assert.match(desktopCss, /\.dsh-lp-jiggle-remove-btn\b/)
  assert.match(desktopCss, /\.dsh-lp-toolbar-done-btn\b/)
  assert.match(desktopCss, /\.dsh-lp-widget-drag-ghost\b/)
  assert.match(
    desktopCss,
    /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?dsh-lp-tile-shell[\s\S]*?animation:\s*none\s*!important;/,
  )
})

test('computeJiggleMotionProfile delivers iOS-speed asynchronous per-item motion and scales widget angles', () => {
  const appProfiles = ['app:search', 'app:git', 'app:sidebar', 'app:skills', 'app:dev', 'app:auth'].map((id) =>
    computeJiggleMotionProfile(id, 'app', 1, 1),
  )
  for (const p of appProfiles) {
    assert.ok(p.rotDurationMs >= 122 && p.rotDurationMs <= 146)
    assert.ok(p.posDurationMs - p.rotDurationMs >= 26)
    assert.ok(p.rotDelayMs < 0 && p.posDelayMs < 0)
    assert.ok(p.angleDeg >= 1.75 && p.angleDeg <= 2.25)
  }
  const uniqueDelays = new Set(appProfiles.map((p) => `${p.rotDurationMs}:${p.rotDelayMs}:${p.rotDirection}`))
  assert.ok(uniqueDelays.size >= 5, 'distinct app icons must not share identical jiggle phases')

  const widget2x1 = computeJiggleMotionProfile('widget:digital-clock', 'widget', 2, 1)
  const widget2x2 = computeJiggleMotionProfile('widget:analog-clock', 'widget', 2, 2)
  const widget4x2 = computeJiggleMotionProfile('widget:approvals', 'widget', 4, 2)
  assert.ok(widget4x2.angleDeg < widget2x2.angleDeg && widget2x2.angleDeg < appProfiles[0].angleDeg)
  assert.ok(widget2x1.rotDurationMs >= 132 && widget2x1.rotDurationMs <= 156)
  assert.ok(widget4x2.rotDurationMs >= 146 && widget4x2.rotDurationMs <= 172)

  const vars = buildJiggleCssVars(appProfiles[0])
  assert.match(vars['--lp-jiggle-rot-dur'], /^\d+ms$/)
  assert.match(vars['--lp-jiggle-rot-delay'], /^-\d+ms$/)
  assert.match(vars['--lp-jiggle-deg'], /deg$/)
})

test('i18n dictionaries include edit mode toolbar and aria labels in zh and en', () => {
  for (const locale of ['zh', 'en']) {
    const dict = MY_DESKTOP_DICTIONARIES[locale]
    assert.ok(dict['desktop.toolbar.edit'])
    assert.ok(dict['desktop.toolbar.done'])
    assert.ok(dict['desktop.editMode.hideAppAria'])
    assert.ok(dict['desktop.editMode.removeWidgetAria'])
  }
})
