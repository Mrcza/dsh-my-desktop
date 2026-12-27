import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

// Stub `'react'` so store tests run directly in Node 26 native strip-types.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') {
      return {
        url: 'data:text/javascript,export function useSyncExternalStore(_sub, getSnap) { return getSnap() }',
        shortCircuit: true,
      }
    }
    return nextResolve(specifier, context)
  },
})

const {
  DEFAULT_DISPLAY_LAYOUT_PREFERENCES,
  MAX_ADAPTIVE_GRID_COLS,
  MAX_ADAPTIVE_GRID_ROWS,
  MY_DESKTOP_NAMESPACE,
  MY_DESKTOP_PROFILE_SCHEMA,
} = await import('../src/shared/types.ts')

const {
  buildBigScreenCssVars,
  buildDragGhostMetricsVars,
  clearAdaptiveLayouts,
  commitAdaptiveCanvasEdit,
  computeBigScreenMetrics,
  extractSpatialCanvasLayout,
  materializeAdaptiveLayout,
  materializeProjectedCanvasAsEditable,
  syncWidgetAddedToAdaptive,
  syncWidgetResizedInAdaptive,
} = await import('../src/shared/adaptive-layout.ts')

const {
  addAppToFolder,
  extractAppFromFolder,
  mergeAppsIntoFolder,
  renameFolder,
  reorderFolderChildren,
} = await import('../src/shared/folder-ops.ts')

const {
  findItemLocation,
  hasPageCollisions,
  projectLayoutForViewport,
} = await import('../src/shared/grid-layout.ts')

const {
  areLayoutsEqual,
  createDefaultPreferences,
  createDefaultSnapshot,
  inspectLayoutJson,
  parseLayoutJson,
  parsePreferencesJson,
  parseProfileImport,
  parseWarmCacheJson,
  sanitizeAdaptiveLayouts,
  sanitizePreferences,
  serializeLayoutJson,
  serializePreferencesJson,
  serializeProfileExport,
  serializeWarmCache,
} = await import('../src/shared/persistence.ts')

const { createMyDesktopStore } = await import('../src/client/store/my-desktop-store.ts')

function makeMemoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => { map.set(key, String(val)) },
    raw: map,
  }
}

function makeMockCtx(initialValue = {}, initialRevision = 1, writable = true) {
  let value = { ...initialValue }
  let revision = initialRevision
  const listeners = new Set()
  const writes = []
  const handle = {
    getSnapshot: () => ({ status: 'ready', value, revision, writable }),
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    mutate: async (ops, expectedRev) => {
      writes.push({ ops, expectedRev })
      if (expectedRev !== undefined && expectedRev !== revision) return false
      const next = { ...value }
      for (const op of ops) {
        if (op.op === 'set' && op.path.length === 1) {
          next[op.path[0]] = op.value
        }
      }
      value = next
      revision += 1
      for (const fn of [...listeners]) fn()
      return true
    },
    set: async (field, val) => {
      value = { ...value, [field]: val }
      revision += 1
      for (const fn of [...listeners]) fn()
      return true
    },
  }
  return {
    ctx: {
      configForms: {
        get: (ns) => (ns === MY_DESKTOP_NAMESPACE ? handle : undefined),
      },
    },
    writes,
    getHostValue: () => value,
    pushHostValue: (nextVal, nextRev) => {
      value = nextVal
      revision = nextRev
      for (const fn of [...listeners]) fn()
    },
  }
}

function widgetBox(metrics, cols, rows) {
  const w = cols * metrics.cellWidth + (cols - 1) * metrics.colGap - (metrics.cellWidth - metrics.iconSize)
  const h = rows * metrics.cellHeight + (rows - 1) * metrics.rowGap - metrics.widgetPadTop - metrics.widgetPadBottom
  return { w, h, ar: w / h }
}

// ---------------------------------------------------------------------------
// 1. Multi-ratio sizing math
// ---------------------------------------------------------------------------

