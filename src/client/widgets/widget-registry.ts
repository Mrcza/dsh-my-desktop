/**
 * Open widget metadata registry (`ctx.reflect.provide('myDesktopWidgets', ...)`)
 * and automatic fallback discovery for third-party `my-desktop.widget` slot entries.
 *
 * Tracks DSH slot error/abdication events via `ctx.slots.onEntryError` with
 * per-instance (`itemId`) crash & retry isolation so sibling instances of the
 * same widget never cross-talk, and prunes stale crash records whenever a slot
 * entry is unregistered.
 */
import {
  MY_DESKTOP_WIDGET_SLOT,
  WIDGET_SIZES,
  type MyDesktopWidgetMeta,
  type MyDesktopWidgetsService,
  type ResolvedMyDesktopWidget,
  type WidgetSize,
} from '../../shared/types.ts'
import type { DshClientContext, DshSlotLabel, DshSlotStoredEntry } from '../dsh-types.ts'

const VALID_SIZE_SET: ReadonlySet<string> = new Set(WIDGET_SIZES)

/** Crash state captured when a widget throws inside DSH's SlotErrorBoundary or a card boundary. */
export interface WidgetSlotCrashRecord {
  readonly widgetId: string
  readonly itemId?: string
  readonly message: string
  readonly abdicated: boolean
  readonly timestamp: number
}

/** Extended internal registry face consumed by MyDesktop UI components. */
export interface MyDesktopWidgetRegistryHandle extends MyDesktopWidgetsService {
  /** Read the current immutable widget list snapshot (reference-stable between mutations). */
  getSnapshot(): readonly ResolvedMyDesktopWidget[]
  /** Return the raw `my-desktop.widget` slot entry for an ID, even if abdicated. */
  getSlotEntry(id: string): DshSlotStoredEntry | undefined
  /** Whether the slot entry exists in the ledger and has NOT abdicated. */
  isSlotLive(id: string): boolean
  /** Whether the slot entry exists in the ledger but abdicated after throwing. */
  isSlotAbdicated(id: string): boolean
  /**
   * Latest error caught for this widget ID (optionally scoped to a specific
   * placed widget instance `itemId` so retry state is isolated per card).
   */
  getSlotCrash(id: string, itemId?: string): WidgetSlotCrashRecord | undefined
  /** Record a crash scoped strictly to one placed widget instance (`itemId`). */
  recordInstanceCrash(widgetId: string, itemId: string, message: string): void
  /** Clear recorded crash state before retrying (per-instance when `itemId` is supplied). */
  clearSlotCrash(id: string, itemId?: string): void
  /** Release per-instance crash/retry bookkeeping when a widget card unmounts. */
  clearInstanceState(itemId: string): void
  /** Release all DSH subscriptions and listeners. */
  dispose(): void
}

function sanitizeSizes(sizes: readonly WidgetSize[] | undefined): readonly WidgetSize[] {
  if (!Array.isArray(sizes) || sizes.length === 0) return ['2x2']
  const seen = new Set<WidgetSize>()
  const result: WidgetSize[] = []
  for (const size of sizes) {
    if (VALID_SIZE_SET.has(size) && !seen.has(size)) {
      seen.add(size)
      result.push(size)
    }
  }
  return result.length > 0 ? result : ['2x2']
}

function resolveDynamicText(value: DshSlotLabel | undefined, fallback: string): string {
  if (typeof value === 'function') {
    try {
      const resolved = value()
      return typeof resolved === 'string' && resolved.trim().length > 0 ? resolved : fallback
    } catch {
      return fallback
    }
  }
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback
}

function resolveOptionalText(value: DshSlotLabel | undefined): string | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'function') {
    try {
      const resolved = value()
      return typeof resolved === 'string' && resolved.trim().length > 0 ? resolved : undefined
    } catch {
      return undefined
    }
  }
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined
}

function formatErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message
  if (typeof error === 'string' && error.trim().length > 0) return error
  return 'Unexpected widget error'
}

function isStoredEntry(
  registration: DshSlotStoredEntry | { readonly name: string },
): registration is DshSlotStoredEntry {
  return 'options' in registration && typeof registration.options === 'object' && registration.options !== null
}

