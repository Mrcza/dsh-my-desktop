/**
 * Main iPadOS-style multi-page desktop canvas for `@local/dsh-my-desktop`.
 *
 * Orchestrates:
 * - Responsive 5 / 4 / 3-column ResizeObserver geometry (lossless narrow projection)
 * - Horizontal spring carousel, Page Dots, keyboard Left/Right arrows, debounced trackpad swipe
 * - Pointer Events drag-and-drop with live 2D reflow, 350ms 60%-core folder merge, and 48px edge-drag page flips
 * - Frosted FolderModal with inline rename, internal reorder, and >300ms drag-outside desktop handoff
 * - ContextMenu, IconCustomizeDialog, BackgroundLayer (presets + 5 Windows wallpaper modes + 404 fallback)
 * - In-desktop floating Toast/Undo banner
 * - Zero-coupling render slots for `ui-ecosys` widgets, Spotlight chat pill, widget gallery, settings drawer, and desktop manager
 */
import type React from 'react'
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  MY_DESKTOP_PANEL_ID,
  type DiscoveredApp,
  type FolderDesktopItem,
  type GlassStylePreset,
  type GridDimensions,
  type IconOverridesMap,
  type ProjectedLayoutPage,
  type WidgetSize,
} from '../../shared/types.ts'
import {
  LIGHT_PHOTO_LOW_SCRIM_THRESHOLD,
  addAppToFolder,
  computeDragPreview,
  extractAppFromFolder,
  findItemLocation,
  getCanonicalGridRows,
  getGridDimensions,
  moveItemAcrossPages,
  projectLayoutForViewport,
  renameFolder,
  reorderFolderChildren,
  resolveEffectiveBackground,
  resolveIconDisplayTitle,
  shouldUseLightForegroundOverImage,
  type WallpaperAnalysis,
} from '../../shared/index.ts'
import type { DshClientContext, DshMainSlotProps } from '../dsh-types.ts'
import { useDiscoveredApps, type PluginManagerBridge } from '../discovery/index.ts'
import { useMyDesktopLocale } from '../i18n/index.ts'
import { useMyDesktopStore, type MyDesktopStore } from '../store/index.ts'
import { AppIconVisual } from './AppIconTile.tsx'
import { BackgroundLayer, type WallpaperLoadState } from './BackgroundLayer.tsx'
import {
  ContextMenu,
  type ContextMenuActionItem,
  type ContextMenuState,
} from './ContextMenu.tsx'
import { DesktopGrid, type RenderWidgetItemArgs } from './DesktopGrid.tsx'
import { FolderModal } from './FolderModal.tsx'
import { IconCustomizeDialog } from './IconCustomizeDialog.tsx'
import {
  BLANK_LONG_PRESS_MOVE_TOLERANCE_PX,
  BLANK_LONG_PRESS_MS,
  FLIP_EASING,
  GHOST_SETTLE_DURATION_MS,
  isBlankDesktopTarget,
  resolveWidgetGhostSummary,
  shouldActivateAppInMode,
  type Point2D,
} from './motion-state.ts'
import { useDesktopDrag } from './useDesktopDrag.ts'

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
  }) => React.ReactNode
  /** Optional quick Settings drawer renderer. */
  readonly renderSettingsDrawer?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly colorScheme: 'light' | 'dark'
    readonly wallpaperAccent?: string | null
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
  }) => React.ReactNode
  /** Optional controlled open flags for external toolbar triggers. */
  readonly widgetGalleryOpen?: boolean
  readonly onOpenWidgetGallery?: (open: boolean) => void
  readonly settingsDrawerOpen?: boolean
  readonly onOpenSettings?: (open: boolean) => void
  readonly managerOpen?: boolean
  readonly onOpenManager?: (open: boolean) => void
}

const WHEEL_COOLDOWN_MS = 420
const WHEEL_MIN_DELTA_X = 28

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false
  const tag = el.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return el.isContentEditable
}

