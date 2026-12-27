/**
 * Safe versioned JSON parsing and serialization for all MyDesktop Host Config
 * fields (`layoutJson`, `backgroundJson`, `iconOverridesJson`, `visibilityJson`,
 * `displacedShortcutsJson`) and browser warm-start cache (`dsh.my-desktop.cache.v1`).
 *
 * Corrupted, truncated, or schema-mismatched JSON ALWAYS recovers gracefully
 * without throwing.
 */

import {
  ADAPTIVE_CANVAS_KEYS,
  BIG_SCREEN_ARRANGEMENTS,
  CANONICAL_GRID_COLS,
  DEFAULT_DISPLAY_LAYOUT_PREFERENCES,
  DEFAULT_ICON_TINT_HUE,
  DISPLAY_MODES,
  GLASS_STYLE_PRESETS,
  ICON_SIZE_PRESETS,
  ICON_STYLE_PRESETS,
  LABEL_STYLE_PRESETS,
  MAX_ADAPTIVE_GRID_COLS,
  MAX_ADAPTIVE_GRID_ROWS,
  MAX_GRID_COLS,
  MAX_GRID_ROWS,
  MAX_WIDGET_TEXT_LENGTH,
  MY_DESKTOP_PROFILE_SCHEMA,
  SPLIT_ZONE_ORDERS,
  SPOTLIGHT_STYLE_PRESETS,
} from './types.ts'
import type {
  AdaptiveCanvasKey,
  AppDesktopItem,
  BackgroundConfig,
  BigScreenArrangement,
  DesktopAdaptiveLayouts,
  DesktopItem,
  DesktopLayoutV1,
  DesktopPage,
  DisplayLayoutPreferences,
  DisplayMode,
  DisplacedShortcutRecord,
  FolderDesktopItem,
  GlassStylePreset,
  HostConfigParseResult,
  HostIntegrationPreferences,
  IconOverride,
  IconOverridesMap,
  IconSizePreset,
  IconStylePreset,
  LabelStylePreset,
  LayoutParseResult,
  LayoutRecoveryState,
  MaxGridColumns,
  MyDesktopConfigSnapshot,
  MyDesktopHostConfig,
  MyDesktopPreferencesV1,
  MyDesktopProfileExportV1,
  MyDesktopWarmCacheV1,
  NormalizedBinding,
  PhysicalModifier,
  ProfileImportOptions,
  ProfileImportResult,
  SanitizedProfileImportPayload,
  SpatialCanvasLayout,
  SpatialItemPlacement,
  SpatialPage,
  SplitZoneOrder,
  SpotlightStylePreset,
  VisibilityConfig,
  WidgetConfigMap,
  WidgetDesktopItem,
} from './types.ts'
import { sanitizeIconTintHue } from './icon-palette.ts'
import {
  createEmptyLayout,
  createPageId,
  getCanonicalGridRows,
  getItemSpan,
  hasPageCollisions,
  normalizeWidgetSize,
  placeItemWithReflow,
  pruneEmptyTrailingPages,
} from './grid-layout.ts'
import { dissolveSingleChildFolders } from './folder-ops.ts'
import { DEFAULT_VISIBILITY_CONFIG } from './plugin-merge.ts'
import { DEFAULT_BACKGROUND_CONFIG, sanitizeBackgroundConfig } from './background.ts'

const PHYSICAL_MODIFIER_ORDER: readonly PhysicalModifier[] = ['control', 'alt', 'shift', 'meta']
const PHYSICAL_MODIFIER_SET: ReadonlySet<string> = new Set(PHYSICAL_MODIFIER_ORDER)
const MAX_CUSTOM_TITLE_LENGTH = 80
const MAX_CUSTOM_SYMBOL_LENGTH = 24
const MAX_FOLDER_TITLE_LENGTH = 80

const ICON_STYLE_SET: ReadonlySet<string> = new Set(ICON_STYLE_PRESETS)
const ICON_SIZE_SET: ReadonlySet<string> = new Set(ICON_SIZE_PRESETS)
const LABEL_STYLE_SET: ReadonlySet<string> = new Set(LABEL_STYLE_PRESETS)
const GLASS_STYLE_SET: ReadonlySet<string> = new Set(GLASS_STYLE_PRESETS)
const SPOTLIGHT_STYLE_SET: ReadonlySet<string> = new Set(SPOTLIGHT_STYLE_PRESETS)
const DISPLAY_MODE_SET: ReadonlySet<string> = new Set(DISPLAY_MODES)
const BIG_SCREEN_ARRANGEMENT_SET: ReadonlySet<string> = new Set(BIG_SCREEN_ARRANGEMENTS)
const SPLIT_ZONE_ORDER_SET: ReadonlySet<string> = new Set(SPLIT_ZONE_ORDERS)

/** Default host DOM enhancement flags (all enabled by default, hot-toggleable). */
export const DEFAULT_HOST_INTEGRATION: HostIntegrationPreferences = {
  simplifySidebar: true,
  autoCollapseSidebar: true,
  showLeadingHomeButton: true,
}

/** Default unified version-1 preferences (`preferencesJson`). */
export const DEFAULT_PREFERENCES_V1: MyDesktopPreferencesV1 = {
  version: 1,
  wallpaperPair: {
    enabled: false,
    light: { ...DEFAULT_BACKGROUND_CONFIG },
    dark: { ...DEFAULT_BACKGROUND_CONFIG },
  },
  appearance: {
    iconStyle: 'default',
    iconTintHue: DEFAULT_ICON_TINT_HUE,
    iconSize: 'standard',
    labelStyle: 'auto',
    glassStyle: 'balanced',
    autoHideToolbar: false,
    reduceMotion: false,
  },
  dock: {
    showDock: true,
    showSpotlight: true,
    spotlightStyle: 'pill',
    showPageDots: true,
  },
  hostIntegration: { ...DEFAULT_HOST_INTEGRATION },
  display: { ...DEFAULT_DISPLAY_LAYOUT_PREFERENCES },
}

/** Create a fresh deep copy of `DEFAULT_PREFERENCES_V1`. */
export function createDefaultPreferences(): MyDesktopPreferencesV1 {
  return {
    version: 1,
    wallpaperPair: {
      enabled: false,
      light: { ...DEFAULT_BACKGROUND_CONFIG },
      dark: { ...DEFAULT_BACKGROUND_CONFIG },
    },
    appearance: { ...DEFAULT_PREFERENCES_V1.appearance },
    dock: { ...DEFAULT_PREFERENCES_V1.dock },
    hostIntegration: { ...DEFAULT_HOST_INTEGRATION },
    display: { ...DEFAULT_DISPLAY_LAYOUT_PREFERENCES },
  }
}

/** Default volatile Host Config field values matching `src/host/config-schema.ts`. */
export const DEFAULT_HOST_CONFIG: MyDesktopHostConfig = {
  openOnStartup: false,
  maxColumns: CANONICAL_GRID_COLS,
  autoAlign: false,
  layoutJson: '',
  backgroundJson: '',
  preferencesJson: '',
  iconOverridesJson: '{}',
  visibilityJson: '{}',
  displacedShortcutsJson: '[]',
}