/**
 * Create the MyDesktop open widget registry bound to DSH's `slots` and `locale` services.
 * @param ctx - Client Cordis context owning the registry lifetime.
 * @returns Registry handle exposing both the public `MyDesktopWidgetsService` and internal slot telemetry.
 */
export function createMyDesktopWidgetRegistry(ctx: DshClientContext): MyDesktopWidgetRegistryHandle {
  const metaById = new Map<string, MyDesktopWidgetMeta>()
  const crashesById = new Map<string, WidgetSlotCrashRecord>()
  const slotCrashSeqById = new Map<string, number>()
  const crashesByInstance = new Map<string, WidgetSlotCrashRecord>()
  const clearedSlotCrashSeqByInstance = new Map<string, number>()
  const listeners = new Set<() => void>()
  let snapshot: readonly ResolvedMyDesktopWidget[] = []
  let crashSeq = 0
  let disposed = false

  const resolveFromMeta = (
    id: string,
    meta: MyDesktopWidgetMeta,
    slotEntry?: DshSlotStoredEntry,
  ): ResolvedMyDesktopWidget => {
    const sizes = sanitizeSizes(meta.sizes)
    const defaultSize =
      meta.defaultSize !== undefined && sizes.includes(meta.defaultSize)
        ? meta.defaultSize
        : (sizes[0] ?? '2x2')
    const pluginName = meta.pluginName ?? slotEntry?.module
    const description = resolveOptionalText(meta.description)
    return {
      id,
      ...(pluginName !== undefined ? { pluginName } : {}),
      ...(meta.panelId !== undefined ? { panelId: meta.panelId } : {}),
      title: resolveDynamicText(meta.title, id),
      ...(description !== undefined ? { description } : {}),
      sizes,
      defaultSize,
      fromSlotFallback: false,
    }
  }

  const resolveFromSlotFallback = (
    id: string,
    slotEntry: DshSlotStoredEntry,
  ): ResolvedMyDesktopWidget => {
    const pluginName = slotEntry.module
    return {
      id,
      ...(pluginName !== undefined ? { pluginName } : {}),
      title: resolveDynamicText(slotEntry.options.label, id),
      sizes: ['2x2'],
      defaultSize: '2x2',
      fromSlotFallback: true,
    }
  }

  const pruneUnregisteredCrashes = (liveWidgetIds: ReadonlySet<string>): void => {
    for (const widgetId of [...crashesById.keys()]) {
      if (!liveWidgetIds.has(widgetId)) {
        crashesById.delete(widgetId)
        slotCrashSeqById.delete(widgetId)
      }
    }
    for (const [instanceId, record] of [...crashesByInstance.entries()]) {
      if (!liveWidgetIds.has(record.widgetId)) {
        crashesByInstance.delete(instanceId)
        clearedSlotCrashSeqByInstance.delete(instanceId)
      }
    }
  }

  const rebuildSnapshot = (): void => {
    const slotEntries = ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT)
    const seenIds = new Set<string>()
    const next: ResolvedMyDesktopWidget[] = []

    for (const entry of slotEntries) {
      const id = entry.options.id
      if (typeof id !== 'string' || id.trim().length === 0 || seenIds.has(id)) continue
      seenIds.add(id)
      const explicit = metaById.get(id)
      if (explicit !== undefined) {
        next.push(resolveFromMeta(id, explicit, entry))
      } else {
        next.push(resolveFromSlotFallback(id, entry))
      }
    }

    pruneUnregisteredCrashes(seenIds)
    snapshot = next
  }

  const notify = (): void => {
    if (disposed) return
    rebuildSnapshot()
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        console.error('[dsh-my-desktop] widget registry listener failed:', error)
      }
    }
  }

  const disposeSlotSub = ctx.slots.subscribe(MY_DESKTOP_WIDGET_SLOT, notify)
  const disposeLocaleSub = ctx.locale.subscribe(notify)
  const disposeErrorSub = ctx.slots.onEntryError((key, registration, error, info) => {
    if (key !== MY_DESKTOP_WIDGET_SLOT || !isStoredEntry(registration)) return
    const widgetId = registration.options.id
    if (typeof widgetId !== 'string' || widgetId.length === 0) return
    crashSeq += 1
    slotCrashSeqById.set(widgetId, crashSeq)
    crashesById.set(widgetId, {
      widgetId,
      message: formatErrorMessage(error),
      abdicated: info.abdicated,
      timestamp: Date.now(),
    })
    notify()
  })

  rebuildSnapshot()

  return {
    registerMeta(meta: MyDesktopWidgetMeta): () => void {
      if (disposed) return () => {}
      const id = meta.id.trim()
      if (id.length === 0) return () => {}
      const normalized: MyDesktopWidgetMeta = { ...meta, id }
      metaById.set(id, normalized)
      notify()
      let active = true
      return () => {
        if (!active) return
        active = false
        if (metaById.get(id) === normalized) {
          metaById.delete(id)
          notify()
        }
      }
    },

    listWidgets(): readonly ResolvedMyDesktopWidget[] {
      return snapshot
    },

    getSnapshot(): readonly ResolvedMyDesktopWidget[] {
      return snapshot
    },

    getMeta(id: string): ResolvedMyDesktopWidget | undefined {
      const fromList = snapshot.find((item) => item.id === id)
      if (fromList !== undefined) return fromList
      const explicit = metaById.get(id)
      if (explicit !== undefined) {
        return resolveFromMeta(id, explicit)
      }
      return undefined
    },

    subscribe(listener: () => void): () => void {
      if (disposed) return () => {}
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    getSlotEntry(id: string): DshSlotStoredEntry | undefined {
      const winners = ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT)
      const winner = winners.find((entry) => entry.options.id === id)
      if (winner !== undefined) return winner
      return ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT).find((entry) => entry.options.id === id)
    },

    isSlotLive(id: string): boolean {
      return ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT).some((entry) => entry.options.id === id)
    },

    isSlotAbdicated(id: string): boolean {
      const hasAny = ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT).some((entry) => entry.options.id === id)
      if (!hasAny) return false
      return !ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT).some((entry) => entry.options.id === id)
    },

    getSlotCrash(id: string, itemId?: string): WidgetSlotCrashRecord | undefined {
      if (itemId !== undefined) {
        const instanceCrash = crashesByInstance.get(itemId)
        if (instanceCrash !== undefined && instanceCrash.widgetId === id) {
          return instanceCrash
        }
        const slotCrash = crashesById.get(id)
        if (slotCrash === undefined) return undefined
        const currentSeq = slotCrashSeqById.get(id) ?? 0
        const clearedSeq = clearedSlotCrashSeqByInstance.get(itemId)
        if (clearedSeq !== undefined && clearedSeq >= currentSeq) {
          return undefined
        }
        return slotCrash
      }
      return crashesById.get(id)
    },

    recordInstanceCrash(widgetId: string, itemId: string, message: string): void {
      if (disposed || widgetId.length === 0 || itemId.length === 0) return
      crashesByInstance.set(itemId, {
        widgetId,
        itemId,
        message: message.trim() || 'Unexpected widget error',
        abdicated: false,
        timestamp: Date.now(),
      })
      notify()
    },

    clearSlotCrash(id: string, itemId?: string): void {
      if (itemId !== undefined) {
        const removedInstance = crashesByInstance.delete(itemId)
        const currentSeq = slotCrashSeqById.get(id)
        if (currentSeq !== undefined) {
          const prevCleared = clearedSlotCrashSeqByInstance.get(itemId)
          clearedSlotCrashSeqByInstance.set(itemId, currentSeq)
          if (prevCleared !== currentSeq || removedInstance) {
            notify()
          }
          return
        }
        if (removedInstance) {
          notify()
        }
        return
      }
      const removedSlot = crashesById.delete(id)
      slotCrashSeqById.delete(id)
      if (removedSlot) {
        notify()
      }
    },

    clearInstanceState(itemId: string): void {
      if (itemId.length === 0) return
      const removedCrash = crashesByInstance.delete(itemId)
      const removedCleared = clearedSlotCrashSeqByInstance.delete(itemId)
      if (removedCrash || removedCleared) {
        notify()
      }
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      disposeSlotSub()
      disposeLocaleSub()
      disposeErrorSub()
      metaById.clear()
      crashesById.clear()
      slotCrashSeqById.clear()
      crashesByInstance.clear()
      clearedSlotCrashSeqByInstance.clear()
      listeners.clear()
      snapshot = []
    },
  }
}
