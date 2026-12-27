/**
 * Pointer Events drag-and-drop engine for MyDesktop's multi-page 2D desktop.
 *
 * Implements:
 * - 6px movement threshold (sub-6px releases stay pure clicks)
 * - Single-rAF coalesced pointermove loop with cached page/squircle geometry
 *   (zero `querySelector` / `getBoundingClientRect` / `getComputedStyle` layout
 *   thrashing during pointer movement)
 * - GPU `translate3d` fixed ghost (`scale(1.06)`) updated outside React state via rAF
 * - Real-time 2D reflow preview via `computeDragPreview` without mutating persisted store
 * - 60% center-zone 350ms hover timer for `app -> app` folder creation and `app -> folder` append
 * - 48px left/right edge-drag hotzones (400ms hover flips page; right edge on last page opens a temp blank page pruned if unused)
 * - Seamless handoff when dragging an app outside `FolderModal`
 * - Clean abort on `Escape`, `pointercancel`, and `window.blur`
 */
import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
  type DesktopItem,
  type DesktopLayoutV1,
  type ProjectedLayoutPage,
} from '../../shared/types.ts'
import {
  addAppToFolder,
  extractAppFromFolder,
  mergeAppsIntoFolder,
} from '../../shared/folder-ops.ts'
import {
  computeDragPreview,
  createEmptyPage,
  createPageId,
  projectLayoutForViewport,
  pruneEmptyTrailingPages,
} from '../../shared/grid-layout.ts'
import { createBrowserClickSuppression, type ClickSuppression } from './click-suppression.ts'
import { GHOST_SETTLE_DURATION_MS, prefersReducedMotion } from './motion-state.ts'

const DRAG_THRESHOLD_PX = 6
const MERGE_HOVER_MS = 350
const EDGE_FLIP_MS = 400
const EDGE_ZONE_WIDTH_PX = 48
const MERGE_CORE_INSET_RATIO = 0.2 // middle 60% horizontally and vertically
export const STRICT_ZONE_OUTSIDE_TOLERANCE_PX = 24

export interface ZoneDragBoundsInput {
  readonly clientX: number
  readonly stageLeft: number
  readonly stageRight: number
  readonly edgeZoneWidthPx: number
  readonly strictZoneBounds: boolean
  readonly canFlipLeft: boolean
  readonly canFlipRight: boolean
}

export interface ZoneDragBoundsResult {
  readonly isOutside: boolean
  readonly edgeDirection: 'left' | 'right' | null
}

/**
 * Pure bounds evaluation for edge-drag page flips and strict cross-zone
 * drop guarding in Split-Zone mode.
 */
export function evaluateZoneDragBounds(input: ZoneDragBoundsInput): ZoneDragBoundsResult {
  const {
    clientX,
    stageLeft,
    stageRight,
    edgeZoneWidthPx,
    strictZoneBounds,
    canFlipLeft,
    canFlipRight,
  } = input
  const stageWidth = stageRight - stageLeft
  if (stageWidth <= 0) {
    return { isOutside: false, edgeDirection: null }
  }

  if (strictZoneBounds) {
    const minBound = stageLeft - STRICT_ZONE_OUTSIDE_TOLERANCE_PX
    const maxBound = stageRight + STRICT_ZONE_OUTSIDE_TOLERANCE_PX
    if (clientX < minBound || clientX > maxBound) {
      return { isOutside: true, edgeDirection: null }
    }
    if (stageWidth > edgeZoneWidthPx * 2) {
      if (canFlipLeft && clientX >= minBound && clientX <= stageLeft + edgeZoneWidthPx) {
        return { isOutside: false, edgeDirection: 'left' }
      }
      if (canFlipRight && clientX <= maxBound && clientX >= stageRight - edgeZoneWidthPx) {
        return { isOutside: false, edgeDirection: 'right' }
      }
    }
    return { isOutside: false, edgeDirection: null }
  }

  if (stageWidth > edgeZoneWidthPx * 3) {
    if (canFlipLeft && clientX <= stageLeft + edgeZoneWidthPx) {
      return { isOutside: false, edgeDirection: 'left' }
    }
    if (canFlipRight && clientX >= stageRight - edgeZoneWidthPx) {
      return { isOutside: false, edgeDirection: 'right' }
    }
  }
  return { isOutside: false, edgeDirection: null }
}

/**
 * Determine whether aborting/cancelling a drag should restore the carousel to
 * `originPageIndex` and return the clamped page index (or `null` if no change
 * is needed).
 */
export function resolveRestoredOriginPageIndex(input: {
  readonly restorePage: boolean
  readonly hasTempTrailingPage: boolean
  readonly originPageIndex: number
  readonly currentPageIndex: number
  readonly projectedPageCount: number
}): number | null {
  const {
    restorePage,
    hasTempTrailingPage,
    originPageIndex,
    currentPageIndex,
    projectedPageCount,
  } = input
  if (!restorePage) return null
  if (!hasTempTrailingPage && currentPageIndex === originPageIndex) return null
  const maxPage = Math.max(0, projectedPageCount - 1)
  return Math.max(0, Math.min(originPageIndex, maxPage))
}

export interface ArmedMergeTarget {
  readonly targetId: string
  readonly targetKind: 'app' | 'folder'
}

export interface ActiveDesktopDrag {
  readonly pointerId: number
  readonly item: DesktopItem
  readonly sourceFolderId: string | null
  readonly originPageIndex: number
  /** Active display (virtual) page index in the horizontal carousel. */
  readonly currentPageIndex: number
  /** Canonical page index in `DesktopLayoutV1.pages` corresponding to `currentPageIndex`. */
  readonly canonicalPageIndex: number
  readonly targetCol: number
  readonly targetRow: number
  readonly pointerX: number
  readonly pointerY: number
  readonly offsetX: number
  readonly offsetY: number
  readonly ghostWidth: number
  readonly ghostHeight: number
  /**
   * App/folder currently under the pointer's 60% core (before the 350ms dwell
   * completes). While set, the live reflow preview is suspended so the target
   * stays stationary under the pointer instead of being pushed away.
   */
  readonly mergeCandidate: ArmedMergeTarget | null
  readonly armedMerge: ArmedMergeTarget | null
  readonly armedEdge: 'left' | 'right' | null
  readonly hasTempTrailingPage: boolean
  /** True when `strictZoneBounds` is enabled and pointer exits `[stageLeft - 24, stageRight + 24]`. */
  readonly isPointerOutsideZone?: boolean
}

export interface SettlingDesktopGhost {
  readonly item: DesktopItem
  readonly ghostWidth: number
  readonly ghostHeight: number
  readonly fromX: number
  readonly fromY: number
  readonly toX: number
  readonly toY: number
  readonly settling: boolean
}

