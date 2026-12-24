/**
 * Dual-source reactive plugin discovery hook for `dsh-my-desktop`.
 *
 * Merges:
 * 1. Live `sidebar.panellist` slot registrations (Class A apps with full pages).
 * 2. Enabled bundles from the optional, explicitly injected Plugin Manager
 *    remote bridge (`bridge.getSnapshot().pluginManager?.listBundles({})`)
 *    enriched with `settings.section`, `plugins.bundle.config`, `plugins.row.config`,
 *    and loaded client modules (`ctx.get('modules')?.loadCache`) to classify
 *    Class B (config/UI plugins) vs Class C (background plugins) and attach
 *    `packageName` + custom `iconUrl` onto Class A apps without duplication.
 *
 * Uses real rc.4 `ClientModuleLoader` signals (`manifest`, `entries`, `loadCache`,
 * `activeRecords`, `importError`, `subscribeModules`) plus a quiet tick to determine
 * when client modules have settled. If the loader cannot be proven settled, layout
 * reconciliation stays append-only and never prunes saved items.
 *
 * If `pluginManager.listBundles` is absent or unauthorized, enters a stable
 * non-pruning terminal state (new Class A apps persist, saved items are never pruned).
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { mergePluginSources, readableBundleTitle } from '../../shared/plugin-merge.ts'
import type {
  BundleSource,
  DiscoveredApp,
  SidebarPanelSource,
} from '../../shared/types.ts'
import type {
  DshBundleInfo,
  DshClientContext,
  DshClientModuleEntry,
  DshClientModulesService,
  DshSlotLabel,
} from '../dsh-types.ts'
import type {
  PluginManagerBridge,
  PluginManagerBridgeSnapshot,
} from './plugin-manager-bridge.ts'

interface RemoteAccessLookup {
  whenAccess?(
    action: string,
    callback: () => (() => void) | Iterable<() => void>,
  ): () => void
}

const DISCOVERY_SLOTS = [
  'sidebar.panellist',
  'settings.section',
  'plugins.bundle.config',
  'plugins.row.config',
] as const

const NOOP_SUBSCRIBE = (): (() => void) => () => {}

const EMPTY_BRIDGE_SNAPSHOT: PluginManagerBridgeSnapshot = Object.freeze({
  pluginManager: undefined,
  revision: 0,
})

function resolveSlotLabel(label: DshSlotLabel | undefined): string | undefined {
  if (typeof label === 'function') {
    try {
      return label()
    } catch (_err: unknown) {
      // Defensive against faulty third-party label thunks so one plugin cannot break discovery.
      return undefined
    }
  }
  return label
}

function normalizeModuleId(id: string): string {
  const trimmed = id.trim()
  if (trimmed.endsWith('/client')) return trimmed.slice(0, -'/client'.length)
  return trimmed
}

function recordModuleId(target: Set<string>, rawId: string): void {
  const trimmed = rawId.trim()
  if (trimmed.length === 0) return
  target.add(trimmed)
  const normalized = normalizeModuleId(trimmed)
  if (normalized.length > 0) target.add(normalized)
}

const MAX_EXPECTED_MODULES_DEPTH = 3

const SAFE_BASE64_IMAGE_DATA_URL_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif|avif|svg\+xml)(?:;[a-z0-9.+-]+=[^;,\s]+)*;base64,[a-z0-9+/=]+$/i

const SAFE_SVG_DATA_URL_RE =
  /^data:image\/svg\+xml(?:;(?:[a-z0-9.+-]+=[^;,\s]+|utf8))*,(.+)$/i

const DANGEROUS_SVG_CONTENT_RE =
  /<script\b|\bon[a-z]+\s*=|javascript:|<foreignobject\b|data:text\/html/i

const SAFE_RELATIVE_ICON_PATH_RE =
  /^\/(?![/\\])[^\s\u0000-\u001f\u007f\\]+$/

const CONTROL_CHAR_RE = /[\u0000-\u001f\u007f]/

/**
 * Validate a plugin icon URL against a strict protocol whitelist.
 *
 * Allows only:
 * - Base64 `data:image/(png|jpeg|jpg|webp|gif|avif|svg+xml)` data URLs.
 * - Inline non-base64 `data:image/svg+xml,...` data URLs without active script content.
 * - Controlled same-origin relative paths starting with a single `/` (never `//` or `/\`).
 *
 * Rejects `http:`, `https:`, `//`, `javascript:`, `file:`, `blob:`, `data:text/html`,
 * and strings containing control characters or unsafe whitespace.
 */
