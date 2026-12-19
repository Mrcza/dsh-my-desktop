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
  type ResolvedWidgetSettingField,
  type ResolvedWidgetSettingOption,
  type WidgetConfigMap,
  type WidgetConfigValue,
  type WidgetSettingField,
  type WidgetSettingOption,
  type WidgetSize,
} from '../../shared/types.ts'
import type { DshClientContext, DshSlotLabel, DshSlotStoredEntry } from '../dsh-types.ts'

const VALID_SIZE_SET: ReadonlySet<string> = new Set(WIDGET_SIZES)
const SETTING_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/u

/** Maximum number of declarative settings fields accepted per widget (Protocol v2). */
export const MAX_WIDGET_SETTINGS_FIELDS = 6 as const

/** Hard ceiling for `text` setting field character length (Protocol v2). */
export const MAX_WIDGET_TEXT_LENGTH = 80 as const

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

function isValidConfigValue(value: unknown): value is WidgetConfigValue {
  if (typeof value === 'string' || typeof value === 'boolean') return true
  return typeof value === 'number' && Number.isFinite(value)
}

function clampNumber(value: number, min?: number, max?: number): number {
  let next = value
  if (min !== undefined && next < min) next = min
  if (max !== undefined && next > max) next = max
  return next
}

function resolveSettingOptions(
  rawOptions: readonly WidgetSettingOption[] | (() => readonly WidgetSettingOption[]),
): readonly ResolvedWidgetSettingOption[] {
  let list: readonly WidgetSettingOption[]
  if (typeof rawOptions === 'function') {
    try {
      const evaluated = rawOptions()
      if (!Array.isArray(evaluated)) return []
      list = evaluated
    } catch {
      return []
    }
  } else if (Array.isArray(rawOptions)) {
    list = rawOptions
  } else {
    return []
  }

  const seenValues = new Set<string>()
  const resolved: ResolvedWidgetSettingOption[] = []
  for (const option of list) {
    if (typeof option !== 'object' || option === null) continue
    if (typeof option.value !== 'string' || option.value.length === 0) continue
    if (seenValues.has(option.value)) continue
    seenValues.add(option.value)
    resolved.push({
      value: option.value,
      label: resolveDynamicText(option.label, option.value),
    })
  }
  return resolved
}

/**
 * Sanitize and localize a widget's declarative `settings` schema.
 * Enforces key syntax, deduplication, the 6-field cap, safe thunk evaluation,
 * non-empty option lists, and bounded numeric/text constraints.
 */
export function sanitizeWidgetSettings(
  fields: readonly WidgetSettingField[] | undefined,
): readonly ResolvedWidgetSettingField[] {
  if (!Array.isArray(fields) || fields.length === 0) return []

  const seenKeys = new Set<string>()
  const result: ResolvedWidgetSettingField[] = []

  for (const field of fields) {
    if (result.length >= MAX_WIDGET_SETTINGS_FIELDS) break
    if (typeof field !== 'object' || field === null) continue
    if (typeof field.key !== 'string' || !SETTING_KEY_PATTERN.test(field.key)) continue
    if (seenKeys.has(field.key)) continue

    const label = resolveDynamicText(field.label, field.key)

    switch (field.type) {
      case 'segmented': {
        const options = resolveSettingOptions(field.options)
        if (options.length === 0) continue
        const validDefault =
          typeof field.defaultValue === 'string' && options.some((o) => o.value === field.defaultValue)
            ? field.defaultValue
            : options[0]!.value
        seenKeys.add(field.key)
        result.push({
          key: field.key,
          type: 'segmented',
          label,
          defaultValue: validDefault,
          options,
        })
        break
      }
      case 'select': {
        const options = resolveSettingOptions(field.options)
        if (options.length === 0) continue
        const validDefault =
          typeof field.defaultValue === 'string' && options.some((o) => o.value === field.defaultValue)
            ? field.defaultValue
            : options[0]!.value
        seenKeys.add(field.key)
        result.push({
          key: field.key,
          type: 'select',
          label,
          defaultValue: validDefault,
          options,
        })
        break
      }
      case 'toggle': {
        seenKeys.add(field.key)
        result.push({
          key: field.key,
          type: 'toggle',
          label,
          defaultValue: typeof field.defaultValue === 'boolean' ? field.defaultValue : false,
        })
        break
      }
      case 'number': {
        let min = typeof field.min === 'number' && Number.isFinite(field.min) ? field.min : undefined
        let max = typeof field.max === 'number' && Number.isFinite(field.max) ? field.max : undefined
        if (min !== undefined && max !== undefined && min > max) {
          const tmp = min
          min = max
          max = tmp
        }
        const step =
          typeof field.step === 'number' && Number.isFinite(field.step) && field.step > 0
            ? field.step
            : undefined
        const unit =
          typeof field.unit === 'string' && field.unit.trim().length > 0
            ? field.unit.trim()
            : undefined
        const rawDefault =
          typeof field.defaultValue === 'number' && Number.isFinite(field.defaultValue)
            ? field.defaultValue
            : (min ?? 0)
        const defaultValue = clampNumber(rawDefault, min, max)
        seenKeys.add(field.key)
        result.push({
          key: field.key,
          type: 'number',
          label,
          defaultValue,
          ...(min !== undefined ? { min } : {}),
          ...(max !== undefined ? { max } : {}),
          ...(step !== undefined ? { step } : {}),
          ...(unit !== undefined ? { unit } : {}),
        })
        break
      }
      case 'text': {
        const rawMaxLen =
          typeof field.maxLength === 'number' && Number.isFinite(field.maxLength) && field.maxLength >= 1
            ? Math.floor(field.maxLength)
            : MAX_WIDGET_TEXT_LENGTH
        const maxLength = Math.min(rawMaxLen, MAX_WIDGET_TEXT_LENGTH)
        const placeholder = resolveOptionalText(field.placeholder)
        const rawDefault = typeof field.defaultValue === 'string' ? field.defaultValue : ''
        seenKeys.add(field.key)
        result.push({
          key: field.key,
          type: 'text',
          label,
          defaultValue: rawDefault.slice(0, maxLength),
          ...(placeholder !== undefined ? { placeholder } : {}),
          maxLength,
        })
        break
      }
      default:
        break
    }
  }

  return result
}