/** Sanitize an untrusted `maxColumns` setting into `5`, `6`, or `8` (default `6`). */
export function sanitizeMaxColumns(value: unknown): MaxGridColumns {
  if (value === 5) return 5
  if (value === 8) return 8
  return CANONICAL_GRID_COLS
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function safeJsonParse(raw: unknown): unknown {
  if (typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (trimmed.length === 0) return undefined
  try {
    return JSON.parse(trimmed)
  } catch (_error) {
    // Corrupted or truncated persisted JSON recovers cleanly to safe defaults.
    return undefined
  }
}

/**
 * Clamp a persisted grid coordinate: preserves valid 8×5 wide-mode placements
 * (`0..absoluteMax`) losslessly when switching between 8×5 and 6×4 modes,
 * while clamping corrupt/out-of-bounds values to `fallbackMax`.
 */
function sanitizeGridCoord(value: unknown, fallbackMax: number, absoluteMax: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  const floored = Math.floor(value)
  if (floored < 0) return 0
  if (floored <= absoluteMax) return floored
  return fallbackMax
}

function dedupeNonEmptyStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const trimmed = entry.trim()
    if (trimmed.length === 0 || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

export function sanitizeWidgetConfig(value: unknown): WidgetConfigMap | undefined {
  if (!isPlainRecord(value)) return undefined
  const result: Record<string, string | number | boolean> = {}
  let count = 0
  for (const [rawKey, rawVal] of Object.entries(value)) {
    if (count >= 16) break
    const key = rawKey.trim()
    if (key.length === 0 || key.length > 48) continue
    if (typeof rawVal === 'string') {
      result[key] = rawVal.slice(0, MAX_WIDGET_TEXT_LENGTH)
      count += 1
    } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      result[key] = rawVal
      count += 1
    } else if (typeof rawVal === 'boolean') {
      result[key] = rawVal
      count += 1
    }
  }
  return count > 0 ? result : undefined
}

function sanitizeDesktopItem(
  raw: unknown,
  seenItemIds: Set<string>,
  seenAppIds: Set<string>,
  fallbackCols: number,
  fallbackRows: number,
): DesktopItem | null {
  if (!isPlainRecord(raw)) return null
  const kind = raw.kind
  const itemId = typeof raw.itemId === 'string' ? raw.itemId.trim() : ''
  if (itemId.length === 0 || seenItemIds.has(itemId)) return null

  if (kind === 'app') {
    if (seenAppIds.has(itemId)) return null
    seenItemIds.add(itemId)
    seenAppIds.add(itemId)
    const app: AppDesktopItem = {
      kind: 'app',
      itemId,
      col: sanitizeGridCoord(raw.col, fallbackCols - 1, MAX_GRID_COLS - 1),
      row: sanitizeGridCoord(raw.row, fallbackRows - 1, MAX_GRID_ROWS - 1),
    }
    return app
  }

  if (kind === 'folder') {
    const rawChildren = dedupeNonEmptyStrings(raw.children).filter(
      (childId) =>
        childId !== itemId &&
        !childId.startsWith('folder:') &&
        !childId.startsWith('widget:') &&
        !seenAppIds.has(childId) &&
        !seenItemIds.has(childId),
    )
    if (rawChildren.length === 0) return null
    for (const childId of rawChildren) {
      seenAppIds.add(childId)
    }
    seenItemIds.add(itemId)
    const rawTitle = typeof raw.title === 'string' ? raw.title.trim() : ''
    const title = (rawTitle.length > 0 ? rawTitle : 'New Folder').slice(0, MAX_FOLDER_TITLE_LENGTH)
    const folder: FolderDesktopItem = {
      kind: 'folder',
      itemId,
      title,
      col: sanitizeGridCoord(raw.col, fallbackCols - 1, MAX_GRID_COLS - 1),
      row: sanitizeGridCoord(raw.row, fallbackRows - 1, MAX_GRID_ROWS - 1),
      children: rawChildren,
    }
    return folder
  }

  if (kind === 'widget') {
    const widgetId = typeof raw.widgetId === 'string' ? raw.widgetId.trim() : ''
    if (widgetId.length === 0) return null
    const size = normalizeWidgetSize(raw.size)
    const span = getItemSpan({ kind: 'widget', size }, MAX_GRID_COLS, MAX_GRID_ROWS)
    const config = sanitizeWidgetConfig(raw.config)
    seenItemIds.add(itemId)
    const widget: WidgetDesktopItem = {
      kind: 'widget',
      itemId,
      widgetId,
      size,
      col: sanitizeGridCoord(raw.col, Math.max(0, fallbackCols - span.cols), MAX_GRID_COLS - span.cols),
      row: sanitizeGridCoord(raw.row, Math.max(0, fallbackRows - span.rows), MAX_GRID_ROWS - span.rows),
      ...(config !== undefined ? { config } : {}),
    }
    return widget
  }

  return null
}

function clampAdaptiveInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  const floored = Math.floor(value)
  if (floored < min) return min
  if (floored > max) return max
  return floored
}

function isKindAllowedForAdaptiveCanvas(
  canvasKey: AdaptiveCanvasKey,
  kind: DesktopItem['kind'],
): boolean {
  if (canvasKey === 'splitWidgets') return kind === 'widget'
  if (canvasKey === 'splitApps') return kind === 'app' || kind === 'folder'
  return true
}

/**
 * Sanitize optional Big Screen spatial overlays (`DesktopLayoutV1.adaptive`)
 * against the validated canonical pages.
 *
 * - Enforces `1..16` cols, `1..10` rows, `0..15` col, `0..9` row.
 * - Deduplicates `itemId`s within each canvas.
 * - Drops IDs missing from `canonicalPages` or violating canvas kind rules.
 * - Prunes trailing empty pages and omits empty/invalid canvases gracefully
 *   (returning `undefined` without triggering `layoutRecovery`).
 */
export function sanitizeAdaptiveLayouts(
  raw: unknown,
  canonicalPages: readonly DesktopPage[],
): DesktopAdaptiveLayouts | undefined {
  if (!isPlainRecord(raw)) return undefined

  const itemKindById = new Map<string, DesktopItem['kind']>()
  for (const page of canonicalPages) {
    for (const item of page.items) {
      itemKindById.set(item.itemId, item.kind)
    }
  }

  const sanitized: {
    free?: SpatialCanvasLayout
    splitWidgets?: SpatialCanvasLayout
    splitApps?: SpatialCanvasLayout
  } = {}

  for (const canvasKey of ADAPTIVE_CANVAS_KEYS) {
    const rawCanvas = raw[canvasKey]
    if (!isPlainRecord(rawCanvas) || !Array.isArray(rawCanvas.pages)) continue

    const baseCols = clampAdaptiveInt(rawCanvas.baseCols, 1, MAX_ADAPTIVE_GRID_COLS, CANONICAL_GRID_COLS)
    const baseRows = clampAdaptiveInt(rawCanvas.baseRows, 1, MAX_ADAPTIVE_GRID_ROWS, getCanonicalGridRows(baseCols))

    const seenItemIds = new Set<string>()
    const seenPageIds = new Set<string>()
    const pages: SpatialPage[] = []
    let totalItems = 0

    for (const rawPage of rawCanvas.pages) {
      if (!isPlainRecord(rawPage) || !Array.isArray(rawPage.items)) continue
      const rawId = typeof rawPage.id === 'string' ? rawPage.id.trim() : ''
      const pageId =
        rawId.length > 0 && !seenPageIds.has(rawId)
          ? rawId
          : `page-${pages.length + 1}`
      let uniquePageId = pageId
      let suffix = 1
      while (seenPageIds.has(uniquePageId)) {
        uniquePageId = `${pageId}-${suffix}`
        suffix += 1
      }
      seenPageIds.add(uniquePageId)

      const items: SpatialItemPlacement[] = []
      for (const rawItem of rawPage.items) {
        if (!isPlainRecord(rawItem)) continue
        const itemId = typeof rawItem.itemId === 'string' ? rawItem.itemId.trim() : ''
        if (itemId.length === 0 || seenItemIds.has(itemId)) continue
        const kind = itemKindById.get(itemId)
        if (!kind || !isKindAllowedForAdaptiveCanvas(canvasKey, kind)) continue
        seenItemIds.add(itemId)
        items.push({
          itemId,
          col: clampAdaptiveInt(rawItem.col, 0, MAX_ADAPTIVE_GRID_COLS - 1, 0),
          row: clampAdaptiveInt(rawItem.row, 0, MAX_ADAPTIVE_GRID_ROWS - 1, 0),
        })
        totalItems += 1
      }
      pages.push({ id: uniquePageId, items })
    }

    if (totalItems === 0 || pages.length === 0) continue
    let end = pages.length
    while (end > 1 && (pages[end - 1]?.items.length ?? 0) === 0) {
      end -= 1
    }
    sanitized[canvasKey] = {
      baseCols,
      baseRows,
      pages: pages.slice(0, Math.max(1, end)),
    }
  }

  if (
    sanitized.free === undefined &&
    sanitized.splitWidgets === undefined &&
    sanitized.splitApps === undefined
  ) {
    return undefined
  }
  return sanitized
}

function sanitizeLayoutValue(value: unknown, fallbackCols: number = CANONICAL_GRID_COLS): DesktopLayoutV1 {
  if (!isPlainRecord(value) || value.version !== 1 || !Array.isArray(value.pages)) {
    return createEmptyLayout('page-1')
  }

  const fallbackRows = getCanonicalGridRows(fallbackCols)
  const seenItemIds = new Set<string>()
  const seenAppIds = new Set<string>()
  const pages: DesktopPage[] = []
  const seenPageIds = new Set<string>()

  for (const rawPage of value.pages) {
    if (!isPlainRecord(rawPage) || !Array.isArray(rawPage.items)) continue
    const rawId = typeof rawPage.id === 'string' ? rawPage.id.trim() : ''
    const pageId = rawId.length > 0 && !seenPageIds.has(rawId) ? rawId : createPageId(pages)
    seenPageIds.add(pageId)

    const items: DesktopItem[] = []
    for (const rawItem of rawPage.items) {
      const sanitized = sanitizeDesktopItem(rawItem, seenItemIds, seenAppIds, fallbackCols, fallbackRows)
      if (sanitized !== null) {
        items.push(sanitized)
      }
    }
    pages.push({ id: pageId, items })
  }

  if (pages.length === 0) {
    return createEmptyLayout('page-1')
  }

  let layout = dissolveSingleChildFolders({ version: 1, pages })

  // Heal any persisted collisions without touching valid collision-free pages
  // (allow up to MAX_GRID_COLS x MAX_GRID_ROWS so valid 8×5 placements survive 8×5 <-> 6×4 switches).
  for (let i = 0; i < layout.pages.length; i += 1) {
    const page = layout.pages[i]
    if (!page || !hasPageCollisions(page.items, MAX_GRID_COLS, MAX_GRID_ROWS)) {
      continue
    }
    const healCols = page.items.some((it) => it.col + getItemSpan(it, MAX_GRID_COLS, MAX_GRID_ROWS).cols > fallbackCols)
      ? MAX_GRID_COLS
      : fallbackCols
    const healRows = page.items.some((it) => it.row + getItemSpan(it, MAX_GRID_COLS, MAX_GRID_ROWS).rows > fallbackRows)
      ? MAX_GRID_ROWS
      : fallbackRows
    const itemsToPlace = [...page.items]
    const clearedPages = layout.pages.map((p, idx) => (idx === i ? { id: p.id, items: [] } : p))
    layout = { version: 1, pages: clearedPages }
    for (const item of itemsToPlace) {
      layout = placeItemWithReflow(
        layout,
        i,
        item,
        item.col,
        item.row,
        healCols,
        healRows,
      )
    }
  }

  const pruned = pruneEmptyTrailingPages(layout)
  const adaptive = sanitizeAdaptiveLayouts(value.adaptive, pruned.pages)
  return adaptive !== undefined ? { ...pruned, adaptive } : pruned
}

function sanitizeNormalizedBinding(value: unknown): NormalizedBinding | null {
  if (value === null || value === undefined) return null
  if (!isPlainRecord(value)) return null
  if (typeof value.code !== 'string' || value.code.trim().length === 0) return null
  if (!Array.isArray(value.modifiers)) return null

  const seenMods = new Set<PhysicalModifier>()
  for (const mod of value.modifiers) {
    if (typeof mod !== 'string' || !PHYSICAL_MODIFIER_SET.has(mod)) {
      return null
    }
    seenMods.add(mod as PhysicalModifier)
  }

  const orderedModifiers = PHYSICAL_MODIFIER_ORDER.filter((mod) => seenMods.has(mod))
  const secondCode =
    typeof value.secondCode === 'string' && value.secondCode.trim().length > 0
      ? value.secondCode.trim()
      : undefined

  return {
    code: value.code.trim(),
    ...(secondCode !== undefined ? { secondCode } : {}),
    modifiers: orderedModifiers,
  }
}

function sanitizeIconOverridesValue(value: unknown): IconOverridesMap {
  if (!isPlainRecord(value)) return {}
  const result: Record<string, IconOverride> = {}
  for (const [key, entry] of Object.entries(value)) {
    const itemId = key.trim()
    if (itemId.length === 0 || !isPlainRecord(entry)) continue
    const rawCustomTitle =
      typeof entry.customTitle === 'string'
        ? entry.customTitle.trim().slice(0, MAX_CUSTOM_TITLE_LENGTH)
        : ''
    const rawPaletteId = typeof entry.paletteId === 'string' ? entry.paletteId.trim() : ''
    const rawCustomSymbol =
      typeof entry.customSymbol === 'string'
        ? entry.customSymbol.trim().slice(0, MAX_CUSTOM_SYMBOL_LENGTH)
        : ''
    const override: IconOverride = {
      ...(rawCustomTitle.length > 0 ? { customTitle: rawCustomTitle } : {}),
      ...(rawPaletteId.length > 0 ? { paletteId: rawPaletteId } : {}),
      ...(rawCustomSymbol.length > 0 ? { customSymbol: rawCustomSymbol } : {}),
    }
    if (
      override.customTitle !== undefined ||
      override.paletteId !== undefined ||
      override.customSymbol !== undefined
    ) {
      result[itemId] = override
    }
  }
  return result
}

function sanitizeVisibilityValue(value: unknown): VisibilityConfig {
  if (!isPlainRecord(value)) {
    return {
      hiddenIds: [...DEFAULT_VISIBILITY_CONFIG.hiddenIds],
      shownBackgroundIds: [...DEFAULT_VISIBILITY_CONFIG.shownBackgroundIds],
    }
  }
  return {
    hiddenIds: dedupeNonEmptyStrings(value.hiddenIds),
    shownBackgroundIds: dedupeNonEmptyStrings(value.shownBackgroundIds),
  }
}

function sanitizeDisplacedShortcutsValue(value: unknown): DisplacedShortcutRecord[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const records: DisplacedShortcutRecord[] = []
  for (const entry of value) {
    if (!isPlainRecord(entry)) continue
    const commandId = typeof entry.commandId === 'string' ? entry.commandId.trim() : ''
    if (commandId.length === 0 || seen.has(commandId)) continue
    if (typeof entry.wasModified !== 'boolean') continue
    const previousBinding = sanitizeNormalizedBinding(entry.previousBinding)
    // Reject entries that claimed a non-null previousBinding with malformed fields.
    if (entry.previousBinding !== null && entry.previousBinding !== undefined && previousBinding === null) {
      continue
    }
    seen.add(commandId)
    records.push({
      commandId,
      wasModified: entry.wasModified,
      previousBinding,
    })
  }
  return records
}

/**
 * Sanitize and validate any untrusted or partial preferences object into a
 * clean `MyDesktopPreferencesV1`. Rejects unsupported future versions cleanly
 * by falling back to defaults while preserving backward compatibility for
 * missing or partial sub-objects.
 */
function sanitizeGlassStyle(value: unknown): GlassStylePreset {
  if (typeof value === 'string') {
    if (GLASS_STYLE_SET.has(value)) return value as GlassStylePreset
    // Seamless migration from Phase 3A placeholder tokens
    if (value === 'clear') return 'crystal'
    if (value === 'frosted') return 'balanced'
    if (value === 'tinted') return 'high-contrast'
  }
  return DEFAULT_PREFERENCES_V1.appearance.glassStyle
}

export function sanitizePreferences(value: unknown): MyDesktopPreferencesV1 {
  if (!isPlainRecord(value)) {
    return createDefaultPreferences()
  }
  if (value.version !== undefined && value.version !== 1) {
    return createDefaultPreferences()
  }

  const rawPair = isPlainRecord(value.wallpaperPair) ? value.wallpaperPair : {}
  const rawAppearance = isPlainRecord(value.appearance) ? value.appearance : {}
  const rawDock = isPlainRecord(value.dock) ? value.dock : {}
  const rawHost = isPlainRecord(value.hostIntegration) ? value.hostIntegration : {}
  const rawDisplay = isPlainRecord(value.display) ? value.display : {}

  const iconStyle: IconStylePreset =
    typeof rawAppearance.iconStyle === 'string' && ICON_STYLE_SET.has(rawAppearance.iconStyle)
      ? (rawAppearance.iconStyle as IconStylePreset)
      : DEFAULT_PREFERENCES_V1.appearance.iconStyle
  const iconTintHue = sanitizeIconTintHue(rawAppearance.iconTintHue)
  const iconSize: IconSizePreset =
    typeof rawAppearance.iconSize === 'string' && ICON_SIZE_SET.has(rawAppearance.iconSize)
      ? (rawAppearance.iconSize as IconSizePreset)
      : DEFAULT_PREFERENCES_V1.appearance.iconSize
  const labelStyle: LabelStylePreset =
    typeof rawAppearance.labelStyle === 'string' && LABEL_STYLE_SET.has(rawAppearance.labelStyle)
      ? (rawAppearance.labelStyle as LabelStylePreset)
      : DEFAULT_PREFERENCES_V1.appearance.labelStyle
  const glassStyle = sanitizeGlassStyle(rawAppearance.glassStyle)
  const autoHideToolbar =
    typeof rawAppearance.autoHideToolbar === 'boolean'
      ? rawAppearance.autoHideToolbar
      : DEFAULT_PREFERENCES_V1.appearance.autoHideToolbar
  const reduceMotion =
    typeof rawAppearance.reduceMotion === 'boolean'
      ? rawAppearance.reduceMotion
      : DEFAULT_PREFERENCES_V1.appearance.reduceMotion

  const showDock =
    typeof rawDock.showDock === 'boolean'
      ? rawDock.showDock
      : DEFAULT_PREFERENCES_V1.dock.showDock
  const showSpotlight =
    typeof rawDock.showSpotlight === 'boolean'
      ? rawDock.showSpotlight
      : DEFAULT_PREFERENCES_V1.dock.showSpotlight
  const spotlightStyle: SpotlightStylePreset =
    typeof rawDock.spotlightStyle === 'string' && SPOTLIGHT_STYLE_SET.has(rawDock.spotlightStyle)
      ? (rawDock.spotlightStyle as SpotlightStylePreset)
      : DEFAULT_PREFERENCES_V1.dock.spotlightStyle
  const showPageDots =
    typeof rawDock.showPageDots === 'boolean'
      ? rawDock.showPageDots
      : DEFAULT_PREFERENCES_V1.dock.showPageDots

  const hostIntegration: HostIntegrationPreferences = {
    simplifySidebar:
      typeof rawHost.simplifySidebar === 'boolean'
        ? rawHost.simplifySidebar
        : DEFAULT_HOST_INTEGRATION.simplifySidebar,
    autoCollapseSidebar:
      typeof rawHost.autoCollapseSidebar === 'boolean'
        ? rawHost.autoCollapseSidebar
        : DEFAULT_HOST_INTEGRATION.autoCollapseSidebar,
    showLeadingHomeButton:
      typeof rawHost.showLeadingHomeButton === 'boolean'
        ? rawHost.showLeadingHomeButton
        : DEFAULT_HOST_INTEGRATION.showLeadingHomeButton,
  }

  const display: DisplayLayoutPreferences = {
    mode:
      typeof rawDisplay.mode === 'string' && DISPLAY_MODE_SET.has(rawDisplay.mode)
        ? (rawDisplay.mode as DisplayMode)
        : DEFAULT_DISPLAY_LAYOUT_PREFERENCES.mode,
    arrangement:
      typeof rawDisplay.arrangement === 'string' &&
      BIG_SCREEN_ARRANGEMENT_SET.has(rawDisplay.arrangement)
        ? (rawDisplay.arrangement as BigScreenArrangement)
        : DEFAULT_DISPLAY_LAYOUT_PREFERENCES.arrangement,
    splitZoneOrder:
      typeof rawDisplay.splitZoneOrder === 'string' &&
      SPLIT_ZONE_ORDER_SET.has(rawDisplay.splitZoneOrder)
        ? (rawDisplay.splitZoneOrder as SplitZoneOrder)
        : DEFAULT_DISPLAY_LAYOUT_PREFERENCES.splitZoneOrder,
  }

  return {
    version: 1,
    wallpaperPair: {
      enabled: typeof rawPair.enabled === 'boolean' ? rawPair.enabled : false,
      light: sanitizeBackgroundConfig(rawPair.light),
      dark: sanitizeBackgroundConfig(rawPair.dark),
    },
    appearance: {
      iconStyle,
      iconTintHue,
      iconSize,
      labelStyle,
      glassStyle,
      autoHideToolbar,
      reduceMotion,
    },
    dock: {
      showDock,
      showSpotlight,
      spotlightStyle,
      showPageDots,
    },
    hostIntegration,
    display,
  }
}

/**
 * Resolve the active `BackgroundConfig` for the current host `colorScheme`,
 * honoring Light/Dark independent wallpaper pairing when enabled.
 */
export function resolveEffectiveBackground(
  background: BackgroundConfig,
  preferences: MyDesktopPreferencesV1,
  colorScheme: 'light' | 'dark',
): BackgroundConfig {
  if (preferences.wallpaperPair.enabled) {
    return sanitizeBackgroundConfig(preferences.wallpaperPair[colorScheme])
  }
  return sanitizeBackgroundConfig(background)
}

/**
 * Create a clean default in-memory `MyDesktopConfigSnapshot`.
 *
 * @returns Fresh default snapshot with empty layout, default glow background, preferences, and empty overrides/lists.
 */
export function createDefaultSnapshot(): MyDesktopConfigSnapshot {
  return {
    openOnStartup: false,
    maxColumns: CANONICAL_GRID_COLS,
    autoAlign: false,
    layout: createEmptyLayout('page-1'),
    background: { ...DEFAULT_BACKGROUND_CONFIG },
    preferences: createDefaultPreferences(),
    iconOverrides: {},
    visibility: { hiddenIds: [], shownBackgroundIds: [] },
    displacedShortcuts: [],
  }
}

function areConfigValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i += 1) {
      if (!areConfigValuesEqual(a[i], b[i])) return false
    }
    return true
  }
  const recA = a as Record<string, unknown>
  const recB = b as Record<string, unknown>
  const keysA = Object.keys(recA)
  const keysB = Object.keys(recB)
  if (keysA.length !== keysB.length) return false
  for (let i = 0; i < keysA.length; i += 1) {
    const key = keysA[i]!
    if (!Object.prototype.hasOwnProperty.call(recB, key) || !areConfigValuesEqual(recA[key], recB[key])) {
      return false
    }
  }
  return true
}

