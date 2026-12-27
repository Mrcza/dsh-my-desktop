/**
 * Context menu builders and visual-reading-order keyboard reorder actions
 * shared by desktop app icons, folders, and widgets.
 */
import type {
  DesktopItem,
  DesktopLayoutV1,
  DiscoveredApp,
  FolderDesktopItem,
  IconOverridesMap,
} from '../../shared/types.ts'
import {
  addAppToFolder,
  computeDragPreview,
  extractAppFromFolder,
  findItemLocation,
  getCanonicalGridRows,
  moveItemAcrossPages,
  reorderFolderChildren,
  resolveIconDisplayTitle,
} from '../../shared/index.ts'
import type { DshClientContext } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import type { MyDesktopStore } from '../store/index.ts'
import type { ContextMenuActionItem } from './ContextMenu.tsx'

export type ActiveCanvasKey = 'free' | 'splitWidgets' | 'splitApps'

export interface ActiveCanvasContext {
  /** Which adaptive canvas overlay is currently displayed. */
  readonly canvas: ActiveCanvasKey
  /** Materialized layout currently rendered in that canvas. */
  readonly layout: DesktopLayoutV1
  /** Base column count of this canvas (for clamping and committing). */
  readonly cols: number
  /** Base row count of this canvas (for clamping and committing). */
  readonly rows: number
  /** Optional live layout getter to avoid stale open-time references. */
  readonly getLayout?: () => DesktopLayoutV1
  /** Optional explicit commit callback; defaults to `store.commitAdaptiveLayout` when present. */
  readonly onCommit?: (nextLayout: DesktopLayoutV1, nextPageIndex?: number) => void
}

interface AdaptiveCommitCapableStore {
  commitAdaptiveLayout?: (
    canvas: ActiveCanvasKey,
    nextCanvasLayout: DesktopLayoutV1,
    baseCols: number,
    baseRows: number,
    nextPageIndex?: number,
  ) => void
}

function readTargetCanvasLayout(
  store: MyDesktopStore,
  activeCanvas?: ActiveCanvasContext,
): DesktopLayoutV1 {
  if (!activeCanvas) return store.getSnapshot().layout
  return activeCanvas.getLayout ? activeCanvas.getLayout() : activeCanvas.layout
}

function readTargetCanvasGrid(
  store: MyDesktopStore,
  activeCanvas?: ActiveCanvasContext,
): { readonly cols: number; readonly rows: number } {
  if (activeCanvas) {
    return { cols: activeCanvas.cols, rows: activeCanvas.rows }
  }
  const maxCols = store.getSnapshot().maxColumns
  return { cols: maxCols, rows: getCanonicalGridRows(maxCols) }
}

function commitTargetCanvasLayout(
  store: MyDesktopStore,
  activeCanvas: ActiveCanvasContext | undefined,
  updater: (current: DesktopLayoutV1) => DesktopLayoutV1,
  nextPageIndex?: number,
): void {
  if (!activeCanvas) {
    store.updateLayout(updater)
    return
  }
  const current = readTargetCanvasLayout(store, activeCanvas)
  const next = updater(current)
  if (activeCanvas.onCommit) {
    activeCanvas.onCommit(next, nextPageIndex)
    return
  }
  const adaptiveStore = store as AdaptiveCommitCapableStore
  if (typeof adaptiveStore.commitAdaptiveLayout === 'function') {
    adaptiveStore.commitAdaptiveLayout(
      activeCanvas.canvas,
      next,
      activeCanvas.cols,
      activeCanvas.rows,
      nextPageIndex,
    )
    return
  }
  store.updateLayout(() => next, nextPageIndex)
}

/**
 * Sorts a page's items in visual reading order (top-to-bottom by row, then
 * left-to-right by column) rather than raw insertion order.
 */
export function sortItemsByVisualOrder(items: readonly DesktopItem[]): DesktopItem[] {
  return [...items].sort((a, b) => a.row - b.row || a.col - b.col)
}

/**
 * Builds keyboard/touch-friendly layout reorder items ("Move Earlier",
 * "Move Later", "Move to Previous Page", "Move to Next Page") for any
 * top-level desktop item (app, folder, or widget).
 *
 * Each action re-reads the live layout at execution time so stale open-time
 * coordinates can never corrupt Classic, Free, Split Widgets, or Split Apps.
 */