function coerceFieldValue(field: ResolvedWidgetSettingField, candidate: unknown): WidgetConfigValue {
  switch (field.type) {
    case 'segmented':
    case 'select':
      return typeof candidate === 'string' && field.options.some((o) => o.value === candidate)
        ? candidate
        : field.defaultValue
    case 'toggle':
      return typeof candidate === 'boolean' ? candidate : field.defaultValue
    case 'number':
      return typeof candidate === 'number' && Number.isFinite(candidate)
        ? clampNumber(candidate, field.min, field.max)
        : field.defaultValue
    case 'text':
      return typeof candidate === 'string'
        ? candidate.slice(0, field.maxLength)
        : field.defaultValue
  }
}

function buildDefaultConfig(
  rawDefaultConfig: WidgetConfigMap | undefined,
  settings: readonly ResolvedWidgetSettingField[],
): WidgetConfigMap {
  const out: Record<string, WidgetConfigValue> = {}
  if (rawDefaultConfig) {
    for (const [key, value] of Object.entries(rawDefaultConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value
      }
    }
  }
  for (const field of settings) {
    out[field.key] =
      rawDefaultConfig !== undefined && Object.prototype.hasOwnProperty.call(rawDefaultConfig, field.key)
        ? coerceFieldValue(field, rawDefaultConfig[field.key])
        : field.defaultValue
  }
  return out
}

/**
 * Resolve a widget instance's effective configuration by merging stored values
 * with `meta.defaultConfig` and validating/clamping every declared `meta.settings`
 * field while preserving unknown primitive v1 keys.
 */
export function resolveWidgetConfig(
  meta: Pick<ResolvedMyDesktopWidget, 'settings' | 'defaultConfig'> | undefined,
  rawConfig: WidgetConfigMap | undefined,
): WidgetConfigMap {
  const out: Record<string, WidgetConfigValue> = {}
  if (meta?.defaultConfig) {
    for (const [key, value] of Object.entries(meta.defaultConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value
      }
    }
  }
  if (rawConfig) {
    for (const [key, value] of Object.entries(rawConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value
      }
    }
  }
  if (meta?.settings) {
    for (const field of meta.settings) {
      const hasRaw =
        rawConfig !== undefined && Object.prototype.hasOwnProperty.call(rawConfig, field.key)
      const candidate = hasRaw ? rawConfig[field.key] : out[field.key]
      out[field.key] = coerceFieldValue(field, candidate)
    }
  }
  return out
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
    const settings = sanitizeWidgetSettings(meta.settings)
    const defaultConfig = buildDefaultConfig(meta.defaultConfig, settings)
    return {
      id,
      ...(pluginName !== undefined ? { pluginName } : {}),
      ...(meta.panelId !== undefined ? { panelId: meta.panelId } : {}),
      title: resolveDynamicText(meta.title, id),
      ...(description !== undefined ? { description } : {}),
      sizes,
      defaultSize,
      settings,
      defaultConfig,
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
      settings: [],
      defaultConfig: {},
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
