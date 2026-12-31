/**
 * Single desktop page 2D CSS Grid rendered from a viewport-bounded
 * `ProjectedLayoutPage` (or `projectPageForColumns` fallback) so responsive
 * narrow/short layouts never overwrite canonical coordinates.
 *
 * Includes lightweight FLIP spring reflow animation so surrounding icons and
 * widgets glide smoothly into new positions during drag reorder and edit-mode
 * compaction instead of snapping abruptly.
 */
import type React from 'react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type {
  DesktopItem,
  DesktopPage,
  DiscoveredApp,
  FolderDesktopItem,
  GlassStylePreset,
  IconOverridesMap,
  IconStylePreset,
  ProjectedLayoutPage,
  WidgetDesktopItem,
  WidgetSize,
} from '../../shared/types.ts'
import type { IconGlassTone } from '../../shared/background.ts'
import { projectPageForColumns } from '../../shared/grid-layout.ts'
import { resolveIconDisplayTitle } from '../../shared/icon-palette.ts'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { AppIconTile } from './AppIconTile.tsx'
import type { ActiveCanvasContext } from './context-menu-builder.ts'
import { FolderTile } from './FolderTile.tsx'
import {
  FLIP_EASING,
  FLIP_REFLOW_DURATION_MS,
  RESIZE_ENTER_DURATION_MS,
  RESIZE_FLIP_DURATION_MS,
  RESIZE_FLIP_EASING,
  buildJiggleCssVars,
  computeCenterFlipDeltas,
  computeFlipDeltas,
  computeJiggleMotionProfile,
  findEnteringItemIds,
  prefersReducedMotion,
  resolveWidgetGhostSummary,
  type CenterPoint,
  type Point2D,
  type ResizeFlipBridge,
} from './motion-state.ts'
import type { ActiveDesktopDrag } from './useDesktopDrag.ts'

export interface RenderWidgetItemArgs {
  readonly item: WidgetDesktopItem
  readonly colSpan: number
  readonly rowSpan: number
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconGlassTone?: IconGlassTone
  readonly isDragging: boolean
  readonly activeCanvas?: ActiveCanvasContext
  readonly onResizeWidget: (itemId: string, newSize: WidgetSize) => void
  readonly onRemoveWidget: (itemId: string, displayName: string) => void
}

export interface DesktopGridProps {
  readonly page: DesktopPage
  /** Pre-projected viewport-bounded slice from `projectLayoutForViewport`. */
  readonly projectedPage?: ProjectedLayoutPage
  readonly pageIndex: number
  /** Whether this page is currently active/visible in the desktop carousel. */
  readonly isActive?: boolean
  readonly cols: number
  readonly rows: number
  /** Optional override for icon compact glyph sizing (defaults to `cols <= 3` in Classic mode). */
  readonly compact?: boolean
  /** Optional adaptive canvas context forwarded into widget context-menu move actions. */
  readonly activeCanvas?: ActiveCanvasContext
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconGlassTone?: IconGlassTone
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly overrides: IconOverridesMap
  readonly activeDrag: ActiveDesktopDrag | null
  readonly settlingItemId?: string | null
  readonly editMode?: boolean
  readonly resizeFlipBridge?: ResizeFlipBridge
  readonly resizeSettleToken?: number
  readonly reduceMotion?: boolean
  readonly t: MyDesktopTranslateFn
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly renderWidgetItem?: (args: RenderWidgetItemArgs) => React.ReactNode
  readonly resolveWidgetTitle?: (widgetId: string) => string | undefined
  readonly setGridElementRef: (pageIndex: number, el: HTMLDivElement | null) => void
  readonly onActivateApp: (app: DiscoveredApp) => void
  readonly onOpenFolder: (folder: FolderDesktopItem, originPoint?: Point2D) => void
  readonly onQuickHideApp?: (app: DiscoveredApp) => void
  readonly onAppContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    app: DiscoveredApp,
  ) => void
  readonly onFolderContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    folder: FolderDesktopItem,
  ) => void
  readonly onItemPointerDown: (
    event: React.PointerEvent<HTMLElement>,
    item: DesktopItem,
    pageIndex: number,
  ) => void
  readonly onResizeWidget: (itemId: string, newSize: WidgetSize) => void
  readonly onRemoveWidget: (itemId: string, displayName: string) => void
}

