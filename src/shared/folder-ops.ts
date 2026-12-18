/**
 * Pure iPadOS-style folder state machine for `@local/dsh-my-desktop`.
 *
 * Enforces strict folder invariants:
 * - Only `app` items may merge into or reside inside folders (never folders or widgets).
 * - Folder children are deduplicated and ordered.
 * - Any folder reduced to 1 child auto-dissolves in-place into that single app;
 *   any folder reduced to 0 children is removed cleanly.
 */

import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
} from './types.ts'
import type {
  AppDesktopItem,
  DesktopItem,
  DesktopLayoutV1,
  DesktopPage,
  FolderDesktopItem,
} from './types.ts'
import {
  createPageId,
  findFirstFreeSlot,
  findItemLocation,
  placeItemWithReflow,
  pruneEmptyTrailingPages,
  sortItemsReadingOrder,
} from './grid-layout.ts'

const DEFAULT_FALLBACK_FOLDER_TITLE = 'New Folder'

let fallbackIdCounter = 0

function defaultUuid(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  fallbackIdCounter += 1
  return `lp-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}`
}

function normalizeFolderTitle(title: string, fallback: string): string {
  const trimmed = title.trim()
  if (trimmed.length > 0) return trimmed
  const trimmedFallback = fallback.trim()
  return trimmedFallback.length > 0 ? trimmedFallback : DEFAULT_FALLBACK_FOLDER_TITLE
}

function dedupeStrings(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value)
      result.push(value)
    }
  }
  return result
}

/**
 * Locate an app ID residing inside any folder across all desktop pages.
 *
 * @param layout - Desktop layout to inspect.
 * @param appId - App item ID to find.
 * @returns Page index, containing folder ID, and child index, or `null` if not in a folder.
 */
export function findAppInFolders(
  layout: DesktopLayoutV1,
  appId: string,
): { readonly pageIndex: number; readonly folderId: string; readonly childIndex: number } | null {
  for (let pageIndex = 0; pageIndex < layout.pages.length; pageIndex += 1) {
    const page = layout.pages[pageIndex]
    if (!page) continue
    for (const item of page.items) {
      if (item.kind !== 'folder') continue
      const childIndex = item.children.indexOf(appId)
      if (childIndex !== -1) {
        return { pageIndex, folderId: item.itemId, childIndex }
      }
    }
  }
  return null
}

/**
 * Determine whether dragging `draggedItemId` onto `targetItemId` is eligible
 * for a folder merge operation (used by UI hover preview before drop).
 *
 * @param layout - Current desktop layout.
 * @param draggedItemId - Dragged item ID (top-level item or app inside a folder).
 * @param targetItemId - Hovered top-level target item ID.
 * @returns `'create-folder'` for `app -> app`, `'add-to-folder'` for `app -> folder`, or `null` when disallowed.
 */
export function canMergeIntoTarget(
  layout: DesktopLayoutV1,
  draggedItemId: string,
  targetItemId: string,
): 'create-folder' | 'add-to-folder' | null {
  if (draggedItemId === targetItemId) return null

  const target = findItemLocation(layout, targetItemId)
  if (target === null) return null
  if (target.item.kind === 'widget') return null

  const draggedTop = findItemLocation(layout, draggedItemId)
  if (draggedTop !== null) {
    if (draggedTop.item.kind !== 'app') return null
  } else {
    const draggedInFolder = findAppInFolders(layout, draggedItemId)
    if (draggedInFolder === null) return null
    if (target.item.kind === 'folder' && draggedInFolder.folderId === target.item.itemId) {
      return null
    }
  }

  return target.item.kind === 'app' ? 'create-folder' : 'add-to-folder'
}

/**
 * Normalize all folders across every page:
 * - Deduplicate child IDs preserving order.
 * - Dissolve any folder with exactly 1 child in-place into an `AppDesktopItem`
 *   at the folder's exact `(col, row)`.
 * - Remove any folder with 0 children.
 * - Prune trailing empty pages.
 *
 * @param layout - Desktop layout to normalize.
 * @returns Normalized `DesktopLayoutV1`.
 */
