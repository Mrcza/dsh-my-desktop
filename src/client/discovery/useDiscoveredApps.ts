/**
 * Dual-source reactive plugin discovery hook for `@local/dsh-my-desktop`.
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
 * If `pluginManager.listBundles` is absent, unauthorized, or fails, degrades
 * silently to Class A apps with zero error toasts.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { mergePluginSources, readableBundleTitle } from '../../shared/plugin-merge.ts'
import type {
  BundleSource,
  DiscoveredApp,
  SidebarPanelSource,
} from '../../shared/types.ts'
import type {
  DshBundleInfo,
  DshClientContext,
  DshSlotLabel,
} from '../dsh-types.ts'
import type {
  PluginManagerBridge,
  PluginManagerBridgeSnapshot,
} from './plugin-manager-bridge.ts'

interface ClientModulesLookup {
  readonly loadCache?: ReadonlyMap<string, unknown>
}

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

function collectLoadedModuleIds(ctx: DshClientContext): ReadonlySet<string> {
  const modules = ctx.get<ClientModulesLookup>('modules')
  if (!modules?.loadCache || typeof modules.loadCache.keys !== 'function') {
    return new Set<string>()
  }
  const ids = new Set<string>()
  for (const key of modules.loadCache.keys()) {
    ids.add(key)
    if (key.endsWith('/client')) {
      ids.add(key.slice(0, -'/client'.length))
    }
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
    const iconUrl = bundle.meta?.icon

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
      ...(typeof iconUrl === 'string' && iconUrl.length > 0 ? { iconUrl } : {}),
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

export interface DiscoveredAppsResult {
  readonly apps: readonly DiscoveredApp[]
  readonly bundlesAvailable: boolean
  readonly loadingBundles: boolean
  /** True only after a successful `listBundles` response; gates destructive layout pruning. */
  readonly bundlesSettled: boolean
}

const getEmptyBridgeSnapshot = (): PluginManagerBridgeSnapshot => EMPTY_BRIDGE_SNAPSHOT
const getServerSlotAndLocaleStamp = (): string => '0:0:0:0|0'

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

  const subscribeSlotsAndLocale = useCallback(
    (onStoreChange: () => void) => {
      const disposers = [
        ...DISCOVERY_SLOTS.map((slot) => ctx.slots.subscribe(slot, onStoreChange)),
        ctx.locale.subscribe(onStoreChange),
      ]
      return () => {
        for (const dispose of disposers) dispose()
      }
    },
    [ctx],
  )
  const getSlotAndLocaleStamp = useCallback(() => {
    const slotVersions = DISCOVERY_SLOTS.map((slot) => ctx.slots.getVersion(slot)).join(':')
    const localeRev = ctx.locale.getSnapshot().revision
    return `${slotVersions}|${localeRev}`
  }, [ctx])

  const slotAndLocaleStamp = useSyncExternalStore(
    subscribeSlotsAndLocale,
    getSlotAndLocaleStamp,
    getServerSlotAndLocaleStamp,
  )

  const [bundles, setBundles] = useState<readonly DshBundleInfo[]>([])
  const [bundlesAvailable, setBundlesAvailable] = useState(false)
  const [loadingBundles, setLoadingBundles] = useState(false)
  const [bundlesSettled, setBundlesSettled] = useState(false)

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
          setBundlesSettled(false)
        }
        return
      }

      const seq = ++requestSeq
      if (!disposed) {
        setLoadingBundles(true)
        // A refresh must never prune against the previous/incomplete list.
        setBundlesSettled(false)
      }
      try {
        const result = await pluginManager.listBundles({})
        if (disposed || seq !== requestSeq) return
        if (result && result.ok && Array.isArray(result.value)) {
          setBundles(result.value)
          setBundlesAvailable(true)
          setBundlesSettled(true)
        } else {
          setBundles([])
          setBundlesAvailable(false)
          setBundlesSettled(false)
        }
      } catch (_err: unknown) {
        // Degrade gracefully to Class A sidebar panels without raising user-facing errors.
        if (!disposed && seq === requestSeq) {
          setBundles([])
          setBundlesAvailable(false)
          setBundlesSettled(false)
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
      setBundlesSettled(false)
    } else if (remoteAccess && typeof remoteAccess.whenAccess === 'function') {
      // Follow live access grants/revocations; denied pages keep saved bundle
      // entries untouched and load them as soon as access is granted.
      accessAllowed = false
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
            setBundlesSettled(false)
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

  const apps = useMemo(() => {
    // Re-read whenever slots, locale, or remote bundle list updates.
    void slotAndLocaleStamp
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
  }, [ctx, bundles, slotAndLocaleStamp])

  return {
    apps,
    bundlesAvailable,
    loadingBundles,
    bundlesSettled,
  }
}
