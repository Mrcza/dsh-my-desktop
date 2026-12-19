import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
  WIDGET_SIZES,
  buildOccupancyMatrix,
  canPlaceAt,
  compactLayout,
  computeDragPreview,
  createEmptyLayout,
  findFirstFreeSlot,
  getCanonicalGridRows,
  getGridColumns,
  getGridDimensions,
  getItemSpan,
  hasPageCollisions,
  isWidgetSize,
  itemsOverlap,
  moveItemAcrossPages,
  normalizeWidgetSize,
  placeItemInFirstFreeSlot,
  placeItemWithReflow,
  projectLayoutForViewport,
  projectPageForColumns,
  pruneEmptyTrailingPages,
  resizeWidget,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

function makeApp(id, col = 0, row = 0) {
  return { kind: 'app', itemId: `panel:${id}`, col, row }
}

function makeWidget(id, size, col = 0, row = 0) {
  return {
    kind: 'widget',
    itemId: `widget:test:${id}`,
    widgetId: 'test:widget',
    size,
    col,
    row,
  }
}

function makeFullPageLayout(prefix = 'a') {
  const items = []
  let idx = 0
  for (let row = 0; row < CANONICAL_GRID_ROWS; row += 1) {
    for (let col = 0; col < CANONICAL_GRID_COLS; col += 1) {
      items.push(makeApp(`${prefix}${idx}`, col, row))
      idx += 1
    }
  }
  return { version: 1, pages: [{ id: 'page-1', items }] }
}

function countAllItems(layout) {
  let total = 0
  for (const page of layout.pages) {
    total += page.items.length
  }
  return total
}

function assertProjectedNoOverlaps(projected) {
  const occupied = new Set()
  for (const entry of projected.items) {
    assert.ok(entry.col >= 0, `col ${entry.col} must be >= 0`)
    assert.ok(entry.row >= 0, `row ${entry.row} must be >= 0`)
    assert.ok(
      entry.col + entry.colSpan <= projected.cols,
      `item ${entry.item.itemId} exceeds projected cols (${entry.col}+${entry.colSpan} > ${projected.cols})`,
    )
    assert.ok(
      entry.row + entry.rowSpan <= projected.rows,
      `item ${entry.item.itemId} exceeds projected rows`,
    )
    for (let r = entry.row; r < entry.row + entry.rowSpan; r += 1) {
      for (let c = entry.col; c < entry.col + entry.colSpan; c += 1) {
        const key = `${c},${r}`
        assert.equal(occupied.has(key), false, `projected overlap at ${key}`)
        occupied.add(key)
      }
    }
  }
}

test('responsive breakpoints map container width to 6, 5, 4, or 3 columns with 4 rows', () => {
  assert.deepEqual(getGridDimensions(1440), { cols: 6, rows: 4 })
  assert.deepEqual(getGridDimensions(1160), { cols: 6, rows: 4 })
  assert.deepEqual(getGridDimensions(1159), { cols: 5, rows: 4 })
  assert.deepEqual(getGridDimensions(940), { cols: 5, rows: 4 })
  assert.deepEqual(getGridDimensions(939), { cols: 4, rows: 4 })
  assert.deepEqual(getGridDimensions(720), { cols: 4, rows: 4 })
  assert.deepEqual(getGridDimensions(719), { cols: 3, rows: 4 })
  assert.deepEqual(getGridDimensions(320), { cols: 3, rows: 4 })
  assert.deepEqual(getGridDimensions(0), { cols: 3, rows: 4 })
  assert.deepEqual(getGridDimensions(-100), { cols: 3, rows: 4 })
  assert.deepEqual(getGridDimensions(Number.NaN), { cols: 3, rows: 4 })
  assert.equal(getGridColumns(1200), 6)
  assert.equal(getGridColumns(1000), 5)
  assert.equal(getGridColumns(800), 4)
  assert.equal(getGridColumns(600), 3)
})