export interface StartExtractedAppDragArgs {
  readonly pointerId: number
  readonly appId: string
  readonly sourceFolderId: string
  readonly originPageIndex: number
  readonly clientX: number
  readonly clientY: number
  readonly offsetX?: number
  readonly offsetY?: number
  readonly ghostWidth?: number
  readonly ghostHeight?: number
}

export interface UseDesktopDragOptions {
  readonly layout: DesktopLayoutV1
  readonly activePageIndex: number
  readonly visibleCols: number
  readonly visibleRows: number
  readonly canonicalCols?: number
  readonly canonicalRows?: number
  readonly stageRef: React.RefObject<HTMLDivElement | null>
  readonly getActiveGridElement: (pageIndex: number) => HTMLDivElement | null
  readonly defaultFolderTitle: string
  readonly disabled?: boolean
  /** Enable 60%-core hover folder merge creation/append (defaults to `true`). */
  readonly allowFolderMerge?: boolean
  /** Clamp edge flips to `[stageLeft - 24, stageRight + 24]` and cancel drops outside zone (defaults to `false`). */
  readonly strictZoneBounds?: boolean
  /** Width in px of left/right edge-drag flip hotzones (defaults to `48`). */
  readonly edgeZoneWidthPx?: number
  readonly onPageChange: (pageIndex: number) => void
  readonly onCommitLayout: (nextLayout: DesktopLayoutV1, nextPageIndex?: number) => void
}

export interface UseDesktopDragResult {
  readonly activeDrag: ActiveDesktopDrag | null
  readonly settlingGhost: SettlingDesktopGhost | null
  readonly displayLayout: DesktopLayoutV1
  readonly ghostRef: React.RefObject<HTMLDivElement | null>
  readonly onItemPointerDown: (
    event: React.PointerEvent<HTMLElement>,
    item: DesktopItem,
    pageIndex: number,
  ) => void
  readonly startExtractedAppDrag: (args: StartExtractedAppDragArgs) => void
  readonly shouldSuppressClick: () => boolean
  readonly cancelDrag: () => void
}

interface PendingDragState {
  readonly pointerId: number
  readonly item: DesktopItem
  readonly originPageIndex: number
  readonly startX: number
  readonly startY: number
  readonly offsetX: number
  readonly offsetY: number
  readonly ghostWidth: number
  readonly ghostHeight: number
}

interface HitMergeCandidate {
  readonly itemId: string
  readonly kind: 'app' | 'folder'
}

interface CachedSquircleCore {
  readonly itemId: string
  readonly kind: 'app' | 'folder'
  readonly centerX: number
  readonly centerY: number
  readonly halfCoreW: number
  readonly halfCoreH: number
}

interface DragGeometryCache {
  readonly pageIndex: number
  readonly hasTempTrailingPage: boolean
  readonly stageLeft: number
  readonly stageRight: number
  readonly stageWidth: number
  readonly hasGrid: boolean
  readonly gridLeft: number
  readonly gridTop: number
  readonly gridWidth: number
  readonly gridHeight: number
  readonly projectedWorking: readonly ProjectedLayoutPage[]
  readonly squircleCores: readonly CachedSquircleCore[]
}

function isInteractiveWidgetControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  return target.closest('button, a, input, textarea, select, [data-no-drag="true"]') !== null
}

/**
 * Snapshot stage bounds, grid geometry, and every merge-eligible squircle core
 * on `pageIndex` ONCE on drag start or page flip. Compensates any active
 * carousel horizontal slide transform so coordinates reflect the settled page.
 */
function captureDragGeometry(
  workingBase: DesktopLayoutV1,
  pageIndex: number,
  hasTempTrailingPage: boolean,
  visibleCols: number,
  visibleRows: number,
  stageEl: HTMLDivElement | null,
  gridEl: HTMLDivElement | null,
  draggedItemId: string,
  sourceFolderId: string | null,
): DragGeometryCache {
  const projectedWorking = projectLayoutForViewport(workingBase, visibleCols, visibleRows)
  const stageRect = stageEl?.getBoundingClientRect()
  const stageLeft = stageRect?.left ?? 0
  const stageRight = stageRect?.right ?? 0
  const stageWidth = stageRect?.width ?? 0

  if (!gridEl) {
    return {
      pageIndex,
      hasTempTrailingPage,
      stageLeft,
      stageRight,
      stageWidth,
      hasGrid: false,
      gridLeft: 0,
      gridTop: 0,
      gridWidth: 0,
      gridHeight: 0,
      projectedWorking,
      squircleCores: [],
    }
  }

  const rawGridRect = gridEl.getBoundingClientRect()
  if (rawGridRect.width <= 0 || rawGridRect.height <= 0) {
    return {
      pageIndex,
      hasTempTrailingPage,
      stageLeft,
      stageRight,
      stageWidth,
      hasGrid: false,
      gridLeft: 0,
      gridTop: 0,
      gridWidth: 0,
      gridHeight: 0,
      projectedWorking,
      squircleCores: [],
    }
  }

  // Compensate carousel horizontal translation so newly flipped pages have
  // accurate settled coordinates immediately before the 420ms slide completes.
  let slideOffsetX = 0
  const slideEl = gridEl.closest<HTMLElement>('.dsh-lp-page-slide')
  const viewportEl = gridEl.closest<HTMLElement>('.dsh-lp-carousel-viewport')
  if (slideEl && viewportEl) {
    slideOffsetX = viewportEl.getBoundingClientRect().left - slideEl.getBoundingClientRect().left
  }

  const gridLeft = rawGridRect.left + slideOffsetX
  const gridTop = rawGridRect.top
  const gridWidth = rawGridRect.width
  const gridHeight = rawGridRect.height

  const projectedPage = projectedWorking[pageIndex]
  const squircleCores: CachedSquircleCore[] = []

  if (projectedPage) {
    const pCols = projectedPage.cols
    const pRows = projectedPage.rows
    const style = getComputedStyle(gridEl)
    const colGap = Number.parseFloat(style.columnGap) || 0
    const rowGap = Number.parseFloat(style.rowGap) || 0
    const cellWidth = (gridWidth - colGap * Math.max(0, pCols - 1)) / pCols
    const cellHeight = (gridHeight - rowGap * Math.max(0, pRows - 1)) / pRows

    if (cellWidth > 0 && cellHeight > 0) {
      for (const placed of projectedPage.items) {
        const item = placed.item
        if (item.kind !== 'app' && item.kind !== 'folder') continue
        if (item.itemId === draggedItemId || item.itemId === sourceFolderId) continue

        const cellLeft = gridLeft + placed.col * (cellWidth + colGap)
        const cellTop = gridTop + placed.row * (cellHeight + rowGap)
        const cellW = placed.colSpan * cellWidth + (placed.colSpan - 1) * colGap
        const cellH = placed.rowSpan * cellHeight + (placed.rowSpan - 1) * rowGap
        const cellCenterX = cellLeft + cellW / 2
        const cellCenterY = cellTop + cellH / 2

        const squircle = gridEl.querySelector<HTMLElement>(
          `[data-lp-item-id="${CSS.escape(item.itemId)}"] [data-lp-squircle="true"]`,
        )
        const squircleRect = squircle?.getBoundingClientRect()
        if (!squircle || !squircleRect || squircleRect.width <= 0 || squircleRect.height <= 0) {
          continue
        }
        const cellEl = squircle.closest<HTMLElement>('.dsh-lp-grid-cell')
        const cellElRect = cellEl?.getBoundingClientRect()
        const offsetX = cellElRect
          ? squircleRect.left + squircleRect.width / 2 - (cellElRect.left + cellElRect.width / 2)
          : 0
        const offsetY = cellElRect
          ? squircleRect.top + squircleRect.height / 2 - (cellElRect.top + cellElRect.height / 2)
          : 0

        squircleCores.push({
          itemId: item.itemId,
          kind: item.kind,
          centerX: cellCenterX + offsetX,
          centerY: cellCenterY + offsetY,
          halfCoreW: squircleRect.width * (0.5 - MERGE_CORE_INSET_RATIO),
          halfCoreH: squircleRect.height * (0.5 - MERGE_CORE_INSET_RATIO),
        })
      }
    }
  }

  return {
    pageIndex,
    hasTempTrailingPage,
    stageLeft,
    stageRight,
    stageWidth,
    hasGrid: true,
    gridLeft,
    gridTop,
    gridWidth,
    gridHeight,
    projectedWorking,
    squircleCores,
  }
}

