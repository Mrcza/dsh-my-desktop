import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  RESIZE_ENTER_DURATION_MS,
  RESIZE_FLIP_DURATION_MS,
  RESIZE_FLIP_EASING,
  RESIZE_PREVIEW_MIN_SCALE,
  RESIZE_SETTLE_DEBOUNCE_MS,
  computeCenterFlipDeltas,
  computeResizeFitScale,
  findEnteringItemIds,
} from '../src/client/desktop/motion-state.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const read = (relPath) => readFileSync(resolve(ROOT, relPath), 'utf8')

test('resize motion constants match agreed iPadOS spring rhythm', () => {
  assert.equal(RESIZE_SETTLE_DEBOUNCE_MS, 130)
  assert.equal(RESIZE_FLIP_DURATION_MS, 320)
  assert.equal(RESIZE_FLIP_EASING, 'cubic-bezier(0.22, 1, 0.36, 1)')
  assert.equal(RESIZE_ENTER_DURATION_MS, 220)
  assert.ok(RESIZE_PREVIEW_MIN_SCALE > 0 && RESIZE_PREVIEW_MIN_SCALE <= 0.3)
})

test('computeResizeFitScale handles enlarge, fit, deadzone, shrink, clamp, and invalid inputs', () => {
  // Enlarging or exact fit never scales up
  assert.equal(computeResizeFitScale(800, 500, 1200, 800), 1)
  assert.equal(computeResizeFitScale(800, 500, 800, 500), 1)
  // Tiny sub-0.5% shrink falls inside deadzone
  assert.equal(computeResizeFitScale(1000, 500, 996, 500), 1)
  // Horizontal shrink drives scale
  assert.equal(computeResizeFitScale(1000, 500, 800, 600), 0.8)
  // Vertical shrink drives scale
  assert.equal(computeResizeFitScale(1000, 500, 1200, 400), 0.8)
  // Extreme shrink clamps to minScale
  assert.equal(computeResizeFitScale(1000, 500, 100, 100), RESIZE_PREVIEW_MIN_SCALE)
  assert.equal(computeResizeFitScale(1000, 500, 100, 100, 0.4), 0.4)
  // Large-to-compact shrink below old 0.55 floor continues scaling cleanly
  assert.equal(computeResizeFitScale(2000, 1000, 800, 600), 0.4)
  // Invalid / non-positive dimensions degrade safely to 1
  assert.equal(computeResizeFitScale(0, 500, 800, 600), 1)
  assert.equal(computeResizeFitScale(800, -10, 800, 600), 1)
  assert.equal(computeResizeFitScale(800, 500, NaN, 600), 1)
  assert.equal(computeResizeFitScale(800, 500, 800, Infinity), 1)
})

test('computeCenterFlipDeltas aligns resized item centers and skips excluded or jitter items', () => {
  const prev = new Map([
    ['app:a', { cx: 150, cy: 100 }],
    ['widget:clock', { cx: 400, cy: 200 }],
    ['app:dragged', { cx: 600, cy: 100 }],
    ['app:still', { cx: 200, cy: 300 }],
  ])
  const next = new Map([
    ['app:a', { cx: 190, cy: 120 }], // dx = -40, dy = -20
    ['widget:clock', { cx: 350, cy: 240 }], // dx = +50, dy = -40
    ['app:dragged', { cx: 100, cy: 100 }], // excluded
    ['app:still', { cx: 200.3, cy: 299.8 }], // sub-pixel jitter
    ['app:new', { cx: 700, cy: 100 }], // missing in prev
  ])

  const deltas = computeCenterFlipDeltas(prev, next, new Set(['app:dragged']))
  assert.equal(deltas.size, 2)
  assert.deepEqual(deltas.get('app:a'), { dx: -40, dy: -20 })
  assert.deepEqual(deltas.get('widget:clock'), { dx: 50, dy: -40 })
  assert.equal(deltas.has('app:dragged'), false)
  assert.equal(deltas.has('app:still'), false)
  assert.equal(deltas.has('app:new'), false)
})