test('widget size validation, invalid fallback to 2x2, and responsive span clamping', () => {
  for (const size of WIDGET_SIZES) {
    assert.equal(isWidgetSize(size), true)
    assert.equal(normalizeWidgetSize(size), size)
  }
  assert.equal(isWidgetSize('5x5'), false)
  assert.equal(isWidgetSize(''), false)
  assert.equal(isWidgetSize(null), false)
  assert.equal(normalizeWidgetSize('9x9'), '2x2')
  assert.equal(normalizeWidgetSize(undefined), '2x2')

  assert.deepEqual(getItemSpan({ kind: 'app' }, 5, 4), { cols: 1, rows: 1 })
  assert.deepEqual(getItemSpan({ kind: 'folder' }, 3, 4), { cols: 1, rows: 1 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '1x2' }, 5, 4), { cols: 1, rows: 2 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '2x1' }, 5, 4), { cols: 2, rows: 1 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '2x2' }, 5, 4), { cols: 2, rows: 2 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '3x2' }, 5, 4), { cols: 3, rows: 2 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '4x2' }, 5, 4), { cols: 4, rows: 2 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '4x3' }, 5, 4), { cols: 4, rows: 3 })

  // Clamping on narrow viewports and invalid widget sizes
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '4x3' }, 3, 4), { cols: 3, rows: 3 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '4x2' }, 3, 4), { cols: 3, rows: 2 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: '4x3' }, 3, 2), { cols: 3, rows: 2 })
  assert.deepEqual(getItemSpan({ kind: 'widget', size: 'invalid' }, 5, 4), { cols: 2, rows: 2 })
})

test('occupancy matrix, collision detection, and first free slot finder', () => {
  const w = makeWidget('w1', '2x2', 0, 0)
  const a = makeApp('a1', 2, 0)
  const matrix = buildOccupancyMatrix([w, a], 5, 4)

  assert.equal(matrix[0][0], w.itemId)
  assert.equal(matrix[1][1], w.itemId)
  assert.equal(matrix[0][2], a.itemId)
  assert.equal(matrix[0][3], null)

  assert.equal(canPlaceAt(matrix, 0, 0, { cols: 1, rows: 1 }, 5, 4), false)
  assert.equal(canPlaceAt(matrix, 3, 0, { cols: 2, rows: 2 }, 5, 4), true)
  assert.equal(canPlaceAt(matrix, 4, 0, { cols: 2, rows: 1 }, 5, 4), false)
  assert.equal(canPlaceAt(matrix, -1, 0, { cols: 1, rows: 1 }, 5, 4), false)

  assert.equal(itemsOverlap(w, makeApp('x', 1, 1)), true)
  assert.equal(itemsOverlap(w, a), false)
  assert.equal(hasPageCollisions([w, a]), false)
  assert.equal(hasPageCollisions([w, makeApp('x', 1, 1)]), true)

  assert.deepEqual(findFirstFreeSlot([w, a], { cols: 1, rows: 1 }), { col: 3, row: 0 })
  assert.deepEqual(findFirstFreeSlot([w, a], { cols: 2, rows: 2 }), { col: 3, row: 0 })
  assert.deepEqual(findFirstFreeSlot([w, a], { cols: 4, rows: 2 }), { col: 2, row: 1 })
  assert.deepEqual(findFirstFreeSlot([w, a], { cols: 2, rows: 2 }, 5, 4, w.itemId), {
    col: 0,
    row: 0,
  })
})

test('placeItemWithReflow shifts colliding items in reading order without disturbing non-colliding items', () => {
  const initial = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [makeApp('a', 0, 0), makeApp('b', 1, 0), makeApp('c', 3, 0)],
      },
    ],
  }

  // Drop new item x at (0,0): a -> (1,0), b -> (2,0), c stays at (3,0)!
  const next = placeItemWithReflow(initial, 0, makeApp('x', 0, 0), 0, 0)
  assert.equal(validateLayoutInvariants(next).valid, true)

  const byId = new Map(next.pages[0].items.map((item) => [item.itemId, item]))
  assert.deepEqual({ col: byId.get('panel:x').col, row: byId.get('panel:x').row }, { col: 0, row: 0 })
  assert.deepEqual({ col: byId.get('panel:a').col, row: byId.get('panel:a').row }, { col: 1, row: 0 })
  assert.deepEqual({ col: byId.get('panel:b').col, row: byId.get('panel:b').row }, { col: 2, row: 0 })
  assert.deepEqual({ col: byId.get('panel:c').col, row: byId.get('panel:c').row }, { col: 3, row: 0 })

  // Original layout must be untouched (immutability).
  assert.equal(initial.pages[0].items.length, 3)
  assert.equal(initial.pages[0].items[0].col, 0)
})

