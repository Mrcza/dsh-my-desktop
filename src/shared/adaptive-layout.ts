/**
 * Pure Big Screen proportional sizing engine and lossless adaptive spatial
 * overlay helpers for `dsh-my-desktop`.
 *
 * Zero DOM or Node built-in dependencies so every client view, store, and
 * Node 26 unit test can import directly under strict TypeScript.
 */

import {
  ADAPTIVE_CANVAS_KEYS,
  MAX_ADAPTIVE_GRID_COLS,
  MAX_ADAPTIVE_GRID_ROWS,
} from './types.ts'
import type {
  AdaptiveCanvasKey,
  AppDesktopItem,
  BigScreenArrangement,
  DesktopAdaptiveLayouts,
  DesktopItem,
  DesktopLayoutV1,
  DesktopPage,
  FolderDesktopItem,
  IconSizePreset,
  ProjectedLayoutPage,
  SpatialCanvasLayout,
  SpatialItemPlacement,
  SpatialPage,
  WidgetDesktopItem,
} from './types.ts'
import {
  compactLayout,
  createEmptyPage,
  createPageId,
  findItemLocation,
  getItemSpan,
  hasPageCollisions,
  placeItemInFirstFreeSlot,
  placeItemWithReflow,
  pruneEmptyTrailingPages,
  sortItemsReadingOrder,
} from './grid-layout.ts'
import {
  addAppToFolder,
  extractAppFromFolder,
  mergeAppsIntoFolder,
  renameFolder,
  reorderFolderChildren,
} from './folder-ops.ts'

// ---------------------------------------------------------------------------
// Big Screen proportional metrics
// ---------------------------------------------------------------------------

export interface BigScreenMetricsInput {
  readonly viewportWidth: number
  readonly viewportHeight: number
  readonly stageHeight: number
  readonly iconSize: IconSizePreset
  readonly arrangement: BigScreenArrangement
  readonly showZonePageDots?: boolean
}