function areWidgetConfigsEqual(
  a: WidgetConfigMap | undefined,
  b: WidgetConfigMap | undefined,
): boolean {
  if (a === b) return true
  const keysA = a ? Object.keys(a) : []
  const keysB = b ? Object.keys(b) : []
  if (keysA.length !== keysB.length) return false
  if (keysA.length === 0) return true
  if (!a || !b) return false
  for (let i = 0; i < keysA.length; i += 1) {
    const key = keysA[i]!
    if (!Object.prototype.hasOwnProperty.call(b, key) || !areConfigValuesEqual(a[key], b[key])) {
      return false
    }
  }
  return true
}

function areDesktopItemsEqual(a: DesktopItem, b: DesktopItem): boolean {
  if (a === b) return true
  if (a.kind !== b.kind || a.itemId !== b.itemId || a.col !== b.col || a.row !== b.row) {
    return false
  }
  if (a.kind === 'folder' && b.kind === 'folder') {
    if (a.title !== b.title || a.children.length !== b.children.length) return false
    for (let i = 0; i < a.children.length; i += 1) {
      if (a.children[i] !== b.children[i]) return false
    }
    return true
  }
  if (a.kind === 'widget' && b.kind === 'widget') {
    return (
      a.widgetId === b.widgetId &&
      a.size === b.size &&
      areWidgetConfigsEqual(a.config, b.config)
    )
  }
  return true
}