const stopPointerPropagation = (event: React.PointerEvent<HTMLButtonElement>): void => {
  event.stopPropagation()
}

interface DesktopWidgetCellProps {
  readonly item: WidgetDesktopItem
  readonly pageIndex: number
  readonly colSpan: number
  readonly rowSpan: number
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconGlassTone?: IconGlassTone
  readonly isDraggedOrigin: boolean
  readonly isSettling: boolean
  readonly editMode: boolean
  readonly cellStyle: React.CSSProperties
  readonly cellRef: (el: HTMLDivElement | null) => void
  readonly activeCanvas?: ActiveCanvasContext
  readonly t: MyDesktopTranslateFn
  readonly renderWidgetItem?: (args: RenderWidgetItemArgs) => React.ReactNode
  readonly resolveWidgetTitle?: (widgetId: string) => string | undefined
  readonly onItemPointerDown: (
    event: React.PointerEvent<HTMLElement>,
    item: DesktopItem,
    pageIndex: number,
  ) => void
  readonly onResizeWidget: (itemId: string, newSize: WidgetSize) => void
  readonly onRemoveWidget: (itemId: string, displayName: string) => void
}

const DesktopWidgetCell = memo(function DesktopWidgetCellInner({
  item,
  pageIndex,
  colSpan,
  rowSpan,
  colorScheme,
  glassStyle,
  iconStyle,
  iconGlassTone,
  isDraggedOrigin,
  isSettling,
  editMode,
  cellStyle,
  cellRef,
  activeCanvas,
  t,
  renderWidgetItem,
  resolveWidgetTitle,
  onItemPointerDown,
  onResizeWidget,
  onRemoveWidget,
}: DesktopWidgetCellProps): React.ReactElement {
  const widgetSummary = resolveWidgetGhostSummary(
    item.widgetId,
    item.size,
    resolveWidgetTitle?.(item.widgetId),
  )
  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      onItemPointerDown(event, item, pageIndex)
    },
    [onItemPointerDown, item, pageIndex],
  )
  const handleRemoveClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault()
      event.stopPropagation()
      onRemoveWidget(item.itemId, widgetSummary.title)
    },
    [onRemoveWidget, item.itemId, widgetSummary.title],
  )

  return (
    <div
      ref={cellRef}
      className="dsh-lp-grid-cell dsh-lp-grid-cell-widget"
      data-drag-origin={isDraggedOrigin ? 'true' : undefined}
      data-drag-settling={isSettling ? 'true' : undefined}
      data-edit-mode={editMode ? 'true' : undefined}
      data-lp-item-id={item.itemId}
      data-lp-item-kind="widget"
      style={cellStyle}
      onPointerDown={handlePointerDown}
    >
      {isDraggedOrigin && <div className="dsh-lp-placeholder-outline" aria-hidden="true" />}
      <div className="dsh-lp-widget-jiggle-wrap" data-edit-mode={editMode ? 'true' : undefined}>
        {renderWidgetItem ? (
          renderWidgetItem({
            item,
            colSpan,
            rowSpan,
            colorScheme,
            glassStyle,
            iconStyle,
            iconGlassTone,
            isDragging: isDraggedOrigin,
            activeCanvas,
            onResizeWidget,
            onRemoveWidget,
          })
        ) : (
          <div className="dsh-lp-widget-surface" style={{ padding: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{widgetSummary.title}</div>
          </div>
        )}
        {editMode && (
          <button
            type="button"
            className="dsh-lp-jiggle-remove-btn is-widget"
            data-no-drag="true"
            aria-label={t('desktop.editMode.removeWidgetAria', { name: widgetSummary.title })}
            title={t('desktop.editMode.removeWidgetAria', { name: widgetSummary.title })}
            onPointerDown={stopPointerPropagation}
            onClick={handleRemoveClick}
          >
            <span className="dsh-lp-jiggle-remove-minus" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
})

/**
 * Render one page's losslessly projected 2D grid of apps, folders, and widgets.
 */
function DesktopGridInner({
  page,
  projectedPage,
  pageIndex,
  isActive = true,
  cols,
  rows,
  compact: compactOverride,
  activeCanvas,
  colorScheme,
  glassStyle = 'balanced',
  iconStyle,
  iconGlassTone,
  appsById,
  overrides,
  activeDrag,
  settlingItemId = null,
  editMode = false,
  resizeFlipBridge,
  resizeSettleToken,
  reduceMotion,
  t,
  renderFactorySlot,
  renderWidgetItem,
  resolveWidgetTitle,
  setGridElementRef,
  onActivateApp,
  onOpenFolder,
  onQuickHideApp,
  onAppContextMenu,
  onFolderContextMenu,
  onItemPointerDown,
  onResizeWidget,
  onRemoveWidget,
}: DesktopGridProps): React.ReactElement {
  const projected = useMemo(
    () => projectedPage ?? projectPageForColumns(page, cols, rows),
    [projectedPage, page, cols, rows],
  )
  const compact = compactOverride ?? cols <= 3

  const gridNodeRef = useRef<HTMLDivElement | null>(null)
  const cellNodesRef = useRef<Map<string, HTMLDivElement>>(new Map())
  const prevRectsRef = useRef<Map<string, { readonly left: number; readonly top: number }>>(new Map())
  const prevContextRef = useRef<{ readonly pageIndex: number; readonly cols: number; readonly rows: number }>({
    pageIndex,
    cols: projected.cols,
    rows: projected.rows,
  })
  const flipCleanupTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const flipRafRef = useRef<number | null>(null)
  const prevResizeTokenRef = useRef<number>(resizeSettleToken ?? 0)

  const collectViewportCenters = useCallback((): Map<string, CenterPoint> => {
    const centers = new Map<string, CenterPoint>()
    for (const [id, el] of cellNodesRef.current) {
      if (!el.isConnected) continue
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) continue
      centers.set(id, {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      })
    }
    return centers
  }, [])

  useEffect(() => {
    if (!isActive || !resizeFlipBridge) return undefined
    resizeFlipBridge.collectors.add(collectViewportCenters)
    return () => {
      resizeFlipBridge.collectors.delete(collectViewportCenters)
    }
  }, [isActive, resizeFlipBridge, collectViewportCenters])

  const layoutSignature = useMemo(
    () =>
      projected.items
        .map((p) => `${p.item.itemId}:${p.col},${p.row},${p.colSpan}x${p.rowSpan}`)
        .join('|'),
    [projected.items],
  )

  const draggedItemId = activeDrag?.item.itemId ?? null

  useLayoutEffect(() => {
    if (!isActive) {
      if (flipRafRef.current !== null) {
        cancelAnimationFrame(flipRafRef.current)
        flipRafRef.current = null
      }
      for (const timer of flipCleanupTimersRef.current.values()) {
        clearTimeout(timer)
      }
      flipCleanupTimersRef.current.clear()
      for (const el of cellNodesRef.current.values()) {
        if (!el.isConnected) continue
        el.style.transition = ''
        el.style.transform = ''
        el.style.opacity = ''
        el.style.willChange = ''
      }
      prevRectsRef.current = new Map()
      prevContextRef.current = {
        pageIndex,
        cols: projected.cols,
        rows: projected.rows,
      }
      prevResizeTokenRef.current = resizeSettleToken ?? 0
      return
    }

    const isResizeSettle =
      resizeSettleToken !== undefined && resizeSettleToken !== prevResizeTokenRef.current
    if (isResizeSettle) {
      resizeFlipBridge?.flushPreviewTransform()
    }

    // Cancel in-flight FLIP animations and clear inline overrides before measuring
    // so getBoundingClientRect() always captures exact final layout geometry.
    if (flipRafRef.current !== null) {
      cancelAnimationFrame(flipRafRef.current)
      flipRafRef.current = null
    }
    for (const timer of flipCleanupTimersRef.current.values()) {
      clearTimeout(timer)
    }
    flipCleanupTimersRef.current.clear()
    for (const el of cellNodesRef.current.values()) {
      if (!el.isConnected) continue
      if (el.style.transition || el.style.transform || el.style.opacity || el.style.willChange) {
        el.style.transition = 'none'
        el.style.transform = ''
        el.style.opacity = ''
        el.style.willChange = ''
      }
    }

    const gridRect = gridNodeRef.current?.getBoundingClientRect()
    const originLeft = gridRect?.left ?? 0
    const originTop = gridRect?.top ?? 0
    const nextRects = new Map<string, { readonly left: number; readonly top: number }>()
    const nextCenters = new Map<string, CenterPoint>()
    for (const [id, el] of cellNodesRef.current) {
      if (!el.isConnected) continue
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) continue
      nextRects.set(id, {
        left: rect.left - originLeft,
        top: rect.top - originTop,
      })
      nextCenters.set(id, {
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      })
    }

    const prevCtx = prevContextRef.current
    const sameGridContext =
      prevCtx.pageIndex === pageIndex &&
      prevCtx.cols === projected.cols &&
      prevCtx.rows === projected.rows
    const motionReduced = prefersReducedMotion(reduceMotion)
    const excludeIds = new Set<string>()
    if (draggedItemId) excludeIds.add(draggedItemId)
    if (settlingItemId) excludeIds.add(settlingItemId)

    if (
      isResizeSettle &&
      !motionReduced &&
      resizeFlipBridge &&
      resizeFlipBridge.preRects.size > 0
    ) {
      const deltas = computeCenterFlipDeltas(resizeFlipBridge.preRects, nextCenters, excludeIds)
      const enteringIds = findEnteringItemIds(
        new Set(resizeFlipBridge.preRects.keys()),
        new Set(nextCenters.keys()),
        excludeIds,
      )
      const movedNodes: Array<{ readonly id: string; readonly el: HTMLDivElement }> = []
      const enteringNodes: Array<{ readonly id: string; readonly el: HTMLDivElement }> = []

      for (const [id, { dx, dy }] of deltas) {
        const el = cellNodesRef.current.get(id)
        if (!el || !el.isConnected) continue
        el.style.transition = 'none'
        el.style.willChange = 'transform'
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
        movedNodes.push({ id, el })
      }
      for (const id of enteringIds) {
        const el = cellNodesRef.current.get(id)
        if (!el || !el.isConnected) continue
        el.style.transition = 'none'
        el.style.willChange = 'transform, opacity'
        el.style.opacity = '0'
        el.style.transform = 'scale(0.94)'
        enteringNodes.push({ id, el })
      }

      if (movedNodes.length > 0 || enteringNodes.length > 0) {
        // Force a single synchronous reflow so the browser commits inverted styles.
        void gridNodeRef.current?.offsetHeight
        flipRafRef.current = requestAnimationFrame(() => {
          flipRafRef.current = null
          const cleanupDelay = Math.max(RESIZE_FLIP_DURATION_MS, RESIZE_ENTER_DURATION_MS) + 40
          for (const { id, el } of movedNodes) {
            if (!el.isConnected) continue
            el.style.transition = `transform ${RESIZE_FLIP_DURATION_MS}ms ${RESIZE_FLIP_EASING}`
            el.style.transform = ''
            const timer = setTimeout(() => {
              flipCleanupTimersRef.current.delete(id)
              if (el.isConnected) {
                el.style.transition = ''
                el.style.willChange = ''
              }
            }, cleanupDelay)
            flipCleanupTimersRef.current.set(id, timer)
          }
          for (const { id, el } of enteringNodes) {
            if (!el.isConnected) continue
            el.style.transition = `transform ${RESIZE_ENTER_DURATION_MS}ms ${RESIZE_FLIP_EASING}, opacity ${RESIZE_ENTER_DURATION_MS}ms var(--lp-ease-out)`
            el.style.transform = ''
            el.style.opacity = ''
            const timer = setTimeout(() => {
              flipCleanupTimersRef.current.delete(id)
              if (el.isConnected) {
                el.style.transition = ''
                el.style.opacity = ''
                el.style.willChange = ''
              }
            }, cleanupDelay)
            flipCleanupTimersRef.current.set(id, timer)
          }
        })
      }
    } else if (!isResizeSettle && sameGridContext && prevRectsRef.current.size > 0 && !motionReduced) {
      const deltas = computeFlipDeltas(prevRectsRef.current, nextRects, excludeIds)
      if (deltas.size > 0) {
        const animatedNodes: Array<{ readonly id: string; readonly el: HTMLDivElement }> = []
        for (const [id, { dx, dy }] of deltas) {
          const el = cellNodesRef.current.get(id)
          if (!el || !el.isConnected) continue
          el.style.transition = 'none'
          el.style.willChange = 'transform'
          el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
          animatedNodes.push({ id, el })
        }

        if (animatedNodes.length > 0) {
          // Force a single synchronous reflow so the browser commits the inverted transform.
          void gridNodeRef.current?.offsetHeight
          flipRafRef.current = requestAnimationFrame(() => {
            flipRafRef.current = null
            for (const { id, el } of animatedNodes) {
              if (!el.isConnected) continue
              el.style.transition = `transform ${FLIP_REFLOW_DURATION_MS}ms ${FLIP_EASING}`
              el.style.transform = ''
              const timer = setTimeout(() => {
                flipCleanupTimersRef.current.delete(id)
                if (el.isConnected) {
                  el.style.transition = ''
                  el.style.willChange = ''
                }
              }, FLIP_REFLOW_DURATION_MS + 40)
              flipCleanupTimersRef.current.set(id, timer)
            }
          })
        }
      }
    }

    prevRectsRef.current = nextRects
    prevContextRef.current = {
      pageIndex,
      cols: projected.cols,
      rows: projected.rows,
    }
    prevResizeTokenRef.current = resizeSettleToken ?? 0
  }, [
    isActive,
    layoutSignature,
    pageIndex,
    projected.cols,
    projected.rows,
    draggedItemId,
    settlingItemId,
    resizeSettleToken,
    resizeFlipBridge,
    reduceMotion,
  ])

  useLayoutEffect(() => {
    return () => {
      if (flipRafRef.current !== null) {
        cancelAnimationFrame(flipRafRef.current)
        flipRafRef.current = null
      }
      for (const timer of flipCleanupTimersRef.current.values()) {
        clearTimeout(timer)
      }
      flipCleanupTimersRef.current.clear()
    }
  }, [])

  const gridStyle = useMemo(
    () =>
      ({
        '--dsh-lp-cols': projected.cols,
        '--dsh-lp-rows': projectedPage ? projected.rows : Math.max(rows, projected.rows),
      }) as React.CSSProperties,
    [projected.cols, projected.rows, projectedPage, rows],
  )

  const handleGridRef = useCallback(
    (el: HTMLDivElement | null): void => {
      gridNodeRef.current = el
      setGridElementRef(pageIndex, el)
    },
    [pageIndex, setGridElementRef],
  )

  const cellRefCallbacksRef = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map())
  const getCellRefCallback = useCallback((itemId: string): ((el: HTMLDivElement | null) => void) => {
    let cb = cellRefCallbacksRef.current.get(itemId)
    if (!cb) {
      cb = (el: HTMLDivElement | null): void => {
        if (el) cellNodesRef.current.set(itemId, el)
        else cellNodesRef.current.delete(itemId)
      }
      cellRefCallbacksRef.current.set(itemId, cb)
    }
    return cb
  }, [])

  return (
    <div
      ref={handleGridRef}
      className="dsh-lp-grid"
      data-lp-page-index={pageIndex}
      data-edit-mode={editMode ? 'true' : undefined}
      style={gridStyle}
    >
      {projected.items.map((placed) => {
        const { item, col, row, colSpan, rowSpan } = placed
        const isDraggedOrigin = activeDrag?.item.itemId === item.itemId
        const isSettling = settlingItemId === item.itemId
        const isMergeTarget =
          activeDrag?.armedMerge?.targetId === item.itemId &&
          activeDrag.currentPageIndex === pageIndex

        const cellStyle: React.CSSProperties = {
          gridColumn: `${col + 1} / span ${colSpan}`,
          gridRow: `${row + 1} / span ${rowSpan}`,
          ...(editMode
            ? buildJiggleCssVars(
                computeJiggleMotionProfile(item.itemId, item.kind, colSpan, rowSpan),
              )
            : undefined),
        }

        if (item.kind === 'app') {
          const app = appsById.get(item.itemId)
          if (!app || !app.enabled) return null
          const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides)
          return (
            <div
              key={item.itemId}
              ref={getCellRefCallback(item.itemId)}
              className="dsh-lp-grid-cell"
              data-drag-origin={isDraggedOrigin ? 'true' : undefined}
              data-drag-settling={isSettling ? 'true' : undefined}
              data-edit-mode={editMode ? 'true' : undefined}
              style={cellStyle}
            >
              {isDraggedOrigin && <div className="dsh-lp-placeholder-outline" aria-hidden="true" />}
              <AppIconTile
                app={app}
                item={item}
                pageIndex={pageIndex}
                overrides={overrides}
                renderFactorySlot={renderFactorySlot}
                compact={compact}
                editMode={editMode}
                removeAriaLabel={t('desktop.editMode.hideAppAria', { name: displayTitle })}
                isMergeTarget={isMergeTarget}
                mergeHintLabel={isMergeTarget ? t('folder.mergePreview') : undefined}
                onActivate={onActivateApp}
                onQuickRemove={onQuickHideApp}
                onContextMenu={onAppContextMenu}
                onItemPointerDown={onItemPointerDown}
              />
            </div>
          )
        }

        if (item.kind === 'folder') {
          return (
            <div
              key={item.itemId}
              ref={getCellRefCallback(item.itemId)}
              className="dsh-lp-grid-cell"
              data-drag-origin={isDraggedOrigin ? 'true' : undefined}
              data-drag-settling={isSettling ? 'true' : undefined}
              data-edit-mode={editMode ? 'true' : undefined}
              style={cellStyle}
            >
              {isDraggedOrigin && <div className="dsh-lp-placeholder-outline" aria-hidden="true" />}
              <FolderTile
                folder={item}
                pageIndex={pageIndex}
                appsById={appsById}
                overrides={overrides}
                renderFactorySlot={renderFactorySlot}
                isMergeTarget={isMergeTarget}
                mergeHintLabel={isMergeTarget ? t('folder.appendPreview') : undefined}
                itemCountAria={t('folder.itemCount', { count: item.children.length })}
                onOpen={onOpenFolder}
                onContextMenu={onFolderContextMenu}
                onItemPointerDown={onItemPointerDown}
              />
            </div>
          )
        }

        return (
          <DesktopWidgetCell
            key={item.itemId}
            item={item}
            pageIndex={pageIndex}
            colSpan={colSpan}
            rowSpan={rowSpan}
            colorScheme={colorScheme}
            glassStyle={glassStyle}
            iconStyle={iconStyle}
            iconGlassTone={iconGlassTone}
            isDraggedOrigin={isDraggedOrigin}
            isSettling={isSettling}
            editMode={editMode}
            cellStyle={cellStyle}
            cellRef={getCellRefCallback(item.itemId)}
            activeCanvas={activeCanvas}
            t={t}
            renderWidgetItem={renderWidgetItem}
            resolveWidgetTitle={resolveWidgetTitle}
            onItemPointerDown={onItemPointerDown}
            onResizeWidget={onResizeWidget}
            onRemoveWidget={onRemoveWidget}
          />
        )
      })}
    </div>
  )
}

export const DesktopGrid = memo(DesktopGridInner)
