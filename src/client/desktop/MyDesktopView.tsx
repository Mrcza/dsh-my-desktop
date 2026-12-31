/**
 * Main iPadOS-style multi-page desktop canvas for `dsh-my-desktop`.
 *
 * Orchestrates:
 * - Responsive 5 / 4 / 3-column ResizeObserver geometry (lossless narrow projection)
 * - Horizontal spring carousel, Page Dots, keyboard Left/Right arrows, mouse wheel & trackpad paging
 * - Pointer Events drag-and-drop with live 2D reflow, 350ms 60%-core folder merge, and 48px edge-drag page flips
 * - Frosted FolderModal with inline rename, internal reorder, and >300ms drag-outside desktop handoff
 * - ContextMenu, IconCustomizeDialog, BackgroundLayer (presets + 5 Windows wallpaper modes + 404 fallback)
 * - In-desktop floating Toast/Undo banner
 * - Zero-coupling render slots for `ui-ecosys` widgets, Spotlight chat pill, widget gallery, settings drawer, and desktop manager
 */
import type React from 'react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  MY_DESKTOP_PANEL_ID,
  type AdaptiveCanvasKey,
  type DiscoveredApp,
  type FolderDesktopItem,
  type GlassStylePreset,
  type GridDimensions,
  type IconOverridesMap,
  type IconStylePreset,
  type LayoutRecoveryState,
  type ProjectedLayoutPage,
  type SplitZoneKind,
  type WidgetSize,
} from '../../shared/types.ts'
import {
  LIGHT_PHOTO_LOW_SCRIM_THRESHOLD,
  buildBigScreenCssVars,
  buildDragGhostMetricsVars,
  buildIconTintStyleVars,
  buildPresetThemeTokens,
  buildVisualLayout,
  computeBigScreenMetrics,
  computePresetBaseLuminance,
  findItemLocation,
  getCanonicalGridRows,
  getGridDimensions,
  hslHueToOklchHue,
  materializeAdaptiveLayout,
  materializeProjectedCanvasAsEditable,
  mergePreservedUnresolvedItems,
  projectLayoutForViewport,
  renameFolder,
  reorderFolderChildren,
  resolveEffectiveBackground,
  resolveIconDisplayTitle,
  resolveIconGlassTone,
  shouldUseLightForegroundOverImage,
  type BigScreenMetrics,
  type IconGlassTone,
  type WallpaperAnalysis,
} from '../../shared/index.ts'
import type { DshClientContext, DshMainSlotProps } from '../dsh-types.ts'
import { hasOpenExternalDialog } from '../composer/composer-popover.ts'
import { useDiscoveredApps, type PluginManagerBridge } from '../discovery/index.ts'
import { useMyDesktopLocale } from '../i18n/index.ts'
import { useMyDesktopStore, type MyDesktopStore } from '../store/index.ts'
import { useEffectiveColorScheme } from '../theme/useEffectiveColorScheme.ts'
import { BackgroundLayer, type WallpaperLoadState } from './BackgroundLayer.tsx'
import { useWallpaperSlideshow } from './wallpaper-slideshow.ts'
import {
  ContextMenu,
  type ContextMenuState,
} from './ContextMenu.tsx'
import {
  buildAppContextMenuItems,
  buildFolderContextMenuItems,
  findIconTileOpener,
  type ActiveCanvasContext,
} from './context-menu-builder.ts'
import { DesktopGrid, type RenderWidgetItemArgs } from './DesktopGrid.tsx'
import { DragGhost } from './DragGhost.tsx'
import { FolderModal } from './FolderModal.tsx'
import { IconCustomizeDialog } from './IconCustomizeDialog.tsx'
import {
  BLANK_LONG_PRESS_MOVE_TOLERANCE_PX,
  BLANK_LONG_PRESS_MS,
  RESIZE_SETTLE_DEBOUNCE_MS,
  computeResizeFitScale,
  isBlankDesktopTarget,
  prefersReducedMotion,
  shouldActivateAppInMode,
  type CenterPoint,
  type Point2D,
  type ResizeFlipBridge,
} from './motion-state.ts'
import { SplitDesktopStage, type SplitDesktopStageHandle } from './SplitDesktopStage.tsx'
import { TintedIconFilterDefs, useTintedIconFilterIds } from './TintedIconFilterDefs.tsx'
import { useCarouselMotion } from './useCarouselMotion.ts'
import { useDesktopDrag } from './useDesktopDrag.ts'
import { useExternalOverlayGuard } from './useExternalOverlayGuard.ts'
import {
  createSplitWheelRouter,
  createWheelPagingController,
  normalizeWheelDeltas,
  resolveDominantWheelAxis,
  resolveWheelZoneTarget,
  shouldYieldWheelToTarget,
  type SplitWheelRouter,
  type WheelPagingController,
} from './wheel-paging.ts'
import { shouldEnableHeaderWindowDrag } from './window-drag.ts'

export type { RenderWidgetItemArgs } from './DesktopGrid.tsx'

export interface MyDesktopViewProps extends DshMainSlotProps {
  readonly ctx: DshClientContext
  readonly store: MyDesktopStore
  /** Lifecycle-safe optional bridge to DSH's Plugin Manager remote. */
  readonly pluginManagerBridge?: PluginManagerBridge
  /** Optional widget card renderer provided by `ui-ecosys`. */
  readonly renderWidgetItem?: (args: RenderWidgetItemArgs) => React.ReactNode
  /** Resolve localized widget display title for drag ghosts and accessibility labels. */
  readonly resolveWidgetTitle?: (widgetId: string) => string | undefined
  /** Optional bottom iOS Spotlight pill + native DSH composer slot. */
  readonly renderSpotlight?: (args: {
    readonly colorScheme: 'light' | 'dark'
    readonly glassStyle: GlassStylePreset
    readonly expanded: boolean
    readonly initialMode: 'chat' | 'search'
    readonly onExpandedChange: (expanded: boolean) => void
    readonly isDesktopActive: boolean
    readonly discoveredApps: readonly DiscoveredApp[]
    readonly iconOverrides: IconOverridesMap
    readonly onActivateApp: (app: DiscoveredApp) => void
    readonly localeId: string
  }) => React.ReactNode
  /** Optional Widget Gallery drawer/modal renderer. */
  readonly renderWidgetGallery?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly currentPageIndex: number
    readonly discoveredApps: readonly DiscoveredApp[]
    readonly colorScheme: 'light' | 'dark'
    readonly glassStyle: GlassStylePreset
    readonly iconStyle?: IconStylePreset
    readonly iconGlassTone?: IconGlassTone
    readonly adaptiveTarget?: {
      readonly canvas: AdaptiveCanvasKey
      readonly cols: number
      readonly rows: number
    }
    readonly onWidgetAdded?: (itemId: string) => void
  }) => React.ReactNode
  /** Optional quick Settings drawer renderer. */
  readonly renderSettingsDrawer?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly colorScheme: 'light' | 'dark'
    readonly iconGlassTone?: IconGlassTone
    readonly wallpaperAccent?: string | null
    readonly layoutRecovery?: LayoutRecoveryState | null
    readonly bigScreenMetrics?: BigScreenMetrics
    readonly onOpenDesktopManager: () => void
    readonly onResetLayout: () => void
  }) => React.ReactNode
  /** Optional Desktop Manager modal renderer. */
  readonly renderDesktopManager?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly discoveredApps: readonly DiscoveredApp[]
    readonly colorScheme: 'light' | 'dark'
    readonly glassStyle: GlassStylePreset
    readonly layoutRecovery?: LayoutRecoveryState | null
  }) => React.ReactNode
  /** Optional controlled open flags for external toolbar triggers. */
  readonly widgetGalleryOpen?: boolean
  readonly onOpenWidgetGallery?: (open: boolean) => void
  readonly settingsDrawerOpen?: boolean
  readonly onOpenSettings?: (open: boolean) => void
  readonly managerOpen?: boolean
  readonly onOpenManager?: (open: boolean) => void
  /** Reports currently renderable enabled, non-hidden app IDs once discovery settles. */
  readonly onRenderableAppIdsChange?: (ids: ReadonlySet<string> | null) => void
}

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return el.isContentEditable
}


function ToolbarPlusIcon(): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10.25 3.25H5.5A2.25 2.25 0 0 0 3.25 5.5v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25V9.75"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15 2.75v4.5M12.75 5h4.5"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ToolbarManageIcon(): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3.25" y="4.5" width="3.5" height="3.5" rx="1" stroke="currentColor" strokeWidth="1.35" />
      <path d="M9.5 6.25h7.25" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <rect x="3.25" y="12" width="3.5" height="3.5" rx="1" stroke="currentColor" strokeWidth="1.35" />
      <path d="M9.5 13.75h7.25" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  )
}

function ToolbarEditIcon(): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M13.5 3.75a1.85 1.85 0 0 1 2.62 2.62L8.4 14.1l-3.65.9.9-3.65 7.85-7.6Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M11.8 5.45 14.42 8.07" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  )
}

function ToolbarSettingsIcon(): React.ReactElement {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3.25 6.5h3.5M10.75 6.5h6" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <circle cx="8.75" cy="6.5" r="2" stroke="currentColor" strokeWidth="1.35" />
      <path d="M3.25 13.5h6.5M13.75 13.5h3" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
      <circle cx="11.75" cy="13.5" r="2" stroke="currentColor" strokeWidth="1.35" />
    </svg>
  )
}

interface DesktopDockProps {
  readonly showDock: boolean
  readonly showPageDots: boolean
  readonly hideGlobalPageDots?: boolean
  readonly showSpotlight: boolean
  readonly pageCount: number
  readonly projectedPages: readonly ProjectedLayoutPage[]
  readonly safePageIndex: number
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly spotlightExpanded: boolean
  readonly spotlightInitialMode: 'chat' | 'search'
  readonly isDesktopActive: boolean
  readonly discoveredApps: readonly DiscoveredApp[]
  readonly iconOverrides: IconOverridesMap
  readonly localeId: string
  readonly t: ReturnType<typeof useMyDesktopLocale>['t']
  readonly goToDisplayPage: (index: number) => void
  readonly onSpotlightExpandedChange: (expanded: boolean) => void
  readonly onActivateApp: (app: DiscoveredApp) => void
  readonly renderSpotlight?: MyDesktopViewProps['renderSpotlight']
}

