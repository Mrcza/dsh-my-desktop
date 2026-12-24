/**
 * Open widget metadata registry (`ctx.reflect.provide('myDesktopWidgets', ...)`)
 * and automatic fallback discovery for third-party `my-desktop.widget` slot entries.
 *
 * Tracks DSH slot error/abdication events via `ctx.slots.onEntryError` with
 * per-instance (`itemId`) crash & retry isolation so sibling instances of the
 * same widget never cross-talk, and prunes stale crash records whenever a slot
 * entry is unregistered.
 *
 * Hardening guarantees:
 * - Strict runtime `typeof` validation and length clamping for all third-party
 *   metadata (`id`, `pluginName`, `panelId`, `title`, `description`, settings).
 * - Per-ID registration stack with duplicate-ID warning so disposing a later
 *   conflicting registration restores the earlier metadata instead of degrading it.
 * - Reserved `my-desktop:` namespace protection preventing third-party widgets
 *   from shadowing built-in widgets or spoofing the built-in gallery group.
 * - Cordis `LOADING -> ACTIVE` service-readiness scheduler so `main` child-slot
 *   declaration waits until `myDesktopWidgets` is ACTIVE.
 */
import {
  MAX_WIDGET_TEXT_LENGTH,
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

/** Reserved widget ID prefix owned exclusively by MyDesktop's built-in widgets. */
export const RESERVED_BUILTIN_WIDGET_PREFIX = 'my-desktop:' as const

/** Canonical package name for MyDesktop's built-in widgets. */
export const BUILTIN_WIDGET_PLUGIN_NAME = 'dsh-my-desktop' as const

/** Maximum number of declarative settings fields accepted per widget (Protocol v2). */
export const MAX_WIDGET_SETTINGS_FIELDS = 6 as const

/** Maximum number of options accepted per `segmented` / `select` setting field. */
export const MAX_WIDGET_SETTING_OPTIONS = 24 as const

/** Maximum accepted character length for widget IDs. */
export const MAX_WIDGET_ID_LENGTH = 120 as const

/** Maximum accepted character length for `pluginName` / `panelId` identifiers. */
export const MAX_WIDGET_IDENTIFIER_LENGTH = 128 as const

/** Maximum accepted character length for widget titles. */
export const MAX_WIDGET_TITLE_LENGTH = 80 as const

/** Maximum accepted character length for widget descriptions. */
export const MAX_WIDGET_DESCRIPTION_LENGTH = 200 as const

/** Maximum accepted character length for setting labels and option labels. */
export const MAX_WIDGET_SETTING_LABEL_LENGTH = 64 as const

/** Maximum accepted character length for numeric setting unit suffixes. */
export const MAX_WIDGET_SETTING_UNIT_LENGTH = 16 as const

export { MAX_WIDGET_TEXT_LENGTH }

/** Crash state captured when a widget throws inside DSH's SlotErrorBoundary or a card boundary. */
export interface WidgetSlotCrashRecord {
  readonly widgetId: string
  readonly itemId?: string
  readonly message: string
  readonly abdicated: boolean
  readonly timestamp: number
  /** Specific slot entry associated with this crash record, if known. */
  readonly entry?: DshSlotStoredEntry
}

/** Extended internal registry face consumed by MyDesktop UI components. */
export interface MyDesktopWidgetRegistryHandle extends MyDesktopWidgetsService {
  /** Register metadata for a built-in `my-desktop:*` widget (internal use only). */
  registerBuiltinMeta(meta: MyDesktopWidgetMeta): () => void
  /** Return a restricted public facade safe to expose via `ctx.reflect.provide`. */
  toPublicService(): MyDesktopWidgetsService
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

interface MetaRegistrationRecord {
  readonly meta: MyDesktopWidgetMeta
  readonly builtin: boolean
}

function clampString(value: string, maxLength: number): string {
  return value.length > maxLength ? value.slice(0, maxLength) : value
}

function sanitizeOptionalIdentifier(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (trimmed.length === 0) return undefined
  return clampString(trimmed, maxLength)
}

function sanitizeSizes(sizes: readonly WidgetSize[] | undefined): readonly WidgetSize[] {
  if (!Array.isArray(sizes) || sizes.length === 0) return ['2x2']
  const seen = new Set<WidgetSize>()
  const result: WidgetSize[] = []
  for (const size of sizes) {
    if (typeof size === 'string' && VALID_SIZE_SET.has(size) && !seen.has(size as WidgetSize)) {
      seen.add(size as WidgetSize)
      result.push(size as WidgetSize)
    }
  }
  return result.length > 0 ? result : ['2x2']
}

function resolveDynamicText(
  value: DshSlotLabel | undefined,
  fallback: string,
  maxLength: number = MAX_WIDGET_TITLE_LENGTH,
): string {
  const safeFallback = clampString(fallback, maxLength)
  if (typeof value === 'function') {
    try {
      const resolved = value()
      if (typeof resolved === 'string') {
        const trimmed = resolved.trim()
        if (trimmed.length > 0) return clampString(trimmed, maxLength)
      }
      return safeFallback
    } catch {
      return safeFallback
    }
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed.length > 0) return clampString(trimmed, maxLength)
  }
  return safeFallback
}

function resolveOptionalText(
  value: DshSlotLabel | undefined,
  maxLength: number = MAX_WIDGET_DESCRIPTION_LENGTH,
): string | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'function') {
    try {
      const resolved = value()
      if (typeof resolved === 'string') {
        const trimmed = resolved.trim()
        return trimmed.length > 0 ? clampString(trimmed, maxLength) : undefined
      }
      return undefined
    } catch {
      return undefined
    }
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? clampString(trimmed, maxLength) : undefined
  }
  return undefined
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
    if (resolved.length >= MAX_WIDGET_SETTING_OPTIONS) break
    if (typeof option !== 'object' || option === null) continue
    if (typeof option.value !== 'string' || option.value.length === 0) continue
    const clampedValue = clampString(option.value, MAX_WIDGET_TEXT_LENGTH)
    if (seenValues.has(clampedValue)) continue
    seenValues.add(clampedValue)
    resolved.push({
      value: clampedValue,
      label: resolveDynamicText(option.label, clampedValue, MAX_WIDGET_SETTING_LABEL_LENGTH),
    })
  }
  return resolved
}

