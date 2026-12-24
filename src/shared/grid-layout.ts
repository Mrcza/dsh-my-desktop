/**
 * Pure 2D grid geometry, occupancy tracking, collision-free reflow, live drag
 * preview, and lossless responsive projection for `dsh-my-desktop`.
 *
 * Canonical persistence always uses 5x4 coordinates (`CANONICAL_GRID_COLS` x
 * `CANONICAL_GRID_ROWS`). Responsive narrow viewports (4 or 3 columns) use
 * `projectPageForColumns` without mutating canonical item coordinates.
 */

import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
  GRID_BREAKPOINTS,
  MAX_GRID_ROWS,
  SPACIOUS_GRID_ROWS,
  WIDGET_SIZES,
  WIDGET_SIZE_SPANS,
} from './types.ts'
import type {
  DesktopItem,
  DesktopLayoutV1,
  DesktopPage,
  GridCell,
  GridDimensions,
  GridSpan,
  ProjectedDesktopItem,
  ProjectedLayoutPage,
  ProjectedPage,
  WidgetDesktopItem,
  WidgetSize,
} from './types.ts'

const WIDGET_SIZE_SET: ReadonlySet<string> = new Set(WIDGET_SIZES)
const DEFAULT_WIDGET_SIZE: WidgetSize = '2x2'

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  const floored = Math.floor(value)
  if (floored < min) return min
  if (floored > max) return max
  return floored
}

function sanitizeGridLimit(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.max(1, Math.floor(value))
}

function markOccupied(
  occupancy: (string | null)[][],
  itemId: string,
  col: number,
  row: number,
  span: GridSpan,
  cols: number,
  rows: number,
): void {
  const startRow = Math.max(0, row)
  const endRow = Math.min(rows, row + span.rows)
  const startCol = Math.max(0, col)
  const endCol = Math.min(cols, col + span.cols)
  for (let r = startRow; r < endRow; r += 1) {
    const gridRow = occupancy[r]
    if (!gridRow) continue
    for (let c = startCol; c < endCol; c += 1) {
      gridRow[c] = itemId
    }
  }
}

function normalizeItemForPlacement(item: DesktopItem, col: number, row: number): DesktopItem {
  if (item.kind === 'widget') {
    return {
      ...item,
      size: normalizeWidgetSize(item.size),
      col,
      row,
    }
  }
  if (item.kind === 'folder') {
    return {
      ...item,
      children: [...item.children],
      col,
      row,
    }
  }
  return {
    ...item,
    col,
    row,
  }
}

/**
 * Resolve the canonical row count for a given maximum column ceiling:
 * 5-column spacious mode uses 3 rows (`SPACIOUS_GRID_ROWS`), standard 6-column
 * mode uses 4 rows (`CANONICAL_GRID_ROWS`), and 8-column compact mode uses
 * 5 rows (`MAX_GRID_ROWS`).
 */
export function getCanonicalGridRows(maxCols: number = CANONICAL_GRID_COLS): number {
  if (maxCols <= 5) return SPACIOUS_GRID_ROWS
  return maxCols >= 8 ? MAX_GRID_ROWS : CANONICAL_GRID_ROWS
}

/**
 * Compute responsive grid dimensions for a desktop container width, optional
 * stage height, and user-selected maximum column ceiling (`5`, `6`, or `8`).
 *
 * When `height` is omitted, returns width-only dimensions (`3` rows for 5-col
 * spacious mode, `5` rows for 7/8-col compact mode, `4` rows otherwise).
 * When `height` is provided, computes the maximum number of rows that fit
 * cleanly without vertical scrolling or bottom-row clipping.
 *
 * @param width - Desktop container width in CSS pixels.
 * @param height - Optional desktop stage viewport height in CSS pixels.
 * @param maxCols - User-selected column ceiling (`5` spacious, `6` standard, or `8` compact).
 * @returns Active `(cols, rows)` dimensions.
 */
export function getGridDimensions(
  width: number,
  height?: number,
  maxCols: number = CANONICAL_GRID_COLS,
): GridDimensions {
  const ceiling = maxCols <= 5 ? 5 : maxCols >= 8 ? 8 : CANONICAL_GRID_COLS
  let cols: number
  if (!Number.isFinite(width) || width < GRID_BREAKPOINTS.mediumMinWidth) {
    cols = 3
  } else if (width < GRID_BREAKPOINTS.wideMinWidth) {
    cols = 4
  } else if (ceiling <= 5 || width < GRID_BREAKPOINTS.extraWideMinWidth) {
    cols = 5
  } else if (ceiling >= 8 && width >= GRID_BREAKPOINTS.ultraWide8MinWidth) {
    cols = 8
  } else if (ceiling >= 8 && width >= GRID_BREAKPOINTS.ultraWide7MinWidth) {
    cols = 7
  } else {
    cols = CANONICAL_GRID_COLS
  }

  const isSpaciousCeiling = ceiling <= 5
  if (height === undefined || !Number.isFinite(height) || height <= 0) {
    if (isSpaciousCeiling && cols >= 5) {
      return { cols, rows: SPACIOUS_GRID_ROWS }
    }
    return { cols, rows: cols >= 7 ? MAX_GRID_ROWS : CANONICAL_GRID_ROWS }
  }

  const isCompact = cols <= 3
  const isMedium = cols === 4
  // Match actual CSS cell height, row gap, and slide vertical padding (+ safety margin)
  // so bottom-row 2-line labels never clip behind the page dots.
  const verticalPadding = isCompact ? 22 : 24
  const rowGap = isCompact ? 16 : isMedium || cols >= 7 ? 20 : isSpaciousCeiling ? 28 : 22
  const minRowHeight = isCompact
    ? 100
    : isMedium
      ? 108
      : cols >= 8
        ? 104
        : cols === 7
          ? 106
          : isSpaciousCeiling
            ? 126
            : 112
  const maxRows = isSpaciousCeiling
    ? SPACIOUS_GRID_ROWS
    : cols >= 7
      ? MAX_GRID_ROWS
      : cols >= 5
        ? CANONICAL_GRID_ROWS
        : isCompact
          ? 6
          : 5

  const availableHeight = Math.max(0, height - verticalPadding)
  const fittedRows = Math.floor((availableHeight + rowGap) / (minRowHeight + rowGap))
  const rows = clampInt(fittedRows, 2, maxRows)
  return { cols, rows }
}