export function buildKeyboardMoveActions(params: {
  readonly itemId: string
  readonly store: MyDesktopStore
  readonly t: MyDesktopTranslateFn
  readonly activeCanvas?: ActiveCanvasContext
}): ContextMenuActionItem[] {
  const { itemId, store, t, activeCanvas } = params
  const layout = readTargetCanvasLayout(store, activeCanvas)
  const location = findItemLocation(layout, itemId)
  if (!location) return []

  const items: ContextMenuActionItem[] = []
  const sorted = sortItemsByVisualOrder(layout.pages[location.pageIndex]?.items ?? [])
  const visualIndex = sorted.findIndex((entry) => entry.itemId === itemId)

  if (visualIndex > 0) {
    items.push({
      kind: 'action',
      id: 'move-earlier',
      label: t('menu.moveEarlier'),
      onSelect: () => {
        const liveLayout = readTargetCanvasLayout(store, activeCanvas)
        const liveLoc = findItemLocation(liveLayout, itemId)
        if (!liveLoc) return
        const liveSorted = sortItemsByVisualOrder(liveLayout.pages[liveLoc.pageIndex]?.items ?? [])
        const liveIdx = liveSorted.findIndex((entry) => entry.itemId === itemId)
        const prev = liveIdx > 0 ? liveSorted[liveIdx - 1] : undefined
        if (!prev) return
        const { cols, rows } = readTargetCanvasGrid(store, activeCanvas)
        commitTargetCanvasLayout(store, activeCanvas, (cur) =>
          computeDragPreview(cur, liveLoc.item, liveLoc.pageIndex, prev.col, prev.row, cols, rows),
        )
      },
    })
  }

  if (visualIndex >= 0 && visualIndex < sorted.length - 1) {
    items.push({
      kind: 'action',
      id: 'move-later',
      label: t('menu.moveLater'),
      onSelect: () => {
        const liveLayout = readTargetCanvasLayout(store, activeCanvas)
        const liveLoc = findItemLocation(liveLayout, itemId)
        if (!liveLoc) return
        const liveSorted = sortItemsByVisualOrder(liveLayout.pages[liveLoc.pageIndex]?.items ?? [])
        const liveIdx = liveSorted.findIndex((entry) => entry.itemId === itemId)
        const next =
          liveIdx >= 0 && liveIdx < liveSorted.length - 1 ? liveSorted[liveIdx + 1] : undefined
        if (!next) return
        const { cols, rows } = readTargetCanvasGrid(store, activeCanvas)
        commitTargetCanvasLayout(store, activeCanvas, (cur) =>
          computeDragPreview(cur, liveLoc.item, liveLoc.pageIndex, next.col, next.row, cols, rows),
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
        const liveLayout = readTargetCanvasLayout(store, activeCanvas)
        const liveLoc = findItemLocation(liveLayout, itemId)
        if (!liveLoc || liveLoc.pageIndex <= 0) return
        const targetPage = liveLoc.pageIndex - 1
        const { cols, rows } = readTargetCanvasGrid(store, activeCanvas)
        commitTargetCanvasLayout(
          store,
          activeCanvas,
          (cur) => moveItemAcrossPages(cur, itemId, targetPage, undefined, cols, rows),
          targetPage,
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
        const liveLayout = readTargetCanvasLayout(store, activeCanvas)
        const liveLoc = findItemLocation(liveLayout, itemId)
        if (!liveLoc || liveLoc.pageIndex >= liveLayout.pages.length - 1) return
        const targetPage = liveLoc.pageIndex + 1
        const { cols, rows } = readTargetCanvasGrid(store, activeCanvas)
        commitTargetCanvasLayout(
          store,
          activeCanvas,
          (cur) => moveItemAcrossPages(cur, itemId, targetPage, undefined, cols, rows),
          targetPage,
        )
      },
    })
  }

  return items
}

/**
 * Builds keyboard-equivalent reorder actions ("Move Earlier" / "Move Later")
 * for an app inside an open folder.
 */
export function buildFolderChildMoveActions(params: {
  readonly folderId: string
  readonly appId: string
  readonly store: MyDesktopStore
  readonly t: MyDesktopTranslateFn
}): ContextMenuActionItem[] {
  const { folderId, appId, store, t } = params
  const layout = store.getSnapshot().layout
  const loc = findItemLocation(layout, folderId)
  if (!loc || loc.item.kind !== 'folder') return []
  const childIndex = loc.item.children.indexOf(appId)
  if (childIndex < 0) return []

  const items: ContextMenuActionItem[] = []
  if (childIndex > 0) {
    items.push({
      kind: 'action',
      id: 'folder-move-earlier',
      label: t('menu.moveEarlier'),
      onSelect: () => {
        const liveLoc = findItemLocation(store.getSnapshot().layout, folderId)
        if (!liveLoc || liveLoc.item.kind !== 'folder') return
        const liveIdx = liveLoc.item.children.indexOf(appId)
        if (liveIdx <= 0) return
        store.updateLayout((cur) => reorderFolderChildren(cur, folderId, liveIdx, liveIdx - 1))
      },
    })
  }
  if (childIndex < loc.item.children.length - 1) {
    items.push({
      kind: 'action',
      id: 'folder-move-later',
      label: t('menu.moveLater'),
      onSelect: () => {
        const liveLoc = findItemLocation(store.getSnapshot().layout, folderId)
        if (!liveLoc || liveLoc.item.kind !== 'folder') return
        const liveIdx = liveLoc.item.children.indexOf(appId)
        if (liveIdx < 0 || liveIdx >= liveLoc.item.children.length - 1) return
        store.updateLayout((cur) => reorderFolderChildren(cur, folderId, liveIdx, liveIdx + 1))
      },
    })
  }
  return items
}

/**
 * Finds the app tile element behind a context menu so focus can be restored
 * to it after a dialog (like IconCustomizeDialog) closes.
 */
export function findIconTileOpener(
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

export function buildAppContextMenuItems(params: {
  readonly app: DiscoveredApp
  readonly folderId?: string
  readonly store: MyDesktopStore
  readonly ctx: DshClientContext
  readonly iconOverrides: IconOverridesMap
  readonly t: MyDesktopTranslateFn
  readonly onCloseFolder: () => void
  readonly onCustomize: () => void
  readonly activeCanvas?: ActiveCanvasContext
}): ContextMenuActionItem[] {
  const { app, folderId, store, ctx, iconOverrides, t, onCloseFolder, onCustomize, activeCanvas } = params
  const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, iconOverrides)
  const items: ContextMenuActionItem[] = []

  if (app.category === 'A' && app.panelId) {
    items.push({
      kind: 'action',
      id: 'open-app',
      label: t('menu.openApp'),
      onSelect: () => {
        onCloseFolder()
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
        onCloseFolder()
        ctx.get('pluginNavigation')?.openBundle(app.packageName!)
      },
    })
  } else if (app.settingsSectionId) {
    items.push({
      kind: 'action',
      id: 'open-settings',
      label: t('menu.openSettings'),
      onSelect: () => {
        onCloseFolder()
        ctx.get('pluginNavigation')?.openItem(app.settingsSectionId!)
      },
    })
  }

  if (!folderId) {
    const layout = readTargetCanvasLayout(store, activeCanvas)
    const location = findItemLocation(layout, app.itemId)
    if (location && location.item.kind === 'app') {
      items.push(...buildKeyboardMoveActions({ itemId: app.itemId, store, t, activeCanvas }))

      const folders = layout.pages
        .flatMap((page) => sortItemsByVisualOrder(page.items))
        .filter(
          (item): item is FolderDesktopItem =>
            item.kind === 'folder' && !item.children.includes(app.itemId),
        )
      for (const folder of folders) {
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
  }

  if (folderId) {
    items.push(...buildFolderChildMoveActions({ folderId, appId: app.itemId, store, t }))
  }

  items.push({
    kind: 'action',
    id: 'customize',
    label: t('menu.customizeIcon'),
    onSelect: onCustomize,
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

  return items
}

export function buildFolderContextMenuItems(params: {
  readonly folder: FolderDesktopItem
  readonly point: { readonly clientX: number; readonly clientY: number }
  readonly store: MyDesktopStore
  readonly t: MyDesktopTranslateFn
  readonly onOpenFolder: (autoFocusRename: boolean) => void
  readonly activeCanvas?: ActiveCanvasContext
}): ContextMenuActionItem[] {
  const { folder, store, t, onOpenFolder, activeCanvas } = params
  const items: ContextMenuActionItem[] = [
    {
      kind: 'action',
      id: 'open-folder',
      label: t('menu.openFolder'),
      onSelect: () => onOpenFolder(false),
    },
    {
      kind: 'action',
      id: 'rename-folder',
      label: t('menu.renameFolder'),
      onSelect: () => onOpenFolder(true),
    },
    ...buildKeyboardMoveActions({ itemId: folder.itemId, store, t, activeCanvas }),
  ]
  return items
}