test('computeBigScreenMetrics matches locked multi-ratio spec (standard icons)', () => {
  const cases = [
    { vw: 900, vh: 700, sh: 560, narrow: true, freeCols: 6, rows: 4, icon: 66, cw: 98, ch: 110, cg: 40, rg: 18 },
    { vw: 1024, vh: 768, sh: 628, narrow: true, freeCols: 6, rows: 4, icon: 66, cw: 98, ch: 110, cg: 40, rg: 18 },
    { vw: 1280, vh: 960, sh: 820, narrow: false, freeCols: 8, rows: 6, splitW: 4, splitA: 4, icon: 66, cw: 98, ch: 110, cg: 40, rg: 18 },
    { vw: 1440, vh: 900, sh: 760, narrow: false, freeCols: 9, rows: 5, splitW: 4, splitA: 5, icon: 66, cw: 98, ch: 110, cg: 40, rg: 18 },
    { vw: 1920, vh: 1080, sh: 940, narrow: false, freeCols: 11, rows: 6, splitW: 4, splitA: 7, icon: 70, cw: 105, ch: 117, cg: 43, rg: 21 },
    { vw: 2560, vh: 1440, sh: 1300, narrow: false, freeCols: 14, rows: 6, splitW: 6, splitA: 8, icon: 76, cw: 114, ch: 126, cg: 48, rg: 26 },
    { vw: 3440, vh: 1440, sh: 1300, narrow: false, freeCols: 14, rows: 6, splitW: 6, splitA: 8, icon: 76, cw: 114, ch: 126, cg: 48, rg: 26 },
    { vw: 3840, vh: 2160, sh: 2000, narrow: false, freeCols: 14, rows: 8, splitW: 6, splitA: 8, icon: 76, cw: 114, ch: 126, cg: 48, rg: 26 },
    { vw: 5120, vh: 1440, sh: 1300, narrow: false, freeCols: 14, rows: 6, splitW: 6, splitA: 8, icon: 76, cw: 114, ch: 126, cg: 48, rg: 26 },
  ]

  for (const c of cases) {
    const free = computeBigScreenMetrics({
      viewportWidth: c.vw,
      viewportHeight: c.vh,
      stageHeight: c.sh,
      iconSize: 'standard',
      arrangement: 'free',
    })
    assert.equal(free.iconSize, c.icon, `${c.vw}x${c.vh} icon`)
    assert.equal(free.cellWidth, c.cw, `${c.vw}x${c.vh} cw`)
    assert.equal(free.cellHeight, c.ch, `${c.vw}x${c.vh} ch`)
    assert.equal(free.colGap, c.cg, `${c.vw}x${c.vh} cg`)
    assert.equal(free.rowGap, c.rg, `${c.vw}x${c.vh} rg`)
    assert.equal(free.freeCols, c.freeCols, `${c.vw}x${c.vh} freeCols`)
    assert.equal(free.rows, c.rows, `${c.vw}x${c.vh} rows`)
    assert.ok(free.freeStageWidth <= free.availableWidth, `${c.vw}x${c.vh} free fits`)

    const ar22 = widgetBox(free, 2, 2).ar
    const ar42 = widgetBox(free, 4, 2).ar
    assert.ok(ar22 >= 0.95 && ar22 <= 0.97, `${c.vw}x${c.vh} 2x2 AR ${ar22}`)
    assert.ok(ar42 >= 2.25 && ar42 <= 2.28, `${c.vw}x${c.vh} 4x2 AR ${ar42}`)

    const split = computeBigScreenMetrics({
      viewportWidth: c.vw,
      viewportHeight: c.vh,
      stageHeight: c.sh,
      iconSize: 'standard',
      arrangement: 'split',
    })
    assert.equal(split.isSplitNarrow, c.narrow, `${c.vw}x${c.vh} narrow`)
    if (!c.narrow) {
      assert.equal(split.splitWidgetCols, c.splitW, `${c.vw}x${c.vh} splitW`)
      assert.equal(split.splitAppCols, c.splitA, `${c.vw}x${c.vh} splitA`)
      assert.equal(split.splitWidgetCols % 2, 0, `${c.vw}x${c.vh} splitW even`)
      assert.ok(split.stageWidth <= split.availableWidth, `${c.vw}x${c.vh} split fits`)
    } else {
      assert.ok(split.splitWidgetCols >= 3 && split.splitWidgetCols <= 4)
      assert.ok(split.splitAppCols >= 3 && split.splitAppCols <= 6)
    }
    assert.ok(split.rows >= 2 && split.rows <= (c.sh >= 1500 ? 8 : 6))
  }
})

test('computeBigScreenMetrics locks Large Minimalist aspect ratio and CSS vars', () => {
  const m1440 = computeBigScreenMetrics({
    viewportWidth: 1440,
    viewportHeight: 900,
    stageHeight: 760,
    iconSize: 'large',
    arrangement: 'split',
  })
  assert.equal(m1440.iconSize, 78)
  assert.equal(m1440.widgetPadBottom, 10)
  const ar1440 = widgetBox(m1440, 2, 2).ar
  assert.ok(ar1440 >= 1.03 && ar1440 <= 1.07, `1440 large 2x2 AR ${ar1440}`)

  const m2560 = computeBigScreenMetrics({
    viewportWidth: 2560,
    viewportHeight: 1440,
    stageHeight: 1300,
    iconSize: 'large',
    arrangement: 'split',
  })
  assert.equal(m2560.iconSize, 90)
  assert.equal(m2560.widgetRadius, 26)
  assert.equal(m2560.widgetRadiusSquircle, 48)
  assert.equal(m2560.widgetPadding, 18)
  const ar2560 = widgetBox(m2560, 2, 2).ar
  assert.ok(ar2560 >= 1.03 && ar2560 <= 1.07, `2560 large 2x2 AR ${ar2560}`)

  const cssVars = buildBigScreenCssVars(m2560)
  assert.equal(cssVars['--lp-icon-size'], '90px')
  assert.equal(cssVars['--lp-widget-radius'], '26px')
  assert.equal(cssVars['--lp-widget-radius-squircle'], '48px')
  assert.equal(cssVars['--lp-split-divider-gap'], `${m2560.splitDividerGap}px`)

  const ghostVars = buildDragGhostMetricsVars(m2560)
  assert.equal(ghostVars['--lp-icon-size'], '90px')
  assert.equal(ghostVars['--lp-cell-width'], `${m2560.cellWidth}px`)
  assert.equal(ghostVars['--lp-cell-height'], `${m2560.cellHeight}px`)
  assert.equal(ghostVars['--lp-split-divider-gap'], undefined)
})