/**
 * Compute responsive column count for a desktop container width.
 *
 * @param width - Desktop container width in CSS pixels.
 * @param maxCols - Optional user-selected column ceiling (`6` or `8`).
 * @returns Active column count (`8`, `7`, `6`, `5`, `4`, or `3`).
 */
export function getGridColumns(
  width: number,
  maxCols: number = CANONICAL_GRID_COLS,
): number {
  return getGridDimensions(width, undefined, maxCols).cols
}

/**
 * Type guard verifying whether a value is one of the six valid `WidgetSize` tokens.
 *
 * @param value - Untrusted candidate size value.
 * @returns True if `value` is a supported `WidgetSize`.
 */
export function isWidgetSize(value: unknown): value is WidgetSize {
  return typeof value === 'string' && WIDGET_SIZE_SET.has(value)
}

/**
 * Normalize an untrusted widget size token, falling back to `'2x2'` on invalid input.
 *
 * @param size - Candidate size token.
 * @param fallback - Optional valid fallback token (defaults to `'2x2'`).
 * @returns Valid `WidgetSize`.
 */
export function normalizeWidgetSize(
  size: unknown,
  fallback: WidgetSize = DEFAULT_WIDGET_SIZE,
): WidgetSize {
  if (isWidgetSize(size)) return size
  return isWidgetSize(fallback) ? fallback : DEFAULT_WIDGET_SIZE
}

/**
 * Resolve the clamped `(cols, rows)` grid span of any desktop item.
 *
 * Apps and folders occupy `1x1`. Widgets parse their size (invalid sizes fall
 * back to `2x2`) and clamp width/height to `[1, cols]` and `[1, rows]`.
 *
 * @param item - Desktop item (or minimal shape with `kind` and optional `size`).
 * @param cols - Active grid column count (defaults to `5`).
 * @param rows - Active grid row count (defaults to `4`).
 * @returns Clamped `GridSpan`.
 */
export function getItemSpan(
  item: Pick<DesktopItem, 'kind'> & { readonly size?: string },
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): GridSpan {
  const maxCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const maxRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  if (item.kind !== 'widget') {
    return { cols: 1, rows: 1 }
  }
  const raw = WIDGET_SIZE_SPANS[normalizeWidgetSize(item.size)]
  return {
    cols: Math.max(1, Math.min(raw.cols, maxCols)),
    rows: Math.max(1, Math.min(raw.rows, maxRows)),
  }
}

/**
 * Generate a deterministic page ID that does not collide with existing pages.
 *
 * @param existingPages - Pages already present in the layout.
 * @returns Unique page ID such as `'page-1'`, `'page-2'`, etc.
 */
export function createPageId(existingPages: readonly DesktopPage[]): string {
  const used = new Set(existingPages.map((page) => page.id))
  let index = 1
  while (used.has(`page-${index}`)) {
    index += 1
  }
  return `page-${index}`
}

/**
 * Create an empty desktop page.
 *
 * @param pageId - Page identifier (defaults to `'page-1'`).
 * @returns Empty `DesktopPage`.
 */
export function createEmptyPage(pageId: string = 'page-1'): DesktopPage {
  return { id: pageId, items: [] }
}

/**
 * Create an empty version-1 desktop layout containing a single blank page.
 *
 * @param pageId - Initial page identifier (defaults to `'page-1'`).
 * @returns Fresh `DesktopLayoutV1`.
 */
export function createEmptyLayout(pageId: string = 'page-1'): DesktopLayoutV1 {
  return {
    version: 1,
    pages: [createEmptyPage(pageId)],
  }
}

/**
 * Sort desktop items in reading order (row ascending, then column ascending),
 * breaking ties deterministically by original array index.
 *
 * @param items - Items to sort.
 * @returns New sorted array of items.
 */
export function sortItemsReadingOrder(items: readonly DesktopItem[]): DesktopItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      if (a.item.row !== b.item.row) return a.item.row - b.item.row
      if (a.item.col !== b.item.col) return a.item.col - b.item.col
      return a.index - b.index
    })
    .map((entry) => entry.item)
}

/**
 * Build a `rows x cols` occupancy matrix where each cell holds the occupying
 * `itemId` or `null` when empty.
 *
 * @param items - Items currently on the page.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @param excludeItemId - Optional item ID excluded from occupancy.
 * @returns 2D matrix indexed as `matrix[row][col]`.
 */
export function buildOccupancyMatrix(
  items: readonly DesktopItem[],
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
  excludeItemId?: string,
): (string | null)[][] {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const matrix: (string | null)[][] = Array.from({ length: gridRows }, () =>
    Array.from({ length: gridCols }, () => null),
  )
  for (const item of items) {
    if (excludeItemId !== undefined && item.itemId === excludeItemId) continue
    const span = getItemSpan(item, gridCols, gridRows)
    markOccupied(matrix, item.itemId, Math.floor(item.col), Math.floor(item.row), span, gridCols, gridRows)
  }
  return matrix
}

