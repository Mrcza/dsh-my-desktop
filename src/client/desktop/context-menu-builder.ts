/**
 * Context menu builders and visual-reading-order keyboard reorder actions
 * shared by desktop app icons, folders, and widgets.
 */
import type {
  DesktopItem,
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
 * Each action re-reads `store.getSnapshot().layout` live at execution time so
 * stale open-time coordinates can never corrupt the layout.
 */
export function buildKeyboardMoveActions(params: {
  readonly itemId: string
  readonly store: MyDesktopStore
  readonly t: MyDesktopTranslateFn
}): ContextMenuActionItem[] {
  const { itemId, store, t } = params
  const layout = store.getSnapshot().layout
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
        const snap = store.getSnapshot()
        const liveLoc = findItemLocation(snap.layout, itemId)
        if (!liveLoc) return
        const liveSorted = sortItemsByVisualOrder(snap.layout.pages[liveLoc.pageIndex]?.items ?? [])
        const liveIdx = liveSorted.findIndex((entry) => entry.itemId === itemId)
        const prev = liveIdx > 0 ? liveSorted[liveIdx - 1] : undefined
        if (!prev) return
        const maxCols = snap.maxColumns
        store.updateLayout((cur) =>
          computeDragPreview(
            cur,
            liveLoc.item,
            liveLoc.pageIndex,
            prev.col,
            prev.row,
            maxCols,
            getCanonicalGridRows(maxCols),
          ),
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
        const snap = store.getSnapshot()
        const liveLoc = findItemLocation(snap.layout, itemId)
        if (!liveLoc) return
        const liveSorted = sortItemsByVisualOrder(snap.layout.pages[liveLoc.pageIndex]?.items ?? [])
        const liveIdx = liveSorted.findIndex((entry) => entry.itemId === itemId)
        const next =
          liveIdx >= 0 && liveIdx < liveSorted.length - 1 ? liveSorted[liveIdx + 1] : undefined
        if (!next) return
        const maxCols = snap.maxColumns
        store.updateLayout((cur) =>
          computeDragPreview(
            cur,
            liveLoc.item,
            liveLoc.pageIndex,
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
        const snap = store.getSnapshot()
        const liveLoc = findItemLocation(snap.layout, itemId)
        if (!liveLoc || liveLoc.pageIndex <= 0) return
        const maxCols = snap.maxColumns
        store.updateLayout((cur) =>
          moveItemAcrossPages(
            cur,
            itemId,
            liveLoc.pageIndex - 1,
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
        const snap = store.getSnapshot()
        const liveLoc = findItemLocation(snap.layout, itemId)
        if (!liveLoc || liveLoc.pageIndex >= snap.layout.pages.length - 1) return
        const maxCols = snap.maxColumns
        store.updateLayout((cur) =>
          moveItemAcrossPages(
            cur,
            itemId,
            liveLoc.pageIndex + 1,
            undefined,
            maxCols,
            getCanonicalGridRows(maxCols),
          ),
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
}): ContextMenuActionItem[] {
  const { app, folderId, store, ctx, iconOverrides, t, onCloseFolder, onCustomize } = params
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
    const layout = store.getSnapshot().layout
    const location = findItemLocation(layout, app.itemId)
    if (location && location.item.kind === 'app') {
      items.push(...buildKeyboardMoveActions({ itemId: app.itemId, store, t }))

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
}): ContextMenuActionItem[] {
  const { folder, store, t, onOpenFolder } = params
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
    ...buildKeyboardMoveActions({ itemId: folder.itemId, store, t }),
  ]
  return items
}
