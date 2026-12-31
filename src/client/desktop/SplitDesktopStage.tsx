/**
 * Big Screen Split-Zone Desktop Stage (`SplitDesktopStage`).
 *
 * Renders two independently paginated, floating liquid-glass desktop zones:
 * - **Widgets Zone** (`data-lp-zone="widgets"`, even 4/6 cols): dedicated widget
 *   carousel with its own page dots pill, 44px scoped edge-drag hotzones,
 *   no folder merge, strict zone bounds, and a 2×2 frosted empty-zone CTA card.
 * - **Luminous Center Divider** (`.dsh-lp-split-divider`): 1px optical hairline
 *   filament elevating on zone hover or active paging.
 * - **Apps & Folders Zone** (`data-lp-zone="apps"`, 3..8 cols): dedicated app &
 *   folder carousel with its own page dots pill, 44px scoped edge-drag hotzones,
 *   folder merge, FolderModal handoff, strict zone bounds, and an empty-zone CTA.
 * - **Narrow Fallback** (`metrics.isSplitNarrow === true`): centered top
 *   2-segment liquid-glass tab switcher (`role="tablist"` + roving arrow nav).
 */
import type React from 'react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import type {
  DesktopItem,
  DesktopLayoutV1,
  DiscoveredApp,
  FolderDesktopItem,
  GlassStylePreset,
  IconOverridesMap,
  IconSizePreset,
  IconStylePreset,
  ProjectedLayoutPage,
  SplitZoneKind,
  SplitZoneOrder,
  WidgetSize,
} from '../../shared/types.ts'
import {
  findItemLocation,
  materializeAdaptiveLayout,
  materializeProjectedCanvasAsEditable,
  projectLayoutForViewport,
  type BigScreenMetrics,
  type IconGlassTone,
} from '../../shared/index.ts'
import type { TintedIconFilterVars } from './TintedIconFilterDefs.tsx'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import type { MyDesktopStore } from '../store/index.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import type { ActiveCanvasContext } from './context-menu-builder.ts'
import { DesktopGrid, type RenderWidgetItemArgs } from './DesktopGrid.tsx'
import { DragGhost } from './DragGhost.tsx'
import type { Point2D, ResizeFlipBridge } from './motion-state.ts'
import { useCarouselMotion } from './useCarouselMotion.ts'
import {
  useDesktopDrag,
  type ActiveDesktopDrag,
  type StartExtractedAppDragArgs,
} from './useDesktopDrag.ts'
import type { WheelDirection } from './wheel-paging.ts'

const NARROW_ZONE_TABS: readonly SplitZoneKind[] = ['widgets', 'apps']

export interface SplitDesktopStageHandle {
  getZoneElements(): {
    readonly widgetsEl: HTMLDivElement | null
    readonly appsEl: HTMLDivElement | null
  }
  getNarrowActiveZone(): SplitZoneKind
  getPreferredKeyboardZone(): SplitZoneKind
  getZonePageInfo(zone: SplitZoneKind): {
    readonly pageIndex: number
    readonly pageCount: number
  }
  goToZonePage(
    zone: SplitZoneKind,
    nextPageIndex: number,
    options?: { readonly focusPage?: boolean },
  ): void
  triggerZoneEdgeBounce(zone: SplitZoneKind, direction: WheelDirection): void
  focusAddedWidget(widgetItemId: string): void
  startExtractedAppDrag(args: StartExtractedAppDragArgs): void
  cancelDrag(): void
  shouldSuppressAppClick(): boolean
  getAppsPageIndex(): number
  getAppsActiveCanvas(): ActiveCanvasContext
}

export interface SplitDesktopStageProps {
  readonly store: MyDesktopStore
  readonly visualLayout: DesktopLayoutV1
  readonly persistedLayout: DesktopLayoutV1
  readonly autoAlign: boolean
  readonly metrics: BigScreenMetrics
  readonly splitZoneOrder: SplitZoneOrder
  readonly showZonePageDots: boolean
  readonly reduceMotion: boolean
  readonly editMode: boolean
  readonly resizeFlipBridge?: ResizeFlipBridge
  readonly resizeSettleToken?: number
  readonly overlayActive: boolean
  readonly layoutRecoveryActive: boolean
  readonly loadingBundles: boolean
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly iconStyle: IconStylePreset
  readonly iconTintHue: number
  readonly iconGlassTone?: IconGlassTone
  readonly tintFilterVars?: TintedIconFilterVars
  readonly liquidRefract?: boolean
  readonly iconSize: IconSizePreset
  readonly dragGhostMetricsStyle?: React.CSSProperties
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly overrides: IconOverridesMap
  readonly t: MyDesktopTranslateFn
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly renderWidgetItem?: (args: RenderWidgetItemArgs) => React.ReactNode
  readonly resolveWidgetTitle?: (widgetId: string) => string | undefined
  readonly onActivateApp: (app: DiscoveredApp) => void
  readonly onOpenFolder: (folder: FolderDesktopItem, originPoint?: Point2D) => void
  readonly onQuickHideApp: (app: DiscoveredApp) => void
  readonly onAppContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    app: DiscoveredApp,
  ) => void
  readonly onFolderContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    folder: FolderDesktopItem,
  ) => void
  readonly onResizeWidget: (itemId: string, newSize: WidgetSize) => void
  readonly onRemoveWidget: (itemId: string, displayName: string) => void
  readonly onOpenWidgetGallery: () => void
  readonly onOpenDesktopManager: () => void
  readonly onDragActiveChange?: (active: boolean) => void
  readonly onWidgetsPageIndexChange?: (pageIndex: number) => void
  readonly onAppsPageIndexChange?: (pageIndex: number) => void
}

