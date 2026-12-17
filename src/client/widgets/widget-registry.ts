/**
 * Open widget metadata registry (`ctx.reflect.provide('launchpadWidgets', ...)`)
 * and automatic fallback discovery for third-party `launchpad.widget` slot entries.
 *
 * Also tracks DSH slot error/abdication events via `ctx.slots.onEntryError` so
 * a crashing third-party widget always renders Launchpad's localized Retry /
 * Remove fallback card instead of an empty abdicated slot anchor.
 */
import {
  LAUNCHPAD_WIDGET_SLOT,
  WIDGET_SIZES,
  type LaunchpadWidgetMeta,
  type LaunchpadWidgetsService,
  type ResolvedLaunchpadWidget,
  type WidgetSize,
} from '../../shared/types.ts'
import type { DshClientContext, DshSlotLabel, DshSlotStoredEntry } from '../dsh-types.ts'

const VALID_SIZE_SET: ReadonlySet<string> = new Set(WIDGET_SIZES)

/** Crash state captured when DSH's inner SlotErrorBoundary abdicates a widget entry. */
export interface WidgetSlotCrashRecord {
  readonly widgetId: string
  readonly message: string
  readonly abdicated: boolean
  readonly timestamp: number
}

/** Extended internal registry face consumed by Launchpad UI components. */
export interface LaunchpadWidgetRegistryHandle extends LaunchpadWidgetsService {
  /** Read the current immutable widget list snapshot (reference-stable between mutations). */
  getSnapshot(): readonly ResolvedLaunchpadWidget[]
  /** Return the raw `launchpad.widget` slot entry for an ID, even if abdicated. */
  getSlotEntry(id: string): DshSlotStoredEntry | undefined
  /** Whether the slot entry exists in the ledger and has NOT abdicated. */
  isSlotLive(id: string): boolean
  /** Whether the slot entry exists in the ledger but abdicated after throwing. */
  isSlotAbdicated(id: string): boolean
  /** Latest error caught by DSH's inner SlotErrorBoundary for this widget ID, if any. */
  getSlotCrash(id: string): WidgetSlotCrashRecord | undefined
  /** Clear recorded slot crash state before retrying a widget render. */
  clearSlotCrash(id: string): void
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
 * Create the Launchpad open widget registry bound to DSH's `slots` and `locale` services.
 * @param ctx - Client Cordis context owning the registry lifetime.
 * @returns Registry handle exposing both the public `LaunchpadWidgetsService` and internal slot telemetry.
 */
export function createLaunchpadWidgetRegistry(ctx: DshClientContext): LaunchpadWidgetRegistryHandle {
  const metaById = new Map<string, LaunchpadWidgetMeta>()
  const crashesById = new Map<string, WidgetSlotCrashRecord>()
  const listeners = new Set<() => void>()
  let snapshot: readonly ResolvedLaunchpadWidget[] = []
  let disposed = false

  const resolveFromMeta = (
    id: string,
    meta: LaunchpadWidgetMeta,
    slotEntry?: DshSlotStoredEntry,
  ): ResolvedLaunchpadWidget => {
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
  ): ResolvedLaunchpadWidget => {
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

  const rebuildSnapshot = (): void => {
    const slotEntries = ctx.slots.entries(LAUNCHPAD_WIDGET_SLOT)
    const seenIds = new Set<string>()
    const next: ResolvedLaunchpadWidget[] = []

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

    snapshot = next
  }

  const notify = (): void => {
    if (disposed) return
    rebuildSnapshot()
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        console.error('[dsh-launchpad] widget registry listener failed:', error)
      }
    }
  }

  const disposeSlotSub = ctx.slots.subscribe(LAUNCHPAD_WIDGET_SLOT, notify)
  const disposeLocaleSub = ctx.locale.subscribe(notify)
  const disposeErrorSub = ctx.slots.onEntryError((key, registration, error, info) => {
    if (key !== LAUNCHPAD_WIDGET_SLOT || !isStoredEntry(registration)) return
    const widgetId = registration.options.id
    if (typeof widgetId !== 'string' || widgetId.length === 0) return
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
    registerMeta(meta: LaunchpadWidgetMeta): () => void {
      if (disposed) return () => {}
      const id = meta.id.trim()
      if (id.length === 0) return () => {}
      const normalized: LaunchpadWidgetMeta = { ...meta, id }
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

    listWidgets(): readonly ResolvedLaunchpadWidget[] {
      return snapshot
    },

    getSnapshot(): readonly ResolvedLaunchpadWidget[] {
      return snapshot
    },

    getMeta(id: string): ResolvedLaunchpadWidget | undefined {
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
      const winners = ctx.slots.entriesOfSlot(LAUNCHPAD_WIDGET_SLOT)
      const winner = winners.find((entry) => entry.options.id === id)
      if (winner !== undefined) return winner
      return ctx.slots.entries(LAUNCHPAD_WIDGET_SLOT).find((entry) => entry.options.id === id)
    },

    isSlotLive(id: string): boolean {
      return ctx.slots.entriesOfSlot(LAUNCHPAD_WIDGET_SLOT).some((entry) => entry.options.id === id)
    },

    isSlotAbdicated(id: string): boolean {
      const hasAny = ctx.slots.entries(LAUNCHPAD_WIDGET_SLOT).some((entry) => entry.options.id === id)
      if (!hasAny) return false
      return !ctx.slots.entriesOfSlot(LAUNCHPAD_WIDGET_SLOT).some((entry) => entry.options.id === id)
    },

    getSlotCrash(id: string): WidgetSlotCrashRecord | undefined {
      return crashesById.get(id)
    },

    clearSlotCrash(id: string): void {
      if (crashesById.delete(id)) {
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
      listeners.clear()
      snapshot = []
    },
  }
}
