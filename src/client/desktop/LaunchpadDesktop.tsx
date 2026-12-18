/**
 * Main iPadOS-style multi-page desktop canvas for `@local/dsh-launchpad`.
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
  LAUNCHPAD_PANEL_ID,
  type DiscoveredApp,
  type FolderDesktopItem,
  type GridDimensions,
  type WidgetSize,
} from '../../shared/types.ts'
import {
  LIGHT_PHOTO_LOW_SCRIM_THRESHOLD,
  addAppToFolder,
  computeDragPreview,
  extractAppFromFolder,
  findItemLocation,
  getGridDimensions,
  moveItemAcrossPages,
  renameFolder,
  reorderFolderChildren,
  resolveIconDisplayTitle,
  shouldUseLightForegroundOverImage,
  type WallpaperAnalysis,
} from '../../shared/index.ts'
import type { DshClientContext, DshMainSlotProps } from '../dsh-types.ts'
import { useDiscoveredApps, type PluginManagerBridge } from '../discovery/index.ts'
import { useLaunchpadLocale } from '../i18n/index.ts'
import { useLaunchpadStore, type LaunchpadStore } from '../store/index.ts'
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
import { useDesktopDrag } from './useDesktopDrag.ts'

export type { RenderWidgetItemArgs } from './DesktopGrid.tsx'

export interface LaunchpadDesktopProps extends DshMainSlotProps {
  readonly ctx: DshClientContext
  readonly store: LaunchpadStore
  /** Lifecycle-safe optional bridge to DSH's Plugin Manager remote. */
  readonly pluginManagerBridge?: PluginManagerBridge
  /** Optional widget card renderer provided by `ui-ecosys`. */
  readonly renderWidgetItem?: (args: RenderWidgetItemArgs) => React.ReactNode
  /** Optional bottom iOS Spotlight pill + native DSH composer slot. */
  readonly renderSpotlight?: (args: {
    readonly colorScheme: 'light' | 'dark'
    readonly expanded: boolean
    readonly onExpandedChange: (expanded: boolean) => void
    readonly isDesktopActive: boolean
  }) => React.ReactNode
  /** Optional Widget Gallery drawer/modal renderer. */
  readonly renderWidgetGallery?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly currentPageIndex: number
    readonly colorScheme: 'light' | 'dark'
  }) => React.ReactNode
  /** Optional quick Settings drawer renderer. */
  readonly renderSettingsDrawer?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly colorScheme: 'light' | 'dark'
  }) => React.ReactNode
  /** Optional Desktop Manager modal renderer. */
  readonly renderDesktopManager?: (args: {
    readonly open: boolean
    readonly onClose: () => void
    readonly discoveredApps: readonly DiscoveredApp[]
    readonly colorScheme: 'light' | 'dark'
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
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M8 3.25v9.5M3.25 8h9.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ToolbarManageIcon(): React.ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="2.25" y="2.25" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
      <rect x="9" y="2.25" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
      <rect x="2.25" y="9" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="11.375" cy="11.375" r="2.1" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}

function ToolbarSettingsIcon(): React.ReactElement {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="5.5" cy="4.5" r="1.25" fill="currentColor" />
      <circle cx="10.5" cy="8" r="1.25" fill="currentColor" />
      <circle cx="6.5" cy="11.5" r="1.25" fill="currentColor" />
    </svg>
  )
}

/**
 * Boutique iPadOS Launchpad desktop component mounted into DSH `main` (`key: 'launchpad'`).
 */