function canShowZoneRightEdge(
  active: ActiveDesktopDrag | null,
  baseProjectedCount: number,
  editableLayout: DesktopLayoutV1,
): boolean {
  if (!active || active.hasTempTrailingPage) return false
  const lastDisplayIndex = baseProjectedCount - 1
  if (active.currentPageIndex < lastDisplayIndex) return true
  const currentPage = editableLayout.pages[active.canonicalPageIndex]
  const itemCount = currentPage?.items.length ?? 0
  const draggedIsOnCurrentPage =
    currentPage?.items.some((item) => item.itemId === active.item.itemId) ?? false
  return draggedIsOnCurrentPage ? itemCount > 1 : itemCount > 0
}

function isLayoutEmpty(layout: DesktopLayoutV1): boolean {
  return layout.pages.every((page) => page.items.length === 0)
}

export const SplitDesktopStage = forwardRef<SplitDesktopStageHandle, SplitDesktopStageProps>(
  function SplitDesktopStageInner(
    {
      store,
      visualLayout,
      persistedLayout,
      autoAlign,
      metrics,
      splitZoneOrder,
      showZonePageDots,
      reduceMotion,
      editMode,
      resizeFlipBridge,
      resizeSettleToken,
      overlayActive,
      layoutRecoveryActive,
      loadingBundles,
      colorScheme,
      glassStyle,
      iconStyle,
      iconTintHue,
      iconGlassTone,
      tintFilterVars,
      liquidRefract,
      iconSize,
      dragGhostMetricsStyle,
      appsById,
      overrides,
      t,
      renderFactorySlot,
      renderWidgetItem,
      resolveWidgetTitle,
      onActivateApp,
      onOpenFolder,
      onQuickHideApp,
      onAppContextMenu,
      onFolderContextMenu,
      onResizeWidget,
      onRemoveWidget,
      onOpenWidgetGallery,
      onOpenDesktopManager,
      onDragActiveChange,
      onWidgetsPageIndexChange,
      onAppsPageIndexChange,
    },
    ref,
  ): React.ReactElement {
    const [widgetsPageIndex, setWidgetsPageIndex] = useState(0)
    const [appsPageIndex, setAppsPageIndex] = useState(0)
    const [narrowActiveZone, setNarrowActiveZone] = useState<SplitZoneKind>('widgets')
    const [hoveredZone, setHoveredZone] = useState<SplitZoneKind | null>(null)
    const [pendingFocusWidgetId, setPendingFocusWidgetId] = useState<string | null>(null)
    const [draggingZoneState, setDraggingZoneState] = useState<SplitZoneKind | null>(null)

    const widgetsZoneRef = useRef<HTMLDivElement | null>(null)
    const appsZoneRef = useRef<HTMLDivElement | null>(null)
    const widgetsViewportRef = useRef<HTMLDivElement | null>(null)
    const appsViewportRef = useRef<HTMLDivElement | null>(null)
    const widgetsGridRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
    const appsGridRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
    const lastActiveZoneRef = useRef<SplitZoneKind>('widgets')
    const hasExplicitZoneRef = useRef(false)

    const splitWidgetCols = metrics.splitWidgetCols
    const splitAppCols = metrics.splitAppCols
    const splitRows = metrics.rows

    // ---- Materialize & project Widgets Zone ----
    const widgetsMaterialized = useMemo(
      () =>
        materializeAdaptiveLayout(
          visualLayout,
          persistedLayout.adaptive?.splitWidgets,
          'widgets',
          splitWidgetCols,
          splitRows,
          { autoAlign },
        ),
      [visualLayout, persistedLayout.adaptive?.splitWidgets, splitWidgetCols, splitRows, autoAlign],
    )

    const widgetsBaseProjected = useMemo(
      () => projectLayoutForViewport(widgetsMaterialized, splitWidgetCols, splitRows),
      [widgetsMaterialized, splitWidgetCols, splitRows],
    )

    const widgetsEditableLayout = useMemo(
      () => materializeProjectedCanvasAsEditable(widgetsBaseProjected, splitWidgetCols, splitRows),
      [widgetsBaseProjected, splitWidgetCols, splitRows],
    )

    const widgetsEditableLayoutRef = useRef(widgetsEditableLayout)
    widgetsEditableLayoutRef.current = widgetsEditableLayout

    // ---- Materialize & project Apps & Folders Zone ----
    const appsMaterialized = useMemo(
      () =>
        materializeAdaptiveLayout(
          visualLayout,
          persistedLayout.adaptive?.splitApps,
          'apps',
          splitAppCols,
          splitRows,
          { autoAlign },
        ),
      [visualLayout, persistedLayout.adaptive?.splitApps, splitAppCols, splitRows, autoAlign],
    )

    const appsBaseProjected = useMemo(
      () => projectLayoutForViewport(appsMaterialized, splitAppCols, splitRows),
      [appsMaterialized, splitAppCols, splitRows],
    )

    const appsEditableLayout = useMemo(
      () => materializeProjectedCanvasAsEditable(appsBaseProjected, splitAppCols, splitRows),
      [appsBaseProjected, splitAppCols, splitRows],
    )

    const appsEditableLayoutRef = useRef(appsEditableLayout)
    appsEditableLayoutRef.current = appsEditableLayout

    // ---- Grid element callbacks ----
    const setWidgetsGridElementRef = useCallback(
      (pageIndex: number, el: HTMLDivElement | null): void => {
        if (el) widgetsGridRefs.current.set(pageIndex, el)
        else widgetsGridRefs.current.delete(pageIndex)
      },
      [],
    )
    const getWidgetsGridElement = useCallback(
      (pageIndex: number): HTMLDivElement | null => widgetsGridRefs.current.get(pageIndex) ?? null,
      [],
    )

    const setAppsGridElementRef = useCallback(
      (pageIndex: number, el: HTMLDivElement | null): void => {
        if (el) appsGridRefs.current.set(pageIndex, el)
        else appsGridRefs.current.delete(pageIndex)
      },
      [],
    )
    const getAppsGridElement = useCallback(
      (pageIndex: number): HTMLDivElement | null => appsGridRefs.current.get(pageIndex) ?? null,
      [],
    )

    // ---- Mutually exclusive zone drag engines ----
    const widgetsDrag = useDesktopDrag({
      layout: widgetsEditableLayout,
      activePageIndex: widgetsPageIndex,
      visibleCols: splitWidgetCols,
      visibleRows: splitRows,
      canonicalCols: splitWidgetCols,
      canonicalRows: splitRows,
      stageRef: widgetsViewportRef,
      getActiveGridElement: getWidgetsGridElement,
      defaultFolderTitle: t('folder.defaultTitle'),
      disabled: overlayActive || layoutRecoveryActive || draggingZoneState === 'apps',
      allowFolderMerge: false,
      strictZoneBounds: true,
      edgeZoneWidthPx: 44,
      onPageChange: (nextIdx) => {
        setWidgetsPageIndex(Math.max(0, nextIdx))
      },
      onCommitLayout: (nextLayout, nextPageIdx) => {
        store.commitAdaptiveLayout('splitWidgets', nextLayout, splitWidgetCols, splitRows)
        if (nextPageIdx !== undefined) {
          setWidgetsPageIndex(Math.max(0, nextPageIdx))
        }
      },
    })

    const appsDrag = useDesktopDrag({
      layout: appsEditableLayout,
      activePageIndex: appsPageIndex,
      visibleCols: splitAppCols,
      visibleRows: splitRows,
      canonicalCols: splitAppCols,
      canonicalRows: splitRows,
      stageRef: appsViewportRef,
      getActiveGridElement: getAppsGridElement,
      defaultFolderTitle: t('folder.defaultTitle'),
      disabled: overlayActive || layoutRecoveryActive || draggingZoneState === 'widgets',
      allowFolderMerge: true,
      strictZoneBounds: true,
      edgeZoneWidthPx: 44,
      onPageChange: (nextIdx) => {
        setAppsPageIndex(Math.max(0, nextIdx))
      },
      onCommitLayout: (nextLayout, nextPageIdx) => {
        store.commitAdaptiveLayout('splitApps', nextLayout, splitAppCols, splitRows)
        if (nextPageIdx !== undefined) {
          setAppsPageIndex(Math.max(0, nextPageIdx))
        }
      },
    })

    const activeDraggingZone: SplitZoneKind | null = widgetsDrag.activeDrag
      ? 'widgets'
      : appsDrag.activeDrag
        ? 'apps'
        : null

    useEffect(() => {
      setDraggingZoneState(activeDraggingZone)
      onDragActiveChange?.(activeDraggingZone !== null)
    }, [activeDraggingZone, onDragActiveChange])

    useEffect(() => {
      return () => {
        onDragActiveChange?.(false)
      }
    }, [onDragActiveChange])

    const cancelWidgetsDrag = widgetsDrag.cancelDrag
    const cancelAppsDrag = appsDrag.cancelDrag
    const startAppsExtractedDrag = appsDrag.startExtractedAppDrag
    const shouldSuppressAppsClick = appsDrag.shouldSuppressClick
    const widgetsOnItemPointerDown = widgetsDrag.onItemPointerDown
    const appsOnItemPointerDown = appsDrag.onItemPointerDown
    const isWidgetsDragActive = widgetsDrag.activeDrag !== null
    const isAppsDragActive = appsDrag.activeDrag !== null

    // Cancel drag when switching narrow tabs so no stale drag survives a hidden zone.
    useEffect(() => {
      if (!metrics.isSplitNarrow) return
      if (narrowActiveZone === 'widgets' && isAppsDragActive) {
        cancelAppsDrag()
      } else if (narrowActiveZone === 'apps' && isWidgetsDragActive) {
        cancelWidgetsDrag()
      }
    }, [metrics.isSplitNarrow, narrowActiveZone, isAppsDragActive, isWidgetsDragActive, cancelAppsDrag, cancelWidgetsDrag])

    const widgetsProjectedPages = useMemo(
      () => projectLayoutForViewport(widgetsDrag.displayLayout, splitWidgetCols, splitRows),
      [widgetsDrag.displayLayout, splitWidgetCols, splitRows],
    )
    const appsProjectedPages = useMemo(
      () => projectLayoutForViewport(appsDrag.displayLayout, splitAppCols, splitRows),
      [appsDrag.displayLayout, splitAppCols, splitRows],
    )

    // Clamp persisted page indexes cleanly whenever viewport resizing shrinks page count.
    useEffect(() => {
      if (widgetsDrag.activeDrag !== null) return
      const maxIdx = Math.max(0, widgetsBaseProjected.length - 1)
      setWidgetsPageIndex((prev) => (prev > maxIdx ? maxIdx : prev))
    }, [widgetsBaseProjected.length, widgetsDrag.activeDrag])

    useEffect(() => {
      if (appsDrag.activeDrag !== null) return
      const maxIdx = Math.max(0, appsBaseProjected.length - 1)
      setAppsPageIndex((prev) => (prev > maxIdx ? maxIdx : prev))
    }, [appsBaseProjected.length, appsDrag.activeDrag])

    // Jump straight to newly added widget's placed page in the Widgets zone.
    useEffect(() => {
      if (!pendingFocusWidgetId) return
      const displayIdx = widgetsBaseProjected.findIndex((slice) =>
        slice.items.some((placed) => placed.item.itemId === pendingFocusWidgetId),
      )
      if (displayIdx >= 0) {
        setWidgetsPageIndex(displayIdx)
        setPendingFocusWidgetId(null)
        return
      }
      const canonicalLoc = findItemLocation(widgetsMaterialized, pendingFocusWidgetId)
      if (canonicalLoc) {
        const clamped = Math.max(
          0,
          Math.min(canonicalLoc.pageIndex, Math.max(0, widgetsBaseProjected.length - 1)),
        )
        setWidgetsPageIndex(clamped)
        setPendingFocusWidgetId(null)
      }
    }, [pendingFocusWidgetId, widgetsBaseProjected, widgetsMaterialized])

    const widgetsPageCount = widgetsProjectedPages.length
    const safeWidgetsPageIndex = Math.max(
      0,
      Math.min(
        widgetsDrag.activeDrag?.currentPageIndex ?? widgetsPageIndex,
        Math.max(0, widgetsPageCount - 1),
      ),
    )

    const appsPageCount = appsProjectedPages.length
    const safeAppsPageIndex = Math.max(
      0,
      Math.min(
        appsDrag.activeDrag?.currentPageIndex ?? appsPageIndex,
        Math.max(0, appsPageCount - 1),
      ),
    )

    useEffect(() => {
      onWidgetsPageIndexChange?.(safeWidgetsPageIndex)
    }, [safeWidgetsPageIndex, onWidgetsPageIndexChange])

    useEffect(() => {
      onAppsPageIndexChange?.(safeAppsPageIndex)
    }, [safeAppsPageIndex, onAppsPageIndexChange])

    const goToWidgetsPage = useCallback(
      (nextIdx: number): void => {
        const clamped = Math.max(0, Math.min(nextIdx, Math.max(0, widgetsBaseProjected.length - 1)))
        setWidgetsPageIndex(clamped)
      },
      [widgetsBaseProjected.length],
    )

    const goToAppsPage = useCallback(
      (nextIdx: number): void => {
        const clamped = Math.max(0, Math.min(nextIdx, Math.max(0, appsBaseProjected.length - 1)))
        setAppsPageIndex(clamped)
      },
      [appsBaseProjected.length],
    )

    const widgetsMotion = useCarouselMotion({
      pageIndex: safeWidgetsPageIndex,
      pageCount: widgetsPageCount,
      reduceMotion,
      onPageChange: goToWidgetsPage,
      isDragActive: widgetsDrag.activeDrag !== null,
    })

    const appsMotion = useCarouselMotion({
      pageIndex: safeAppsPageIndex,
      pageCount: appsPageCount,
      reduceMotion,
      onPageChange: goToAppsPage,
      isDragActive: appsDrag.activeDrag !== null,
    })

    const widgetsActiveCanvas = useMemo<ActiveCanvasContext>(
      () => ({
        canvas: 'splitWidgets',
        layout: widgetsEditableLayout,
        cols: splitWidgetCols,
        rows: splitRows,
        getLayout: () => widgetsEditableLayoutRef.current,
        onCommit: (nextLayout, nextPageIdx) => {
          store.commitAdaptiveLayout('splitWidgets', nextLayout, splitWidgetCols, splitRows)
          if (nextPageIdx !== undefined) {
            setWidgetsPageIndex(Math.max(0, nextPageIdx))
          }
        },
      }),
      [widgetsEditableLayout, splitWidgetCols, splitRows, store],
    )

    const appsActiveCanvas = useMemo<ActiveCanvasContext>(
      () => ({
        canvas: 'splitApps',
        layout: appsEditableLayout,
        cols: splitAppCols,
        rows: splitRows,
        getLayout: () => appsEditableLayoutRef.current,
        onCommit: (nextLayout, nextPageIdx) => {
          store.commitAdaptiveLayout('splitApps', nextLayout, splitAppCols, splitRows)
          if (nextPageIdx !== undefined) {
            setAppsPageIndex(Math.max(0, nextPageIdx))
          }
        },
      }),
      [appsEditableLayout, splitAppCols, splitRows, store],
    )

    const appsActiveCanvasRef = useRef(appsActiveCanvas)
    appsActiveCanvasRef.current = appsActiveCanvas

    const goToZonePage = useCallback(
      (
        zone: SplitZoneKind,
        nextPageIndex: number,
        options?: { readonly focusPage?: boolean },
      ): void => {
        lastActiveZoneRef.current = zone
        if (zone === 'widgets') {
          const clamped = Math.max(
            0,
            Math.min(nextPageIndex, Math.max(0, widgetsBaseProjected.length - 1)),
          )
          setWidgetsPageIndex(clamped)
          if (options?.focusPage) {
            requestAnimationFrame(() => {
              const gridEl = widgetsGridRefs.current.get(clamped)
              const firstFocusable = gridEl?.querySelector<HTMLElement>(
                'button:not(:disabled), [tabindex="0"]',
              )
              if (firstFocusable) {
                firstFocusable.focus({ preventScroll: true })
                return
              }
              widgetsZoneRef.current
                ?.querySelector<HTMLElement>('.dsh-lp-page-dot[aria-selected="true"]')
                ?.focus({ preventScroll: true })
            })
          }
          return
        }
        const clamped = Math.max(
          0,
          Math.min(nextPageIndex, Math.max(0, appsBaseProjected.length - 1)),
        )
        setAppsPageIndex(clamped)
        if (options?.focusPage) {
          requestAnimationFrame(() => {
            const gridEl = appsGridRefs.current.get(clamped)
            const firstFocusable = gridEl?.querySelector<HTMLElement>(
              'button:not(:disabled), [tabindex="0"]',
            )
            if (firstFocusable) {
              firstFocusable.focus({ preventScroll: true })
              return
            }
            appsZoneRef.current
              ?.querySelector<HTMLElement>('.dsh-lp-page-dot[aria-selected="true"]')
              ?.focus({ preventScroll: true })
          })
        }
      },
      [widgetsBaseProjected.length, appsBaseProjected.length],
    )

    const triggerWidgetsBounce = widgetsMotion.triggerEdgeBounce
    const triggerAppsBounce = appsMotion.triggerEdgeBounce

    useImperativeHandle(
      ref,
      () => ({
        getZoneElements: () => ({
          widgetsEl: widgetsZoneRef.current,
          appsEl: appsZoneRef.current,
        }),
        getNarrowActiveZone: () => narrowActiveZone,
        getPreferredKeyboardZone: () => {
          if (hoveredZone !== null) return hoveredZone
          if (hasExplicitZoneRef.current) return lastActiveZoneRef.current
          if (widgetsPageCount > 1) return 'widgets'
          if (appsPageCount > 1) return 'apps'
          return lastActiveZoneRef.current
        },
        getZonePageInfo: (zone) =>
          zone === 'widgets'
            ? { pageIndex: safeWidgetsPageIndex, pageCount: widgetsPageCount }
            : { pageIndex: safeAppsPageIndex, pageCount: appsPageCount },
        goToZonePage,
        triggerZoneEdgeBounce: (zone, direction) => {
          if (zone === 'widgets') {
            triggerWidgetsBounce(direction)
          } else {
            triggerAppsBounce(direction)
          }
        },
        focusAddedWidget: (widgetItemId) => {
          hasExplicitZoneRef.current = true
          lastActiveZoneRef.current = 'widgets'
          if (metrics.isSplitNarrow) {
            setNarrowActiveZone('widgets')
          }
          setPendingFocusWidgetId(widgetItemId)
        },
        startExtractedAppDrag: (args) => {
          cancelWidgetsDrag()
          startAppsExtractedDrag(args)
        },
        cancelDrag: () => {
          cancelWidgetsDrag()
          cancelAppsDrag()
        },
        shouldSuppressAppClick: () => shouldSuppressAppsClick(),
        getAppsPageIndex: () => safeAppsPageIndex,
        getAppsActiveCanvas: () => appsActiveCanvasRef.current,
      }),
      [
        narrowActiveZone,
        hoveredZone,
        safeWidgetsPageIndex,
        widgetsPageCount,
        safeAppsPageIndex,
        appsPageCount,
        goToZonePage,
        triggerWidgetsBounce,
        triggerAppsBounce,
        metrics.isSplitNarrow,
        cancelWidgetsDrag,
        cancelAppsDrag,
        startAppsExtractedDrag,
        shouldSuppressAppsClick,
      ],
    )

    const handleWidgetsItemPointerDown = useCallback(
      (event: React.PointerEvent<HTMLElement>, item: DesktopItem, pageIndex: number): void => {
        if (isAppsDragActive) return
        widgetsOnItemPointerDown(event, item, pageIndex)
      },
      [isAppsDragActive, widgetsOnItemPointerDown],
    )

    const handleAppsItemPointerDown = useCallback(
      (event: React.PointerEvent<HTMLElement>, item: DesktopItem, pageIndex: number): void => {
        if (isWidgetsDragActive) return
        appsOnItemPointerDown(event, item, pageIndex)
      },
      [isWidgetsDragActive, appsOnItemPointerDown],
    )

    const isWidgetsEmpty =
      widgetsDrag.activeDrag === null && isLayoutEmpty(widgetsDrag.displayLayout)
    const isAppsEmpty =
      !loadingBundles && appsDrag.activeDrag === null && isLayoutEmpty(appsDrag.displayLayout)

    const canShowWidgetsRightEdge = canShowZoneRightEdge(
      widgetsDrag.activeDrag,
      widgetsBaseProjected.length,
      widgetsEditableLayout,
    )
    const showWidgetsRightNewPageHint =
      canShowWidgetsRightEdge &&
      widgetsDrag.activeDrag !== null &&
      widgetsDrag.activeDrag.currentPageIndex >= widgetsBaseProjected.length - 1

    const canShowAppsRightEdge = canShowZoneRightEdge(
      appsDrag.activeDrag,
      appsBaseProjected.length,
      appsEditableLayout,
    )
    const showAppsRightNewPageHint =
      canShowAppsRightEdge &&
      appsDrag.activeDrag !== null &&
      appsDrag.activeDrag.currentPageIndex >= appsBaseProjected.length - 1

    const renderZone = (zone: SplitZoneKind): React.ReactElement => {
      const isWidgets = zone === 'widgets'
      const zoneDrag = isWidgets ? widgetsDrag : appsDrag
      const zoneMotion = isWidgets ? widgetsMotion : appsMotion
      const zoneProjectedPages: readonly ProjectedLayoutPage[] = isWidgets
        ? widgetsProjectedPages
        : appsProjectedPages
      const zoneSafePageIndex = isWidgets ? safeWidgetsPageIndex : safeAppsPageIndex
      const zonePageCount = isWidgets ? widgetsPageCount : appsPageCount
      const zoneIsEmpty = isWidgets ? isWidgetsEmpty : isAppsEmpty
      const zoneCanShowRightEdge = isWidgets ? canShowWidgetsRightEdge : canShowAppsRightEdge
      const zoneShowRightNewPageHint = isWidgets
        ? showWidgetsRightNewPageHint
        : showAppsRightNewPageHint
      const zoneActiveCanvas = isWidgets ? widgetsActiveCanvas : appsActiveCanvas
      const setZoneGridRef = isWidgets ? setWidgetsGridElementRef : setAppsGridElementRef
      const handleZonePointerDown = isWidgets
        ? handleWidgetsItemPointerDown
        : handleAppsItemPointerDown

      const isThisDragging = activeDraggingZone === zone
      const isSiblingDragging = activeDraggingZone !== null && activeDraggingZone !== zone
      const zoneWidthPx = isWidgets ? metrics.splitWidgetsWidth + 8 : metrics.splitAppsWidth + 8
      const zoneStyle: React.CSSProperties | undefined = metrics.isSplitNarrow
        ? undefined
        : {
            flexBasis: `${zoneWidthPx}px`,
            width: `${zoneWidthPx}px`,
          }

      return (
        <div
          key={zone}
          ref={isWidgets ? widgetsZoneRef : appsZoneRef}
          id={metrics.isSplitNarrow ? `dsh-lp-zone-panel-${zone}` : undefined}
          role={metrics.isSplitNarrow ? 'tabpanel' : undefined}
          aria-labelledby={metrics.isSplitNarrow ? `dsh-lp-narrow-tab-${zone}` : undefined}
          className={`dsh-lp-zone ${isWidgets ? 'dsh-lp-zone--widgets' : 'dsh-lp-zone--apps'}`}
          data-lp-zone={zone}
          data-edit-mode={editMode ? 'true' : undefined}
          data-zone-dragging={isThisDragging ? 'true' : undefined}
          data-zone-dimmed={isSiblingDragging ? 'true' : undefined}
          data-zone-hovered={hoveredZone === zone ? 'true' : undefined}
          data-zone-paging={zoneMotion.isSliding ? 'true' : undefined}
          style={zoneStyle}
          onPointerEnter={() => {
            setHoveredZone(zone)
            hasExplicitZoneRef.current = true
            lastActiveZoneRef.current = zone
          }}
          onPointerDown={() => {
            hasExplicitZoneRef.current = true
            lastActiveZoneRef.current = zone
          }}
          onPointerLeave={() => {
            setHoveredZone((prev) => (prev === zone ? null : prev))
          }}
          onFocusCapture={() => {
            hasExplicitZoneRef.current = true
            lastActiveZoneRef.current = zone
          }}
        >
          <div className="dsh-lp-zone-header" aria-hidden={!editMode && activeDraggingZone === null}>
            <span className="dsh-lp-zone-badge">
              {t(isWidgets ? 'desktop.zone.widgets' : 'desktop.zone.apps')}
            </span>
          </div>

          <div
            ref={isWidgets ? widgetsViewportRef : appsViewportRef}
            className="dsh-lp-zone-viewport dsh-lp-carousel-viewport"
            onPointerDown={zoneMotion.onSwipePointerDown}
            onPointerUp={zoneMotion.onSwipePointerUp}
            onPointerCancel={zoneMotion.onSwipePointerCancel}
          >
            {/* Scoped 44px left/right edge-drag hotzones */}
            {zoneDrag.activeDrag && zoneSafePageIndex > 0 && (
              <div
                className="dsh-lp-edge-zone dsh-lp-edge-zone-left"
                data-visible="true"
                data-armed={zoneDrag.activeDrag.armedEdge === 'left' ? 'true' : undefined}
                aria-hidden="true"
              >
                <span className="dsh-lp-edge-pill">
                  <span>‹</span>
                  <span>{t('desktop.edgeHint.prev')}</span>
                </span>
              </div>
            )}
            {zoneCanShowRightEdge && zoneDrag.activeDrag && (
              <div
                className="dsh-lp-edge-zone dsh-lp-edge-zone-right"
                data-visible="true"
                data-armed={zoneDrag.activeDrag.armedEdge === 'right' ? 'true' : undefined}
                aria-hidden="true"
              >
                <span className="dsh-lp-edge-pill">
                  <span>{zoneShowRightNewPageHint ? '+' : '›'}</span>
                  <span>
                    {zoneShowRightNewPageHint
                      ? t('desktop.edgeHint.newPage')
                      : t('desktop.edgeHint.next')}
                  </span>
                </span>
              </div>
            )}

            {zoneIsEmpty ? (
              <div className="dsh-lp-page-slide">
                <button
                  type="button"
                  className="dsh-lp-zone-empty-card"
                  onClick={isWidgets ? onOpenWidgetGallery : onOpenDesktopManager}
                >
                  <span className="dsh-lp-zone-empty-plus" aria-hidden="true">
                    +
                  </span>
                  <span className="dsh-lp-zone-empty-title">
                    {t(isWidgets ? 'desktop.zone.emptyWidgetsTitle' : 'desktop.zone.emptyAppsTitle')}
                  </span>
                  <span className="dsh-lp-zone-empty-desc">
                    {t(isWidgets ? 'desktop.zone.emptyWidgetsDesc' : 'desktop.zone.emptyAppsDesc')}
                  </span>
                </button>
              </div>
            ) : (
              <div
                className="dsh-lp-carousel-track"
                data-sliding={zoneMotion.isSliding ? 'true' : undefined}
                data-edge-bouncing={zoneMotion.edgeBounceOffsetPx !== 0 ? 'true' : undefined}
                style={
                  zoneSafePageIndex === 0 &&
                  zoneMotion.edgeBounceOffsetPx === 0 &&
                  !zoneMotion.isSliding
                    ? undefined
                    : {
                        transform:
                          zoneMotion.edgeBounceOffsetPx !== 0
                            ? `translate3d(calc(${-zoneSafePageIndex * 100}% + ${zoneMotion.edgeBounceOffsetPx}px), 0, 0)`
                            : `translate3d(${-zoneSafePageIndex * 100}%, 0, 0)`,
                      }
                }
                onTransitionEnd={zoneMotion.handleTransitionEnd}
              >
                {zoneProjectedPages.map((projectedPage, displayIdx) => {
                  const sourcePage = zoneDrag.displayLayout.pages[projectedPage.sourcePageIndex] ?? {
                    id: projectedPage.pageId,
                    items: [],
                  }
                  const pageActiveDrag =
                    zoneDrag.activeDrag !== null &&
                    (displayIdx === zoneDrag.activeDrag.originPageIndex ||
                      displayIdx === zoneDrag.activeDrag.currentPageIndex)
                      ? zoneDrag.activeDrag
                      : null
                  const pageSettlingItemId =
                    displayIdx === zoneSafePageIndex
                      ? (zoneDrag.settlingGhost?.item.itemId ?? null)
                      : null

                  return (
                    <section
                      key={projectedPage.key}
                      id={`dsh-lp-zone-${zone}-page-${projectedPage.key}`}
                      className="dsh-lp-page-slide"
                      role={zonePageCount > 1 ? 'tabpanel' : undefined}
                      aria-label={t('desktop.page.label', { n: displayIdx + 1 })}
                      aria-hidden={displayIdx !== zoneSafePageIndex}
                      inert={displayIdx !== zoneSafePageIndex}
                    >
                      <DesktopGrid
                        page={sourcePage}
                        projectedPage={projectedPage}
                        pageIndex={displayIdx}
                        isActive={displayIdx === zoneSafePageIndex}
                        cols={projectedPage.cols}
                        rows={projectedPage.rows}
                        compact={false}
                        activeCanvas={zoneActiveCanvas}
                        colorScheme={colorScheme}
                        glassStyle={glassStyle}
                        iconStyle={iconStyle}
                        iconGlassTone={iconGlassTone}
                        appsById={appsById}
                        overrides={overrides}
                        activeDrag={pageActiveDrag}
                        settlingItemId={pageSettlingItemId}
                        editMode={editMode}
                        resizeFlipBridge={resizeFlipBridge}
                        resizeSettleToken={resizeSettleToken}
                        reduceMotion={reduceMotion}
                        t={t}
                        renderFactorySlot={renderFactorySlot}
                        renderWidgetItem={renderWidgetItem}
                        resolveWidgetTitle={resolveWidgetTitle}
                        setGridElementRef={setZoneGridRef}
                        onActivateApp={onActivateApp}
                        onOpenFolder={onOpenFolder}
                        onQuickHideApp={onQuickHideApp}
                        onAppContextMenu={onAppContextMenu}
                        onFolderContextMenu={onFolderContextMenu}
                        onItemPointerDown={handleZonePointerDown}
                        onResizeWidget={onResizeWidget}
                        onRemoveWidget={onRemoveWidget}
                      />
                    </section>
                  )
                })}
              </div>
            )}
          </div>

          {showZonePageDots && (
            <div
              className="dsh-lp-zone-dots-slot"
              aria-hidden={zonePageCount <= 1 ? 'true' : undefined}
            >
              {zonePageCount > 1 && (
                <div
                  className="dsh-lp-page-dots"
                  role="tablist"
                  aria-label={t(
                    isWidgets ? 'desktop.zone.widgetsDotsAria' : 'desktop.zone.appsDotsAria',
                  )}
                  onKeyDown={(event) => {
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: zoneSafePageIndex,
                      count: zonePageCount,
                      itemSelector: '[role="tab"]',
                      orientation: 'horizontal',
                      onSelectIndex: (nextIndex) => {
                        goToZonePage(zone, nextIndex)
                      },
                    })
                  }}
                >
                  {zoneProjectedPages.map((projectedPage, index) => (
                    <button
                      key={projectedPage.key}
                      type="button"
                      role="tab"
                      className="dsh-lp-page-dot"
                      aria-selected={index === zoneSafePageIndex}
                      aria-controls={`dsh-lp-zone-${zone}-page-${projectedPage.key}`}
                      tabIndex={index === zoneSafePageIndex ? 0 : -1}
                      aria-label={t('desktop.page.label', { n: index + 1 })}
                      onClick={() => {
                        goToZonePage(zone, index)
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )
    }

    const activeGhostDrag = widgetsDrag.activeDrag ?? appsDrag.activeDrag
    const activeSettlingGhost = widgetsDrag.settlingGhost ?? appsDrag.settlingGhost
    const activeGhostRef = widgetsDrag.activeDrag ? widgetsDrag.ghostRef : appsDrag.ghostRef
    const dividerActive = hoveredZone !== null || widgetsMotion.isSliding || appsMotion.isSliding
    const splitStageStyle = useMemo(
      () =>
        ({
          '--lp-zone-dots-h': showZonePageDots ? '44px' : '0px',
          '--lp-zone-grid-h': `${metrics.rows * metrics.cellHeight + Math.max(0, metrics.rows - 1) * metrics.rowGap}px`,
        }) as React.CSSProperties,
      [showZonePageDots, metrics.rows, metrics.cellHeight, metrics.rowGap],
    )

    return (
      <>
        {metrics.isSplitNarrow && (
          <div
            className="dsh-lp-split-narrow-tabs"
            role="tablist"
            aria-label={t('desktop.zone.switcherAria')}
            onKeyDown={(event) => {
              handleRovingSelectionKeyDown(event, {
                currentIndex: Math.max(0, NARROW_ZONE_TABS.indexOf(narrowActiveZone)),
                count: NARROW_ZONE_TABS.length,
                itemSelector: '[role="tab"]',
                orientation: 'horizontal',
                onSelectIndex: (nextIndex) => {
                  const nextZone = NARROW_ZONE_TABS[nextIndex]
                  if (nextZone) {
                    setNarrowActiveZone(nextZone)
                    hasExplicitZoneRef.current = true
                    lastActiveZoneRef.current = nextZone
                  }
                },
              })
            }}
          >
            {NARROW_ZONE_TABS.map((zone) => {
              const selected = narrowActiveZone === zone
              return (
                <button
                  key={zone}
                  type="button"
                  role="tab"
                  id={`dsh-lp-narrow-tab-${zone}`}
                  className="dsh-lp-split-narrow-tab"
                  aria-selected={selected}
                  aria-controls={`dsh-lp-zone-panel-${zone}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => {
                    setNarrowActiveZone(zone)
                    hasExplicitZoneRef.current = true
                    lastActiveZoneRef.current = zone
                  }}
                >
                  {t(zone === 'widgets' ? 'desktop.zone.widgets' : 'desktop.zone.apps')}
                </button>
              )
            })}
          </div>
        )}

        <div
          className="dsh-lp-split-stage"
          data-split-order={splitZoneOrder}
          data-dragging-zone={activeDraggingZone ?? undefined}
          style={splitStageStyle}
        >
          {metrics.isSplitNarrow ? (
            renderZone(narrowActiveZone)
          ) : (
            <>
              {renderZone('widgets')}
              <div
                className="dsh-lp-split-divider"
                data-active={dividerActive ? 'true' : undefined}
                aria-hidden="true"
              />
              {renderZone('apps')}
            </>
          )}
        </div>

        <DragGhost
          activeDrag={activeGhostDrag}
          settlingGhost={activeSettlingGhost}
          ghostRef={activeGhostRef}
          appsById={appsById}
          iconOverrides={overrides}
          renderFactorySlot={renderFactorySlot}
          resolveWidgetTitle={resolveWidgetTitle}
          compact={false}
          colorScheme={colorScheme}
          glassStyle={glassStyle}
          iconStyle={iconStyle}
          iconTintHue={iconTintHue}
          iconGlassTone={iconGlassTone ?? colorScheme}
          tintFilterVars={tintFilterVars}
          liquidRefract={liquidRefract}
          iconSize={iconSize}
          metricsStyle={dragGhostMetricsStyle}
          isOutsideZone={activeGhostDrag?.isPointerOutsideZone === true}
        />
      </>
    )
  },
)