// ---------------------------------------------------------------------------
// 2. Lossless resize & mode-switching round-trips
// ---------------------------------------------------------------------------

test('materializeAdaptiveLayout preserves canonical layout and supports lossless resize round-trip', () => {
  const canonical = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'widget', itemId: 'widget:clock:1', widgetId: 'my-desktop:clock', size: '2x2', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:a', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 3, row: 0 },
        ],
      },
      {
        id: 'page-2',
        items: [
          { kind: 'app', itemId: 'panel:c', col: 0, row: 0 },
        ],
      },
    ],
  }

  // First entry into Free 14x6 packs all items onto 1 page without touching canonical.
  const firstFree = materializeAdaptiveLayout(canonical, undefined, 'all', 14, 6)
  assert.equal(firstFree.pages.length, 1)
  assert.equal(canonical.pages.length, 2)

  // Move panel:c to col 13, row 5 (far beyond Classic MAX_GRID_COLS=8 / MAX_GRID_ROWS=5).
  const editedFree = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'widget', itemId: 'widget:clock:1', widgetId: 'my-desktop:clock', size: '2x2', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:a', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 11, row: 4 },
          { kind: 'app', itemId: 'panel:c', col: 13, row: 5 },
        ],
      },
    ],
  }
  const committed = commitAdaptiveCanvasEdit(canonical, 'free', editedFree, 14, 6, 6, 4)
  // Pure reorder leaves canonical pages reference-identical!
  assert.equal(committed.pages, canonical.pages)
  assert.equal(committed.adaptive?.free?.baseCols, 14)
  assert.equal(committed.adaptive?.free?.baseRows, 6)

  // Round-trip through JSON serialization preserves col=13, row=5.
  const reparsed = parseLayoutJson(serializeLayoutJson(committed))
  const mat14 = materializeAdaptiveLayout(reparsed, reparsed.adaptive?.free, 'all', 14, 6)
  assert.deepEqual(findItemLocation(mat14, 'panel:c')?.item.col, 13)
  assert.deepEqual(findItemLocation(mat14, 'panel:c')?.item.row, 5)

  // Lossless resize: 14x6 -> 9x5 -> 14x6 restores exact original coordinates.
  const shrunk = projectLayoutForViewport(mat14, 9, 5)
  assert.ok(shrunk.length >= 1)
  assert.ok(shrunk.every((p) => p.items.every((it) => it.col < 9 && it.row < 5)))
  const matRestored = materializeAdaptiveLayout(reparsed, reparsed.adaptive?.free, 'all', 14, 6)
  assert.equal(findItemLocation(matRestored, 'panel:c')?.item.col, 13)
  assert.equal(findItemLocation(matRestored, 'panel:c')?.item.row, 5)

  // WYSIWYG editable materialization from projected pages matches rendered coordinates 1:1.
  const editable = materializeProjectedCanvasAsEditable(shrunk, 9, 5)
  assert.equal(hasPageCollisions(editable.pages[0].items, 9, 5), false)
  const extracted = extractSpatialCanvasLayout(editable, 9, 5)
  assert.equal(extracted.baseCols, 9)
  assert.equal(extracted.baseRows, 5)
})

// ---------------------------------------------------------------------------
// 3. Structural folder sync
// ---------------------------------------------------------------------------