/**
 * Test whether a span fits completely inside the grid at `(col, row)` without
 * colliding with any occupied cell.
 *
 * @param occupancy - Occupancy matrix produced by `buildOccupancyMatrix`.
 * @param col - Candidate 0-based column.
 * @param row - Candidate 0-based row.
 * @param span - Item span to place.
 * @param cols - Grid column count (defaults to matrix width or `5`).
 * @param rows - Grid row count (defaults to matrix height or `4`).
 * @returns True if all covered cells are in bounds and unoccupied.
 */
export function canPlaceAt(
  occupancy: readonly (readonly (string | null)[])[],
  col: number,
  row: number,
  span: GridSpan,
  cols: number = occupancy[0]?.length ?? CANONICAL_GRID_COLS,
  rows: number = occupancy.length || CANONICAL_GRID_ROWS,
): boolean {
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false
  if (col < 0 || row < 0 || col + span.cols > cols || row + span.rows > rows) {
    return false
  }
  for (let r = row; r < row + span.rows; r += 1) {
    const gridRow = occupancy[r]
    if (!gridRow) return false
    for (let c = col; c < col + span.cols; c += 1) {
      if (gridRow[c] !== null) return false
    }
  }
  return true
}

/**
 * Check whether two desktop items overlap on the same grid.
 *
 * @param a - First desktop item.
 * @param b - Second desktop item.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns True if their rectangles intersect.
 */
export function itemsOverlap(
  a: DesktopItem,
  b: DesktopItem,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): boolean {
  const spanA = getItemSpan(a, cols, rows)
  const spanB = getItemSpan(b, cols, rows)
  return (
    a.col < b.col + spanB.cols &&
    a.col + spanA.cols > b.col &&
    a.row < b.row + spanB.rows &&
    a.row + spanA.rows > b.row
  )
}

/**
 * Detect whether any item on a page is out of bounds or collides with another item.
 *
 * @param items - Page items to inspect.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns True if any out-of-bounds placement or overlap exists.
 */
export function hasPageCollisions(
  items: readonly DesktopItem[],
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): boolean {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const occupancy: (string | null)[][] = Array.from({ length: gridRows }, () =>
    Array.from({ length: gridCols }, () => null),
  )
  for (const item of items) {
    const span = getItemSpan(item, gridCols, gridRows)
    if (!canPlaceAt(occupancy, item.col, item.row, span, gridCols, gridRows)) {
      return true
    }
    markOccupied(occupancy, item.itemId, item.col, item.row, span, gridCols, gridRows)
  }
  return false
}

/**
 * Find the first unoccupied `(col, row)` slot for `span` scanning in reading
 * order starting at `startCell`.
 *
 * @param items - Existing items on the page.
 * @param span - Desired item span.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @param excludeItemId - Optional item ID excluded from occupancy.
 * @param startCell - Optional reading-order starting cell (defaults to `(0, 0)`).
 * @returns First available `GridCell`, or `null` if none fits.
 */
export function findFirstFreeSlot(
  items: readonly DesktopItem[],
  span: GridSpan,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
  excludeItemId?: string,
  startCell: GridCell = { col: 0, row: 0 },
): GridCell | null {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const occupancy = buildOccupancyMatrix(items, gridCols, gridRows, excludeItemId)
  return findFirstFreeSlotInMatrix(occupancy, span, gridCols, gridRows, startCell)
}

function findFirstFreeSlotInMatrix(
  occupancy: readonly (readonly (string | null)[])[],
  span: GridSpan,
  cols: number,
  rows: number,
  startCell: GridCell = { col: 0, row: 0 },
): GridCell | null {
  if (span.cols > cols || span.rows > rows) return null
  const startRow = clampInt(startCell.row, 0, rows - 1)
  const startCol = clampInt(startCell.col, 0, cols - 1)
  const maxRow = rows - span.rows
  const maxCol = cols - span.cols
  for (let r = startRow; r <= maxRow; r += 1) {
    const firstCol = r === startRow ? startCol : 0
    for (let c = firstCol; c <= maxCol; c += 1) {
      if (canPlaceAt(occupancy, c, r, span, cols, rows)) {
        return { col: c, row: r }
      }
    }
  }
  return null
}

/**
 * Locate a top-level item by `itemId` across all pages.
 *
 * @param layout - Desktop layout to search.
 * @param itemId - Target item ID.
 * @returns Page index, item index, and item reference, or `null` if absent.
 */
export function findItemLocation(
  layout: DesktopLayoutV1,
  itemId: string,
): { readonly pageIndex: number; readonly itemIndex: number; readonly item: DesktopItem } | null {
  for (let pageIndex = 0; pageIndex < layout.pages.length; pageIndex += 1) {
    const page = layout.pages[pageIndex]
    if (!page) continue
    for (let itemIndex = 0; itemIndex < page.items.length; itemIndex += 1) {
      const item = page.items[itemIndex]
      if (item && item.itemId === itemId) {
        return { pageIndex, itemIndex, item }
      }
    }
  }
  return null
}

/**
 * Remove trailing empty pages from a layout while always preserving at least
 * one page.
 *
 * @param layout - Desktop layout to trim.
 * @returns New `DesktopLayoutV1` with trailing empty pages removed.
 */
export function pruneEmptyTrailingPages(layout: DesktopLayoutV1): DesktopLayoutV1 {
  if (layout.pages.length === 0) {
    return createEmptyLayout('page-1')
  }
  let end = layout.pages.length
  while (end > 1 && (layout.pages[end - 1]?.items.length ?? 0) === 0) {
    end -= 1
  }
  if (end === layout.pages.length) {
    return {
      version: 1,
      pages: layout.pages.map((page) => ({ id: page.id, items: [...page.items] })),
    }
  }
  return {
    version: 1,
    pages: layout.pages.slice(0, end).map((page) => ({ id: page.id, items: [...page.items] })),
  }
}