export function sanitizePluginIconUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length === 0) return undefined
  if (CONTROL_CHAR_RE.test(raw)) return undefined
  if (raw !== raw.trim()) return undefined

  if (SAFE_RELATIVE_ICON_PATH_RE.test(raw)) {
    return raw
  }

  if (SAFE_BASE64_IMAGE_DATA_URL_RE.test(raw)) {
    return raw
  }

  const svgMatch = SAFE_SVG_DATA_URL_RE.exec(raw)
  if (svgMatch) {
    const payload = svgMatch[1] ?? ''
    let decoded = payload
    try {
      decoded = decodeURIComponent(payload)
    } catch (_err: unknown) {
      return undefined
    }
    if (
      CONTROL_CHAR_RE.test(decoded) ||
      DANGEROUS_SVG_CONTENT_RE.test(payload) ||
      DANGEROUS_SVG_CONTENT_RE.test(decoded)
    ) {
      return undefined
    }
    return raw
  }

  return undefined
}

function collectIdKeysFromCollection(
  source: ReadonlyMap<string, unknown> | Readonly<Record<string, unknown>> | readonly unknown[] | undefined,
  target: Set<string>,
): void {
  if (!source || typeof source !== 'object') return
  if (source instanceof Map || (typeof (source as ReadonlyMap<string, unknown>).keys === 'function' && !Array.isArray(source))) {
    const keysIter = (source as ReadonlyMap<string, unknown>).keys()
    if (keysIter && typeof (keysIter as Iterable<unknown>)[Symbol.iterator] === 'function') {
      for (const key of keysIter) {
        if (typeof key === 'string') recordModuleId(target, key)
      }
    }
    return
  }
  if (Array.isArray(source)) {
    for (const item of source) {
      if (typeof item === 'string') {
        recordModuleId(target, item)
      } else if (item && typeof item === 'object') {
        const entry = item as DshClientModuleEntry
        const id = entry.id ?? entry.name ?? entry.packageName ?? entry.moduleName
        if (typeof id === 'string') recordModuleId(target, id)
      }
    }
    return
  }
  for (const key of Object.keys(source)) {
    recordModuleId(target, key)
  }
}

function extractEntryId(entry: unknown, fallbackKey?: string): string | null {
  if (typeof entry === 'string') {
    return entry.trim().length > 0 ? entry.trim() : null
  }
  if (entry && typeof entry === 'object') {
    const rec = entry as DshClientModuleEntry
    if (rec.enabled === false) return null
    const id = rec.id ?? rec.name ?? rec.packageName ?? rec.moduleName
    if (typeof id === 'string' && id.trim().length > 0) return id.trim()
    if (fallbackKey && (fallbackKey.includes('/') || fallbackKey.startsWith('@'))) {
      return fallbackKey.trim()
    }
  }
  return null
}

function collectExpectedModuleIds(
  source: DshClientModulesService['manifest'] | DshClientModulesService['entries'],
  target: Set<string>,
  visited: WeakSet<object>,
  rootLoader: object | null,
  depth = 0,
): void {
  if (!source || typeof source !== 'object') return
  if (depth > MAX_EXPECTED_MODULES_DEPTH) return
  if (rootLoader !== null && source === rootLoader) return
  if (visited.has(source)) return
  visited.add(source)

  if (Array.isArray(source)) {
    for (const item of source) {
      const id = extractEntryId(item)
      if (id) recordModuleId(target, id)
    }
    return
  }

  const entriesProp = (source as Readonly<Record<string, unknown>>).entries
  if (source instanceof Map || typeof entriesProp === 'function') {
    const iter = (source as ReadonlyMap<string, unknown>).entries()
    if (iter && typeof (iter as Iterable<unknown>)[Symbol.iterator] === 'function') {
      for (const entry of iter) {
        if (!Array.isArray(entry)) continue
        const [key, value] = entry
        const id = extractEntryId(value, typeof key === 'string' ? key : undefined)
        if (id) recordModuleId(target, id)
      }
    }
    return
  }

  const obj = source as Readonly<Record<string, unknown>>
  // Handle manifest wrapper shapes such as `{ entries: [...] }` or `{ modules: [...] }`.
  // Guard against cycles (e.g. rc.4 `loader.entries.modules === loader`), already-visited
  // objects, and excessive nesting; skip cyclic back-references instead of returning early.
  const canRecurse = (candidate: unknown): candidate is DshClientModulesService['entries'] =>
    candidate !== null &&
    typeof candidate === 'object' &&
    candidate !== rootLoader &&
    !visited.has(candidate) &&
    depth < MAX_EXPECTED_MODULES_DEPTH

  let unwrapped = false
  if (canRecurse(obj.entries)) {
    collectExpectedModuleIds(obj.entries, target, visited, rootLoader, depth + 1)
    unwrapped = true
  }
  if (canRecurse(obj.modules)) {
    collectExpectedModuleIds(obj.modules, target, visited, rootLoader, depth + 1)
    unwrapped = true
  }
  if (unwrapped) return

  for (const [key, value] of Object.entries(obj)) {
    if (key === 'entries' || key === 'modules') continue
    if (value !== null && typeof value === 'object') {
      if (value === rootLoader || visited.has(value)) continue
    }
    const id = extractEntryId(value, key)
    if (id) recordModuleId(target, id)
  }
}