function areSpatialCanvasesEqual(
  a: SpatialCanvasLayout | undefined,
  b: SpatialCanvasLayout | undefined,
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  if (a.baseCols !== b.baseCols || a.baseRows !== b.baseRows || a.pages.length !== b.pages.length) {
    return false
  }
  for (let p = 0; p < a.pages.length; p += 1) {
    const pageA = a.pages[p]
    const pageB = b.pages[p]
    if (!pageA || !pageB) return false
    if (pageA === pageB) continue
    if (pageA.id !== pageB.id || pageA.items.length !== pageB.items.length) return false
    for (let i = 0; i < pageA.items.length; i += 1) {
      const itemA = pageA.items[i]
      const itemB = pageB.items[i]
      if (
        !itemA ||
        !itemB ||
        itemA.itemId !== itemB.itemId ||
        itemA.col !== itemB.col ||
        itemA.row !== itemB.row
      ) {
        return false
      }
    }
  }
  return true
}

function areAdaptiveLayoutsEqual(
  a: DesktopAdaptiveLayouts | undefined,
  b: DesktopAdaptiveLayouts | undefined,
): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    areSpatialCanvasesEqual(a.free, b.free) &&
    areSpatialCanvasesEqual(a.splitWidgets, b.splitWidgets) &&
    areSpatialCanvasesEqual(a.splitApps, b.splitApps)
  )
}