/**
 * Place an item at `(targetCol, targetRow)` on `pageIndex`, shifting any
 * colliding items forward in reading order and cascading displaced overflow
 * items onto subsequent pages (creating new pages if required).
 *
 * Never mutates the input layout, never creates overlapping cells on any page,
 * and never silently drops pages (call `pruneEmptyTrailingPages` on commit).
 *
 * @param layout - Current desktop layout.
 * @param pageIndex - Target 0-based page index (creates blank pages if beyond current length).
 * @param item - Item to place (any existing top-level copy of `item.itemId` is vacated first).
 * @param targetCol - Desired 0-based column (clamped to fit item span).
 * @param targetRow - Desired 0-based row (clamped to fit item span).
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Updated `DesktopLayoutV1` guaranteed overlap-free on affected pages.
 */
export function placeItemWithReflow(
  layout: DesktopLayoutV1,
  pageIndex: number,
  item: DesktopItem,
  targetCol: number,
  targetRow: number,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const safePageIndex = Math.max(0, Number.isFinite(pageIndex) ? Math.floor(pageIndex) : 0)

  const pages: DesktopPage[] =
    layout.pages.length > 0
      ? layout.pages.map((page) => ({
          id: page.id,
          items: page.items.filter((existing) => existing.itemId !== item.itemId),
        }))
      : [createEmptyPage('page-1')]

  while (pages.length <= safePageIndex) {
    pages.push(createEmptyPage(createPageId(pages)))
  }

  const targetSpan = getItemSpan(item, gridCols, gridRows)
  const clampedCol = clampInt(targetCol, 0, gridCols - targetSpan.cols)
  const clampedRow = clampInt(targetRow, 0, gridRows - targetSpan.rows)
  const pinnedItem = normalizeItemForPlacement(item, clampedCol, clampedRow)

  const targetPage = pages[safePageIndex]
  const existingSorted = sortItemsReadingOrder(targetPage ? targetPage.items : [])

  const occupancy: (string | null)[][] = Array.from({ length: gridRows }, () =>
    Array.from({ length: gridCols }, () => null),
  )
  markOccupied(occupancy, pinnedItem.itemId, clampedCol, clampedRow, targetSpan, gridCols, gridRows)

  const placedOnTarget: DesktopItem[] = [pinnedItem]
  const overflow: DesktopItem[] = []

  for (const existing of existingSorted) {
    const existingSpan = getItemSpan(existing, gridCols, gridRows)
    const origCol = Math.floor(existing.col)
    const origRow = Math.floor(existing.row)

    let chosenSlot: GridCell | null = null
    if (canPlaceAt(occupancy, origCol, origRow, existingSpan, gridCols, gridRows)) {
      chosenSlot = { col: origCol, row: origRow }
    } else {
      const forwardStart: GridCell = {
        col: clampInt(origCol, 0, gridCols - 1),
        row: clampInt(origRow, 0, gridRows - 1),
      }
      chosenSlot =
        findFirstFreeSlotInMatrix(occupancy, existingSpan, gridCols, gridRows, forwardStart) ??
        findFirstFreeSlotInMatrix(occupancy, existingSpan, gridCols, gridRows, { col: 0, row: 0 })
    }

    if (chosenSlot !== null) {
      markOccupied(
        occupancy,
        existing.itemId,
        chosenSlot.col,
        chosenSlot.row,
        existingSpan,
        gridCols,
        gridRows,
      )
      placedOnTarget.push(normalizeItemForPlacement(existing, chosenSlot.col, chosenSlot.row))
    } else {
      overflow.push(existing)
    }
  }

  pages[safePageIndex] = {
    id: targetPage ? targetPage.id : createPageId(pages),
    items: sortItemsReadingOrder(placedOnTarget),
  }

  for (const displaced of overflow) {
    const displacedSpan = getItemSpan(displaced, gridCols, gridRows)
    let placed = false
    for (let nextIdx = safePageIndex + 1; nextIdx < pages.length; nextIdx += 1) {
      const candidatePage = pages[nextIdx]
      if (!candidatePage) continue
      const slot = findFirstFreeSlot(candidatePage.items, displacedSpan, gridCols, gridRows)
      if (slot !== null) {
        const updatedItems = sortItemsReadingOrder([
          ...candidatePage.items,
          normalizeItemForPlacement(displaced, slot.col, slot.row),
        ])
        pages[nextIdx] = { id: candidatePage.id, items: updatedItems }
        placed = true
        break
      }
    }
    if (!placed) {
      const newPageId = createPageId(pages)
      pages.push({
        id: newPageId,
        items: [normalizeItemForPlacement(displaced, 0, 0)],
      })
    }
  }

  return { version: 1, pages }
}

/**
 * Pure live drag preview computation for iPadOS-style real-time reflow during
 * pointer dragging, without mutating persisted state or collapsing pages mid-drag.
 *
 * @param layout - Persisted canonical layout.
 * @param dragItem - Item currently being dragged.
 * @param targetPageIndex - Hovered 0-based page index.
 * @param targetCol - Hovered 0-based column.
 * @param targetRow - Hovered 0-based row.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Preview `DesktopLayoutV1` with live reflow applied.
 */
export function computeDragPreview(
  layout: DesktopLayoutV1,
  dragItem: DesktopItem,
  targetPageIndex: number,
  targetCol: number,
  targetRow: number,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  return placeItemWithReflow(layout, targetPageIndex, dragItem, targetCol, targetRow, cols, rows)
}