/**
 * Sanitize and localize a widget's declarative `settings` schema.
 * Enforces key syntax, deduplication, the 6-field cap, option count limits,
 * safe thunk evaluation, non-empty option lists, and bounded numeric/text constraints.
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

    const label = resolveDynamicText(field.label, field.key, MAX_WIDGET_SETTING_LABEL_LENGTH)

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
        const unit = sanitizeOptionalIdentifier(field.unit, MAX_WIDGET_SETTING_UNIT_LENGTH)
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
        const placeholder = resolveOptionalText(field.placeholder, MAX_WIDGET_TEXT_LENGTH)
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
  if (rawDefaultConfig && typeof rawDefaultConfig === 'object') {
    for (const [key, value] of Object.entries(rawDefaultConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = typeof value === 'string' ? clampString(value, MAX_WIDGET_TEXT_LENGTH) : value
      }
    }
  }
  for (const field of settings) {
    out[field.key] =
      rawDefaultConfig !== undefined &&
      typeof rawDefaultConfig === 'object' &&
      rawDefaultConfig !== null &&
      Object.prototype.hasOwnProperty.call(rawDefaultConfig, field.key)
        ? coerceFieldValue(field, rawDefaultConfig[field.key])
        : field.defaultValue
  }
  return out
}

export interface WidgetNumberDraftResult {
  readonly valid: boolean
  readonly inRange: boolean
  readonly value?: number
  readonly clamped?: number
}

/**
 * Parse a user's intermediate text draft for a declarative `number` setting.
 *
 * Returns `inRange: false` while the typed number is outside `[min, max]` so
 * UI inputs can keep the local string draft while typing multi-digit numbers
 * (for example typing `"6"` on the way to `"65"` with `min: 10`), and commit
 * `clamped` only on blur/Enter or once the value is valid and in-range.
 */