test('placeItemWithReflow handles full 24-cell page reorder in both directions without spurious overflow', () => {
  const full = makeFullPageLayout('f')
  assert.equal(full.pages[0].items.length, 24)

  // Move last item (5,3) to (0,0): shifts all 23 other items forward, stays 1 page!
  const movedToStart = placeItemWithReflow(full, 0, full.pages[0].items[23], 0, 0)
  assert.equal(movedToStart.pages.length, 1)
  assert.equal(movedToStart.pages[0].items.length, 24)
  assert.equal(validateLayoutInvariants(movedToStart).valid, true)
  const f23 = movedToStart.pages[0].items.find((i) => i.itemId === 'panel:f23')
  assert.deepEqual({ col: f23.col, row: f23.row }, { col: 0, row: 0 })

  // Move first item (0,0) to (5,3): displaced (5,3) wraps into freed (0,0), stays 1 page!
  const movedToEnd = placeItemWithReflow(full, 0, full.pages[0].items[0], 5, 3)
  assert.equal(movedToEnd.pages.length, 1)
  assert.equal(movedToEnd.pages[0].items.length, 24)
  assert.equal(validateLayoutInvariants(movedToEnd).valid, true)
  const f0 = movedToEnd.pages[0].items.find((i) => i.itemId === 'panel:f0')
  assert.deepEqual({ col: f0.col, row: f0.row }, { col: 5, row: 3 })
})

test('placeItemWithReflow overflows displaced items onto subsequent or newly created pages for large widgets', () => {
  const full = makeFullPageLayout('p1_')
  const bigWidget = makeWidget('dash', '4x3', 0, 0)

  // Drop 4x3 widget (12 cells) onto full 24-item page: 12 apps remain on page 1, 12 overflow to page 2!
  const afterDrop = placeItemWithReflow(full, 0, bigWidget, 5, 3)
  assert.equal(validateLayoutInvariants(afterDrop).valid, true)
  assert.equal(afterDrop.pages.length, 2)
  assert.equal(countAllItems(afterDrop), 25)

  // Widget dropped at (5,3) must be clamped to (2,1) so 2+4<=6 and 1+3<=4.
  const placedWidget = afterDrop.pages[0].items.find((i) => i.itemId === bigWidget.itemId)
  assert.deepEqual({ col: placedWidget.col, row: placedWidget.row }, { col: 2, row: 1 })
  assert.equal(afterDrop.pages[0].items.length, 13) // 1 widget (12 cells) + 12 apps
  assert.equal(afterDrop.pages[1].items.length, 12)

  // Drop another 4x2 widget onto page 0 already containing 4x3 widget: 4x3 overflows cleanly!
  const wideWidget = makeWidget('wide', '4x2', 0, 0)
  const afterSecond = placeItemWithReflow(afterDrop, 0, wideWidget, 0, 0)
  assert.equal(validateLayoutInvariants(afterSecond).valid, true)
  assert.equal(countAllItems(afterSecond), 26)
})

test('computeDragPreview produces live reflow without mutating persisted state or pruning pages mid-drag', () => {
  const persisted = {
    version: 1,
    pages: [
      { id: 'page-1', items: [makeApp('a', 0, 0), makeApp('b', 1, 0)] },
      { id: 'page-2', items: [makeApp('c', 0, 0)] },
    ],
  }
  const snapshotBefore = JSON.stringify(persisted)

  // Preview dragging page-2's sole app onto (0,0) of page-1: page-2 remains during drag preview.
  const preview = computeDragPreview(persisted, makeApp('c', 0, 0), 0, 0, 0)
  assert.equal(JSON.stringify(persisted), snapshotBefore)
  assert.equal(preview.pages.length, 2)
  assert.equal(preview.pages[1].items.length, 0)
  assert.equal(validateLayoutInvariants(preview).valid, true)

  const cOnPage1 = preview.pages[0].items.find((i) => i.itemId === 'panel:c')
  assert.deepEqual({ col: cOnPage1.col, row: cOnPage1.row }, { col: 0, row: 0 })
})