/**
 * Losslessly project a canonical 5-column page onto `cols` viewport columns
 * (5, 4, or 3) without mutating the canonical item coordinates.
 *
 * On 5-column wide screens, valid non-overlapping canonical coordinates are
 * preserved verbatim. On narrower 4- or 3-column screens, widget widths are
 * clamped to `Math.min(w, cols)` and all items flow compactly in reading order
 * (expanding projected rows dynamically if needed so zero items are ever dropped).
 *
 * @param page - Canonical desktop page.
 * @param cols - Active viewport column count (`5`, `4`, or `3`).
 * @param rows - Minimum viewport row count (defaults to `4`).
 * @returns Lossless `ProjectedPage` with non-overlapping visual placement.
 */
export function projectPageForColumns(
  page: DesktopPage,
  cols: number,
  rows: number = CANONICAL_GRID_ROWS,
): ProjectedPage {
  const targetCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const baseRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)

  if (targetCols >= CANONICAL_GRID_COLS && !hasPageCollisions(page.items, targetCols, baseRows)) {
    const projected: ProjectedDesktopItem[] = page.items.map((item) => {
      const span = getItemSpan(item, targetCols, baseRows)
      return {
        item,
        col: item.col,
        row: item.row,
        colSpan: span.cols,
        rowSpan: span.rows,
      }
    })
    return {
      pageId: page.id,
      cols: targetCols,
      rows: baseRows,
      items: projected,
    }
  }

  const sorted = sortItemsReadingOrder(page.items)
  const occupancy: (string | null)[][] = Array.from({ length: baseRows }, () =>
    Array.from({ length: targetCols }, () => null),
  )

  const ensureRows = (neededRows: number): void => {
    while (occupancy.length < neededRows) {
      occupancy.push(Array.from({ length: targetCols }, () => null))
    }
  }

  const projected: ProjectedDesktopItem[] = []
  let maxRowExtent = baseRows

  for (const item of sorted) {
    const span = getItemSpan(item, targetCols, baseRows)
    let placedCell: GridCell | null = null
    let r = 0
    while (placedCell === null) {
      ensureRows(r + span.rows)
      for (let c = 0; c <= targetCols - span.cols; c += 1) {
        if (canPlaceAt(occupancy, c, r, span, targetCols, occupancy.length)) {
          placedCell = { col: c, row: r }
          break
        }
      }
      if (placedCell === null) {
        r += 1
      }
    }
    markOccupied(occupancy, item.itemId, placedCell.col, placedCell.row, span, targetCols, occupancy.length)
    maxRowExtent = Math.max(maxRowExtent, placedCell.row + span.rows)
    projected.push({
      item,
      col: placedCell.col,
      row: placedCell.row,
      colSpan: span.cols,
      rowSpan: span.rows,
    })
  }

  return {
    pageId: page.id,
    cols: targetCols,
    rows: maxRowExtent,
    items: projected,
  }
}

/**
 * Losslessly project a canonical 5×4 `DesktopLayoutV1` into viewport-bounded
 * `cols × rows` horizontal pages without mutating canonical coordinates.
 *
 * Unlike `projectPageForColumns` (which grows rows vertically on a single page),
 * `projectLayoutForViewport` strictly caps every emitted page to `rows` and
 * overflows excess items horizontally into additional virtual slices of the
 * same canonical page (iPadOS-style horizontal pagination with zero vertical
 * scrolling). Canonical page boundaries are preserved.
 *
 * @param layout - Canonical desktop layout.
 * @param cols - Active viewport column count.
 * @param rows - Active viewport row count.
 * @returns Non-empty array of viewport-bounded `ProjectedLayoutPage`s.
 */
export function projectLayoutForViewport(
  layout: DesktopLayoutV1,
  cols: number,
  rows: number = CANONICAL_GRID_ROWS,
): ProjectedLayoutPage[] {
  const targetCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const targetRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)

  if (layout.pages.length === 0) {
    return [
      {
        key: 'page-1',
        pageId: 'page-1',
        sourcePageIndex: 0,
        subPageIndex: 0,
        cols: targetCols,
        rows: targetRows,
        items: [],
      },
    ]
  }

  const result: ProjectedLayoutPage[] = []

  for (let sourcePageIndex = 0; sourcePageIndex < layout.pages.length; sourcePageIndex += 1) {
    const page = layout.pages[sourcePageIndex]
    if (!page) continue

    if (page.items.length === 0) {
      result.push({
        key: page.id,
        pageId: page.id,
        sourcePageIndex,
        subPageIndex: 0,
        cols: targetCols,
        rows: targetRows,
        items: [],
      })
      continue
    }

    if (!hasPageCollisions(page.items, targetCols, targetRows)) {
      const projectedItems: ProjectedDesktopItem[] = page.items.map((item) => {
        const span = getItemSpan(item, targetCols, targetRows)
        return {
          item,
          col: item.col,
          row: item.row,
          colSpan: span.cols,
          rowSpan: span.rows,
        }
      })
      result.push({
        key: page.id,
        pageId: page.id,
        sourcePageIndex,
        subPageIndex: 0,
        cols: targetCols,
        rows: targetRows,
        items: projectedItems,
      })
      continue
    }

    const sorted = sortItemsReadingOrder(page.items)
    interface WorkingSlice {
      readonly occupancy: (string | null)[][]
      readonly items: ProjectedDesktopItem[]
    }
    const createSlice = (): WorkingSlice => ({
      occupancy: Array.from({ length: targetRows }, () =>
        Array.from({ length: targetCols }, () => null),
      ),
      items: [],
    })
    const slices: WorkingSlice[] = [createSlice()]

    for (const item of sorted) {
      const span = getItemSpan(item, targetCols, targetRows)
      let placed = false
      for (const slice of slices) {
        const slot = findFirstFreeSlotInMatrix(slice.occupancy, span, targetCols, targetRows, {
          col: 0,
          row: 0,
        })
        if (slot !== null) {
          markOccupied(
            slice.occupancy,
            item.itemId,
            slot.col,
            slot.row,
            span,
            targetCols,
            targetRows,
          )
          slice.items.push({
            item,
            col: slot.col,
            row: slot.row,
            colSpan: span.cols,
            rowSpan: span.rows,
          })
          placed = true
          break
        }
      }
      if (!placed) {
        const fresh = createSlice()
        markOccupied(fresh.occupancy, item.itemId, 0, 0, span, targetCols, targetRows)
        fresh.items.push({
          item,
          col: 0,
          row: 0,
          colSpan: span.cols,
          rowSpan: span.rows,
        })
        slices.push(fresh)
      }
    }

    for (let subPageIndex = 0; subPageIndex < slices.length; subPageIndex += 1) {
      const slice = slices[subPageIndex]!
      result.push({
        key: subPageIndex === 0 ? page.id : `${page.id}#${subPageIndex}`,
        pageId: page.id,
        sourcePageIndex,
        subPageIndex,
        cols: targetCols,
        rows: targetRows,
        items: slice.items,
      })
    }
  }

  return result
}