export function dissolveSingleChildFolders(layout: DesktopLayoutV1): DesktopLayoutV1 {
  const pages: DesktopPage[] = layout.pages.map((page) => {
    const nextItems: DesktopItem[] = []
    for (const item of page.items) {
      if (item.kind !== 'folder') {
        nextItems.push(item)
        continue
      }
      const children = dedupeStrings(item.children)
      if (children.length === 0) {
        continue
      }
      if (children.length === 1) {
        const soleChildId = children[0]
        if (soleChildId !== undefined) {
          const dissolvedApp: AppDesktopItem = {
            kind: 'app',
            itemId: soleChildId,
            col: item.col,
            row: item.row,
          }
          nextItems.push(dissolvedApp)
        }
        continue
      }
      const normalizedFolder: FolderDesktopItem = {
        ...item,
        children,
      }
      nextItems.push(normalizedFolder)
    }
    return {
      id: page.id,
      items: nextItems,
    }
  })

  return pruneEmptyTrailingPages({ version: 1, pages })
}

/**
 * Merge two apps into a new folder located at `targetAppId`'s exact `(col, row)`
 * with `children: [targetAppId, draggedAppId]`.
 *
 * Rejects merging widgets, folders, self-merges, or unknown items by returning
 * `layout` unchanged. If `draggedAppId` originates inside another folder, it is
 * removed from that source folder and the source folder auto-dissolves if only
 * one child remains.
 *
 * @param layout - Current desktop layout.
 * @param draggedAppId - App ID being dragged onto the target.
 * @param targetAppId - Stationary top-level app ID receiving the drop.
 * @param defaultTitle - Initial folder title (defaults to `'New Folder'`).
 * @param uuidFn - Injectable ID generator for deterministic testing.
 * @returns Updated `DesktopLayoutV1`, or unchanged `layout` if rejected.
 */
export function mergeAppsIntoFolder(
  layout: DesktopLayoutV1,
  draggedAppId: string,
  targetAppId: string,
  defaultTitle: string = DEFAULT_FALLBACK_FOLDER_TITLE,
  uuidFn: () => string = defaultUuid,
): DesktopLayoutV1 {
  if (draggedAppId === targetAppId) return layout

  const targetLoc = findItemLocation(layout, targetAppId)
  if (targetLoc === null || targetLoc.item.kind !== 'app') return layout

  const draggedTopLoc = findItemLocation(layout, draggedAppId)
  let draggedFromFolderId: string | null = null

  if (draggedTopLoc !== null) {
    if (draggedTopLoc.item.kind !== 'app') return layout
  } else {
    const inFolder = findAppInFolders(layout, draggedAppId)
    if (inFolder === null) return layout
    draggedFromFolderId = inFolder.folderId
  }

  const newFolder: FolderDesktopItem = {
    kind: 'folder',
    itemId: `folder:${uuidFn()}`,
    title: normalizeFolderTitle(defaultTitle, DEFAULT_FALLBACK_FOLDER_TITLE),
    col: targetLoc.item.col,
    row: targetLoc.item.row,
    children: [targetAppId, draggedAppId],
  }

  const pages: DesktopPage[] = layout.pages.map((page, pageIndex) => {
    const nextItems: DesktopItem[] = []
    for (const item of page.items) {
      if (draggedTopLoc !== null && item.itemId === draggedAppId) {
        continue
      }
      if (pageIndex === targetLoc.pageIndex && item.itemId === targetAppId) {
        nextItems.push(newFolder)
        continue
      }
      if (
        draggedFromFolderId !== null &&
        item.kind === 'folder' &&
        item.itemId === draggedFromFolderId
      ) {
        nextItems.push({
          ...item,
          children: item.children.filter((childId) => childId !== draggedAppId),
        })
        continue
      }
      nextItems.push(item)
    }
    return { id: page.id, items: nextItems }
  })

  return dissolveSingleChildFolders({ version: 1, pages })
}

/**
 * Append an app to an existing folder's `children` (deduplicated), removing it
 * from its prior top-level desktop slot or source folder.
 *
 * Rejects widgets, folders, missing targets, or unknown dragged apps. If the
 * app was moved from another folder leaving 1 child behind, that source folder
 * auto-dissolves in-place.
 *
 * @param layout - Current desktop layout.
 * @param draggedAppId - App ID to add into the folder.
 * @param folderId - Destination folder ID.
 * @returns Updated `DesktopLayoutV1`, or unchanged `layout` if rejected/no-op.
 */