test('projectPageForColumns losslessly projects 5 -> 4 -> 3 columns without mutating canonical coordinates', () => {
  const page = {
    id: 'page-1',
    items: [
      makeWidget('big', '4x3', 0, 0),
      makeApp('r0', 4, 0),
      makeApp('r1', 4, 1),
      makeApp('r2', 4, 2),
      makeWidget('bar', '4x2', 0, 3), // intentionally out-of-row? let's keep canonical valid below
    ].slice(0, 4),
  }
  // Add row 3 items (canonical valid 5x4 page: 1 widget 4x3 + 8 apps = 20 cells)
  for (let c = 0; c < 5; c += 1) {
    page.items.push(makeApp(`b${c}`, c, 3))
  }
  const canonicalCopy = JSON.stringify(page)

  // 6-col projection preserves exact canonical coordinates
  const proj6 = projectPageForColumns(page, 6, 4)
  assert.equal(proj6.cols, 6)
  assert.equal(proj6.rows, 4)
  assert.equal(proj6.items.length, page.items.length)
  assertProjectedNoOverlaps(proj6)
  assert.deepEqual(
    proj6.items.map((p) => ({ id: p.item.itemId, col: p.col, row: p.row })),
    page.items.map((i) => ({ id: i.itemId, col: i.col, row: i.row })),
  )

  // 4-col projection: zero overlaps, zero dropped items, widget stays 4x3
  const proj4 = projectPageForColumns(page, 4, 4)
  assert.equal(proj4.cols, 4)
  assert.equal(proj4.items.length, page.items.length)
  assertProjectedNoOverlaps(proj4)
  const w4 = proj4.items.find((p) => p.item.itemId === 'widget:test:big')
  assert.deepEqual({ colSpan: w4.colSpan, rowSpan: w4.rowSpan }, { colSpan: 4, rowSpan: 3 })

  // 3-col projection: 4x3 widget clamps to 3x3, all 9 items preserved, rows expand dynamically!
  const proj3 = projectPageForColumns(page, 3, 4)
  assert.equal(proj3.cols, 3)
  assert.equal(proj3.items.length, page.items.length)
  assert.ok(proj3.rows >= 6) // 3x3 (9 cells) + 8 apps = 17 cells -> 6 rows
  assertProjectedNoOverlaps(proj3)
  const w3 = proj3.items.find((p) => p.item.itemId === 'widget:test:big')
  assert.deepEqual({ colSpan: w3.colSpan, rowSpan: w3.rowSpan }, { colSpan: 3, rowSpan: 3 })

  // Canonical page NEVER mutated!
  assert.equal(JSON.stringify(page), canonicalCopy)
})

test('pruneEmptyTrailingPages always keeps at least one page and preserves earlier empty pages', () => {
  const allEmpty = {
    version: 1,
    pages: [
      { id: 'page-1', items: [] },
      { id: 'page-2', items: [] },
      { id: 'page-3', items: [] },
    ],
  }
  const prunedEmpty = pruneEmptyTrailingPages(allEmpty)
  assert.equal(prunedEmpty.pages.length, 1)
  assert.equal(prunedEmpty.pages[0].id, 'page-1')

  const middleEmpty = {
    version: 1,
    pages: [
      { id: 'page-1', items: [] },
      { id: 'page-2', items: [makeApp('a', 0, 0)] },
      { id: 'page-3', items: [] },
      { id: 'page-4', items: [] },
    ],
  }
  const prunedMiddle = pruneEmptyTrailingPages(middleEmpty)
  assert.equal(prunedMiddle.pages.length, 2)
  assert.equal(prunedMiddle.pages[1].id, 'page-2')
})

test('moveItemAcrossPages and resizeWidget cleanly reflow neighbors and clamp expanded widgets', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          makeApp('a', 0, 0),
          makeApp('b', 1, 0),
          makeApp('c', 2, 0),
          makeWidget('clock', '2x2', 3, 2),
        ],
      },
      {
        id: 'page-2',
        items: [makeApp('d', 0, 0)],
      },
    ],
  }

  // Expand 2x2 widget at (3,2) to 4x3 -> clamps to (2,1) in 6-col canonical grid, zero overlaps!
  const resized = resizeWidget(layout, 'widget:test:clock', '4x3')
  assert.equal(validateLayoutInvariants(resized).valid, true)
  const clock = resized.pages[0].items.find((i) => i.itemId === 'widget:test:clock')
  assert.equal(clock.size, '4x3')
  assert.deepEqual({ col: clock.col, row: clock.row }, { col: 2, row: 1 })

  // Move sole item from page-2 onto page-1 -> page-2 is pruned!
  const moved = moveItemAcrossPages(resized, 'panel:d', 0, { col: 0, row: 0 })
  assert.equal(validateLayoutInvariants(moved).valid, true)
  assert.equal(moved.pages.length, 1)
  assert.equal(moved.pages[0].items.length, 5)
})