/**
 * Place an item into the first free slot starting at `preferredPageIndex` (or
 * the last page when omitted), creating a new page if no existing candidate
 * page has space.
 *
 * @param layout - Current desktop layout.
 * @param item - Item to append/insert (any duplicate top-level `itemId` is removed first).
 * @param preferredPageIndex - Optional page index to try first (defaults to last page).
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Updated `DesktopLayoutV1`.
 */
export function placeItemInFirstFreeSlot(
  layout: DesktopLayoutV1,
  item: DesktopItem,
  preferredPageIndex?: number,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const pages: DesktopPage[] =
    layout.pages.length > 0
      ? layout.pages.map((page) => ({
          id: page.id,
          items: page.items.filter((existing) => existing.itemId !== item.itemId),
        }))
      : [createEmptyPage('page-1')]

  const startIdx =
    preferredPageIndex !== undefined && Number.isFinite(preferredPageIndex)
      ? clampInt(preferredPageIndex, 0, pages.length - 1)
      : pages.length - 1
  const span = getItemSpan(item, gridCols, gridRows)

  for (let idx = startIdx; idx < pages.length; idx += 1) {
    const page = pages[idx]
    if (!page) continue
    const slot = findFirstFreeSlot(page.items, span, gridCols, gridRows)
    if (slot !== null) {
      pages[idx] = {
        id: page.id,
        items: sortItemsReadingOrder([
          ...page.items,
          normalizeItemForPlacement(item, slot.col, slot.row),
        ]),
      }
      return { version: 1, pages }
    }
  }

  pages.push({
    id: createPageId(pages),
    items: [normalizeItemForPlacement(item, 0, 0)],
  })
  return { version: 1, pages }
}

/**
 * Remove a top-level desktop item by `itemId`.
 *
 * @param layout - Current desktop layout.
 * @param itemId - Item ID to remove.
 * @param prune - Whether to prune empty trailing pages after removal (defaults to `true`).
 * @returns Updated `DesktopLayoutV1`.
 */
export function removeItemFromLayout(
  layout: DesktopLayoutV1,
  itemId: string,
  prune: boolean = true,
): DesktopLayoutV1 {
  const next: DesktopLayoutV1 = {
    version: 1,
    pages:
      layout.pages.length > 0
        ? layout.pages.map((page) => ({
            id: page.id,
            items: page.items.filter((item) => item.itemId !== itemId),
          }))
        : [createEmptyPage('page-1')],
  }
  return prune ? pruneEmptyTrailingPages(next) : next
}

/**
 * Move an existing top-level item to another page (or position on the same
 * page) with reflow and trailing empty page cleanup.
 *
 * @param layout - Current desktop layout.
 * @param itemId - ID of the item to move.
 * @param targetPageIndex - Destination 0-based page index.
 * @param targetCell - Optional target `(col, row)`; omits to take first free slot on destination page.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Updated `DesktopLayoutV1`, or unchanged layout if `itemId` is not found.
 */
export function moveItemAcrossPages(
  layout: DesktopLayoutV1,
  itemId: string,
  targetPageIndex: number,
  targetCell?: GridCell,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  const located = findItemLocation(layout, itemId)
  if (located === null) return layout

  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const safeTargetPage = Math.max(0, Number.isFinite(targetPageIndex) ? Math.floor(targetPageIndex) : 0)

  if (targetCell !== undefined) {
    const moved = placeItemWithReflow(
      layout,
      safeTargetPage,
      located.item,
      targetCell.col,
      targetCell.row,
      gridCols,
      gridRows,
    )
    return pruneEmptyTrailingPages(moved)
  }

  const withoutItem = removeItemFromLayout(layout, itemId, false)
  const pages: DesktopPage[] = [...withoutItem.pages]
  while (pages.length <= safeTargetPage) {
    pages.push(createEmptyPage(createPageId(pages)))
  }

  const destPage = pages[safeTargetPage]
  const span = getItemSpan(located.item, gridCols, gridRows)
  const freeSlot = destPage ? findFirstFreeSlot(destPage.items, span, gridCols, gridRows) : null

  if (freeSlot !== null && destPage) {
    pages[safeTargetPage] = {
      id: destPage.id,
      items: sortItemsReadingOrder([
        ...destPage.items,
        normalizeItemForPlacement(located.item, freeSlot.col, freeSlot.row),
      ]),
    }
    return pruneEmptyTrailingPages({ version: 1, pages })
  }

  const reflowed = placeItemWithReflow(
    { version: 1, pages },
    safeTargetPage,
    located.item,
    0,
    0,
    gridCols,
    gridRows,
  )
  return pruneEmptyTrailingPages(reflowed)
}