/**
 * The app tile behind a context menu is the element that opened the customize
 * dialog. Context-menu items unmount before the dialog closes, so remember the
 * tile itself to restore focus to it (mouse/pointer or keyboard invocation).
 */
function findIconTileOpener(
  itemId: string,
  point: { readonly clientX: number; readonly clientY: number },
): HTMLElement | null {
  if (typeof document === 'undefined') return null
  const hit = document.elementFromPoint(point.clientX, point.clientY)
  const hitTile = hit instanceof Element ? hit.closest<HTMLElement>('[data-lp-item-id]') : null
  if (hitTile?.dataset.lpItemId === itemId) return hitTile
  const active = document.activeElement
  if (active instanceof HTMLElement && active.dataset.lpItemId === itemId) return active
  for (const tile of document.querySelectorAll<HTMLElement>('[data-lp-item-id]')) {
    if (tile.dataset.lpItemId === itemId && tile.getClientRects().length > 0) return tile
  }
  return null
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
  return (
    <footer
      className="dsh-lp-footer"
      data-empty={!showDock && !showSpotlight ? 'true' : undefined}
    >
      {showDock && (
        <div
          className="dsh-lp-page-dots-slot"
          aria-hidden={pageCount <= 1 ? 'true' : undefined}
        >
          {pageCount > 1 && (
            <div
              className="dsh-lp-page-dots"
              role="tablist"
              aria-label={t('desktop.page.dotsAria')}
            >
              {projectedPages.map((projectedPage, index) => (
                <button
                  key={projectedPage.key}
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
}: MyDesktopViewProps): React.ReactElement {
  const state = useMyDesktopStore(store)
  const { isZh, localeId, t } = useMyDesktopLocale(ctx.locale, slotT)
  const {
    apps: discoveredApps,
    loadingBundles,
    bundlesSettled,
  } = useDiscoveredApps(ctx, pluginManagerBridge)

  const glassStyle = state.preferences.appearance.glassStyle
  const autoHideToolbar = state.preferences.appearance.autoHideToolbar
  const showDock = state.preferences.dock.showDock
  const showSpotlight = state.preferences.dock.showSpotlight

  const themeColorScheme = useTheme?.((snap) => snap.active.colorScheme)
  const colorScheme: 'light' | 'dark' =
    themeColorScheme ?? ctx.theme?.getTheme().active.colorScheme ?? 'light'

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
  const [openFolderState, setOpenFolderState] = useState<{
    readonly folderId: string
    readonly autoFocusRename: boolean
    readonly originPoint: Point2D | null
  } | null>(null)
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)
  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])
  const [customizingAppId, setCustomizingAppId] = useState<string | null>(null)
  const customizeReturnFocusRef = useRef<HTMLElement | null>(null)
  const [wallpaperLoadState, setWallpaperLoadState] = useState<WallpaperLoadState>('idle')
  const [wallpaperAnalysis, setWallpaperAnalysis] = useState<WallpaperAnalysis | null>(null)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const gridRefs = useRef<Map<number, HTMLDivElement | null>>(new Map())
  const lastWheelFlipRef = useRef(0)
  const blankPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blankPressOriginRef = useRef<{ readonly x: number; readonly y: number; readonly pointerId: number } | null>(null)
  const suppressBlankClickRef = useRef(false)
  const suppressBlankResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const canonicalRows = getCanonicalGridRows(state.maxColumns)
  const [gridDims, setGridDims] = useState<GridDimensions>({
    cols: state.maxColumns,
    rows: canonicalRows,
  })
  const [displayPageIndex, setDisplayPageIndex] = useState<number>(state.activePageIndex)

  // Measure container width and stage height via ResizeObserver so the grid fits
  // cleanly without vertical scrolling and overflows horizontally across virtual pages.
  useEffect(() => {
    const rootEl = rootRef.current
    const stageEl = stageRef.current
    if (!rootEl || typeof ResizeObserver === 'undefined') return
    let raf: number | null = null
    let disposed = false

    const measure = (): void => {
      const width = rootEl.getBoundingClientRect().width
      if (width <= 0) return
      const stageHeight = stageEl?.getBoundingClientRect().height
      const next = getGridDimensions(
        width,
        stageHeight && stageHeight > 0 ? stageHeight : undefined,
        state.maxColumns,
      )
      setGridDims((prev) =>
        prev.cols === next.cols && prev.rows === next.rows ? prev : next,
      )
    }

    measure()
    const observer = new ResizeObserver(() => {
      if (disposed) return
      raf ??= requestAnimationFrame(() => {
        raf = null
        measure()
      })
    })
    observer.observe(rootEl)
    if (stageEl) observer.observe(stageEl)
    return () => {
      disposed = true
      observer.disconnect()
      if (raf !== null) cancelAnimationFrame(raf)
    }
  }, [state.maxColumns])

  // Reconcile layout whenever discovered apps, visibility, or hydration state changes.
  useEffect(() => {
    store.reconcileWithApps(discoveredApps, {
      // Never prune saved Class B/C entries until a real `listBundles` response
      // succeeded; absent, pending, denied, or failed discovery preserves layout.
      allowPruneAndPersist: state.hydrated && bundlesSettled,
    })
  }, [store, discoveredApps, state.hydrated, bundlesSettled, state.visibility])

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

  const baseProjectedPages = useMemo(
    () => projectLayoutForViewport(state.layout, gridDims.cols, gridDims.rows),
    [state.layout, gridDims.cols, gridDims.rows],
  )

  const goToDisplayPage = useCallback(
    (nextDisplayIdx: number): void => {
      const clamped = Math.max(0, Math.min(nextDisplayIdx, Math.max(0, baseProjectedPages.length - 1)))
      setDisplayPageIndex(clamped)
      const sourceIdx = baseProjectedPages[clamped]?.sourcePageIndex
      if (sourceIdx !== undefined && sourceIdx !== state.activePageIndex) {
        store.setActivePageIndex(sourceIdx)
      }
    },
    [baseProjectedPages, state.activePageIndex, store],
  )

  const drag = useDesktopDrag({
    layout: state.layout,
    activePageIndex: displayPageIndex,
    visibleCols: gridDims.cols,
    visibleRows: gridDims.rows,
    canonicalCols: state.maxColumns,
    canonicalRows,
    stageRef,
    getActiveGridElement,
    defaultFolderTitle: t('folder.defaultTitle'),
    disabled: overlayActive,
    onPageChange: (nextDisplayIdx) => {
      setDisplayPageIndex(nextDisplayIdx)
      const sourceIdx = baseProjectedPages[nextDisplayIdx]?.sourcePageIndex
      if (sourceIdx !== undefined) {
        store.setActivePageIndex(sourceIdx)
      }
    },
    onCommitLayout: (nextLayout, nextCanonicalPageIndex) => {
      store.setLayout(nextLayout, nextCanonicalPageIndex)
    },
  })

  const projectedPages = useMemo(
    () => projectLayoutForViewport(drag.displayLayout, gridDims.cols, gridDims.rows),
    [drag.displayLayout, gridDims.cols, gridDims.rows],
  )

  // Keep displayPageIndex aligned when store.activePageIndex changes externally
  // (e.g. adding a widget, undo, or resizing the window back to wide 5x4).
  useEffect(() => {
    if (drag.activeDrag !== null) return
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
  }, [baseProjectedPages, displayPageIndex, drag.activeDrag, state.activePageIndex])

  const pageCount = projectedPages.length
  // While dragging, follow the drag's live display page index so a temporary trailing
  // page is actually visible (the store clamps to persisted pages only).
  const requestedPageIndex = drag.activeDrag?.currentPageIndex ?? displayPageIndex
  const safePageIndex = Math.max(0, Math.min(requestedPageIndex, Math.max(0, pageCount - 1)))
  const activeCanonicalPageIndex =
    projectedPages[safePageIndex]?.sourcePageIndex ?? state.activePageIndex

  const [isCarouselSliding, setIsCarouselSliding] = useState(false)
  const prevSafePageIndexRef = useRef(safePageIndex)
  const slideEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearSlideEndTimer = useCallback((): void => {
    if (slideEndTimerRef.current !== null) {
      clearTimeout(slideEndTimerRef.current)
      slideEndTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    if (prevSafePageIndexRef.current !== safePageIndex) {
      prevSafePageIndexRef.current = safePageIndex
      setIsCarouselSliding(true)
      clearSlideEndTimer()
      slideEndTimerRef.current = setTimeout(() => {
        slideEndTimerRef.current = null
        setIsCarouselSliding(false)
      }, 460)
    }
  }, [safePageIndex, clearSlideEndTimer])

  useEffect(() => clearSlideEndTimer, [clearSlideEndTimer])

  const handleCarouselTransitionEnd = useCallback(
    (event: React.TransitionEvent<HTMLDivElement>): void => {
      if (event.target !== event.currentTarget || event.propertyName !== 'transform') return
      clearSlideEndTimer()
      setIsCarouselSliding(false)
    },
    [clearSlideEndTimer],
  )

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

  // Keyboard pagination (Left/Right), Edit Mode exit (`Esc`), & Spotlight quick-open (`/` or `⌘K`).
  useEffect(() => {
    if (!isDesktopActive || overlayActive || contextMenu !== null || drag.activeDrag !== null) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing) return
      if (isEditableElement(document.activeElement)) return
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
      if (event.key === 'ArrowLeft' && safePageIndex > 0) {
        event.preventDefault()
        goToDisplayPage(safePageIndex - 1)
      } else if (event.key === 'ArrowRight' && safePageIndex < pageCount - 1) {
        event.preventDefault()
        goToDisplayPage(safePageIndex + 1)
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
    drag.activeDrag,
    editMode,
    showSpotlight,
    renderSpotlight,
    safePageIndex,
    pageCount,
    goToDisplayPage,
  ])

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>): void => {
      if (overlayActive || drag.activeDrag !== null || pageCount <= 1) return
      const absX = Math.abs(event.deltaX)
      const absY = Math.abs(event.deltaY)
      if (absX < WHEEL_MIN_DELTA_X || absX <= absY * 1.25) return

      const now = Date.now()
      if (now - lastWheelFlipRef.current < WHEEL_COOLDOWN_MS) return

      if (event.deltaX > 0 && safePageIndex < pageCount - 1) {
        lastWheelFlipRef.current = now
        goToDisplayPage(safePageIndex + 1)
      } else if (event.deltaX < 0 && safePageIndex > 0) {
        lastWheelFlipRef.current = now
        goToDisplayPage(safePageIndex - 1)
      }
    },
    [overlayActive, drag.activeDrag, pageCount, safePageIndex, goToDisplayPage],
  )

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
      if (!shouldActivateAppInMode(editMode, drag.shouldSuppressClick())) return
      openAppTarget(app)
    },
    [drag, editMode, openAppTarget],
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
      if (drag.shouldSuppressClick()) return
      setContextMenu(null)
      setOpenFolderState({
        folderId: folder.itemId,
        autoFocusRename: false,
        originPoint: originPoint ?? null,
      })
    },
    [drag],
  )

  const openAppContextMenu = useCallback(
    (
      point: { readonly clientX: number; readonly clientY: number },
      app: DiscoveredApp,
      folderId?: string,
    ): void => {
      drag.cancelDrag()
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides)
      const returnFocusTarget = findIconTileOpener(app.itemId, point)
      const items: ContextMenuActionItem[] = []

      if (app.category === 'A' && app.panelId) {
        items.push({
          kind: 'action',
          id: 'open-app',
          label: t('menu.openApp'),
          onSelect: () => {
            setOpenFolderState(null)
            ctx.layout.selectPanel(app.panelId ?? null)
          },
        })
      }

      if (app.packageName) {
        items.push({
          kind: 'action',
          id: 'open-settings',
          label: t('menu.openSettings'),
          onSelect: () => {
            setOpenFolderState(null)
            ctx.get('pluginNavigation')?.openBundle(app.packageName!)
          },
        })
      } else if (app.settingsSectionId) {
        items.push({
          kind: 'action',
          id: 'open-settings',
          label: t('menu.openSettings'),
          onSelect: () => {
            setOpenFolderState(null)
            ctx.get('pluginNavigation')?.openItem(app.settingsSectionId!)
          },
        })
      }

      // Keyboard/touch-friendly non-drag layout operations.
      const layout = store.getSnapshot().layout
      const location = findItemLocation(layout, app.itemId)
      if (!folderId && location && location.item.kind === 'app') {
        const siblings = layout.pages[location.pageIndex]?.items ?? []
        const prev = location.itemIndex > 0 ? siblings[location.itemIndex - 1] : undefined
        const next =
          location.itemIndex < siblings.length - 1
            ? siblings[location.itemIndex + 1]
            : undefined
        if (prev) {
          items.push({
            kind: 'action',
            id: 'move-earlier',
            label: t('menu.moveEarlier'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  prev.col,
                  prev.row,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        if (next) {
          items.push({
            kind: 'action',
            id: 'move-later',
            label: t('menu.moveLater'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  next.col,
                  next.row,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        if (location.pageIndex > 0) {
          items.push({
            kind: 'action',
            id: 'move-prev-page',
            label: t('menu.movePrevPage'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                moveItemAcrossPages(
                  cur,
                  app.itemId,
                  location.pageIndex - 1,
                  undefined,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        if (location.pageIndex < layout.pages.length - 1) {
          items.push({
            kind: 'action',
            id: 'move-next-page',
            label: t('menu.moveNextPage'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                moveItemAcrossPages(
                  cur,
                  app.itemId,
                  location.pageIndex + 1,
                  undefined,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        const folders = layout.pages
          .flatMap((page) => page.items)
          .filter(
            (item): item is FolderDesktopItem =>
              item.kind === 'folder' && !item.children.includes(app.itemId),
          )
        for (const folder of folders.slice(0, 3)) {
          items.push({
            kind: 'action',
            id: `move-into-folder:${folder.itemId}`,
            label: t('menu.moveIntoFolder', { name: folder.title }),
            onSelect: () => {
              store.updateLayout((cur) => addAppToFolder(cur, app.itemId, folder.itemId))
            },
          })
        }
      }

      items.push({
        kind: 'action',
        id: 'customize',
        label: t('menu.customizeIcon'),
        onSelect: () => {
          customizeReturnFocusRef.current = returnFocusTarget
          setCustomizingAppId(app.itemId)
        },
      })

      if (folderId) {
        items.push({
          kind: 'action',
          id: 'remove-from-folder',
          label: t('menu.removeFromFolder'),
          onSelect: () => {
            store.updateLayout((cur) => extractAppFromFolder(cur, folderId, app.itemId))
          },
        })
      }

      items.push({ kind: 'separator', id: 'sep-danger' })
      items.push({
        kind: 'action',
        id: 'hide-app',
        label: t('menu.hideApp'),
        danger: true,
        onSelect: () => {
          store.hideApp(
            app.itemId,
            t('toast.undo'),
            t('toast.appHidden', { name: displayTitle }),
            { defaultVisible: app.defaultVisible },
          )
        },
      })

      setContextMenu({
        x: point.clientX,
        y: point.clientY,
        ariaLabel: displayTitle,
        items,
      })
    },
    [ctx, drag, state.iconOverrides, store, t],
  )

  const openFolderContextMenu = useCallback(
    (
      point: { readonly clientX: number; readonly clientY: number },
      folder: FolderDesktopItem,
    ): void => {
      drag.cancelDrag()
      const items: ContextMenuActionItem[] = [
        {
          kind: 'action',
          id: 'open-folder',
          label: t('menu.openFolder'),
          onSelect: () => {
            setOpenFolderState({
              folderId: folder.itemId,
              autoFocusRename: false,
              originPoint: { x: point.clientX, y: point.clientY },
            })
          },
        },
        {
          kind: 'action',
          id: 'rename-folder',
          label: t('menu.renameFolder'),
          onSelect: () => {
            setOpenFolderState({
              folderId: folder.itemId,
              autoFocusRename: true,
              originPoint: { x: point.clientX, y: point.clientY },
            })
          },
        },
      ]
      const layout = store.getSnapshot().layout
      const location = findItemLocation(layout, folder.itemId)
      if (location) {
        const siblings = layout.pages[location.pageIndex]?.items ?? []
        const prev = location.itemIndex > 0 ? siblings[location.itemIndex - 1] : undefined
        const next =
          location.itemIndex < siblings.length - 1
            ? siblings[location.itemIndex + 1]
            : undefined
        if (prev) {
          items.push({
            kind: 'action',
            id: 'move-earlier',
            label: t('menu.moveEarlier'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  prev.col,
                  prev.row,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        if (next) {
          items.push({
            kind: 'action',
            id: 'move-later',
            label: t('menu.moveLater'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  next.col,
                  next.row,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        if (location.pageIndex > 0) {
          items.push({
            kind: 'action',
            id: 'move-prev-page',
            label: t('menu.movePrevPage'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                moveItemAcrossPages(
                  cur,
                  folder.itemId,
                  location.pageIndex - 1,
                  undefined,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
        if (location.pageIndex < layout.pages.length - 1) {
          items.push({
            kind: 'action',
            id: 'move-next-page',
            label: t('menu.moveNextPage'),
            onSelect: () => {
              const maxCols = store.getSnapshot().maxColumns
              store.updateLayout((cur) =>
                moveItemAcrossPages(
                  cur,
                  folder.itemId,
                  location.pageIndex + 1,
                  undefined,
                  maxCols,
                  getCanonicalGridRows(maxCols),
                ),
              )
            },
          })
        }
      }
      setContextMenu({
        x: point.clientX,
        y: point.clientY,
        ariaLabel: folder.title,
        items,
      })
    },
    [drag, store, t],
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
  const useWallpaperLightText = shouldUseLightForegroundOverImage(
    effectiveBackground,
    wallpaperLoadState === 'loaded',
  )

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
      if (!editMode || overlayActive || drag.activeDrag !== null) return
      if (!isBlankDesktopTarget(event.target)) return
      if (suppressBlankClickRef.current) {
        suppressBlankClickRef.current = false
        return
      }
      setEditMode(false)
    },
    [drag.activeDrag, editMode, overlayActive],
  )

  const renderGhostInner = (
    item: NonNullable<typeof drag.activeDrag>['item'],
    ghostWidth: number,
    ghostHeight: number,
  ): React.ReactNode => {
    if (item.kind === 'app') {
      const app = appsById.get(item.itemId)
      if (!app) return null
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides)
      return (
        <div className="dsh-lp-tile" style={{ width: ghostWidth }}>
          <AppIconVisual
            app={app}
            overrides={state.iconOverrides}
            renderFactorySlot={renderFactorySlot}
            variant="full"
            compact={gridDims.cols <= 3}
          />
          <span className="dsh-lp-tile-label">{displayTitle}</span>
        </div>
      )
    }
    if (item.kind === 'folder') {
      const previewApps = item.children
        .map((cid) => appsById.get(cid))
        .filter((a): a is DiscoveredApp => a !== undefined)
        .slice(0, 4)
      return (
        <div className="dsh-lp-tile" style={{ width: ghostWidth }}>
          <span className="dsh-lp-folder-squircle">
            {previewApps.map((childApp) => (
              <AppIconVisual
                key={childApp.itemId}
                app={childApp}
                overrides={state.iconOverrides}
                renderFactorySlot={renderFactorySlot}
                variant="mini"
              />
            ))}
          </span>
          <span className="dsh-lp-tile-label">{item.title}</span>
        </div>
      )
    }
    const summary = resolveWidgetGhostSummary(
      item.widgetId,
      item.size,
      resolveWidgetTitle?.(item.widgetId),
    )
    return (
      <div
        className="dsh-lp-widget-drag-ghost"
        style={{
          width: Math.max(164, Math.min(ghostWidth, 340)),
          height: Math.max(112, Math.min(ghostHeight, 224)),
        }}
      >
        <div className="dsh-lp-widget-drag-ghost-head">
          <span className="dsh-lp-widget-drag-ghost-dot" aria-hidden="true" />
          <span className="dsh-lp-widget-drag-ghost-title">{summary.title}</span>
          <span className="dsh-lp-widget-drag-ghost-badge">{summary.sizeLabel}</span>
        </div>
        <div className="dsh-lp-widget-drag-ghost-preview" aria-hidden="true">
          <span className="dsh-lp-widget-drag-ghost-bar is-wide" />
          <span className="dsh-lp-widget-drag-ghost-bar is-mid" />
          {summary.rows >= 2 && <span className="dsh-lp-widget-drag-ghost-bar is-short" />}
        </div>
      </div>
    )
  }

  const iconStyle = state.preferences.appearance.iconStyle
  const iconTintHue = state.preferences.appearance.iconTintHue
  const iconSize = state.preferences.appearance.iconSize

  const renderDragGhost = (): React.ReactElement | null => {
    if (typeof document === 'undefined') return null
    const active = drag.activeDrag
    if (active) {
      const inner = renderGhostInner(active.item, active.ghostWidth, active.ghostHeight)
      if (!inner) return null
      const initialX = active.pointerX - active.offsetX
      const initialY = active.pointerY - active.offsetY
      return createPortal(
        <div
          ref={drag.ghostRef}
          className="dsh-lp-drag-ghost"
          data-color-scheme={colorScheme}
          data-glass-style={glassStyle}
          data-icon-style={iconStyle}
          data-icon-size={iconSize}
          data-merge-armed={active.armedMerge !== null ? 'true' : undefined}
          style={
            {
              transform: `translate3d(${initialX}px, ${initialY}px, 0) scale(1.06)`,
              '--lp-icon-tint-hue': String(iconTintHue),
            } as React.CSSProperties
          }
        >
          {inner}
        </div>,
        document.body,
      )
    }

    const settling = drag.settlingGhost
    if (settling) {
      const inner = renderGhostInner(settling.item, settling.ghostWidth, settling.ghostHeight)
      if (!inner) return null
      return createPortal(
        <div
          className="dsh-lp-drag-ghost is-settling"
          data-color-scheme={colorScheme}
          data-glass-style={glassStyle}
          data-icon-style={iconStyle}
          data-icon-size={iconSize}
          style={
            {
              transform: settling.settling
                ? `translate3d(${settling.toX}px, ${settling.toY}px, 0) scale(1)`
                : `translate3d(${settling.fromX}px, ${settling.fromY}px, 0) scale(1.06)`,
              transition: settling.settling
                ? `transform ${GHOST_SETTLE_DURATION_MS}ms ${FLIP_EASING}, filter ${GHOST_SETTLE_DURATION_MS}ms ease`
                : 'none',
              '--lp-icon-tint-hue': String(iconTintHue),
            } as React.CSSProperties
          }
        >
          {inner}
        </div>,
        document.body,
      )
    }

    return null
  }

  const canShowRightEdgeZone = ((): boolean => {
    const active = drag.activeDrag
    if (!active) return false
    if (active.hasTempTrailingPage) return false
    const lastDisplayIndex = baseProjectedPages.length - 1
    if (active.currentPageIndex < lastDisplayIndex) return true
    const currentCanonicalPage = state.layout.pages[active.canonicalPageIndex]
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
    effectiveBackground.scrimOpacity < LIGHT_PHOTO_LOW_SCRIM_THRESHOLD

  const rootAccentStyle = {
    '--lp-icon-tint-hue': String(iconTintHue),
    ...(useWallpaperLightText && wallpaperAnalysis?.dominantAccent
      ? { '--lp-wallpaper-accent': wallpaperAnalysis.dominantAccent }
      : {}),
  } as React.CSSProperties

  return (
    <div
      ref={rootRef}
      className={`dsh-lp-root${useWallpaperLightText ? ' dsh-lp-on-wallpaper' : ''}`}
      data-desktop-active={isDesktopActive ? 'true' : 'false'}
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      data-icon-style={iconStyle}
      data-icon-size={iconSize}
      data-density={state.maxColumns}
      data-cols={gridDims.cols}
      data-compact={gridDims.cols <= 3 ? 'true' : undefined}
      data-wallpaper-tone={useWallpaperLightText ? wallpaperAnalysis?.tone : undefined}
      data-wallpaper-low-scrim={isLightPhotoLowScrim ? 'true' : undefined}
      style={rootAccentStyle}
      role="region"
      aria-label={t('desktop.ariaLabel')}
      onDragStart={(event) => {
        event.preventDefault()
      }}
    >
      <BackgroundLayer
        config={effectiveBackground}
        colorScheme={colorScheme}
        onWallpaperStateChange={handleWallpaperStateChange}
        onWallpaperAnalysisChange={setWallpaperAnalysis}
      />

      {/* Top safe-area minimal glass toolbar */}
      <header className="dsh-lp-header">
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

        <div className="dsh-lp-carousel-viewport" onWheel={handleWheel}>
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
              style={{
                transform: `translate3d(${-safePageIndex * 100}%, 0, 0)`,
              }}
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
                    role="tabpanel"
                    aria-label={t('desktop.page.label', { n: displayIdx + 1 })}
                    aria-hidden={displayIdx !== safePageIndex}
                    inert={displayIdx !== safePageIndex}
                  >
                    <DesktopGrid
                      page={sourcePage}
                      projectedPage={projectedPage}
                      pageIndex={displayIdx}
                      cols={projectedPage.cols}
                      rows={projectedPage.rows}
                      colorScheme={colorScheme}
                      appsById={appsById}
                      overrides={state.iconOverrides}
                      activeDrag={pageActiveDrag}
                      settlingItemId={pageSettlingItemId}
                      editMode={editMode}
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
      </div>

      {/* Bottom fixed stack: Page Dots + Spotlight Chat Pill */}
      <DesktopDock
        showDock={showDock}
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
        folderPageIndex={safePageIndex}
        originPoint={openFolderState?.originPoint ?? null}
        autoFocusRename={openFolderState?.autoFocusRename ?? false}
        editMode={editMode}
        appsById={appsById}
        overrides={state.iconOverrides}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        iconStyle={iconStyle}
        iconTintHue={iconTintHue}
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

      {/* Drag Ghost */}
      {renderDragGhost()}

      {/* Ecosystem Overlay Slots */}
      {renderWidgetGallery?.({
        open: galleryOpen,
        onClose: () => {
          setGalleryOpen(false)
        },
        currentPageIndex: activeCanonicalPageIndex,
        discoveredApps,
        colorScheme,
        glassStyle,
      })}

      {renderSettingsDrawer?.({
        open: settingsOpen,
        onClose: () => {
          setSettingsOpen(false)
        },
        colorScheme,
        wallpaperAccent: wallpaperAnalysis?.dominantAccent ?? null,
        onOpenDesktopManager: () => {
          setSettingsOpen(false)
          setManagerOpen(true)
        },
        onResetLayout: () => {
          store.resetLayout(discoveredApps)
          store.showToast({
            text: t('toast.layoutReset'),
            tone: 'success',
          })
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
      })}
    </div>
  )
}