test('randomized fuzz/property test: 250 mixed operations maintain zero overlaps and exact item conservation', () => {
  // Deterministic PRNG (Mulberry32)
  let seed = 0x1337c0de
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const randInt = (maxExclusive) => Math.floor(nextRand() * maxExclusive)

  let layout = createEmptyLayout('page-1')
  const expectedIds = new Set()

  // Seed 28 apps and 6 widgets covering every WidgetSize
  for (let i = 0; i < 28; i += 1) {
    const app = makeApp(`app${i}`, 0, 0)
    layout = placeItemInFirstFreeSlot(layout, app)
    expectedIds.add(app.itemId)
  }
  for (let i = 0; i < WIDGET_SIZES.length; i += 1) {
    const widget = makeWidget(`w${i}`, WIDGET_SIZES[i], 0, 0)
    layout = placeItemInFirstFreeSlot(layout, widget)
    expectedIds.add(widget.itemId)
  }

  assert.equal(validateLayoutInvariants(layout).valid, true)

  for (let step = 0; step < 250; step += 1) {
    const allItems = layout.pages.flatMap((p) => p.items)
    const picked = allItems[randInt(allItems.length)]
    const op = randInt(5)

    if (op === 0 || op === 1) {
      // Place with reflow on random page & cell (including new trailing page)
      const targetPage = randInt(layout.pages.length + 1)
      const targetCol = randInt(CANONICAL_GRID_COLS)
      const targetRow = randInt(CANONICAL_GRID_ROWS)
      layout = placeItemWithReflow(layout, targetPage, picked, targetCol, targetRow)
    } else if (op === 2) {
      // Move across pages with pruning
      const targetPage = randInt(layout.pages.length + 1)
      const hasCell = randInt(2) === 0
      layout = moveItemAcrossPages(
        layout,
        picked.itemId,
        targetPage,
        hasCell ? { col: randInt(CANONICAL_GRID_COLS), row: randInt(CANONICAL_GRID_ROWS) } : undefined,
      )
    } else if (op === 3) {
      // Resize a random widget
      const widgets = allItems.filter((i) => i.kind === 'widget')
      const w = widgets[randInt(widgets.length)]
      const newSize = WIDGET_SIZES[randInt(WIDGET_SIZES.length)]
      layout = resizeWidget(layout, w.itemId, newSize)
    } else {
      // Live drag preview must never mutate layout and must also satisfy invariants
      const preview = computeDragPreview(
        layout,
        picked,
        randInt(layout.pages.length + 1),
        randInt(CANONICAL_GRID_COLS),
        randInt(CANONICAL_GRID_ROWS),
      )
      const previewCheck = validateLayoutInvariants(preview)
      assert.equal(
        previewCheck.valid,
        true,
        `Preview invariant failed at step ${step}: ${previewCheck.errors.join('; ')}`,
      )
      assert.equal(countAllItems(preview), expectedIds.size)
    }

    const check = validateLayoutInvariants(layout)
    assert.equal(
      check.valid,
      true,
      `Layout invariant failed at step ${step}: ${check.errors.join('; ')}`,
    )

    const currentIds = new Set(layout.pages.flatMap((p) => p.items.map((i) => i.itemId)))
    assert.equal(currentIds.size, expectedIds.size, `Item count mismatch at step ${step}`)
    for (const id of expectedIds) {
      assert.equal(currentIds.has(id), true, `Missing item ${id} at step ${step}`)
    }

    // Periodically verify lossless 4-col and 3-col projections on every page
    if (step % 25 === 0) {
      for (const page of layout.pages) {
        const p4 = projectPageForColumns(page, 4, 4)
        const p3 = projectPageForColumns(page, 3, 4)
        assert.equal(p4.items.length, page.items.length)
        assert.equal(p3.items.length, page.items.length)
        assertProjectedNoOverlaps(p4)
        assertProjectedNoOverlaps(p3)
      }
    }
  }
})