/**
 * Fast pure structural equality comparison for two `DesktopLayoutV1` trees.
 * Avoids double-sanitization and `JSON.stringify` allocations on store hot paths.
 */
export function areLayoutsEqual(a: DesktopLayoutV1, b: DesktopLayoutV1): boolean {
  if (a === b) return true
  if (a.version !== b.version || a.pages.length !== b.pages.length) return false
  for (let p = 0; p < a.pages.length; p += 1) {
    const pageA = a.pages[p]
    const pageB = b.pages[p]
    if (!pageA || !pageB) return false
    if (pageA === pageB) continue
    if (pageA.id !== pageB.id || pageA.items.length !== pageB.items.length) return false
    for (let i = 0; i < pageA.items.length; i += 1) {
      const itemA = pageA.items[i]
      const itemB = pageB.items[i]
      if (!itemA || !itemB || !areDesktopItemsEqual(itemA, itemB)) return false
    }
  }
  return areAdaptiveLayoutsEqual(a.adaptive, b.adaptive)
}

/**
 * Inspect and validate `layoutJson`, distinguishing `ok`, `missing`, `invalid`
 * (corrupted JSON or malformed v1 structure), and `unsupported` (unknown schema
 * version such as `version: 2`) so callers can enter read-only recovery mode
 * without silently overwriting user data.
 */
function isValidRawDesktopItem(raw: unknown): boolean {
  if (!isPlainRecord(raw)) return false
  const kind = raw.kind
  if (kind !== 'app' && kind !== 'folder' && kind !== 'widget') return false
  if (typeof raw.itemId !== 'string' || raw.itemId.trim().length === 0) return false
  if (raw.col !== undefined && (typeof raw.col !== 'number' || !Number.isFinite(raw.col))) return false
  if (raw.row !== undefined && (typeof raw.row !== 'number' || !Number.isFinite(raw.row))) return false
  if (kind === 'folder') {
    if (raw.title !== undefined && typeof raw.title !== 'string') return false
    if (!Array.isArray(raw.children) || raw.children.length === 0) return false
    if (raw.children.some((child) => typeof child !== 'string' || child.trim().length === 0)) {
      return false
    }
  }
  if (kind === 'widget') {
    if (typeof raw.widgetId !== 'string' || raw.widgetId.trim().length === 0) return false
    if (raw.size !== undefined && typeof raw.size !== 'string') return false
    if (raw.config !== undefined && !isPlainRecord(raw.config)) return false
  }
  return true
}

function isValidRawLayoutV1(value: unknown): boolean {
  if (!isPlainRecord(value) || value.version !== 1 || !Array.isArray(value.pages)) {
    return false
  }
  for (const rawPage of value.pages) {
    if (!isPlainRecord(rawPage) || !Array.isArray(rawPage.items)) return false
    if (rawPage.id !== undefined && (typeof rawPage.id !== 'string' || rawPage.id.trim().length === 0)) {
      return false
    }
    for (const rawItem of rawPage.items) {
      if (!isValidRawDesktopItem(rawItem)) return false
    }
  }
  return true
}

export function inspectLayoutJson(
  raw: unknown,
  fallbackCols: number = CANONICAL_GRID_COLS,
): LayoutParseResult {
  if (raw === undefined || raw === null) {
    return { status: 'missing', layout: createEmptyLayout('page-1') }
  }
  if (typeof raw !== 'string') {
    return {
      status: 'invalid',
      rawLayoutJson: String(raw),
      layout: createEmptyLayout('page-1'),
    }
  }
  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    return { status: 'missing', layout: createEmptyLayout('page-1') }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch (_error) {
    return {
      status: 'invalid',
      rawLayoutJson: raw,
      layout: createEmptyLayout('page-1'),
    }
  }
  if (!isPlainRecord(parsed)) {
    return {
      status: 'invalid',
      rawLayoutJson: raw,
      layout: createEmptyLayout('page-1'),
    }
  }
  if (typeof parsed.version === 'number' && Number.isFinite(parsed.version) && parsed.version !== 1) {
    return {
      status: 'unsupported',
      rawLayoutJson: raw,
      detectedVersion: parsed.version,
      layout: createEmptyLayout('page-1'),
    }
  }
  if (!isValidRawLayoutV1(parsed)) {
    return {
      status: 'invalid',
      rawLayoutJson: raw,
      layout: createEmptyLayout('page-1'),
    }
  }
  return {
    status: 'ok',
    layout: sanitizeLayoutValue(parsed, fallbackCols),
  }
}