test('commitAdaptiveCanvasEdit syncs folder merge, append, rename, reorder, extract, and dissolve', () => {
  const canonical = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'widget', itemId: 'widget:clock:1', widgetId: 'my-desktop:clock', size: '2x2', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:a', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 3, row: 0 },
          { kind: 'app', itemId: 'panel:c', col: 4, row: 0 },
        ],
      },
    ],
  }

  // Merge app a + b in Split Apps
  let appsCanvas = materializeAdaptiveLayout(canonical, undefined, 'apps', 7, 6)
  appsCanvas = mergeAppsIntoFolder(appsCanvas, 'panel:b', 'panel:a', 'Work', () => 'f1')
  let state = commitAdaptiveCanvasEdit(canonical, 'splitApps', appsCanvas, 7, 6, 6, 4)

  const folderInCanonical = findItemLocation(state, 'folder:f1')
  assert.ok(folderInCanonical)
  assert.equal(folderInCanonical.item.title, 'Work')
  assert.deepEqual(folderInCanonical.item.children, ['panel:a', 'panel:b'])
  // Widget stays untouched in canonical.
  assert.ok(findItemLocation(state, 'widget:clock:1'))

  // Add panel:c into folder:f1, rename, reorder children.
  appsCanvas = addAppToFolder(appsCanvas, 'panel:c', 'folder:f1')
  appsCanvas = renameFolder(appsCanvas, 'folder:f1', 'Core Tools')
  appsCanvas = reorderFolderChildren(appsCanvas, 'folder:f1', 2, 0)
  state = commitAdaptiveCanvasEdit(state, 'splitApps', appsCanvas, 7, 6, 6, 4)

  const updatedFolder = findItemLocation(state, 'folder:f1')?.item
  assert.equal(updatedFolder?.title, 'Core Tools')
  assert.deepEqual(updatedFolder?.children, ['panel:c', 'panel:a', 'panel:b'])

  // Also test sibling Free overlay sync: create a Free overlay first, then dissolve folder in Split Apps.
  const freeCanvas = materializeAdaptiveLayout(state, undefined, 'all', 12, 6)
  state = commitAdaptiveCanvasEdit(state, 'free', freeCanvas, 12, 6, 6, 4)
  assert.ok(state.adaptive?.free?.pages[0].items.some((it) => it.itemId === 'folder:f1'))

  appsCanvas = extractAppFromFolder(appsCanvas, 'folder:f1', 'panel:c', { pageIndex: 0, col: 4, row: 1 }, 7, 6)
  appsCanvas = extractAppFromFolder(appsCanvas, 'folder:f1', 'panel:b', { pageIndex: 0, col: 5, row: 1 }, 7, 6)
  state = commitAdaptiveCanvasEdit(state, 'splitApps', appsCanvas, 7, 6, 6, 4)

  // Folder auto-dissolved in canonical AND in sibling Free overlay!
  assert.equal(findItemLocation(state, 'folder:f1'), null)
  assert.ok(findItemLocation(state, 'panel:a'))
  assert.ok(findItemLocation(state, 'panel:b'))
  assert.ok(findItemLocation(state, 'panel:c'))
  assert.equal(state.adaptive?.free?.pages[0].items.some((it) => it.itemId === 'folder:f1'), false)
  assert.ok(state.adaptive?.free?.pages[0].items.some((it) => it.itemId === 'panel:a'))
})

// ---------------------------------------------------------------------------
// 4. Widget add & resize adaptive sync
// ---------------------------------------------------------------------------

test('syncWidgetAddedToAdaptive and syncWidgetResizedInAdaptive maintain non-overlapping overlays', () => {
  let layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'widget', itemId: 'widget:clock:1', widgetId: 'my-desktop:clock', size: '2x2', col: 0, row: 0 },
          { kind: 'widget', itemId: 'widget:pulse:1', widgetId: 'my-desktop:pulse', size: '2x2', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:a', col: 4, row: 0 },
        ],
      },
    ],
  }

  const freeCanvas = materializeAdaptiveLayout(layout, undefined, 'all', 12, 6)
  layout = commitAdaptiveCanvasEdit(layout, 'free', freeCanvas, 12, 6, 6, 4)
  const splitAppsCanvas = materializeAdaptiveLayout(layout, undefined, 'apps', 6, 6)
  layout = commitAdaptiveCanvasEdit(layout, 'splitApps', splitAppsCanvas, 6, 6, 6, 4)

  const newWidget = {
    kind: 'widget',
    itemId: 'widget:bal:1',
    widgetId: 'my-desktop:balance',
    size: '2x2',
    col: 0,
    row: 0,
  }
  layout = {
    ...layout,
    pages: [{ id: 'page-1', items: [...layout.pages[0].items, newWidget] }],
  }
  const added = syncWidgetAddedToAdaptive(layout, newWidget, 'splitWidgets', 0, 4, 6, false)
  assert.equal(added.placedPageIndex, 0)
  assert.ok(added.layout.adaptive?.splitWidgets?.pages[0].items.some((it) => it.itemId === 'widget:bal:1'))

  // Resize clock from 2x2 to 4x2 (collides with pulse at (2,0) in free & splitWidgets!)
  const resizedCanonical = {
    ...added.layout,
    pages: [
      {
        id: 'page-1',
        items: added.layout.pages[0].items.map((it) =>
          it.itemId === 'widget:clock:1' ? { ...it, size: '4x2' } : it,
        ),
      },
    ],
  }
  const afterResize = syncWidgetResizedInAdaptive(resizedCanonical, 'widget:clock:1', false)
  const freeMat = materializeAdaptiveLayout(afterResize, afterResize.adaptive?.free, 'all', 12, 6)
  const widgetsMat = materializeAdaptiveLayout(afterResize, afterResize.adaptive?.splitWidgets, 'widgets', 4, 6)
  assert.equal(hasPageCollisions(freeMat.pages[0].items, 12, 6), false)
  assert.equal(hasPageCollisions(widgetsMat.pages[0].items, 4, 6), false)
  // splitApps stays completely untouched.
  assert.deepEqual(afterResize.adaptive?.splitApps, added.layout.adaptive?.splitApps)
})

