/**
 * Dual-write reactive store for `dsh-my-desktop`.
 *
 * Persistence architecture:
 * - Warm start: synchronous read from `localStorage['dsh.my-desktop.cache.v1']`
 *   so the desktop renders immediately with zero white flash.
 * - Authoritative sync: subscribes to `ctx.configForms.get('dsh-my-desktop')`
 *   with a `pendingWrites` + `dirtyFields` echo guard so a 250ms debounced write
 *   or in-flight Host echo NEVER snaps an actively dragged icon back.
 * - Atomic batch writes: coalesces rapid changes over 250ms and writes dirty
 *   fields atomically via `form.mutate(...)` (falling back to `form.set(...)`).
 */
import { useSyncExternalStore } from 'react'
import {
  MY_DESKTOP_CACHE_KEY,
  MY_DESKTOP_NAMESPACE,
  type AdaptiveCanvasKey,
  type BackgroundConfig,
  type BigScreenArrangement,
  type DesktopItem,
  type DesktopLayoutV1,
  type DiscoveredApp,
  type DisplayMode,
  type DisplacedShortcutRecord,
  type IconOverride,
  type IconOverridesMap,
  type LayoutRecoveryState,
  type MaxGridColumns,
  type MyDesktopConfigSnapshot,
  type MyDesktopHostConfig,
  type MyDesktopPreferencesV1,
  type ProfileImportOptions,
  type ProfileImportResult,
  type SaveConflictState,
  type SplitZoneOrder,
  type VisibilityConfig,
  type WidgetConfigMap,
  type WidgetDesktopItem,
  type WidgetSize,
} from '../../shared/types.ts'
import {
  DEFAULT_BACKGROUND_CONFIG,
  areLayoutsEqual,
  commitAdaptiveCanvasEdit,
  compactAdaptiveLayouts,
  compactLayout as compactLayoutInGrid,
  createDefaultSnapshot,
  findAppInFolders,
  findItemLocation,
  getCanonicalGridRows,
  parseHostConfigResult,
  parseProfileImport,
  parseWarmCacheJson,
  placeItemInFirstFreeSlot,
  placeItemWithReflow,
  pruneEmptyTrailingPages,
  pruneMissingWidgets as pruneMissingWidgetsInLayout,
  reconcileDeletedWallpaperReferences,
  reconcileLayout,
  removeItemFromLayout,
  resetLayoutToDefault,
  resizeWidget as resizeWidgetInLayout,
  restoreItemToAdaptive,
  sanitizeBackgroundConfig,
  sanitizeMaxColumns,
  sanitizePreferences,
  sanitizeWidgetConfig,
  serializeProfileExport,
  serializeSnapshotToHostConfig,
  serializeWarmCache,
  syncAdaptiveOverlaysWithCanonical,
  syncWidgetAddedToAdaptive,
  syncWidgetResizedInAdaptive,
  withAdaptiveLayouts,
  type WallpaperDeletionFallback,
} from '../../shared/index.ts'
import type {
  DshClientContext,
  DshConfigFormHandle,
  DshSettingsPathOp,
} from '../dsh-types.ts'

const DEBOUNCE_MS = 250
const DEFAULT_TOAST_MS = 4500

export interface MyDesktopToastMessage {
  readonly id: number
  readonly text: string
  readonly tone?: 'neutral' | 'success' | 'danger'
  readonly undoLabel?: string
  readonly onUndo?: () => void
}

export interface MyDesktopStoreState {
  readonly openOnStartup: boolean
  readonly maxColumns: MaxGridColumns
  readonly autoAlign: boolean
  readonly layout: DesktopLayoutV1
  readonly background: BackgroundConfig
  readonly preferences: MyDesktopPreferencesV1
  readonly iconOverrides: IconOverridesMap
  readonly visibility: VisibilityConfig
  readonly displacedShortcuts: readonly DisplacedShortcutRecord[]
  readonly activePageIndex: number
  readonly hydrated: boolean
  readonly configWritable: boolean
  readonly saveError: boolean
  readonly saveConflict: SaveConflictState | null
  readonly layoutRecovery: LayoutRecoveryState | null
  readonly wallpaperMissing: boolean
  readonly toast: MyDesktopToastMessage | null
}

export interface ReconcileOptions {
  /** Only prune missing items & persist once Host Config, `listBundles`, and client modules have settled. */
  readonly allowPruneAndPersist?: boolean
  /** Allow pruning authoritatively missing/disabled `bundle:*` items and explicitly hidden items once `listBundles` is ready, while preserving unresolved `panel:*` items until client modules settle. */
  readonly allowPruneBundles?: boolean
  /** Allow persisting newly appended apps when bundle discovery is in a stable non-pruning terminal state. */
  readonly allowPersistAdditions?: boolean
  readonly registeredWidgetIds?: ReadonlySet<string>
}

export interface MyDesktopStore {
  getSnapshot(): MyDesktopStoreState
  subscribe(listener: () => void): () => void
  dispose(): void
  reloadFromHost(): void
  overwriteHostWithLocal(): void
  retrySave(): Promise<boolean>
  confirmResetLayoutRecovery(apps: readonly DiscoveredApp[]): void

  setActivePageIndex(index: number): void
  setWallpaperMissing(missing: boolean): void
  showToast(toast: Omit<MyDesktopToastMessage, 'id'>, durationMs?: number): void
  dismissToast(): void

  setOpenOnStartup(value: boolean): void
  setMaxColumns(value: MaxGridColumns): void
  setAutoAlign(value: boolean): void
  setDisplayMode(mode: DisplayMode): void
  setBigScreenArrangement(arrangement: BigScreenArrangement): void
  setSplitZoneOrder(order: SplitZoneOrder): void
  setDisplayLayoutPreset(mode: DisplayMode, arrangement?: BigScreenArrangement): void
  commitAdaptiveLayout(
    canvas: AdaptiveCanvasKey,
    nextCanvasLayout: DesktopLayoutV1,
    baseCols: number,
    baseRows: number,
    nextPageIndex?: number,
  ): void
  setLayout(nextLayout: DesktopLayoutV1, nextPageIndex?: number): void
  updateLayout(
    updater: (current: DesktopLayoutV1) => DesktopLayoutV1,
    nextPageIndex?: number,
  ): void
  reconcileWithApps(apps: readonly DiscoveredApp[], options?: ReconcileOptions): void
  resetLayout(apps: readonly DiscoveredApp[]): boolean

  hideApp(
    itemId: string,
    undoLabel: string,
    hiddenText: string,
    options?: { readonly defaultVisible?: boolean },
  ): void
  setAppsVisible(apps: readonly DiscoveredApp[], shown: boolean): void
  setIconOverride(itemId: string, override: IconOverride | null): void
  addWidget(
    widgetId: string,
    size: WidgetSize,
    pageIndex?: number,
    config?: WidgetConfigMap,
    adaptiveTarget?: {
      readonly canvas: AdaptiveCanvasKey
      readonly cols: number
      readonly rows: number
    },
  ): string
  resizeWidget(itemId: string, newSize: WidgetSize): void
  updateWidgetConfig(
    itemId: string,
    patch: Readonly<Record<string, string | number | boolean | null | undefined>>,
  ): void
  removeWidget(itemId: string, undoLabel: string, removedText: string): void
  pruneMissingWidgets(registeredWidgetIds: ReadonlySet<string> | readonly string[]): number

  updateBackground(patch: Partial<BackgroundConfig>): void
  updatePreferences(
    updater:
      | Partial<MyDesktopPreferencesV1>
      | ((current: MyDesktopPreferencesV1) => MyDesktopPreferencesV1),
  ): void
  setWallpaperPairEnabled(enabled: boolean): void
  updatePairedBackground(scheme: 'light' | 'dark', patch: Partial<BackgroundConfig>): void
  reconcileDeletedWallpaper(
    deletedWallpaperId: string,
    fallback: WallpaperDeletionFallback | null,
  ): void
  setDisplacedShortcuts(records: readonly DisplacedShortcutRecord[]): Promise<boolean>
  exportProfileJson(): string
  importProfile(rawJson: string, options?: ProfileImportOptions): ProfileImportResult
}

interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage
  } catch (_err: unknown) {
    // Restricted storage contexts (e.g. privacy sandbox) safely run memory-only.
    return null
  }
}

function readWarmSnapshot(storage: StorageLike | null): MyDesktopConfigSnapshot {
  if (!storage) return createDefaultSnapshot()
  try {
    const raw = storage.getItem(MY_DESKTOP_CACHE_KEY)
    const parsed = parseWarmCacheJson(raw)
    return parsed ? parsed.snapshot : createDefaultSnapshot()
  } catch (_err: unknown) {
    // Ignore storage read errors and start cleanly with defaults.
    return createDefaultSnapshot()
  }
}

function writeWarmSnapshot(storage: StorageLike | null, snapshot: MyDesktopConfigSnapshot): void {
  if (!storage) return
  try {
    storage.setItem(MY_DESKTOP_CACHE_KEY, serializeWarmCache(snapshot))
  } catch (_err: unknown) {
    // Swallow quota or private-mode errors so UI stays responsive.
  }
}

function generateInstanceUuid(): string {
  const cryptoApi = (globalThis as { readonly crypto?: { randomUUID?: () => string } }).crypto
  if (typeof cryptoApi?.randomUUID === 'function') {
    return cryptoApi.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function extractConfigSnapshot(state: MyDesktopStoreState): MyDesktopConfigSnapshot {
  return {
    openOnStartup: state.openOnStartup,
    maxColumns: state.maxColumns,
    autoAlign: state.autoAlign,
    layout: state.layout,
    background: state.background,
    preferences: state.preferences,
    iconOverrides: state.iconOverrides,
    visibility: state.visibility,
    displacedShortcuts: state.displacedShortcuts,
  }
}

function clampPageIndex(index: number, layout: DesktopLayoutV1): number {
  const maxPage = Math.max(0, layout.pages.length - 1)
  if (!Number.isFinite(index)) return 0
  return Math.max(0, Math.min(Math.floor(index), maxPage))
}

function removeAppEverywhere(layout: DesktopLayoutV1, itemId: string): DesktopLayoutV1 {
  const pagesWithoutApp = layout.pages.map((page) => ({
    id: page.id,
    items: page.items.flatMap((item) => {
      if (item.kind === 'app' && item.itemId === itemId) return []
      if (item.kind === 'folder' && item.children.includes(itemId)) {
        const remaining = item.children.filter((cid) => cid !== itemId)
        if (remaining.length === 0) return []
        if (remaining.length === 1 && remaining[0] !== undefined) {
          return [
            {
              kind: 'app' as const,
              itemId: remaining[0],
              col: item.col,
              row: item.row,
            },
          ]
        }
        return [{ ...item, children: remaining }]
      }
      return [item]
    }),
  }))
  return pruneEmptyTrailingPages({
    version: 1,
    pages: pagesWithoutApp.length > 0 ? pagesWithoutApp : layout.pages,
  })
}

function dedupeAppIds(values: readonly string[]): string[] {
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

function isAppPresentAnywhere(layout: DesktopLayoutV1, itemId: string): boolean {
  return findItemLocation(layout, itemId) !== null || findAppInFolders(layout, itemId) !== null
}

/**
 * Strip every occurrence of the given app IDs from top-level slots and folder
 * children while keeping unrelated items/pages and the surviving child order
 * intact. A folder reduced to one child dissolves in place; an emptied folder
 * is removed. Children of `keepInFolderId` are never removed (only
 * de-duplicated) so a still-present original folder can be restored in place.
 */
function stripAppOccurrences(
  layout: DesktopLayoutV1,
  appIds: ReadonlySet<string>,
  keepInFolderId?: string,
): DesktopLayoutV1 {
  const pages = layout.pages.map((page) => {
    const items: DesktopItem[] = []
    for (const item of page.items) {
      if (item.kind === 'app') {
        if (!appIds.has(item.itemId)) items.push(item)
        continue
      }
      if (item.kind === 'folder') {
        if (item.itemId === keepInFolderId) {
          items.push({ ...item, children: dedupeAppIds(item.children) })
          continue
        }
        const children = dedupeAppIds(item.children.filter((childId) => !appIds.has(childId)))
        if (children.length === 0) continue
        if (children.length === 1) {
          const soleChildId = children[0]
          if (soleChildId !== undefined) {
            items.push({
              kind: 'app',
              itemId: soleChildId,
              col: item.col,
              row: item.row,
            })
          }
          continue
        }
        items.push({ ...item, children })
        continue
      }
      items.push(item)
    }
    return { id: page.id, items }
  })
  return pruneEmptyTrailingPages({ version: 1, pages })
}

function findContainingTopLevelItem(
  layout: DesktopLayoutV1,
  itemId: string,
): { readonly pageIndex: number; readonly item: DesktopLayoutV1['pages'][number]['items'][number] } | null {
  for (let pageIndex = 0; pageIndex < layout.pages.length; pageIndex += 1) {
    const page = layout.pages[pageIndex]
    if (!page) continue
    for (const item of page.items) {
      if (item.kind === 'app' && item.itemId === itemId) return { pageIndex, item }
      if (item.kind === 'folder' && item.children.includes(itemId)) return { pageIndex, item }
    }
  }
  return null
}

/**
 * Reinsert a hidden app without reverting unrelated edits made during the
 * toast window: restore its original top-level app/folder, or reinsert it
 * into a still-present folder at its previous index.
 */
function restoreHiddenAppLayout(
  current: DesktopLayoutV1,
  previous: DesktopLayoutV1,
  itemId: string,
  currentlyHiddenIds: ReadonlySet<string> = new Set(),
  cols?: number,
  rows: number = getCanonicalGridRows(cols),
): DesktopLayoutV1 {
  const containing = findContainingTopLevelItem(previous, itemId)
  if (!containing) return current

  if (containing.item.kind === 'app') {
    if (isAppPresentAnywhere(current, containing.item.itemId)) return current
    return placeItemWithReflow(
      current,
      containing.pageIndex,
      containing.item,
      containing.item.col,
      containing.item.row,
      cols,
      rows,
    )
  }
  if (containing.item.kind !== 'folder') return current

  const prevFolder = containing.item
  const currentFolderLoc = findItemLocation(current, prevFolder.itemId)
  if (currentFolderLoc && currentFolderLoc.item.kind === 'folder') {
    // The original folder still exists: keep its surviving children in order,
    // remove only stale copies of the restored app elsewhere, then insert the
    // restored app back at its previous index.
    const cleaned = stripAppOccurrences(current, new Set([itemId]), prevFolder.itemId)
    const cleanedFolderLoc = findItemLocation(cleaned, prevFolder.itemId)
    if (!cleanedFolderLoc || cleanedFolderLoc.item.kind !== 'folder') return cleaned
    if (cleanedFolderLoc.item.children.includes(itemId)) return cleaned
    const prevIndex = prevFolder.children.indexOf(itemId)
    const children = [...cleanedFolderLoc.item.children]
    const insertAt =
      prevIndex >= 0 ? Math.min(prevIndex, children.length) : children.length
    children.splice(insertAt, 0, itemId)
    return {
      version: 1,
      pages: cleaned.pages.map((page, pageIndex) =>
        pageIndex === cleanedFolderLoc.pageIndex
          ? {
              ...page,
              items: page.items.map((item, itemIndex) =>
                itemIndex === cleanedFolderLoc.itemIndex
                  ? { ...cleanedFolderLoc.item, children }
                  : item,
              ),
            }
          : page,
      ),
    }
  }

  // The folder dissolved when its remaining child became a top-level app.
  // Only include siblings that are not currently hidden and still exist on the
  // desktop so Undo never resurrects an already-hidden sibling as a ghost item.
  const survivingChildren = dedupeAppIds(prevFolder.children).filter(
    (childId) =>
      childId === itemId ||
      (!currentlyHiddenIds.has(childId) && isAppPresentAnywhere(current, childId)),
  )
  if (survivingChildren.length <= 1) {
    if (isAppPresentAnywhere(current, itemId)) return current
    return pruneEmptyTrailingPages(
      placeItemWithReflow(
        current,
        containing.pageIndex,
        { kind: 'app', itemId, col: prevFolder.col, row: prevFolder.row },
        prevFolder.col,
        prevFolder.row,
        cols,
        rows,
      ),
    )
  }

  const cleaned = stripAppOccurrences(current, new Set(survivingChildren))
  return pruneEmptyTrailingPages(
    placeItemWithReflow(
      cleaned,
      containing.pageIndex,
      { ...prevFolder, children: survivingChildren },
      prevFolder.col,
      prevFolder.row,
      cols,
      rows,
    ),
  )
}

function hostConfigsEqual(a: MyDesktopHostConfig, b: MyDesktopHostConfig): boolean {
  return (
    a.openOnStartup === b.openOnStartup &&
    a.maxColumns === b.maxColumns &&
    a.autoAlign === b.autoAlign &&
    a.layoutJson === b.layoutJson &&
    a.backgroundJson === b.backgroundJson &&
    a.preferencesJson === b.preferencesJson &&
    a.iconOverridesJson === b.iconOverridesJson &&
    a.visibilityJson === b.visibilityJson &&
    a.displacedShortcutsJson === b.displacedShortcutsJson
  )
}

/**
 * Create the singleton MyDesktop dual-write store bound to DSH's `configForms`.
 */
export function createMyDesktopStore(
  ctx: DshClientContext,
  options?: {
    readonly storage?: StorageLike | null
    readonly debounceMs?: number
  },
): MyDesktopStore {
  const storage = options?.storage !== undefined ? options.storage : getBrowserStorage()
  const debounceMs = options?.debounceMs ?? DEBOUNCE_MS
  const form: DshConfigFormHandle<MyDesktopHostConfig> | undefined =
    ctx.configForms?.get<MyDesktopHostConfig>(MY_DESKTOP_NAMESPACE)

  const warm = readWarmSnapshot(storage)
  let state: MyDesktopStoreState = {
    ...warm,
    activePageIndex: 0,
    hydrated: false,
    configWritable: false,
    saveError: false,
    saveConflict: null,
    layoutRecovery: null,
    wallpaperMissing: false,
    toast: null,
  }

  const listeners = new Set<() => void>()
  const dirtyFields = new Set<keyof MyDesktopHostConfig>()
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let toastTimer: ReturnType<typeof setTimeout> | null = null
  let baseRevision: number | undefined = undefined
  let editGeneration = 0
  let lastRetryGeneration = 0
  let pendingWrites = 0
  let inFlightFlushPromise: Promise<boolean> | null = null
  let flushImmediateQueued = false
  let finalFlushPending = false
  let finalFlushAttemptedGeneration = -1
  let toastSeq = 0
  let disposed = false

  const emit = (): void => {
    for (const listener of [...listeners]) {
      listener()
    }
  }

  const setState = (patch: Partial<MyDesktopStoreState>): void => {
    state = { ...state, ...patch }
    emit()
  }

  const flushDirtyFields = async (opts?: { readonly finalFlush?: boolean }): Promise<boolean> => {
    const isFinalFlush = opts?.finalFlush === true
    if (!form || dirtyFields.size === 0) return true
    if (disposed && !isFinalFlush) return false
    if (state.saveConflict !== null) return false
    // Single-flight queue: coalesce concurrent flushes so out-of-order writes cannot clobber newer edits.
    if (pendingWrites > 0) {
      if (isFinalFlush) {
        finalFlushPending = true
      } else {
        flushImmediateQueued = true
      }
      return inFlightFlushPromise ?? Promise.resolve(false)
    }

    const fieldsToWrite = [...dirtyFields]
    dirtyFields.clear()

    const writeGeneration = editGeneration
    const expectedRevision = baseRevision
    if (isFinalFlush) {
      finalFlushAttemptedGeneration = writeGeneration
    }

    const serialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state))
    const preWriteHostSnap = form.getSnapshot()
    pendingWrites += 1
    let accepted = true
    let detectedConflict = false
    const runWrite = (async (): Promise<boolean> => {
      try {
        if (typeof form.mutate === 'function') {
          const ops: DshSettingsPathOp[] = fieldsToWrite.map((field) => ({
            op: 'set',
            path: [field],
            value: serialized[field],
          }))
          const ok =
            expectedRevision !== undefined
              ? await form.mutate(ops, expectedRevision)
              : await form.mutate(ops)
          accepted = ok !== false
        } else if (
          expectedRevision !== undefined &&
          preWriteHostSnap.revision !== undefined &&
          preWriteHostSnap.revision !== expectedRevision
        ) {
          accepted = false
          detectedConflict = true
        } else {
          for (const field of fieldsToWrite) {
            const ok = await form.set(field, serialized[field])
            if (ok === false) accepted = false
          }
        }
      } catch (_err: unknown) {
        // Transport/host failure keeps optimistic local state and surfaces non-blocking indicator.
        accepted = false
      } finally {
        pendingWrites = Math.max(0, pendingWrites - 1)
        inFlightFlushPromise = null
        const runImmediate = flushImmediateQueued
        flushImmediateQueued = false
        const postWriteHostSnap = form.getSnapshot()

        if (accepted) {
          if (postWriteHostSnap.revision !== undefined) {
            baseRevision = postWriteHostSnap.revision
          }
          if (!disposed) {
            if (state.saveError || state.saveConflict !== null) {
              setState({ saveError: false, saveConflict: null })
            }
            if (dirtyFields.size > 0) {
              if (runImmediate) {
                void flushDirtyFields()
              } else {
                scheduleFlush()
              }
            } else if (pendingWrites === 0 && postWriteHostSnap !== preWriteHostSnap) {
              // Only adopt if the Host actually published a newer snapshot during the write;
              // reading back an unchanged pre-write snapshot would roll back the just-saved edit.
              adoptFromHost()
            }
          } else if (
            finalFlushPending &&
            dirtyFields.size > 0 &&
            finalFlushAttemptedGeneration !== editGeneration
          ) {
            finalFlushPending = false
            void flushDirtyFields({ finalFlush: true })
          }
        } else {
          // Keep the optimistic local state and requeue the failed fields so
          // stale Host echoes cannot roll the user's change back.
          for (const field of fieldsToWrite) {
            dirtyFields.add(field)
          }
          const hostRev = postWriteHostSnap.revision
          const isRevisionConflict =
            detectedConflict ||
            (expectedRevision !== undefined && hostRev !== undefined && hostRev !== expectedRevision)

          if (isRevisionConflict) {
            if (!disposed) {
              setState({
                saveError: false,
                saveConflict: {
                  baseRevision: expectedRevision,
                  hostRevision: hostRev,
                  fields: [...dirtyFields],
                },
              })
            }
          } else {
            const hasNewerEdits = editGeneration > writeGeneration
            if (!disposed) {
              if (!state.saveError || state.saveConflict !== null) {
                setState({ saveError: true, saveConflict: null })
              }
              // If a newer edit arrived while this write failed, automatically attempt one
              // merged retry; otherwise stop here to avoid an infinite tight retry loop.
              if (hasNewerEdits && lastRetryGeneration < editGeneration) {
                lastRetryGeneration = editGeneration
                if (runImmediate) {
                  void flushDirtyFields()
                } else {
                  scheduleFlush()
                }
              }
            } else if (
              finalFlushPending &&
              dirtyFields.size > 0 &&
              finalFlushAttemptedGeneration !== editGeneration
            ) {
              finalFlushPending = false
              void flushDirtyFields({ finalFlush: true })
            }
          }
        }
      }
      return accepted
    })()
    inFlightFlushPromise = runWrite
    return runWrite
  }

  const flushDirtyFieldsAndWait = async (): Promise<boolean> => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    if (!form) return false
    while (inFlightFlushPromise !== null) {
      await inFlightFlushPromise
    }
    if (disposed || state.saveConflict !== null) return false
    if (dirtyFields.size === 0) return true
    const ok = await flushDirtyFields()
    while (inFlightFlushPromise !== null) {
      const followUpOk = await inFlightFlushPromise
      if (!followUpOk) return false
    }
    return ok && !dirtyFields.has('displacedShortcutsJson')
  }

  const scheduleFlush = (): void => {
    if (disposed || !form || state.saveConflict !== null) return
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
    }
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      void flushDirtyFields()
    }, debounceMs)
  }

  const flushNow = (finalFlush = false): void => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    if (dirtyFields.size > 0 && state.saveConflict === null) {
      void flushDirtyFields({ finalFlush })
    }
  }

  const commitLocalChange = (
    patch: Partial<MyDesktopStoreState>,
    changedFields: readonly (keyof MyDesktopHostConfig)[],
    options?: { readonly clearLayoutRecovery?: boolean },
  ): void => {
    const isLayoutRecoveryActive =
      state.layoutRecovery !== null && options?.clearLayoutRecovery !== true
    const allowedFields = isLayoutRecoveryActive
      ? changedFields.filter((field) => field !== 'layoutJson')
      : changedFields
    const effectivePatch: Partial<MyDesktopStoreState> = isLayoutRecoveryActive
      ? (() => {
          const { layout: _blockedLayout, ...rest } = patch
          return rest
        })()
      : patch

    if (isLayoutRecoveryActive && changedFields.includes('layoutJson') && allowedFields.length === 0) {
      return
    }

    const prevSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state))
    const nextLayout = effectivePatch.layout ?? state.layout
    const nextPageIndex =
      effectivePatch.activePageIndex !== undefined
        ? clampPageIndex(effectivePatch.activePageIndex, nextLayout)
        : clampPageIndex(state.activePageIndex, nextLayout)

    const nextState: MyDesktopStoreState = {
      ...state,
      ...effectivePatch,
      activePageIndex: nextPageIndex,
    }
    const nextSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(nextState))
    const effectiveChangedFields = allowedFields.filter(
      (field) =>
        prevSerialized[field] !== nextSerialized[field] ||
        (field === 'layoutJson' && options?.clearLayoutRecovery === true),
    )
    const uiStateChanged =
      nextState.activePageIndex !== state.activePageIndex ||
      nextState.wallpaperMissing !== state.wallpaperMissing ||
      nextState.layoutRecovery !== state.layoutRecovery

    if (effectiveChangedFields.length === 0 && !uiStateChanged) {
      return
    }

    state = nextState
    if (effectiveChangedFields.length > 0) {
      editGeneration += 1
      if (state.layoutRecovery === null) {
        writeWarmSnapshot(storage, extractConfigSnapshot(state))
      }
      for (const field of effectiveChangedFields) {
        dirtyFields.add(field)
      }
      if (state.saveConflict !== null) {
        state = {
          ...state,
          saveConflict: {
            ...state.saveConflict,
            fields: [...dirtyFields],
          },
        }
      }
    }
    emit()
    if (effectiveChangedFields.length > 0 && state.saveConflict === null) {
      scheduleFlush()
    }
  }

  const adoptFromHost = (forceAdopt = false): void => {
    if (disposed || !form) return
    const snap = form.getSnapshot()
    const nextHydrated = snap.status !== 'loading'
    const nextWritable = snap.writable

    // Never clobber in-flight local edits, active debounced writes, or unresolved conflicts.
    if (!forceAdopt && (pendingWrites > 0 || dirtyFields.size > 0 || state.saveConflict !== null)) {
      if (state.hydrated !== nextHydrated || state.configWritable !== nextWritable) {
        setState({ hydrated: nextHydrated, configWritable: nextWritable })
      }
      return
    }

    if (snap.status !== 'ready' || snap.value === undefined) {
      if (state.hydrated !== nextHydrated || state.configWritable !== nextWritable) {
        setState({ hydrated: nextHydrated, configWritable: nextWritable })
      }
      return
    }

    baseRevision = snap.revision
    const parsedResult = parseHostConfigResult(snap.value)
    const parsedHost = parsedResult.snapshot
    const nextLayoutRecovery = parsedResult.layoutRecovery

    if (nextLayoutRecovery !== null) {
      const recoveryChanged =
        state.layoutRecovery?.status !== nextLayoutRecovery.status ||
        state.layoutRecovery?.rawLayoutJson !== nextLayoutRecovery.rawLayoutJson ||
        state.layoutRecovery?.detectedVersion !== nextLayoutRecovery.detectedVersion
      const currentSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state))
      const incomingSerialized = serializeSnapshotToHostConfig(parsedHost)
      if (
        !forceAdopt &&
        !recoveryChanged &&
        hostConfigsEqual(currentSerialized, incomingSerialized) &&
        state.hydrated === nextHydrated &&
        state.configWritable === nextWritable
      ) {
        return
      }
      state = {
        ...state,
        ...parsedHost,
        activePageIndex: 0,
        hydrated: nextHydrated,
        configWritable: nextWritable,
        saveConflict: null,
        saveError: false,
        layoutRecovery: nextLayoutRecovery,
      }
      emit()
      return
    }

    const currentSerialized = serializeSnapshotToHostConfig(extractConfigSnapshot(state))
    const incomingSerialized = serializeSnapshotToHostConfig(parsedHost)

    if (!forceAdopt && state.layoutRecovery === null && hostConfigsEqual(currentSerialized, incomingSerialized)) {
      if (state.hydrated !== nextHydrated || state.configWritable !== nextWritable) {
        setState({ hydrated: nextHydrated, configWritable: nextWritable })
      }
      return
    }

    const wallpaperChanged =
      parsedHost.background.imageVersion !== state.background.imageVersion ||
      parsedHost.background.mode !== state.background.mode ||
      parsedHost.background.wallpaperId !== state.background.wallpaperId ||
      parsedHost.preferences.wallpaperPair.enabled !== state.preferences.wallpaperPair.enabled ||
      parsedHost.preferences.wallpaperPair.light.wallpaperId !==
        state.preferences.wallpaperPair.light.wallpaperId ||
      parsedHost.preferences.wallpaperPair.dark.wallpaperId !==
        state.preferences.wallpaperPair.dark.wallpaperId

    state = {
      ...state,
      ...parsedHost,
      activePageIndex: clampPageIndex(state.activePageIndex, parsedHost.layout),
      hydrated: nextHydrated,
      configWritable: nextWritable,
      saveConflict: null,
      saveError: false,
      layoutRecovery: null,
      wallpaperMissing: wallpaperChanged ? false : state.wallpaperMissing,
    }
    writeWarmSnapshot(storage, extractConfigSnapshot(state))
    emit()
  }

  const unsubscribeForm = form ? form.subscribe(adoptFromHost) : () => {}
  adoptFromHost()

  // Browser lifecycle safety net: the 250ms debounce must not lose the final
  // edit when the page is hidden, reloaded, or navigated away.
  const lifecycleWindow =
    typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null
  const lifecycleDocument =
    typeof document !== 'undefined' && typeof document.addEventListener === 'function'
      ? document
      : null
  const handlePageHide = (): void => {
    flushNow()
  }
  const handleBeforeUnload = (): void => {
    flushNow()
  }
  const handleVisibilityChange = (): void => {
    if (lifecycleDocument?.visibilityState === 'hidden') {
      flushNow()
    }
  }
  lifecycleWindow?.addEventListener('pagehide', handlePageHide)
  lifecycleWindow?.addEventListener('beforeunload', handleBeforeUnload)
  lifecycleDocument?.addEventListener('visibilitychange', handleVisibilityChange)
  const removeLifecycleListeners = (): void => {
    lifecycleWindow?.removeEventListener('pagehide', handlePageHide)
    lifecycleWindow?.removeEventListener('beforeunload', handleBeforeUnload)
    lifecycleDocument?.removeEventListener('visibilitychange', handleVisibilityChange)
  }

  const showToast = (
    toast: Omit<MyDesktopToastMessage, 'id'>,
    durationMs: number = DEFAULT_TOAST_MS,
  ): void => {
    if (toastTimer !== null) {
      clearTimeout(toastTimer)
      toastTimer = null
    }
    const id = ++toastSeq
    setState({ toast: { ...toast, id } })
    if (durationMs > 0) {
      toastTimer = setTimeout(() => {
        toastTimer = null
        if (state.toast?.id === id) {
          setState({ toast: null })
        }
      }, durationMs)
    }
  }

  const dismissToast = (): void => {
    if (toastTimer !== null) {
      clearTimeout(toastTimer)
      toastTimer = null
    }
    if (state.toast !== null) {
      setState({ toast: null })
    }
  }

  const store: MyDesktopStore = {
    getSnapshot: () => state,

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    dispose() {
      // Best-effort flush before marking disposed so a plugin unload / hot
      // reload does not drop the last debounced edit or an edit queued while
      // another write is still in flight.
      flushNow(true)
      disposed = true
      removeLifecycleListeners()
      unsubscribeForm()
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
        debounceTimer = null
      }
      if (toastTimer !== null) {
        clearTimeout(toastTimer)
        toastTimer = null
      }
      listeners.clear()
    },

    reloadFromHost() {
      if (debounceTimer !== null) {
        clearTimeout(debounceTimer)
        debounceTimer = null
      }
      dirtyFields.clear()
      flushImmediateQueued = false
      finalFlushPending = false
      if (!form) {
        if (state.saveConflict !== null || state.saveError) {
          setState({ saveConflict: null, saveError: false })
        }
        return
      }
      adoptFromHost(true)
    },

    overwriteHostWithLocal() {
      if (!form) {
        if (state.saveConflict !== null) {
          setState({ saveConflict: null })
        }
        return
      }
      const latestSnap = form.getSnapshot()
      if (latestSnap.revision !== undefined) {
        baseRevision = latestSnap.revision
      }
      if (state.saveConflict) {
        for (const field of state.saveConflict.fields) {
          dirtyFields.add(field)
        }
      }
      setState({ saveConflict: null, saveError: false })
      flushNow()
    },

    async retrySave() {
      if (disposed || !form || state.saveConflict !== null) return false
      if (state.saveError) {
        setState({ saveError: false })
      }
      const ok = await flushDirtyFieldsAndWait()
      return ok && dirtyFields.size === 0
    },

    confirmResetLayoutRecovery(apps) {
      const fresh = resetLayoutToDefault(
        apps,
        state.visibility,
        state.maxColumns,
        getCanonicalGridRows(state.maxColumns),
      )
      commitLocalChange(
        { layout: fresh, activePageIndex: 0, layoutRecovery: null },
        ['layoutJson'],
        { clearLayoutRecovery: true },
      )
    },

    setActivePageIndex(index) {
      const clamped = clampPageIndex(index, state.layout)
      if (clamped !== state.activePageIndex) {
        setState({ activePageIndex: clamped })
      }
    },

    setWallpaperMissing(missing) {
      if (state.wallpaperMissing !== missing) {
        setState({ wallpaperMissing: missing })
      }
    },

    showToast,
    dismissToast,

    setOpenOnStartup(value) {
      const next = Boolean(value)
      if (state.openOnStartup === next) return
      commitLocalChange({ openOnStartup: next }, ['openOnStartup'])
    },

    setMaxColumns(value) {
      if (state.layoutRecovery !== null) return
      const next = sanitizeMaxColumns(value)
      if (state.maxColumns === next) return
      if (state.autoAlign) {
        const aligned = withAdaptiveLayouts(
          compactLayoutInGrid(state.layout, next, getCanonicalGridRows(next)),
          state.layout.adaptive,
        )
        commitLocalChange({ maxColumns: next, layout: aligned }, ['maxColumns', 'layoutJson'])
      } else {
        commitLocalChange({ maxColumns: next }, ['maxColumns'])
      }
    },

    setAutoAlign(value) {
      if (state.layoutRecovery !== null) return
      const next = Boolean(value)
      if (state.autoAlign === next) return
      if (next) {
        const alignedCanonical = withAdaptiveLayouts(
          compactLayoutInGrid(
            state.layout,
            state.maxColumns,
            getCanonicalGridRows(state.maxColumns),
          ),
          state.layout.adaptive,
        )
        const aligned = compactAdaptiveLayouts(alignedCanonical, true)
        commitLocalChange({ autoAlign: true, layout: aligned }, ['autoAlign', 'layoutJson'])
      } else {
        commitLocalChange({ autoAlign: false }, ['autoAlign'])
      }
    },

    setDisplayMode(mode) {
      if (state.layoutRecovery !== null) return
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        display: {
          ...state.preferences.display,
          mode,
        },
      })
      if (nextPreferences.display.mode === state.preferences.display.mode) return
      commitLocalChange({ preferences: nextPreferences }, ['preferencesJson'])
    },

    setBigScreenArrangement(arrangement) {
      if (state.layoutRecovery !== null) return
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        display: {
          ...state.preferences.display,
          arrangement,
        },
      })
      if (nextPreferences.display.arrangement === state.preferences.display.arrangement) return
      commitLocalChange({ preferences: nextPreferences }, ['preferencesJson'])
    },

    setSplitZoneOrder(order) {
      if (state.layoutRecovery !== null) return
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        display: {
          ...state.preferences.display,
          splitZoneOrder: order,
        },
      })
      if (nextPreferences.display.splitZoneOrder === state.preferences.display.splitZoneOrder) return
      commitLocalChange({ preferences: nextPreferences }, ['preferencesJson'])
    },

    setDisplayLayoutPreset(mode, arrangement) {
      if (state.layoutRecovery !== null) return
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        display: {
          ...state.preferences.display,
          mode,
          ...(arrangement !== undefined ? { arrangement } : {}),
        },
      })
      if (
        nextPreferences.display.mode === state.preferences.display.mode &&
        nextPreferences.display.arrangement === state.preferences.display.arrangement
      ) {
        return
      }
      commitLocalChange({ preferences: nextPreferences }, ['preferencesJson'])
    },

    commitAdaptiveLayout(canvas, nextCanvasLayout, baseCols, baseRows, nextPageIndex) {
      if (state.layoutRecovery !== null) return
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const effectiveCanvasLayout = state.autoAlign
        ? compactLayoutInGrid(nextCanvasLayout, baseCols, baseRows)
        : nextCanvasLayout
      const nextLayout = commitAdaptiveCanvasEdit(
        state.layout,
        canvas,
        effectiveCanvasLayout,
        baseCols,
        baseRows,
        state.maxColumns,
        canonicalRows,
      )
      if (areLayoutsEqual(state.layout, nextLayout)) {
        if (nextPageIndex !== undefined) {
          store.setActivePageIndex(nextPageIndex)
        }
        return
      }
      commitLocalChange(
        {
          layout: nextLayout,
          ...(nextPageIndex !== undefined ? { activePageIndex: nextPageIndex } : {}),
        },
        ['layoutJson'],
      )
    },

    setLayout(nextLayout, nextPageIndex) {
      if (state.layoutRecovery !== null) return
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const adaptiveSource = nextLayout.adaptive ?? state.layout.adaptive
      const compactedCanonical = state.autoAlign
        ? compactLayoutInGrid(nextLayout, state.maxColumns, canonicalRows)
        : nextLayout
      const effectiveLayout = syncAdaptiveOverlaysWithCanonical(state.layout, compactedCanonical, {
        adaptiveSource,
        autoAlign: state.autoAlign,
      })
      if (areLayoutsEqual(state.layout, effectiveLayout)) {
        if (nextPageIndex !== undefined) {
          store.setActivePageIndex(nextPageIndex)
        }
        return
      }
      commitLocalChange(
        {
          layout: effectiveLayout,
          ...(nextPageIndex !== undefined ? { activePageIndex: nextPageIndex } : {}),
        },
        ['layoutJson'],
      )
    },

    updateLayout(updater, nextPageIndex) {
      if (state.layoutRecovery !== null) return
      const nextLayout = updater(state.layout)
      store.setLayout(nextLayout, nextPageIndex)
    },

    reconcileWithApps(apps, reconcileOpts) {
      if (state.layoutRecovery !== null) return
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const allowPruneAndPersist = reconcileOpts?.allowPruneAndPersist === true
      if (!allowPruneAndPersist && reconcileOpts?.allowPruneBundles === true) {
        const rawReconciled = reconcileLayout(
          state.layout,
          apps,
          state.visibility,
          reconcileOpts?.registeredWidgetIds,
          state.maxColumns,
          canonicalRows,
          { preserveUnresolvedPanels: true },
        )
        const baseReconciled = state.autoAlign
          ? compactLayoutInGrid(rawReconciled, state.maxColumns, canonicalRows)
          : rawReconciled
        const reconciled = syncAdaptiveOverlaysWithCanonical(state.layout, baseReconciled, {
          autoAlign: state.autoAlign,
        })
        if (areLayoutsEqual(reconciled, state.layout)) {
          return
        }
        commitLocalChange({ layout: reconciled }, ['layoutJson'])
        return
      }
      if (!allowPruneAndPersist) {
        // Before Host config & remote bundles finish hydrating, append discovered
        // visible apps non-destructively without pruning saved entries or writing back.
        const presentAppIds = new Set<string>()
        for (const page of state.layout.pages) {
          for (const item of page.items) {
            if (item.kind === 'app') presentAppIds.add(item.itemId)
            else if (item.kind === 'folder') {
              for (const childId of item.children) presentAppIds.add(childId)
            }
          }
        }
        const hiddenSet = new Set(state.visibility.hiddenIds)
        const shownBgSet = new Set(state.visibility.shownBackgroundIds)
        let nextLayout = state.layout
        let added = false
        for (const app of apps) {
          if (!app.enabled) continue
          if (hiddenSet.has(app.itemId)) continue
          if (!app.defaultVisible && !shownBgSet.has(app.itemId)) continue
          if (presentAppIds.has(app.itemId)) continue
          presentAppIds.add(app.itemId)
          nextLayout = placeItemInFirstFreeSlot(
            nextLayout,
            {
              kind: 'app',
              itemId: app.itemId,
              col: 0,
              row: 0,
            },
            undefined,
            state.maxColumns,
            canonicalRows,
          )
          added = true
        }
        if (added) {
          const baseEffective = state.autoAlign
            ? compactLayoutInGrid(nextLayout, state.maxColumns, canonicalRows)
            : nextLayout
          const effectiveLayout = withAdaptiveLayouts(baseEffective, state.layout.adaptive)
          const nextPageIndex = clampPageIndex(state.activePageIndex, effectiveLayout)
          if (reconcileOpts?.allowPersistAdditions === true) {
            commitLocalChange(
              { layout: effectiveLayout, activePageIndex: nextPageIndex },
              ['layoutJson'],
            )
          } else {
            setState({
              layout: effectiveLayout,
              activePageIndex: nextPageIndex,
            })
          }
        }
        return
      }

      const rawReconciled = reconcileLayout(
        state.layout,
        apps,
        state.visibility,
        reconcileOpts?.registeredWidgetIds,
        state.maxColumns,
        canonicalRows,
      )
      const baseReconciled = state.autoAlign
        ? compactLayoutInGrid(rawReconciled, state.maxColumns, canonicalRows)
        : rawReconciled
      const reconciled = syncAdaptiveOverlaysWithCanonical(state.layout, baseReconciled, {
        autoAlign: state.autoAlign,
      })
      if (areLayoutsEqual(reconciled, state.layout)) {
        return
      }
      commitLocalChange({ layout: reconciled }, ['layoutJson'])
    },

    resetLayout(apps) {
      if (state.layoutRecovery !== null) return false
      const fresh = resetLayoutToDefault(
        apps,
        state.visibility,
        state.maxColumns,
        getCanonicalGridRows(state.maxColumns),
      )
      commitLocalChange({ layout: fresh, activePageIndex: 0 }, ['layoutJson'])
      return true
    },

    hideApp(itemId, undoLabel, hiddenText, hideOptions) {
      if (state.layoutRecovery !== null) return
      const prevLayout = state.layout
      const prevVisibility = state.visibility
      const isNonDefaultVisible =
        hideOptions?.defaultVisible === false ||
        (hideOptions?.defaultVisible === undefined &&
          prevVisibility.shownBackgroundIds.includes(itemId))

      // Keep hiddenIds semantics aligned with setAppsVisible: hiding a
      // `!defaultVisible` plugin removes it from `shownBackgroundIds` without
      // polluting `hiddenIds`.
      const nextHidden = isNonDefaultVisible
        ? prevVisibility.hiddenIds.filter((id) => id !== itemId)
        : prevVisibility.hiddenIds.includes(itemId)
          ? prevVisibility.hiddenIds
          : [...prevVisibility.hiddenIds, itemId]
      const nextShownBg = prevVisibility.shownBackgroundIds.filter((id) => id !== itemId)
      const nextVisibility: VisibilityConfig = {
        hiddenIds: nextHidden,
        shownBackgroundIds: nextShownBg,
      }

      const rawNextLayout = removeAppEverywhere(prevLayout, itemId)
      const compactedNext = state.autoAlign
        ? compactLayoutInGrid(
            rawNextLayout,
            state.maxColumns,
            getCanonicalGridRows(state.maxColumns),
          )
        : rawNextLayout
      const nextLayout = syncAdaptiveOverlaysWithCanonical(prevLayout, compactedNext, {
        autoAlign: state.autoAlign,
      })

      commitLocalChange(
        { layout: nextLayout, visibility: nextVisibility },
        ['layoutJson', 'visibilityJson'],
      )
      showToast({
        text: hiddenText,
        tone: 'neutral',
        undoLabel,
        onUndo: () => {
          const undoRows = getCanonicalGridRows(state.maxColumns)
          const currentlyHidden = new Set(state.visibility.hiddenIds)
          currentlyHidden.delete(itemId)
          const rawRestored = restoreHiddenAppLayout(
            state.layout,
            prevLayout,
            itemId,
            currentlyHidden,
            state.maxColumns,
            undoRows,
          )
          const baseRestored = state.autoAlign
            ? compactLayoutInGrid(rawRestored, state.maxColumns, undoRows)
            : rawRestored
          const restoredLayout = restoreItemToAdaptive(
            withAdaptiveLayouts(baseRestored, state.layout.adaptive),
            prevLayout.adaptive,
            itemId,
            state.autoAlign,
            prevLayout,
          )
          const shownSet = new Set(state.visibility.shownBackgroundIds)
          if (prevVisibility.shownBackgroundIds.includes(itemId) || isNonDefaultVisible) {
            shownSet.add(itemId)
          }
          const restoredVisibility: VisibilityConfig = {
            hiddenIds: state.visibility.hiddenIds.filter((id) => id !== itemId),
            shownBackgroundIds: [...shownSet],
          }
          commitLocalChange(
            { layout: restoredLayout, visibility: restoredVisibility },
            ['layoutJson', 'visibilityJson'],
          )
          dismissToast()
        },
      })
    },

    setAppsVisible(targetApps, shown) {
      if (state.layoutRecovery !== null) return
      if (targetApps.length === 0) return
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const hiddenSet = new Set(state.visibility.hiddenIds)
      const shownBgSet = new Set(state.visibility.shownBackgroundIds)
      let nextLayout = state.layout

      for (const app of targetApps) {
        if (!app.enabled) continue
        if (shown) {
          hiddenSet.delete(app.itemId)
          if (!app.defaultVisible) {
            shownBgSet.add(app.itemId)
          }
          if (!isAppPresentAnywhere(nextLayout, app.itemId)) {
            nextLayout = placeItemInFirstFreeSlot(
              nextLayout,
              {
                kind: 'app',
                itemId: app.itemId,
                col: 0,
                row: 0,
              },
              undefined,
              state.maxColumns,
              canonicalRows,
            )
          }
        } else {
          if (!app.defaultVisible) {
            shownBgSet.delete(app.itemId)
            hiddenSet.delete(app.itemId)
          } else {
            hiddenSet.add(app.itemId)
          }
          nextLayout = removeAppEverywhere(nextLayout, app.itemId)
        }
      }

      if (state.autoAlign) {
        nextLayout = compactLayoutInGrid(nextLayout, state.maxColumns, canonicalRows)
      }
      nextLayout = syncAdaptiveOverlaysWithCanonical(state.layout, nextLayout, {
        autoAlign: state.autoAlign,
      })

      const nextHidden = [...hiddenSet]
      const nextShownBg = [...shownBgSet]
      const visibilityChanged =
        nextHidden.length !== state.visibility.hiddenIds.length ||
        nextShownBg.length !== state.visibility.shownBackgroundIds.length ||
        nextHidden.some((id, index) => id !== state.visibility.hiddenIds[index]) ||
        nextShownBg.some((id, index) => id !== state.visibility.shownBackgroundIds[index])
      const layoutChanged = !areLayoutsEqual(nextLayout, state.layout)

      if (!visibilityChanged && !layoutChanged) return
      commitLocalChange(
        {
          layout: nextLayout,
          visibility: { hiddenIds: nextHidden, shownBackgroundIds: nextShownBg },
        },
        ['layoutJson', 'visibilityJson'],
      )
    },

    setIconOverride(itemId, override) {
      const next: Record<string, IconOverride> = { ...state.iconOverrides }
      const customTitle = override?.customTitle?.trim()
      const paletteId = override?.paletteId?.trim()
      const customSymbol = override?.customSymbol?.trim()
      if (!override || (!customTitle && !paletteId && !customSymbol)) {
        delete next[itemId]
      } else {
        next[itemId] = {
          ...(customTitle ? { customTitle } : {}),
          ...(paletteId ? { paletteId } : {}),
          ...(customSymbol ? { customSymbol } : {}),
        }
      }
      commitLocalChange({ iconOverrides: next }, ['iconOverridesJson'])
    },

    addWidget(widgetId, size, pageIndex, config, adaptiveTarget) {
      if (state.layoutRecovery !== null) return ''
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const itemId = `widget:${widgetId}:${generateInstanceUuid()}`
      const sanitizedConfig = sanitizeWidgetConfig(config)
      const widgetItem: WidgetDesktopItem = {
        kind: 'widget',
        itemId,
        widgetId,
        size,
        col: 0,
        row: 0,
        ...(sanitizedConfig !== undefined ? { config: sanitizedConfig } : {}),
      }
      const targetPage = pageIndex ?? state.activePageIndex
      const rawNextLayout = placeItemInFirstFreeSlot(
        state.layout,
        widgetItem,
        targetPage,
        state.maxColumns,
        canonicalRows,
      )
      const compactedCanonical = state.autoAlign
        ? compactLayoutInGrid(rawNextLayout, state.maxColumns, canonicalRows)
        : rawNextLayout
      const withExistingAdaptive = withAdaptiveLayouts(compactedCanonical, state.layout.adaptive)

      if (adaptiveTarget) {
        const synced = syncWidgetAddedToAdaptive(
          withExistingAdaptive,
          widgetItem,
          adaptiveTarget.canvas,
          targetPage,
          adaptiveTarget.cols,
          adaptiveTarget.rows,
          state.autoAlign,
        )
        commitLocalChange(
          {
            layout: synced.layout,
            activePageIndex: clampPageIndex(synced.placedPageIndex, synced.layout),
          },
          ['layoutJson'],
        )
        return itemId
      }

      const placed = findItemLocation(withExistingAdaptive, itemId)
      commitLocalChange(
        {
          layout: withExistingAdaptive,
          ...(placed ? { activePageIndex: placed.pageIndex } : {}),
        },
        ['layoutJson'],
      )
      return itemId
    },

    resizeWidget(itemId, newSize) {
      if (state.layoutRecovery !== null) return
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const rawNextLayout = resizeWidgetInLayout(
        state.layout,
        itemId,
        newSize,
        state.maxColumns,
        canonicalRows,
      )
      if (rawNextLayout === state.layout) return
      const compactedCanonical = state.autoAlign
        ? compactLayoutInGrid(rawNextLayout, state.maxColumns, canonicalRows)
        : rawNextLayout
      const nextLayout = syncWidgetResizedInAdaptive(
        withAdaptiveLayouts(compactedCanonical, state.layout.adaptive),
        itemId,
        state.autoAlign,
      )
      commitLocalChange({ layout: nextLayout }, ['layoutJson'])
    },

    updateWidgetConfig(itemId, patch) {
      if (state.layoutRecovery !== null) return
      const loc = findItemLocation(state.layout, itemId)
      if (!loc || loc.item.kind !== 'widget') return
      const merged: Record<string, string | number | boolean> = { ...(loc.item.config ?? {}) }
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === undefined) {
          delete merged[key]
        } else {
          merged[key] = value
        }
      }
      const sanitized = sanitizeWidgetConfig(merged)
      const nextItem: WidgetDesktopItem = {
        kind: 'widget',
        itemId: loc.item.itemId,
        widgetId: loc.item.widgetId,
        size: loc.item.size,
        col: loc.item.col,
        row: loc.item.row,
        ...(sanitized !== undefined ? { config: sanitized } : {}),
      }
      const nextLayout: DesktopLayoutV1 = {
        version: 1,
        pages: state.layout.pages.map((page, pageIndex) =>
          pageIndex === loc.pageIndex
            ? {
                ...page,
                items: page.items.map((item, itemIndex) =>
                  itemIndex === loc.itemIndex ? nextItem : item,
                ),
              }
            : page,
        ),
        ...(state.layout.adaptive !== undefined ? { adaptive: state.layout.adaptive } : {}),
      }
      if (areLayoutsEqual(nextLayout, state.layout)) return
      commitLocalChange({ layout: nextLayout }, ['layoutJson'])
    },

    removeWidget(itemId, undoLabel, removedText) {
      if (state.layoutRecovery !== null) return
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const prevLayout = state.layout
      const prevLocation = findItemLocation(prevLayout, itemId)
      const rawNextLayout = removeItemFromLayout(prevLayout, itemId)
      const baseNextLayout = state.autoAlign
        ? compactLayoutInGrid(rawNextLayout, state.maxColumns, canonicalRows)
        : rawNextLayout
      const nextLayout = syncAdaptiveOverlaysWithCanonical(prevLayout, baseNextLayout, {
        autoAlign: state.autoAlign,
      })
      if (areLayoutsEqual(nextLayout, prevLayout)) return
      commitLocalChange({ layout: nextLayout }, ['layoutJson'])
      showToast({
        text: removedText,
        tone: 'neutral',
        undoLabel,
        onUndo: () => {
          const undoRows = getCanonicalGridRows(state.maxColumns)
          const current = state.layout
          let restored = current
          if (
            prevLocation &&
            prevLocation.item.kind === 'widget' &&
            !findItemLocation(current, itemId)
          ) {
            const rawRestored = placeItemWithReflow(
              current,
              prevLocation.pageIndex,
              prevLocation.item,
              prevLocation.item.col,
              prevLocation.item.row,
              state.maxColumns,
              undoRows,
            )
            const baseRestored = state.autoAlign
              ? compactLayoutInGrid(rawRestored, state.maxColumns, undoRows)
              : rawRestored
            restored = restoreItemToAdaptive(
              withAdaptiveLayouts(baseRestored, current.adaptive),
              prevLayout.adaptive,
              itemId,
              state.autoAlign,
              prevLayout,
            )
          }
          commitLocalChange({ layout: restored }, ['layoutJson'])
          dismissToast()
        },
      })
    },

    pruneMissingWidgets(registeredWidgetIds) {
      if (state.layoutRecovery !== null) return 0
      const result = pruneMissingWidgetsInLayout(state.layout, registeredWidgetIds)
      if (result.removedCount === 0) return 0
      const canonicalRows = getCanonicalGridRows(state.maxColumns)
      const baseNext = state.autoAlign
        ? compactLayoutInGrid(result.layout, state.maxColumns, canonicalRows)
        : result.layout
      const nextLayout = syncAdaptiveOverlaysWithCanonical(state.layout, baseNext, {
        autoAlign: state.autoAlign,
      })
      commitLocalChange({ layout: nextLayout }, ['layoutJson'])
      return result.removedCount
    },

    updateBackground(patch) {
      const merged = sanitizeBackgroundConfig({ ...state.background, ...patch })
      const resetMissing =
        patch.mode !== undefined ||
        patch.imageVersion !== undefined ||
        patch.wallpaperId !== undefined
      commitLocalChange(
        {
          background: merged,
          ...(resetMissing ? { wallpaperMissing: false } : {}),
        },
        ['backgroundJson'],
      )
    },

    updatePreferences(updater) {
      const rawNext =
        typeof updater === 'function' ? updater(state.preferences) : { ...state.preferences, ...updater }
      const sanitized = sanitizePreferences(rawNext)
      commitLocalChange({ preferences: sanitized }, ['preferencesJson'])
    },

    setWallpaperPairEnabled(enabled) {
      const nextEnabled = Boolean(enabled)
      if (state.preferences.wallpaperPair.enabled === nextEnabled) return
      const currentPair = state.preferences.wallpaperPair
      const shouldSeed =
        nextEnabled &&
        currentPair.light.mode === 'preset' &&
        currentPair.light.preset === DEFAULT_BACKGROUND_CONFIG.preset &&
        currentPair.light.wallpaperId === null &&
        currentPair.dark.mode === 'preset' &&
        currentPair.dark.preset === DEFAULT_BACKGROUND_CONFIG.preset &&
        currentPair.dark.wallpaperId === null
      const seededBase = sanitizeBackgroundConfig(state.background)
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        wallpaperPair: {
          enabled: nextEnabled,
          light: shouldSeed ? { ...seededBase } : currentPair.light,
          dark: shouldSeed ? { ...seededBase } : currentPair.dark,
        },
      })
      commitLocalChange(
        { preferences: nextPreferences, wallpaperMissing: false },
        ['preferencesJson'],
      )
    },

    updatePairedBackground(scheme, patch) {
      const currentSchemeBg = state.preferences.wallpaperPair[scheme]
      const merged = sanitizeBackgroundConfig({ ...currentSchemeBg, ...patch })
      const nextPreferences = sanitizePreferences({
        ...state.preferences,
        wallpaperPair: {
          ...state.preferences.wallpaperPair,
          [scheme]: merged,
        },
      })
      const resetMissing =
        patch.mode !== undefined ||
        patch.imageVersion !== undefined ||
        patch.wallpaperId !== undefined
      commitLocalChange(
        {
          preferences: nextPreferences,
          ...(resetMissing ? { wallpaperMissing: false } : {}),
        },
        ['preferencesJson'],
      )
    },

    reconcileDeletedWallpaper(deletedWallpaperId, fallback) {
      const reconciled = reconcileDeletedWallpaperReferences(
        state.background,
        state.preferences,
        deletedWallpaperId,
        fallback,
      )
      if (!reconciled.backgroundChanged && !reconciled.preferencesChanged) return
      const patch: Partial<MyDesktopStoreState> = {
        wallpaperMissing: false,
        ...(reconciled.backgroundChanged ? { background: reconciled.background } : {}),
        ...(reconciled.preferencesChanged
          ? { preferences: sanitizePreferences(reconciled.preferences) }
          : {}),
      }
      const changedFields: (keyof MyDesktopHostConfig)[] = []
      if (reconciled.backgroundChanged) changedFields.push('backgroundJson')
      if (reconciled.preferencesChanged) changedFields.push('preferencesJson')
      commitLocalChange(patch, changedFields)
    },

    async setDisplacedShortcuts(records) {
      if (disposed || state.saveConflict !== null) return false
      commitLocalChange({ displacedShortcuts: [...records] }, ['displacedShortcutsJson'])
      return flushDirtyFieldsAndWait()
    },

    exportProfileJson() {
      return serializeProfileExport(extractConfigSnapshot(state))
    },

    importProfile(rawJson, importOptions) {
      const result = parseProfileImport(rawJson, importOptions)
      if (!result.ok) return result

      const { profile } = result
      if (state.layoutRecovery !== null && profile.layout !== undefined) {
        return { ok: false, error: 'layout_recovery_blocked' }
      }

      const nextMaxColumns = profile.maxColumns ?? state.maxColumns
      const nextAutoAlign = profile.autoAlign ?? state.autoAlign
      const nextRows = getCanonicalGridRows(nextMaxColumns)
      const rawLayout = profile.layout ?? state.layout
      const shouldTouchLayout =
        state.layoutRecovery === null && (profile.layout !== undefined || nextAutoAlign)
      const baseLayout = nextAutoAlign
        ? compactLayoutInGrid(rawLayout, nextMaxColumns, nextRows)
        : rawLayout
      const effectiveLayout = shouldTouchLayout
        ? syncAdaptiveOverlaysWithCanonical(rawLayout, baseLayout, {
            adaptiveSource: rawLayout.adaptive,
            autoAlign: nextAutoAlign,
          })
        : baseLayout

      const patch: Partial<MyDesktopStoreState> = {
        ...(profile.maxColumns !== undefined ? { maxColumns: nextMaxColumns } : {}),
        ...(profile.autoAlign !== undefined ? { autoAlign: nextAutoAlign } : {}),
        ...(profile.background !== undefined
          ? { background: profile.background, wallpaperMissing: false }
          : {}),
        ...(profile.preferences !== undefined
          ? { preferences: profile.preferences, wallpaperMissing: false }
          : {}),
        ...(shouldTouchLayout ? { layout: effectiveLayout, activePageIndex: 0 } : {}),
        ...(profile.iconOverrides !== undefined ? { iconOverrides: profile.iconOverrides } : {}),
        ...(profile.visibility !== undefined ? { visibility: profile.visibility } : {}),
      }

      const changedFields: (keyof MyDesktopHostConfig)[] = []
      if (profile.maxColumns !== undefined) changedFields.push('maxColumns')
      if (profile.autoAlign !== undefined) changedFields.push('autoAlign')
      if (profile.background !== undefined) changedFields.push('backgroundJson')
      if (profile.preferences !== undefined) changedFields.push('preferencesJson')
      if (shouldTouchLayout) changedFields.push('layoutJson')
      if (profile.iconOverrides !== undefined) changedFields.push('iconOverridesJson')
      if (profile.visibility !== undefined) changedFields.push('visibilityJson')

      if (changedFields.length > 0) {
        commitLocalChange(patch, changedFields)
      }
      return result
    },
  }

  return store
}

/**
 * Subscribe a React component to the MyDesktop store snapshot.
 */
export function useMyDesktopStore(store: MyDesktopStore): MyDesktopStoreState {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}
