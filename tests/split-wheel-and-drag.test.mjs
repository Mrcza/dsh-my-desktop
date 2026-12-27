/**
 * Unit tests for Split-Zone wheel routing & inertia isolation, touch swipe
 * carousel math, strict zone drag bounds, blank-target detection, and
 * adaptive `activeCanvas` keyboard move actions.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

import {
  WHEEL_GESTURE_IDLE_MS,
  createSplitWheelRouter,
  resolveWheelZoneTarget,
  shouldYieldWheelToTarget,
} from '../src/client/desktop/wheel-paging.ts'
import { isBlankDesktopTarget } from '../src/client/desktop/motion-state.ts'
import {
  buildKeyboardMoveActions,
} from '../src/client/desktop/context-menu-builder.ts'

const reactStubUrl = 'my-desktop-test:react-split-wheel-drag'
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') return { shortCircuit: true, url: reactStubUrl }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === reactStubUrl) {
      return {
        shortCircuit: true,
        format: 'module',
        source: [
          'export function useCallback(fn) { return fn }',
          'export function useEffect() {}',
          'export function useRef(init) { return { current: init } }',
          'export function useState(init) { return [typeof init === "function" ? init() : init, () => {}] }',
          'export function useSyncExternalStore(_sub, getSnap) { return getSnap() }',
          'export default { useCallback, useEffect, useRef, useState, useSyncExternalStore };',
        ].join('\n'),
      }
    }
    return nextLoad(url, context)
  },
})

const {
  SWIPE_MIN_DISTANCE_PX,
  resolveTouchSwipeOutcome,
} = await import('../src/client/desktop/useCarouselMotion.ts')
const {
  STRICT_ZONE_OUTSIDE_TOLERANCE_PX,
  evaluateZoneDragBounds,
  resolveRestoredOriginPageIndex,
} = await import('../src/client/desktop/useDesktopDrag.ts')

function makeZoneEl(left, right) {
  return {
    getBoundingClientRect: () => ({ left, right, top: 0, bottom: 600, width: right - left, height: 600 }),
  }
}

function makeTargetWithClosest(selectorToMatch, attrs = {}) {
  const matched = new Set(Array.isArray(selectorToMatch) ? selectorToMatch : selectorToMatch ? [selectorToMatch] : [])
  return {
    nodeType: 1,
    tagName: 'DIV',
    parentElement: null,
    getAttribute: (name) => (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null),
    closest(selector) {
      const tokens = selector.split(',').map((s) => s.trim())
      for (const token of tokens) {
        if (matched.has(token)) {
          return this
        }
      }
      return null
    },
  }
}

// ---------------------------------------------------------------------------
// 1. resolveWheelZoneTarget
// ---------------------------------------------------------------------------
test('resolveWheelZoneTarget prefers direct [data-lp-zone] attribute and handles text nodes', () => {
  const widgetsEl = makeZoneEl(100, 500)
  const appsEl = makeZoneEl(560, 1260)

  const directWidgets = makeTargetWithClosest('[data-lp-zone]', { 'data-lp-zone': 'widgets' })
  assert.equal(resolveWheelZoneTarget(directWidgets, 900, { widgetsEl, appsEl }), 'widgets')

  const directApps = makeTargetWithClosest('[data-lp-zone]', { 'data-lp-zone': 'apps' })
  assert.equal(resolveWheelZoneTarget(directApps, 120, { widgetsEl, appsEl }), 'apps')

  const textInsideWidgets = { nodeType: 3, parentElement: directWidgets }
  assert.equal(resolveWheelZoneTarget(textInsideWidgets, 900, { widgetsEl, appsEl }), 'widgets')
})

test('resolveWheelZoneTarget routes outer wallpaper margins and swapped widgets-right order', () => {
  // Default widgets-left: widgets [200, 660], gap [660, 720], apps [720, 1400] -> inner midpoint = 690
  const leftOrder = {
    widgetsEl: makeZoneEl(200, 660),
    appsEl: makeZoneEl(720, 1400),
  }
  const blank = makeTargetWithClosest(null)
  assert.equal(resolveWheelZoneTarget(blank, 10, leftOrder), 'widgets')
  assert.equal(resolveWheelZoneTarget(blank, 689, leftOrder), 'widgets')
  assert.equal(resolveWheelZoneTarget(blank, 690, leftOrder), 'apps')
  assert.equal(resolveWheelZoneTarget(blank, 1800, leftOrder), 'apps')

  // Swapped widgets-right: apps [200, 880], gap [880, 940], widgets [940, 1400] -> inner midpoint = 910
  const rightOrder = {
    widgetsEl: makeZoneEl(940, 1400),
    appsEl: makeZoneEl(200, 880),
  }
  assert.equal(resolveWheelZoneTarget(blank, 10, rightOrder), 'apps')
  assert.equal(resolveWheelZoneTarget(blank, 909, rightOrder), 'apps')
  assert.equal(resolveWheelZoneTarget(blank, 910, rightOrder), 'widgets')
  assert.equal(resolveWheelZoneTarget(blank, 1800, rightOrder), 'widgets')
})

test('resolveWheelZoneTarget handles narrow single-zone mounts and empty refs cleanly', () => {
  const blank = makeTargetWithClosest(null)
  assert.equal(
    resolveWheelZoneTarget(blank, 500, { widgetsEl: makeZoneEl(0, 400), appsEl: null }),
    'widgets',
  )
  assert.equal(
    resolveWheelZoneTarget(blank, 100, { widgetsEl: null, appsEl: makeZoneEl(0, 400) }),
    'apps',
  )
  assert.equal(
    resolveWheelZoneTarget(blank, 100, { widgetsEl: null, appsEl: null }),
    null,
  )
  assert.equal(
    resolveWheelZoneTarget(blank, Number.NaN, {
      widgetsEl: makeZoneEl(0, 400),
      appsEl: makeZoneEl(460, 900),
    }),
    null,
  )
})

// ---------------------------------------------------------------------------
// 2. createSplitWheelRouter (strict isolation & inertia stream pinning)
// ---------------------------------------------------------------------------
test('createSplitWheelRouter isolates widgets and apps paging strictly', () => {
  const router = createSplitWheelRouter()

  // Flip widgets 0 -> 1
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'widgets',
      deltaX: 60,
      deltaY: 0,
      now: 100,
      currentPage: 0,
      pageCount: 2,
    }),
    { zone: 'widgets', outcome: { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' } },
  )

  // After idle gap >= 160ms, apps flips cleanly 0 -> 1
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'apps',
      deltaX: 60,
      deltaY: 0,
      now: 100 + WHEEL_GESTURE_IDLE_MS,
      currentPage: 0,
      pageCount: 3,
    }),
    { zone: 'apps', outcome: { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' } },
  )

  // After idle gap, widgets edge-bounces forward on last page (1/2) without affecting apps
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'widgets',
      deltaX: 60,
      deltaY: 0,
      now: 600,
      currentPage: 1,
      pageCount: 2,
    }),
    { zone: 'widgets', outcome: { kind: 'edge-bounce', direction: 1, axis: 'x' } },
  )
})

test('createSplitWheelRouter pins trackpad inertia stream across divider until 160ms idle', () => {
  const router = createSplitWheelRouter()

  // Start gesture over widgets
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'widgets',
      deltaX: 55,
      deltaY: 0,
      now: 1000,
      currentPage: 0,
      pageCount: 2,
    }),
    { zone: 'widgets', outcome: { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' } },
  )
  assert.equal(router.getPinnedZone(1050), 'widgets')

  // Pointer drifts onto apps mid-inertia (30ms later < 160ms): MUST stay pinned to widgets and NOT flip apps
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'apps',
      deltaX: 50,
      deltaY: 0,
      now: 1030,
      currentPage: 0,
      pageCount: 3,
    }),
    { zone: 'widgets', outcome: { kind: 'none' } },
  )

  // Continued inertia at 1120ms (90ms gap < 160ms) stays pinned to widgets
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'apps',
      deltaX: 48,
      deltaY: 0,
      now: 1120,
      currentPage: 0,
      pageCount: 3,
    }),
    { zone: 'widgets', outcome: { kind: 'none' } },
  )

  // Returning to widgets during same inertia tail stays locked in widgets controller
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'widgets',
      deltaX: 10,
      deltaY: 0,
      now: 1180,
      currentPage: 1,
      pageCount: 2,
    }),
    { zone: 'widgets', outcome: { kind: 'none' } },
  )

  // Pause for >= WHEEL_GESTURE_IDLE_MS (160ms): pin releases and apps pages immediately
  assert.equal(router.getPinnedZone(1180 + WHEEL_GESTURE_IDLE_MS), null)
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'apps',
      deltaX: 50,
      deltaY: 0,
      now: 1180 + WHEEL_GESTURE_IDLE_MS,
      currentPage: 0,
      pageCount: 3,
    }),
    { zone: 'apps', outcome: { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' } },
  )
})

test('createSplitWheelRouter swallows 1-page zone scrolls without leaking to sibling', () => {
  const router = createSplitWheelRouter()

  // Scroll over 1-page widgets zone
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'widgets',
      deltaX: 80,
      deltaY: 0,
      now: 0,
      currentPage: 0,
      pageCount: 1,
    }),
    { zone: 'widgets', outcome: { kind: 'none' } },
  )

  // Inertia drifting immediately onto 3-page apps zone stays swallowed on widgets
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'apps',
      deltaX: 80,
      deltaY: 0,
      now: 50,
      currentPage: 0,
      pageCount: 3,
    }),
    { zone: 'widgets', outcome: { kind: 'none' } },
  )

  // Wait >= 160ms idle -> apps now pages cleanly
  assert.deepEqual(
    router.handleEvent({
      targetZone: 'apps',
      deltaX: 80,
      deltaY: 0,
      now: 50 + WHEEL_GESTURE_IDLE_MS,
      currentPage: 0,
      pageCount: 3,
    }),
    { zone: 'apps', outcome: { kind: 'flip', direction: 1, nextPage: 1, axis: 'x' } },
  )

  // reset('apps') clears apps pin without touching widgets
  router.reset('apps')
  assert.equal(router.getPinnedZone(250), null)
})

test('shouldYieldWheelToTarget yields scrollable widgets inside their zone boundary', () => {
  const zoneEl = { tagName: 'DIV', parentElement: null }
  const scrollList = {
    tagName: 'DIV',
    nodeType: 1,
    parentElement: zoneEl,
    scrollHeight: 400,
    clientHeight: 160,
    scrollWidth: 200,
    clientWidth: 200,
    getAttribute: (name) => (name === 'data-lp-widget-scroll' ? 'true' : null),
    __style: { overflowX: 'hidden', overflowY: 'auto' },
  }
  const readStyle = (el) => el.__style ?? null
  assert.equal(shouldYieldWheelToTarget(scrollList, zoneEl, 'y', readStyle), true)
  assert.equal(shouldYieldWheelToTarget(scrollList, zoneEl, 'x', readStyle), false)
})

// ---------------------------------------------------------------------------
// 3. resolveTouchSwipeOutcome (useCarouselMotion)
// ---------------------------------------------------------------------------
test('resolveTouchSwipeOutcome accepts horizontal touch swipes >= 44px and > 1.4x vertical delta', () => {
  // Swipe left (dx = -44) advances forward
  assert.deepEqual(
    resolveTouchSwipeOutcome({
      pointerType: 'touch',
      dx: -SWIPE_MIN_DISTANCE_PX,
      dy: 10,
      currentPage: 0,
      pageCount: 3,
    }),
    { kind: 'flip', direction: 1, nextPage: 1 },
  )

  // Swipe right (dx = +60) goes back
  assert.deepEqual(
    resolveTouchSwipeOutcome({
      pointerType: 'touch',
      dx: 60,
      dy: -12,
      currentPage: 1,
      pageCount: 3,
    }),
    { kind: 'flip', direction: -1, nextPage: 0 },
  )

  // Edge bounce at boundaries
  assert.deepEqual(
    resolveTouchSwipeOutcome({
      pointerType: 'touch',
      dx: 60,
      dy: 0,
      currentPage: 0,
      pageCount: 3,
    }),
    { kind: 'edge-bounce', direction: -1 },
  )
  assert.deepEqual(
    resolveTouchSwipeOutcome({
      pointerType: 'touch',
      dx: -60,
      dy: 0,
      currentPage: 2,
      pageCount: 3,
    }),
    { kind: 'edge-bounce', direction: 1 },
  )

  // Rejected cases: mouse, active drag, short swipe, diagonal/vertical swipe, 1-page zone
  assert.deepEqual(
    resolveTouchSwipeOutcome({ pointerType: 'mouse', dx: -100, dy: 0, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    resolveTouchSwipeOutcome({
      pointerType: 'touch',
      dx: -100,
      dy: 0,
      currentPage: 0,
      pageCount: 3,
      isDragActive: true,
    }),
    { kind: 'none' },
  )
  assert.deepEqual(
    resolveTouchSwipeOutcome({ pointerType: 'touch', dx: -43, dy: 0, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    resolveTouchSwipeOutcome({ pointerType: 'touch', dx: -50, dy: 40, currentPage: 0, pageCount: 3 }),
    { kind: 'none' },
  )
  assert.deepEqual(
    resolveTouchSwipeOutcome({ pointerType: 'touch', dx: -100, dy: 0, currentPage: 0, pageCount: 1 }),
    { kind: 'none' },
  )
})

// ---------------------------------------------------------------------------
// 4. evaluateZoneDragBounds (useDesktopDrag)
// ---------------------------------------------------------------------------
test('evaluateZoneDragBounds enforces strict [stageLeft - 24, stageRight + 24] zone guard', () => {
  const base = {
    stageLeft: 100,
    stageRight: 500,
    edgeZoneWidthPx: 44,
    strictZoneBounds: true,
    canFlipLeft: true,
    canFlipRight: true,
  }

  // Outside left/right tolerance -> isOutside: true, edgeDirection: null
  assert.deepEqual(
    evaluateZoneDragBounds({ ...base, clientX: 100 - STRICT_ZONE_OUTSIDE_TOLERANCE_PX - 1 }),
    { isOutside: true, edgeDirection: null },
  )
  assert.deepEqual(
    evaluateZoneDragBounds({ ...base, clientX: 500 + STRICT_ZONE_OUTSIDE_TOLERANCE_PX + 1 }),
    { isOutside: true, edgeDirection: null },
  )

  // Inside left hotzone [76, 144]
  assert.deepEqual(evaluateZoneDragBounds({ ...base, clientX: 76 }), {
    isOutside: false,
    edgeDirection: 'left',
  })
  assert.deepEqual(evaluateZoneDragBounds({ ...base, clientX: 144 }), {
    isOutside: false,
    edgeDirection: 'left',
  })

  // Middle safe zone
  assert.deepEqual(evaluateZoneDragBounds({ ...base, clientX: 300 }), {
    isOutside: false,
    edgeDirection: null,
  })

  // Inside right hotzone [456, 524]
  assert.deepEqual(evaluateZoneDragBounds({ ...base, clientX: 456 }), {
    isOutside: false,
    edgeDirection: 'right',
  })
  assert.deepEqual(evaluateZoneDragBounds({ ...base, clientX: 524 }), {
    isOutside: false,
    edgeDirection: 'right',
  })

  // Disabled flip side inside tolerance does NOT falsely mark outside
  assert.deepEqual(evaluateZoneDragBounds({ ...base, canFlipLeft: false, clientX: 80 }), {
    isOutside: false,
    edgeDirection: null,
  })

  // Non-strict mode never marks outside
  assert.deepEqual(
    evaluateZoneDragBounds({ ...base, strictZoneBounds: false, clientX: 900 }),
    { isOutside: false, edgeDirection: 'right' },
  )
  assert.deepEqual(
    evaluateZoneDragBounds({ ...base, strictZoneBounds: false, clientX: -200 }),
    { isOutside: false, edgeDirection: 'left' },
  )
})

test('resolveRestoredOriginPageIndex restores origin page after edge-flip cancel on existing or temp pages', () => {
  // Edge-flipped from page 0 to existing page 1, then dropped outside zone / cancelled
  assert.equal(
    resolveRestoredOriginPageIndex({
      restorePage: true,
      hasTempTrailingPage: false,
      originPageIndex: 0,
      currentPageIndex: 1,
      projectedPageCount: 2,
    }),
    0,
  )

  // Spawned temp trailing page (page 2) and cancelled back to page 1
  assert.equal(
    resolveRestoredOriginPageIndex({
      restorePage: true,
      hasTempTrailingPage: true,
      originPageIndex: 1,
      currentPageIndex: 2,
      projectedPageCount: 2,
    }),
    1,
  )

  // Clamps out-of-range origin index safely
  assert.equal(
    resolveRestoredOriginPageIndex({
      restorePage: true,
      hasTempTrailingPage: true,
      originPageIndex: 5,
      currentPageIndex: 2,
      projectedPageCount: 2,
    }),
    1,
  )

  // Same page without temp page -> no-op
  assert.equal(
    resolveRestoredOriginPageIndex({
      restorePage: true,
      hasTempTrailingPage: false,
      originPageIndex: 1,
      currentPageIndex: 1,
      projectedPageCount: 3,
    }),
    null,
  )

  // restorePage disabled -> no-op even if flipped
  assert.equal(
    resolveRestoredOriginPageIndex({
      restorePage: false,
      hasTempTrailingPage: true,
      originPageIndex: 0,
      currentPageIndex: 2,
      projectedPageCount: 2,
    }),
    null,
  )
})

// ---------------------------------------------------------------------------
// 5. isBlankDesktopTarget (split-zone containers & exclusions)
// ---------------------------------------------------------------------------
test('isBlankDesktopTarget accepts empty split-zone containers and rejects interactive controls', () => {
  const blankContainers = [
    '.dsh-lp-split-stage',
    '.dsh-lp-split-divider',
    '.dsh-lp-zone',
    '.dsh-lp-zone-viewport',
    '.dsh-lp-zone-dots-slot',
    '.dsh-lp-stage',
    '.dsh-lp-grid',
    '.dsh-lp-page-slide',
  ]
  for (const selector of blankContainers) {
    assert.equal(isBlankDesktopTarget(makeTargetWithClosest(selector)), true, `expected ${selector} to be blank`)
  }

  const interactiveTargets = [
    '.dsh-lp-zone-empty-card',
    '.dsh-lp-split-narrow-tabs',
    '.dsh-lp-split-narrow-tab',
    '.dsh-lp-page-dots',
    '.dsh-lp-page-dot',
    '[role="tab"]',
    '[role="tablist"]',
    '.dsh-lp-tile',
    '.dsh-lp-widget-card',
    'button',
  ]
  for (const selector of interactiveTargets) {
    assert.equal(
      isBlankDesktopTarget(makeTargetWithClosest(['.dsh-lp-zone-viewport', selector])),
      false,
      `expected ${selector} inside viewport NOT to be blank`,
    )
  }

  assert.equal(isBlankDesktopTarget(null), false)
  assert.equal(isBlankDesktopTarget({}), false)
})

// ---------------------------------------------------------------------------
// 6. buildKeyboardMoveActions with activeCanvas
// ---------------------------------------------------------------------------
test('buildKeyboardMoveActions supports activeCanvas for splitWidgets/splitApps and preserves classic default', () => {
  const classicLayout = {
    version: 1,
    pages: [
      {
        id: 'c1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 1, row: 0 },
        ],
      },
    ],
  }
  const splitWidgetsLayout = {
    version: 1,
    pages: [
      {
        id: 'w1',
        items: [
          { kind: 'widget', itemId: 'widget:1', widgetId: 'my-desktop:clock', size: '2x2', col: 0, row: 0 },
          { kind: 'widget', itemId: 'widget:2', widgetId: 'my-desktop:pulse', size: '2x2', col: 2, row: 0 },
        ],
      },
      {
        id: 'w2',
        items: [
          { kind: 'widget', itemId: 'widget:3', widgetId: 'my-desktop:sessions', size: '2x2', col: 0, row: 0 },
        ],
      },
    ],
  }

  let classicCommitted = null
  const adaptiveCommits = []
  const store = {
    getSnapshot: () => ({ layout: classicLayout, maxColumns: 6 }),
    updateLayout(updater) {
      classicCommitted = updater(classicLayout)
    },
    commitAdaptiveLayout(canvas, nextLayout, baseCols, baseRows, nextPageIndex) {
      adaptiveCommits.push({ canvas, nextLayout, baseCols, baseRows, nextPageIndex })
    },
  }
  const t = (key) => key

  // Classic default remains untouched
  const classicActions = buildKeyboardMoveActions({ itemId: 'panel:a', store, t })
  assert.deepEqual(
    classicActions.map((a) => a.id),
    ['move-later'],
  )
  classicActions[0].onSelect()
  assert.ok(classicCommitted)
  assert.equal(adaptiveCommits.length, 0)

  // Split Widgets canvas uses commitAdaptiveLayout with canvas cols/rows
  const widgetActions = buildKeyboardMoveActions({
    itemId: 'widget:2',
    store,
    t,
    activeCanvas: {
      canvas: 'splitWidgets',
      layout: splitWidgetsLayout,
      cols: 4,
      rows: 4,
    },
  })
  assert.deepEqual(
    widgetActions.map((a) => a.id),
    ['move-earlier', 'move-next-page'],
  )

  widgetActions[1].onSelect()
  assert.equal(adaptiveCommits.length, 1)
  assert.equal(adaptiveCommits[0].canvas, 'splitWidgets')
  assert.equal(adaptiveCommits[0].baseCols, 4)
  assert.equal(adaptiveCommits[0].baseRows, 4)
  assert.equal(adaptiveCommits[0].nextPageIndex, 1)
  assert.equal(
    adaptiveCommits[0].nextLayout.pages[1].items.some((item) => item.itemId === 'widget:2'),
    true,
  )

  // Explicit onCommit callback overrides commitAdaptiveLayout
  let customCommitted = null
  const customActions = buildKeyboardMoveActions({
    itemId: 'widget:3',
    store,
    t,
    activeCanvas: {
      canvas: 'splitWidgets',
      layout: splitWidgetsLayout,
      cols: 4,
      rows: 4,
      onCommit: (next, pageIdx) => {
        customCommitted = { next, pageIdx }
      },
    },
  })
  assert.deepEqual(
    customActions.map((a) => a.id),
    ['move-prev-page'],
  )
  customActions[0].onSelect()
  assert.ok(customCommitted)
  assert.equal(customCommitted.pageIdx, 0)
  assert.equal(
    customCommitted.next.pages[0].items.some((item) => item.itemId === 'widget:3'),
    true,
  )
})