test('findEnteringItemIds returns only newly visible items excluding ignored IDs', () => {
  const prev = new Set(['app:a', 'app:b'])
  const next = new Set(['app:a', 'app:c', 'app:d'])
  const entering = findEnteringItemIds(prev, next, new Set(['app:d']))
  assert.deepEqual([...entering], ['app:c'])
})

test('resize FLIP integration contracts hold across views, grid, split stage, and CSS', () => {
  const desktopCss = read('src/client/styles/desktop.css')
  assert.match(desktopCss, /\.dsh-lp-root\[data-resizing='true'\]\s+\.dsh-lp-grid\s*\{[\s\S]*?max-width:\s*none;/)
  assert.match(
    desktopCss,
    /\.dsh-lp-root\[data-resizing='true'\]\s+\.dsh-lp-page-slide\[aria-hidden='true'\]\s*\{[\s\S]*?visibility:\s*hidden;/,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-root\[data-resizing='true'\]\s+\.dsh-lp-carousel-viewport,[\s\S]*?\.dsh-lp-root\[data-resizing='true'\]\s+\.dsh-lp-page-slide,[\s\S]*?\.dsh-lp-root\[data-resizing='true'\]\s+\.dsh-lp-zone-viewport\s*\{[\s\S]*?overflow:\s*visible;/,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-root\[data-resizing='true'\]\[data-big-screen-arrangement='split'\]\s+\.dsh-lp-zone\s*\{[\s\S]*?height:\s*auto;/,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-root\[data-resizing='true'\]\[data-resizing-scaled='true'\]:not\(\[data-big-screen-arrangement='split'\]\)\s+\.dsh-lp-page-slide\s*>\s*\.dsh-lp-grid/,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-root\[data-resizing='true'\]\[data-resizing-scaled='true'\]\[data-big-screen-arrangement='split'\]\s+\.dsh-lp-split-stage/,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-root\[data-reduce-motion='true'\]\[data-resizing='true'\]\[data-resizing-scaled='true'\]/,
  )
  // .dsh-lp-zone must not transition width/flex-basis so FLIP reads final geometry
  assert.doesNotMatch(
    desktopCss,
    /\.dsh-lp-zone\s*\{[^}]*transition:[^;]*(?:width|flex-basis)/,
  )

  const gridSrc = read('src/client/desktop/DesktopGrid.tsx')
  assert.match(gridSrc, /flushPreviewTransform\(\)/)
  assert.match(gridSrc, /computeCenterFlipDeltas/)
  assert.match(gridSrc, /findEnteringItemIds/)
  assert.match(gridSrc, /RESIZE_FLIP_DURATION_MS/)
  assert.match(gridSrc, /RESIZE_ENTER_DURATION_MS/)

  const viewSrc = read('src/client/desktop/MyDesktopView.tsx')
  assert.match(viewSrc, /RESIZE_SETTLE_DEBOUNCE_MS/)
  assert.match(viewSrc, /computeResizeFitScale/)
  assert.match(viewSrc, /--lp-resize-preview-scale/)
  assert.match(viewSrc, /data-resizing-scaled/)
  assert.match(viewSrc, /removeAttribute\('data-resizing-scaled'\)/)
  assert.match(viewSrc, /new ResizeObserver\(\(\)\s*=>\s*\{[\s\S]{0,240}onResizeFrame\(\)/)
  assert.doesNotMatch(viewSrc, /new ResizeObserver\(\(\)\s*=>\s*\{[\s\S]{0,160}requestAnimationFrame/)
  assert.match(viewSrc, /useLayoutEffect\(\(\)\s*=>\s*\{\s*resizeFlipBridgeRef\.current\?\.flushPreviewTransform\(\)/)

  const splitSrc = read('src/client/desktop/SplitDesktopStage.tsx')
  assert.match(splitSrc, /resizeFlipBridge=\{resizeFlipBridge\}/)
  assert.match(splitSrc, /resizeSettleToken=\{resizeSettleToken\}/)
})