// ---------------------------------------------------------------------------
// 5. Persistence backward compatibility & malformed adaptive recovery
// ---------------------------------------------------------------------------

test('Classic layouts serialize byte-for-byte identically without adaptive key', () => {
  const classic = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [{ kind: 'app', itemId: 'panel:home', col: 0, row: 0 }],
      },
    ],
  }
  const serialized = serializeLayoutJson(classic)
  assert.equal(serialized.includes('adaptive'), false)
  assert.deepEqual(parseLayoutJson(serialized), classic)

  // Clearing adaptive removes the key cleanly.
  const withEmptyAdaptive = clearAdaptiveLayouts({ ...classic, adaptive: {} })
  assert.equal('adaptive' in withEmptyAdaptive, false)
})

test('sanitizeAdaptiveLayouts enforces bounds, dedup, canonical IDs, kind invariants, and graceful fallback', () => {
  const canonicalPages = [
    {
      id: 'page-1',
      items: [
        { kind: 'widget', itemId: 'widget:clock:1', widgetId: 'my-desktop:clock', size: '2x2', col: 0, row: 0 },
        { kind: 'app', itemId: 'panel:a', col: 2, row: 0 },
        { kind: 'folder', itemId: 'folder:1', title: 'F', col: 3, row: 0, children: ['panel:b', 'panel:c'] },
      ],
    },
  ]

  assert.equal(sanitizeAdaptiveLayouts(null, canonicalPages), undefined)
  assert.equal(sanitizeAdaptiveLayouts('bad', canonicalPages), undefined)

  const sanitized = sanitizeAdaptiveLayouts(
    {
      free: {
        baseCols: 99,
        baseRows: 99,
        pages: [
          {
            id: 'p1',
            items: [
              { itemId: 'panel:a', col: 15, row: 9 },
              { itemId: 'panel:a', col: 1, row: 1 }, // dup
              { itemId: 'ghost:missing', col: 0, row: 0 }, // missing in canonical
              { itemId: 'widget:clock:1', col: 999, row: -5 }, // clamped
            ],
          },
          { id: 'p2', items: [] }, // trailing empty page pruned
        ],
      },
      splitWidgets: {
        baseCols: 0,
        baseRows: 0,
        pages: [
          {
            id: 'w1',
            items: [
              { itemId: 'panel:a', col: 0, row: 0 }, // wrong kind!
              { itemId: 'folder:1', col: 1, row: 0 }, // wrong kind!
              { itemId: 'widget:clock:1', col: 2, row: 3 },
            ],
          },
        ],
      },
      splitApps: {
        baseCols: 6,
        baseRows: 6,
        pages: [
          {
            id: 'a1',
            items: [
              { itemId: 'widget:clock:1', col: 0, row: 0 }, // wrong kind!
              { itemId: 'panel:a', col: 1, row: 2 },
              { itemId: 'folder:1', col: 4, row: 5 },
            ],
          },
        ],
      },
    },
    canonicalPages,
  )

  assert.ok(sanitized)
  assert.equal(sanitized.free.baseCols, MAX_ADAPTIVE_GRID_COLS)
  assert.equal(sanitized.free.baseRows, MAX_ADAPTIVE_GRID_ROWS)
  assert.equal(sanitized.free.pages.length, 1)
  assert.deepEqual(sanitized.free.pages[0].items, [
    { itemId: 'panel:a', col: 15, row: 9 },
    { itemId: 'widget:clock:1', col: 15, row: 0 },
  ])
  assert.equal(sanitized.splitWidgets.baseCols, 1)
  assert.equal(sanitized.splitWidgets.baseRows, 1)
  assert.deepEqual(sanitized.splitWidgets.pages[0].items, [
    { itemId: 'widget:clock:1', col: 2, row: 3 },
  ])
  assert.deepEqual(sanitized.splitApps.pages[0].items, [
    { itemId: 'panel:a', col: 1, row: 2 },
    { itemId: 'folder:1', col: 4, row: 5 },
  ])

  // Malformed adaptive inside layoutJson does NOT trip layoutRecovery!
  const inspected = inspectLayoutJson(
    JSON.stringify({ version: 1, pages: canonicalPages, adaptive: 'corrupted-payload' }),
  )
  assert.equal(inspected.status, 'ok')
  assert.equal(inspected.layout.adaptive, undefined)

  // areLayoutsEqual detects adaptive differences.
  const l1 = { version: 1, pages: canonicalPages }
  const l2 = { version: 1, pages: canonicalPages, adaptive: sanitized }
  assert.equal(areLayoutsEqual(l1, l2), false)
  assert.equal(areLayoutsEqual(l2, JSON.parse(JSON.stringify(l2))), true)
})