const DesktopDock = memo(function DesktopDockInner({
  showDock,
  showPageDots,
  hideGlobalPageDots = false,
  showSpotlight,
  pageCount,
  projectedPages,
  safePageIndex,
  colorScheme,
  glassStyle,
  spotlightExpanded,
  spotlightInitialMode,
  isDesktopActive,
  discoveredApps,
  iconOverrides,
  localeId,
  t,
  goToDisplayPage,
  onSpotlightExpandedChange,
  onActivateApp,
  renderSpotlight,
}: DesktopDockProps): React.ReactElement {
  const dotRefs = useRef<Array<HTMLButtonElement | null>>([])

  const handleDotsKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (pageCount <= 1) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowLeft') {
      nextIndex = (safePageIndex - 1 + pageCount) % pageCount
    } else if (event.key === 'ArrowRight') {
      nextIndex = (safePageIndex + 1) % pageCount
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = pageCount - 1
    }
    if (nextIndex === null) return
    event.preventDefault()
    event.stopPropagation()
    goToDisplayPage(nextIndex)
    dotRefs.current[nextIndex]?.focus({ preventScroll: true })
  }

  return (
    <footer
      className="dsh-lp-footer"
      data-empty={!(showDock && showPageDots && !hideGlobalPageDots) && !showSpotlight ? 'true' : undefined}
    >
      {showDock && showPageDots && (
        !hideGlobalPageDots && (
          <div
            className="dsh-lp-page-dots-slot"
            aria-hidden={pageCount <= 1 ? 'true' : undefined}
          >
            {pageCount > 1 && (
              <div
                className="dsh-lp-page-dots"
                role="tablist"
                aria-label={t('desktop.page.dotsAria')}
                onKeyDown={handleDotsKeyDown}
              >
                {projectedPages.map((projectedPage, index) => (
                  <button
                    key={projectedPage.key}
                    ref={(el) => {
                      dotRefs.current[index] = el
                    }}
                    type="button"
                    role="tab"
                    className="dsh-lp-page-dot"
                    aria-selected={index === safePageIndex}
                    aria-controls={`dsh-lp-page-${projectedPage.key}`}
                    tabIndex={index === safePageIndex ? 0 : -1}
                    aria-label={t('desktop.page.label', { n: index + 1 })}
                    onClick={() => {
                      goToDisplayPage(index)
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )
      )}

      {showSpotlight && renderSpotlight && (
        <div className="dsh-lp-spotlight-slot">
          {renderSpotlight({
            colorScheme,
            glassStyle,
            expanded: spotlightExpanded,
            initialMode: spotlightInitialMode,
            onExpandedChange: onSpotlightExpandedChange,
            isDesktopActive,
            discoveredApps,
            iconOverrides,
            onActivateApp,
            localeId,
          })}
        </div>
      )}
    </footer>
  )
})

/**
 * Boutique iPadOS MyDesktop desktop component mounted into DSH `main` (`key: 'my-desktop'`).
 */
export function MyDesktopView({
  ctx,
  store,
  pluginManagerBridge,
  t: slotT,
  useTheme,
  usePanelInfo,
  renderFactorySlot,
  renderWidgetItem,
  resolveWidgetTitle,
  renderSpotlight,
  renderWidgetGallery,
  renderSettingsDrawer,
  renderDesktopManager,
  widgetGalleryOpen: controlledGalleryOpen,
  onOpenWidgetGallery,
  settingsDrawerOpen: controlledSettingsOpen,
  onOpenSettings,
  managerOpen: controlledManagerOpen,
  onOpenManager,
  onRenderableAppIdsChange,
}: MyDesktopViewProps): React.ReactElement {
  const state = useMyDesktopStore(store)
  const { isZh, localeId, t } = useMyDesktopLocale(ctx.locale, slotT)
  const {
    apps: discoveredApps,
    loadingBundles,
    bundlesStatus,
    bundlesSettled,
    modulesSettled,
  } = useDiscoveredApps(ctx, pluginManagerBridge)

  const glassStyle = state.preferences.appearance.glassStyle
  const autoHideToolbar = state.preferences.appearance.autoHideToolbar
  const reduceMotion = state.preferences.appearance.reduceMotion
  const labelStyle = state.preferences.appearance.labelStyle
  const showDock = state.preferences.dock.showDock
  const showPageDots = state.preferences.dock.showPageDots
  const showSpotlight = state.preferences.dock.showSpotlight
  const displayPrefs = state.preferences.display
  const isBigScreen = displayPrefs.mode === 'big-screen'
  const isSplit = isBigScreen && displayPrefs.arrangement === 'split'
  const isFree = isBigScreen && !isSplit

  const colorScheme = useEffectiveColorScheme(ctx, useTheme)

  const activePanelId = usePanelInfo?.((info) => info.activePanelId)
  const isDesktopActive = activePanelId === undefined || activePanelId === MY_DESKTOP_PANEL_ID

  // Controlled / uncontrolled overlay states
  const [uncontrolledGalleryOpen, setUncontrolledGalleryOpen] = useState(false)
  const [uncontrolledSettingsOpen, setUncontrolledSettingsOpen] = useState(false)
  const [uncontrolledManagerOpen, setUncontrolledManagerOpen] = useState(false)
  const [spotlightExpanded, setSpotlightExpanded] = useState(false)
  const [spotlightInitialMode, setSpotlightInitialMode] = useState<'chat' | 'search'>('chat')

  useEffect(() => {
    if (!showSpotlight && spotlightExpanded) {
      setSpotlightExpanded(false)
    }
  }, [showSpotlight, spotlightExpanded])

  const galleryOpen = controlledGalleryOpen ?? uncontrolledGalleryOpen
  const settingsOpen = controlledSettingsOpen ?? uncontrolledSettingsOpen
  const managerOpen = controlledManagerOpen ?? uncontrolledManagerOpen

  const setGalleryOpen = useCallback(
    (open: boolean): void => {
      if (onOpenWidgetGallery) onOpenWidgetGallery(open)
      else setUncontrolledGalleryOpen(open)
    },
    [onOpenWidgetGallery],
  )
  const setSettingsOpen = useCallback(
    (open: boolean): void => {
      if (onOpenSettings) onOpenSettings(open)
      else setUncontrolledSettingsOpen(open)
    },
    [onOpenSettings],
  )
  const setManagerOpen = useCallback(
    (open: boolean): void => {
      if (onOpenManager) onOpenManager(open)
      else setUncontrolledManagerOpen(open)
    },
    [onOpenManager],
  )

  const [editMode, setEditMode] = useState(false)
  const [confirmingLayoutRecoveryReset, setConfirmingLayoutRecoveryReset] = useState(false)
  const layoutRecoveryResetBtnRef = useRef<HTMLButtonElement | null>(null)
  const layoutRecoveryCancelBtnRef = useRef<HTMLButtonElement | null>(null)
  const prevConfirmingLayoutRecoveryRef = useRef(false)

  useEffect(() => {
    if (state.layoutRecovery === null && confirmingLayoutRecoveryReset) {
      setConfirmingLayoutRecoveryReset(false)
    }
  }, [state.layoutRecovery, confirmingLayoutRecoveryReset])

  useEffect(() => {
    const wasConfirming = prevConfirmingLayoutRecoveryRef.current
    prevConfirmingLayoutRecoveryRef.current = confirmingLayoutRecoveryReset
    if (confirmingLayoutRecoveryReset && !wasConfirming) {
      layoutRecoveryCancelBtnRef.current?.focus({ preventScroll: true })
    } else if (!confirmingLayoutRecoveryReset && wasConfirming && state.layoutRecovery !== null) {
      layoutRecoveryResetBtnRef.current?.focus({ preventScroll: true })
    }
  }, [confirmingLayoutRecoveryReset, state.layoutRecovery])
  const [openFolderState, setOpenFolderState] = useState<{
    readonly folderId: string
    readonly autoFocusRename: boolean
    readonly originPoint: Point2D | null
    readonly pageIndex: number
  } | null>(null)
  const folderReturnFocusRef = useRef<HTMLElement | null>(null)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])
  const [customizingAppId, setCustomizingAppId] = useState<string | null>(null)
  const customizeReturnFocusRef = useRef<HTMLElement | null>(null)
  const [wallpaperLoadState, setWallpaperLoadState] = useState<WallpaperLoadState>('idle')
  const [wallpaperAnalysis, setWallpaperAnalysis] = useState<WallpaperAnalysis | null>(null)
  const [splitDragActive, setSplitDragActive] = useState(false)
  const [splitWidgetsPageIndex, setSplitWidgetsPageIndex] = useState(0)
  const [splitAppsPageIndex, setSplitAppsPageIndex] = useState(0)
  const [pendingFocusFreeItemId, setPendingFocusFreeItemId] = useState<string | null>(null)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const splitStageRef = useRef<SplitDesktopStageHandle | null>(null)
  const gridRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
  const wheelControllerRef = useRef<WheelPagingController | null>(null)
  const splitWheelRouterRef = useRef<SplitWheelRouter | null>(null)
  const blankPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blankPressOriginRef = useRef<{ readonly x: number; readonly y: number; readonly pointerId: number } | null>(null)
  const suppressBlankClickRef = useRef(false)
  const suppressBlankResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const canonicalRows = getCanonicalGridRows(state.maxColumns)
  const [gridDims, setGridDims] = useState<GridDimensions>({
    cols: state.maxColumns,
    rows: canonicalRows,
  })
  const [viewportMetrics, setViewportMetrics] = useState<{
    readonly viewportWidth: number
    readonly viewportHeight: number
    readonly stageHeight: number
  }>(() => {
    const vw = typeof window !== 'undefined' && window.innerWidth > 0 ? Math.round(window.innerWidth) : 1440
    const vh = typeof window !== 'undefined' && window.innerHeight > 0 ? Math.round(window.innerHeight) : 900
    return {
      viewportWidth: vw,
      viewportHeight: vh,
      stageHeight: Math.max(360, vh - 140),
    }
  })
  const [displayPageIndex, setDisplayPageIndex] = useState<number>(state.activePageIndex)
  const [resizeSettleToken, setResizeSettleToken] = useState<number>(0)

  const isResizingRef = useRef(false)
  const hasMeasuredOnceRef = useRef(false)
  const frozenNaturalRef = useRef<{ readonly width: number; readonly height: number } | null>(null)
  const committedDimsRef = useRef<GridDimensions>(gridDims)
  const committedViewportRef = useRef(viewportMetrics)
  const maxColumnsRef = useRef(state.maxColumns)
  const prevMaxColumnsRef = useRef(state.maxColumns)
  const isSplitRef = useRef(isSplit)
  const isSplitNarrowRef = useRef(false)
  const isDesktopActiveRef = useRef(isDesktopActive)
  const reduceMotionRef = useRef(reduceMotion)
  const anyDragActiveRef = useRef(false)
  const displayPageIndexRef = useRef(displayPageIndex)
  const safePageIndexRef = useRef(displayPageIndex)
  const showZonePageDotsRef = useRef(showDock && showPageDots)

  maxColumnsRef.current = state.maxColumns
  isSplitRef.current = isSplit
  isDesktopActiveRef.current = isDesktopActive
  reduceMotionRef.current = reduceMotion
  displayPageIndexRef.current = displayPageIndex
  showZonePageDotsRef.current = showDock && showPageDots

  const resizeFlipBridgeRef = useRef<ResizeFlipBridge | null>(null)
  if (resizeFlipBridgeRef.current === null) {
    resizeFlipBridgeRef.current = {
      generation: 0,
      preRects: new Map<string, CenterPoint>(),
      collectors: new Set(),
      flushPreviewTransform: () => {
        isResizingRef.current = false
        frozenNaturalRef.current = null
        const el = rootRef.current
        if (el) {
          el.removeAttribute('data-resizing')
          el.removeAttribute('data-resizing-scaled')
          el.style.removeProperty('--lp-resize-preview-scale')
        }
      },
    }
  }
  const resizeFlipBridge = resizeFlipBridgeRef.current

  const captureResizePreRects = useCallback((): void => {
    const bridge = resizeFlipBridgeRef.current
    if (!bridge) return
    const next = new Map<string, CenterPoint>()
    for (const collector of bridge.collectors) {
      const entries = collector()
      for (const [id, center] of entries) {
        next.set(id, center)
      }
    }
    bridge.preRects = next
    bridge.generation += 1
  }, [])

  // Safety net: ensure resize preview attributes are cleared even if no
  // DesktopGrid is currently mounted (e.g. empty desktop or empty split zone).
  useLayoutEffect(() => {
    resizeFlipBridgeRef.current?.flushPreviewTransform()
  }, [resizeSettleToken])

  // Smoothly FLIP icons when density (maxColumns) changes in Settings.
  useEffect(() => {
    if (prevMaxColumnsRef.current === state.maxColumns) return
    prevMaxColumnsRef.current = state.maxColumns
    if (!hasMeasuredOnceRef.current) return
    const rootEl = rootRef.current
    const stageEl = stageRef.current
    if (!rootEl) return
    const rootRect = rootEl.getBoundingClientRect()
    if (rootRect.width <= 0) return
    const stageHeight = stageEl?.getBoundingClientRect().height
    const nextDims = getGridDimensions(
      rootRect.width,
      stageHeight && stageHeight > 0 ? stageHeight : undefined,
      state.maxColumns,
    )
    const shouldFlip = isDesktopActiveRef.current && !prefersReducedMotion(reduceMotionRef.current)
    if (shouldFlip) {
      captureResizePreRects()
    }
    committedDimsRef.current = nextDims
    setGridDims((prev) =>
      prev.cols === nextDims.cols && prev.rows === nextDims.rows ? prev : nextDims,
    )
    if (shouldFlip) {
      setResizeSettleToken((n) => n + 1)
    }
  }, [state.maxColumns, captureResizePreRects])

  // Measure container width/height and stage height via ResizeObserver with
  // debounced settle + pure-GPU shrink-preview scaling during active drags,
  // followed by a single spring FLIP reflow once the user pauses.
  useEffect(() => {
    const rootEl = rootRef.current
    const stageEl = stageRef.current
    if (!rootEl || typeof ResizeObserver === 'undefined') return
    let settleTimer: ReturnType<typeof setTimeout> | null = null
    let disposed = false

    interface MeasuredGeometry {
      readonly roundedW: number
      readonly roundedH: number
      readonly roundedStageH: number
      readonly nextDims: GridDimensions
    }

    const clearSettleTimer = (): void => {
      if (settleTimer !== null) {
        clearTimeout(settleTimer)
        settleTimer = null
      }
    }

    const readMetrics = (): MeasuredGeometry | null => {
      const rootRect = rootEl.getBoundingClientRect()
      const width = rootRect.width
      if (width <= 0) return null
      const stageHeight = stageEl?.getBoundingClientRect().height
      const nextDims = getGridDimensions(
        width,
        stageHeight && stageHeight > 0 ? stageHeight : undefined,
        maxColumnsRef.current,
      )
      const roundedW = Math.round(width)
      const fallbackH =
        typeof window !== 'undefined' && window.innerHeight > 0 ? window.innerHeight : 900
      const roundedH = Math.round(rootRect.height > 0 ? rootRect.height : fallbackH)
      const roundedStageH = Math.round(
        stageHeight && stageHeight > 0 ? stageHeight : Math.max(360, roundedH - 140),
      )
      return { roundedW, roundedH, roundedStageH, nextDims }
    }

    const isSameAsCommitted = (m: MeasuredGeometry): boolean => {
      const cd = committedDimsRef.current
      const cv = committedViewportRef.current
      return (
        cd.cols === m.nextDims.cols &&
        cd.rows === m.nextDims.rows &&
        cv.viewportWidth === m.roundedW &&
        cv.viewportHeight === m.roundedH &&
        cv.stageHeight === m.roundedStageH
      )
    }

    const commitImmediately = (m: MeasuredGeometry): void => {
      committedDimsRef.current = m.nextDims
      committedViewportRef.current = {
        viewportWidth: m.roundedW,
        viewportHeight: m.roundedH,
        stageHeight: m.roundedStageH,
      }
      setGridDims((prev) =>
        prev.cols === m.nextDims.cols && prev.rows === m.nextDims.rows ? prev : m.nextDims,
      )
      setViewportMetrics((prev) =>
        prev.viewportWidth === m.roundedW &&
        prev.viewportHeight === m.roundedH &&
        prev.stageHeight === m.roundedStageH
          ? prev
          : {
              viewportWidth: m.roundedW,
              viewportHeight: m.roundedH,
              stageHeight: m.roundedStageH,
            },
      )
    }

    const measureAvailableArea = (): { readonly availW: number; readonly availH: number } => {
      if (!stageEl) return { availW: 0, availH: 0 }
      let extraTop = 0
      if (isSplitRef.current) {
        const tabsEl = stageEl.querySelector<HTMLElement>('.dsh-lp-split-narrow-tabs')
        if (tabsEl) {
          const tabsStyle = getComputedStyle(tabsEl)
          extraTop +=
            tabsEl.offsetHeight +
            (parseFloat(tabsStyle.marginTop) || 0) +
            (parseFloat(tabsStyle.marginBottom) || 0)
        }
        const splitStageEl = stageEl.querySelector<HTMLElement>('.dsh-lp-split-stage')
        if (splitStageEl) {
          const splitStyle = getComputedStyle(splitStageEl)
          extraTop += parseFloat(splitStyle.paddingTop) || 0
        }
      }
      return {
        availW: Math.max(0, stageEl.clientWidth - 24),
        availH: Math.max(0, stageEl.clientHeight - 24 - extraTop),
      }
    }

    const measureNaturalSize = (): { readonly width: number; readonly height: number } | null => {
      if (isSplitRef.current) {
        const splitStageEl = stageEl?.querySelector<HTMLElement>('.dsh-lp-split-stage') ?? null
        if (!splitStageEl) return null
        let totalW = 0
        let maxChildH = 0
        for (const child of Array.from(splitStageEl.children)) {
          if (child instanceof HTMLElement) {
            totalW += child.offsetWidth
            if (child.offsetHeight > maxChildH) {
              maxChildH = child.offsetHeight
            }
          }
        }
        if (totalW > 0 && maxChildH > 0) {
          return { width: totalW, height: maxChildH }
        }
        if (isSplitNarrowRef.current) {
          const activeGridEl = splitStageEl.querySelector<HTMLElement>('.dsh-lp-grid')
          if (activeGridEl && activeGridEl.offsetWidth > 0 && activeGridEl.offsetHeight > 0) {
            const dotsH = showZonePageDotsRef.current ? 44 : 0
            return {
              width: Math.max(activeGridEl.offsetWidth, activeGridEl.scrollWidth) + 8,
              height: Math.max(activeGridEl.offsetHeight, activeGridEl.scrollHeight) + dotsH + 16,
            }
          }
        }
        return null
      }
      const activeGridEl = gridRefs.current.get(safePageIndexRef.current)
      if (!activeGridEl) return null
      const naturalW = Math.max(activeGridEl.offsetWidth, activeGridEl.scrollWidth)
      const naturalH = Math.max(activeGridEl.offsetHeight, activeGridEl.scrollHeight)
      if (naturalW <= 0 || naturalH <= 0) {
        return null
      }
      return {
        width: naturalW,
        height: naturalH,
      }
    }

    const commitResizeSettle = (): void => {
      settleTimer = null
      if (disposed) return
      const finalM = readMetrics()
      if (!finalM || isSameAsCommitted(finalM)) {
        resizeFlipBridgeRef.current?.flushPreviewTransform()
        return
      }
      if (!isDesktopActiveRef.current || prefersReducedMotion(reduceMotionRef.current) || anyDragActiveRef.current) {
        resizeFlipBridgeRef.current?.flushPreviewTransform()
        commitImmediately(finalM)
        return
      }
      // Capture pre-settle visual centers WHILE data-resizing and preview scale
      // are still active so FLIP transitions smoothly with zero jump.
      captureResizePreRects()
      commitImmediately(finalM)
      setResizeSettleToken((n) => n + 1)
    }

    const onResizeFrame = (): void => {
      if (disposed) return
      const m = readMetrics()
      if (!m) return

      if (!isResizingRef.current && isSameAsCommitted(m)) {
        hasMeasuredOnceRef.current = true
        return
      }

      if (
        !hasMeasuredOnceRef.current ||
        !isDesktopActiveRef.current ||
        prefersReducedMotion(reduceMotionRef.current) ||
        anyDragActiveRef.current
      ) {
        clearSettleTimer()
        resizeFlipBridgeRef.current?.flushPreviewTransform()
        hasMeasuredOnceRef.current = true
        commitImmediately(m)
        return
      }

      if (!isResizingRef.current) {
        isResizingRef.current = true
        rootEl.setAttribute('data-resizing', 'true')
        rootEl.removeAttribute('data-resizing-scaled')
        rootEl.style.removeProperty('--lp-resize-preview-scale')
        frozenNaturalRef.current = measureNaturalSize()
      }

      const natural = frozenNaturalRef.current
      if (natural) {
        const { availW, availH } = measureAvailableArea()
        const fitScale = computeResizeFitScale(natural.width, natural.height, availW, availH)
        if (fitScale < 1) {
          rootEl.setAttribute('data-resizing-scaled', 'true')
          rootEl.style.setProperty('--lp-resize-preview-scale', String(fitScale))
        } else {
          rootEl.removeAttribute('data-resizing-scaled')
          rootEl.style.removeProperty('--lp-resize-preview-scale')
        }
      }

      clearSettleTimer()
      settleTimer = setTimeout(commitResizeSettle, RESIZE_SETTLE_DEBOUNCE_MS)
    }

    const initial = readMetrics()
    if (initial) {
      hasMeasuredOnceRef.current = true
      commitImmediately(initial)
    }

    const observer = new ResizeObserver(() => {
      if (disposed) return
      // Run synchronously before paint so preview scale tracks container
      // geometry in the exact same frame with zero 1-frame clipping lag.
      onResizeFrame()
    })
    observer.observe(rootEl)
    if (stageEl) observer.observe(stageEl)
    return () => {
      disposed = true
      observer.disconnect()
      clearSettleTimer()
      resizeFlipBridgeRef.current?.flushPreviewTransform()
    }
  }, [captureResizePreRects])

  const bigScreenMetrics = useMemo<BigScreenMetrics | undefined>(() => {
    if (!isBigScreen) return undefined
    return computeBigScreenMetrics({
      viewportWidth: viewportMetrics.viewportWidth,
      viewportHeight: viewportMetrics.viewportHeight,
      stageHeight: viewportMetrics.stageHeight,
      iconSize: state.preferences.appearance.iconSize,
      arrangement: displayPrefs.arrangement,
      showZonePageDots: showDock && showPageDots,
    })
  }, [
    isBigScreen,
    viewportMetrics.viewportWidth,
    viewportMetrics.viewportHeight,
    viewportMetrics.stageHeight,
    state.preferences.appearance.iconSize,
    displayPrefs.arrangement,
    showDock,
    showPageDots,
  ])
  const isSplitNarrow = isSplit && bigScreenMetrics?.isSplitNarrow === true
  isSplitNarrowRef.current = isSplitNarrow

  // Reconcile layout whenever discovered apps, visibility, or hydration state changes.
  useEffect(() => {
    const canPrune = state.hydrated && bundlesStatus === 'ready' && modulesSettled
    const canPersistAdditions =
      state.hydrated &&
      (bundlesStatus === 'unavailable' ||
        bundlesStatus === 'denied' ||
        (bundlesStatus === 'ready' && modulesSettled))
    store.reconcileWithApps(discoveredApps, {
      // Never prune unresolved `panel:*` entries until Host Config, `listBundles`,
      // and client module loading have settled; once `listBundles` is ready we can
      // still safely prune authoritatively missing/disabled `bundle:*` entries and
      // explicitly hidden items so ghost tiles never leave gaps.
      allowPruneAndPersist: canPrune,
      allowPruneBundles: state.hydrated && bundlesStatus === 'ready',
      allowPersistAdditions: canPersistAdditions,
    })
  }, [store, discoveredApps, state.hydrated, bundlesStatus, modulesSettled, state.visibility])

  // Surface a non-blocking toast when Host Config persistence fails.
  const prevSaveErrorRef = useRef(false)
  useEffect(() => {
    if (state.saveError && !prevSaveErrorRef.current) {
      store.showToast({ text: t('toast.saveFailed'), tone: 'danger' })
    }
    prevSaveErrorRef.current = state.saveError
  }, [state.saveError, store, t])

  const appsById = useMemo(() => {
    const map = new Map<string, DiscoveredApp>()
    for (const app of discoveredApps) {
      map.set(app.itemId, app)
    }
    return map
  }, [discoveredApps])

  const renderableAppIds = useMemo(() => {
    const hiddenSet = new Set(state.visibility.hiddenIds)
    const ids = new Set<string>()
    for (const app of discoveredApps) {
      if (app.enabled && !hiddenSet.has(app.itemId)) {
        ids.add(app.itemId)
      }
    }
    return ids
  }, [discoveredApps, state.visibility.hiddenIds])

  useEffect(() => {
    if (!onRenderableAppIdsChange) return
    onRenderableAppIdsChange(bundlesSettled ? renderableAppIds : null)
  }, [onRenderableAppIdsChange, bundlesSettled, renderableAppIds])

  const visualLayout = useMemo(
    () =>
      buildVisualLayout(state.layout, renderableAppIds, {
        autoAlign: state.autoAlign,
        cols: state.maxColumns,
        rows: canonicalRows,
      }),
    [state.layout, renderableAppIds, state.autoAlign, state.maxColumns, canonicalRows],
  )

  const setGridElementRef = useCallback(
    (pageIndex: number, el: HTMLDivElement | null): void => {
      if (el) gridRefs.current.set(pageIndex, el)
      else gridRefs.current.delete(pageIndex)
    },
    [],
  )

  const getActiveGridElement = useCallback(
    (pageIndex: number): HTMLDivElement | null => gridRefs.current.get(pageIndex) ?? null,
    [],
  )

  const handleWallpaperStateChange = useCallback(
    (loadState: WallpaperLoadState): void => {
      setWallpaperLoadState(loadState)
      if (loadState === 'missing') {
        store.setWallpaperMissing(true)
      } else if (loadState === 'loaded') {
        store.setWallpaperMissing(false)
      }
    },
    [store],
  )

  const overlayActive =
    openFolderState !== null ||
    contextMenu !== null ||
    customizingAppId !== null ||
    galleryOpen ||
    settingsOpen ||
    managerOpen ||
    spotlightExpanded

  const activeGridCols = isFree && bigScreenMetrics ? bigScreenMetrics.freeCols : gridDims.cols
  const activeGridRows = isFree && bigScreenMetrics ? bigScreenMetrics.rows : gridDims.rows
  const activeCanonicalCols = isFree && bigScreenMetrics ? bigScreenMetrics.freeCols : state.maxColumns
  const activeCanonicalRows = isFree && bigScreenMetrics ? bigScreenMetrics.rows : canonicalRows

  const freeMaterializedLayout = useMemo(() => {
    if (!isFree || !bigScreenMetrics) return visualLayout
    return materializeAdaptiveLayout(
      visualLayout,
      state.layout.adaptive?.free,
      'all',
      bigScreenMetrics.freeCols,
      bigScreenMetrics.rows,
      { autoAlign: state.autoAlign },
    )
  }, [
    isFree,
    bigScreenMetrics,
    visualLayout,
    state.layout.adaptive?.free,
    state.autoAlign,
  ])

  const baseProjectedPages = useMemo(
    () => projectLayoutForViewport(freeMaterializedLayout, activeGridCols, activeGridRows),
    [freeMaterializedLayout, activeGridCols, activeGridRows],
  )

  const freeEditableLayout = useMemo(() => {
    if (!isFree || !bigScreenMetrics) return visualLayout
    return materializeProjectedCanvasAsEditable(
      baseProjectedPages,
      bigScreenMetrics.freeCols,
      bigScreenMetrics.rows,
    )
  }, [isFree, bigScreenMetrics, baseProjectedPages, visualLayout])

  const freeEditableLayoutRef = useRef(freeEditableLayout)
  freeEditableLayoutRef.current = freeEditableLayout

  const goToDisplayPage = useCallback(
    (nextDisplayIdx: number): void => {
      const clamped = Math.max(0, Math.min(nextDisplayIdx, Math.max(0, baseProjectedPages.length - 1)))
      setDisplayPageIndex(clamped)
      if (!isBigScreen) {
        const sourceIdx = baseProjectedPages[clamped]?.sourcePageIndex
        if (sourceIdx !== undefined && sourceIdx !== state.activePageIndex) {
          store.setActivePageIndex(sourceIdx)
        }
      }
    },
    [baseProjectedPages, isBigScreen, state.activePageIndex, store],
  )

  const drag = useDesktopDrag({
    layout: isFree ? freeEditableLayout : visualLayout,
    activePageIndex: displayPageIndex,
    visibleCols: activeGridCols,
    visibleRows: activeGridRows,
    canonicalCols: activeCanonicalCols,
    canonicalRows: activeCanonicalRows,
    stageRef,
    getActiveGridElement,
    defaultFolderTitle: t('folder.defaultTitle'),
    disabled: isSplit || overlayActive || state.layoutRecovery !== null,
    onPageChange: (nextDisplayIdx) => {
      setDisplayPageIndex(nextDisplayIdx)
      if (!isBigScreen) {
        const sourceIdx = baseProjectedPages[nextDisplayIdx]?.sourcePageIndex
        if (sourceIdx !== undefined) {
          store.setActivePageIndex(sourceIdx)
        }
      }
    },
    onCommitLayout: (nextLayout, nextCanonicalPageIndex) => {
      if (isFree && bigScreenMetrics) {
        store.commitAdaptiveLayout(
          'free',
          nextLayout,
          bigScreenMetrics.freeCols,
          bigScreenMetrics.rows,
          nextCanonicalPageIndex,
        )
        if (nextCanonicalPageIndex !== undefined) {
          setDisplayPageIndex(Math.max(0, nextCanonicalPageIndex))
        }
        return
      }
      const merged = mergePreservedUnresolvedItems(
        nextLayout,
        state.layout,
        renderableAppIds,
        state.maxColumns,
        canonicalRows,
      )
      store.setLayout(merged, nextCanonicalPageIndex)
    },
  })

  const projectedPages = useMemo(
    () => projectLayoutForViewport(drag.displayLayout, activeGridCols, activeGridRows),
    [drag.displayLayout, activeGridCols, activeGridRows],
  )

  // Keep displayPageIndex aligned when store.activePageIndex changes externally
  // in Classic mode, and safely clamped in Big Screen Free mode.
  useEffect(() => {
    if (isSplit || drag.activeDrag !== null) return
    if (isFree) {
      const maxIdx = Math.max(0, baseProjectedPages.length - 1)
      if (displayPageIndex > maxIdx) {
        setDisplayPageIndex(maxIdx)
      }
      return
    }
    const currentSlice = baseProjectedPages[displayPageIndex]
    if (currentSlice && currentSlice.sourcePageIndex === state.activePageIndex) {
      return
    }
    const matchingIdx = baseProjectedPages.findIndex(
      (slice) => slice.sourcePageIndex === state.activePageIndex,
    )
    const nextIdx =
      matchingIdx >= 0
        ? matchingIdx
        : Math.max(0, Math.min(displayPageIndex, Math.max(0, baseProjectedPages.length - 1)))
    if (nextIdx !== displayPageIndex) {
      setDisplayPageIndex(nextIdx)
    }
  }, [baseProjectedPages, displayPageIndex, drag.activeDrag, isFree, isSplit, state.activePageIndex])

  // Follow newly added widgets onto their placed page in Big Screen Free mode.
  useEffect(() => {
    if (!isFree || !pendingFocusFreeItemId) return
    const displayIdx = baseProjectedPages.findIndex((slice) =>
      slice.items.some((placed) => placed.item.itemId === pendingFocusFreeItemId),
    )
    if (displayIdx >= 0) {
      setDisplayPageIndex(displayIdx)
      setPendingFocusFreeItemId(null)
    }
  }, [isFree, pendingFocusFreeItemId, baseProjectedPages])

  const pageCount = projectedPages.length
  // While dragging, follow the drag's live display page index so a temporary trailing
  // page is actually visible (the store clamps to persisted pages only).
  const requestedPageIndex = drag.activeDrag?.currentPageIndex ?? displayPageIndex
  const safePageIndex = Math.max(0, Math.min(requestedPageIndex, Math.max(0, pageCount - 1)))
  safePageIndexRef.current = safePageIndex
  const activeCanonicalPageIndex =
    projectedPages[safePageIndex]?.sourcePageIndex ?? state.activePageIndex

  const carouselMotion = useCarouselMotion({
    pageIndex: safePageIndex,
    pageCount,
    reduceMotion,
    onPageChange: goToDisplayPage,
    isDragActive: drag.activeDrag !== null,
  })
  const isCarouselSliding = carouselMotion.isSliding
  const edgeBounceOffsetPx = carouselMotion.edgeBounceOffsetPx
  const triggerEdgeBounce = carouselMotion.triggerEdgeBounce
  const handleCarouselTransitionEnd = carouselMotion.handleTransitionEnd

  const freeActiveCanvas = useMemo<ActiveCanvasContext | undefined>(() => {
    if (!isFree || !bigScreenMetrics) return undefined
    const cols = bigScreenMetrics.freeCols
    const rows = bigScreenMetrics.rows
    return {
      canvas: 'free',
      layout: freeEditableLayout,
      cols,
      rows,
      getLayout: () => freeEditableLayoutRef.current,
      onCommit: (nextLayout, nextPageIndex) => {
        store.commitAdaptiveLayout('free', nextLayout, cols, rows, nextPageIndex)
        if (nextPageIndex !== undefined) {
          setDisplayPageIndex(Math.max(0, nextPageIndex))
        }
      },
    }
  }, [isFree, bigScreenMetrics, freeEditableLayout, store])

  const handleSpotlightExpandedChange = useCallback(
    (expanded: boolean): void => {
      if (expanded) {
        setGalleryOpen(false)
        setSettingsOpen(false)
        setManagerOpen(false)
        setOpenFolderState(null)
        setContextMenu(null)
      } else {
        setSpotlightInitialMode('chat')
      }
      setSpotlightExpanded(expanded)
    },
    [setGalleryOpen, setSettingsOpen, setManagerOpen],
  )

  const clearBlankLongPress = useCallback((): void => {
    if (blankPressTimerRef.current !== null) {
      clearTimeout(blankPressTimerRef.current)
      blankPressTimerRef.current = null
    }
    blankPressOriginRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      clearBlankLongPress()
      if (suppressBlankResetTimerRef.current !== null) {
        clearTimeout(suppressBlankResetTimerRef.current)
        suppressBlankResetTimerRef.current = null
      }
    }
  }, [clearBlankLongPress])

  const anyDragActive = isSplit ? splitDragActive : drag.activeDrag !== null
  anyDragActiveRef.current = anyDragActive

  // Keyboard pagination (Left/Right), Edit Mode exit (`Esc`), & Spotlight quick-open (`/` or `⌘K`).
  useEffect(() => {
    if (!isDesktopActive || overlayActive || contextMenu !== null || anyDragActive) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing) return
      if (isEditableElement(document.activeElement)) return
      if (hasOpenExternalDialog(document)) return
      if (event.key === 'Escape' && editMode) {
        event.preventDefault()
        setEditMode(false)
        return
      }
      const isSlash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey
      const isCmdK =
        (event.key === 'k' || event.key === 'K') &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey
      if (showSpotlight && renderSpotlight && (isSlash || isCmdK)) {
        event.preventDefault()
        setEditMode(false)
        setSpotlightInitialMode(isCmdK ? 'search' : 'chat')
        setSpotlightExpanded(true)
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return

      if (isSplit) {
        const splitHandle = splitStageRef.current
        if (!splitHandle) return
        const focusedZoneAttr = document.activeElement
          ?.closest('[data-lp-zone]')
          ?.getAttribute('data-lp-zone')
        const targetZone: SplitZoneKind = isSplitNarrow
          ? splitHandle.getNarrowActiveZone()
          : focusedZoneAttr === 'widgets' || focusedZoneAttr === 'apps'
            ? focusedZoneAttr
            : splitHandle.getPreferredKeyboardZone()
        const zoneInfo = splitHandle.getZonePageInfo(targetZone)
        if (event.key === 'ArrowLeft' && zoneInfo.pageIndex > 0) {
          event.preventDefault()
          splitHandle.goToZonePage(targetZone, zoneInfo.pageIndex - 1, { focusPage: true })
        } else if (event.key === 'ArrowRight' && zoneInfo.pageIndex < zoneInfo.pageCount - 1) {
          event.preventDefault()
          splitHandle.goToZonePage(targetZone, zoneInfo.pageIndex + 1, { focusPage: true })
        }
        return
      }

      if (event.key === 'ArrowLeft' && safePageIndex > 0) {
        event.preventDefault()
        const nextIdx = safePageIndex - 1
        goToDisplayPage(nextIdx)
        requestAnimationFrame(() => {
          const gridEl = gridRefs.current.get(nextIdx)
          const firstFocusable = gridEl?.querySelector<HTMLElement>(
            'button:not(:disabled), [tabindex="0"]',
          )
          if (firstFocusable) {
            firstFocusable.focus({ preventScroll: true })
            return
          }
          rootRef.current
            ?.querySelector<HTMLElement>('.dsh-lp-page-dot[aria-selected="true"]')
            ?.focus({ preventScroll: true })
        })
      } else if (event.key === 'ArrowRight' && safePageIndex < pageCount - 1) {
        event.preventDefault()
        const nextIdx = safePageIndex + 1
        goToDisplayPage(nextIdx)
        requestAnimationFrame(() => {
          const gridEl = gridRefs.current.get(nextIdx)
          const firstFocusable = gridEl?.querySelector<HTMLElement>(
            'button:not(:disabled), [tabindex="0"]',
          )
          if (firstFocusable) {
            firstFocusable.focus({ preventScroll: true })
            return
          }
          rootRef.current
            ?.querySelector<HTMLElement>('.dsh-lp-page-dot[aria-selected="true"]')
            ?.focus({ preventScroll: true })
        })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [
    isDesktopActive,
    overlayActive,
    contextMenu,
    anyDragActive,
    editMode,
    showSpotlight,
    renderSpotlight,
    isSplit,
    isSplitNarrow,
    safePageIndex,
    pageCount,
    goToDisplayPage,
  ])

  const dragActive = anyDragActive
  const wheelContextRef = useRef({
    isDesktopActive,
    overlayActive,
    dragActive,
    isSplit,
    isSplitNarrow,
    pageCount,
    safePageIndex,
    goToDisplayPage,
    triggerEdgeBounce,
  })
  wheelContextRef.current = {
    isDesktopActive,
    overlayActive,
    dragActive,
    isSplit,
    isSplitNarrow,
    pageCount,
    safePageIndex,
    goToDisplayPage,
    triggerEdgeBounce,
  }

  useEffect(() => {
    if (!isDesktopActive || overlayActive || dragActive || (!isSplit && pageCount <= 1)) {
      wheelControllerRef.current?.reset()
    }
    if (!isDesktopActive || overlayActive || dragActive || !isSplit) {
      splitWheelRouterRef.current?.reset()
    }
  }, [isDesktopActive, overlayActive, dragActive, isSplit, pageCount])

  useEffect(() => {
    const rootEl = rootRef.current
    if (!rootEl) return
    const onWheel = (event: WheelEvent): void => {
      const live = wheelContextRef.current
      if (!live.isDesktopActive || live.overlayActive || live.dragActive) {
        return
      }
      if (event.defaultPrevented || event.ctrlKey || event.metaKey) return
      if (hasOpenExternalDialog(document)) return

      const normalized = normalizeWheelDeltas(event)
      const axis = resolveDominantWheelAxis(normalized.dx, normalized.dy)
      if (axis === null) return

      const now =
        typeof performance !== 'undefined' && typeof performance.now === 'function'
          ? performance.now()
          : Date.now()

      if (live.isSplit) {
        const splitHandle = splitStageRef.current
        if (!splitHandle) return
        const zones = splitHandle.getZoneElements()
        const rawTargetZone = live.isSplitNarrow
          ? splitHandle.getNarrowActiveZone()
          : resolveWheelZoneTarget(event.target, event.clientX, zones)
        const router = (splitWheelRouterRef.current ??= createSplitWheelRouter())
        const activePin = router.getPinnedZone(now)
        const effectiveZone = activePin ?? rawTargetZone
        if (effectiveZone === null) return

        const isCrossZoneDrift = activePin !== null && rawTargetZone !== activePin
        if (!isCrossZoneDrift) {
          const activeZoneEl = effectiveZone === 'widgets' ? zones.widgetsEl : zones.appsEl
          const yieldBoundary =
            activeZoneEl && event.target instanceof Node && activeZoneEl.contains(event.target)
              ? activeZoneEl
              : rootEl
          if (shouldYieldWheelToTarget(event.target, yieldBoundary, axis)) {
            router.reset(effectiveZone)
            return
          }
        }

        const pageInfo = splitHandle.getZonePageInfo(effectiveZone)
        event.preventDefault()

        const result = router.handleEvent({
          deltaX: event.deltaX,
          deltaY: event.deltaY,
          deltaMode: event.deltaMode,
          now,
          currentPage: pageInfo.pageIndex,
          pageCount: pageInfo.pageCount,
          targetZone: rawTargetZone,
        })
        if (result.zone !== null) {
          if (result.outcome.kind === 'flip') {
            splitHandle.goToZonePage(result.zone, result.outcome.nextPage)
          } else if (result.outcome.kind === 'edge-bounce') {
            splitHandle.triggerZoneEdgeBounce(result.zone, result.outcome.direction)
          }
        }
        return
      }

      if (live.pageCount <= 1) return

      if (shouldYieldWheelToTarget(event.target, rootEl, axis)) {
        wheelControllerRef.current?.reset()
        return
      }

      event.preventDefault()
      const controller = (wheelControllerRef.current ??= createWheelPagingController())
      const outcome = controller.handleEvent({
        deltaX: event.deltaX,
        deltaY: event.deltaY,
        deltaMode: event.deltaMode,
        now,
        currentPage: live.safePageIndex,
        pageCount: live.pageCount,
      })
      if (outcome.kind === 'flip') {
        live.goToDisplayPage(outcome.nextPage)
      } else if (outcome.kind === 'edge-bounce') {
        live.triggerEdgeBounce(outcome.direction)
      }
    }
    rootEl.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      rootEl.removeEventListener('wheel', onWheel)
      wheelControllerRef.current?.reset()
      splitWheelRouterRef.current?.reset()
    }
  }, [])

  const openAppTarget = useCallback(
    (app: DiscoveredApp): void => {
      if (app.category === 'A' && app.panelId) {
        ctx.layout.selectPanel(app.panelId)
        return
      }
      if (app.packageName) {
        ctx.get('pluginNavigation')?.openBundle(app.packageName)
        return
      }
      if (app.settingsSectionId) {
        ctx.get('pluginNavigation')?.openItem(app.settingsSectionId)
      }
    },
    [ctx],
  )

  const handleActivateApp = useCallback(
    (app: DiscoveredApp): void => {
      const suppressClick = isSplit
        ? (splitStageRef.current?.shouldSuppressAppClick() ?? false)
        : drag.shouldSuppressClick()
      if (!shouldActivateAppInMode(editMode, suppressClick)) return
      openAppTarget(app)
    },
    [drag, editMode, isSplit, openAppTarget],
  )

  const handleQuickHideApp = useCallback(
    (app: DiscoveredApp): void => {
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides)
      store.hideApp(
        app.itemId,
        t('toast.undo'),
        t('toast.appHidden', { name: displayTitle }),
        { defaultVisible: app.defaultVisible },
      )
    },
    [state.iconOverrides, store, t],
  )

  const handleOpenFolder = useCallback(
    (folder: FolderDesktopItem, originPoint?: Point2D): void => {
      const suppressClick = isSplit
        ? (splitStageRef.current?.shouldSuppressAppClick() ?? false)
        : drag.shouldSuppressClick()
      if (suppressClick) return
      folderReturnFocusRef.current =
        findIconTileOpener(
          folder.itemId,
          originPoint ? { clientX: originPoint.x, clientY: originPoint.y } : { clientX: 0, clientY: 0 },
        ) ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
      setContextMenu(null)
      setOpenFolderState({
        folderId: folder.itemId,
        autoFocusRename: false,
        originPoint: originPoint ?? null,
        pageIndex: isSplit ? (splitStageRef.current?.getAppsPageIndex() ?? splitAppsPageIndex) : safePageIndex,
      })
    },
    [drag, isSplit, safePageIndex, splitAppsPageIndex],
  )

  const openAppContextMenu = useCallback(
    (
      point: { readonly clientX: number; readonly clientY: number },
      app: DiscoveredApp,
      folderId?: string,
    ): void => {
      if (isSplit) {
        splitStageRef.current?.cancelDrag()
      } else {
        drag.cancelDrag()
      }
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides)
      const returnFocusTarget = findIconTileOpener(app.itemId, point)
      const activeCanvas = isSplit
        ? splitStageRef.current?.getAppsActiveCanvas()
        : freeActiveCanvas
      const items = buildAppContextMenuItems({
        app,
        folderId,
        store,
        ctx,
        iconOverrides: state.iconOverrides,
        t,
        activeCanvas,
        onCloseFolder: () => setOpenFolderState(null),
        onCustomize: () => {
          customizeReturnFocusRef.current = returnFocusTarget
          setCustomizingAppId(app.itemId)
        },
      })
      setContextMenu({
        x: point.clientX,
        y: point.clientY,
        ariaLabel: displayTitle,
        items,
      })
    },
    [ctx, drag, freeActiveCanvas, isSplit, state.iconOverrides, store, t],
  )

  const openFolderContextMenu = useCallback(
    (
      point: { readonly clientX: number; readonly clientY: number },
      folder: FolderDesktopItem,
    ): void => {
      if (isSplit) {
        splitStageRef.current?.cancelDrag()
      } else {
        drag.cancelDrag()
      }
      const returnFocusTarget = findIconTileOpener(folder.itemId, point)
      const activeCanvas = isSplit
        ? splitStageRef.current?.getAppsActiveCanvas()
        : freeActiveCanvas
      const items = buildFolderContextMenuItems({
        folder,
        point,
        store,
        t,
        activeCanvas,
        onOpenFolder: (autoFocusRename) => {
          folderReturnFocusRef.current = returnFocusTarget
          setOpenFolderState({
            folderId: folder.itemId,
            autoFocusRename,
            originPoint: { x: point.clientX, y: point.clientY },
            pageIndex: isSplit ? (splitStageRef.current?.getAppsPageIndex() ?? splitAppsPageIndex) : safePageIndex,
          })
        },
      })
      setContextMenu({
        x: point.clientX,
        y: point.clientY,
        ariaLabel: folder.title,
        items,
      })
    },
    [drag, freeActiveCanvas, isSplit, safePageIndex, splitAppsPageIndex, store, t],
  )

  const handleResizeWidget = useCallback(
    (itemId: string, newSize: WidgetSize): void => {
      store.resizeWidget(itemId, newSize)
    },
    [store],
  )

  const handleRemoveWidget = useCallback(
    (itemId: string, displayName: string): void => {
      store.removeWidget(
        itemId,
        t('toast.undo'),
        t('toast.widgetRemoved', { name: displayName }),
      )
    },
    [store, t],
  )

  const openFolderLocated = useMemo(() => {
    if (!openFolderState) return null
    const loc = findItemLocation(state.layout, openFolderState.folderId)
    if (!loc || loc.item.kind !== 'folder') return null
    return { folder: loc.item, pageIndex: loc.pageIndex }
  }, [openFolderState, state.layout])

  // Auto-clear modal state if the open folder dissolved down to <= 1 child.
  useEffect(() => {
    if (openFolderState && !openFolderLocated) {
      setOpenFolderState(null)
    }
  }, [openFolderState, openFolderLocated])

  const customizingApp = customizingAppId ? appsById.get(customizingAppId) ?? null : null

  // Auto-clear customizing state if the target app was uninstalled while the dialog was open.
  useEffect(() => {
    if (customizingAppId !== null && customizingApp === null) {
      setCustomizingAppId(null)
    }
  }, [customizingAppId, customizingApp])
  const effectiveBackground = useMemo(
    () => resolveEffectiveBackground(state.background, state.preferences, colorScheme),
    [state.background, state.preferences, colorScheme],
  )
  const { activeBackground: resolvedBackground } = useWallpaperSlideshow({
    config: effectiveBackground,
    isDesktopActive,
  })
  const useWallpaperLightText = shouldUseLightForegroundOverImage(
    resolvedBackground,
    wallpaperLoadState === 'loaded',
  )
  const presetThemeTokens = useMemo(
    () =>
      buildPresetThemeTokens(
        resolvedBackground.preset,
        resolvedBackground.presetPalette,
        resolvedBackground.presetCustomColor,
        colorScheme,
      ),
    [
      resolvedBackground.preset,
      resolvedBackground.presetPalette,
      resolvedBackground.presetCustomColor,
      colorScheme,
    ],
  )
  const presetBaseLuminance = useMemo(
    () => computePresetBaseLuminance(presetThemeTokens.rgb),
    [presetThemeTokens.rgb],
  )
  const iconGlassTone = useMemo<IconGlassTone>(
    () =>
      resolveIconGlassTone({
        backgroundMode: resolvedBackground.mode,
        wallpaperLoaded: wallpaperLoadState === 'loaded',
        wallpaperAnalysis,
        scrimOpacity: resolvedBackground.scrimOpacity,
        presetBaseLuminance,
        colorScheme,
      }),
    [
      resolvedBackground.mode,
      wallpaperLoadState,
      wallpaperAnalysis,
      resolvedBackground.scrimOpacity,
      presetBaseLuminance,
      colorScheme,
    ],
  )
  const presetDominantAccent =
    resolvedBackground.mode === 'preset' ? presetThemeTokens.dominantAccent : null
  const effectiveWallpaperAccent = useWallpaperLightText
    ? (wallpaperAnalysis?.dominantAccent ?? null)
    : presetDominantAccent

  const isDesktopEmpty =
    drag.displayLayout.pages.length === 1 &&
    (drag.displayLayout.pages[0]?.items.length ?? 0) === 0 &&
    !loadingBundles

  const toggleGallery = (): void => {
    const next = !galleryOpen
    setSettingsOpen(false)
    setManagerOpen(false)
    setSpotlightExpanded(false)
    setGalleryOpen(next)
  }

  const toggleManager = (): void => {
    const next = !managerOpen
    setGalleryOpen(false)
    setSettingsOpen(false)
    setSpotlightExpanded(false)
    setEditMode(false)
    setManagerOpen(next)
  }

  const toggleSettings = (): void => {
    const next = !settingsOpen
    setGalleryOpen(false)
    setManagerOpen(false)
    setSpotlightExpanded(false)
    setEditMode(false)
    setSettingsOpen(next)
  }

  const toggleEditMode = (): void => {
    setGalleryOpen(false)
    setManagerOpen(false)
    setSettingsOpen(false)
    setSpotlightExpanded(false)
    setContextMenu(null)
    setEditMode((prev) => !prev)
  }

  const handleStagePointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      clearBlankLongPress()
      if (overlayActive || editMode || event.button !== 0) return
      if (!isBlankDesktopTarget(event.target)) return
      blankPressOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        pointerId: event.pointerId,
      }
      blankPressTimerRef.current = setTimeout(() => {
        blankPressTimerRef.current = null
        if (!blankPressOriginRef.current) return
        blankPressOriginRef.current = null
        suppressBlankClickRef.current = true
        setEditMode(true)
      }, BLANK_LONG_PRESS_MS)
    },
    [clearBlankLongPress, editMode, overlayActive],
  )

  const handleStagePointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      const origin = blankPressOriginRef.current
      if (!origin || origin.pointerId !== event.pointerId) return
      if (
        Math.hypot(event.clientX - origin.x, event.clientY - origin.y) >
        BLANK_LONG_PRESS_MOVE_TOLERANCE_PX
      ) {
        clearBlankLongPress()
      }
    },
    [clearBlankLongPress],
  )

  const handleStagePointerEnd = useCallback((): void => {
    clearBlankLongPress()
    if (suppressBlankClickRef.current) {
      if (suppressBlankResetTimerRef.current !== null) {
        clearTimeout(suppressBlankResetTimerRef.current)
      }
      suppressBlankResetTimerRef.current = setTimeout(() => {
        suppressBlankResetTimerRef.current = null
        suppressBlankClickRef.current = false
      }, 0)
    }
  }, [clearBlankLongPress])

  const handleStageClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>): void => {
      if (!editMode || overlayActive || anyDragActive) return
      if (!isBlankDesktopTarget(event.target)) return
      if (suppressBlankClickRef.current) {
        suppressBlankClickRef.current = false
        return
      }
      setEditMode(false)
    },
    [anyDragActive, editMode, overlayActive],
  )

  const iconStyle = state.preferences.appearance.iconStyle
  const iconTintHue = state.preferences.appearance.iconTintHue
  const iconSize = state.preferences.appearance.iconSize
  const tintedIconFilterIds = useTintedIconFilterIds()
  const iconTintStyleVars = useMemo(() => buildIconTintStyleVars(iconTintHue), [iconTintHue])
  const iconTintOklchHue = useMemo(() => hslHueToOklchHue(iconTintHue), [iconTintHue])
  const activeTintFilterVars = iconStyle === 'tinted' ? tintedIconFilterIds.vars : undefined
  const liquidRefractAttr =
    iconStyle === 'tinted' && tintedIconFilterIds.supportsRefraction ? 'svg' : undefined

  const canShowRightEdgeZone = ((): boolean => {
    const active = drag.activeDrag
    if (!active) return false
    if (active.hasTempTrailingPage) return false
    const lastDisplayIndex = baseProjectedPages.length - 1
    if (active.currentPageIndex < lastDisplayIndex) return true
    const currentLayout = isFree ? freeEditableLayout : visualLayout
    const currentCanonicalPage = currentLayout.pages[active.canonicalPageIndex]
    const itemCount = currentCanonicalPage?.items.length ?? 0
    const draggedIsOnCurrentPage =
      currentCanonicalPage?.items.some((item) => item.itemId === active.item.itemId) ?? false
    return draggedIsOnCurrentPage ? itemCount > 1 : itemCount > 0
  })()

  const showRightNewPageHint =
    canShowRightEdgeZone &&
    drag.activeDrag !== null &&
    drag.activeDrag.currentPageIndex >= baseProjectedPages.length - 1

  const isLightPhotoLowScrim =
    useWallpaperLightText &&
    wallpaperAnalysis?.tone === 'light-photo' &&
    resolvedBackground.scrimOpacity < LIGHT_PHOTO_LOW_SCRIM_THRESHOLD

  const canProbeExternalOverlay = isDesktopActive && !overlayActive && !anyDragActive
  const externalOverlayOpen = useExternalOverlayGuard(canProbeExternalOverlay, rootRef)
  const headerWindowDragEnabled = shouldEnableHeaderWindowDrag({
    isDesktopActive,
    overlayActive,
    itemDragActive: anyDragActive,
    externalOverlayOpen,
  })

  const bigScreenStyleVars = useMemo<Record<string, string> | undefined>(() => {
    if (!isBigScreen || !bigScreenMetrics) return undefined
    const glyphBase = iconSize === 'large' ? 80 : 68
    const glyphScale = Math.min(1.16, Math.max(0.95, bigScreenMetrics.iconSize / glyphBase))
    return {
      ...buildBigScreenCssVars(bigScreenMetrics),
      '--lp-glyph-scale': glyphScale.toFixed(3),
    }
  }, [isBigScreen, bigScreenMetrics, iconSize])

  const dragGhostMetricsStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!isBigScreen || !bigScreenMetrics) return undefined
    const glyphBase = iconSize === 'large' ? 80 : 68
    const glyphScale = Math.min(1.16, Math.max(0.95, bigScreenMetrics.iconSize / glyphBase))
    return {
      ...buildDragGhostMetricsVars(bigScreenMetrics),
      '--lp-glyph-scale': glyphScale.toFixed(3),
    } as React.CSSProperties
  }, [isBigScreen, bigScreenMetrics, iconSize])

  const rootAccentStyle = useMemo(
    () =>
      ({
        ...iconTintStyleVars,
        ...(activeTintFilterVars ?? {}),
        ...(effectiveWallpaperAccent
          ? { '--lp-wallpaper-accent': effectiveWallpaperAccent }
          : {}),
        ...(bigScreenStyleVars ?? {}),
      }) as React.CSSProperties,
    [iconTintStyleVars, activeTintFilterVars, effectiveWallpaperAccent, bigScreenStyleVars],
  )

  return (
    <div
      ref={rootRef}
      className={`dsh-lp-root${useWallpaperLightText ? ' dsh-lp-on-wallpaper' : ''}`}
      data-desktop-active={isDesktopActive ? 'true' : 'false'}
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      data-icon-style={iconStyle}
      data-icon-glass-tone={iconGlassTone}
      data-liquid-refract={liquidRefractAttr}
      data-icon-size={iconSize}
      data-label-style={labelStyle}
      data-display-mode={displayPrefs.mode}
      data-big-screen-arrangement={isBigScreen ? displayPrefs.arrangement : undefined}
      data-split-order={isSplit ? displayPrefs.splitZoneOrder : undefined}
      data-split-narrow={isSplitNarrow ? 'true' : undefined}
      data-edit-mode={editMode ? 'true' : undefined}
      data-reduce-motion={reduceMotion ? 'true' : undefined}
      data-density={state.maxColumns}
      data-cols={isBigScreen && bigScreenMetrics ? (isSplit ? bigScreenMetrics.splitAppCols : bigScreenMetrics.freeCols) : gridDims.cols}
      data-compact={!isBigScreen && gridDims.cols <= 3 ? 'true' : undefined}
      data-wallpaper-tone={useWallpaperLightText ? wallpaperAnalysis?.tone : undefined}
      data-wallpaper-low-scrim={isLightPhotoLowScrim ? 'true' : undefined}
      style={rootAccentStyle}
      role="region"
      aria-label={t('desktop.ariaLabel')}
      onDragStart={(event) => {
        event.preventDefault()
      }}
    >
      {iconStyle === 'tinted' && (
        <TintedIconFilterDefs
          prefix={tintedIconFilterIds.prefix}
          oklchHue={iconTintOklchHue}
          iconGlassTone={iconGlassTone}
          includeRefraction={tintedIconFilterIds.supportsRefraction}
        />
      )}

      <BackgroundLayer
        config={resolvedBackground}
        colorScheme={colorScheme}
        isDesktopActive={isDesktopActive}
        reduceMotion={reduceMotion}
        onWallpaperStateChange={handleWallpaperStateChange}
        onWallpaperAnalysisChange={setWallpaperAnalysis}
      />

      {/* Top safe-area minimal glass toolbar */}
      <header className="dsh-lp-header">
        <div
          className="dsh-lp-window-drag-region"
          data-window-drag={headerWindowDragEnabled ? 'true' : 'false'}
          aria-hidden="true"
        />
        <div
          className="dsh-lp-toolbar"
          data-edit-mode={editMode ? 'true' : undefined}
          data-auto-hide={autoHideToolbar ? 'true' : undefined}
          data-toolbar-pinned={galleryOpen || managerOpen || settingsOpen ? 'true' : undefined}
          role="toolbar"
          aria-label={t('desktop.toolbarAria')}
        >
          {editMode ? (
            <button
              type="button"
              className="dsh-lp-toolbar-done-btn"
              onClick={() => {
                setEditMode(false)
              }}
            >
              {t('desktop.toolbar.done')}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="dsh-lp-toolbar-btn"
                aria-label={t('desktop.toolbar.edit')}
                aria-pressed={editMode}
                data-tooltip={t('desktop.toolbar.edit')}
                onClick={toggleEditMode}
              >
                <ToolbarEditIcon />
              </button>
              <button
                type="button"
                className="dsh-lp-toolbar-btn"
                aria-label={t('desktop.toolbar.addWidget')}
                aria-expanded={galleryOpen}
                data-tooltip={t('desktop.toolbar.addWidget')}
                onClick={toggleGallery}
              >
                <ToolbarPlusIcon />
              </button>
              <button
                type="button"
                className="dsh-lp-toolbar-btn"
                aria-label={t('desktop.toolbar.manage')}
                aria-expanded={managerOpen}
                data-tooltip={t('desktop.toolbar.manage')}
                onClick={toggleManager}
              >
                <ToolbarManageIcon />
              </button>
              <button
                type="button"
                className="dsh-lp-toolbar-btn"
                aria-label={t('desktop.toolbar.settings')}
                aria-expanded={settingsOpen}
                data-tooltip={t('desktop.toolbar.settings')}
                onClick={toggleSettings}
              >
                <ToolbarSettingsIcon />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Save Conflict, Save Error & Layout Recovery Banners */}
      {(state.saveConflict !== null || state.saveError || state.layoutRecovery !== null) && (
        <div className="dsh-lp-status-banner-stack">
          {state.saveConflict !== null && (
            <div
              role="alert"
              className="dsh-lp-status-banner"
              data-tone="warn"
              data-banner="save-conflict"
            >
              <span className="dsh-lp-status-banner-text">
                {t('banner.saveConflict.text')}
              </span>
              <div className="dsh-lp-status-banner-actions">
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--subtle"
                  onClick={() => {
                    store.reloadFromHost()
                  }}
                >
                  {t('banner.saveConflict.reload')}
                </button>
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--primary"
                  onClick={() => {
                    store.overwriteHostWithLocal()
                  }}
                >
                  {t('banner.saveConflict.overwrite')}
                </button>
              </div>
            </div>
          )}
          {state.saveError && state.saveConflict === null && (
            <div
              role="alert"
              className="dsh-lp-status-banner"
              data-tone="danger"
              data-banner="save-error"
            >
              <span className="dsh-lp-status-banner-text">
                {t('banner.saveError.text')}
              </span>
              <div className="dsh-lp-status-banner-actions">
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--subtle"
                  onClick={() => {
                    store.reloadFromHost()
                  }}
                >
                  {t('banner.saveError.reload')}
                </button>
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--primary"
                  onClick={() => {
                    void store.retrySave()
                  }}
                >
                  {t('banner.saveError.retry')}
                </button>
              </div>
            </div>
          )}
          {state.layoutRecovery !== null && (
            <div
              role="alert"
              className="dsh-lp-status-banner"
              data-tone="danger"
              data-banner="layout-recovery"
            >
              <span className="dsh-lp-status-banner-text">
                {confirmingLayoutRecoveryReset
                  ? t('banner.layoutRecovery.confirmText')
                  : state.layoutRecovery.status === 'unsupported'
                    ? t('banner.layoutRecovery.unsupported', {
                        version: String(state.layoutRecovery.detectedVersion ?? '?'),
                      })
                    : t('banner.layoutRecovery.invalid')}
              </span>
              <div className="dsh-lp-status-banner-actions">
                {confirmingLayoutRecoveryReset ? (
                  <>
                    <button
                      ref={layoutRecoveryCancelBtnRef}
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--subtle"
                      onClick={() => {
                        setConfirmingLayoutRecoveryReset(false)
                      }}
                    >
                      {t('banner.layoutRecovery.cancel')}
                    </button>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--danger-solid"
                      onClick={() => {
                        setConfirmingLayoutRecoveryReset(false)
                        store.confirmResetLayoutRecovery(discoveredApps)
                        store.showToast({
                          text: t('toast.layoutReset'),
                          tone: 'success',
                        })
                      }}
                    >
                      {t('banner.layoutRecovery.confirmAction')}
                    </button>
                  </>
                ) : (
                  <button
                    ref={layoutRecoveryResetBtnRef}
                    type="button"
                    className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-pill-btn--danger"
                    onClick={() => {
                      setConfirmingLayoutRecoveryReset(true)
                    }}
                  >
                    {t('banner.layoutRecovery.reset')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* In-desktop Toast / Undo Banner */}
      {state.toast && (
        <div
          role="status"
          aria-live="polite"
          className="dsh-lp-toast"
          data-tone={state.toast.tone ?? 'neutral'}
        >
          <span>{state.toast.text}</span>
          {state.toast.undoLabel && state.toast.onUndo && (
            <button
              type="button"
              className="dsh-lp-toast-undo"
              onClick={state.toast.onUndo}
            >
              {state.toast.undoLabel}
            </button>
          )}
        </div>
      )}

      {/* Multi-page desktop stage */}
      <div
        ref={stageRef}
        className="dsh-lp-stage"
        data-dimmed={spotlightExpanded ? 'true' : undefined}
        data-edit-mode={editMode ? 'true' : undefined}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerEnd}
        onPointerCancel={handleStagePointerEnd}
        onClick={handleStageClick}
      >
        {isSplit && bigScreenMetrics ? (
          <SplitDesktopStage
            ref={splitStageRef}
            store={store}
            visualLayout={visualLayout}
            persistedLayout={state.layout}
            autoAlign={state.autoAlign}
            metrics={bigScreenMetrics}
            splitZoneOrder={displayPrefs.splitZoneOrder}
            showZonePageDots={showDock && showPageDots}
            reduceMotion={reduceMotion}
            editMode={editMode}
            resizeFlipBridge={resizeFlipBridge}
            resizeSettleToken={resizeSettleToken}
            overlayActive={overlayActive}
            layoutRecoveryActive={state.layoutRecovery !== null}
            loadingBundles={loadingBundles}
            colorScheme={colorScheme}
            glassStyle={glassStyle}
            iconStyle={iconStyle}
            iconTintHue={iconTintHue}
            iconGlassTone={iconGlassTone}
            tintFilterVars={activeTintFilterVars}
            liquidRefract={tintedIconFilterIds.supportsRefraction}
            iconSize={iconSize}
            dragGhostMetricsStyle={dragGhostMetricsStyle}
            appsById={appsById}
            overrides={state.iconOverrides}
            t={t}
            renderFactorySlot={renderFactorySlot}
            renderWidgetItem={renderWidgetItem}
            resolveWidgetTitle={resolveWidgetTitle}
            onActivateApp={handleActivateApp}
            onOpenFolder={handleOpenFolder}
            onQuickHideApp={handleQuickHideApp}
            onAppContextMenu={openAppContextMenu}
            onFolderContextMenu={openFolderContextMenu}
            onResizeWidget={handleResizeWidget}
            onRemoveWidget={handleRemoveWidget}
            onOpenWidgetGallery={toggleGallery}
            onOpenDesktopManager={toggleManager}
            onDragActiveChange={setSplitDragActive}
            onWidgetsPageIndexChange={setSplitWidgetsPageIndex}
            onAppsPageIndexChange={setSplitAppsPageIndex}
          />
        ) : (
          <>
            {/* 48px Left/Right edge-drag flip zones */}
            {drag.activeDrag && safePageIndex > 0 && (
              <div
                className="dsh-lp-edge-zone dsh-lp-edge-zone-left"
                data-visible="true"
                data-armed={drag.activeDrag.armedEdge === 'left' ? 'true' : undefined}
                aria-hidden="true"
              >
                <span className="dsh-lp-edge-pill">
                  <span>‹</span>
                  <span>{t('desktop.edgeHint.prev')}</span>
                </span>
              </div>
            )}
            {canShowRightEdgeZone && drag.activeDrag && (
              <div
                className="dsh-lp-edge-zone dsh-lp-edge-zone-right"
                data-visible="true"
                data-armed={drag.activeDrag.armedEdge === 'right' ? 'true' : undefined}
                aria-hidden="true"
              >
                <span className="dsh-lp-edge-pill">
                  <span>{showRightNewPageHint ? '+' : '›'}</span>
                  <span>
                    {showRightNewPageHint
                      ? t('desktop.edgeHint.newPage')
                      : t('desktop.edgeHint.next')}
                  </span>
                </span>
              </div>
            )}

            <div
              className="dsh-lp-carousel-viewport"
              onPointerDown={carouselMotion.onSwipePointerDown}
              onPointerUp={carouselMotion.onSwipePointerUp}
              onPointerCancel={carouselMotion.onSwipePointerCancel}
            >
              {isDesktopEmpty ? (
                <div className="dsh-lp-page-slide">
                  <div className="dsh-lp-empty">
                    <h2 className="dsh-lp-empty-title">{t('desktop.empty.title')}</h2>
                    <p className="dsh-lp-empty-desc">{t('desktop.empty.description')}</p>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                      onClick={toggleManager}
                    >
                      {t('desktop.empty.manageAction')}
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="dsh-lp-carousel-track"
                  data-sliding={isCarouselSliding ? 'true' : undefined}
                  data-edge-bouncing={edgeBounceOffsetPx !== 0 ? 'true' : undefined}
                  style={
                    safePageIndex === 0 && edgeBounceOffsetPx === 0 && !isCarouselSliding
                      ? undefined
                      : {
                          transform:
                            edgeBounceOffsetPx !== 0
                              ? `translate3d(calc(${-safePageIndex * 100}% + ${edgeBounceOffsetPx}px), 0, 0)`
                              : `translate3d(${-safePageIndex * 100}%, 0, 0)`,
                        }
                  }
                  onTransitionEnd={handleCarouselTransitionEnd}
                >
                  {projectedPages.map((projectedPage, displayIdx) => {
                    const sourcePage = drag.displayLayout.pages[projectedPage.sourcePageIndex] ?? {
                      id: projectedPage.pageId,
                      items: [],
                    }
                    const pageActiveDrag =
                      drag.activeDrag !== null &&
                      (displayIdx === drag.activeDrag.originPageIndex ||
                        displayIdx === drag.activeDrag.currentPageIndex)
                        ? drag.activeDrag
                        : null
                    const pageSettlingItemId =
                      displayIdx === safePageIndex ? (drag.settlingGhost?.item.itemId ?? null) : null
                    return (
                      <section
                        key={projectedPage.key}
                        id={`dsh-lp-page-${projectedPage.key}`}
                        className="dsh-lp-page-slide"
                        role={pageCount > 1 ? 'tabpanel' : undefined}
                        aria-label={t('desktop.page.label', { n: displayIdx + 1 })}
                        aria-hidden={displayIdx !== safePageIndex}
                        inert={displayIdx !== safePageIndex}
                      >
                        <DesktopGrid
                          page={sourcePage}
                          projectedPage={projectedPage}
                          pageIndex={displayIdx}
                          isActive={displayIdx === safePageIndex}
                          cols={projectedPage.cols}
                          rows={projectedPage.rows}
                          compact={isFree ? false : undefined}
                          activeCanvas={freeActiveCanvas}
                          colorScheme={colorScheme}
                          glassStyle={glassStyle}
                          iconStyle={iconStyle}
                          iconGlassTone={iconGlassTone}
                          appsById={appsById}
                          overrides={state.iconOverrides}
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
                          setGridElementRef={setGridElementRef}
                          onActivateApp={handleActivateApp}
                          onOpenFolder={handleOpenFolder}
                          onQuickHideApp={handleQuickHideApp}
                          onAppContextMenu={openAppContextMenu}
                          onFolderContextMenu={openFolderContextMenu}
                          onItemPointerDown={drag.onItemPointerDown}
                          onResizeWidget={handleResizeWidget}
                          onRemoveWidget={handleRemoveWidget}
                        />
                      </section>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bottom fixed stack: Page Dots (hidden in Split mode) + Spotlight Chat Pill */}
      <DesktopDock
        showDock={showDock}
        showPageDots={showPageDots}
        hideGlobalPageDots={isSplit}
        showSpotlight={showSpotlight}
        pageCount={pageCount}
        projectedPages={projectedPages}
        safePageIndex={safePageIndex}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        spotlightExpanded={spotlightExpanded}
        spotlightInitialMode={spotlightInitialMode}
        isDesktopActive={isDesktopActive}
        discoveredApps={discoveredApps}
        iconOverrides={state.iconOverrides}
        localeId={localeId}
        t={t}
        goToDisplayPage={goToDisplayPage}
        onSpotlightExpandedChange={handleSpotlightExpandedChange}
        onActivateApp={openAppTarget}
        renderSpotlight={renderSpotlight}
      />

      {/* Frosted Folder Modal */}
      <FolderModal
        folder={openFolderLocated?.folder ?? null}
        folderPageIndex={
          openFolderState?.pageIndex ?? (isSplit ? splitAppsPageIndex : safePageIndex)
        }
        originPoint={openFolderState?.originPoint ?? null}
        autoFocusRename={openFolderState?.autoFocusRename ?? false}
        returnFocusRef={folderReturnFocusRef}
        editMode={editMode}
        appsById={appsById}
        overrides={state.iconOverrides}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        iconStyle={iconStyle}
        iconTintHue={iconTintHue}
        iconGlassTone={iconGlassTone}
        tintFilterVars={activeTintFilterVars}
        liquidRefract={tintedIconFilterIds.supportsRefraction}
        t={t}
        renderFactorySlot={renderFactorySlot}
        onClose={() => {
          setOpenFolderState(null)
        }}
        onRename={(folderId, nextTitle) => {
          store.updateLayout((cur) => renameFolder(cur, folderId, nextTitle))
        }}
        onReorderChildren={(folderId, fromIdx, toIdx) => {
          store.updateLayout((cur) => reorderFolderChildren(cur, folderId, fromIdx, toIdx))
        }}
        onActivateApp={openAppTarget}
        onQuickHideApp={handleQuickHideApp}
        onAppContextMenu={(event, app, folderId) => {
          openAppContextMenu(event, app, folderId)
        }}
        onHandoffToDesktopDrag={(args) => {
          if (isSplit) {
            splitStageRef.current?.startExtractedAppDrag(args)
            return
          }
          drag.startExtractedAppDrag(args)
        }}
      />

      {/* Per-App Appearance Customize Dialog */}
      <IconCustomizeDialog
        app={customizingApp}
        currentOverride={customizingApp ? state.iconOverrides[customizingApp.itemId] : undefined}
        returnFocusRef={customizeReturnFocusRef}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        iconStyle={iconStyle}
        iconTintHue={iconTintHue}
        iconGlassTone={iconGlassTone}
        tintFilterVars={activeTintFilterVars}
        liquidRefract={tintedIconFilterIds.supportsRefraction}
        isZh={isZh}
        t={t}
        renderFactorySlot={renderFactorySlot}
        onSave={(itemId, override) => {
          store.setIconOverride(itemId, override)
        }}
        onClose={() => {
          setCustomizingAppId(null)
        }}
      />

      {/* Portaled Context Menu */}
      <ContextMenu
        menu={contextMenu}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        onClose={closeContextMenu}
        t={t}
      />

      {/* Drag Ghost (SplitDesktopStage mounts its own scoped ghost when active) */}
      {!isSplit && (
        <DragGhost
          activeDrag={drag.activeDrag}
          settlingGhost={drag.settlingGhost}
          ghostRef={drag.ghostRef}
          appsById={appsById}
          iconOverrides={state.iconOverrides}
          renderFactorySlot={renderFactorySlot}
          resolveWidgetTitle={resolveWidgetTitle}
          compact={isFree ? false : gridDims.cols <= 3}
          colorScheme={colorScheme}
          glassStyle={glassStyle}
          iconStyle={iconStyle}
          iconTintHue={iconTintHue}
          iconGlassTone={iconGlassTone}
          tintFilterVars={activeTintFilterVars}
          liquidRefract={tintedIconFilterIds.supportsRefraction}
          iconSize={iconSize}
          metricsStyle={dragGhostMetricsStyle}
        />
      )}

      {/* Ecosystem Overlay Slots */}
      {renderWidgetGallery?.({
        open: galleryOpen,
        onClose: () => {
          setGalleryOpen(false)
        },
        currentPageIndex: isSplit
          ? splitWidgetsPageIndex
          : isFree
            ? safePageIndex
            : activeCanonicalPageIndex,
        discoveredApps,
        colorScheme,
        glassStyle,
        iconStyle,
        iconGlassTone,
        adaptiveTarget:
          isBigScreen && bigScreenMetrics
            ? isSplit
              ? {
                  canvas: 'splitWidgets',
                  cols: bigScreenMetrics.splitWidgetCols,
                  rows: bigScreenMetrics.rows,
                }
              : {
                  canvas: 'free',
                  cols: bigScreenMetrics.freeCols,
                  rows: bigScreenMetrics.rows,
                }
            : undefined,
        onWidgetAdded: isBigScreen
          ? (itemId) => {
              if (isSplit) {
                splitStageRef.current?.focusAddedWidget(itemId)
              } else {
                setPendingFocusFreeItemId(itemId)
              }
            }
          : undefined,
      })}

      {renderSettingsDrawer?.({
        open: settingsOpen,
        onClose: () => {
          setSettingsOpen(false)
        },
        colorScheme,
        iconGlassTone,
        wallpaperAccent: effectiveWallpaperAccent,
        layoutRecovery: state.layoutRecovery,
        bigScreenMetrics,
        onOpenDesktopManager: () => {
          setSettingsOpen(false)
          setManagerOpen(true)
        },
        onResetLayout: () => {
          const resetPagePositions = (): void => {
            setDisplayPageIndex(0)
            splitStageRef.current?.goToZonePage('widgets', 0)
            splitStageRef.current?.goToZonePage('apps', 0)
          }
          if (state.layoutRecovery !== null) {
            store.confirmResetLayoutRecovery(discoveredApps)
            resetPagePositions()
            store.showToast({
              text: t('toast.layoutReset'),
              tone: 'success',
            })
            return
          }
          const didReset = store.resetLayout(discoveredApps)
          if (didReset) {
            resetPagePositions()
            store.showToast({
              text: t('toast.layoutReset'),
              tone: 'success',
            })
          }
        },
      })}

      {renderDesktopManager?.({
        open: managerOpen,
        onClose: () => {
          setManagerOpen(false)
        },
        discoveredApps,
        colorScheme,
        glassStyle,
        layoutRecovery: state.layoutRecovery,
      })}
    </div>
  )
}