export interface BigScreenMetrics {
  readonly scale: number
  readonly t: number
  readonly iconSize: number
  readonly cellWidth: number
  readonly cellHeight: number
  readonly colGap: number
  readonly rowGap: number
  readonly widgetPadTop: number
  readonly widgetPadBottom: number
  readonly widgetRadius: number
  readonly widgetRadiusSquircle: number
  readonly widgetPadding: number
  readonly splitDividerGap: number
  readonly stagePadX: number
  readonly stagePadY: number
  readonly availableWidth: number
  readonly rows: number
  readonly freeCols: number
  readonly splitWidgetCols: number
  readonly splitAppCols: number
  readonly isSplitNarrow: boolean
  readonly freeStageWidth: number
  readonly splitWidgetsWidth: number
  readonly splitAppsWidth: number
  readonly stageWidth: number
  readonly stageHeight: number
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  if (value < min) return min
  if (value > max) return max
  return value
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  const floored = Math.floor(value)
  if (floored < min) return min
  if (floored > max) return max
  return floored
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function gridWidthPx(cols: number, cellWidth: number, colGap: number): number {
  if (cols <= 0) return 0
  return cols * cellWidth + Math.max(0, cols - 1) * colGap
}

function fitCols(availableWidth: number, cellWidth: number, colGap: number): number {
  return Math.floor((Math.max(0, availableWidth) + colGap) / (cellWidth + colGap))
}

function fitRows(availableHeight: number, cellHeight: number, rowGap: number): number {
  return Math.floor((Math.max(0, availableHeight) + rowGap) / (cellHeight + rowGap))
}

/**
 * Compute deterministic proportional Big Screen geometry locked 1:1 with the
 * boutique iOS/iPadOS/visionOS optical scale spec across 900x700..5120x1440.
 */
export function computeBigScreenMetrics(input: BigScreenMetricsInput): BigScreenMetrics {
  const vw = Number.isFinite(input.viewportWidth) && input.viewportWidth > 0 ? input.viewportWidth : 1440
  const vh = Number.isFinite(input.viewportHeight) && input.viewportHeight > 0 ? input.viewportHeight : 900
  const sh = Number.isFinite(input.stageHeight) && input.stageHeight > 0 ? input.stageHeight : Math.max(360, vh - 140)
  const isLarge = input.iconSize === 'large'
  const showZonePageDots = input.showZonePageDots ?? true

  const scale = clamp(Math.min(vw / 1920, vh / 1080), 0.75, 1.35)
  const t = (scale - 0.75) / 0.6

  const iconSize = isLarge ? Math.round(lerp(78, 90, t)) : Math.round(lerp(66, 76, t))
  const cellWidth = isLarge ? Math.round(lerp(102, 118, t)) : Math.round(lerp(98, 114, t))
  const cellHeight = isLarge ? Math.round(lerp(102, 114, t)) : Math.round(lerp(110, 126, t))
  const colGap = Math.round(lerp(40, 48, t))
  const rowGap = isLarge ? Math.round(lerp(22, 30, t)) : Math.round(lerp(18, 26, t))
  const widgetPadTop = 6
  const widgetPadBottom = isLarge ? 10 : Math.round(lerp(20, 24, t))
  const widgetRadius = t >= 0.6 ? 26 : 24
  const widgetRadiusSquircle = t >= 0.6 ? 48 : 44
  const widgetPadding = t >= 0.6 ? 18 : 16
  const splitDividerGap = Math.round(lerp(44, 68, t))

  const stagePadX = clamp(Math.round(vw * 0.058), 24, 160)
  const stagePadY = clamp(Math.round(sh * 0.025), 12, 28)

  const availableWidth = Math.max(
    0,
    Math.min(vw - 2 * stagePadX, Math.round(vh * 2.05), 2680),
  )

  const maxRows = sh >= 1500 ? 8 : 6
  const maxFreeCols = vw >= 2200 ? 14 : 12
  const freeCols = clampInt(fitCols(availableWidth, cellWidth, colGap), 3, maxFreeCols)

  const splitAvailableWidth = Math.max(0, availableWidth - 16)
  const minSideBySideWidth =
    gridWidthPx(4, cellWidth, colGap) + splitDividerGap + gridWidthPx(3, cellWidth, colGap)
  const isSplitNarrow = splitAvailableWidth < minSideBySideWidth

  let splitWidgetCols: number
  let splitAppCols: number
  if (isSplitNarrow) {
    splitWidgetCols = clampInt(fitCols(splitAvailableWidth, cellWidth, colGap), 3, 4)
    splitAppCols = clampInt(fitCols(splitAvailableWidth, cellWidth, colGap), 3, 6)
  } else {
    const canUseSixWidgetCols =
      vw >= 2200 &&
      gridWidthPx(6, cellWidth, colGap) + splitDividerGap + gridWidthPx(6, cellWidth, colGap) <=
        splitAvailableWidth
    splitWidgetCols = canUseSixWidgetCols ? 6 : 4
    const remainingForApps =
      splitAvailableWidth - gridWidthPx(splitWidgetCols, cellWidth, colGap) - splitDividerGap
    splitAppCols = clampInt(fitCols(remainingForApps, cellWidth, colGap), 3, 8)
  }

  const zoneDotsClearance = input.arrangement === 'split' && showZonePageDots ? 44 : 0
  const narrowTabsClearance = input.arrangement === 'split' && isSplitNarrow ? 48 : 0
  const availableHeight = Math.max(0, sh - 2 * stagePadY - zoneDotsClearance - narrowTabsClearance)
  const rows = clampInt(fitRows(availableHeight, cellHeight, rowGap), 2, maxRows)

  const freeStageWidth = gridWidthPx(freeCols, cellWidth, colGap)
  const splitWidgetsWidth = gridWidthPx(splitWidgetCols, cellWidth, colGap)
  const splitAppsWidth = gridWidthPx(splitAppCols, cellWidth, colGap)
  const stageWidth =
    input.arrangement === 'split'
      ? isSplitNarrow
        ? Math.max(splitWidgetsWidth, splitAppsWidth)
        : splitWidgetsWidth + splitDividerGap + splitAppsWidth
      : freeStageWidth

  return {
    scale,
    t,
    iconSize,
    cellWidth,
    cellHeight,
    colGap,
    rowGap,
    widgetPadTop,
    widgetPadBottom,
    widgetRadius,
    widgetRadiusSquircle,
    widgetPadding,
    splitDividerGap,
    stagePadX,
    stagePadY,
    availableWidth,
    rows,
    freeCols,
    splitWidgetCols,
    splitAppCols,
    isSplitNarrow,
    freeStageWidth,
    splitWidgetsWidth,
    splitAppsWidth,
    stageWidth,
    stageHeight: sh,
  }
}

/**
 * Emit inline CSS custom properties injected on `.dsh-lp-root` when
 * `display.mode === 'big-screen'`.
 */
export function buildBigScreenCssVars(metrics: BigScreenMetrics): Record<string, string> {
  return {
    '--lp-icon-size': `${metrics.iconSize}px`,
    '--lp-cell-width': `${metrics.cellWidth}px`,
    '--lp-cell-height': `${metrics.cellHeight}px`,
    '--lp-grid-col-gap': `${metrics.colGap}px`,
    '--lp-grid-row-gap': `${metrics.rowGap}px`,
    '--lp-widget-pad-top': `${metrics.widgetPadTop}px`,
    '--lp-widget-pad-bottom': `${metrics.widgetPadBottom}px`,
    '--lp-widget-radius': `${metrics.widgetRadius}px`,
    '--lp-widget-radius-squircle': `${metrics.widgetRadiusSquircle}px`,
    '--lp-widget-padding': `${metrics.widgetPadding}px`,
    '--lp-split-divider-gap': `${metrics.splitDividerGap}px`,
    '--lp-stage-pad-x': `${metrics.stagePadX}px`,
    '--lp-stage-pad-y': `${metrics.stagePadY}px`,
  }
}

/**
 * Emit CSS custom properties forwarded to the portaled `DragGhost` so lifted
 * icons and widgets match Big Screen scaled dimensions with zero size pop.
 */
export function buildDragGhostMetricsVars(metrics: BigScreenMetrics): Record<string, string> {
  return {
    '--lp-icon-size': `${metrics.iconSize}px`,
    '--lp-cell-width': `${metrics.cellWidth}px`,
    '--lp-cell-height': `${metrics.cellHeight}px`,
    '--lp-grid-col-gap': `${metrics.colGap}px`,
    '--lp-grid-row-gap': `${metrics.rowGap}px`,
    '--lp-widget-pad-top': `${metrics.widgetPadTop}px`,
    '--lp-widget-pad-bottom': `${metrics.widgetPadBottom}px`,
    '--lp-widget-radius': `${metrics.widgetRadius}px`,
    '--lp-widget-radius-squircle': `${metrics.widgetRadiusSquircle}px`,
    '--lp-widget-padding': `${metrics.widgetPadding}px`,
  }
}

// ---------------------------------------------------------------------------
// Adaptive canvas classification & helpers
// ---------------------------------------------------------------------------

export type AdaptiveItemFilter = 'all' | 'widgets' | 'apps'

export function getFilterForCanvasKey(canvasKey: AdaptiveCanvasKey): AdaptiveItemFilter {
  if (canvasKey === 'splitWidgets') return 'widgets'
  if (canvasKey === 'splitApps') return 'apps'
  return 'all'
}

export function itemMatchesFilter(item: DesktopItem, filter: AdaptiveItemFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'widgets') return item.kind === 'widget'
  return item.kind === 'app' || item.kind === 'folder'
}

/** True if at least one adaptive overlay exists and contains at least one item. */
export function hasAdaptiveOverlayItems(
  adaptive: DesktopAdaptiveLayouts | undefined,
): boolean {
  if (!adaptive) return false
  for (const key of ADAPTIVE_CANVAS_KEYS) {
    const canvas = adaptive[key]
    if (!canvas) continue
    for (const page of canvas.pages) {
      if (page.items.length > 0) return true
    }
  }
  return false
}

/** Remove all adaptive overlays from a layout (used by Reset Layout). */
export function clearAdaptiveLayouts(layout: DesktopLayoutV1): DesktopLayoutV1 {
  if (layout.adaptive === undefined) return layout
  return { version: 1, pages: layout.pages }
}

/** Attach `adaptive` only when non-empty so Classic layouts omit the field. */
export function withAdaptiveLayouts(
  layout: DesktopLayoutV1,
  adaptive: DesktopAdaptiveLayouts | undefined,
): DesktopLayoutV1 {
  const cleaned = compactAdaptiveRecord(adaptive)
  if (cleaned === undefined) {
    if (layout.adaptive === undefined) return layout
    return { version: 1, pages: layout.pages }
  }
  return {
    version: 1,
    pages: layout.pages,
    adaptive: cleaned,
  }
}