export interface ModulesLoaderState {
  readonly canProveSettled: boolean
  readonly allSettled: boolean
  readonly expectedCount: number
  readonly settledCount: number
  readonly pendingCount: number
  readonly fingerprint: string
}

/**
 * Evaluate rc.4 `ClientModuleLoader` stability strictly from real loader fields
 * (`manifest`, `entries`, `loadCache`, `activeRecords`, `importError`).
 *
 * Returns `canProveSettled: false` and `allSettled: false` whenever the loader
 * is absent or exposes neither `manifest` nor `entries`, so callers fail safe
 * to non-pruning mode instead of falsely assuming modules have settled.
 */
export function evaluateModulesLoaderState(
  modules: DshClientModulesService | undefined,
  modulesRevision = 0,
): ModulesLoaderState {
  if (!modules) {
    return {
      canProveSettled: false,
      allSettled: false,
      expectedCount: 0,
      settledCount: 0,
      pendingCount: 0,
      fingerprint: `absent:${modulesRevision}`,
    }
  }

  try {
    const rootLoader = typeof modules === 'object' ? modules : null
    const hasManifest = modules.manifest !== null && typeof modules.manifest === 'object'
    const hasEntries = modules.entries !== null && typeof modules.entries === 'object'
    const expectedNormalized = new Set<string>()
    const expectedRaw: string[] = []
    const seenExpected = new Set<string>()

    const addExpected = (source: DshClientModulesService['manifest'] | DshClientModulesService['entries']): void => {
      const temp = new Set<string>()
      collectExpectedModuleIds(source, temp, new WeakSet<object>(), rootLoader, 0)
      for (const id of temp) {
        const norm = normalizeModuleId(id)
        if (!seenExpected.has(norm)) {
          seenExpected.add(norm)
          expectedNormalized.add(norm)
          expectedRaw.push(norm)
        }
      }
    }

    if (hasManifest) addExpected(modules.manifest)
    if (hasEntries) addExpected(modules.entries)

    const materializedIds = new Set<string>()
    collectIdKeysFromCollection(modules.loadCache, materializedIds)
    collectIdKeysFromCollection(modules.activeRecords, materializedIds)
    const errorIds = new Set<string>()
    collectIdKeysFromCollection(modules.importError, errorIds)

    if (!hasManifest && !hasEntries) {
      return {
        canProveSettled: false,
        allSettled: false,
        expectedCount: 0,
        settledCount: materializedIds.size + errorIds.size,
        pendingCount: 0,
        fingerprint: `unprovable:${materializedIds.size}:${errorIds.size}:${modulesRevision}`,
      }
    }

    let settledCount = 0
    let pendingCount = 0
    for (const id of expectedRaw) {
      const done =
        materializedIds.has(id) ||
        materializedIds.has(`${id}/client`) ||
        errorIds.has(id) ||
        errorIds.has(`${id}/client`)
      if (done) settledCount += 1
      else pendingCount += 1
    }

    const allSettled = pendingCount === 0
    return {
      canProveSettled: true,
      allSettled,
      expectedCount: expectedNormalized.size,
      settledCount,
      pendingCount,
      fingerprint: `ok:${expectedNormalized.size}:${materializedIds.size}:${errorIds.size}:${pendingCount}:${modulesRevision}`,
    }
  } catch (_err: unknown) {
    // Malformed/unexpected host loader shapes must never crash React render.
    return {
      canProveSettled: false,
      allSettled: false,
      expectedCount: 0,
      settledCount: 0,
      pendingCount: 0,
      fingerprint: `error:${modulesRevision}`,
    }
  }
}