/** Pure arithmetic 60% squircle-core hit-test against the cached geometry. */
function hitTestMergeCandidate(
  cores: readonly CachedSquircleCore[],
  clientX: number,
  clientY: number,
): HitMergeCandidate | null {
  for (let i = 0; i < cores.length; i += 1) {
    const core = cores[i]!
    if (
      Math.abs(clientX - core.centerX) <= core.halfCoreW &&
      Math.abs(clientY - core.centerY) <= core.halfCoreH
    ) {
      return { itemId: core.itemId, kind: core.kind }
    }
  }
  return null
}

/** Pure arithmetic grid-cell hit-test against the cached grid rect. */
function computeCellFromCachedRect(
  cache: DragGeometryCache,
  clientX: number,
  clientY: number,
  visibleCols: number,
  visibleRows: number,
): { col: number; row: number } | null {
  if (!cache.hasGrid || cache.gridWidth <= 0 || cache.gridHeight <= 0) return null
  const relX = Math.max(0, Math.min(cache.gridWidth - 1, clientX - cache.gridLeft))
  const relY = Math.max(0, Math.min(cache.gridHeight - 1, clientY - cache.gridTop))
  const rawCol = Math.floor((relX / cache.gridWidth) * visibleCols)
  const rawRow = Math.floor((relY / cache.gridHeight) * visibleRows)
  return {
    col: Math.max(0, Math.min(visibleCols - 1, rawCol)),
    row: Math.max(0, Math.min(visibleRows - 1, rawRow)),
  }
}

function computeCellFromPoint(
  gridEl: HTMLDivElement | null,
  clientX: number,
  clientY: number,
  visibleCols: number,
  visibleRows: number,
): { col: number; row: number } | null {
  if (!gridEl) return null
  const rect = gridEl.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left))
  const relY = Math.max(0, Math.min(rect.height - 1, clientY - rect.top))
  const rawCol = Math.floor((relX / rect.width) * visibleCols)
  const rawRow = Math.floor((relY / rect.height) * visibleRows)
  return {
    col: Math.max(0, Math.min(visibleCols - 1, rawCol)),
    row: Math.max(0, Math.min(visibleRows - 1, rawRow)),
  }
}

function mapDisplayCellToCanonical(
  projectedPages: readonly ProjectedLayoutPage[],
  displayPageIndex: number,
  cell: { readonly col: number; readonly row: number },
  visibleCols: number,
  visibleRows: number,
  canonicalCols: number = CANONICAL_GRID_COLS,
  canonicalRows: number = CANONICAL_GRID_ROWS,
): { readonly canonicalPageIndex: number; readonly col: number; readonly row: number } {
  const slice = projectedPages[displayPageIndex]
  const canonicalPageIndex = slice?.sourcePageIndex ?? Math.max(0, displayPageIndex)

  if (visibleCols >= canonicalCols && visibleRows >= canonicalRows) {
    return {
      canonicalPageIndex,
      col: Math.max(0, Math.min(canonicalCols - 1, cell.col)),
      row: Math.max(0, Math.min(canonicalRows - 1, cell.row)),
    }
  }

  if (slice) {
    const occupant = slice.items.find(
      (placed) =>
        cell.col >= placed.col &&
        cell.col < placed.col + placed.colSpan &&
        cell.row >= placed.row &&
        cell.row < placed.row + placed.rowSpan,
    )
    if (occupant) {
      return {
        canonicalPageIndex,
        col: Math.max(0, Math.min(canonicalCols - 1, occupant.item.col)),
        row: Math.max(0, Math.min(canonicalRows - 1, occupant.item.row)),
      }
    }
    const linearIdx =
      slice.subPageIndex * visibleCols * visibleRows + cell.row * visibleCols + cell.col
    const maxCanonicalSlot = canonicalCols * canonicalRows - 1
    const clamped = Math.max(0, Math.min(maxCanonicalSlot, linearIdx))
    return {
      canonicalPageIndex,
      col: clamped % canonicalCols,
      row: Math.floor(clamped / canonicalCols),
    }
  }

  return {
    canonicalPageIndex,
    col: Math.max(0, Math.min(canonicalCols - 1, cell.col)),
    row: Math.max(0, Math.min(canonicalRows - 1, cell.row)),
  }
}

/**
 * Manage desktop drag-and-drop gestures, live reflow previews, merge timers,
 * and edge page flipping.
 */