/**
 * Resize an existing widget item and cleanly reflow colliding neighbors (clamping
 * coordinates if expansion would cross the right or bottom edge of the grid).
 *
 * @param layout - Current desktop layout.
 * @param itemId - Widget item ID.
 * @param newSize - Target `WidgetSize`.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Updated `DesktopLayoutV1`, or unchanged layout if item is missing, not a widget, or size is invalid/unchanged.
 */
export function resizeWidget(
  layout: DesktopLayoutV1,
  itemId: string,
  newSize: WidgetSize,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  if (!isWidgetSize(newSize)) return layout
  const located = findItemLocation(layout, itemId)
  if (located === null || located.item.kind !== 'widget') return layout
  if (located.item.size === newSize) return layout

  const resized: WidgetDesktopItem = {
    ...located.item,
    size: newSize,
  }
  return placeItemWithReflow(
    layout,
    located.pageIndex,
    resized,
    located.item.col,
    located.item.row,
    cols,
    rows,
  )
}

/**
 * Compact all desktop items forward in current page order and reading order
 * (row ascending, then column ascending), filling holes left by hiding,
 * uninstalling, or dragging items and pruning trailing empty pages.
 *
 * Existing folders (with their children intact) and widgets (with their sizes
 * preserved) are kept unchanged in kind and content; only page and `(col, row)`
 * placement is compacted. Always returns a new layout satisfying
 * `validateLayoutInvariants`.
 *
 * @param layout - Current desktop layout.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Compacted `DesktopLayoutV1`.
 */
export function compactLayout(
  layout: DesktopLayoutV1,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)

  const orderedItems: DesktopItem[] = []
  const seenItemIds = new Set<string>()
  for (const page of layout.pages) {
    if (!page) continue
    for (const item of sortItemsReadingOrder(page.items)) {
      if (seenItemIds.has(item.itemId)) continue
      seenItemIds.add(item.itemId)
      if (item.kind === 'folder') {
        const uniqueChildren: string[] = []
        for (const childId of item.children) {
          if (seenItemIds.has(childId)) continue
          seenItemIds.add(childId)
          uniqueChildren.push(childId)
        }
        orderedItems.push({ ...item, children: uniqueChildren })
      } else {
        orderedItems.push(item)
      }
    }
  }

  const preferredPageIds: string[] = []
  const seenPreferredPageIds = new Set<string>()
  for (const page of layout.pages) {
    if (!page || !page.id || seenPreferredPageIds.has(page.id)) continue
    seenPreferredPageIds.add(page.id)
    preferredPageIds.push(page.id)
  }

  if (orderedItems.length === 0) {
    return createEmptyLayout(preferredPageIds[0] ?? 'page-1')
  }

  const createEmptyOccupancy = (): (string | null)[][] =>
    Array.from({ length: gridRows }, () => Array.from({ length: gridCols }, () => null))

  interface WorkingPage {
    readonly id: string
    readonly items: DesktopItem[]
    readonly occupancy: (string | null)[][]
  }

  const workingPages: WorkingPage[] = []
  const usedPageIds = new Set<string>()

  const allocatePage = (): WorkingPage => {
    const preferred = preferredPageIds[workingPages.length]
    const id =
      preferred !== undefined && !usedPageIds.has(preferred)
        ? preferred
        : createPageId(workingPages)
    usedPageIds.add(id)
    const page: WorkingPage = {
      id,
      items: [],
      occupancy: createEmptyOccupancy(),
    }
    workingPages.push(page)
    return page
  }

  for (const item of orderedItems) {
    const span = getItemSpan(item, gridCols, gridRows)
    let placed = false
    for (const page of workingPages) {
      const slot = findFirstFreeSlotInMatrix(page.occupancy, span, gridCols, gridRows, {
        col: 0,
        row: 0,
      })
      if (slot !== null) {
        markOccupied(page.occupancy, item.itemId, slot.col, slot.row, span, gridCols, gridRows)
        page.items.push(normalizeItemForPlacement(item, slot.col, slot.row))
        placed = true
        break
      }
    }
    if (!placed) {
      const newPage = allocatePage()
      markOccupied(newPage.occupancy, item.itemId, 0, 0, span, gridCols, gridRows)
      newPage.items.push(normalizeItemForPlacement(item, 0, 0))
    }
  }

  const compactedPages: DesktopPage[] = workingPages.map((page) => ({
    id: page.id,
    items: sortItemsReadingOrder(page.items),
  }))

  return pruneEmptyTrailingPages({
    version: 1,
    pages: compactedPages,
  })
}

/**
 * Derive the renderable visual layout from the persisted canonical layout so
 * unresolved/ghost `app` items (and folders with zero renderable children) never
 * occupy invisible grid cells or leave blank holes when `autoAlign` is enabled.
 *
 * Folders that still contain at least one renderable child keep their full
 * `children` array intact so `FolderModal` / `FolderTile` stay consistent with
 * the persisted store layout.
 */
export function buildVisualLayout(
  layout: DesktopLayoutV1,
  renderableAppIds: ReadonlySet<string>,
  options?: {
    readonly autoAlign?: boolean
    readonly cols?: number
    readonly rows?: number
  },
): DesktopLayoutV1 {
  const filteredPages: DesktopPage[] =
    layout.pages.length > 0
      ? layout.pages.map((page) => ({
          id: page.id,
          items: page.items.filter((item) => {
            if (item.kind === 'widget') return true
            if (item.kind === 'app') return renderableAppIds.has(item.itemId)
            return item.children.some((childId) => renderableAppIds.has(childId))
          }),
        }))
      : [createEmptyPage('page-1')]

  const pruned = pruneEmptyTrailingPages({
    version: 1,
    pages: filteredPages,
  })

  if (options?.autoAlign === true) {
    return compactLayout(pruned, options.cols, options.rows)
  }
  return pruned
}