/**
 * Parse and validate `layoutJson` into a collision-free `DesktopLayoutV1`.
 *
 * @param raw - Serialized JSON string (or untrusted input).
 * @returns Validated `DesktopLayoutV1` (falls back to a single empty page on error).
 */
export function parseLayoutJson(raw: unknown): DesktopLayoutV1 {
  return sanitizeLayoutValue(safeJsonParse(raw))
}

/**
 * Serialize a `DesktopLayoutV1` cleanly to JSON.
 *
 * @param layout - Desktop layout to serialize.
 * @returns Canonical JSON string.
 */
export function serializeLayoutJson(layout: DesktopLayoutV1): string {
  return JSON.stringify(sanitizeLayoutValue(layout))
}

/**
 * Parse and sanitize `backgroundJson` into a clamped `BackgroundConfig`.
 *
 * @param raw - Serialized JSON string (or untrusted input).
 * @returns Validated `BackgroundConfig`.
 */
export function parseBackgroundJson(raw: unknown): BackgroundConfig {
  return sanitizeBackgroundConfig(safeJsonParse(raw))
}

/**
 * Serialize a sanitized `BackgroundConfig` to JSON.
 *
 * @param config - Background config to serialize.
 * @returns JSON string.
 */
export function serializeBackgroundJson(config: BackgroundConfig): string {
  return JSON.stringify(sanitizeBackgroundConfig(config))
}

/**
 * Parse and sanitize `preferencesJson` into a version-1 `MyDesktopPreferencesV1`.
 *
 * @param raw - Serialized JSON string (or untrusted input).
 * @returns Validated `MyDesktopPreferencesV1`.
 */
export function parsePreferencesJson(raw: unknown): MyDesktopPreferencesV1 {
  return sanitizePreferences(safeJsonParse(raw))
}

/**
 * Serialize a sanitized `MyDesktopPreferencesV1` to JSON.
 *
 * @param preferences - Preferences payload to serialize.
 * @returns JSON string.
 */
export function serializePreferencesJson(preferences: MyDesktopPreferencesV1): string {
  return JSON.stringify(sanitizePreferences(preferences))
}

/**
 * Parse and sanitize `iconOverridesJson`.
 *
 * @param raw - Serialized JSON string (or untrusted input).
 * @returns Sanitized `IconOverridesMap` (defaults to `{}`).
 */
export function parseIconOverridesJson(raw: unknown): IconOverridesMap {
  return sanitizeIconOverridesValue(safeJsonParse(raw))
}

/**
 * Serialize a sanitized `IconOverridesMap` to JSON.
 *
 * @param overrides - Override map to serialize.
 * @returns JSON string.
 */
export function serializeIconOverridesJson(overrides: IconOverridesMap): string {
  return JSON.stringify(sanitizeIconOverridesValue(overrides))
}

/**
 * Parse and sanitize `visibilityJson`.
 *
 * @param raw - Serialized JSON string (or untrusted input).
 * @returns Sanitized `VisibilityConfig`.
 */
export function parseVisibilityJson(raw: unknown): VisibilityConfig {
  return sanitizeVisibilityValue(safeJsonParse(raw))
}

/**
 * Serialize a sanitized `VisibilityConfig` to JSON.
 *
 * @param visibility - Visibility configuration to serialize.
 * @returns JSON string.
 */
export function serializeVisibilityJson(visibility: VisibilityConfig): string {
  return JSON.stringify(sanitizeVisibilityValue(visibility))
}

/**
 * Parse and sanitize `displacedShortcutsJson`.
 *
 * @param raw - Serialized JSON string (or untrusted input).
 * @returns Sanitized `DisplacedShortcutRecord[]` (defaults to `[]`).
 */
export function parseDisplacedShortcutsJson(raw: unknown): DisplacedShortcutRecord[] {
  return sanitizeDisplacedShortcutsValue(safeJsonParse(raw))
}

/**
 * Serialize a sanitized `DisplacedShortcutRecord[]` to JSON.
 *
 * @param records - Displaced shortcut records to serialize.
 * @returns JSON string.
 */
export function serializeDisplacedShortcutsJson(
  records: readonly DisplacedShortcutRecord[],
): string {
  return JSON.stringify(sanitizeDisplacedShortcutsValue(records))
}

/**
 * Parse a complete or partial Host Config object (`dsh-my-desktop`) into a fully
 * validated `MyDesktopConfigSnapshot`.
 *
 * @param raw - Raw Host Config values from `ctx.configForms.get('dsh-my-desktop')`.
 * @returns Validated `MyDesktopConfigSnapshot`.
 */
/**
 * Parse a complete or partial Host Config object (`dsh-my-desktop`) together
 * with layout health diagnostics so the store can enter read-only recovery
 * when `layoutJson` is corrupted or from an unsupported future version.
 */
export function parseHostConfigResult(
  raw: Partial<Record<keyof MyDesktopHostConfig, unknown>> | null | undefined,
): HostConfigParseResult {
  if (!isPlainRecord(raw)) {
    return {
      snapshot: createDefaultSnapshot(),
      layoutStatus: 'missing',
      layoutRecovery: null,
    }
  }
  const maxColumns = sanitizeMaxColumns(raw.maxColumns)
  const inspectedLayout = inspectLayoutJson(raw.layoutJson, maxColumns)
  const layoutRecovery: LayoutRecoveryState | null =
    inspectedLayout.status === 'invalid'
      ? {
          status: 'invalid',
          rawLayoutJson: inspectedLayout.rawLayoutJson,
        }
      : inspectedLayout.status === 'unsupported'
        ? {
            status: 'unsupported',
            rawLayoutJson: inspectedLayout.rawLayoutJson,
            ...(inspectedLayout.detectedVersion !== undefined
              ? { detectedVersion: inspectedLayout.detectedVersion }
              : {}),
          }
        : null

  return {
    snapshot: {
      openOnStartup: typeof raw.openOnStartup === 'boolean' ? raw.openOnStartup : false,
      maxColumns,
      autoAlign: typeof raw.autoAlign === 'boolean' ? raw.autoAlign : false,
      layout: inspectedLayout.layout,
      background: parseBackgroundJson(raw.backgroundJson),
      preferences: parsePreferencesJson(raw.preferencesJson),
      iconOverrides: parseIconOverridesJson(raw.iconOverridesJson),
      visibility: parseVisibilityJson(raw.visibilityJson),
      displacedShortcuts: parseDisplacedShortcutsJson(raw.displacedShortcutsJson),
    },
    layoutStatus: inspectedLayout.status,
    layoutRecovery,
  }
}

export function parseHostConfig(
  raw: Partial<Record<keyof MyDesktopHostConfig, unknown>> | null | undefined,
): MyDesktopConfigSnapshot {
  return parseHostConfigResult(raw).snapshot
}

/**
 * Serialize an in-memory `MyDesktopConfigSnapshot` back into exact volatile
 * Host Config fields ready for `form.set(...)`.
 *
 * @param snapshot - Current in-memory MyDesktop snapshot.
 * @returns Serialized `MyDesktopHostConfig`.
 */
export function serializeSnapshotToHostConfig(
  snapshot: MyDesktopConfigSnapshot,
): MyDesktopHostConfig {
  const maxColumns = sanitizeMaxColumns(snapshot.maxColumns)
  return {
    openOnStartup: Boolean(snapshot.openOnStartup),
    maxColumns,
    autoAlign: Boolean(snapshot.autoAlign),
    layoutJson: JSON.stringify(sanitizeLayoutValue(snapshot.layout, maxColumns)),
    backgroundJson: serializeBackgroundJson(snapshot.background),
    preferencesJson: serializePreferencesJson(snapshot.preferences),
    iconOverridesJson: serializeIconOverridesJson(snapshot.iconOverrides),
    visibilityJson: serializeVisibilityJson(snapshot.visibility),
    displacedShortcutsJson: serializeDisplacedShortcutsJson(snapshot.displacedShortcuts),
  }
}