function compactAdaptiveRecord(
  adaptive: DesktopAdaptiveLayouts | undefined,
): DesktopAdaptiveLayouts | undefined {
  if (!adaptive) return undefined
  const hasFree = hasCanvasItems(adaptive.free)
  const hasSplitWidgets = hasCanvasItems(adaptive.splitWidgets)
  const hasSplitApps = hasCanvasItems(adaptive.splitApps)
  if (!hasFree && !hasSplitWidgets && !hasSplitApps) return undefined
  return {
    ...(hasFree && adaptive.free ? { free: adaptive.free } : {}),
    ...(hasSplitWidgets && adaptive.splitWidgets ? { splitWidgets: adaptive.splitWidgets } : {}),
    ...(hasSplitApps && adaptive.splitApps ? { splitApps: adaptive.splitApps } : {}),
  }
}

function hasCanvasItems(canvas: SpatialCanvasLayout | undefined): boolean {
  if (!canvas) return false
  for (const page of canvas.pages) {
    if (page.items.length > 0) return true
  }
  return false
}

function stripAdaptive(layout: DesktopLayoutV1): DesktopLayoutV1 {
  return layout.adaptive === undefined ? layout : { version: 1, pages: layout.pages }
}

function collectCanonicalItemsById(
  canonicalLayout: DesktopLayoutV1,
  filter: AdaptiveItemFilter,
): { readonly byId: Map<string, DesktopItem>; readonly ordered: DesktopItem[] } {
  const byId = new Map<string, DesktopItem>()
  const ordered: DesktopItem[] = []
  for (const page of canonicalLayout.pages) {
    for (const item of sortItemsReadingOrder(page.items)) {
      if (!itemMatchesFilter(item, filter)) continue
      if (byId.has(item.itemId)) continue
      byId.set(item.itemId, item)
      ordered.push(item)
    }
  }
  return { byId, ordered }
}

function packItemsCompactly(
  items: readonly DesktopItem[],
  cols: number,
  rows: number,
): DesktopLayoutV1 {
  const gridCols = clampInt(cols, 1, MAX_ADAPTIVE_GRID_COLS)
  const gridRows = clampInt(rows, 1, MAX_ADAPTIVE_GRID_ROWS)
  if (items.length === 0) {
    return { version: 1, pages: [createEmptyPage('page-1')] }
  }
  const synthetic: DesktopLayoutV1 = {
    version: 1,
    pages: [{ id: 'page-1', items: [...items] }],
  }
  return compactLayout(synthetic, gridCols, gridRows)
}

function cloneItemWithCoords(item: DesktopItem, col: number, row: number): DesktopItem {
  if (item.kind === 'widget') {
    return {
      ...item,
      col,
      row,
      ...(item.config !== undefined ? { config: { ...item.config } } : {}),
    }
  }
  if (item.kind === 'folder') {
    return {
      ...item,
      col,
      row,
      children: [...item.children],
    }
  }
  return {
    ...item,
    col,
    row,
  }
}

// ---------------------------------------------------------------------------
// Adaptive layout materialization, extraction, and commit
// ---------------------------------------------------------------------------

/**
 * Materialize an editable `DesktopLayoutV1` for a Big Screen canvas (`free`,
 * `splitWidgets`, or `splitApps`) using canonical items as the source of truth
 * for item existence, folder membership, and widget configs/sizes.
 *
 * When `savedCanvas` is undefined, packs matching canonical items cleanly into
 * `targetCols × targetRows` without modifying `canonicalLayout.pages`.
 */
export function materializeAdaptiveLayout(
  canonicalLayout: DesktopLayoutV1,
  savedCanvas: SpatialCanvasLayout | undefined,
  filter: AdaptiveItemFilter,
  targetCols: number,
  targetRows: number,
  options?: { readonly autoAlign?: boolean },
): DesktopLayoutV1 {
  const safeTargetCols = clampInt(targetCols, 1, MAX_ADAPTIVE_GRID_COLS)
  const safeTargetRows = clampInt(targetRows, 1, MAX_ADAPTIVE_GRID_ROWS)
  const { byId, ordered } = collectCanonicalItemsById(canonicalLayout, filter)

  if (!savedCanvas || savedCanvas.pages.length === 0) {
    return packItemsCompactly(ordered, safeTargetCols, safeTargetRows)
  }

  const placedIds = new Set<string>()
  const seenPageIds = new Set<string>()
  const pages: DesktopPage[] = []

  for (const savedPage of savedCanvas.pages) {
    const pageId =
      savedPage.id && savedPage.id.trim().length > 0 && !seenPageIds.has(savedPage.id)
        ? savedPage.id
        : createPageId(pages)
    seenPageIds.add(pageId)

    const items: DesktopItem[] = []
    for (const placement of savedPage.items) {
      if (placedIds.has(placement.itemId)) continue
      const canonicalItem = byId.get(placement.itemId)
      if (!canonicalItem) continue
      placedIds.add(placement.itemId)
      const col = clampInt(placement.col, 0, MAX_ADAPTIVE_GRID_COLS - 1)
      const row = clampInt(placement.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1)
      items.push(cloneItemWithCoords(canonicalItem, col, row))
    }
    pages.push({ id: pageId, items })
  }

  let materialized: DesktopLayoutV1 = {
    version: 1,
    pages: pages.length > 0 ? pages : [createEmptyPage('page-1')],
  }

  // Heal any true collisions within the adaptive coordinate bounds while
  // leaving valid wide-screen placements untouched on narrow viewports.
  const healCols = clampInt(
    Math.max(savedCanvas.baseCols, safeTargetCols),
    1,
    MAX_ADAPTIVE_GRID_COLS,
  )
  const healRows = clampInt(
    Math.max(savedCanvas.baseRows, safeTargetRows),
    1,
    MAX_ADAPTIVE_GRID_ROWS,
  )
  for (let i = 0; i < materialized.pages.length; i += 1) {
    const page = materialized.pages[i]
    if (!page || !hasPageCollisions(page.items, MAX_ADAPTIVE_GRID_COLS, MAX_ADAPTIVE_GRID_ROWS)) {
      continue
    }
    const itemsToPlace = [...page.items]
    const clearedPages = materialized.pages.map((p, idx) => (idx === i ? { id: p.id, items: [] } : p))
    materialized = { version: 1, pages: clearedPages }
    for (const item of itemsToPlace) {
      materialized = placeItemWithReflow(
        materialized,
        i,
        item,
        item.col,
        item.row,
        healCols,
        healRows,
      )
    }
  }

  // Append any canonical items missing from the saved overlay into the active grid.
  for (const canonicalItem of ordered) {
    if (placedIds.has(canonicalItem.itemId)) continue
    placedIds.add(canonicalItem.itemId)
    materialized = placeItemInFirstFreeSlot(
      materialized,
      cloneItemWithCoords(canonicalItem, 0, 0),
      undefined,
      safeTargetCols,
      safeTargetRows,
    )
  }

  materialized = pruneEmptyTrailingPages(materialized)
  if (options?.autoAlign === true) {
    materialized = compactLayout(materialized, safeTargetCols, safeTargetRows)
  }
  return materialized
}