test('compactLayout fills holes in reading order, keeps folders and widgets intact, and prunes trailing empty pages', () => {
  const folder = {
    kind: 'folder',
    itemId: 'folder:work',
    title: 'Work',
    col: 3,
    row: 0,
    children: ['panel:f1', 'panel:f2'],
  }
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          makeApp('a', 1, 0),
          folder,
          makeWidget('clock', '2x2', 2, 1),
          makeApp('b', 4, 3),
        ],
      },
      {
        id: 'page-2',
        items: [],
      },
      {
        id: 'page-3',
        items: [
          makeApp('c', 2, 2),
          makeWidget('wide', '3x2', 2, 0),
        ],
      },
      {
        id: 'page-4',
        items: [],
      },
    ],
  }
  const beforeJson = JSON.stringify(layout)

  const compacted = compactLayout(layout)
  // Must not mutate input layout
  assert.equal(JSON.stringify(layout), beforeJson)

  // Must satisfy all layout invariants
  const check = validateLayoutInvariants(compacted)
  assert.equal(check.valid, true, check.errors.join('; '))

  // All items fit on page-1 -> trailing & middle empty pages are pruned
  assert.equal(compacted.pages.length, 1)
  assert.equal(compacted.pages[0].id, 'page-1')
  assert.equal(compacted.pages[0].items.length, 6)

  // Reading order on page-1 was: a (1,0), folder (3,0), clock 2x2 (2,1), b (4,3);
  // then page-3: wide 3x2 (2,0), c (2,2).
  // Packed into 6x4:
  // - a -> (0,0)
  // - folder -> (1,0) with children preserved
  // - clock (2x2) -> (2,0)
  // - b -> (4,0)
  // - wide (3x2) -> (0,2)
  // - c -> (5,0)
  const byId = new Map(compacted.pages[0].items.map((item) => [item.itemId, item]))
  assert.deepEqual({ col: byId.get('panel:a').col, row: byId.get('panel:a').row }, { col: 0, row: 0 })
  const compactedFolder = byId.get('folder:work')
  assert.equal(compactedFolder.kind, 'folder')
  assert.equal(compactedFolder.title, 'Work')
  assert.deepEqual(compactedFolder.children, ['panel:f1', 'panel:f2'])
  assert.deepEqual({ col: compactedFolder.col, row: compactedFolder.row }, { col: 1, row: 0 })
  const compactedClock = byId.get('widget:test:clock')
  assert.equal(compactedClock.size, '2x2')
  assert.deepEqual({ col: compactedClock.col, row: compactedClock.row }, { col: 2, row: 0 })
  assert.deepEqual({ col: byId.get('panel:b').col, row: byId.get('panel:b').row }, { col: 4, row: 0 })
  const compactedWide = byId.get('widget:test:wide')
  assert.equal(compactedWide.size, '3x2')
  assert.deepEqual({ col: compactedWide.col, row: compactedWide.row }, { col: 0, row: 2 })
  assert.deepEqual({ col: byId.get('panel:c').col, row: byId.get('panel:c').row }, { col: 5, row: 0 })

  // Idempotency: compacting an already-compact layout produces the exact same result
  assert.deepEqual(compactLayout(compacted), compacted)
})

test('compactLayout handles empty layouts and multi-page overflow with mixed widget sizes', () => {
  const empty = {
    version: 1,
    pages: [
      { id: 'page-1', items: [] },
      { id: 'page-2', items: [] },
    ],
  }
  const compactedEmpty = compactLayout(empty)
  assert.equal(validateLayoutInvariants(compactedEmpty).valid, true)
  assert.equal(compactedEmpty.pages.length, 1)
  assert.equal(compactedEmpty.pages[0].items.length, 0)

  // Two 4x3 widgets (12 cells each) cannot fit on the same 5x4 page -> must span 2 pages,
  // while apps from page 3 fill the remaining 8 cells on page 1!
  const multiPage = {
    version: 1,
    pages: [
      { id: 'page-1', items: [makeWidget('big1', '4x3', 1, 1)] },
      { id: 'page-2', items: [makeWidget('big2', '4x3', 1, 1)] },
      {
        id: 'page-3',
        items: [
          makeApp('a1', 4, 3),
          makeApp('a2', 2, 1),
          makeApp('a3', 0, 2),
        ],
      },
      { id: 'page-4', items: [] },
    ],
  }
  const compacted = compactLayout(multiPage)
  assert.equal(validateLayoutInvariants(compacted).valid, true)
  assert.equal(compacted.pages.length, 2)
  assert.equal(countAllItems(compacted), 5)
  // big1 -> page-1 (0,0); big2 -> page-2 (0,0); a2, a3, a1 fill page-1 holes (4,0), (4,1), (4,2)
  const p1Ids = compacted.pages[0].items.map((item) => item.itemId)
  assert.ok(p1Ids.includes('widget:test:big1'))
  assert.ok(p1Ids.includes('panel:a1'))
  assert.ok(p1Ids.includes('panel:a2'))
  assert.ok(p1Ids.includes('panel:a3'))
  assert.deepEqual(
    compacted.pages[1].items.map((item) => item.itemId),
    ['widget:test:big2'],
  )
  assert.deepEqual(compactLayout(compacted), compacted)
})

test('getGridDimensions adapts rows to stage height without exceeding viewport bounds', () => {
  // Extra-wide desktop uses canonical 6x4 on standard/tall heights, shrinks only on very short windows
  assert.deepEqual(getGridDimensions(1280, 720), { cols: 6, rows: 4 })
  assert.deepEqual(getGridDimensions(1280, 560), { cols: 6, rows: 4 })
  assert.deepEqual(getGridDimensions(1280, 420), { cols: 6, rows: 3 })
  assert.deepEqual(getGridDimensions(1280, 220), { cols: 6, rows: 2 })

  // Standard 5-col wide window keeps 4 rows when height fits
  assert.deepEqual(getGridDimensions(1040, 560), { cols: 5, rows: 4 })

  // Narrow portrait 3-col expands up to 5-6 rows only when height truly fits CSS cells (no bottom clipping)
  assert.deepEqual(getGridDimensions(520, 720), { cols: 3, rows: 6 })
  assert.deepEqual(getGridDimensions(520, 660), { cols: 3, rows: 5 })
  assert.deepEqual(getGridDimensions(520, 600), { cols: 3, rows: 5 })
  assert.deepEqual(getGridDimensions(520, 480), { cols: 3, rows: 4 })
  assert.deepEqual(getGridDimensions(520, 360), { cols: 3, rows: 3 })
  assert.deepEqual(getGridDimensions(520, 200), { cols: 3, rows: 2 })

  // Medium 4-col expands up to 5 rows when tall
  assert.deepEqual(getGridDimensions(860, 700), { cols: 4, rows: 5 })
  assert.deepEqual(getGridDimensions(860, 540), { cols: 4, rows: 4 })
})