export function addAppToFolder(
  layout: DesktopLayoutV1,
  draggedAppId: string,
  folderId: string,
): DesktopLayoutV1 {
  if (draggedAppId === folderId) return layout

  const folderLoc = findItemLocation(layout, folderId)
  if (folderLoc === null || folderLoc.item.kind !== 'folder') return layout

  if (folderLoc.item.children.includes(draggedAppId)) {
    return layout
  }

  const draggedTopLoc = findItemLocation(layout, draggedAppId)
  let sourceFolderId: string | null = null

  if (draggedTopLoc !== null) {
    if (draggedTopLoc.item.kind !== 'app') return layout
  } else {
    const inFolder = findAppInFolders(layout, draggedAppId)
    if (inFolder === null) return layout
    sourceFolderId = inFolder.folderId
  }

  const pages: DesktopPage[] = layout.pages.map((page) => {
    const nextItems: DesktopItem[] = []
    for (const item of page.items) {
      if (draggedTopLoc !== null && item.itemId === draggedAppId) {
        continue
      }
      if (item.kind === 'folder' && item.itemId === folderId) {
        nextItems.push({
          ...item,
          children: dedupeStrings([...item.children, draggedAppId]),
        })
        continue
      }
      if (sourceFolderId !== null && item.kind === 'folder' && item.itemId === sourceFolderId) {
        nextItems.push({
          ...item,
          children: item.children.filter((childId) => childId !== draggedAppId),
        })
        continue
      }
      nextItems.push(item)
    }
    return { id: page.id, items: nextItems }
  })

  return dissolveSingleChildFolders({ version: 1, pages })
}

/**
 * Rename an existing folder, trimming whitespace and enforcing a non-empty fallback.
 *
 * @param layout - Current desktop layout.
 * @param folderId - Folder item ID.
 * @param newTitle - Proposed folder title.
 * @param fallbackTitle - Optional fallback used when `newTitle` trims to empty (defaults to current folder title).
 * @returns Updated `DesktopLayoutV1`, or unchanged `layout` if folder is missing.
 */
export function renameFolder(
  layout: DesktopLayoutV1,
  folderId: string,
  newTitle: string,
  fallbackTitle?: string,
): DesktopLayoutV1 {
  const located = findItemLocation(layout, folderId)
  if (located === null || located.item.kind !== 'folder') return layout

  const resolvedTitle = normalizeFolderTitle(
    newTitle,
    fallbackTitle !== undefined ? fallbackTitle : located.item.title,
  )
  if (resolvedTitle === located.item.title) return layout

  const pages: DesktopPage[] = layout.pages.map((page, pageIndex) => {
    if (pageIndex !== located.pageIndex) return page
    return {
      id: page.id,
      items: page.items.map((item) =>
        item.kind === 'folder' && item.itemId === folderId
          ? { ...item, title: resolvedTitle }
          : item,
      ),
    }
  })

  return { version: 1, pages }
}

/**
 * Reorder a child app within a folder from `fromIndex` to `toIndex`.
 *
 * @param layout - Current desktop layout.
 * @param folderId - Folder item ID.
 * @param fromIndex - Current 0-based index in `folder.children`.
 * @param toIndex - Target 0-based index in `folder.children`.
 * @returns Updated `DesktopLayoutV1`, or unchanged `layout` on invalid indices or no-op.
 */
export function reorderFolderChildren(
  layout: DesktopLayoutV1,
  folderId: string,
  fromIndex: number,
  toIndex: number,
): DesktopLayoutV1 {
  const located = findItemLocation(layout, folderId)
  if (located === null || located.item.kind !== 'folder') return layout
  const children = located.item.children
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= children.length ||
    toIndex >= children.length ||
    fromIndex === toIndex
  ) {
    return layout
  }

  const reordered = [...children]
  const [moved] = reordered.splice(fromIndex, 1)
  if (moved === undefined) return layout
  reordered.splice(toIndex, 0, moved)

  const pages: DesktopPage[] = layout.pages.map((page, pageIndex) => {
    if (pageIndex !== located.pageIndex) return page
    return {
      id: page.id,
      items: page.items.map((item) =>
        item.kind === 'folder' && item.itemId === folderId
          ? { ...item, children: reordered }
          : item,
      ),
    }
  })

  return { version: 1, pages }
}