/**
 * Convert viewport-projected pages into an editable `DesktopLayoutV1` whose
 * canonical coordinates match the rendered grid 1:1 for WYSIWYG dragging.
 */
export function materializeProjectedCanvasAsEditable(
  projectedPages: readonly ProjectedLayoutPage[],
  cols: number,
  rows: number,
): DesktopLayoutV1 {
  const safeCols = clampInt(cols, 1, MAX_ADAPTIVE_GRID_COLS)
  const safeRows = clampInt(rows, 1, MAX_ADAPTIVE_GRID_ROWS)
  if (projectedPages.length === 0) {
    return { version: 1, pages: [createEmptyPage('page-1')] }
  }

  const seenPageIds = new Set<string>()
  const pages: DesktopPage[] = []
  for (const pPage of projectedPages) {
    const rawId = pPage.key.trim()
    const id = rawId.length > 0 && !seenPageIds.has(rawId) ? rawId : createPageId(pages)
    seenPageIds.add(id)

    const items: DesktopItem[] = pPage.items.map((entry) => {
      const span = getItemSpan(entry.item, safeCols, safeRows)
      const col = clampInt(entry.col, 0, Math.max(0, safeCols - span.cols))
      const row = clampInt(entry.row, 0, Math.max(0, safeRows - span.rows))
      return cloneItemWithCoords(entry.item, col, row)
    })
    pages.push({ id, items })
  }

  return pruneEmptyTrailingPages({ version: 1, pages })
}

/**
 * Extract a lightweight coordinate-only `SpatialCanvasLayout` from a full
 * materialized/edited `DesktopLayoutV1`.
 */
export function extractSpatialCanvasLayout(
  layout: DesktopLayoutV1,
  baseCols: number,
  baseRows: number,
): SpatialCanvasLayout {
  const safeBaseCols = clampInt(baseCols, 1, MAX_ADAPTIVE_GRID_COLS)
  const safeBaseRows = clampInt(baseRows, 1, MAX_ADAPTIVE_GRID_ROWS)
  const pruned = pruneEmptyTrailingPages(stripAdaptive(layout))
  const seenIds = new Set<string>()
  const pages: SpatialPage[] = pruned.pages.map((page) => {
    const items: SpatialItemPlacement[] = []
    for (const item of page.items) {
      if (seenIds.has(item.itemId)) continue
      seenIds.add(item.itemId)
      items.push({
        itemId: item.itemId,
        col: clampInt(item.col, 0, MAX_ADAPTIVE_GRID_COLS - 1),
        row: clampInt(item.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1),
      })
    }
    return { id: page.id, items }
  })
  return {
    baseCols: safeBaseCols,
    baseRows: safeBaseRows,
    pages,
  }
}

function getAllFoldersMap(layout: DesktopLayoutV1): Map<string, FolderDesktopItem> {
  const folders = new Map<string, FolderDesktopItem>()
  for (const page of layout.pages) {
    for (const item of page.items) {
      if (item.kind === 'folder') {
        folders.set(item.itemId, item)
      }
    }
  }
  return folders
}