export function parseWidgetNumberDraft(
  raw: string,
  bounds?: { readonly min?: number; readonly max?: number },
): WidgetNumberDraftResult {
  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    return { valid: false, inRange: false }
  }
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) {
    return { valid: false, inRange: false }
  }
  const clamped = clampNumber(parsed, bounds?.min, bounds?.max)
  return {
    valid: true,
    inRange: clamped === parsed,
    value: parsed,
    clamped,
  }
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
  if (rawConfig && typeof rawConfig === 'object') {
    for (const [key, value] of Object.entries(rawConfig)) {
      if (isValidConfigValue(value)) {
        out[key] = value
      }
    }
  }
  if (meta?.settings) {
    for (const field of meta.settings) {
      const hasRaw =
        rawConfig !== undefined &&
        typeof rawConfig === 'object' &&
        rawConfig !== null &&
        Object.prototype.hasOwnProperty.call(rawConfig, field.key)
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

function isReservedBuiltinId(id: string): boolean {
  return id.startsWith(RESERVED_BUILTIN_WIDGET_PREFIX)
}

function isThirdPartyReservedSlotEntry(id: string, entry: DshSlotStoredEntry): boolean {
  if (!isReservedBuiltinId(id)) return false
  const entryModule = sanitizeOptionalIdentifier(entry.module, MAX_WIDGET_IDENTIFIER_LENGTH)
  return entryModule !== undefined && entryModule !== BUILTIN_WIDGET_PLUGIN_NAME
}

/**
 * Schedule `onActive` only once `serviceName` is readable via strict `ctx.get(serviceName)`.
 *
 * In Cordis, `ctx.reflect.provide(serviceName, value)` runs while the providing
 * fiber is still `LOADING`, so strict `ctx.get(serviceName)` returns `undefined`
 * until `apply()` finishes and the fiber transitions to `ACTIVE`. Deferring
 * child-slot declaration (`my-desktop.widget`) via this helper guarantees that
 * pre-loaded third-party plugins (and hot-reload re-mounts) always receive the
 * live `myDesktopWidgets` service inside their `ctx.slots.inject(...)` callback.
 */
export function scheduleWhenServiceActive(
  ctx: Pick<DshClientContext, 'get'> & Partial<Pick<DshClientContext, 'on'>>,
  serviceName: string,
  onActive: () => (() => void) | void,
): () => void {
  let disposed = false
  let started = false
  let disposeActive: (() => void) | undefined
  let fallbackTimer: ReturnType<typeof setTimeout> | undefined
  const unsubs: Array<() => void> = []

  const clearListeners = (): void => {
    if (fallbackTimer !== undefined) {
      clearTimeout(fallbackTimer)
      fallbackTimer = undefined
    }
    while (unsubs.length > 0) {
      const unsub = unsubs.pop()
      try {
        unsub?.()
      } catch {
        // Ignore teardown errors on auxiliary Cordis listeners.
      }
    }
  }

  const tryStart = (): void => {
    if (disposed || started) return
    if (ctx.get(serviceName) === undefined) return
    started = true
    clearListeners()
    const cleanup = onActive()
    if (typeof cleanup === 'function') {
      if (disposed) {
        cleanup()
      } else {
        disposeActive = cleanup
      }
    }
  }

  tryStart()

  if (!started && !disposed) {
    if (typeof ctx.on === 'function') {
      unsubs.push(
        ctx.on('internal/service', () => {
          tryStart()
        }),
      )
      unsubs.push(
        ctx.on('internal/status', () => {
          tryStart()
        }),
      )
      unsubs.push(
        ctx.on('ready', () => {
          tryStart()
        }),
      )
    }
    queueMicrotask(() => {
      tryStart()
    })
    fallbackTimer = setTimeout(() => {
      fallbackTimer = undefined
      tryStart()
    }, 0)
  }

  return () => {
    if (disposed) return
    disposed = true
    clearListeners()
    const cleanup = disposeActive
    disposeActive = undefined
    cleanup?.()
  }
}

/**
 * Create the MyDesktop open widget registry bound to DSH's `slots` and `locale` services.
 * @param ctx - Client Cordis context owning the registry lifetime.
 * @returns Registry handle exposing both the public `MyDesktopWidgetsService` and internal slot telemetry.
 */
export function createMyDesktopWidgetRegistry(ctx: DshClientContext): MyDesktopWidgetRegistryHandle {
  const metaStackById = new Map<string, MetaRegistrationRecord[]>()
  const warnedThirdPartyReservedEntries = new WeakSet<DshSlotStoredEntry>()
  const crashesById = new Map<string, WidgetSlotCrashRecord>()
  const slotCrashSeqById = new Map<string, number>()
  const crashesByInstance = new Map<string, WidgetSlotCrashRecord>()
  const clearedSlotCrashSeqByInstance = new Map<string, number>()
  const listeners = new Set<() => void>()
  let snapshot: readonly ResolvedMyDesktopWidget[] = []
  let crashSeq = 0
  let disposed = false

  const getActiveMetaRecord = (id: string): MetaRegistrationRecord | undefined => {
    const stack = metaStackById.get(id)
    if (!stack || stack.length === 0) return undefined
    return stack[stack.length - 1]
  }

  const findLiveWinner = (id: string): DshSlotStoredEntry | undefined =>
    ctx.slots
      .entriesOfSlot(MY_DESKTOP_WIDGET_SLOT)
      .find((entry) => entry.options.id === id && !isThirdPartyReservedSlotEntry(id, entry))

  const findEffectiveEntry = (id: string): DshSlotStoredEntry | undefined => {
    const winner = findLiveWinner(id)
    if (winner !== undefined) return winner
    const crashedEntry = crashesById.get(id)?.entry
    const allEntries = ctx.slots
      .entries(MY_DESKTOP_WIDGET_SLOT)
      .filter((entry) => !isThirdPartyReservedSlotEntry(id, entry))
    if (crashedEntry !== undefined && allEntries.includes(crashedEntry)) {
      return crashedEntry
    }
    return allEntries.find((entry) => entry.options.id === id)
  }

  const isCrashValidForCurrentSlot = (
    record: WidgetSlotCrashRecord,
    liveWinnerById: ReadonlyMap<string, DshSlotStoredEntry>,
    allEntriesSet: ReadonlySet<DshSlotStoredEntry>,
  ): boolean => {
    const liveWinner = liveWinnerById.get(record.widgetId)
    if (liveWinner !== undefined) {
      // A healthy live winner took over (either fallback promotion or hot replacement):
      // any crash tied to a different entry is stale and MUST NOT mask the healthy winner.
      if (record.entry !== undefined && record.entry !== liveWinner) {
        return false
      }
      return true
    }
    // No live winner: keep crash only while its entry still exists in the ledger.
    if (record.entry !== undefined) {
      return allEntriesSet.has(record.entry)
    }
    return false
  }

  const resolveFromMeta = (
    id: string,
    meta: MyDesktopWidgetMeta,
    slotEntry?: DshSlotStoredEntry,
  ): ResolvedMyDesktopWidget => {
    const sizes = sanitizeSizes(meta.sizes)
    const defaultSize =
      typeof meta.defaultSize === 'string' && sizes.includes(meta.defaultSize)
        ? meta.defaultSize
        : (sizes[0] ?? '2x2')
    const pluginName =
      sanitizeOptionalIdentifier(meta.pluginName, MAX_WIDGET_IDENTIFIER_LENGTH) ??
      sanitizeOptionalIdentifier(slotEntry?.module, MAX_WIDGET_IDENTIFIER_LENGTH)
    const panelId = sanitizeOptionalIdentifier(meta.panelId, MAX_WIDGET_IDENTIFIER_LENGTH)
    const description = resolveOptionalText(meta.description, MAX_WIDGET_DESCRIPTION_LENGTH)
    const settings = sanitizeWidgetSettings(meta.settings)
    const defaultConfig = buildDefaultConfig(meta.defaultConfig, settings)
    return {
      id,
      ...(pluginName !== undefined ? { pluginName } : {}),
      ...(panelId !== undefined ? { panelId } : {}),
      title: resolveDynamicText(meta.title, id, MAX_WIDGET_TITLE_LENGTH),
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
    const pluginName = sanitizeOptionalIdentifier(slotEntry.module, MAX_WIDGET_IDENTIFIER_LENGTH)
    return {
      id,
      ...(pluginName !== undefined ? { pluginName } : {}),
      title: resolveDynamicText(slotEntry.options.label, id, MAX_WIDGET_TITLE_LENGTH),
      sizes: ['2x2'],
      defaultSize: '2x2',
      settings: [],
      defaultConfig: {},
      fromSlotFallback: true,
    }
  }

  const pruneStaleCrashes = (
    liveWidgetIds: ReadonlySet<string>,
    allEntries: readonly DshSlotStoredEntry[],
    winners: readonly DshSlotStoredEntry[],
  ): void => {
    const allEntriesSet = new Set<DshSlotStoredEntry>(allEntries)
    const liveWinnerById = new Map<string, DshSlotStoredEntry>()
    for (const winner of winners) {
      const id = winner.options.id
      if (typeof id === 'string' && id.length > 0 && !liveWinnerById.has(id)) {
        liveWinnerById.set(id, winner)
      }
    }

    for (const [widgetId, record] of [...crashesById.entries()]) {
      if (
        !liveWidgetIds.has(widgetId) ||
        !isCrashValidForCurrentSlot(record, liveWinnerById, allEntriesSet)
      ) {
        crashesById.delete(widgetId)
        slotCrashSeqById.delete(widgetId)
      }
    }
    for (const [instanceId, record] of [...crashesByInstance.entries()]) {
      const stillValid =
        liveWidgetIds.has(record.widgetId) &&
        (record.entry === undefined ||
          isCrashValidForCurrentSlot(record, liveWinnerById, allEntriesSet))
      if (!stillValid) {
        crashesByInstance.delete(instanceId)
        clearedSlotCrashSeqByInstance.delete(instanceId)
      }
    }
  }

  const rebuildSnapshot = (): void => {
    const slotEntries = ctx.slots.entries(MY_DESKTOP_WIDGET_SLOT)
    const winners = ctx.slots.entriesOfSlot(MY_DESKTOP_WIDGET_SLOT)
    const seenIds = new Set<string>()
    const next: ResolvedMyDesktopWidget[] = []

    // Prefer live winners when resolving metadata/fallback entries for duplicate IDs.
    const orderedEntries = [...winners, ...slotEntries]
    for (const entry of orderedEntries) {
      const rawId = entry.options.id
      if (typeof rawId !== 'string') continue
      const id = clampString(rawId.trim(), MAX_WIDGET_ID_LENGTH)
      if (id.length === 0 || seenIds.has(id)) continue

      if (isThirdPartyReservedSlotEntry(id, entry)) {
        if (!warnedThirdPartyReservedEntries.has(entry)) {
          warnedThirdPartyReservedEntries.add(entry)
          console.warn(
            `[dsh-my-desktop] ignoring third-party widget slot entry "${id}" from "${entry.module}" because "${RESERVED_BUILTIN_WIDGET_PREFIX}" is reserved for built-in widgets.`,
          )
        }
        continue
      }

      seenIds.add(id)
      const explicit = getActiveMetaRecord(id)
      if (explicit !== undefined) {
        next.push(resolveFromMeta(id, explicit.meta, entry))
      } else {
        next.push(resolveFromSlotFallback(id, entry))
      }
    }

    pruneStaleCrashes(seenIds, slotEntries, winners)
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

  const registerMetaInternal = (
    meta: MyDesktopWidgetMeta,
    options: { readonly builtin: boolean; readonly rejectReservedNamespace: boolean },
  ): (() => void) => {
    if (disposed) return () => {}
    if (typeof meta !== 'object' || meta === null || typeof meta.id !== 'string') {
      console.warn('[dsh-my-desktop] ignoring invalid widget metadata registration (missing string id).')
      return () => {}
    }
    const id = clampString(meta.id.trim(), MAX_WIDGET_ID_LENGTH)
    if (id.length === 0) return () => {}

    const pluginName = sanitizeOptionalIdentifier(meta.pluginName, MAX_WIDGET_IDENTIFIER_LENGTH)
    if (isReservedBuiltinId(id)) {
      if (options.rejectReservedNamespace || (!options.builtin && pluginName !== BUILTIN_WIDGET_PLUGIN_NAME)) {
        console.warn(
          `[dsh-my-desktop] rejected widget metadata registration for reserved built-in id "${id}". Use your own "<plugin>:<widget>" prefix instead.`,
        )
        return () => {}
      }
    }

    const existingStack = metaStackById.get(id)
    if (existingStack && existingStack.length > 0) {
      if (!options.builtin && existingStack.some((item) => item.builtin)) {
        console.warn(
          `[dsh-my-desktop] rejected duplicate widget metadata registration for built-in id "${id}".`,
        )
        return () => {}
      }
      console.warn(
        `[dsh-my-desktop] duplicate widget metadata registration for id "${id}"; stacking registration (depth=${existingStack.length + 1}).`,
      )
    }

    const normalized: MyDesktopWidgetMeta = {
      ...meta,
      id,
      ...(options.builtin ? { pluginName: BUILTIN_WIDGET_PLUGIN_NAME } : {}),
    }
    const record: MetaRegistrationRecord = {
      meta: normalized,
      builtin: options.builtin,
    }

    if (existingStack) {
      existingStack.push(record)
    } else {
      metaStackById.set(id, [record])
    }
    notify()

    let active = true
    return () => {
      if (!active) return
      active = false
      const stack = metaStackById.get(id)
      if (!stack) return
      const idx = stack.indexOf(record)
      if (idx >= 0) {
        stack.splice(idx, 1)
        if (stack.length === 0) {
          metaStackById.delete(id)
        }
        notify()
      }
    }
  }

  const disposeSlotSub = ctx.slots.subscribe(MY_DESKTOP_WIDGET_SLOT, notify)
  const disposeLocaleSub = ctx.locale.subscribe(notify)
  const disposeErrorSub = ctx.slots.onEntryError((key, registration, error, info) => {
    if (key !== MY_DESKTOP_WIDGET_SLOT || !isStoredEntry(registration)) return
    const widgetId = registration.options.id
    if (typeof widgetId !== 'string' || widgetId.length === 0) return
    if (isThirdPartyReservedSlotEntry(widgetId, registration)) return
    // If another healthy entry is already the live winner for this widget ID
    // (for example fallback promotion upon abdication), do NOT record a crash
    // that would mask the healthy winner.
    const currentWinner = findLiveWinner(widgetId)
    if (currentWinner !== undefined && currentWinner !== registration) {
      notify()
      return
    }
    crashSeq += 1
    slotCrashSeqById.set(widgetId, crashSeq)
    crashesById.set(widgetId, {
      widgetId,
      message: formatErrorMessage(error),
      abdicated: info.abdicated,
      timestamp: Date.now(),
      entry: registration,
    })
    notify()
  })

  rebuildSnapshot()

  const handle: MyDesktopWidgetRegistryHandle = {
    registerMeta(meta: MyDesktopWidgetMeta): () => void {
      return registerMetaInternal(meta, {
        builtin: false,
        rejectReservedNamespace: false,
      })
    },

    registerBuiltinMeta(meta: MyDesktopWidgetMeta): () => void {
      return registerMetaInternal(meta, {
        builtin: true,
        rejectReservedNamespace: false,
      })
    },

    toPublicService(): MyDesktopWidgetsService {
      return {
        registerMeta(meta: MyDesktopWidgetMeta): () => void {
          return registerMetaInternal(meta, {
            builtin: false,
            rejectReservedNamespace: true,
          })
        },
        listWidgets: () => handle.listWidgets(),
        getMeta: (id: string) => handle.getMeta(id),
        subscribe: (listener: () => void) => handle.subscribe(listener),
      }
    },

    listWidgets(): readonly ResolvedMyDesktopWidget[] {
      return snapshot
    },

    getSnapshot(): readonly ResolvedMyDesktopWidget[] {
      return snapshot
    },

    getMeta(id: string): ResolvedMyDesktopWidget | undefined {
      if (typeof id !== 'string') return undefined
      const fromList = snapshot.find((item) => item.id === id)
      if (fromList !== undefined) return fromList
      const explicit = getActiveMetaRecord(id)
      if (explicit !== undefined) {
        return resolveFromMeta(id, explicit.meta)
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
      return findEffectiveEntry(id)
    },

    isSlotLive(id: string): boolean {
      return findLiveWinner(id) !== undefined
    },

    isSlotAbdicated(id: string): boolean {
      const hasAny = ctx.slots
        .entries(MY_DESKTOP_WIDGET_SLOT)
        .some((entry) => entry.options.id === id && !isThirdPartyReservedSlotEntry(id, entry))
      if (!hasAny) return false
      return findLiveWinner(id) === undefined
    },

    getSlotCrash(id: string, itemId?: string): WidgetSlotCrashRecord | undefined {
      if (typeof itemId === 'string' && itemId.startsWith('preview:')) {
        return undefined
      }
      const currentWinner = findLiveWinner(id)
      const matchesCurrentWinner = (record: WidgetSlotCrashRecord): boolean => {
        if (currentWinner !== undefined && record.entry !== undefined && record.entry !== currentWinner) {
          return false
        }
        return true
      }
      if (itemId !== undefined) {
        const instanceCrash = crashesByInstance.get(itemId)
        if (
          instanceCrash !== undefined &&
          instanceCrash.widgetId === id &&
          matchesCurrentWinner(instanceCrash)
        ) {
          return instanceCrash
        }
        const slotCrash = crashesById.get(id)
        if (slotCrash === undefined || !matchesCurrentWinner(slotCrash)) return undefined
        const currentSeq = slotCrashSeqById.get(id) ?? 0
        const clearedSeq = clearedSlotCrashSeqByInstance.get(itemId)
        if (clearedSeq !== undefined && clearedSeq >= currentSeq) {
          return undefined
        }
        return slotCrash
      }
      const slotCrash = crashesById.get(id)
      if (slotCrash === undefined || !matchesCurrentWinner(slotCrash)) return undefined
      return slotCrash
    },

    recordInstanceCrash(widgetId: string, itemId: string, message: string): void {
      if (disposed || widgetId.length === 0 || itemId.length === 0) return
      // Gallery previews are strictly isolated and must never pollute global or desktop crash state.
      if (itemId.startsWith('preview:')) return
      const currentEntry = findEffectiveEntry(widgetId)
      crashesByInstance.set(itemId, {
        widgetId,
        itemId,
        message: message.trim() || 'Unexpected widget error',
        abdicated: false,
        timestamp: Date.now(),
        ...(currentEntry !== undefined ? { entry: currentEntry } : {}),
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
      metaStackById.clear()
      crashesById.clear()
      slotCrashSeqById.clear()
      crashesByInstance.clear()
      clearedSlotCrashSeqByInstance.clear()
      listeners.clear()
      snapshot = []
    },
  }

  return handle
}