/**
 * Optional explicit desktop drop destination when extracting an app from a folder.
 */
export interface FolderExtractDropTarget {
  readonly pageIndex: number
  readonly col: number
  readonly row: number
}

/**
 * Remove an app from a folder and place it back onto the desktop.
 *
 * - If `dropTarget` is supplied, places the extracted app at that coordinate
 *   with `placeItemWithReflow`.
 * - Otherwise places the app into the next free `1x1` slot on the folder's page
 *   (or subsequent/new page if that page is full).
 * - If the folder has 1 remaining child, it auto-dissolves in-place into that
 *   app at the folder's `(col, row)`; if 0 remain, the folder is removed.
 *
 * @param layout - Current desktop layout.
 * @param folderId - Source folder item ID.
 * @param appId - Child app ID to extract.
 * @param dropTarget - Optional explicit drop coordinates.
 * @param cols - Grid column count (defaults to `5`).
 * @param rows - Grid row count (defaults to `4`).
 * @returns Updated `DesktopLayoutV1`, or unchanged `layout` if folder or child is missing.
 */
export function extractAppFromFolder(
  layout: DesktopLayoutV1,
  folderId: string,
  appId: string,
  dropTarget?: FolderExtractDropTarget,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  const located = findItemLocation(layout, folderId)
  if (located === null || located.item.kind !== 'folder') return layout
  if (!located.item.children.includes(appId)) return layout

  const folder = located.item
  const remaining = folder.children.filter((id) => id !== appId)

  const pagesAfterRemoval: DesktopPage[] = layout.pages.map((page, pageIndex) => {
    if (pageIndex !== located.pageIndex) {
      return { id: page.id, items: [...page.items] }
    }
    const nextItems: DesktopItem[] = []
    for (const item of page.items) {
      if (item.itemId !== folderId) {
        nextItems.push(item)
        continue
      }
      if (remaining.length === 1) {
        const soleChildId = remaining[0]
        if (soleChildId !== undefined) {
          nextItems.push({
            kind: 'app',
            itemId: soleChildId,
            col: folder.col,
            row: folder.row,
          })
        }
      } else if (remaining.length >= 2) {
        nextItems.push({
          ...folder,
          children: remaining,
        })
      }
    }
    return { id: page.id, items: nextItems }
  })

  const extractedApp: AppDesktopItem = {
    kind: 'app',
    itemId: appId,
    col: folder.col,
    row: folder.row,
  }

  if (dropTarget !== undefined) {
    const placed = placeItemWithReflow(
      { version: 1, pages: pagesAfterRemoval },
      dropTarget.pageIndex,
      extractedApp,
      dropTarget.col,
      dropTarget.row,
      cols,
      rows,
    )
    return pruneEmptyTrailingPages(placed)
  }

  const samePage = pagesAfterRemoval[located.pageIndex]
  const span = { cols: 1, rows: 1 } as const

  if (samePage) {
    const slot =
      findFirstFreeSlot(samePage.items, span, cols, rows, undefined, {
        col: folder.col,
        row: folder.row,
      }) ?? findFirstFreeSlot(samePage.items, span, cols, rows)

    if (slot !== null) {
      pagesAfterRemoval[located.pageIndex] = {
        id: samePage.id,
        items: sortItemsReadingOrder([
          ...samePage.items,
          { ...extractedApp, col: slot.col, row: slot.row },
        ]),
      }
      return pruneEmptyTrailingPages({ version: 1, pages: pagesAfterRemoval })
    }
  }

  for (let idx = located.pageIndex + 1; idx < pagesAfterRemoval.length; idx += 1) {
    const page = pagesAfterRemoval[idx]
    if (!page) continue
    const slot = findFirstFreeSlot(page.items, span, cols, rows)
    if (slot !== null) {
      pagesAfterRemoval[idx] = {
        id: page.id,
        items: sortItemsReadingOrder([
          ...page.items,
          { ...extractedApp, col: slot.col, row: slot.row },
        ]),
      }
      return pruneEmptyTrailingPages({ version: 1, pages: pagesAfterRemoval })
    }
  }

  pagesAfterRemoval.push({
    id: createPageId(pagesAfterRemoval),
    items: [{ ...extractedApp, col: 0, row: 0 }],
  })
  return pruneEmptyTrailingPages({ version: 1, pages: pagesAfterRemoval })
}