test('projectLayoutForViewport strictly bounds rows and paginates overflow horizontally without mutating canonical layout', () => {
  // Mirrors a real canonical 5x4 page with 2x2 clock + 2x1 clock + 14 apps = 20 cells, plus a 2nd page
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          makeWidget('clock-lg', '2x2', 0, 0),
          makeApp('a0', 2, 0),
          makeWidget('clock-sm', '2x1', 3, 0),
          makeApp('a1', 2, 1),
          makeApp('a2', 3, 1),
          makeApp('a3', 4, 1),
          ...Array.from({ length: 10 }, (_, idx) =>
            makeApp(`r${idx}`, idx % 5, 2 + Math.floor(idx / 5)),
          ),
        ],
      },
      {
        id: 'page-2',
        items: [makeApp('p2a', 0, 0), makeApp('p2b', 1, 0)],
      },
    ],
  }
  const beforeJson = JSON.stringify(layout)

  // Wide 5x4 preserves 1-to-1 pages and exact coordinates
  const wide = projectLayoutForViewport(layout, 5, 4)
  assert.equal(wide.length, 2)
  assert.equal(wide[0].sourcePageIndex, 0)
  assert.equal(wide[0].subPageIndex, 0)
  assert.equal(wide[0].rows, 4)
  assert.equal(wide[1].sourcePageIndex, 1)
  for (const slice of wide) assertProjectedNoOverlaps(slice)

  // Narrow 3x5 (15 cells per slice): page-1 (20 cells) splits cleanly into 2 horizontal slices,
  // and canonical page-2 stays on its own 3rd slice (never merged backwards into page-1).
  const narrow5 = projectLayoutForViewport(layout, 3, 5)
  assert.equal(narrow5.length, 3)
  assert.equal(narrow5[0].key, 'page-1')
  assert.equal(narrow5[0].sourcePageIndex, 0)
  assert.equal(narrow5[0].subPageIndex, 0)
  assert.equal(narrow5[0].rows, 5)
  assert.equal(narrow5[1].key, 'page-1#1')
  assert.equal(narrow5[1].sourcePageIndex, 0)
  assert.equal(narrow5[1].subPageIndex, 1)
  assert.equal(narrow5[1].rows, 5)
  assert.equal(narrow5[2].key, 'page-2')
  assert.equal(narrow5[2].sourcePageIndex, 1)
  assert.equal(narrow5[2].subPageIndex, 0)
  assert.equal(narrow5[2].items.length, 2)

  // Every item is conserved with zero overlaps and strict row bounds
  const projectedIds = new Set()
  for (const slice of narrow5) {
    assert.equal(slice.cols, 3)
    assert.equal(slice.rows, 5)
    assertProjectedNoOverlaps(slice)
    for (const entry of slice.items) {
      assert.ok(entry.row + entry.rowSpan <= 5)
      projectedIds.add(entry.item.itemId)
    }
  }
  assert.equal(projectedIds.size, countAllItems(layout))

  // Canonical layout is completely untouched
  assert.equal(JSON.stringify(layout), beforeJson)
})