function collectLoadedModuleIds(ctx: DshClientContext): ReadonlySet<string> {
  const modules = ctx.get('modules')
  const ids = new Set<string>()
  try {
    if (modules?.loadCache) {
      collectIdKeysFromCollection(modules.loadCache, ids)
    }
    if (modules?.activeRecords) {
      collectIdKeysFromCollection(modules.activeRecords, ids)
    }
  } catch (_err: unknown) {
    // Defensive against malformed/unexpected host loader collections during render.
  }
  return ids
}

function readSlotSources(ctx: DshClientContext): {
  readonly panels: SidebarPanelSource[]
  readonly settingsSectionByModule: ReadonlyMap<string, string>
  readonly configBundleNames: ReadonlySet<string>
} {
  const panels: SidebarPanelSource[] = []
  for (const entry of ctx.slots.entriesOfSlot('sidebar.panellist')) {
    const id = entry.options.id
    if (!id) continue
    const resolved = resolveSlotLabel(entry.options.label)
    panels.push({
      id,
      label: resolved && resolved.trim().length > 0 ? resolved : id,
      order: entry.options.order ?? 0,
      ...(entry.module !== undefined ? { module: entry.module } : {}),
    })
  }

  const settingsSectionByModule = new Map<string, string>()
  for (const entry of ctx.slots.entries('settings.section')) {
    const id = entry.options.id
    if (id && entry.module && !settingsSectionByModule.has(entry.module)) {
      settingsSectionByModule.set(entry.module, id)
    }
  }

  const configBundleNames = new Set<string>()
  for (const entry of ctx.slots.entries('plugins.bundle.config')) {
    if (entry.options.key) {
      configBundleNames.add(entry.options.key)
    }
  }
  for (const entry of ctx.slots.entries('plugins.row.config')) {
    const key = entry.options.key
    if (!key) continue
    const hashIdx = key.indexOf('#')
    const bundleName = hashIdx > 0 ? key.slice(0, hashIdx) : key
    if (bundleName) configBundleNames.add(bundleName)
  }

  return { panels, settingsSectionByModule, configBundleNames }
}

function toBundleSources(
  ctx: DshClientContext,
  bundles: readonly DshBundleInfo[],
  settingsSectionByModule: ReadonlyMap<string, string>,
  configBundleNames: ReadonlySet<string>,
  loadedModules: ReadonlySet<string>,
): BundleSource[] {
  return bundles.map((bundle) => {
    const rowModules = bundle.rows.map((row) => row.moduleName).filter(Boolean)
    const resolvedTitle =
      bundle.meta?.title !== undefined ? ctx.locale.resolveText(bundle.meta.title).trim() : ''
    const resolvedDescription =
      bundle.meta?.description !== undefined
        ? ctx.locale.resolveText(bundle.meta.description) || undefined
        : bundle.description
    // Only the bundle's own declared icon identifies it. A row's icon belongs
    // to that row's plugin, and copying the first row icon onto every matched
    // sidebar panel made unrelated apps share one generic blue tile.
    const iconUrl = sanitizePluginIconUrl(bundle.meta?.icon)

    let settingsSectionId = settingsSectionByModule.get(bundle.name)
    if (settingsSectionId === undefined) {
      for (const rowMod of rowModules) {
        const hit = settingsSectionByModule.get(rowMod)
        if (hit !== undefined) {
          settingsSectionId = hit
          break
        }
      }
    }

    const hasConfigUi =
      configBundleNames.has(bundle.name) || settingsSectionId !== undefined
    const hasClientModule =
      loadedModules.has(bundle.name) ||
      loadedModules.has(`${bundle.name}/client`) ||
      rowModules.some(
        (mod) => loadedModules.has(mod) || loadedModules.has(`${mod}/client`),
      )

    return {
      name: bundle.name,
      title: resolvedTitle || readableBundleTitle(bundle.name),
      ...(resolvedDescription !== undefined ? { description: resolvedDescription } : {}),
      ...(iconUrl !== undefined ? { iconUrl } : {}),
      enabled: bundle.enabled,
      installed: bundle.installed,
      official: bundle.official,
      availability: bundle.availability,
      hasMetaTitle: resolvedTitle.length > 0,
      hasClientModule,
      hasConfigUi,
      ...(settingsSectionId !== undefined ? { settingsSectionId } : {}),
      rowModules,
    }
  })
}