export function useDesktopDrag(options: UseDesktopDragOptions): UseDesktopDragResult {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const ghostRef = useRef<HTMLDivElement | null>(null)
  const [activeDrag, setActiveDrag] = useState<ActiveDesktopDrag | null>(null)
  const [settlingGhost, setSettlingGhost] = useState<SettlingDesktopGhost | null>(null)
  const [previewLayout, setPreviewLayout] = useState<DesktopLayoutV1 | null>(null)

  const pendingRef = useRef<PendingDragState | null>(null)
  const activeRef = useRef<ActiveDesktopDrag | null>(null)
  const previewRef = useRef<DesktopLayoutV1 | null>(null)
  const baseLayoutRef = useRef<DesktopLayoutV1>(options.layout)
  const geometryCacheRef = useRef<DragGeometryCache | null>(null)
  const clickSuppressionRef = useRef<ClickSuppression | null>(null)
  const clickSuppression =
    clickSuppressionRef.current ?? (clickSuppressionRef.current = createBrowserClickSuppression())

  const mergeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mergeCandidateIdRef = useRef<string | null>(null)
  const edgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const edgeDirectionRef = useRef<'left' | 'right' | null>(null)
  const moveRafRef = useRef<number | null>(null)
  const pendingMoveRef = useRef<{ readonly clientX: number; readonly clientY: number } | null>(null)
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settleRafRef = useRef<number | null>(null)
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  const clearSettle = useCallback((): void => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
    if (settleRafRef.current !== null) {
      cancelAnimationFrame(settleRafRef.current)
      settleRafRef.current = null
    }
    setSettlingGhost(null)
  }, [])

  const clearTimers = useCallback((): void => {
    if (mergeTimerRef.current !== null) {
      clearTimeout(mergeTimerRef.current)
      mergeTimerRef.current = null
    }
    mergeCandidateIdRef.current = null
    if (edgeTimerRef.current !== null) {
      clearTimeout(edgeTimerRef.current)
      edgeTimerRef.current = null
    }
    edgeDirectionRef.current = null
    if (moveRafRef.current !== null) {
      cancelAnimationFrame(moveRafRef.current)
      moveRafRef.current = null
    }
    pendingMoveRef.current = null
  }, [])

  const applyGhostTransform = useCallback((x: number, y: number): void => {
    const el = ghostRef.current
    if (!el) return
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.06)`
  }, [])

  /** Arm click suppression for the trailing click that follows this drag's pointerup. */
  const markSuppressClick = useCallback((): void => {
    clickSuppression.arm()
  }, [clickSuppression])

  /**
   * Only after pointerup: the trailing click arrives in the same input turn,
   * then the next macrotask disarms suppression if no click was dispatched
   * (e.g. drop on empty canvas) so a genuine following click is never eaten.
   */
  const scheduleSuppressClickExpiry = useCallback((): void => {
    clickSuppression.expireAfterPointerUp()
  }, [clickSuppression])

  /**
   * Consume suppression for the single trailing click after a drag. Consuming
   * (rather than peeking at a time window) keeps long drags from activating the
   * tile under the pointer while still allowing the very next real click.
   */
  const shouldSuppressClick = useCallback((): boolean => {
    return clickSuppression.consume()
  }, [clickSuppression])

  /** A fresh pointer press always begins a new interaction; drop any stale suppression. */
  const resetClickSuppression = useCallback((): void => {
    clickSuppression.reset()
  }, [clickSuppression])

  const activeCleanupRef = useRef<(() => void) | null>(null)
  const gestureGenerationRef = useRef(0)
  const capturedPointerRef = useRef<{
    readonly el: Element
    readonly pointerId: number
    readonly generation: number
  } | null>(null)

  const releaseCapturedPointer = useCallback((): void => {
    const captured = capturedPointerRef.current
    capturedPointerRef.current = null
    if (!captured) return
    try {
      if (captured.el.hasPointerCapture?.(captured.pointerId)) {
        captured.el.releasePointerCapture?.(captured.pointerId)
      }
    } catch {
      // Ignore release errors when the element is already detached or capture was lost.
    }
  }, [])

  const resetAllDragState = useCallback(
    (restorePage: boolean): void => {
      gestureGenerationRef.current += 1
      activeCleanupRef.current?.()
      releaseCapturedPointer()
      clearTimers()
      clearSettle()
      const current = activeRef.current
      pendingRef.current = null
      activeRef.current = null
      previewRef.current = null
      geometryCacheRef.current = null
      setActiveDrag(null)
      setPreviewLayout(null)
      clickSuppression.reset()
      if (
        restorePage &&
        current &&
        (current.hasTempTrailingPage || current.currentPageIndex !== current.originPageIndex)
      ) {
        const projectedCount = projectLayoutForViewport(
          optionsRef.current.layout,
          optionsRef.current.visibleCols,
          optionsRef.current.visibleRows,
        ).length
        const safeIdx = resolveRestoredOriginPageIndex({
          restorePage,
          hasTempTrailingPage: current.hasTempTrailingPage,
          originPageIndex: current.originPageIndex,
          currentPageIndex: current.currentPageIndex,
          projectedPageCount: projectedCount,
        })
        if (safeIdx !== null) {
          optionsRef.current.onPageChange(safeIdx)
        }
      }
    },
    [clearSettle, clearTimers, clickSuppression],
  )

  const cancelDrag = useCallback((): void => {
    resetAllDragState(true)
  }, [resetAllDragState])

  const computeWorkingLayout = useCallback(
    (base: DesktopLayoutV1, hasTempTrailingPage: boolean): DesktopLayoutV1 => {
      if (!hasTempTrailingPage) return base
      return {
        version: 1,
        pages: [...base.pages, createEmptyPage(createPageId(base.pages))],
      }
    },
    [],
  )

  const refreshGeometryCache = useCallback(
    (drag: ActiveDesktopDrag): DragGeometryCache => {
      const workingBase = computeWorkingLayout(baseLayoutRef.current, drag.hasTempTrailingPage)
      const cache = captureDragGeometry(
        workingBase,
        drag.currentPageIndex,
        drag.hasTempTrailingPage,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows,
        optionsRef.current.stageRef.current,
        optionsRef.current.getActiveGridElement(drag.currentPageIndex),
        drag.item.itemId,
        drag.sourceFolderId,
      )
      geometryCacheRef.current = cache
      return cache
    },
    [computeWorkingLayout],
  )

  const refreshPreview = useCallback(
    (drag: ActiveDesktopDrag): void => {
      const canonicalCols = optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS
      const canonicalRows = optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS
      const workingBase = computeWorkingLayout(baseLayoutRef.current, drag.hasTempTrailingPage)
      if (drag.armedMerge !== null || drag.mergeCandidate !== null) {
        previewRef.current = workingBase
        setPreviewLayout(workingBase)
        return
      }
      if (drag.sourceFolderId !== null) {
        // Show the extracted app landing at the hovered cell without prematurely altering the persisted layout.
        const extractedPreview = extractAppFromFolder(
          workingBase,
          drag.sourceFolderId,
          drag.item.itemId,
          {
            pageIndex: drag.canonicalPageIndex,
            col: drag.targetCol,
            row: drag.targetRow,
          },
          canonicalCols,
          canonicalRows,
        )
        previewRef.current = extractedPreview
        setPreviewLayout(extractedPreview)
        return
      }
      const nextPreview = computeDragPreview(
        workingBase,
        drag.item,
        drag.canonicalPageIndex,
        drag.targetCol,
        drag.targetRow,
        canonicalCols,
        canonicalRows,
      )
      previewRef.current = nextPreview
      setPreviewLayout(nextPreview)
    },
    [computeWorkingLayout],
  )

  const armEdgeFlip = useCallback(
    (direction: 'left' | 'right' | null): void => {
      if (edgeDirectionRef.current === direction) return
      if (edgeTimerRef.current !== null) {
        clearTimeout(edgeTimerRef.current)
        edgeTimerRef.current = null
      }
      edgeDirectionRef.current = direction

      if (direction !== null) {
        // Edge navigation takes precedence over folder merge; cancel any dwell
        // so a timer from the old page can never commit against a stale target.
        if (mergeTimerRef.current !== null) {
          clearTimeout(mergeTimerRef.current)
          mergeTimerRef.current = null
        }
        mergeCandidateIdRef.current = null
      }

      const cur = activeRef.current
      if (!cur) return

      const shouldClearMerge =
        direction !== null && (cur.mergeCandidate !== null || cur.armedMerge !== null)
      if (shouldClearMerge || cur.armedEdge !== direction) {
        const updated: ActiveDesktopDrag = {
          ...cur,
          pointerX: lastPointerRef.current.x,
          pointerY: lastPointerRef.current.y,
          ...(shouldClearMerge ? { mergeCandidate: null, armedMerge: null } : {}),
          armedEdge: direction,
        }
        activeRef.current = updated
        setActiveDrag(updated)
      }

      if (direction === null) return

      edgeTimerRef.current = setTimeout(() => {
        edgeTimerRef.current = null
        edgeDirectionRef.current = null
        const live = activeRef.current
        if (!live) return
        if (mergeTimerRef.current !== null) {
          clearTimeout(mergeTimerRef.current)
          mergeTimerRef.current = null
        }
        mergeCandidateIdRef.current = null

        const workingBase = computeWorkingLayout(baseLayoutRef.current, live.hasTempTrailingPage)
        const projectedWorking = projectLayoutForViewport(
          workingBase,
          optionsRef.current.visibleCols,
          optionsRef.current.visibleRows,
        )
        const totalDisplayPages = projectedWorking.length

        if (direction === 'left' && live.currentPageIndex > 0) {
          const nextPageIndex = live.currentPageIndex - 1
          const nextCanonical = projectedWorking[nextPageIndex]?.sourcePageIndex ?? nextPageIndex
          const nextDrag: ActiveDesktopDrag = {
            ...live,
            pointerX: lastPointerRef.current.x,
            pointerY: lastPointerRef.current.y,
            currentPageIndex: nextPageIndex,
            canonicalPageIndex: nextCanonical,
            mergeCandidate: null,
            armedMerge: null,
            armedEdge: null,
          }
          activeRef.current = nextDrag
          geometryCacheRef.current = null
          setActiveDrag(nextDrag)
          optionsRef.current.onPageChange(nextPageIndex)
          refreshGeometryCache(nextDrag)
          refreshPreview(nextDrag)
          return
        }

        if (direction === 'right') {
          if (live.currentPageIndex + 1 < totalDisplayPages) {
            const nextPageIndex = live.currentPageIndex + 1
            const nextCanonical = projectedWorking[nextPageIndex]?.sourcePageIndex ?? nextPageIndex
            const nextDrag: ActiveDesktopDrag = {
              ...live,
              pointerX: lastPointerRef.current.x,
              pointerY: lastPointerRef.current.y,
              currentPageIndex: nextPageIndex,
              canonicalPageIndex: nextCanonical,
              mergeCandidate: null,
              armedMerge: null,
              armedEdge: null,
            }
            activeRef.current = nextDrag
            geometryCacheRef.current = null
            setActiveDrag(nextDrag)
            optionsRef.current.onPageChange(nextPageIndex)
            refreshGeometryCache(nextDrag)
            refreshPreview(nextDrag)
            return
          }
          // On last page: allow spawning one temporary blank page if the current canonical page has other items.
          const currentCanonicalPage = baseLayoutRef.current.pages[live.canonicalPageIndex]
          const hasOtherContent =
            (currentCanonicalPage?.items.some((it) => it.itemId !== live.item.itemId) ?? false) ||
            live.sourceFolderId !== null
          if (!live.hasTempTrailingPage && hasOtherContent) {
            const nextDisplayIndex = totalDisplayPages
            const nextCanonicalIndex = baseLayoutRef.current.pages.length
            const nextDrag: ActiveDesktopDrag = {
              ...live,
              pointerX: lastPointerRef.current.x,
              pointerY: lastPointerRef.current.y,
              currentPageIndex: nextDisplayIndex,
              canonicalPageIndex: nextCanonicalIndex,
              targetCol: 0,
              targetRow: 0,
              mergeCandidate: null,
              armedMerge: null,
              armedEdge: null,
              hasTempTrailingPage: true,
            }
            activeRef.current = nextDrag
            // Temp trailing page mounts after React commit; leave cache null so the next rAF captures it once mounted.
            geometryCacheRef.current = null
            setActiveDrag(nextDrag)
            optionsRef.current.onPageChange(nextDisplayIndex)
            refreshPreview(nextDrag)
          }
        }
      }, EDGE_FLIP_MS)
    },
    [computeWorkingLayout, refreshGeometryCache, refreshPreview],
  )

  const processDragFrame = useCallback((): void => {
    moveRafRef.current = null
    const move = pendingMoveRef.current
    pendingMoveRef.current = null
    const active = activeRef.current
    if (!move || !active) return

    const { clientX, clientY } = move

    // 0. Update GPU-composited ghost transform immediately inside this single rAF tick.
    applyGhostTransform(clientX - active.offsetX, clientY - active.offsetY)

    // Ensure geometry cache is present for the active page (lazy capture only on start / page flip).
    let cache = geometryCacheRef.current
    if (
      !cache ||
      cache.pageIndex !== active.currentPageIndex ||
      cache.hasTempTrailingPage !== active.hasTempTrailingPage ||
      !cache.hasGrid
    ) {
      cache = refreshGeometryCache(active)
    }

    const projectedWorking = cache.projectedWorking
    const totalDisplayPages = projectedWorking.length

    // 1. Check left/right edge-drag hotzones and optional strict zone bounds.
    const currentCanonicalPage = baseLayoutRef.current.pages[active.canonicalPageIndex]
    const hasOtherContentOnPage =
      (currentCanonicalPage?.items.some((it) => it.itemId !== active.item.itemId) ?? false) ||
      active.sourceFolderId !== null
    const canFlipLeft = active.currentPageIndex > 0
    const canFlipRight =
      active.currentPageIndex + 1 < totalDisplayPages ||
      (!active.hasTempTrailingPage && hasOtherContentOnPage)

    const edgeZoneWidthPx = optionsRef.current.edgeZoneWidthPx ?? EDGE_ZONE_WIDTH_PX
    const strictZoneBounds = optionsRef.current.strictZoneBounds ?? false
    const allowFolderMerge = optionsRef.current.allowFolderMerge ?? true

    const bounds = evaluateZoneDragBounds({
      clientX,
      stageLeft: cache.stageLeft,
      stageRight: cache.stageRight,
      edgeZoneWidthPx,
      strictZoneBounds,
      canFlipLeft,
      canFlipRight,
    })

    if (bounds.isOutside) {
      armEdgeFlip(null)
      if (mergeTimerRef.current !== null) {
        clearTimeout(mergeTimerRef.current)
        mergeTimerRef.current = null
      }
      mergeCandidateIdRef.current = null
      const live = activeRef.current
      if (live) {
        if (previewRef.current !== null) {
          previewRef.current = null
          setPreviewLayout(null)
        }
        if (
          !live.isPointerOutsideZone ||
          live.mergeCandidate !== null ||
          live.armedMerge !== null ||
          live.armedEdge !== null
        ) {
          const outsideState: ActiveDesktopDrag = {
            ...live,
            pointerX: clientX,
            pointerY: clientY,
            mergeCandidate: null,
            armedMerge: null,
            armedEdge: null,
            isPointerOutsideZone: true,
          }
          activeRef.current = outsideState
          setActiveDrag(outsideState)
        }
      }
      return
    }

    const inEdgeZone = bounds.edgeDirection !== null
    armEdgeFlip(bounds.edgeDirection)
    if (inEdgeZone) {
      const live = activeRef.current
      if (
        live &&
        (live.isPointerOutsideZone || live.mergeCandidate !== null || live.armedMerge !== null)
      ) {
        const cleaned: ActiveDesktopDrag = {
          ...live,
          pointerX: clientX,
          pointerY: clientY,
          mergeCandidate: null,
          armedMerge: null,
          isPointerOutsideZone: false,
        }
        activeRef.current = cleaned
        setActiveDrag(cleaned)
      }
      return
    }

    // 2. Check 60% center-zone folder merge eligibility via pure arithmetic on cached cores.
    if (allowFolderMerge && active.item.kind === 'app' && active.sourceFolderId === null) {
      const hit = hitTestMergeCandidate(cache.squircleCores, clientX, clientY)
      if (hit) {
        if (mergeCandidateIdRef.current !== hit.itemId) {
          if (mergeTimerRef.current !== null) clearTimeout(mergeTimerRef.current)
          mergeCandidateIdRef.current = hit.itemId
          const pendingCandidate: ActiveDesktopDrag = {
            ...active,
            pointerX: clientX,
            pointerY: clientY,
            mergeCandidate: { targetId: hit.itemId, targetKind: hit.kind },
            armedMerge: null,
            isPointerOutsideZone: false,
          }
          activeRef.current = pendingCandidate
          setActiveDrag(pendingCandidate)
          // Suspend reflow so the candidate stays stationary under the pointer
          // for the entire 350ms dwell; releasing early simply leaves the layout untouched.
          previewRef.current = null
          setPreviewLayout(null)
          const expectedPageIndex = active.currentPageIndex
          mergeTimerRef.current = setTimeout(() => {
            mergeTimerRef.current = null
            const cur = activeRef.current
            if (
              !cur ||
              cur.isPointerOutsideZone ||
              mergeCandidateIdRef.current !== hit.itemId ||
              cur.currentPageIndex !== expectedPageIndex
            ) {
              return
            }
            if (
              !baseLayoutRef.current.pages[cur.canonicalPageIndex]?.items.some(
                (item) => item.itemId === hit.itemId,
              )
            ) {
              return
            }
            const armed: ActiveDesktopDrag = {
              ...cur,
              pointerX: lastPointerRef.current.x,
              pointerY: lastPointerRef.current.y,
              mergeCandidate: { targetId: hit.itemId, targetKind: hit.kind },
              armedMerge: { targetId: hit.itemId, targetKind: hit.kind },
            }
            activeRef.current = armed
            setActiveDrag(armed)
            refreshPreview(armed)
          }, MERGE_HOVER_MS)
        }
        return
      }
    }

    // Pointer left any merge core: cancel timer and disarm.
    if (mergeTimerRef.current !== null) {
      clearTimeout(mergeTimerRef.current)
      mergeTimerRef.current = null
    }
    mergeCandidateIdRef.current = null
    if (active.isPointerOutsideZone || active.armedMerge !== null || active.mergeCandidate !== null) {
      const disarmed: ActiveDesktopDrag = {
        ...active,
        pointerX: clientX,
        pointerY: clientY,
        mergeCandidate: null,
        armedMerge: null,
        isPointerOutsideZone: false,
      }
      activeRef.current = disarmed
      setActiveDrag(disarmed)
    }

    // 3. Compute hovered grid cell from cached rect and map back to canonical coordinates.
    const cell = computeCellFromCachedRect(
      cache,
      clientX,
      clientY,
      optionsRef.current.visibleCols,
      optionsRef.current.visibleRows,
    )
    if (!cell) return

    const canonicalTarget = mapDisplayCellToCanonical(
      projectedWorking,
      active.currentPageIndex,
      cell,
      optionsRef.current.visibleCols,
      optionsRef.current.visibleRows,
      optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
      optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS,
    )

    const live = activeRef.current
    if (!live) return
    if (
      canonicalTarget.canonicalPageIndex === live.canonicalPageIndex &&
      canonicalTarget.col === live.targetCol &&
      canonicalTarget.row === live.targetRow &&
      previewRef.current !== null
    ) {
      return
    }

    const nextDrag: ActiveDesktopDrag = {
      ...live,
      pointerX: clientX,
      pointerY: clientY,
      canonicalPageIndex: canonicalTarget.canonicalPageIndex,
      targetCol: canonicalTarget.col,
      targetRow: canonicalTarget.row,
    }
    activeRef.current = nextDrag
    setActiveDrag(nextDrag)
    refreshPreview(nextDrag)
  }, [applyGhostTransform, armEdgeFlip, refreshGeometryCache, refreshPreview])

  const handlePointerMove = useCallback(
    (event: PointerEvent): void => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY }
      const pending = pendingRef.current
      if (pending && event.pointerId === pending.pointerId && !activeRef.current) {
        const dist = Math.hypot(event.clientX - pending.startX, event.clientY - pending.startY)
        if (dist < DRAG_THRESHOLD_PX) return

        window.getSelection?.()?.removeAllRanges()
        baseLayoutRef.current = optionsRef.current.layout
        const projectedBase = projectLayoutForViewport(
          baseLayoutRef.current,
          optionsRef.current.visibleCols,
          optionsRef.current.visibleRows,
        )
        const startDisplayPage = Math.max(
          0,
          Math.min(optionsRef.current.activePageIndex, Math.max(0, projectedBase.length - 1)),
        )
        const startCanonicalPage =
          projectedBase[startDisplayPage]?.sourcePageIndex ?? startDisplayPage
        const started: ActiveDesktopDrag = {
          pointerId: pending.pointerId,
          item: pending.item,
          sourceFolderId: null,
          originPageIndex: pending.originPageIndex,
          currentPageIndex: startDisplayPage,
          canonicalPageIndex: startCanonicalPage,
          targetCol: pending.item.col,
          targetRow: pending.item.row,
          pointerX: event.clientX,
          pointerY: event.clientY,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          ghostWidth: pending.ghostWidth,
          ghostHeight: pending.ghostHeight,
          mergeCandidate: null,
          armedMerge: null,
          armedEdge: null,
          hasTempTrailingPage: false,
          isPointerOutsideZone: false,
        }
        pendingRef.current = null
        activeRef.current = started
        setActiveDrag(started)
        markSuppressClick()
        refreshGeometryCache(started)
        refreshPreview(started)
        pendingMoveRef.current = { clientX: event.clientX, clientY: event.clientY }
        if (moveRafRef.current === null) {
          moveRafRef.current = requestAnimationFrame(processDragFrame)
        }
        return
      }

      const active = activeRef.current
      if (!active || event.pointerId !== active.pointerId) return

      pendingMoveRef.current = { clientX: event.clientX, clientY: event.clientY }
      if (moveRafRef.current === null) {
        moveRafRef.current = requestAnimationFrame(processDragFrame)
      }
    },
    [markSuppressClick, processDragFrame, refreshGeometryCache, refreshPreview],
  )

  const handlePointerUp = useCallback((event?: PointerEvent): boolean => {
    if (pendingRef.current && !activeRef.current) {
      if (event && event.pointerId !== pendingRef.current.pointerId) return false
      pendingRef.current = null
      return true
    }
    const active = activeRef.current
    if (!active) return false
    if (event && event.pointerId !== active.pointerId) return false

    if (active.isPointerOutsideZone) {
      resetAllDragState(true)
      return true
    }

    clearTimers()
    geometryCacheRef.current = null
    const base = baseLayoutRef.current
    const working = computeWorkingLayout(base, active.hasTempTrailingPage)
    let committed: DesktopLayoutV1

    const allowFolderMerge = optionsRef.current.allowFolderMerge ?? true
    const mergeTargetStillOnPage =
      allowFolderMerge &&
      active.armedMerge !== null &&
      (baseLayoutRef.current.pages[active.canonicalPageIndex]?.items.some(
        (item) => item.itemId === active.armedMerge?.targetId,
      ) ??
        false)

    if (active.armedMerge !== null && mergeTargetStillOnPage && active.item.kind === 'app') {
      committed =
        active.armedMerge.targetKind === 'app'
          ? mergeAppsIntoFolder(
              base,
              active.item.itemId,
              active.armedMerge.targetId,
              optionsRef.current.defaultFolderTitle,
            )
          : addAppToFolder(base, active.item.itemId, active.armedMerge.targetId)
    } else if (active.mergeCandidate !== null) {
      // Released before the 350ms dwell completed: keep the original layout intact.
      committed = base
    } else if (active.sourceFolderId !== null) {
      committed = extractAppFromFolder(
        working,
        active.sourceFolderId,
        active.item.itemId,
        {
          pageIndex: active.canonicalPageIndex,
          col: active.targetCol,
          row: active.targetRow,
        },
        optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
        optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS,
      )
    } else {
      committed =
        previewRef.current ??
        computeDragPreview(
          working,
          active.item,
          active.canonicalPageIndex,
          active.targetCol,
          active.targetRow,
          optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
          optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS,
        )
    }

    const pruned = pruneEmptyTrailingPages(committed)
    const clampedPage = Math.max(0, Math.min(active.canonicalPageIndex, pruned.pages.length - 1))
    const wasMerged =
      active.armedMerge !== null && mergeTargetStillOnPage && active.item.kind === 'app'
    const fromX = lastPointerRef.current.x - active.offsetX
    const fromY = lastPointerRef.current.y - active.offsetY
    const settledItem = active.item
    const settledWidth = active.ghostWidth
    const settledHeight = active.ghostHeight
    const targetDisplayPage = active.currentPageIndex

    activeRef.current = null
    previewRef.current = null
    setActiveDrag(null)
    setPreviewLayout(null)
    optionsRef.current.onCommitLayout(pruned, clampedPage)

    if (!wasMerged && !prefersReducedMotion()) {
      clearSettle()
      setSettlingGhost({
        item: settledItem,
        ghostWidth: settledWidth,
        ghostHeight: settledHeight,
        fromX,
        fromY,
        toX: fromX,
        toY: fromY,
        settling: false,
      })
      settleRafRef.current = requestAnimationFrame(() => {
        settleRafRef.current = null
        const gridEl = optionsRef.current.getActiveGridElement(targetDisplayPage)
        const escapedId = CSS.escape(settledItem.itemId)
        const landedNode =
          gridEl?.querySelector<HTMLElement>(`[data-lp-item-id="${escapedId}"]`) ??
          document.querySelector<HTMLElement>(`[data-lp-item-id="${escapedId}"]`)
        const rect = landedNode?.getBoundingClientRect()
        if (!rect || rect.width <= 0 || rect.height <= 0) {
          setSettlingGhost(null)
          return
        }
        const targetX = rect.left
        const targetY = rect.top
        setSettlingGhost((prev) =>
          prev && prev.item.itemId === settledItem.itemId
            ? {
                ...prev,
                toX: targetX,
                toY: targetY,
                settling: true,
              }
            : prev,
        )
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null
          setSettlingGhost(null)
        }, GHOST_SETTLE_DURATION_MS + 20)
      })
    }

    // No-op when the drag never armed suppression; otherwise disarms in the
    // next macrotask unless the trailing click consumes it first.
    scheduleSuppressClickExpiry()
    return true
  }, [clearSettle, clearTimers, computeWorkingLayout, resetAllDragState, scheduleSuppressClickExpiry])

  // Attach global pointer/key listeners whenever a pending or active drag exists.
  const bindWindowListeners = useCallback((): (() => void) => {
    const generation = gestureGenerationRef.current
    const onMove = (event: PointerEvent): void => {
      if (generation !== gestureGenerationRef.current) return
      const owner = activeRef.current?.pointerId ?? pendingRef.current?.pointerId
      if (owner !== undefined && event.pointerId === owner && event.buttons === 0) {
        if (handlePointerUp(event)) cleanup()
        return
      }
      handlePointerMove(event)
    }
    const onUp = (event: PointerEvent): void => {
      if (generation !== gestureGenerationRef.current) return
      if (handlePointerUp(event)) cleanup()
    }
    const onCancel = (event: PointerEvent): void => {
      if (generation !== gestureGenerationRef.current) return
      const owner = activeRef.current?.pointerId ?? pendingRef.current?.pointerId
      if (owner !== undefined && event.pointerId !== owner) return
      resetAllDragState(true)
      cleanup()
    }
    const onLostPointerCapture = (event: Event): void => {
      if (generation !== gestureGenerationRef.current) return
      const captured = capturedPointerRef.current
      if (!captured || captured.generation !== generation) return
      if (event.target !== captured.el) return
      const pointerEvent = 'pointerId' in event ? (event as PointerEvent) : null
      const pointerId = pointerEvent?.pointerId
      if (pointerId !== undefined && pointerId !== captured.pointerId) return
      // Clear capture reference; keep tracking via window listeners when an active
      // drag is running or the primary button is still pressed (e.g. DOM reflow
      // during live reorder or delayed release from a folder handoff).
      capturedPointerRef.current = null
      const buttonsStillPressed = pointerEvent !== null && (pointerEvent.buttons & 1) !== 0
      if (activeRef.current !== null || buttonsStillPressed) return
      resetAllDragState(true)
      cleanup()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (generation !== gestureGenerationRef.current) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        resetAllDragState(true)
        cleanup()
      }
    }
    const onBlur = (): void => {
      if (generation !== gestureGenerationRef.current) return
      resetAllDragState(true)
      cleanup()
    }

    const cleanup = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('lostpointercapture', onLostPointerCapture, true)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('blur', onBlur)
      activeCleanupRef.current = null
      releaseCapturedPointer()
    }

    activeCleanupRef.current?.()
    activeCleanupRef.current = cleanup
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('lostpointercapture', onLostPointerCapture, true)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('blur', onBlur)
    return cleanup
  }, [handlePointerMove, handlePointerUp, releaseCapturedPointer, resetAllDragState])

  useEffect(() => {
    if (options.disabled && (activeRef.current || pendingRef.current)) {
      cancelDrag()
    }
  }, [options.disabled, cancelDrag])

  useEffect(() => {
    return () => {
      activeCleanupRef.current?.()
      releaseCapturedPointer()
      clearTimers()
      clearSettle()
      geometryCacheRef.current = null
      clickSuppression.reset()
    }
  }, [clearSettle, clearTimers, clickSuppression, releaseCapturedPointer])

  const onItemPointerDown = useCallback(
    (
      event: React.PointerEvent<HTMLElement>,
      item: DesktopItem,
      pageIndex: number,
    ): void => {
      if (optionsRef.current.disabled) return
      if (event.button !== 0) return
      if (activeRef.current || pendingRef.current) return
      if (item.kind === 'widget' && isInteractiveWidgetControl(event.target)) return

      clearSettle()
      resetClickSuppression()
      const generation = (gestureGenerationRef.current += 1)
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId)
        capturedPointerRef.current = {
          el: event.currentTarget,
          pointerId: event.pointerId,
          generation,
        }
      } catch {
        capturedPointerRef.current = null
      }
      const rect = event.currentTarget.getBoundingClientRect()
      pendingRef.current = {
        pointerId: event.pointerId,
        item,
        originPageIndex: pageIndex,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        ghostWidth: Math.max(72, Math.round(rect.width)),
        ghostHeight: Math.max(72, Math.round(rect.height)),
      }
      bindWindowListeners()
    },
    [bindWindowListeners, clearSettle, resetClickSuppression],
  )

  const startExtractedAppDrag = useCallback(
    (args: StartExtractedAppDragArgs): void => {
      // Do NOT guard on `optionsRef.current.disabled` here: FolderModal invokes this
      // in the same event tick as `onClose()`, before React commits `openFolderState = null`.
      gestureGenerationRef.current += 1
      capturedPointerRef.current = null
      clearSettle()
      resetClickSuppression()
      lastPointerRef.current = { x: args.clientX, y: args.clientY }
      baseLayoutRef.current = optionsRef.current.layout
      const ghostWidth = args.ghostWidth ?? 96
      const ghostHeight = args.ghostHeight ?? 100
      const offsetX = args.offsetX ?? ghostWidth / 2
      const offsetY = args.offsetY ?? ghostHeight / 2
      const item: DesktopItem = {
        kind: 'app',
        itemId: args.appId,
        col: 0,
        row: 0,
      }
      const projectedBase = projectLayoutForViewport(
        baseLayoutRef.current,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows,
      )
      const startDisplayPage = Math.max(
        0,
        Math.min(args.originPageIndex, Math.max(0, projectedBase.length - 1)),
      )
      const gridEl = optionsRef.current.getActiveGridElement(startDisplayPage)
      const cell = computeCellFromPoint(
        gridEl,
        args.clientX,
        args.clientY,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows,
      ) ?? { col: 0, row: 0 }
      const canonicalTarget = mapDisplayCellToCanonical(
        projectedBase,
        startDisplayPage,
        cell,
        optionsRef.current.visibleCols,
        optionsRef.current.visibleRows,
        optionsRef.current.canonicalCols ?? CANONICAL_GRID_COLS,
        optionsRef.current.canonicalRows ?? CANONICAL_GRID_ROWS,
      )

      const started: ActiveDesktopDrag = {
        pointerId: args.pointerId,
        item,
        sourceFolderId: args.sourceFolderId,
        originPageIndex: startDisplayPage,
        currentPageIndex: startDisplayPage,
        canonicalPageIndex: canonicalTarget.canonicalPageIndex,
        targetCol: canonicalTarget.col,
        targetRow: canonicalTarget.row,
        pointerX: args.clientX,
        pointerY: args.clientY,
        offsetX,
        offsetY,
        ghostWidth,
        ghostHeight,
        mergeCandidate: null,
        armedMerge: null,
        armedEdge: null,
        hasTempTrailingPage: false,
        isPointerOutsideZone: false,
      }
      pendingRef.current = null
      activeRef.current = started
      setActiveDrag(started)
      markSuppressClick()
      refreshGeometryCache(started)
      refreshPreview(started)
      pendingMoveRef.current = { clientX: args.clientX, clientY: args.clientY }
      if (moveRafRef.current === null) {
        moveRafRef.current = requestAnimationFrame(processDragFrame)
      }
      bindWindowListeners()
    },
    [
      bindWindowListeners,
      clearSettle,
      markSuppressClick,
      processDragFrame,
      refreshGeometryCache,
      refreshPreview,
      resetClickSuppression,
    ],
  )

  return {
    activeDrag,
    settlingGhost,
    displayLayout: previewLayout ?? options.layout,
    ghostRef,
    onItemPointerDown,
    startExtractedAppDrag,
    shouldSuppressClick,
    cancelDrag,
  }
}