test('8-column wide mode expands to 5 rows (8x5 / 7x5) with height-adaptive fallback and lossless 6x4 projection', () => {
  assert.equal(getCanonicalGridRows(6), 4)
  assert.equal(getCanonicalGridRows(8), 5)

  // Breakpoints without height: 8x5 at >=1340px, 7x5 at 1240..1339px, 6x4 at 1160..1239px
  assert.deepEqual(getGridDimensions(1440, undefined, 8), { cols: 8, rows: 5 })
  assert.deepEqual(getGridDimensions(1340, undefined, 8), { cols: 8, rows: 5 })
  assert.deepEqual(getGridDimensions(1339, undefined, 8), { cols: 7, rows: 5 })
  assert.deepEqual(getGridDimensions(1240, undefined, 8), { cols: 7, rows: 5 })
  assert.deepEqual(getGridDimensions(1239, undefined, 8), { cols: 6, rows: 4 })
  // Standard 6-col mode stays capped at 6x4
  assert.deepEqual(getGridDimensions(1600, undefined, 6), { cols: 6, rows: 4 })

  // Height-adaptive anti-clipping in 8-col (5 rows need >=624px, 4 rows >=500px, 3 rows >=376px)
  assert.deepEqual(getGridDimensions(1440, 720, 8), { cols: 8, rows: 5 })
  assert.deepEqual(getGridDimensions(1440, 624, 8), { cols: 8, rows: 5 })
  assert.deepEqual(getGridDimensions(1440, 600, 8), { cols: 8, rows: 4 })
  assert.deepEqual(getGridDimensions(1440, 480, 8), { cols: 8, rows: 3 })
  assert.deepEqual(getGridDimensions(1440, 260, 8), { cols: 8, rows: 2 })

  // Height-adaptive anti-clipping in 7-col (5 rows need >=634px, 4 rows >=508px)
  assert.deepEqual(getGridDimensions(1280, 640, 8), { cols: 7, rows: 5 })
  assert.deepEqual(getGridDimensions(1280, 620, 8), { cols: 7, rows: 4 })

  // Lossless projection of an 8x5 page (including col 6-7 and row 4 items) down to 6x4
  const wide8x5 = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          makeWidget('clock', '2x2', 0, 0),
          makeApp('r0c7', 7, 0),
          makeApp('r4c0', 0, 4),
          makeApp('r4c7', 7, 4),
        ],
      },
    ],
  }
  const beforeJson = JSON.stringify(wide8x5)

  const proj8x5 = projectLayoutForViewport(wide8x5, 8, 5)
  assert.equal(proj8x5.length, 1)
  assert.equal(proj8x5[0].cols, 8)
  assert.equal(proj8x5[0].rows, 5)
  assertProjectedNoOverlaps(proj8x5[0])
  assert.equal(proj8x5[0].items.length, 4)

  const proj6x4 = projectLayoutForViewport(wide8x5, 6, 4)
  const projectedIds = new Set()
  for (const slice of proj6x4) {
    assert.equal(slice.cols, 6)
    assert.equal(slice.rows, 4)
    assertProjectedNoOverlaps(slice)
    for (const entry of slice.items) {
      assert.ok(entry.col + entry.colSpan <= 6)
      assert.ok(entry.row + entry.rowSpan <= 4)
      projectedIds.add(entry.item.itemId)
    }
  }
  assert.equal(projectedIds.size, 4)
  assert.equal(JSON.stringify(wide8x5), beforeJson)
})

test('Phase 3B: spacious 5x3 grid density projects losslessly from 6x4 without dropping any items', () => {
  assert.equal(getCanonicalGridRows(5), 3)
  assert.deepEqual(getGridDimensions(1440, 760, 5), { cols: 5, rows: 3 })
  assert.deepEqual(getGridDimensions(1280, 720, 5), { cols: 5, rows: 3 })
  assert.deepEqual(getGridDimensions(1040, 620, 5), { cols: 5, rows: 3 })
  // Very short window falls back cleanly to 2 rows without clipping
  assert.deepEqual(getGridDimensions(1280, 260, 5), { cols: 5, rows: 2 })

  // A 6x4 page with 18 apps + 2x2 widget (22 cells) projected to 5x3 (15 cells per slice)
  // splits cleanly into 2 horizontal slices with zero overlaps and zero dropped items.
  const layout6x4 = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          makeWidget('clock', '2x2', 0, 0),
          makeApp('c5r0', 5, 0),
          makeApp('c5r3', 5, 3),
          ...Array.from({ length: 16 }, (_, idx) =>
            makeApp(`app_${idx}`, (idx % 4) + 1, Math.floor(idx / 4)),
          ),
        ],
      },
    ],
  }
  const beforeJson = JSON.stringify(layout6x4)

  const proj5x3 = projectLayoutForViewport(layout6x4, 5, 3)
  assert.ok(proj5x3.length >= 2)
  const seenIds = new Set()
  for (const slice of proj5x3) {
    assert.equal(slice.cols, 5)
    assert.equal(slice.rows, 3)
    assertProjectedNoOverlaps(slice)
    for (const entry of slice.items) {
      assert.ok(entry.col + entry.colSpan <= 5)
      assert.ok(entry.row + entry.rowSpan <= 3)
      seenIds.add(entry.item.itemId)
    }
  }
  assert.equal(seenIds.size, layout6x4.pages[0].items.length)
  assert.equal(JSON.stringify(layout6x4), beforeJson)
})