export type BundlesDiscoveryStatus =
  | 'pending'
  | 'ready'
  | 'unavailable'
  | 'denied'
  | 'error'

export interface DiscoveredAppsResult {
  readonly apps: readonly DiscoveredApp[]
  readonly bundlesAvailable: boolean
  readonly loadingBundles: boolean
  readonly bundlesStatus: BundlesDiscoveryStatus
  /**
   * True when bundle discovery has reached a stable terminal state:
   * `'ready'` (complete list received), `'unavailable'` (Plugin Manager absent),
   * or `'denied'` (remote access denied). Callers must check `bundlesStatus === 'ready'`
   * before enabling destructive layout pruning.
   */
  readonly bundlesSettled: boolean
  /** True only when `bundlesStatus === 'ready'` and client modules have settled past a quiet tick. */
  readonly modulesSettled: boolean
}

const getEmptyBridgeSnapshot = (): PluginManagerBridgeSnapshot => EMPTY_BRIDGE_SNAPSHOT
const getServerDiscoveryStamp = (): string => '0:0:0:0|0|absent:0'

/**
 * React hook returning the live, deduplicated list of Class A, B, and C plugin
 * apps discovered from `sidebar.panellist` and optional `pluginManager.listBundles`.
 */
export function useDiscoveredApps(
  ctx: DshClientContext,
  pluginManagerBridge?: PluginManagerBridge,
): DiscoveredAppsResult {
  const subscribeBridge = useCallback(
    (onStoreChange: () => void) =>
      pluginManagerBridge ? pluginManagerBridge.subscribe(onStoreChange) : NOOP_SUBSCRIBE(),
    [pluginManagerBridge],
  )
  const getBridgeSnapshot = useCallback(
    () => pluginManagerBridge?.getSnapshot() ?? EMPTY_BRIDGE_SNAPSHOT,
    [pluginManagerBridge],
  )
  const bridgeSnapshot = useSyncExternalStore(
    subscribeBridge,
    getBridgeSnapshot,
    getEmptyBridgeSnapshot,
  )
  const pluginManager = bridgeSnapshot.pluginManager
  const bridgeRevision = bridgeSnapshot.revision

  const modulesRevisionRef = useRef(0)
  const subscribeDiscoverySources = useCallback(
    (onStoreChange: () => void) => {
      const disposers: (() => void)[] = [
        ...DISCOVERY_SLOTS.map((slot) => ctx.slots.subscribe(slot, onStoreChange)),
        ctx.locale.subscribe(onStoreChange),
      ]
      const modules = ctx.get('modules')
      if (modules && typeof modules.subscribeModules === 'function') {
        try {
          const disposeModules = modules.subscribeModules(() => {
            modulesRevisionRef.current += 1
            onStoreChange()
          })
          if (typeof disposeModules === 'function') {
            disposers.push(disposeModules)
          }
        } catch (_err: unknown) {
          // Defensive: failure to subscribe to optional module events must not break slot/locale discovery.
        }
      }
      return () => {
        for (const dispose of disposers) dispose()
      }
    },
    [ctx],
  )
  const getDiscoveryStamp = useCallback(() => {
    const slotVersions = DISCOVERY_SLOTS.map((slot) => ctx.slots.getVersion(slot)).join(':')
    const localeRev = ctx.locale.getSnapshot().revision
    const loaderState = evaluateModulesLoaderState(ctx.get('modules'), modulesRevisionRef.current)
    return `${slotVersions}|${localeRev}|${loaderState.fingerprint}`
  }, [ctx])

  const discoveryStamp = useSyncExternalStore(
    subscribeDiscoverySources,
    getDiscoveryStamp,
    getServerDiscoveryStamp,
  )

  const [bundles, setBundles] = useState<readonly DshBundleInfo[]>([])
  const [bundlesAvailable, setBundlesAvailable] = useState(false)
  const [loadingBundles, setLoadingBundles] = useState(false)
  const [bundlesStatus, setBundlesStatus] = useState<BundlesDiscoveryStatus>('pending')
  const [quietSettledFingerprint, setQuietSettledFingerprint] = useState<string | null>(null)

  useEffect(() => {
    let disposed = false
    let requestSeq = 0
    let accessAllowed = true
    let disposeAccess: (() => void) | undefined

    const remoteAccess = ctx.get<RemoteAccessLookup>('remoteAccess')

    const loadBundles = async (): Promise<void> => {
      if (!pluginManager || typeof pluginManager.listBundles !== 'function') {
        if (!disposed) {
          setBundles([])
          setBundlesAvailable(false)
          setLoadingBundles(false)
          setBundlesStatus('unavailable')
        }
        return
      }

      const seq = ++requestSeq
      if (!disposed) {
        setLoadingBundles(true)
        // A refresh must never prune against the previous/incomplete list.
        setBundlesStatus('pending')
      }
      try {
        const result = await pluginManager.listBundles({})
        if (disposed || seq !== requestSeq) return
        if (result && result.ok && Array.isArray(result.value)) {
          setBundles(result.value)
          setBundlesAvailable(true)
          setBundlesStatus('ready')
        } else {
          setBundles([])
          setBundlesAvailable(false)
          setBundlesStatus('error')
        }
      } catch (_err: unknown) {
        // Degrade gracefully to Class A sidebar panels without raising user-facing errors.
        if (!disposed && seq === requestSeq) {
          setBundles([])
          setBundlesAvailable(false)
          setBundlesStatus('error')
        }
      } finally {
        if (!disposed && seq === requestSeq) {
          setLoadingBundles(false)
        }
      }
    }

    if (!pluginManager || typeof pluginManager.listBundles !== 'function') {
      setBundles([])
      setBundlesAvailable(false)
      setLoadingBundles(false)
      setBundlesStatus('unavailable')
    } else if (remoteAccess && typeof remoteAccess.whenAccess === 'function') {
      // Follow live access grants/revocations; denied pages enter a stable
      // non-pruning terminal state and reload automatically once granted.
      accessAllowed = false
      setBundles([])
      setBundlesAvailable(false)
      setLoadingBundles(false)
      setBundlesStatus('denied')
      disposeAccess = remoteAccess.whenAccess('pluginManager/listBundles', () => {
        accessAllowed = true
        void loadBundles()
        return () => {
          accessAllowed = false
          requestSeq += 1
          if (!disposed) {
            setBundles([])
            setBundlesAvailable(false)
            setLoadingBundles(false)
            setBundlesStatus('denied')
          }
        }
      })
    } else {
      void loadBundles()
    }

    const disposers: (() => void)[] = []
    if (typeof ctx.on === 'function') {
      disposers.push(
        ctx.on('connection/reset', () => {
          if (accessAllowed) void loadBundles()
        }),
      )
    }

    return () => {
      disposed = true
      disposeAccess?.()
      for (const dispose of disposers) dispose()
    }
  }, [ctx, pluginManager, bridgeRevision])

  const loaderState = useMemo(() => {
    void discoveryStamp
    return evaluateModulesLoaderState(ctx.get('modules'), modulesRevisionRef.current)
  }, [ctx, discoveryStamp])

  // Require one undisturbed quiet tick after all manifest/entry modules have
  // materialized or errored before marking `modulesSettled` true.
  useEffect(() => {
    if (!loaderState.allSettled || bundlesStatus !== 'ready') {
      setQuietSettledFingerprint(null)
      return
    }
    const targetFingerprint = loaderState.fingerprint
    const timer = setTimeout(() => {
      setQuietSettledFingerprint(targetFingerprint)
    }, 0)
    return () => {
      clearTimeout(timer)
    }
  }, [loaderState.allSettled, loaderState.fingerprint, bundlesStatus])

  const bundlesSettled =
    bundlesStatus === 'ready' ||
    bundlesStatus === 'unavailable' ||
    bundlesStatus === 'denied'

  const modulesSettled =
    bundlesStatus === 'ready' &&
    loaderState.allSettled &&
    quietSettledFingerprint === loaderState.fingerprint

  const apps = useMemo(() => {
    // Re-read whenever slots, locale, loaded client modules, or remote bundle list updates.
    void discoveryStamp
    const { panels, settingsSectionByModule, configBundleNames } = readSlotSources(ctx)
    const loadedModules = collectLoadedModuleIds(ctx)
    const bundleSources = toBundleSources(
      ctx,
      bundles,
      settingsSectionByModule,
      configBundleNames,
      loadedModules,
    )
    return mergePluginSources(panels, bundleSources)
  }, [ctx, bundles, discoveryStamp])

  return {
    apps,
    bundlesAvailable,
    loadingBundles,
    bundlesStatus,
    bundlesSettled,
    modulesSettled,
  }
}