/**
 * Merge unresolved `app` items (top-level or inside folders) from the persisted
 * layout back into a committed visual layout so drag-and-drop commits never
 * silently drop still-loading items that were filtered out of the visual grid.
 */
export function mergePreservedUnresolvedItems(
  committedVisualLayout: DesktopLayoutV1,
  persistedLayout: DesktopLayoutV1,
  renderableAppIds: ReadonlySet<string>,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  const presentIds = new Set<string>()
  const committedFolderIds = new Set<string>()

  for (const page of committedVisualLayout.pages) {
    for (const item of page.items) {
      presentIds.add(item.itemId)
      if (item.kind === 'folder') {
        committedFolderIds.add(item.itemId)
        for (const childId of item.children) {
          presentIds.add(childId)
        }
      }
    }
  }

  const folderAdditions = new Map<string, string[]>()
  const trailingUnresolved: DesktopItem[] = []

  for (const page of persistedLayout.pages) {
    for (const item of page.items) {
      if (item.kind === 'app') {
        if (!renderableAppIds.has(item.itemId) && !presentIds.has(item.itemId)) {
          presentIds.add(item.itemId)
          trailingUnresolved.push({
            kind: 'app',
            itemId: item.itemId,
            col: 0,
            row: 0,
          })
        }
        continue
      }

      if (item.kind === 'folder') {
        for (const childId of item.children) {
          if (renderableAppIds.has(childId) || presentIds.has(childId)) continue
          presentIds.add(childId)
          if (committedFolderIds.has(item.itemId)) {
            const existing = folderAdditions.get(item.itemId)
            if (existing) existing.push(childId)
            else folderAdditions.set(item.itemId, [childId])
          } else {
            trailingUnresolved.push({
              kind: 'app',
              itemId: childId,
              col: 0,
              row: 0,
            })
          }
        }
      }
    }
  }

  if (folderAdditions.size === 0 && trailingUnresolved.length === 0) {
    return committedVisualLayout
  }

  let merged: DesktopLayoutV1 =
    folderAdditions.size === 0
      ? committedVisualLayout
      : {
          version: 1,
          pages: committedVisualLayout.pages.map((page) => ({
            id: page.id,
            items: page.items.map((item) => {
              if (item.kind !== 'folder') return item
              const extras = folderAdditions.get(item.itemId)
              if (!extras || extras.length === 0) return item
              return {
                ...item,
                children: [...item.children, ...extras],
              }
            }),
          })),
        }

  for (const unresolvedItem of trailingUnresolved) {
    merged = placeItemInFirstFreeSlot(merged, unresolvedItem, undefined, cols, rows)
  }

  return merged
}

/**
 * Verify structural and geometric invariants of a desktop layout (at least one
 * page, unique page IDs, unique top-level and folder-child item IDs, in-bounds
 * coordinates, and zero overlapping cells on every page).
 *
 * @param layout - Layout to audit.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Validation result with detailed error list when invalid.
 */
export function validateLayoutInvariants(
  layout: DesktopLayoutV1,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): { readonly valid: boolean; readonly errors: readonly string[] } {
  const gridCols = sanitizeGridLimit(cols, CANONICAL_GRID_COLS)
  const gridRows = sanitizeGridLimit(rows, CANONICAL_GRID_ROWS)
  const errors: string[] = []

  if (layout.pages.length === 0) {
    errors.push('Layout must contain at least one page')
  }

  const seenPageIds = new Set<string>()
  const seenItemIds = new Set<string>()

  for (let p = 0; p < layout.pages.length; p += 1) {
    const page = layout.pages[p]
    if (!page) continue
    if (seenPageIds.has(page.id)) {
      errors.push(`Duplicate page id "${page.id}" at index ${p}`)
    }
    seenPageIds.add(page.id)

    const occupancy: (string | null)[][] = Array.from({ length: gridRows }, () =>
      Array.from({ length: gridCols }, () => null),
    )

    for (const item of page.items) {
      if (seenItemIds.has(item.itemId)) {
        errors.push(`Duplicate itemId "${item.itemId}" on page "${page.id}"`)
      }
      seenItemIds.add(item.itemId)

      const span = getItemSpan(item, gridCols, gridRows)
      if (
        !Number.isInteger(item.col) ||
        !Number.isInteger(item.row) ||
        item.col < 0 ||
        item.row < 0 ||
        item.col + span.cols > gridCols ||
        item.row + span.rows > gridRows
      ) {
        errors.push(
          `Item "${item.itemId}" at (${item.col},${item.row}) with span ${span.cols}x${span.rows} is out of bounds (${gridCols}x${gridRows})`,
        )
        continue
      }

      for (let r = item.row; r < item.row + span.rows; r += 1) {
        const gridRow = occupancy[r]
        if (!gridRow) continue
        for (let c = item.col; c < item.col + span.cols; c += 1) {
          const occupant = gridRow[c]
          if (occupant !== null) {
            errors.push(
              `Cell (${c},${r}) on page "${page.id}" overlapped by "${occupant}" and "${item.itemId}"`,
            )
          } else {
            gridRow[c] = item.itemId
          }
        }
      }

      if (item.kind === 'folder') {
        for (const childId of item.children) {
          if (seenItemIds.has(childId)) {
            errors.push(`Duplicate child app "${childId}" inside folder "${item.itemId}"`)
          }
          seenItemIds.add(childId)
        }
      }
    }
  }

  return { valid: errors.length === 0, errors }
}