function getTopLevelAppsSet(layout: DesktopLayoutV1): Set<string> {
  const apps = new Set<string>()
  for (const page of layout.pages) {
    for (const item of page.items) {
      if (item.kind === 'app') {
        apps.add(item.itemId)
      }
    }
  }
  return apps
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

function syncStructuralFoldersToCanonical(
  canonicalLayout: DesktopLayoutV1,
  committedCanvasLayout: DesktopLayoutV1,
  classicCols: number,
  classicRows: number,
  previousCanvas?: SpatialCanvasLayout,
): { readonly layout: DesktopLayoutV1; readonly changed: boolean } {
  let nextCanonical = stripAdaptive(canonicalLayout)
  let changed = false

  const oldFolders = getAllFoldersMap(nextCanonical)
  const newFolders = getAllFoldersMap(committedCanvasLayout)
  const newTopLevelApps = getTopLevelAppsSet(committedCanvasLayout)

  // Map every child app in committed folders to its owning new folder ID.
  const childToNewFolder = new Map<string, string>()
  for (const [folderId, folder] of newFolders) {
    for (const childId of folder.children) {
      childToNewFolder.set(childId, folderId)
    }
  }

  // 1. Create any brand-new folders (app -> app merge, or extracted app -> app).
  for (const [folderId, newFolder] of newFolders) {
    if (oldFolders.has(folderId)) continue
    if (newFolder.children.length < 2) continue
    const targetAppId = newFolder.children[0]
    const draggedAppId = newFolder.children[1]
    if (!targetAppId || !draggedAppId) continue
    const uuidSuffix = folderId.startsWith('folder:') ? folderId.slice('folder:'.length) : folderId
    const merged = mergeAppsIntoFolder(
      nextCanonical,
      draggedAppId,
      targetAppId,
      newFolder.title,
      () => uuidSuffix,
    )
    if (merged !== nextCanonical) {
      nextCanonical = merged
      changed = true
    }
    for (let i = 2; i < newFolder.children.length; i += 1) {
      const extraId = newFolder.children[i]
      if (!extraId) continue
      const added = addAppToFolder(nextCanonical, extraId, folderId)
      if (added !== nextCanonical) {
        nextCanonical = added
        changed = true
      }
    }
  }

  // 2. Append any apps moved into existing folders (and keep titles & order synced).
  for (const [folderId, newFolder] of newFolders) {
    const loc = findItemLocation(nextCanonical, folderId)
    if (!loc || loc.item.kind !== 'folder') continue
    let currentFolder = loc.item

    for (const childId of newFolder.children) {
      if (!currentFolder.children.includes(childId)) {
        const added = addAppToFolder(nextCanonical, childId, folderId)
        if (added !== nextCanonical) {
          nextCanonical = added
          changed = true
          const updatedLoc = findItemLocation(nextCanonical, folderId)
          if (!updatedLoc || updatedLoc.item.kind !== 'folder') break
          currentFolder = updatedLoc.item
        }
      }
    }

    if (currentFolder.title !== newFolder.title) {
      const renamed = renameFolder(nextCanonical, folderId, newFolder.title)
      if (renamed !== nextCanonical) {
        nextCanonical = renamed
        changed = true
      }
    }
  }

  // 3. Extract any apps that moved back to top level out of their canonical folder.
  for (const [oldFolderId, oldFolder] of oldFolders) {
    const currentLoc = findItemLocation(nextCanonical, oldFolderId)
    if (!currentLoc || currentLoc.item.kind !== 'folder') continue
    const committedFolder = newFolders.get(oldFolderId)

    const toExtract = oldFolder.children.filter(
      (childId) =>
        (!committedFolder || !committedFolder.children.includes(childId)) &&
        !childToNewFolder.has(childId) &&
        newTopLevelApps.has(childId),
    )

    let orderedExtract = toExtract
    if (!committedFolder && toExtract.length >= 2 && toExtract.length === currentLoc.item.children.length) {
      // Pick the dissolved folder's in-place survivor by matching the old
      // folder slot in the committed canvas so sibling overlays stay exact.
      const prevFolderLoc = previousCanvas
        ? findFirstSavedPlacement(previousCanvas, [oldFolderId])
        : null
      const matchPageIdx = prevFolderLoc?.pageIndex
      const matchCol = prevFolderLoc?.col ?? oldFolder.col
      const matchRow = prevFolderLoc?.row ?? oldFolder.row
      let survivorId: string | undefined
      if (matchPageIdx !== undefined) {
        const page = committedCanvasLayout.pages[matchPageIdx]
        const hit = page?.items.find(
          (it) =>
            it.kind === 'app' &&
            it.col === matchCol &&
            it.row === matchRow &&
            toExtract.includes(it.itemId),
        )
        if (hit) survivorId = hit.itemId
      }
      if (!survivorId) {
        for (const page of committedCanvasLayout.pages) {
          const hit = page.items.find(
            (it) =>
              it.kind === 'app' &&
              it.col === matchCol &&
              it.row === matchRow &&
              toExtract.includes(it.itemId),
          )
          if (hit) {
            survivorId = hit.itemId
            break
          }
        }
      }
      if (survivorId) {
        orderedExtract = toExtract.filter((childId) => childId !== survivorId)
      }
    }

    for (const childId of orderedExtract) {
      const extracted = extractAppFromFolder(
        nextCanonical,
        oldFolderId,
        childId,
        undefined,
        classicCols,
        classicRows,
      )
      if (extracted !== nextCanonical) {
        nextCanonical = extracted
        changed = true
      }
    }
  }

  // 4. Synchronize child ordering inside surviving folders.
  for (const [folderId, newFolder] of newFolders) {
    const loc = findItemLocation(nextCanonical, folderId)
    if (!loc || loc.item.kind !== 'folder') continue
    const canonicalChildren = loc.item.children
    // Keep any preserved unresolved children that weren't in committed order at the end.
    const desiredOrder = [
      ...newFolder.children.filter((id) => canonicalChildren.includes(id)),
      ...canonicalChildren.filter((id) => !newFolder.children.includes(id)),
    ]
    if (!arraysEqual(canonicalChildren, desiredOrder)) {
      let reordered = nextCanonical
      for (let targetIdx = 0; targetIdx < desiredOrder.length; targetIdx += 1) {
        const desiredId = desiredOrder[targetIdx]
        if (!desiredId) continue
        const curLoc = findItemLocation(reordered, folderId)
        if (!curLoc || curLoc.item.kind !== 'folder') break
        const fromIdx = curLoc.item.children.indexOf(desiredId)
        if (fromIdx !== -1 && fromIdx !== targetIdx) {
          reordered = reorderFolderChildren(reordered, folderId, fromIdx, targetIdx)
        }
      }
      if (reordered !== nextCanonical) {
        nextCanonical = reordered
        changed = true
      }
    }
  }

  return { layout: nextCanonical, changed }
}

function findFirstSavedPlacement(
  canvas: SpatialCanvasLayout,
  itemIds: readonly string[],
): { readonly pageIndex: number; readonly col: number; readonly row: number } | null {
  const wanted = new Set(itemIds)
  for (let pageIndex = 0; pageIndex < canvas.pages.length; pageIndex += 1) {
    const page = canvas.pages[pageIndex]
    if (!page) continue
    for (const placement of page.items) {
      if (wanted.has(placement.itemId)) {
        return { pageIndex, col: placement.col, row: placement.row }
      }
    }
  }
  return null
}

/**
 * Keep every adaptive overlay synchronized after a structural change on
 * `canonicalLayout` (folder merge/dissolve/extract, hideApp, setAppsVisible,
 * removeWidget, reconcileWithApps, etc.) without dropping unrelated saved
 * coordinates.
 */
export function syncAdaptiveOverlaysWithCanonical(
  prevCanonical: DesktopLayoutV1,
  nextCanonical: DesktopLayoutV1,
  options?: {
    readonly skipCanvasKey?: AdaptiveCanvasKey
    readonly adaptiveSource?: DesktopAdaptiveLayouts
    readonly autoAlign?: boolean
    readonly fallbackCols?: number
    readonly fallbackRows?: number
  },
): DesktopLayoutV1 {
  const sourceAdaptive = options?.adaptiveSource ?? prevCanonical.adaptive
  if (!sourceAdaptive) {
    return clearAdaptiveLayouts(nextCanonical)
  }

  const oldFolders = getAllFoldersMap(prevCanonical)
  const oldFolderLocations = new Map<string, { readonly pageIndex: number; readonly col: number; readonly row: number }>()
  for (let p = 0; p < prevCanonical.pages.length; p += 1) {
    const page = prevCanonical.pages[p]
    if (!page) continue
    for (const item of page.items) {
      if (item.kind === 'folder') {
        oldFolderLocations.set(item.itemId, { pageIndex: p, col: item.col, row: item.row })
      }
    }
  }
  const newFolders = getAllFoldersMap(nextCanonical)

  const nextAdaptive: {
    free?: SpatialCanvasLayout
    splitWidgets?: SpatialCanvasLayout
    splitApps?: SpatialCanvasLayout
  } = {}

  for (const canvasKey of ADAPTIVE_CANVAS_KEYS) {
    const saved = sourceAdaptive[canvasKey]
    if (!saved) continue
    if (canvasKey === options?.skipCanvasKey) {
      nextAdaptive[canvasKey] = saved
      continue
    }

    const filter = getFilterForCanvasKey(canvasKey)
    const { byId } = collectCanonicalItemsById(nextCanonical, filter)
    const placedIds = new Set<string>()
    const nextPages: SpatialPage[] = saved.pages.map((page) => {
      const items: SpatialItemPlacement[] = []
      for (const placement of page.items) {
        if (placedIds.has(placement.itemId)) continue
        if (byId.has(placement.itemId)) {
          placedIds.add(placement.itemId)
          items.push({
            itemId: placement.itemId,
            col: clampInt(placement.col, 0, MAX_ADAPTIVE_GRID_COLS - 1),
            row: clampInt(placement.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1),
          })
          continue
        }
        // If an old folder dissolved into a single surviving child app, prefer
        // the child that took the folder's exact (pageIndex, col, row) in nextCanonical.
        const oldFolder = oldFolders.get(placement.itemId)
        if (oldFolder && filter !== 'widgets') {
          const oldLoc = oldFolderLocations.get(placement.itemId)
          let survivor: string | undefined
          if (oldLoc) {
            const nextPage = nextCanonical.pages[oldLoc.pageIndex]
            const inPlace = nextPage?.items.find(
              (it) =>
                it.kind === 'app' &&
                it.col === oldLoc.col &&
                it.row === oldLoc.row &&
                oldFolder.children.includes(it.itemId) &&
                byId.has(it.itemId) &&
                !placedIds.has(it.itemId),
            )
            if (inPlace) {
              survivor = inPlace.itemId
            }
          }
          if (!survivor) {
            survivor = oldFolder.children.find(
              (childId) => byId.has(childId) && !placedIds.has(childId),
            )
          }
          if (survivor) {
            placedIds.add(survivor)
            items.push({
              itemId: survivor,
              col: clampInt(placement.col, 0, MAX_ADAPTIVE_GRID_COLS - 1),
              row: clampInt(placement.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1),
            })
          }
        }
      }
      return { id: page.id, items }
    })

    // If a brand-new folder was created from apps that existed in this overlay,
    // inherit the first child's former page/coordinate slot.
    if (filter !== 'widgets') {
      for (const [folderId, newFolder] of newFolders) {
        if (placedIds.has(folderId) || !byId.has(folderId)) continue
        const anchor = findFirstSavedPlacement(saved, newFolder.children)
        if (!anchor) continue
        const targetPage = nextPages[anchor.pageIndex]
        if (!targetPage) continue
        placedIds.add(folderId)
        nextPages[anchor.pageIndex] = {
          id: targetPage.id,
          items: [
            ...targetPage.items,
            {
              itemId: folderId,
              col: clampInt(anchor.col, 0, MAX_ADAPTIVE_GRID_COLS - 1),
              row: clampInt(anchor.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1),
            },
          ],
        }
      }
    }

    // Trim trailing empty pages while preserving at least one page.
    let end = nextPages.length
    while (end > 1 && (nextPages[end - 1]?.items.length ?? 0) === 0) {
      end -= 1
    }
    const trimmedPages = nextPages.slice(0, Math.max(1, end))
    let updatedCanvas: SpatialCanvasLayout = {
      baseCols: clampInt(saved.baseCols, 1, MAX_ADAPTIVE_GRID_COLS),
      baseRows: clampInt(saved.baseRows, 1, MAX_ADAPTIVE_GRID_ROWS),
      pages: trimmedPages.length > 0 ? trimmedPages : [{ id: 'page-1', items: [] }],
    }

    if (options?.autoAlign === true) {
      const cols = options.fallbackCols ?? updatedCanvas.baseCols
      const rows = options.fallbackRows ?? updatedCanvas.baseRows
      const materialized = materializeAdaptiveLayout(
        nextCanonical,
        updatedCanvas,
        filter,
        cols,
        rows,
        { autoAlign: true },
      )
      updatedCanvas = extractSpatialCanvasLayout(materialized, updatedCanvas.baseCols, updatedCanvas.baseRows)
    }

    nextAdaptive[canvasKey] = updatedCanvas
  }

  return withAdaptiveLayouts(nextCanonical, nextAdaptive)
}

/**
 * Commit an explicit drag/reorder/folder edit performed inside a Big Screen
 * canvas (`free`, `splitWidgets`, or `splitApps`).
 *
 * - Pure position/page reorders leave `canonicalLayout.pages` untouched.
 * - Structural folder changes in `free` or `splitApps` sync cleanly into
 *   `canonicalLayout.pages` AND sibling adaptive overlays.
 */
export function commitAdaptiveCanvasEdit(
  canonicalLayout: DesktopLayoutV1,
  canvasKey: AdaptiveCanvasKey,
  committedCanvasLayout: DesktopLayoutV1,
  baseCols: number,
  baseRows: number,
  classicCols: number,
  classicRows: number,
): DesktopLayoutV1 {
  const prevCanvas = canonicalLayout.adaptive?.[canvasKey]
  let extractedCanvas = extractSpatialCanvasLayout(committedCanvasLayout, baseCols, baseRows)

  let nextCanonical = stripAdaptive(canonicalLayout)
  let structuralChanged = false
  if (canvasKey !== 'splitWidgets') {
    const synced = syncStructuralFoldersToCanonical(
      nextCanonical,
      committedCanvasLayout,
      classicCols,
      classicRows,
      prevCanvas,
    )
    nextCanonical = synced.layout
    structuralChanged = synced.changed
  }

  // Carry forward saved placements for canonical items temporarily absent from
  // the committed visual canvas (e.g. unresolved apps before listBundles settles).
  if (prevCanvas) {
    const filter = getFilterForCanvasKey(canvasKey)
    const { byId } = collectCanonicalItemsById(nextCanonical, filter)
    const presentIds = new Set<string>()
    for (const page of extractedCanvas.pages) {
      for (const item of page.items) {
        presentIds.add(item.itemId)
      }
    }
    const mergedPages: SpatialPage[] = extractedCanvas.pages.map((p) => ({
      id: p.id,
      items: [...p.items],
    }))
    let carriedAny = false
    for (let p = 0; p < prevCanvas.pages.length; p += 1) {
      const prevPage = prevCanvas.pages[p]
      if (!prevPage) continue
      for (const placement of prevPage.items) {
        if (presentIds.has(placement.itemId) || !byId.has(placement.itemId)) continue
        while (mergedPages.length <= p) {
          mergedPages.push({ id: `page-${mergedPages.length + 1}`, items: [] })
        }
        presentIds.add(placement.itemId)
        mergedPages[p] = {
          id: mergedPages[p]!.id,
          items: [
            ...mergedPages[p]!.items,
            {
              itemId: placement.itemId,
              col: clampInt(placement.col, 0, MAX_ADAPTIVE_GRID_COLS - 1),
              row: clampInt(placement.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1),
            },
          ],
        }
        carriedAny = true
      }
    }
    if (carriedAny) {
      extractedCanvas = {
        ...extractedCanvas,
        pages: mergedPages,
      }
    }
  }

  const nextAdaptiveBase: DesktopAdaptiveLayouts = {
    ...(canonicalLayout.adaptive ?? {}),
    [canvasKey]: extractedCanvas,
  }

  if (structuralChanged) {
    return syncAdaptiveOverlaysWithCanonical(canonicalLayout, nextCanonical, {
      skipCanvasKey: canvasKey,
      adaptiveSource: nextAdaptiveBase,
    })
  }

  return withAdaptiveLayouts(nextCanonical, nextAdaptiveBase)
}

/**
 * Compact every existing adaptive overlay in place (used when enabling
 * `autoAlign` or changing alignment settings).
 */
export function compactAdaptiveLayouts(
  canonicalLayout: DesktopLayoutV1,
  autoAlign: boolean = true,
): DesktopLayoutV1 {
  if (!canonicalLayout.adaptive) return canonicalLayout
  if (!autoAlign) return canonicalLayout
  const nextAdaptive: {
    free?: SpatialCanvasLayout
    splitWidgets?: SpatialCanvasLayout
    splitApps?: SpatialCanvasLayout
  } = {}
  for (const canvasKey of ADAPTIVE_CANVAS_KEYS) {
    const saved = canonicalLayout.adaptive[canvasKey]
    if (!saved) continue
    const materialized = materializeAdaptiveLayout(
      canonicalLayout,
      saved,
      getFilterForCanvasKey(canvasKey),
      saved.baseCols,
      saved.baseRows,
      { autoAlign: true },
    )
    nextAdaptive[canvasKey] = extractSpatialCanvasLayout(
      materialized,
      saved.baseCols,
      saved.baseRows,
    )
  }
  return withAdaptiveLayouts(canonicalLayout, nextAdaptive)
}

/**
 * Place a newly added widget into the requested Big Screen adaptive canvas and
 * persist that overlay alongside the updated canonical layout.
 */
export function syncWidgetAddedToAdaptive(
  canonicalLayout: DesktopLayoutV1,
  widgetItem: WidgetDesktopItem,
  canvasKey: AdaptiveCanvasKey,
  preferredPageIndex: number,
  cols: number,
  rows: number,
  autoAlign: boolean,
): { readonly layout: DesktopLayoutV1; readonly placedPageIndex: number } {
  const safeCols = clampInt(cols, 1, MAX_ADAPTIVE_GRID_COLS)
  const safeRows = clampInt(rows, 1, MAX_ADAPTIVE_GRID_ROWS)
  const saved = canonicalLayout.adaptive?.[canvasKey]
  const effectiveCols = saved ? Math.max(clampInt(saved.baseCols, 1, MAX_ADAPTIVE_GRID_COLS), safeCols) : safeCols
  const effectiveRows = saved ? Math.max(clampInt(saved.baseRows, 1, MAX_ADAPTIVE_GRID_ROWS), safeRows) : safeRows
  const filter = getFilterForCanvasKey(canvasKey)

  // Materialize without the new widget so we place it deterministically on `preferredPageIndex`.
  const canonicalWithoutWidget: DesktopLayoutV1 = {
    version: 1,
    pages: canonicalLayout.pages.map((page) => ({
      id: page.id,
      items: page.items.filter((item) => item.itemId !== widgetItem.itemId),
    })),
  }
  const baseCanvas = materializeAdaptiveLayout(
    canonicalWithoutWidget,
    saved,
    filter,
    safeCols,
    safeRows,
  )

  const rawPlaced = placeItemInFirstFreeSlot(
    baseCanvas,
    cloneItemWithCoords(widgetItem, 0, 0),
    preferredPageIndex,
    safeCols,
    safeRows,
  )
  const finalCanvas = autoAlign
    ? compactLayout(rawPlaced, effectiveCols, effectiveRows)
    : rawPlaced
  const placed = findItemLocation(finalCanvas, widgetItem.itemId)
  const nextOverlay = extractSpatialCanvasLayout(finalCanvas, effectiveCols, effectiveRows)

  return {
    layout: withAdaptiveLayouts(canonicalLayout, {
      ...(canonicalLayout.adaptive ?? {}),
      [canvasKey]: nextOverlay,
    }),
    placedPageIndex: placed?.pageIndex ?? 0,
  }
}

/**
 * Reflow affected adaptive canvases (`free` and `splitWidgets`) after a widget
 * resize has already been applied to `canonicalLayout.pages`.
 */
export function syncWidgetResizedInAdaptive(
  canonicalLayout: DesktopLayoutV1,
  widgetIdOrItemId: string,
  autoAlign: boolean,
): DesktopLayoutV1 {
  const adaptive = canonicalLayout.adaptive
  if (!adaptive) return canonicalLayout

  const nextAdaptive: {
    free?: SpatialCanvasLayout
    splitWidgets?: SpatialCanvasLayout
    splitApps?: SpatialCanvasLayout
  } = {
    ...(adaptive.splitApps ? { splitApps: adaptive.splitApps } : {}),
  }

  for (const canvasKey of ['free', 'splitWidgets'] as const) {
    const saved = adaptive[canvasKey]
    if (!saved) continue
    const filter = getFilterForCanvasKey(canvasKey)
    const { byId } = collectCanonicalItemsById(canonicalLayout, filter)

    let targetItem: DesktopItem | undefined = byId.get(widgetIdOrItemId)
    if (!targetItem) {
      for (const candidate of byId.values()) {
        if (candidate.kind === 'widget' && candidate.widgetId === widgetIdOrItemId) {
          targetItem = candidate
          break
        }
      }
    }

    const originalPlacement = targetItem
      ? findFirstSavedPlacement(saved, [targetItem.itemId])
      : null

    let nextCanvas: DesktopLayoutV1
    if (targetItem && targetItem.kind === 'widget' && originalPlacement) {
      // Materialize all OTHER items first so healing cannot evict the resized widget itself.
      const canonicalWithoutTarget: DesktopLayoutV1 = {
        version: 1,
        pages: canonicalLayout.pages.map((page) => ({
          id: page.id,
          items: page.items.filter((item) => item.itemId !== targetItem.itemId),
        })),
      }
      const savedWithoutTarget: SpatialCanvasLayout = {
        ...saved,
        pages: saved.pages.map((page) => ({
          id: page.id,
          items: page.items.filter((it) => it.itemId !== targetItem.itemId),
        })),
      }
      const baseOthers = materializeAdaptiveLayout(
        canonicalWithoutTarget,
        savedWithoutTarget,
        filter,
        saved.baseCols,
        saved.baseRows,
      )
      nextCanvas = placeItemWithReflow(
        baseOthers,
        originalPlacement.pageIndex,
        cloneItemWithCoords(targetItem, originalPlacement.col, originalPlacement.row),
        originalPlacement.col,
        originalPlacement.row,
        saved.baseCols,
        saved.baseRows,
      )
    } else {
      nextCanvas = materializeAdaptiveLayout(
        canonicalLayout,
        saved,
        filter,
        saved.baseCols,
        saved.baseRows,
      )
    }

    if (autoAlign) {
      nextCanvas = compactLayout(nextCanvas, saved.baseCols, saved.baseRows)
    }
    nextAdaptive[canvasKey] = extractSpatialCanvasLayout(nextCanvas, saved.baseCols, saved.baseRows)
  }

  return withAdaptiveLayouts(canonicalLayout, nextAdaptive)
}

/**
 * Restore a single item's previous adaptive coordinates on Undo (for `hideApp`
 * and `removeWidget`) without overwriting unrelated edits made since.
 * Also handles folders that dissolved during hide and were restored on Undo.
 */
export function restoreItemToAdaptive(
  currentLayout: DesktopLayoutV1,
  previousAdaptive: DesktopAdaptiveLayouts | undefined,
  itemId: string,
  autoAlign: boolean = false,
  previousCanonicalLayout?: DesktopLayoutV1,
): DesktopLayoutV1 {
  if (!previousAdaptive) return currentLayout
  const currentAdaptive = currentLayout.adaptive ?? {}
  const nextAdaptive: {
    free?: SpatialCanvasLayout
    splitWidgets?: SpatialCanvasLayout
    splitApps?: SpatialCanvasLayout
  } = { ...currentAdaptive }

  // Detect if `itemId` previously lived inside a folder that is now restored in `currentLayout`.
  let targetItemId = itemId
  let dissolvedSiblingIds: string[] = []
  if (previousCanonicalLayout) {
    for (const page of previousCanonicalLayout.pages) {
      for (const item of page.items) {
        if (item.kind === 'folder' && item.children.includes(itemId)) {
          const restoredFolderLoc = findItemLocation(currentLayout, item.itemId)
          if (restoredFolderLoc && restoredFolderLoc.item.kind === 'folder') {
            targetItemId = item.itemId
            dissolvedSiblingIds = restoredFolderLoc.item.children.filter((cid) => cid !== itemId)
          }
          break
        }
      }
    }
  }

  let updated = false
  for (const canvasKey of ADAPTIVE_CANVAS_KEYS) {
    const prevCanvas = previousAdaptive[canvasKey]
    if (!prevCanvas) continue
    const filter = getFilterForCanvasKey(canvasKey)
    const { byId } = collectCanonicalItemsById(currentLayout, filter)
    const restoredItem = byId.get(targetItemId)
    if (!restoredItem) continue

    const prevLoc = findFirstSavedPlacement(prevCanvas, [targetItemId])
    if (!prevLoc) continue

    const baseSaved = currentAdaptive[canvasKey] ?? prevCanvas
    let materialized = materializeAdaptiveLayout(
      currentLayout,
      baseSaved,
      filter,
      baseSaved.baseCols,
      baseSaved.baseRows,
    )

    // Remove any dissolved sibling top-level app copy before restoring the folder.
    if (dissolvedSiblingIds.length > 0) {
      const siblingSet = new Set(dissolvedSiblingIds)
      materialized = {
        version: 1,
        pages: materialized.pages.map((page) => ({
          id: page.id,
          items: page.items.filter(
            (it) => it.itemId !== targetItemId && !(it.kind === 'app' && siblingSet.has(it.itemId)),
          ),
        })),
      }
    } else {
      // Remove any auto-appended copy of the item before reflowing back to its exact old slot.
      materialized = {
        version: 1,
        pages: materialized.pages.map((page) => ({
          id: page.id,
          items: page.items.filter((it) => it.itemId !== targetItemId),
        })),
      }
    }

    const rawPlaced = placeItemWithReflow(
      materialized,
      prevLoc.pageIndex,
      cloneItemWithCoords(restoredItem, prevLoc.col, prevLoc.row),
      prevLoc.col,
      prevLoc.row,
      baseSaved.baseCols,
      baseSaved.baseRows,
    )
    const finalCanvas = autoAlign
      ? compactLayout(rawPlaced, baseSaved.baseCols, baseSaved.baseRows)
      : rawPlaced
    nextAdaptive[canvasKey] = extractSpatialCanvasLayout(
      finalCanvas,
      baseSaved.baseCols,
      baseSaved.baseRows,
    )
    updated = true
  }

  return updated ? withAdaptiveLayouts(currentLayout, nextAdaptive) : currentLayout
}

/** Helper type guard checking whether a `DesktopItem` is a `AppDesktopItem`. */
export function isAppDesktopItem(item: DesktopItem): item is AppDesktopItem {
  return item.kind === 'app'
}