test('preferences.display defaults, migration, and strict profile import compatibility', () => {
  const defaults = createDefaultPreferences()
  assert.deepEqual(defaults.display, DEFAULT_DISPLAY_LAYOUT_PREFERENCES)
  assert.deepEqual(DEFAULT_DISPLAY_LAYOUT_PREFERENCES, {
    mode: 'big-screen',
    arrangement: 'free',
    splitZoneOrder: 'widgets-left',
  })
  assert.equal(defaults.display.mode, 'big-screen')

  // Settings selector lists Big Screen Free -> Big Screen Split -> Classic Grid.
  const settingsSrc = readFileSync(
    new URL('../src/client/settings/SettingsSection.tsx', import.meta.url),
    'utf8',
  )
  assert.match(
    settingsSrc,
    /const LAYOUT_MODE_OPTIONS:\s*readonly LayoutModeOption\[\]\s*=\s*\['free',\s*'split',\s*'classic'\]/u,
  )

  // Invalid values gracefully fall back field-by-field.
  const sanitized = sanitizePreferences({
    version: 1,
    display: { mode: 'invalid', arrangement: 'split', splitZoneOrder: 'bogus' },
  })
  assert.deepEqual(sanitized.display, {
    mode: 'big-screen',
    arrangement: 'split',
    splitZoneOrder: 'widgets-left',
  })

  // Round-trip serialization preserves display.
  const custom = {
    ...defaults,
    display: { mode: 'big-screen', arrangement: 'split', splitZoneOrder: 'widgets-right' },
  }
  assert.deepEqual(parsePreferencesJson(serializePreferencesJson(custom)).display, custom.display)

  // Legacy v1 exported profile WITHOUT preferences.display passes strict import!
  const exported = JSON.parse(serializeProfileExport(createDefaultSnapshot()))
  assert.equal(exported.schema, MY_DESKTOP_PROFILE_SCHEMA)
  delete exported.preferences.display
  const strictLegacy = parseProfileImport(JSON.stringify(exported), { allowPartial: false })
  assert.equal(strictLegacy.ok, true)
  assert.deepEqual(strictLegacy.profile.preferences.display, DEFAULT_DISPLAY_LAYOUT_PREFERENCES)

  // Invalid display field inside strict profile import fails cleanly.
  exported.preferences.display = { mode: 'bogus', arrangement: 'free', splitZoneOrder: 'widgets-left' }
  const strictBad = parseProfileImport(JSON.stringify(exported), { allowPartial: false })
  assert.equal(strictBad.ok, false)
  assert.equal(strictBad.error, 'invalid_section')

  // Warm cache round-trip preserves both display and adaptive.
  const snap = createDefaultSnapshot()
  const withData = {
    ...snap,
    preferences: custom,
    layout: {
      version: 1,
      pages: [{ id: 'page-1', items: [{ kind: 'app', itemId: 'panel:a', col: 0, row: 0 }] }],
      adaptive: {
        free: { baseCols: 14, baseRows: 6, pages: [{ id: 'page-1', items: [{ itemId: 'panel:a', col: 12, row: 5 }] }] },
      },
    },
  }
  const cacheParsed = parseWarmCacheJson(serializeWarmCache(withData, 12345))
  assert.ok(cacheParsed)
  assert.deepEqual(cacheParsed.snapshot.preferences.display, custom.display)
  assert.equal(cacheParsed.snapshot.layout.adaptive?.free?.pages[0].items[0].col, 12)
})

// ---------------------------------------------------------------------------
// 6. Store actions & layoutRecovery guard
// ---------------------------------------------------------------------------

