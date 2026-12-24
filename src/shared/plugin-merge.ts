/**
 * Pure dual-source plugin discovery merger and layout reconciliation engine
 * for `dsh-my-desktop`.
 *
 * Classifies plugins into three deterministic categories:
 * - Class A: Registered in `sidebar.panellist` (excluding `my-desktop`), visible by default.
 * - Class B: Enabled bundle with config/settings UI or client module not in A, visible by default.
 * - Class C: Pure background/backend enabled bundle, hidden by default unless opted in.
 */

import {
  CANONICAL_GRID_COLS,
  CANONICAL_GRID_ROWS,
  MY_DESKTOP_PANEL_ID,
} from './types.ts'
import type {
  AppCategory,
  AppDesktopItem,
  BundleSource,
  DesktopItem,
  DesktopLayoutV1,
  DesktopPage,
  DiscoveredApp,
  PluginSourceKind,
  SidebarPanelSource,
  VisibilityConfig,
  WidgetDesktopItem,
} from './types.ts'
import {
  createEmptyLayout,
  placeItemInFirstFreeSlot,
  pruneEmptyTrailingPages,
} from './grid-layout.ts'
import { dissolveSingleChildFolders } from './folder-ops.ts'

/** Default visibility preferences (no hidden Class A/B apps, no opted-in Class C apps). */
export const DEFAULT_VISIBILITY_CONFIG: VisibilityConfig = {
  hiddenIds: [],
  shownBackgroundIds: [],
}

const DEFAULT_EXCLUDED_PACKAGES: readonly string[] = ['dsh-my-desktop', '@local/dsh-my-desktop']

/**
 * Construct the canonical Class A desktop item ID for a sidebar panel.
 *
 * @param panelId - Sidebar panel ID (`sidebar.panellist` entry `id`).
 * @returns Stable desktop item ID (`panel:<panelId>`).
 */
export function toPanelItemId(panelId: string): string {
  return `panel:${panelId}`
}

/**
 * Construct the canonical Class B/C desktop item ID for a plugin bundle.
 *
 * @param packageName - Bundle npm package name.
 * @returns Stable desktop item ID (`bundle:<packageName>`).
 */
export function toBundleItemId(packageName: string): string {
  return `bundle:${packageName}`
}

function extractPackageSlug(packageName: string): string {
  const withoutScope = packageName.includes('/')
    ? packageName.slice(packageName.lastIndexOf('/') + 1)
    : packageName
  return withoutScope
    .replace(/^dsh-client-ui-/u, '')
    .replace(/^dsh-/u, '')
    .toLowerCase()
}

/** Short package-name tokens that stay uppercase in fallback titles. */
const ACRONYM_WORDS: ReadonlySet<string> = new Set(['ai', 'api', 'cli', 'http', 'https', 'id', 'llm', 'mcp', 'sdk', 'sql', 'ui', 'url'])

/**
 * Turn a bare npm package name into a short, human-readable fallback title.
 * Only used when neither a sidebar label nor bundle metadata provides a title,
 * so stable `itemId` values and persisted layout keys remain unchanged.
 */