export function LaunchpadDesktop({
  ctx,
  store,
  pluginManagerBridge,
  t: slotT,
  useTheme,
  usePanelInfo,
  renderFactorySlot,
  renderWidgetItem,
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
}: LaunchpadDesktopProps): React.ReactElement {
  const state = useLaunchpadStore(store)
  const { isZh, t } = useLaunchpadLocale(ctx.locale, slotT)
  const {
    apps: discoveredApps,
    loadingBundles,
    bundlesSettled,
  } = useDiscoveredApps(ctx, pluginManagerBridge)

  const themeColorScheme = useTheme?.((snap) => snap.active.colorScheme)
  const colorScheme: 'light' | 'dark' =
    themeColorScheme ?? ctx.theme?.getTheme().active.colorScheme ?? 'light'

  const activePanelId = usePanelInfo?.((info) => info.activePanelId)
  const isDesktopActive = activePanelId === undefined || activePanelId === LAUNCHPAD_PANEL_ID

  // Controlled / uncontrolled overlay states
  const [uncontrolledGalleryOpen, setUncontrolledGalleryOpen] = useState(false)
  const [uncontrolledSettingsOpen, setUncontrolledSettingsOpen] = useState(false)
  const [uncontrolledManagerOpen, setUncontrolledManagerOpen] = useState(false)
  const [spotlightExpanded, setSpotlightExpanded] = useState(false)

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

  const [openFolderState, setOpenFolderState] = useState<{
    readonly folderId: string
    readonly autoFocusRename: boolean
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

  const [gridDims, setGridDims] = useState<GridDimensions>({
    cols: CANONICAL_GRID_COLS,
    rows: CANONICAL_GRID_ROWS,
  })

  // Measure container width via ResizeObserver (5 / 4 / 3 columns) without mutating canonical coordinates.
  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let raf: number | null = null
    let disposed = false

    const measure = (): void => {
      const width = el.getBoundingClientRect().width
      if (width <= 0) return
      const next = getGridDimensions(width)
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
    observer.observe(el)
    return () => {
      disposed = true
      observer.disconnect()
      if (raf !== null) cancelAnimationFrame(raf)
    }
  }, [])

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

  const drag = useDesktopDrag({
    layout: state.layout,
    activePageIndex: state.activePageIndex,
    visibleCols: gridDims.cols,
    visibleRows: gridDims.rows,
    stageRef,
    getActiveGridElement,
    defaultFolderTitle: t('folder.defaultTitle'),
    disabled: overlayActive,
    onPageChange: (nextIdx) => {
      store.setActivePageIndex(nextIdx)
    },
    onCommitLayout: (nextLayout, nextPageIndex) => {
      store.setLayout(nextLayout, nextPageIndex)
    },
  })

  const pageCount = drag.displayLayout.pages.length
  // While dragging, follow the drag's live page index so a temporary trailing
  // page is actually visible (the store clamps to persisted pages only).
  const requestedPageIndex = drag.activeDrag?.currentPageIndex ?? state.activePageIndex
  const safePageIndex = Math.max(0, Math.min(requestedPageIndex, Math.max(0, pageCount - 1)))

  // Keyboard pagination (Left/Right) & Spotlight quick-open (`/` or `⌘K`) when desktop is active.
  useEffect(() => {
    if (!isDesktopActive || overlayActive || contextMenu !== null || drag.activeDrag !== null) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing) return
      if (isEditableElement(document.activeElement)) return
      const isSlash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey
      const isCmdK =
        (event.key === 'k' || event.key === 'K') &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey
      if (renderSpotlight && (isSlash || isCmdK)) {
        event.preventDefault()
        setSpotlightExpanded(true)
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (event.key === 'ArrowLeft' && safePageIndex > 0) {
        event.preventDefault()
        store.setActivePageIndex(safePageIndex - 1)
      } else if (event.key === 'ArrowRight' && safePageIndex < pageCount - 1) {
        event.preventDefault()
        store.setActivePageIndex(safePageIndex + 1)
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
    renderSpotlight,
    safePageIndex,
    pageCount,
    store,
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
        store.setActivePageIndex(safePageIndex + 1)
      } else if (event.deltaX < 0 && safePageIndex > 0) {
        lastWheelFlipRef.current = now
        store.setActivePageIndex(safePageIndex - 1)
      }
    },
    [overlayActive, drag.activeDrag, pageCount, safePageIndex, store],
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
      if (drag.shouldSuppressClick()) return
      openAppTarget(app)
    },
    [drag, openAppTarget],
  )

  const handleOpenFolder = useCallback(
    (folder: FolderDesktopItem): void => {
      if (drag.shouldSuppressClick()) return
      setContextMenu(null)
      setOpenFolderState({ folderId: folder.itemId, autoFocusRename: false })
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
              store.updateLayout((cur) =>
                computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  prev.col,
                  prev.row,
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
              store.updateLayout((cur) =>
                computeDragPreview(
                  cur,
                  location.item,
                  location.pageIndex,
                  next.col,
                  next.row,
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
              store.updateLayout((cur) =>
                moveItemAcrossPages(cur, app.itemId, location.pageIndex - 1),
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
              store.updateLayout((cur) =>
                moveItemAcrossPages(cur, app.itemId, location.pageIndex + 1),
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
            setOpenFolderState({ folderId: folder.itemId, autoFocusRename: false })
          },
        },
        {
          kind: 'action',
          id: 'rename-folder',
          label: t('menu.renameFolder'),
          onSelect: () => {
            setOpenFolderState({ folderId: folder.itemId, autoFocusRename: true })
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
              store.updateLayout((cur) =>
                computeDragPreview(cur, location.item, location.pageIndex, prev.col, prev.row),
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
              store.updateLayout((cur) =>
                computeDragPreview(cur, location.item, location.pageIndex, next.col, next.row),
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
              store.updateLayout((cur) =>
                moveItemAcrossPages(cur, folder.itemId, location.pageIndex - 1),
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
              store.updateLayout((cur) =>
                moveItemAcrossPages(cur, folder.itemId, location.pageIndex + 1),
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
  const useWallpaperLightText = shouldUseLightForegroundOverImage(
    state.background,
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
    setManagerOpen(next)
  }

  const toggleSettings = (): void => {
    const next = !settingsOpen
    setGalleryOpen(false)
    setManagerOpen(false)
    setSpotlightExpanded(false)
    setSettingsOpen(next)
  }

  const renderDragGhost = (): React.ReactElement | null => {
    const active = drag.activeDrag
    if (!active || typeof document === 'undefined') return null

    const initialX = active.pointerX - active.offsetX
    const initialY = active.pointerY - active.offsetY

    let inner: React.ReactNode = null
    if (active.item.kind === 'app') {
      const app = appsById.get(active.item.itemId)
      if (!app) return null
      const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, state.iconOverrides)
      inner = (
        <div className="dsh-lp-tile" style={{ width: active.ghostWidth }}>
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
    } else if (active.item.kind === 'folder') {
      const folder = active.item
      const previewApps = folder.children
        .map((cid) => appsById.get(cid))
        .filter((a): a is DiscoveredApp => a !== undefined)
        .slice(0, 4)
      inner = (
        <div className="dsh-lp-tile" style={{ width: active.ghostWidth }}>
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
          <span className="dsh-lp-tile-label">{folder.title}</span>
        </div>
      )
    } else {
      inner = (
        <div
          className="dsh-lp-widget-surface"
          style={{
            width: Math.min(active.ghostWidth, 340),
            height: Math.min(active.ghostHeight, 220),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: 0.92,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600 }}>{active.item.widgetId}</span>
        </div>
      )
    }

    return createPortal(
      <div
        ref={drag.ghostRef}
        className="dsh-lp-drag-ghost"
        data-color-scheme={colorScheme}
        data-merge-armed={active.armedMerge !== null ? 'true' : undefined}
        style={{
          transform: `translate3d(${initialX}px, ${initialY}px, 0) scale(1.06)`,
        }}
      >
        {inner}
      </div>,
      document.body,
    )
  }

  const canShowRightEdgeZone = ((): boolean => {
    const active = drag.activeDrag
    if (!active) return false
    if (active.hasTempTrailingPage) return false
    const lastIndex = state.layout.pages.length - 1
    if (active.currentPageIndex < lastIndex) return true
    const currentPage = state.layout.pages[active.currentPageIndex]
    const itemCount = currentPage?.items.length ?? 0
    const draggedIsOnCurrentPage =
      currentPage?.items.some((item) => item.itemId === active.item.itemId) ?? false
    return draggedIsOnCurrentPage ? itemCount > 1 : itemCount > 0
  })()

  const showRightNewPageHint =
    canShowRightEdgeZone &&
    drag.activeDrag !== null &&
    drag.activeDrag.currentPageIndex >= state.layout.pages.length - 1

  const isLightPhotoLowScrim =
    useWallpaperLightText &&
    wallpaperAnalysis?.tone === 'light-photo' &&
    state.background.scrimOpacity < LIGHT_PHOTO_LOW_SCRIM_THRESHOLD

  const rootAccentStyle: React.CSSProperties | undefined =
    useWallpaperLightText && wallpaperAnalysis?.dominantAccent
      ? ({ '--lp-wallpaper-accent': wallpaperAnalysis.dominantAccent } as React.CSSProperties)
      : undefined

  return (
    <div
      ref={rootRef}
      className={`dsh-lp-root${useWallpaperLightText ? ' dsh-lp-on-wallpaper' : ''}`}
      data-color-scheme={colorScheme}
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
        config={state.background}
        colorScheme={colorScheme}
        onWallpaperStateChange={handleWallpaperStateChange}
        onWallpaperAnalysisChange={setWallpaperAnalysis}
      />

      {/* Top safe-area minimal glass toolbar */}
      <header className="dsh-lp-header">
        <div className="dsh-lp-toolbar" role="toolbar" aria-label={t('desktop.toolbarAria')}>
          <button
            type="button"
            className="dsh-lp-toolbar-btn"
            aria-label={t('desktop.toolbar.addWidget')}
            aria-expanded={galleryOpen}
            title={t('desktop.toolbar.addWidget')}
            onClick={toggleGallery}
          >
            <ToolbarPlusIcon />
          </button>
          <button
            type="button"
            className="dsh-lp-toolbar-btn"
            aria-label={t('desktop.toolbar.manage')}
            aria-expanded={managerOpen}
            title={t('desktop.toolbar.manage')}
            onClick={toggleManager}
          >
            <ToolbarManageIcon />
          </button>
          <button
            type="button"
            className="dsh-lp-toolbar-btn"
            aria-label={t('desktop.toolbar.settings')}
            aria-expanded={settingsOpen}
            title={t('desktop.toolbar.settings')}
            onClick={toggleSettings}
          >
            <ToolbarSettingsIcon />
          </button>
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
              style={{
                transform: `translate3d(${-safePageIndex * 100}%, 0, 0)`,
              }}
            >
              {drag.displayLayout.pages.map((page, pageIndex) => (
                <section
                  key={page.id}
                  id={`dsh-lp-page-${page.id}`}
                  className="dsh-lp-page-slide"
                  role="tabpanel"
                  aria-label={t('desktop.page.label', { n: pageIndex + 1 })}
                  aria-hidden={pageIndex !== safePageIndex}
                  inert={pageIndex !== safePageIndex}
                >
                  <DesktopGrid
                    page={page}
                    pageIndex={pageIndex}
                    cols={gridDims.cols}
                    rows={gridDims.rows}
                    colorScheme={colorScheme}
                    appsById={appsById}
                    overrides={state.iconOverrides}
                    activeDrag={drag.activeDrag}
                    t={t}
                    renderFactorySlot={renderFactorySlot}
                    renderWidgetItem={renderWidgetItem}
                    setGridElementRef={setGridElementRef}
                    onActivateApp={handleActivateApp}
                    onOpenFolder={handleOpenFolder}
                    onAppContextMenu={openAppContextMenu}
                    onFolderContextMenu={openFolderContextMenu}
                    onItemPointerDown={drag.onItemPointerDown}
                    onResizeWidget={handleResizeWidget}
                    onRemoveWidget={handleRemoveWidget}
                  />
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom fixed stack: Page Dots + Spotlight Chat Pill */}
      <footer className="dsh-lp-footer">
        {pageCount > 1 && (
          <div
            className="dsh-lp-page-dots"
            role="tablist"
            aria-label={t('desktop.page.dotsAria')}
          >
            {drag.displayLayout.pages.map((page, index) => (
              <button
                key={page.id}
                type="button"
                role="tab"
                className="dsh-lp-page-dot"
                aria-selected={index === safePageIndex}
                aria-controls={`dsh-lp-page-${page.id}`}
                tabIndex={index === safePageIndex ? 0 : -1}
                aria-label={t('desktop.page.label', { n: index + 1 })}
                onClick={() => {
                  store.setActivePageIndex(index)
                }}
              />
            ))}
          </div>
        )}

        {renderSpotlight && (
          <div className="dsh-lp-spotlight-slot">
            {renderSpotlight({
              colorScheme,
              expanded: spotlightExpanded,
              onExpandedChange: (expanded) => {
                if (expanded) {
                  setGalleryOpen(false)
                  setSettingsOpen(false)
                  setManagerOpen(false)
                  setOpenFolderState(null)
                  setContextMenu(null)
                }
                setSpotlightExpanded(expanded)
              },
              isDesktopActive,
            })}
          </div>
        )}
      </footer>

      {/* Frosted Folder Modal */}
      <FolderModal
        folder={openFolderLocated?.folder ?? null}
        folderPageIndex={openFolderLocated?.pageIndex ?? safePageIndex}
        autoFocusRename={openFolderState?.autoFocusRename ?? false}
        appsById={appsById}
        overrides={state.iconOverrides}
        colorScheme={colorScheme}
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
        currentPageIndex: safePageIndex,
        colorScheme,
      })}

      {renderSettingsDrawer?.({
        open: settingsOpen,
        onClose: () => {
          setSettingsOpen(false)
        },
        colorScheme,
      })}

      {renderDesktopManager?.({
        open: managerOpen,
        onClose: () => {
          setManagerOpen(false)
        },
        discoveredApps,
        colorScheme,
      })}
    </div>
  )
}