test('store display actions, commitAdaptiveLayout, addWidget/resizeWidget/removeWidget + undo, and folder undo', () => {
  const storage = makeMemoryStorage()
  const initialLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'folder', itemId: 'folder:f1', title: 'Tools', col: 0, row: 0, children: ['panel:a', 'panel:b'] },
          { kind: 'app', itemId: 'panel:c', col: 1, row: 0 },
        ],
      },
    ],
  }
  const mock = makeMockCtx({
    layoutJson: serializeLayoutJson(initialLayout),
    preferencesJson: serializePreferencesJson(createDefaultPreferences()),
  })
  const store = createMyDesktopStore(mock.ctx, { storage, debounceMs: 5000 })

  // Display preference mutators (default is big-screen / free / widgets-left)
  store.setDisplayMode('classic')
  assert.equal(store.getSnapshot().preferences.display.mode, 'classic')
  store.setDisplayMode('big-screen')
  assert.equal(store.getSnapshot().preferences.display.mode, 'big-screen')
  store.setBigScreenArrangement('split')
  assert.equal(store.getSnapshot().preferences.display.arrangement, 'split')
  store.setSplitZoneOrder('widgets-right')
  assert.equal(store.getSnapshot().preferences.display.splitZoneOrder, 'widgets-right')
  store.setDisplayLayoutPreset('big-screen', 'free')
  assert.equal(store.getSnapshot().preferences.display.mode, 'big-screen')
  assert.equal(store.getSnapshot().preferences.display.arrangement, 'free')

  // Commit adaptive layout for Free 14x6
  const freeMat = materializeAdaptiveLayout(store.getSnapshot().layout, undefined, 'all', 14, 6)
  const movedFree = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: freeMat.pages[0].items.map((it) =>
          it.itemId === 'folder:f1' ? { ...it, col: 10, row: 4 } : it,
        ),
      },
    ],
  }
  store.commitAdaptiveLayout('free', movedFree, 14, 6)
  assert.equal(store.getSnapshot().layout.adaptive?.free?.pages[0].items.find((i) => i.itemId === 'folder:f1')?.col, 10)
  // Classic canonical slot stayed untouched!
  assert.equal(findItemLocation(store.getSnapshot().layout, 'folder:f1')?.item.col, 0)

  // addWidget with 5th adaptiveTarget param
  const wid = store.addWidget('my-desktop:clock', '2x2', 0, { clockStyle: 'analog' }, {
    canvas: 'splitWidgets',
    cols: 4,
    rows: 6,
  })
  assert.ok(wid.startsWith('widget:my-desktop:clock:'))
  assert.ok(store.getSnapshot().layout.adaptive?.splitWidgets?.pages[0].items.some((it) => it.itemId === wid))

  // resizeWidget updates canonical and adaptive
  store.resizeWidget(wid, '4x2')
  assert.equal(findItemLocation(store.getSnapshot().layout, wid)?.item.size, '4x2')

  // updateWidgetConfig preserves adaptive
  store.updateWidgetConfig(wid, { clockStyle: 'digital' })
  assert.equal(findItemLocation(store.getSnapshot().layout, wid)?.item.config?.clockStyle, 'digital')
  assert.ok(store.getSnapshot().layout.adaptive?.free)
  assert.ok(store.getSnapshot().layout.adaptive?.splitWidgets)

  // removeWidget + undo restores widget in adaptive too
  store.removeWidget(wid, 'Undo', 'Removed')
  assert.equal(findItemLocation(store.getSnapshot().layout, wid), null)
  assert.equal(store.getSnapshot().layout.adaptive?.splitWidgets, undefined)
  store.getSnapshot().toast.onUndo()
  assert.ok(findItemLocation(store.getSnapshot().layout, wid))
  assert.ok(store.getSnapshot().layout.adaptive?.splitWidgets?.pages[0].items.some((it) => it.itemId === wid))

  // hideApp of folder child dissolves folder, then undo restores folder at exact adaptive col=10, row=4!
  store.hideApp('panel:b', 'Undo', 'Hidden')
  assert.equal(findItemLocation(store.getSnapshot().layout, 'folder:f1'), null)
  assert.ok(store.getSnapshot().layout.adaptive?.free?.pages[0].items.some((it) => it.itemId === 'panel:a'))
  store.getSnapshot().toast.onUndo()
  assert.ok(findItemLocation(store.getSnapshot().layout, 'folder:f1'))
  const restoredFreeFolder = store.getSnapshot().layout.adaptive?.free?.pages[0].items.find((it) => it.itemId === 'folder:f1')
  assert.deepEqual(restoredFreeFolder, { itemId: 'folder:f1', col: 10, row: 4 })

  // resetLayout clears adaptive
  assert.equal(store.resetLayout([]), true)
  assert.equal(store.getSnapshot().layout.adaptive, undefined)

  store.dispose()
})

test('layoutRecovery blocks all display and adaptive mutators', () => {
  const storage = makeMemoryStorage()
  const mock = makeMockCtx({
    layoutJson: '{not valid json',
    preferencesJson: serializePreferencesJson(createDefaultPreferences()),
  })
  const store = createMyDesktopStore(mock.ctx, { storage, debounceMs: 5000 })
  assert.ok(store.getSnapshot().layoutRecovery)

  store.setDisplayMode('classic')
  store.setBigScreenArrangement('split')
  store.setSplitZoneOrder('widgets-right')
  store.setDisplayLayoutPreset('classic', 'split')
  store.commitAdaptiveLayout('free', { version: 1, pages: [{ id: 'page-1', items: [] }] }, 12, 6)
  const wid = store.addWidget('my-desktop:clock', '2x2', 0, undefined, { canvas: 'free', cols: 12, rows: 6 })

  assert.equal(wid, '')
  assert.equal(store.getSnapshot().preferences.display.mode, 'big-screen')
  assert.equal(store.getSnapshot().preferences.display.arrangement, 'free')
  assert.equal(store.getSnapshot().preferences.display.splitZoneOrder, 'widgets-left')

  store.dispose()
})

// ---------------------------------------------------------------------------
// 7. Verifier regression tests (#25 P2 #6, #26 Major #1/#2, Minor #8)
// ---------------------------------------------------------------------------