export function readableBundleTitle(packageName: string): string {
  const trimmed = packageName.trim()
  if (trimmed.length === 0) return trimmed
  const slug = trimmed.slice(trimmed.lastIndexOf('/') + 1)
  const withoutUiPrefix = slug.replace(/^dsh-client-ui-/iu, '')
  const hasBrandPrefix = /^dsh-/iu.test(withoutUiPrefix)
  const bare = hasBrandPrefix ? withoutUiPrefix.slice(4) : withoutUiPrefix
  const words = bare.split(/[-_.\s]+/u).filter((word) => word.length > 0)
  const cased = words.map((word) =>
    ACRONYM_WORDS.has(word.toLowerCase())
      ? word.toUpperCase()
      : `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
  )
  const label = [hasBrandPrefix ? 'DSH' : '', ...cased]
    .filter((part) => part.length > 0)
    .join(' ')
  return label.length > 0 ? label : slug
}

/** Prefer real metadata titles; replace empty or raw package-name titles with the readable fallback. */
function resolveBundleTitle(title: string, packageName: string): string {
  const trimmed = title.trim()
  if (trimmed.length === 0 || trimmed === packageName) return readableBundleTitle(packageName)
  return trimmed
}

function compareCategory(a: AppCategory, b: AppCategory): number {
  const rank = (cat: AppCategory): number => (cat === 'A' ? 0 : cat === 'B' ? 1 : 2)
  return rank(a) - rank(b)
}

/**
 * Classify a plugin into `'system'` (built-in / DSH installation) or
 * `'marketplace'` (marketplace-installed and locally built plugins).
 */
export function classifyPluginSource(
  bundle?: Pick<BundleSource, 'official' | 'availability' | 'name'>,
  packageName?: string,
): PluginSourceKind {
  if (bundle?.availability === 'installation') return 'system'
  if (bundle?.availability === 'profile') return 'marketplace'
  if (bundle?.official === true) return 'system'
  if (bundle?.official === false) return 'marketplace'
  const pkg = bundle?.name ?? packageName
  if (!pkg) return 'marketplace'
  if (pkg.startsWith('@deepseek-ai/')) return 'system'
  return 'marketplace'
}

/**
 * Merge live `sidebar.panellist` panels (Class A) and enabled plugin bundles
 * (Class B & C) into a deduplicated, deterministically ordered `DiscoveredApp[]`.
 *
 * When a bundle also provides a `sidebar.panellist` panel, the bundle's metadata
 * (`packageName`, `iconUrl`, `description`, `settingsSectionId`) is attached to
 * the Class A app and the bundle is NOT emitted a second time as Class B/C.
 *
 * @param panels - Live entries collected from `sidebar.panellist`.
 * @param bundles - Bundle metadata collected from `pluginManager.listBundles()`.
 * @param excludePanelIds - Panel IDs excluded from the desktop (defaults to `['my-desktop']`).
 * @param excludePackageNames - Package names excluded from the desktop (defaults to `['dsh-my-desktop', '@local/dsh-my-desktop']`).
 * @returns Deterministically ordered list of discovered desktop apps.
 */
export function mergePluginSources(
  panels: readonly SidebarPanelSource[],
  bundles: readonly BundleSource[],
  excludePanelIds: readonly string[] = [MY_DESKTOP_PANEL_ID],
  excludePackageNames: readonly string[] = DEFAULT_EXCLUDED_PACKAGES,
): DiscoveredApp[] {
  const excludedPanels = new Set(excludePanelIds)
  const excludedPackages = new Set(excludePackageNames)

  const enabledBundles: BundleSource[] = []
  const disabledBundles: BundleSource[] = []
  const seenBundleNames = new Set<string>()
  for (const bundle of bundles) {
    if (excludedPackages.has(bundle.name)) continue
    if (bundle.rowModules.some((mod) => excludedPackages.has(mod))) continue
    if (bundle.availability === 'missing') continue
    // Skip uninstalled optional bundles (only keep installed or currently enabled bundles,
    // matching DSH's native Plugin Manager installed-plugins list).
    if (bundle.installed === false && !bundle.enabled) continue
    if (seenBundleNames.has(bundle.name)) continue
    seenBundleNames.add(bundle.name)
    if (bundle.enabled) {
      enabledBundles.push(bundle)
    } else {
      disabledBundles.push(bundle)
    }
  }

  const bundleByName = new Map<string, BundleSource>()
  const bundleByRowModule = new Map<string, BundleSource>()
  const bundlesBySlug = new Map<string, BundleSource[]>()

  for (const bundle of enabledBundles) {
    bundleByName.set(bundle.name, bundle)
    for (const rowModule of bundle.rowModules) {
      if (!bundleByRowModule.has(rowModule)) {
        bundleByRowModule.set(rowModule, bundle)
      }
    }
    const slug = extractPackageSlug(bundle.name)
    const bucket = bundlesBySlug.get(slug)
    if (bucket) {
      bucket.push(bundle)
    } else {
      bundlesBySlug.set(slug, [bundle])
    }
  }

  // Deduplicate panels by id while preserving order.
  const uniquePanels: SidebarPanelSource[] = []
  const seenPanelIds = new Set<string>()
  for (const panel of panels) {
    if (!panel.id || excludedPanels.has(panel.id)) continue
    if (panel.module !== undefined && excludedPackages.has(panel.module)) continue
    if (seenPanelIds.has(panel.id)) continue
    seenPanelIds.add(panel.id)
    uniquePanels.push(panel)
  }

  // First pass: authoritative module matches (`panel.module` -> `bundle.name` or `bundle.rowModules`).
  const matchedBundleByPanelId = new Map<string, BundleSource>()
  const matchedBundleNames = new Set<string>()

  for (const panel of uniquePanels) {
    if (!panel.module) continue
    const bundle = bundleByName.get(panel.module) ?? bundleByRowModule.get(panel.module)
    if (bundle) {
      matchedBundleByPanelId.set(panel.id, bundle)
      matchedBundleNames.add(bundle.name)
    }
  }

  // Second pass: unambiguous slug match only for panels lacking an authoritative module match.
  for (const panel of uniquePanels) {
    if (matchedBundleByPanelId.has(panel.id)) continue
    const candidates = (bundlesBySlug.get(panel.id.toLowerCase()) ?? []).filter(
      (candidate) => !matchedBundleNames.has(candidate.name),
    )
    if (candidates.length === 1) {
      const onlyMatch = candidates[0]
      if (onlyMatch) {
        matchedBundleByPanelId.set(panel.id, onlyMatch)
        matchedBundleNames.add(onlyMatch.name)
      }
    }
  }

  const discovered: DiscoveredApp[] = []

  // Emit Class A apps.
  const sortedPanels = [...uniquePanels].sort((a, b) => {
    const orderA = Number.isFinite(a.order) ? a.order : 0
    const orderB = Number.isFinite(b.order) ? b.order : 0
    if (orderA !== orderB) return orderA - orderB
    return a.id.localeCompare(b.id)
  })

  for (const panel of sortedPanels) {
    const matched = matchedBundleByPanelId.get(panel.id)
    const labelTrimmed = panel.label.trim()
    const bundleTitle = matched?.title.trim() ?? ''
    const title = labelTrimmed || bundleTitle || panel.id
    const packageName = matched?.name ?? panel.module
    const source = classifyPluginSource(matched, packageName)

    discovered.push({
      itemId: toPanelItemId(panel.id),
      category: 'A',
      source,
      enabled: true,
      title,
      ...(matched?.description !== undefined ? { description: matched.description } : {}),
      panelId: panel.id,
      ...(packageName !== undefined ? { packageName } : {}),
      ...(matched?.settingsSectionId !== undefined
        ? { settingsSectionId: matched.settingsSectionId }
        : {}),
      ...(matched?.iconUrl !== undefined ? { iconUrl: matched.iconUrl } : {}),
      defaultVisible: true,
      order: Number.isFinite(panel.order) ? panel.order : 0,
    })
  }

  // Filter out internal system plumbing bundles that do not surface in DSH's native
  // Plugin Manager UI (untitled or rowless system modules not backing a sidebar panel).
  const isUserFacingBundle = (bundle: BundleSource): boolean => {
    const source = classifyPluginSource(bundle, bundle.name)
    if (source !== 'system') return true
    if (bundle.hasConfigUi || bundle.settingsSectionId !== undefined) return true
    if (bundle.rowModules.length === 0) return false
    if (bundle.hasMetaTitle === false) return false
    return true
  }

  // Emit remaining enabled bundles as Class B (UI/config/client) or Class C (pure backend).
  const remainingBundles = enabledBundles.filter(
    (bundle) => !matchedBundleNames.has(bundle.name) && isUserFacingBundle(bundle),
  )
  const classBBundles: BundleSource[] = []
  const classCBundles: BundleSource[] = []

  for (const bundle of remainingBundles) {
    const isClassB =
      bundle.hasConfigUi || bundle.hasClientModule || bundle.settingsSectionId !== undefined
    if (isClassB) {
      classBBundles.push(bundle)
    } else {
      classCBundles.push(bundle)
    }
  }

  const sortBundles = (list: BundleSource[]): BundleSource[] =>
    list.sort((a, b) => {
      const titleCmp = (a.title.trim() || a.name).localeCompare(b.title.trim() || b.name)
      if (titleCmp !== 0) return titleCmp
      return a.name.localeCompare(b.name)
    })

  sortBundles(classBBundles).forEach((bundle, index) => {
    const source = classifyPluginSource(bundle, bundle.name)
    discovered.push({
      itemId: toBundleItemId(bundle.name),
      category: 'B',
      source,
      enabled: true,
      title: resolveBundleTitle(bundle.title, bundle.name),
      ...(bundle.description !== undefined ? { description: bundle.description } : {}),
      packageName: bundle.name,
      ...(bundle.settingsSectionId !== undefined
        ? { settingsSectionId: bundle.settingsSectionId }
        : {}),
      ...(bundle.iconUrl !== undefined ? { iconUrl: bundle.iconUrl } : {}),
      defaultVisible: source !== 'system',
      order: 10_000 + index,
    })
  })

  sortBundles(classCBundles).forEach((bundle, index) => {
    discovered.push({
      itemId: toBundleItemId(bundle.name),
      category: 'C',
      source: classifyPluginSource(bundle, bundle.name),
      enabled: true,
      title: resolveBundleTitle(bundle.title, bundle.name),
      ...(bundle.description !== undefined ? { description: bundle.description } : {}),
      packageName: bundle.name,
      ...(bundle.settingsSectionId !== undefined
        ? { settingsSectionId: bundle.settingsSectionId }
        : {}),
      ...(bundle.iconUrl !== undefined ? { iconUrl: bundle.iconUrl } : {}),
      defaultVisible: false,
      order: 20_000 + index,
    })
  })

  // Emit installed disabled bundles at the end (never shown on the desktop; displayed grayed out in Desktop Manager).
  const visibleDisabledBundles = disabledBundles.filter((bundle) => isUserFacingBundle(bundle))
  sortBundles(visibleDisabledBundles).forEach((bundle, index) => {
    const isClassB =
      bundle.hasConfigUi || bundle.hasClientModule || bundle.settingsSectionId !== undefined
    discovered.push({
      itemId: toBundleItemId(bundle.name),
      category: isClassB ? 'B' : 'C',
      source: classifyPluginSource(bundle, bundle.name),
      enabled: false,
      title: resolveBundleTitle(bundle.title, bundle.name),
      ...(bundle.description !== undefined ? { description: bundle.description } : {}),
      packageName: bundle.name,
      ...(bundle.settingsSectionId !== undefined
        ? { settingsSectionId: bundle.settingsSectionId }
        : {}),
      ...(bundle.iconUrl !== undefined ? { iconUrl: bundle.iconUrl } : {}),
      defaultVisible: false,
      order: 30_000 + index,
    })
  })

  // A metadata icon shared by several apps is a generic fallback (for example a
  // bundle row's artwork copied onto every panel); drop it so each app falls
  // back to its own renderFactorySlot icon or deterministic monogram+palette.
  const iconUrlCounts = new Map<string, number>()
  for (const app of discovered) {
    if (app.iconUrl !== undefined) {
      iconUrlCounts.set(app.iconUrl, (iconUrlCounts.get(app.iconUrl) ?? 0) + 1)
    }
  }
  const deduped = discovered.map((app): DiscoveredApp => {
    const iconUrl = app.iconUrl
    if (iconUrl === undefined || (iconUrlCounts.get(iconUrl) ?? 0) < 2) return app
    return {
      itemId: app.itemId,
      category: app.category,
      source: app.source,
      enabled: app.enabled,
      title: app.title,
      ...(app.description !== undefined ? { description: app.description } : {}),
      ...(app.panelId !== undefined ? { panelId: app.panelId } : {}),
      ...(app.packageName !== undefined ? { packageName: app.packageName } : {}),
      ...(app.settingsSectionId !== undefined ? { settingsSectionId: app.settingsSectionId } : {}),
      defaultVisible: app.defaultVisible,
      order: app.order,
    }
  })

  return deduped.sort((a, b) => {
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
    const catCmp = compareCategory(a.category, b.category)
    if (catCmp !== 0) return catCmp
    if (a.order !== b.order) return a.order - b.order
    return a.itemId.localeCompare(b.itemId)
  })
}

/**
 * Determine whether a discovered app should be shown on the desktop given
 * user visibility overrides.
 *
 * @param app - Discovered app descriptor.
 * @param visibility - User hidden/shown-background lists.
 * @returns True if the app should appear on the desktop.
 */
export function isAppVisible(app: DiscoveredApp, visibility: VisibilityConfig): boolean {
  if (!app.enabled) return false
  const isHidden = visibility.hiddenIds.includes(app.itemId)
  if (isHidden) return false
  if (!app.defaultVisible) {
    return visibility.shownBackgroundIds.includes(app.itemId)
  }
  return true
}

/**
 * Filter discovered apps to those currently visible on the desktop.
 *
 * @param discoveredApps - All discovered apps across classes A, B, and C.
 * @param visibility - User visibility preferences.
 * @returns Visible apps in deterministic discovery order.
 */
export function getVisibleApps(
  discoveredApps: readonly DiscoveredApp[],
  visibility: VisibilityConfig,
): DiscoveredApp[] {
  const hiddenSet = new Set(visibility.hiddenIds)
  const shownBgSet = new Set(visibility.shownBackgroundIds)
  return discoveredApps.filter((app) => {
    if (!app.enabled) return false
    if (hiddenSet.has(app.itemId)) return false
    if (!app.defaultVisible) return shownBgSet.has(app.itemId)
    return true
  })
}

/**
 * Reconcile a persisted layout against the live set of discovered apps, user
 * visibility rules, and optionally registered widget IDs.
 *
 * Guarantees:
 * - Uninstalled/missing, disabled, or explicitly hidden apps are removed from
 *   pages and folders (any folder reduced to 1 child auto-dissolves in-place
 *   into that app).
 * - Enabled, installed apps already placed in `savedLayout` (top-level or inside
 *   folders) are NEVER pruned merely because their client module has not yet
 *   loaded (transient Class C classification), preserving exact coordinates and
 *   folder membership until modules settle.
 * - Existing coordinates, pages, folders, and widgets remain untouched (zero drift).
 * - Missing/unregistered widgets are NEVER auto-deleted during reconciliation so
 *   they stay as fallback placeholders and recover automatically when their plugin
 *   is re-enabled; use `pruneMissingWidgets` for explicit user-triggered cleanup.
 * - Newly visible apps are appended to the first free `1x1` slot on the last
 *   page, creating new pages only when the last page is full.
 *
 * @param savedLayout - Persisted canonical layout.
 * @param discoveredApps - Live merged apps from `mergePluginSources`.
 * @param visibility - User visibility preferences.
 * @param _registeredWidgetIds - Deprecated; retained for signature compatibility. Missing widgets are preserved as placeholders.
 * @param cols - Canonical column count (defaults to `6`).
 * @param rows - Canonical row count (defaults to `4`).
 * @returns Reconciled `DesktopLayoutV1`.
 */
export interface ReconcileLayoutOptions {
  /**
   * When `true`, retain saved `panel:*` items that are not yet present in
   * `discoveredApps` (while client modules finish loading), but still prune
   * missing/disabled `bundle:*` items and explicitly hidden items.
   */
  readonly preserveUnresolvedPanels?: boolean
}

export function reconcileLayout(
  savedLayout: DesktopLayoutV1,
  discoveredApps: readonly DiscoveredApp[],
  visibility: VisibilityConfig = DEFAULT_VISIBILITY_CONFIG,
  _registeredWidgetIds?: ReadonlySet<string> | readonly string[],
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
  options?: ReconcileLayoutOptions,
): DesktopLayoutV1 {
  const visibleApps = getVisibleApps(discoveredApps, visibility)
  const hiddenSet = new Set(visibility.hiddenIds)
  const discoveredById = new Map<string, DiscoveredApp>()
  for (const app of discoveredApps) {
    discoveredById.set(app.itemId, app)
  }
  const preserveUnresolvedPanels = options?.preserveUnresolvedPanels === true
  const shouldRetainSavedApp = (itemId: string): boolean => {
    if (hiddenSet.has(itemId)) return false
    const app = discoveredById.get(itemId)
    if (!app) {
      return preserveUnresolvedPanels && itemId.startsWith('panel:')
    }
    return app.enabled
  }

  const seenAppIds = new Set<string>()
  const seenItemIds = new Set<string>()

  const sourcePages =
    savedLayout.pages.length > 0 ? savedLayout.pages : createEmptyLayout('page-1').pages

  const filteredPages: DesktopPage[] = sourcePages.map((page) => {
    const keptItems: DesktopItem[] = []
    for (const item of page.items) {
      if (seenItemIds.has(item.itemId)) continue

      if (item.kind === 'app') {
        if (!shouldRetainSavedApp(item.itemId) || seenAppIds.has(item.itemId)) {
          continue
        }
        seenItemIds.add(item.itemId)
        seenAppIds.add(item.itemId)
        keptItems.push(item)
        continue
      }

      if (item.kind === 'folder') {
        const survivingChildren: string[] = []
        for (const childId of item.children) {
          if (!shouldRetainSavedApp(childId) || seenAppIds.has(childId)) continue
          seenAppIds.add(childId)
          survivingChildren.push(childId)
        }
        if (survivingChildren.length === 0) continue
        seenItemIds.add(item.itemId)
        keptItems.push({
          ...item,
          children: survivingChildren,
        })
        continue
      }

      // Widget item: always preserved as fallback placeholder so re-enabling a plugin restores it.
      seenItemIds.add(item.itemId)
      keptItems.push(item)
    }

    return {
      id: page.id,
      items: keptItems,
    }
  })

  let reconciled = dissolveSingleChildFolders({ version: 1, pages: filteredPages })

  for (const app of visibleApps) {
    if (seenAppIds.has(app.itemId)) continue
    seenAppIds.add(app.itemId)
    const newItem: AppDesktopItem = {
      kind: 'app',
      itemId: app.itemId,
      col: 0,
      row: 0,
    }
    reconciled = placeItemInFirstFreeSlot(reconciled, newItem, undefined, cols, rows)
  }

  return reconciled
}

function toWidgetIdSet(ids: ReadonlySet<string> | readonly string[]): ReadonlySet<string> {
  return ids instanceof Set ? ids : new Set(ids)
}

/**
 * Find all placed widget items whose `widgetId` is not currently registered.
 */
export function findMissingWidgetItems(
  layout: DesktopLayoutV1,
  registeredWidgetIds: ReadonlySet<string> | readonly string[],
): readonly WidgetDesktopItem[] {
  const liveIds = toWidgetIdSet(registeredWidgetIds)
  const missing: WidgetDesktopItem[] = []
  for (const page of layout.pages) {
    for (const item of page.items) {
      if (item.kind === 'widget' && !liveIds.has(item.widgetId)) {
        missing.push(item)
      }
    }
  }
  return missing
}

export interface PruneMissingWidgetsResult {
  readonly layout: DesktopLayoutV1
  readonly removedCount: number
  readonly removedItems: readonly WidgetDesktopItem[]
}

/**
 * Explicitly remove all placed widgets whose `widgetId` is not currently
 * registered, pruning any newly emptied trailing pages.
 */
export function pruneMissingWidgets(
  layout: DesktopLayoutV1,
  registeredWidgetIds: ReadonlySet<string> | readonly string[],
): PruneMissingWidgetsResult {
  const liveIds = toWidgetIdSet(registeredWidgetIds)
  const removedItems: WidgetDesktopItem[] = []
  const nextPages: DesktopPage[] = layout.pages.map((page) => {
    const keptItems: DesktopItem[] = []
    for (const item of page.items) {
      if (item.kind === 'widget' && !liveIds.has(item.widgetId)) {
        removedItems.push(item)
        continue
      }
      keptItems.push(item)
    }
    return { id: page.id, items: keptItems }
  })

  if (removedItems.length === 0) {
    return { layout, removedCount: 0, removedItems: [] }
  }

  return {
    layout: pruneEmptyTrailingPages({ version: 1, pages: nextPages }),
    removedCount: removedItems.length,
    removedItems,
  }
}

/**
 * Rebuild a clean default desktop layout from scratch, packing every visible
 * app sequentially in discovery order across canonical pages.
 *
 * @param discoveredApps - Live merged apps.
 * @param visibility - Visibility preferences (defaults to `DEFAULT_VISIBILITY_CONFIG`).
 * @param cols - Canonical column count (defaults to `5`).
 * @param rows - Canonical row count (defaults to `4`).
 * @returns Fresh `DesktopLayoutV1` with no folders or widgets.
 */
export function resetLayoutToDefault(
  discoveredApps: readonly DiscoveredApp[],
  visibility: VisibilityConfig = DEFAULT_VISIBILITY_CONFIG,
  cols: number = CANONICAL_GRID_COLS,
  rows: number = CANONICAL_GRID_ROWS,
): DesktopLayoutV1 {
  return reconcileLayout(
    createEmptyLayout('page-1'),
    discoveredApps,
    visibility,
    undefined,
    cols,
    rows,
  )
}