/**
 * Parse and validate a browser warm-start cache payload stored under
 * `localStorage[MY_DESKTOP_CACHE_KEY]` (`dsh.my-desktop.cache.v1`).
 *
 * @param raw - Raw string read from `localStorage`.
 * @returns Validated `MyDesktopWarmCacheV1`, or `null` when missing/corrupt/unsupported.
 */
export function parseWarmCacheJson(raw: unknown): MyDesktopWarmCacheV1 | null {
  const parsed = safeJsonParse(raw)
  if (!isPlainRecord(parsed) || parsed.version !== 1) return null
  if (!isPlainRecord(parsed.snapshot)) return null

  const savedAt =
    typeof parsed.savedAt === 'number' && Number.isFinite(parsed.savedAt) && parsed.savedAt >= 0
      ? Math.floor(parsed.savedAt)
      : 0

  const rawSnap = parsed.snapshot
  const maxColumns = sanitizeMaxColumns(rawSnap.maxColumns)
  const snapshot: MyDesktopConfigSnapshot = {
    openOnStartup: typeof rawSnap.openOnStartup === 'boolean' ? rawSnap.openOnStartup : false,
    maxColumns,
    autoAlign: typeof rawSnap.autoAlign === 'boolean' ? rawSnap.autoAlign : false,
    layout: sanitizeLayoutValue(rawSnap.layout, maxColumns),
    background: sanitizeBackgroundConfig(rawSnap.background),
    preferences: sanitizePreferences(rawSnap.preferences),
    iconOverrides: sanitizeIconOverridesValue(rawSnap.iconOverrides),
    visibility: sanitizeVisibilityValue(rawSnap.visibility),
    displacedShortcuts: sanitizeDisplacedShortcutsValue(rawSnap.displacedShortcuts),
  }

  return {
    version: 1,
    savedAt,
    snapshot,
  }
}

/**
 * Serialize a `MyDesktopConfigSnapshot` into the version-1 warm-cache string
 * for `localStorage[MY_DESKTOP_CACHE_KEY]`.
 *
 * @param snapshot - Snapshot to cache.
 * @param savedAt - Timestamp in epoch milliseconds (defaults to `Date.now()`).
 * @returns Serialized `MyDesktopWarmCacheV1` JSON string.
 */
export function serializeWarmCache(
  snapshot: MyDesktopConfigSnapshot,
  savedAt: number = Date.now(),
): string {
  const safeSavedAt = Number.isFinite(savedAt) && savedAt >= 0 ? Math.floor(savedAt) : 0
  const maxColumns = sanitizeMaxColumns(snapshot.maxColumns)
  const payload: MyDesktopWarmCacheV1 = {
    version: 1,
    savedAt: safeSavedAt,
    snapshot: {
      openOnStartup: Boolean(snapshot.openOnStartup),
      maxColumns,
      autoAlign: Boolean(snapshot.autoAlign),
      layout: sanitizeLayoutValue(snapshot.layout, maxColumns),
      background: sanitizeBackgroundConfig(snapshot.background),
      preferences: sanitizePreferences(snapshot.preferences),
      iconOverrides: sanitizeIconOverridesValue(snapshot.iconOverrides),
      visibility: sanitizeVisibilityValue(snapshot.visibility),
      displacedShortcuts: sanitizeDisplacedShortcutsValue(snapshot.displacedShortcuts),
    },
  }
  return JSON.stringify(payload)
}

/**
 * Serialize a shareable desktop beautification profile (preferences, background,
 * layout, grid density, auto-align, icon overrides, and visibility) to formatted JSON.
 */
export function serializeProfileExport(
  snapshot: MyDesktopConfigSnapshot,
  exportedAt: string = new Date().toISOString(),
): string {
  const maxColumns = sanitizeMaxColumns(snapshot.maxColumns)
  const payload: MyDesktopProfileExportV1 = {
    schema: MY_DESKTOP_PROFILE_SCHEMA,
    version: 1,
    exportedAt,
    maxColumns,
    autoAlign: Boolean(snapshot.autoAlign),
    background: sanitizeBackgroundConfig(snapshot.background),
    preferences: sanitizePreferences(snapshot.preferences),
    layout: sanitizeLayoutValue(snapshot.layout, maxColumns),
    iconOverrides: sanitizeIconOverridesValue(snapshot.iconOverrides),
    visibility: sanitizeVisibilityValue(snapshot.visibility),
  }
  return JSON.stringify(payload, null, 2)
}

/**
 * Strictly validate and sanitize an imported desktop profile JSON string.
 * Rejects empty, malformed, wrong-schema, wrong-version, or sectionless files
 * without throwing, and runs every accepted section through the canonical sanitizers.
 */
function isValidRawBackgroundSection(value: unknown, requireMode: boolean): boolean {
  if (!isPlainRecord(value)) return false
  if (value.version !== undefined && value.version !== 1) return false
  const keys = Object.keys(value)
  if (keys.length === 0) return false
  if (value.mode !== undefined) {
    if (value.mode !== 'preset' && value.mode !== 'image') return false
  } else if (requireMode) {
    return false
  }
  if (value.preset !== undefined && typeof value.preset !== 'string') return false
  if (value.wallpaperId !== undefined && value.wallpaperId !== null && typeof value.wallpaperId !== 'string') {
    return false
  }
  if (value.imageFit !== undefined && typeof value.imageFit !== 'string') return false
  if (value.imageBgColor !== undefined && typeof value.imageBgColor !== 'string') return false
  for (const numKey of ['imageVersion', 'scrimOpacity', 'blurPx', 'vignetteOpacity', 'saturation'] as const) {
    const field = value[numKey]
    if (field !== undefined && (typeof field !== 'number' || !Number.isFinite(field))) return false
  }
  return true
}

function isOptionalEnumString(
  value: unknown,
  allowed: ReadonlySet<string>,
  strict: boolean,
): boolean {
  if (value === undefined) return true
  if (typeof value !== 'string') return false
  return strict ? allowed.has(value) : true
}

function isOptionalBoolean(value: unknown): boolean {
  return value === undefined || typeof value === 'boolean'
}

function isOptionalFiniteNumber(value: unknown): boolean {
  return value === undefined || (typeof value === 'number' && Number.isFinite(value))
}