test('syncWidgetResizedInAdaptive keeps resized widget pinned at original slot and reflows colliding neighbors', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'widget', itemId: 'widget:w1', widgetId: 'my-desktop:clock', size: '4x2', col: 0, row: 0 },
          { kind: 'widget', itemId: 'widget:w2', widgetId: 'my-desktop:pulse', size: '2x2', col: 2, row: 0 },
        ],
      },
    ],
    adaptive: {
      splitWidgets: {
        baseCols: 4,
        baseRows: 6,
        pages: [
          {
            id: 'page-1',
            items: [
              { itemId: 'widget:w1', col: 0, row: 0 },
              { itemId: 'widget:w2', col: 2, row: 0 },
            ],
          },
        ],
      },
    },
  }

  const afterResize = syncWidgetResizedInAdaptive(layout, 'widget:w1', false)
  const w1 = afterResize.adaptive?.splitWidgets?.pages[0].items.find((it) => it.itemId === 'widget:w1')
  const w2 = afterResize.adaptive?.splitWidgets?.pages[0].items.find((it) => it.itemId === 'widget:w2')
  // w1 MUST stay pinned at (0, 0) instead of being evicted to (0, 2)!
  assert.deepEqual(w1, { itemId: 'widget:w1', col: 0, row: 0 })
  assert.deepEqual(w2, { itemId: 'widget:w2', col: 0, row: 2 })
})

test('syncWidgetAddedToAdaptive preserves wider baseCols/baseRows when adding on a narrower viewport', () => {
  const newWidget = {
    kind: 'widget',
    itemId: 'widget:new',
    widgetId: 'my-desktop:clock',
    size: '2x2',
    col: 0,
    row: 0,
  }
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:far', col: 0, row: 0 },
          newWidget,
        ],
      },
    ],
    adaptive: {
      free: {
        baseCols: 14,
        baseRows: 6,
        pages: [
          {
            id: 'page-1',
            items: [{ itemId: 'panel:far', col: 12, row: 5 }],
          },
        ],
      },
    },
  }

  const added = syncWidgetAddedToAdaptive(layout, newWidget, 'free', 0, 9, 5, false)
  assert.equal(added.layout.adaptive?.free?.baseCols, 14)
  assert.equal(added.layout.adaptive?.free?.baseRows, 6)
  const far = added.layout.adaptive?.free?.pages[0].items.find((it) => it.itemId === 'panel:far')
  assert.deepEqual(far, { itemId: 'panel:far', col: 12, row: 5 })
  const placedNew = added.layout.adaptive?.free?.pages[0].items.find((it) => it.itemId === 'widget:new')
  assert.ok(placedNew && placedNew.col < 9 && placedNew.row < 5)
})

test('commitAdaptiveCanvasEdit carries forward saved adaptive coordinates for canonical items absent from visualLayout', () => {
  const canonical = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:visible', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:unresolved', col: 1, row: 0 },
        ],
      },
    ],
    adaptive: {
      free: {
        baseCols: 12,
        baseRows: 6,
        pages: [
          {
            id: 'page-1',
            items: [
              { itemId: 'panel:visible', col: 2, row: 1 },
              { itemId: 'panel:unresolved', col: 10, row: 4 },
            ],
          },
        ],
      },
    },
  }

  // Simulate an early drag commit before listBundles settled (only panel:visible in visualLayout).
  const visualCommitted = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [{ kind: 'app', itemId: 'panel:visible', col: 5, row: 2 }],
      },
    ],
  }

  const next = commitAdaptiveCanvasEdit(canonical, 'free', visualCommitted, 12, 6, 6, 4)
  const savedItems = next.adaptive?.free?.pages[0].items ?? []
  assert.deepEqual(savedItems.find((it) => it.itemId === 'panel:visible'), {
    itemId: 'panel:visible',
    col: 5,
    row: 2,
  })
  assert.deepEqual(savedItems.find((it) => it.itemId === 'panel:unresolved'), {
    itemId: 'panel:unresolved',
    col: 10,
    row: 4,
  })
})

test('computeBigScreenMetrics reserves 16px slide padding in Split column fitting', () => {
  const free = computeBigScreenMetrics({
    viewportWidth: 1920,
    viewportHeight: 1080,
    stageHeight: 940,
    iconSize: 'standard',
    arrangement: 'split',
  })
  assert.ok(free.stageWidth <= free.availableWidth - 16)

  // Construct an exact boundary width where gridW(4)+divGap+gridW(4) fits availableWidth
  // but NOT availableWidth - 16, confirming Split steps down instead of flex-shrinking cells.
  const vw = 1230
  const vh = 900
  const m = computeBigScreenMetrics({
    viewportWidth: vw,
    viewportHeight: vh,
    stageHeight: 760,
    iconSize: 'standard',
    arrangement: 'split',
  })
  assert.ok(m.stageWidth <= m.availableWidth - 16 || m.isSplitNarrow)
})
