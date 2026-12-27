/**
 * Unit & integration tests for the desktop carousel wheel-paging engine
 * and target-scroll yield rules.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  WHEEL_LINE_HEIGHT_PX,
  WHEEL_PAGE_HEIGHT_PX,
  WHEEL_TRIGGER_THRESHOLD_PX,
  createWheelPagingController,
  normalizeWheelDeltas,
  resolveDominantWheelAxis,
  shouldYieldWheelToTarget,
} from '../src/client/desktop/wheel-paging.ts'

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

function makeEl({
  tagName = 'DIV',
  attrs = {},
  isContentEditable = false,
  parentElement = null,
  scrollHeight = 0,
  clientHeight = 0,
  scrollWidth = 0,
  clientWidth = 0,
  nodeType = 1,
  overflowX = 'visible',
  overflowY = 'visible',
} = {}) {
  return {
    tagName,
    nodeType,
    isContentEditable,
    parentElement,
    scrollHeight,
    clientHeight,
    scrollWidth,
    clientWidth,
    __style: { overflowX, overflowY },
    getAttribute: (name) => (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null),
  }
}

const readFakeStyle = (el) => el.__style ?? null

// 1. Delta normalization & noise filtering
test('normalizeWheelDeltas handles pixel, line, page modes and sanitizes non-finite values', () => {
  assert.deepEqual(normalizeWheelDeltas({ deltaX: 12, deltaY: -34 }), { dx: 12, dy: -34 })
  assert.deepEqual(normalizeWheelDeltas({ deltaX: 12, deltaY: -34, deltaMode: 0 }), { dx: 12, dy: -34 })
  assert.deepEqual(normalizeWheelDeltas({ deltaX: 1, deltaY: -2, deltaMode: 1 }), {
    dx: WHEEL_LINE_HEIGHT_PX,
    dy: -2 * WHEEL_LINE_HEIGHT_PX,
  })
  assert.deepEqual(normalizeWheelDeltas({ deltaX: 0.5, deltaY: 1, deltaMode: 2 }), {
    dx: 0.5 * WHEEL_PAGE_HEIGHT_PX,
    dy: WHEEL_PAGE_HEIGHT_PX,
  })
  assert.deepEqual(normalizeWheelDeltas({ deltaX: Number.NaN, deltaY: Infinity, deltaMode: 1 }), {
    dx: 0,
    dy: 0,
  })
  assert.deepEqual(normalizeWheelDeltas({ deltaX: -Infinity, deltaY: Number.NaN }), {
    dx: 0,
    dy: 0,
  })
})

test('resolveDominantWheelAxis filters sub-0.5px noise and resolves tie to x', () => {
  assert.equal(resolveDominantWheelAxis(0, 0), null)
  assert.equal(resolveDominantWheelAxis(0.49, -0.49), null)
  assert.equal(resolveDominantWheelAxis(0.5, 0), 'x')
  assert.equal(resolveDominantWheelAxis(0, -0.5), 'y')
  assert.equal(resolveDominantWheelAxis(10, 10), 'x')
  assert.equal(resolveDominantWheelAxis(10, -10.1), 'y')
})

// 2. Standard notched mouse wheel
test('standard notched mouse wheel flips once per deliberate tick and resists rapid double-ticks', () => {
  const ctrl = createWheelPagingController()

  // Noise ignored without affecting timing
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0.2, deltaY: 0.1, now: 100, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )

  // Single downward pixel tick flips 0 -> 1
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0, deltaY: 100, now: 1000, currentPage: 0, pageCount: 3 }),
    { kind: 'flip', direction: 1, nextPage: 1, axis: 'y' },
  )

  // Rapid second tick within cooldown (< 240ms) even after idle gap (> 160ms) is suppressed
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0, deltaY: 100, now: 1180, currentPage: 1, pageCount: 3 }),
    { kind: 'none' },
  )

  // Deliberate second tick at +260ms flips 1 -> 2
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0, deltaY: 100, now: 1260, currentPage: 1, pageCount: 3 }),
    { kind: 'flip', direction: 1, nextPage: 2, axis: 'y' },
  )

  // After idle + cooldown, upward tick flips 2 -> 1
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0, deltaY: -100, now: 1600, currentPage: 2, pageCount: 3 }),
    { kind: 'flip', direction: -1, nextPage: 1, axis: 'y' },
  )

  // deltaMode === 1 line tick flips immediately (1 line = 40px < 42px; 2 lines = 80px)
  const lineCtrl = createWheelPagingController()
  assert.deepEqual(
    lineCtrl.handleEvent({ deltaX: 0, deltaY: 2, deltaMode: 1, now: 0, currentPage: 0, pageCount: 3 }),
    { kind: 'flip', direction: 1, nextPage: 1, axis: 'y' },
  )
  // 1 line (40px) accumulates with next tick
  lineCtrl.reset()
  assert.deepEqual(
    lineCtrl.handleEvent({ deltaX: 0, deltaY: 1, deltaMode: 1, now: 0, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    lineCtrl.handleEvent({ deltaX: 0, deltaY: 1, deltaMode: 1, now: 16, currentPage: 0, pageCount: 3 }),
    { kind: 'flip', direction: 1, nextPage: 1, axis: 'y' },
  )
})

// 3. Trackpad continuous small deltaX stream
test('trackpad continuous small deltaX stream accumulates and flips once', () => {
  const ctrl = createWheelPagingController()
  const deltas = [6, 8, 10, 12, 11] // sum = 47 >= 42
  const outcomes = deltas.map((dx, i) =>
    ctrl.handleEvent({ deltaX: dx, deltaY: 0, now: 100 + i * 16, currentPage: 0, pageCount: 3 }),
  )

  assert.deepEqual(outcomes.slice(0, 4), [
    { kind: 'none' },
    { kind: 'none' },
    { kind: 'none' },
    { kind: 'none' },
  ])
  assert.deepEqual(outcomes[4], { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' })
})

// 4. Diagonal trackpad swipe
test('diagonal trackpad swipe cleanly resolves dominant x axis', () => {
  const ctrl = createWheelPagingController()
  const outcomes = []
  for (let i = 0; i < 6; i += 1) {
    outcomes.push(
      ctrl.handleEvent({ deltaX: 10, deltaY: -3, now: 200 + i * 16, currentPage: 0, pageCount: 3 }),
    )
  }
  const flips = outcomes.filter((o) => o.kind !== 'none')
  assert.equal(flips.length, 1)
  assert.deepEqual(flips[0], { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' })
})

// 5. Decaying inertia, idle pause, reversal without double-count, sharp re-acceleration
test('800ms decaying trackpad inertia tail strictly triggers only 1 flip', () => {
  const ctrl = createWheelPagingController()
  let flips = 0
  let now = 0
  const events = [20, 28, 35, 32, 28, 24, 20, 17, 15, 13, 11, 9, 8, 7, 6, 5, 4, 3, 2, 1.5, 1, 0.8]
  // Spread across ~800ms (36ms spacing < 160ms idle)
  for (const dx of events) {
    const out = ctrl.handleEvent({ deltaX: dx, deltaY: 0, now, currentPage: 0, pageCount: 4 })
    if (out.kind === 'flip') flips += 1
    now += 36
  }
  assert.equal(flips, 1)

  // Pausing > 160ms allows next flip
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 48, deltaY: 0, now: now + 200, currentPage: 1, pageCount: 4 }),
    { kind: 'flip', direction: 1, nextPage: 2, axis: 'x' },
  )
})

test('reversing direction after 140ms unlocks smoothly without double-counting triggering delta', () => {
  const ctrl = createWheelPagingController()
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 50, deltaY: 0, now: 0, currentPage: 0, pageCount: 3 }),
    { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' },
  )

  // Reversal inside 140ms grace window is ignored
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -30, deltaY: 0, now: 100, currentPage: 1, pageCount: 3 }),
    { kind: 'none' },
  )

  // After 140ms grace: -24 reaches reverse threshold, unlocks carrying -24 (NOT -48)
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -24, deltaY: 0, now: 160, currentPage: 1, pageCount: 3 }),
    { kind: 'none' },
  )
  // Adding -17 gives -41 (< 42) — proves -24 was NOT double-counted!
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -17, deltaY: 0, now: 180, currentPage: 1, pageCount: 3 }),
    { kind: 'none' },
  )
  // Adding -1 gives -42 (>= 42) -> flips back to 0
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -1, deltaY: 0, now: 196, currentPage: 1, pageCount: 3 }),
    { kind: 'flip', direction: -1, nextPage: 0, axis: 'x' },
  )
})

test('sharp re-acceleration spike after 380ms unlocks cleanly', () => {
  const ctrl = createWheelPagingController()
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 50, deltaY: 0, now: 0, currentPage: 0, pageCount: 4 }),
    { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' },
  )

  // Keep inertia alive until 400ms with small decaying deltas
  assert.deepEqual(ctrl.handleEvent({ deltaX: 12, deltaY: 0, now: 120, currentPage: 1, pageCount: 4 }), { kind: 'none' })
  assert.deepEqual(ctrl.handleEvent({ deltaX: 6, deltaY: 0, now: 220, currentPage: 1, pageCount: 4 }), { kind: 'none' })
  assert.deepEqual(ctrl.handleEvent({ deltaX: 4, deltaY: 0, now: 320, currentPage: 1, pageCount: 4 }), { kind: 'none' })

  // Spike at 400ms: 25 >= max(18, 4 * 2.5 = 10) -> unlocks and accumulates 25
  assert.deepEqual(ctrl.handleEvent({ deltaX: 25, deltaY: 0, now: 400, currentPage: 1, pageCount: 4 }), { kind: 'none' })
  // Next delta completes threshold (25 + 20 = 45 >= 42) -> flips 1 -> 2
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 20, deltaY: 0, now: 416, currentPage: 1, pageCount: 4 }),
    { kind: 'flip', direction: 1, nextPage: 2, axis: 'x' },
  )
})

// 6. Edge bounce & single-page desktop
test('edge bounce triggers once at boundaries and resists inertia spam; single-page returns none', () => {
  const ctrl = createWheelPagingController()

  // First page, backward wheel -> edge-bounce -1
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -WHEEL_TRIGGER_THRESHOLD_PX, deltaY: 0, now: 0, currentPage: 0, pageCount: 3 }),
    { kind: 'edge-bounce', direction: -1, axis: 'x' },
  )
  // Inertia tail at edge stays locked
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -30, deltaY: 0, now: 40, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: -30, deltaY: 0, now: 80, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )

  // Last page, forward wheel after idle+cooldown -> edge-bounce +1
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0, deltaY: 60, now: 500, currentPage: 2, pageCount: 3 }),
    { kind: 'edge-bounce', direction: 1, axis: 'y' },
  )
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 0, deltaY: 60, now: 540, currentPage: 2, pageCount: 3 }),
    { kind: 'none' },
  )

  // Single-page desktop always returns none and resets state
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 100, deltaY: 0, now: 1000, currentPage: 0, pageCount: 1 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 100, deltaY: 0, now: 1020, currentPage: 0, pageCount: 0 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    ctrl.handleEvent({ deltaX: 100, deltaY: 0, now: Number.NaN, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )
})

// 7. shouldYieldWheelToTarget
test('shouldYieldWheelToTarget yields to inputs, overlays, opt-in scroll widgets, and overflowing containers', () => {
  const root = makeEl({ tagName: 'DIV' })

  // Interactive form controls
  assert.equal(shouldYieldWheelToTarget(makeEl({ tagName: 'textarea', parentElement: root }), root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(makeEl({ tagName: 'SELECT', parentElement: root }), root, 'x', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(makeEl({ isContentEditable: true, parentElement: root }), root, 'y', readFakeStyle), true)

  // Roles
  assert.equal(shouldYieldWheelToTarget(makeEl({ attrs: { role: 'dialog' }, parentElement: root }), root, 'x', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(makeEl({ attrs: { role: 'menu' }, parentElement: root }), root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(makeEl({ attrs: { role: 'listbox' }, parentElement: root }), root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(makeEl({ attrs: { role: 'alertdialog' }, parentElement: root }), root, 'x', readFakeStyle), true)

  // data-lp-widget-scroll="true" vertical-only yields on y, allows x
  const verticalOptIn = makeEl({
    attrs: { 'data-lp-widget-scroll': 'true' },
    overflowX: 'hidden',
    overflowY: 'auto',
    parentElement: root,
  })
  assert.equal(shouldYieldWheelToTarget(verticalOptIn, root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(verticalOptIn, root, 'x', readFakeStyle), false)

  // data-lp-widget-scroll="true" custom non-overflow yields on both axes
  const customOptIn = makeEl({
    attrs: { 'data-lp-widget-scroll': 'true' },
    overflowX: 'hidden',
    overflowY: 'hidden',
    parentElement: root,
  })
  assert.equal(shouldYieldWheelToTarget(customOptIn, root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(customOptIn, root, 'x', readFakeStyle), true)

  // Implicitly overflowing container is axis-aware
  const overflowYBox = makeEl({
    overflowX: 'hidden',
    overflowY: 'auto',
    scrollHeight: 300,
    clientHeight: 150,
    scrollWidth: 200,
    clientWidth: 200,
    parentElement: root,
  })
  assert.equal(shouldYieldWheelToTarget(overflowYBox, root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(overflowYBox, root, 'x', readFakeStyle), false)

  // Text node child inside scrollable container
  const textChild = { nodeType: 3, parentElement: overflowYBox }
  assert.equal(shouldYieldWheelToTarget(textChild, root, 'y', readFakeStyle), true)
  assert.equal(shouldYieldWheelToTarget(textChild, root, 'x', readFakeStyle), false)

  // Normal overflow: hidden built-in widget card or blank desktop does NOT yield
  const hiddenCard = makeEl({
    overflowX: 'hidden',
    overflowY: 'hidden',
    scrollHeight: 400,
    clientHeight: 200,
    parentElement: root,
  })
  assert.equal(shouldYieldWheelToTarget(hiddenCard, root, 'y', readFakeStyle), false)
  assert.equal(shouldYieldWheelToTarget(hiddenCard, root, 'x', readFakeStyle), false)
  assert.equal(shouldYieldWheelToTarget(root, root, 'y', readFakeStyle), false)
  assert.equal(shouldYieldWheelToTarget(null, root, 'y', readFakeStyle), false)
})

// 8. Source & CSS integration assertions (depends on desktop-ui wiring)
test('MyDesktopView and desktop.css wire native non-passive wheel paging and edge bounce', () => {
  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')
  const cssSrc = readSrc('../src/client/styles/desktop.css')

  assert.match(viewSrc, /addEventListener\(\s*'wheel'[\s\S]*?passive:\s*false/, 'native wheel listener must be non-passive')
  assert.match(viewSrc, /rootRef\.current/, 'wheel listener must attach via rootRef')
  assert.match(viewSrc, /ctrlKey[\s\S]*?metaKey|metaKey[\s\S]*?ctrlKey/, 'must yield for pinch-zoom ctrlKey/metaKey')
  assert.match(viewSrc, /hasOpenExternalDialog/, 'must yield when external dialog is open')
  assert.doesNotMatch(viewSrc, /\bonWheel=/, 'JSX onWheel must be removed in favor of native listener')
  assert.match(viewSrc, /data-edge-bouncing/, 'MyDesktopView must toggle data-edge-bouncing')

  assert.match(cssSrc, /overscroll-behavior-x:\s*none/, 'desktop.css must disable horizontal overscroll bounce')
  assert.match(cssSrc, /data-edge-bouncing/, 'desktop.css must style data-edge-bouncing')
})