function isValidRawPreferencesSection(value: unknown, strict: boolean): boolean {
  if (!isPlainRecord(value)) return false
  if (value.version !== undefined && value.version !== 1) return false
  if (strict && value.version !== 1) return false
  if (value.wallpaperPair !== undefined) {
    if (!isPlainRecord(value.wallpaperPair)) return false
    if (!isOptionalBoolean(value.wallpaperPair.enabled)) {
      return false
    }
    if (value.wallpaperPair.light !== undefined && !isValidRawBackgroundSection(value.wallpaperPair.light, strict)) {
      return false
    }
    if (value.wallpaperPair.dark !== undefined && !isValidRawBackgroundSection(value.wallpaperPair.dark, strict)) {
      return false
    }
  } else if (strict) {
    return false
  }
  if (value.appearance !== undefined) {
    if (!isPlainRecord(value.appearance)) return false
    const a = value.appearance
    if (!isOptionalEnumString(a.iconStyle, ICON_STYLE_SET, strict)) return false
    if (!isOptionalFiniteNumber(a.iconTintHue)) return false
    if (!isOptionalEnumString(a.iconSize, ICON_SIZE_SET, strict)) return false
    if (!isOptionalEnumString(a.labelStyle, LABEL_STYLE_SET, strict)) return false
    if (!isOptionalEnumString(a.glassStyle, GLASS_STYLE_SET, strict)) return false
    if (!isOptionalBoolean(a.autoHideToolbar)) return false
    if (!isOptionalBoolean(a.reduceMotion)) return false
  } else if (strict) {
    return false
  }
  if (value.dock !== undefined) {
    if (!isPlainRecord(value.dock)) return false
    const d = value.dock
    if (!isOptionalBoolean(d.showDock)) return false
    if (!isOptionalBoolean(d.showSpotlight)) return false
    if (!isOptionalEnumString(d.spotlightStyle, SPOTLIGHT_STYLE_SET, strict)) return false
    if (!isOptionalBoolean(d.showPageDots)) return false
  } else if (strict) {
    return false
  }
  if (value.hostIntegration !== undefined) {
    if (!isPlainRecord(value.hostIntegration)) return false
    const h = value.hostIntegration
    if (!isOptionalBoolean(h.simplifySidebar)) return false
    if (!isOptionalBoolean(h.autoCollapseSidebar)) return false
    if (!isOptionalBoolean(h.showLeadingHomeButton)) return false
  } else if (strict) {
    return false
  }
  // Keep `display` optional even when strict === true so legacy v1 profile backups remain valid.
  if (value.display !== undefined) {
    if (!isPlainRecord(value.display)) return false
    const disp = value.display
    if (!isOptionalEnumString(disp.mode, DISPLAY_MODE_SET, strict)) return false
    if (!isOptionalEnumString(disp.arrangement, BIG_SCREEN_ARRANGEMENT_SET, strict)) return false
    if (!isOptionalEnumString(disp.splitZoneOrder, SPLIT_ZONE_ORDER_SET, strict)) return false
  }
  return true
}

function isValidRawIconOverridesSection(value: unknown): boolean {
  if (!isPlainRecord(value)) return false
  for (const entry of Object.values(value)) {
    if (!isPlainRecord(entry)) return false
    if (entry.customTitle !== undefined && typeof entry.customTitle !== 'string') return false
    if (entry.paletteId !== undefined && typeof entry.paletteId !== 'string') return false
    if (entry.customSymbol !== undefined && typeof entry.customSymbol !== 'string') return false
  }
  return true
}

function isValidRawVisibilitySection(value: unknown, strict: boolean): boolean {
  if (!isPlainRecord(value)) return false
  if (value.hiddenIds !== undefined) {
    if (!Array.isArray(value.hiddenIds) || value.hiddenIds.some((id) => typeof id !== 'string')) {
      return false
    }
  } else if (strict) {
    return false
  }
  if (value.shownBackgroundIds !== undefined) {
    if (
      !Array.isArray(value.shownBackgroundIds) ||
      value.shownBackgroundIds.some((id) => typeof id !== 'string')
    ) {
      return false
    }
  } else if (strict) {
    return false
  }
  return true
}

export function parseProfileImport(
  raw: unknown,
  options?: ProfileImportOptions,
): ProfileImportResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return { ok: false, error: 'empty' }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (_error) {
    return { ok: false, error: 'invalid_json' }
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, error: 'not_object' }
  }

  if (parsed.schema !== MY_DESKTOP_PROFILE_SCHEMA) {
    return { ok: false, error: 'unsupported_schema' }
  }

  if (parsed.version !== 1) {
    return { ok: false, error: 'unsupported_version' }
  }

  const allowPartial = options?.allowPartial === true
  const strict = !allowPartial

  if (strict) {
    // Full backup requires every core section (including visibility) to be present before deep validation.
    if (
      parsed.maxColumns === undefined ||
      parsed.autoAlign === undefined ||
      parsed.background === undefined ||
      parsed.preferences === undefined ||
      parsed.layout === undefined ||
      parsed.iconOverrides === undefined ||
      parsed.visibility === undefined
    ) {
      return { ok: false, error: 'missing_sections' }
    }
  }

  // Strict pre-sanitization structural checks for every provided section.
  if (parsed.autoAlign !== undefined && typeof parsed.autoAlign !== 'boolean') {
    return { ok: false, error: 'invalid_section' }
  }
  if (strict && parsed.maxColumns !== undefined && parsed.maxColumns !== 5 && parsed.maxColumns !== 6 && parsed.maxColumns !== 8) {
    return { ok: false, error: 'invalid_section' }
  }
  if (parsed.background !== undefined && !isValidRawBackgroundSection(parsed.background, strict)) {
    return { ok: false, error: 'invalid_section' }
  }
  if (parsed.preferences !== undefined && !isValidRawPreferencesSection(parsed.preferences, strict)) {
    return { ok: false, error: 'invalid_section' }
  }
  if (parsed.layout !== undefined && !isValidRawLayoutV1(parsed.layout)) {
    return { ok: false, error: 'invalid_section' }
  }
  if (parsed.iconOverrides !== undefined && !isValidRawIconOverridesSection(parsed.iconOverrides)) {
    return { ok: false, error: 'invalid_section' }
  }
  if (parsed.visibility !== undefined && !isValidRawVisibilitySection(parsed.visibility, strict)) {
    return { ok: false, error: 'invalid_section' }
  }

  const hasMaxColumns = parsed.maxColumns === 5 || parsed.maxColumns === 6 || parsed.maxColumns === 8
  const maxColumns = hasMaxColumns ? sanitizeMaxColumns(parsed.maxColumns) : undefined
  const autoAlign = typeof parsed.autoAlign === 'boolean' ? parsed.autoAlign : undefined
  const background = isPlainRecord(parsed.background)
    ? sanitizeBackgroundConfig(parsed.background)
    : undefined
  const preferences = isPlainRecord(parsed.preferences)
    ? sanitizePreferences(parsed.preferences)
    : undefined
  const layout =
    isPlainRecord(parsed.layout)
      ? sanitizeLayoutValue(parsed.layout, maxColumns ?? CANONICAL_GRID_COLS)
      : undefined
  const iconOverrides = isPlainRecord(parsed.iconOverrides)
    ? sanitizeIconOverridesValue(parsed.iconOverrides)
    : undefined
  const visibility = isPlainRecord(parsed.visibility)
    ? sanitizeVisibilityValue(parsed.visibility)
    : undefined

  if (strict) {
    // Full backup requires every core section (including visibility) to be present and valid.
    if (
      maxColumns === undefined ||
      autoAlign === undefined ||
      background === undefined ||
      preferences === undefined ||
      layout === undefined ||
      iconOverrides === undefined ||
      visibility === undefined
    ) {
      return { ok: false, error: 'missing_sections' }
    }
  } else if (
    maxColumns === undefined &&
    autoAlign === undefined &&
    background === undefined &&
    preferences === undefined &&
    layout === undefined &&
    iconOverrides === undefined &&
    visibility === undefined
  ) {
    return { ok: false, error: 'missing_sections' }
  }

  const profile: SanitizedProfileImportPayload = {
    ...(maxColumns !== undefined ? { maxColumns } : {}),
    ...(autoAlign !== undefined ? { autoAlign } : {}),
    ...(background !== undefined ? { background } : {}),
    ...(preferences !== undefined ? { preferences } : {}),
    ...(layout !== undefined ? { layout } : {}),
    ...(iconOverrides !== undefined ? { iconOverrides } : {}),
    ...(visibility !== undefined ? { visibility } : {}),
  }

  return { ok: true, profile }
}
