/**
 * Frozen domain types, protocol constants, and pure-engine contracts for
 * `dsh-my-desktop`. Zero DOM or Node built-in dependencies so every
 * module in `src/shared/`, `src/host/`, `src/client/`, and `tests/` can
 * import directly under strict TypeScript and native Node 26 strip-types.
 */

// ---------------------------------------------------------------------------
// Plugin identifiers, slots, routes, and storage constants
// ---------------------------------------------------------------------------

/** Cordis patch entry ID and ConfigForm namespace (from cordis.patch.yml). */
export const MY_DESKTOP_NAMESPACE = 'dsh-my-desktop' as const

/** Main panel key and sidebar.panellist registration ID. */
export const MY_DESKTOP_PANEL_ID = 'my-desktop' as const

/** Client locale namespace registered via `ctx.locale.register`. */
export const MY_DESKTOP_LOCALE_NS = 'my-desktop' as const

/** Open list slot declared by MyDesktop's `main` panel for desktop widgets. */
export const MY_DESKTOP_WIDGET_SLOT = 'my-desktop.widget' as const

/** Session-maybe child slot declared by MyDesktop's `main` panel for Spotlight composer. */
export const MY_DESKTOP_COMPOSER_SLOT = 'my-desktop.composer' as const

/** Shortcut command ID registered with `ctx.shortcuts`. */
export const MY_DESKTOP_SHORTCUT_ID = 'my-desktop.open' as const

/** Warm-start localStorage cache key for zero-flash desktop rendering. */
export const MY_DESKTOP_CACHE_KEY = 'dsh.my-desktop.cache.v1' as const

/** Host HTTP endpoint serving local wallpaper upload/read/delete. */
export const WALLPAPER_API_PATH = '/api/my-desktop/wallpaper' as const

/** Host HTTP endpoint proxying DeepSeek balance, daily spend tracking, and key management. */
export const DEEPSEEK_BALANCE_API_PATH = '/api/my-desktop/deepseek-balance' as const

/** Credential origin reported by the DeepSeek balance Host service. */
export type DeepSeekCredentialSource = 'dsh-account' | 'dsh-credentials' | 'env' | 'none'

/** Machine-readable error code returned by `/api/my-desktop/deepseek-balance`. */
export type DeepSeekBalanceErrorCode =
  | 'no_key'
  | 'invalid_key'
  | 'rate_limited'
  | 'upstream_error'
  | 'network_error'

/** Per-currency balance entry returned by DeepSeek's `/user/balance` API. */
export interface DeepSeekBalanceInfo {
  readonly currency: string
  readonly totalBalance: string
  readonly grantedBalance: string
  readonly toppedUpBalance: string
}

/** Sanitized balance & daily spend snapshot returned by the Host proxy (never includes raw API keys). */
export interface DeepSeekBalanceSnapshot {
  readonly ok: true
  readonly configured: boolean
  readonly source: DeepSeekCredentialSource
  readonly isAvailable: boolean | null
  readonly currency: string | null
  readonly totalBalance: string | null
  readonly grantedBalance: string | null
  readonly toppedUpBalance: string | null
  readonly balances: readonly DeepSeekBalanceInfo[]
  readonly spentToday: string | null
  readonly topUpToday: string | null
  readonly baselineBalance: string | null
  readonly todayDate: string
  readonly updatedAt: string | null
  readonly cached?: boolean
  readonly error?: string
  readonly errorCode?: DeepSeekBalanceErrorCode
}

/** DeepSeek time-of-day pricing phase. */
export type DeepSeekPricingPhase = 'peak' | 'off-peak'

/** Calendar day classification under DeepSeek's pricing schedule. */
export type DeepSeekDayKind = 'workday' | 'weekend' | 'holiday'

/** Half-open minute interval `[startMinute, endMinute)` in Beijing Time (`0 .. 1440`). */
export interface DeepSeekPeakWindow {
  readonly startMinute: number
  readonly endMinute: number
}

/** Computed live DeepSeek peak/off-peak pricing status for Beijing Time (`UTC+8`). */
export interface DeepSeekPricingStatus {
  readonly phase: DeepSeekPricingPhase
  readonly dayKind: DeepSeekDayKind
  readonly multiplier: 1 | 0.5
  readonly beijingDate: string
  readonly beijingMinuteOfDay: number
  readonly beijingTimeText: string
  readonly isHolidayTableCovered: boolean
  readonly nextPhase: DeepSeekPricingPhase
  readonly nextTransitionAtMs: number
  readonly msUntilNextTransition: number
  readonly todayPeakWindows: readonly DeepSeekPeakWindow[]
}

/** Strict 25 MiB upload ceiling for local wallpapers. */
export const WALLPAPER_MAX_BYTES = 25 * 1024 * 1024

/** Maximum number of local wallpapers stored in the Host wallpaper library. */
export const WALLPAPER_LIBRARY_MAX_ITEMS = 8 as const

/** Special wallpaperId token selecting the bundled featured FiatCar photo. */
export const DEFAULT_WALLPAPER_ID = 'default' as const

/** Bundled DeepSeek Whale-chan curated wallpaper ID. */
export const BUILTIN_WHALE_WALLPAPER_ID = 'builtin-whale-chan' as const

/** Bundled Liang Wufeng cosmic wasteland curated wallpaper ID. */
export const BUILTIN_LIANG_WALLPAPER_ID = 'builtin-liang-wufeng' as const

/** Ordered list of all bundled curated wallpaper IDs. */
export const BUILTIN_WALLPAPER_IDS = [
  DEFAULT_WALLPAPER_ID,
  BUILTIN_WHALE_WALLPAPER_ID,
  BUILTIN_LIANG_WALLPAPER_ID,
] as const

/** One bundled curated wallpaper ID. */
export type BuiltinWallpaperId = (typeof BUILTIN_WALLPAPER_IDS)[number]

/** Strict MIME allowlist accepted for local wallpapers. */
export const WALLPAPER_ALLOWED_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/avif',
] as const

/** Supported local wallpaper MIME type. */
export type WallpaperMime = (typeof WALLPAPER_ALLOWED_MIMES)[number]

// ---------------------------------------------------------------------------
// Grid geometry and widget sizes
// ---------------------------------------------------------------------------

/** Canonical default desktop column count (6-column standard layout authority). */
export const CANONICAL_GRID_COLS = 6 as const

/** Upper bound of supported desktop column counts (8-column wide mode). */
export const MAX_GRID_COLS = 8 as const

/** User-selectable maximum desktop column limits exposed in Desktop Settings (5=spacious, 6=standard, 8=compact). */
export const MAX_GRID_COLUMNS_OPTIONS = [5, 6, 8] as const

/** Allowed maximum desktop column setting value. */
export type MaxGridColumns = (typeof MAX_GRID_COLUMNS_OPTIONS)[number]

/** Spacious desktop row count per page (5-column spacious mode). */
export const SPACIOUS_GRID_ROWS = 3 as const

/** Canonical desktop row count per page (6-column standard mode). */
export const CANONICAL_GRID_ROWS = 4 as const

/** Upper bound of desktop row count per page (8-column wide mode). */
export const MAX_GRID_ROWS = 5 as const

/** Responsive container-width breakpoints matching the iPadOS grid spec. */
export const GRID_BREAKPOINTS = {
  ultraWide8MinWidth: 1340,
  ultraWide7MinWidth: 1240,
  extraWideMinWidth: 1160,
  wideMinWidth: 940,
  mediumMinWidth: 720,
} as const

/** All six standard widget grid sizes supported by MyDesktop. */
export const WIDGET_SIZES = ['1x2', '2x1', '2x2', '3x2', '4x2', '4x3'] as const

/** Standard widget size token (`<cols>x<rows>`). */
export type WidgetSize = (typeof WIDGET_SIZES)[number]

/** 2D span occupied by an item on a desktop page. */
export interface GridSpan {
  readonly cols: number
  readonly rows: number
}

/** 0-based grid cell coordinate. */
export interface GridCell {
  readonly col: number
  readonly row: number
}

/** Active grid dimensions for a viewport width. */
export interface GridDimensions {
  readonly cols: number
  readonly rows: number
}

/** Exact `(cols, rows)` spans for every valid `WidgetSize`. */
export const WIDGET_SIZE_SPANS: Readonly<Record<WidgetSize, GridSpan>> = {
  '1x2': { cols: 1, rows: 2 },
  '2x1': { cols: 2, rows: 1 },
  '2x2': { cols: 2, rows: 2 },
  '3x2': { cols: 3, rows: 2 },
  '4x2': { cols: 4, rows: 2 },
  '4x3': { cols: 4, rows: 3 },
}

// ---------------------------------------------------------------------------
// Desktop layout model (version 1)
// ---------------------------------------------------------------------------

/** Single 1×1 plugin app icon on a desktop page. */
export interface AppDesktopItem {
  readonly kind: 'app'
  /** Stable ID: `panel:<panelId>` for Class A or `bundle:<packageName>` for Class B/C. */
  readonly itemId: string
  /** 0-based column in canonical 5-column coordinates. */
  readonly col: number
  /** 0-based row in canonical 4-row coordinates. */
  readonly row: number
}

/** 1×1 folder grouping two or more app icons (never nested folders or widgets). */
export interface FolderDesktopItem {
  readonly kind: 'folder'
  /** Stable ID: `folder:<uuid>`. */
  readonly itemId: string
  /** User-editable folder title. */
  readonly title: string
  readonly col: number
  readonly row: number
  /** Ordered list of child App `itemId`s. */
  readonly children: readonly string[]
}

/** Supported visual dial styles for the built-in Clock widget (`my-desktop:clock`). */
export const CLOCK_STYLES = ['digital', 'analog'] as const

/** Built-in Clock widget style (`'digital'` modern numerals or `'analog'` Apple dial). */
export type ClockStyle = (typeof CLOCK_STYLES)[number]

/** Hard ceiling for `text` widget setting character length (Protocol v2). */
export const MAX_WIDGET_TEXT_LENGTH = 80 as const

/** JSON-safe primitive value stored in a widget instance's `config`. */
export type WidgetConfigValue = string | number | boolean

/** Lightweight per-widget-instance configuration map persisted inside `layoutJson`. */
export type WidgetConfigMap = Readonly<Record<string, WidgetConfigValue>>

/** Incremental patch accepted by `updateConfig` (`null`/`undefined` deletes the key). */
export type WidgetConfigPatch = Readonly<Record<string, WidgetConfigValue | null | undefined>>

/** Multi-cell widget instance placed on a desktop page. */
export interface WidgetDesktopItem {
  readonly kind: 'widget'
  /** Stable instance ID: `widget:<widgetId>:<instanceUuid>`. */
  readonly itemId: string
  /** Registered `my-desktop.widget` entry ID. */
  readonly widgetId: string
  readonly size: WidgetSize
  readonly col: number
  readonly row: number
  /** Optional per-instance widget settings (e.g., `{ clockStyle: 'analog' }`). */
  readonly config?: WidgetConfigMap
}

/** Union of every item type that can live on a desktop page. */
export type DesktopItem = AppDesktopItem | FolderDesktopItem | WidgetDesktopItem

/** One desktop page containing non-overlapping items. */
export interface DesktopPage {
  readonly id: string
  readonly items: readonly DesktopItem[]
}

/** Versioned persisted desktop layout (always stored in canonical coordinates). */
export interface DesktopLayoutV1 {
  readonly version: 1
  readonly pages: readonly DesktopPage[]
  /** Omitted when undefined/empty so Classic-only JSON is byte-for-byte identical. */
  readonly adaptive?: DesktopAdaptiveLayouts
}

// ---------------------------------------------------------------------------
// Big Screen adaptive display modes & spatial overlays
// ---------------------------------------------------------------------------

/** Desktop display mode: fixed centered Classic grid or proportional Big Screen canvas. */
export const DISPLAY_MODES = ['classic', 'big-screen'] as const
export type DisplayMode = (typeof DISPLAY_MODES)[number]

/** Big Screen layout arrangement: single mixed canvas or independent split zones. */
export const BIG_SCREEN_ARRANGEMENTS = ['free', 'split'] as const
export type BigScreenArrangement = (typeof BIG_SCREEN_ARRANGEMENTS)[number]

/** Horizontal zone placement order in Split-Zone Big Screen mode. */
export const SPLIT_ZONE_ORDERS = ['widgets-left', 'widgets-right'] as const
export type SplitZoneOrder = (typeof SPLIT_ZONE_ORDERS)[number]

/** Logical zone kind in Split-Zone Big Screen mode. */
export const SPLIT_ZONE_KINDS = ['widgets', 'apps'] as const
export type SplitZoneKind = (typeof SPLIT_ZONE_KINDS)[number]

/** Persisted adaptive spatial overlay keys inside `DesktopLayoutV1.adaptive`. */
export const ADAPTIVE_CANVAS_KEYS = ['free', 'splitWidgets', 'splitApps'] as const
export type AdaptiveCanvasKey = (typeof ADAPTIVE_CANVAS_KEYS)[number]

/** User-selectable display & Big Screen layout preferences. */
export interface DisplayLayoutPreferences {
  readonly mode: DisplayMode
  readonly arrangement: BigScreenArrangement
  readonly splitZoneOrder: SplitZoneOrder
}

/** Default display preferences preserving 100% Classic backward compatibility. */
export const DEFAULT_DISPLAY_LAYOUT_PREFERENCES: DisplayLayoutPreferences = {
  mode: 'classic',
  arrangement: 'free',
  splitZoneOrder: 'widgets-left',
}

/** Upper bounds for persisted adaptive grid dimensions & coordinates. */
export const MAX_ADAPTIVE_GRID_COLS = 16 as const
export const MAX_ADAPTIVE_GRID_ROWS = 10 as const

/** Coordinate-only placement reference inside an adaptive spatial overlay. */
export interface SpatialItemPlacement {
  readonly itemId: string
  readonly col: number
  readonly row: number
}

/** One page inside an adaptive spatial overlay. */
export interface SpatialPage {
  readonly id: string
  readonly items: readonly SpatialItemPlacement[]
}

/** Saved coordinate overlay for a single adaptive canvas at its base grid size. */
export interface SpatialCanvasLayout {
  readonly baseCols: number
  readonly baseRows: number
  readonly pages: readonly SpatialPage[]
}

/** Optional Big Screen coordinate overlays persisted inside `DesktopLayoutV1`. */
export interface DesktopAdaptiveLayouts {
  readonly free?: SpatialCanvasLayout
  readonly splitWidgets?: SpatialCanvasLayout
  readonly splitApps?: SpatialCanvasLayout
}

/** Classification of persisted `layoutJson` health. */
export type LayoutLoadStatus = 'ok' | 'missing' | 'invalid' | 'unsupported'

/** Read-only recovery state entered when persisted `layoutJson` is corrupted or from an unknown future version. */
export interface LayoutRecoveryState {
  readonly status: 'invalid' | 'unsupported'
  readonly rawLayoutJson: string
  readonly detectedVersion?: number
}

/** Structured result of inspecting `layoutJson` without silently overwriting corrupted/future data. */
export type LayoutParseResult =
  | { readonly status: 'ok'; readonly layout: DesktopLayoutV1 }
  | { readonly status: 'missing'; readonly layout: DesktopLayoutV1 }
  | { readonly status: 'invalid'; readonly rawLayoutJson: string; readonly layout: DesktopLayoutV1 }
  | {
      readonly status: 'unsupported'
      readonly rawLayoutJson: string
      readonly detectedVersion?: number
      readonly layout: DesktopLayoutV1
    }

/** Structured result of parsing a Host Config object including layout recovery diagnostics. */
export interface HostConfigParseResult {
  readonly snapshot: MyDesktopConfigSnapshot
  readonly layoutStatus: LayoutLoadStatus
  readonly layoutRecovery: LayoutRecoveryState | null
}

/** Optimistic-concurrency conflict surfaced when Host revision advanced while local edits were pending. */
export interface SaveConflictState {
  readonly baseRevision: number | undefined
  readonly hostRevision: number | undefined
  readonly fields: readonly (keyof MyDesktopHostConfig)[]
}

/** Lossless viewport-projected placement for rendering on 5/4/3-column viewports. */
export interface ProjectedDesktopItem {
  readonly item: DesktopItem
  readonly col: number
  readonly row: number
  readonly colSpan: number
  readonly rowSpan: number
}

/** Projected page geometry derived without mutating canonical coordinates. */
export interface ProjectedPage {
  readonly pageId: string
  readonly cols: number
  readonly rows: number
  readonly items: readonly ProjectedDesktopItem[]
}

/**
 * One viewport-bounded horizontal page produced by `projectLayoutForViewport`.
 * Links back to its canonical `sourcePageIndex` and `subPageIndex` so narrow or
 * short viewports paginate horizontally without vertical scrolling or mutating
 * canonical 5×4 coordinates.
 */
export interface ProjectedLayoutPage extends ProjectedPage {
  /** Stable unique key for rendering (e.g. `'page-1'` or `'page-1#1'`). */
  readonly key: string
  /** 0-based index of the canonical page in `DesktopLayoutV1.pages`. */
  readonly sourcePageIndex: number
  /** 0 for the first viewport slice of `sourcePageIndex`, 1+ for overflow slices. */
  readonly subPageIndex: number
}

// ---------------------------------------------------------------------------
// Background presets and Windows-style local wallpaper
// ---------------------------------------------------------------------------

/** Desktop background rendering mode. */
export type BackgroundMode = 'preset' | 'image'

/** Built-in background presets (legacy v1 persisted list kept intact for compatibility). */
export const BACKGROUND_PRESETS = [
  'minimal',
  'glow',
  'dotgrid',
  'aurora',
  'horizon',
  'studiofilm',
] as const

/** The 4 distinct next-gen atmospheric worlds presented in Wallpaper Studio. */
export const STUDIO_ATMOSPHERE_PRESETS = [
  'caustics',
  'glow',
  'dotgrid',
  'horizon',
] as const

/** One next-gen studio atmosphere ID. */
export type StudioAtmospherePreset = (typeof STUDIO_ATMOSPHERE_PRESETS)[number]

/** One built-in background preset ID (including legacy IDs and `'caustics'`). */
export type BackgroundPreset = (typeof BACKGROUND_PRESETS)[number] | 'caustics'

/** Curated generative color palette IDs for atmospheric presets (plus `'custom'`). */
export const PRESET_PALETTE_IDS = [
  'default',
  'ocean',
  'nebula',
  'sunset',
  'emerald',
  'sakura',
  'cyber',
  'obsidian',
  'custom',
] as const

/** One generative color palette ID for built-in atmospheric presets. */
export type PresetPaletteId = (typeof PRESET_PALETTE_IDS)[number]

/** Animation cadence tiers for living atmospheric presets. */
export const PRESET_MOTION_SPEEDS = ['calm', 'gentle', 'lively'] as const

/** One living preset animation cadence tier. */
export type PresetMotionSpeed = (typeof PRESET_MOTION_SPEEDS)[number]

/** Collection sources supported by the wallpaper slideshow engine. */
export const WALLPAPER_SLIDESHOW_SOURCES = ['curated', 'preset', 'local'] as const

/** One wallpaper slideshow collection source. */
export type WallpaperSlideshowSource = (typeof WALLPAPER_SLIDESHOW_SOURCES)[number]

/** Ordering modes supported by the wallpaper slideshow engine. */
export const WALLPAPER_SLIDESHOW_ORDERS = ['sequential', 'shuffle'] as const

/** One wallpaper slideshow ordering mode. */
export type WallpaperSlideshowOrder = (typeof WALLPAPER_SLIDESHOW_ORDERS)[number]

/** Quick-select slideshow rotation intervals (seconds). */
export const WALLPAPER_SLIDESHOW_INTERVALS = [30, 60, 300, 900, 1800, 3600] as const

/** One quick-select wallpaper slideshow interval in seconds. */
export type WallpaperSlideshowInterval = (typeof WALLPAPER_SLIDESHOW_INTERVALS)[number]

/** Persisted slideshow / cycle playback configuration for wallpapers and presets. */
export interface WallpaperSlideshowConfig {
  readonly enabled: boolean
  readonly source: WallpaperSlideshowSource
  readonly intervalSec: number
  readonly order: WallpaperSlideshowOrder
  readonly selectedIds?: readonly string[]
  readonly cyclePalettes?: boolean
}

/** Windows-style wallpaper display fit modes. */
export const WALLPAPER_FIT_MODES = ['fill', 'fit', 'stretch', 'tile', 'center'] as const

/** One Windows-style wallpaper display mode. */
export type WallpaperFitMode = (typeof WALLPAPER_FIT_MODES)[number]

/** Persisted desktop background & optical tuning configuration. */
export interface BackgroundConfig {
  readonly mode: BackgroundMode
  readonly preset: BackgroundPreset
  /** Selected Host wallpaper library ID (`'default'` = bundled FiatCar, `null` = legacy active/default). */
  readonly wallpaperId: string | null
  readonly imageFit: WallpaperFitMode
  /** Edge fill color used under `fit` and `center` modes. */
  readonly imageBgColor: string
  /** Monotonic version appended as `?v=<imageVersion>` to bust immutable wallpaper cache. */
  readonly imageVersion: number
  /** Scrim darkening opacity clamped to `0 .. 0.6`. */
  readonly scrimOpacity: number
  /** Background blur radius in px clamped to `0 .. 16`. */
  readonly blurPx: number
  /** Soft radial edge vignette intensity clamped to `0 .. 0.6` (0%–60%). */
  readonly vignetteOpacity: number
  /** Wallpaper saturation multiplier clamped to `0.8 .. 1.3` (80%–130%). */
  readonly saturation: number
  /** Optional generative color palette for atmospheric presets (omitted when `'default'`). */
  readonly presetPalette?: PresetPaletteId
  /** Optional normalized `#rrggbb` seed color used when `presetPalette === 'custom'`. */
  readonly presetCustomColor?: string
  /** Optional ambient preset animation toggle (omitted when `true` / default ON; `false` disables). */
  readonly presetAnimated?: boolean
  /** Optional ambient preset animation cadence (omitted when `'gentle'`). */
  readonly presetMotionSpeed?: PresetMotionSpeed
  /** Optional mouse micro-interaction & spatial parallax toggle (omitted when `true`; `false` disables). */
  readonly presetInteractive?: boolean
  /** Optional slideshow / cycle playback settings across curated, preset, or local collections. */
  readonly slideshow?: WallpaperSlideshowConfig
}

/** Persisted host metadata for the legacy active local wallpaper file (`runtime/wallpaper.meta.json`). */
export interface WallpaperMeta {
  readonly filename: string
  readonly mime: WallpaperMime
  readonly size: number
  readonly updatedAt: string
  readonly sha256: string
}

/** One saved local wallpaper entry in the Host multi-wallpaper library (`runtime/wallpapers.json`). */
export interface WallpaperLibraryItem {
  readonly id: string
  readonly filename: string
  readonly name: string
  readonly mime: WallpaperMime
  readonly size: number
  readonly updatedAt: string
  readonly sha256: string
}

/** JSON response returned by `GET /api/my-desktop/wallpaper?list=1`. */
export interface WallpaperLibraryResponse {
  readonly ok: true
  readonly maxItems: number
  readonly hasDefault: boolean
  readonly items: readonly WallpaperLibraryItem[]
}

/** Successful JSON response returned by `POST /api/my-desktop/wallpaper`. */
export interface WallpaperUploadResponse {
  readonly ok: true
  readonly id?: string
  readonly name?: string
  readonly filename: string
  readonly mime: WallpaperMime
  readonly size: number
  readonly updatedAt: string
  readonly sha256: string
  readonly items?: readonly WallpaperLibraryItem[]
}

/** Structured error payload returned by `/api/my-desktop/wallpaper`. */
export interface WallpaperErrorResponse {
  readonly ok: false
  readonly error:
    | 'not_found'
    | 'file_too_large'
    | 'unsupported_media_type'
    | 'invalid_image'
    | 'empty_body'
    | 'library_full'
    | 'invalid_id'
    | 'too_many_uploads'
    | 'internal_error'
  readonly maxBytes?: number
  readonly maxItems?: number
  readonly message?: string
}

// ---------------------------------------------------------------------------
// Unified versioned preferences (`preferencesJson`, v1)
// ---------------------------------------------------------------------------

export const ICON_STYLE_PRESETS = ['default', 'dark', 'tinted'] as const
export type IconStylePreset = (typeof ICON_STYLE_PRESETS)[number]

/** Default monochrome liquid-glass tint hue in degrees (iPadOS azure blue). */
export const DEFAULT_ICON_TINT_HUE = 216 as const

export const ICON_SIZE_PRESETS = ['compact', 'standard', 'large'] as const
export type IconSizePreset = (typeof ICON_SIZE_PRESETS)[number]

export const LABEL_STYLE_PRESETS = ['auto', 'pill', 'clean'] as const
export type LabelStylePreset = (typeof LABEL_STYLE_PRESETS)[number]

export const GLASS_STYLE_PRESETS = ['crystal', 'balanced', 'high-contrast'] as const
export type GlassStylePreset = (typeof GLASS_STYLE_PRESETS)[number]

export const SPOTLIGHT_STYLE_PRESETS = ['pill', 'bar'] as const
export type SpotlightStylePreset = (typeof SPOTLIGHT_STYLE_PRESETS)[number]

/** Independent Light / Dark wallpaper pairing configuration. */
export interface WallpaperPairConfig {
  readonly enabled: boolean
  readonly light: BackgroundConfig
  readonly dark: BackgroundConfig
}

/** Hot-toggleable DSH host DOM/style enhancement switches. */
export interface HostIntegrationPreferences {
  /** Hide non-MyDesktop panel rows in DSH's left sidebar. */
  readonly simplifySidebar: boolean
  /** Auto-collapse the left sidebar when clicking the MyDesktop entry. */
  readonly autoCollapseSidebar: boolean
  /** Show the "Return to Desktop" button in DSH's leading header when sidebar is collapsed. */
  readonly showLeadingHomeButton: boolean
}

/** Unified version-1 preferences payload persisted in volatile `preferencesJson`. */
export interface MyDesktopPreferencesV1 {
  readonly version: 1
  readonly wallpaperPair: WallpaperPairConfig
  readonly appearance: {
    readonly iconStyle: IconStylePreset
    readonly iconTintHue: number
    readonly iconSize: IconSizePreset
    readonly labelStyle: LabelStylePreset
    readonly glassStyle: GlassStylePreset
    readonly autoHideToolbar: boolean
    readonly reduceMotion: boolean
  }
  readonly dock: {
    readonly showDock: boolean
    readonly showSpotlight: boolean
    readonly spotlightStyle: SpotlightStylePreset
    readonly showPageDots: boolean
  }
  readonly hostIntegration: HostIntegrationPreferences
  readonly display: DisplayLayoutPreferences
}

/** Schema identifier for exported MyDesktop profile backups. */
export const MY_DESKTOP_PROFILE_SCHEMA = 'dsh-my-desktop.profile.v1' as const

/** JSON payload exported by "Export Desktop Profile". */
export interface MyDesktopProfileExportV1 {
  readonly schema: typeof MY_DESKTOP_PROFILE_SCHEMA
  readonly version: 1
  readonly exportedAt: string
  readonly maxColumns: MaxGridColumns
  readonly autoAlign: boolean
  readonly background: BackgroundConfig
  readonly preferences: MyDesktopPreferencesV1
  readonly layout: DesktopLayoutV1
  readonly iconOverrides: IconOverridesMap
  readonly visibility?: VisibilityConfig
}

/** Structured error codes returned when importing a malformed profile JSON. */
export type ProfileImportErrorCode =
  | 'empty'
  | 'invalid_json'
  | 'not_object'
  | 'unsupported_schema'
  | 'unsupported_version'
  | 'missing_sections'
  | 'invalid_section'
  | 'layout_recovery_blocked'

/** Sanitized subset applied atomically on profile import. */
export interface SanitizedProfileImportPayload {
  readonly maxColumns?: MaxGridColumns
  readonly autoAlign?: boolean
  readonly background?: BackgroundConfig
  readonly preferences?: MyDesktopPreferencesV1
  readonly layout?: DesktopLayoutV1
  readonly iconOverrides?: IconOverridesMap
  readonly visibility?: VisibilityConfig
}

/** Options controlling `parseProfileImport` strictness. */
export interface ProfileImportOptions {
  /** Allow importing a partial subset of sections instead of a full backup (default: `false`). */
  readonly allowPartial?: boolean
}

/** Result of parsing and sanitizing an imported desktop profile JSON string. */
export type ProfileImportResult =
  | { readonly ok: true; readonly profile: SanitizedProfileImportPayload }
  | { readonly ok: false; readonly error: ProfileImportErrorCode }

// ---------------------------------------------------------------------------
// Icon palette and per-app visual overrides
// ---------------------------------------------------------------------------

/** One built-in iPadOS squircle gradient swatch. */
export interface IconPaletteEntry {
  readonly id: string
  readonly labelZh: string
  readonly labelEn: string
  readonly gradient: string
  readonly accent: string
  /** Soft luminous accent used for inner symbols & monograms in Dark Icon style. */
  readonly darkAccent: string
  readonly rim: string
}

/** Per-app appearance override persisted in `iconOverridesJson`. */
export interface IconOverride {
  readonly customTitle?: string
  readonly paletteId?: string
  /** Custom symbol override: `'glyph:<id>'` for built-in vector glyphs or a short Emoji string. */
  readonly customSymbol?: string
}

/** Map of `itemId -> IconOverride`. */
export type IconOverridesMap = Readonly<Record<string, IconOverride>>

// ---------------------------------------------------------------------------
// Dual-source plugin discovery and visibility
// ---------------------------------------------------------------------------

/**
 * Plugin classification on the desktop:
 * - `A`: Has its own `sidebar.panellist` page (visible by default).
 * - `B`: No sidebar panel, but has settings/config UI or client entry (visible by default).
 * - `C`: Pure background / backend plugin (hidden by default unless explicitly enabled).
 */
export type AppCategory = 'A' | 'B' | 'C'

/**
 * Plugin origin bucket shown in the Desktop Manager modal:
 * - `system`: Built-in / official DSH installation plugins.
 * - `marketplace`: Marketplace-installed and locally built (`@local/...`) plugins.
 */
export type PluginSourceKind = 'system' | 'marketplace'

/** User visibility lists persisted in `visibilityJson`. */
export interface VisibilityConfig {
  /** Default-visible (`defaultVisible: true`) app `itemId`s explicitly hidden by the user. */
  readonly hiddenIds: readonly string[]
  /** Default-hidden (`defaultVisible: false`, e.g. system & Class C) app `itemId`s explicitly opted into the desktop. */
  readonly shownBackgroundIds: readonly string[]
}

/** Unified discovered plugin app model produced by `plugin-merge.ts`. */
export interface DiscoveredApp {
  /** Stable ID (`panel:<panelId>` or `bundle:<packageName>`). */
  readonly itemId: string
  readonly category: AppCategory
  /** Origin bucket (`system` vs `marketplace`, which includes locally built plugins). */
  readonly source: PluginSourceKind
  /** Whether the plugin is currently enabled in DSH (`false` for disabled bundles). */
  readonly enabled: boolean
  readonly title: string
  readonly description?: string
  /** Present for Class A apps that open via `ctx.layout.selectPanel(panelId)`. */
  readonly panelId?: string
  /** Owning npm package name (used for `pluginNavigation.openBundle(packageName)`). */
  readonly packageName?: string
  /** Optional `settings.section` ID when the plugin exposes a settings page. */
  readonly settingsSectionId?: string
  /** Optional base64 data URL or loadable URL for the plugin's custom icon. */
  readonly iconUrl?: string
  /** True for enabled marketplace/local Class A/B apps; false for system, Class C, or disabled plugins. */
  readonly defaultVisible: boolean
  /** Deterministic source order hint for initial placement. */
  readonly order: number
}

/** Pure input record extracted from a `sidebar.panellist` slot registration. */
export interface SidebarPanelSource {
  readonly id: string
  readonly label: string
  readonly order: number
  /** Owning npm package name from `StoredEntry.module`, when available. */
  readonly module?: string
}

/** Pure input record extracted from `pluginManager.listBundles()`. */
export interface BundleSource {
  readonly name: string
  readonly title: string
  readonly description?: string
  readonly iconUrl?: string
  readonly enabled: boolean
  readonly installed?: boolean
  readonly official?: boolean
  readonly availability?: 'installation' | 'profile' | 'missing'
  /** True when `bundle.meta.title` resolved to a non-empty user-facing title. */
  readonly hasMetaTitle?: boolean
  readonly hasClientModule: boolean
  readonly hasConfigUi: boolean
  readonly settingsSectionId?: string
  readonly rowModules: readonly string[]
}

// ---------------------------------------------------------------------------
// Shortcuts protocol and bidirectional conflict restoration
// ---------------------------------------------------------------------------

/** Logical or physical modifier token accepted by DSH shortcuts. */
export type ShortcutModifier = 'primary' | 'control' | 'alt' | 'shift' | 'meta'

/** Expanded physical modifier token in canonical DSH order. */
export type PhysicalModifier = 'control' | 'alt' | 'shift' | 'meta'

/** Device operating system reported by `ctx.shortcuts.platform`. */
export type ShortcutPlatform = 'macos' | 'windows' | 'linux'

/** Application shell reported by `ctx.shortcuts.runtime`. */
export type ShortcutRuntime = 'desktop' | 'web'

/** Runtime + platform shortcut profile key. */
export type ShortcutProfile = `${ShortcutRuntime}:${ShortcutPlatform}`

/** Candidate physical shortcut binding accepted by `ctx.shortcuts`. */
export interface ShortcutBinding {
  readonly code: string
  readonly secondCode?: string
  readonly modifiers: readonly ShortcutModifier[]
}

/** Normalized shortcut binding returned by `ctx.shortcuts.describeBinding`. */
export interface NormalizedBinding {
  readonly code: string
  readonly secondCode?: string
  readonly modifiers: readonly PhysicalModifier[]
}

/** Validation issue code returned by `ctx.shortcuts.describeBinding`. */
export type BindingIssue = 'reserved' | 'unsupported-browser' | 'modifier-required' | 'unsupported-key'

/**
 * Verified DSH `ShortcutEdit` payload (packages/client/shortcuts/src/configuration.ts).
 * NOTE: DSH uses `type` (not `kind`), and clearing a binding is `{ type: 'set', id, binding: null }`.
 */
export type ShortcutEditOp =
  | { readonly type: 'set'; readonly id: string; readonly binding: ShortcutBinding | null }
  | { readonly type: 'reset'; readonly id: string }
  | { readonly type: 'reset-all' }

/** Earliest original binding recorded when MyDesktop displaces a conflicting shortcut. */
export interface DisplacedShortcutRecord {
  readonly commandId: string
  readonly wasModified: boolean
  readonly previousBinding: NormalizedBinding | null
}

/** Editable conflicting command summarized for user confirmation. */
export interface ShortcutConflictCandidate {
  readonly id: string
  readonly label: string
  readonly binding: NormalizedBinding | null
  readonly modified: boolean
}

/** Classification of a newly recorded shortcut candidate against DSH catalogs. */
export type ShortcutConflictClassification =
  | { readonly kind: 'invalid'; readonly issue: BindingIssue }
  | { readonly kind: 'fixed'; readonly conflictIds: readonly string[]; readonly conflictLabels: readonly string[] }
  | { readonly kind: 'editable-conflict'; readonly conflicts: readonly ShortcutConflictCandidate[] }
  | { readonly kind: 'clear' }

// ---------------------------------------------------------------------------
// Persisted Host Config and warm-start cache
// ---------------------------------------------------------------------------

/** Exact volatile fields stored in DSH Host Config (`dsh-my-desktop`). */
export interface MyDesktopHostConfig {
  readonly openOnStartup: boolean
  readonly maxColumns: MaxGridColumns
  readonly autoAlign: boolean
  readonly layoutJson: string
  readonly backgroundJson: string
  readonly preferencesJson: string
  readonly iconOverridesJson: string
  readonly visibilityJson: string
  readonly displacedShortcutsJson: string
}

/** Parsed, validated in-memory MyDesktop state snapshot. */
export interface MyDesktopConfigSnapshot {
  readonly openOnStartup: boolean
  readonly maxColumns: MaxGridColumns
  readonly autoAlign: boolean
  readonly layout: DesktopLayoutV1
  readonly background: BackgroundConfig
  readonly preferences: MyDesktopPreferencesV1
  readonly iconOverrides: IconOverridesMap
  readonly visibility: VisibilityConfig
  readonly displacedShortcuts: readonly DisplacedShortcutRecord[]
}

/** Browser warm-cache payload persisted in `localStorage[MY_DESKTOP_CACHE_KEY]`. */
export interface MyDesktopWarmCacheV1 {
  readonly version: 1
  readonly savedAt: number
  readonly snapshot: MyDesktopConfigSnapshot
}

// ---------------------------------------------------------------------------
// Open widget ecosystem protocol (`my-desktop.widget` + `myDesktopWidgets`)
// ---------------------------------------------------------------------------

/** Dynamic text label supporting reactive localization thunks. */
export type WidgetDynamicLabel = string | (() => string)

/** Option item for `segmented` or `select` widget setting fields. */
export interface WidgetSettingOption {
  readonly value: string
  readonly label: WidgetDynamicLabel
}

/** Resolved, localized option item rendered in Gallery / Card menus. */
export interface ResolvedWidgetSettingOption {
  readonly value: string
  readonly label: string
}

/** Declarative setting field schema (Widget Protocol v2, max 6 per widget). */
export type WidgetSettingField =
  | {
      readonly key: string
      readonly type: 'segmented'
      readonly label: WidgetDynamicLabel
      readonly defaultValue: string
      readonly options: readonly WidgetSettingOption[]
    }
  | {
      readonly key: string
      readonly type: 'select'
      readonly label: WidgetDynamicLabel
      readonly defaultValue: string
      readonly options: readonly WidgetSettingOption[] | (() => readonly WidgetSettingOption[])
    }
  | {
      readonly key: string
      readonly type: 'toggle'
      readonly label: WidgetDynamicLabel
      readonly defaultValue: boolean
    }
  | {
      readonly key: string
      readonly type: 'number'
      readonly label: WidgetDynamicLabel
      readonly defaultValue: number
      readonly min?: number
      readonly max?: number
      readonly step?: number
      readonly unit?: string
    }
  | {
      readonly key: string
      readonly type: 'text'
      readonly label: WidgetDynamicLabel
      readonly defaultValue: string
      readonly placeholder?: WidgetDynamicLabel
      readonly maxLength?: number
    }

/** Sanitized, localized setting field ready for rendering in Gallery and Card menus. */
export type ResolvedWidgetSettingField =
  | {
      readonly key: string
      readonly type: 'segmented'
      readonly label: string
      readonly defaultValue: string
      readonly options: readonly ResolvedWidgetSettingOption[]
    }
  | {
      readonly key: string
      readonly type: 'select'
      readonly label: string
      readonly defaultValue: string
      readonly options: readonly ResolvedWidgetSettingOption[]
    }
  | {
      readonly key: string
      readonly type: 'toggle'
      readonly label: string
      readonly defaultValue: boolean
    }
  | {
      readonly key: string
      readonly type: 'number'
      readonly label: string
      readonly defaultValue: number
      readonly min?: number
      readonly max?: number
      readonly step?: number
      readonly unit?: string
    }
  | {
      readonly key: string
      readonly type: 'text'
      readonly label: string
      readonly defaultValue: string
      readonly placeholder?: string
      readonly maxLength: number
    }

/** Optional metadata registered via `ctx.get('myDesktopWidgets')?.registerMeta(...)`. */
export interface MyDesktopWidgetMeta {
  /** Must match the `id` registered in slot `my-desktop.widget`. */
  readonly id: string
  /** Owning npm package name (used for "Open Owning Plugin" fallback & gallery grouping). */
  readonly pluginName?: string
  /** Optional `main` panel ID opened by `openApp()`. */
  readonly panelId?: string
  readonly title: WidgetDynamicLabel
  readonly description?: WidgetDynamicLabel
  /** Supported widget grid sizes; invalid or empty lists degrade to `['2x2']`. */
  readonly sizes: readonly WidgetSize[]
  /** Preferred initial size; defaults to `sizes[0]`. */
  readonly defaultSize?: WidgetSize
  /** Optional declarative settings rendered automatically in Gallery & Card menus (max 6). */
  readonly settings?: readonly WidgetSettingField[]
  /** Optional default config map; merged with `settings[].defaultValue`. */
  readonly defaultConfig?: WidgetConfigMap
}

/** Resolved, localized widget descriptor shown in the gallery and desktop cards. */
export interface ResolvedMyDesktopWidget {
  readonly id: string
  readonly pluginName?: string
  readonly panelId?: string
  readonly title: string
  readonly description?: string
  readonly sizes: readonly WidgetSize[]
  readonly defaultSize: WidgetSize
  /** Sanitized, localized declarative settings (empty array for v1 / no-settings widgets). */
  readonly settings: readonly ResolvedWidgetSettingField[]
  /** Default config synthesized from `defaultConfig` + `settings[].defaultValue`. */
  readonly defaultConfig: WidgetConfigMap
  /** True when discovered purely from `my-desktop.widget` slot registration without explicit metadata. */
  readonly fromSlotFallback: boolean
}

/** Owner props passed to every widget rendered in the `my-desktop.widget` list slot. */
export interface MyDesktopWidgetOwnerProps {
  /** Selected size token on the desktop. */
  readonly size: WidgetSize
  /** Effective rendered column span after viewport clamping. */
  readonly cols: number
  /** Effective rendered row span. */
  readonly rows: number
  /** Active DSH color scheme (`'light' | 'dark'`). */
  readonly colorScheme: 'light' | 'dark'
  /** Navigate to the widget's owning plugin panel or bundle settings page. */
  readonly openApp: () => void
  /** True when rendered inside the Widget Gallery live preview stage. */
  readonly isPreview?: boolean
  /** Stable desktop instance ID for multi-instance widgets (`preview:<id>` in gallery). */
  readonly itemId?: string
  /** Sanitized per-instance widget configuration merged with defaults. */
  readonly config?: WidgetConfigMap
  /** Persisted incremental config updater (provided on live desktop, omitted in preview). */
  readonly updateConfig?: (patch: WidgetConfigPatch) => void
}

/** Public Cordis service interface exposed as `ctx.reflect.provide('myDesktopWidgets', ...)`. */
export interface MyDesktopWidgetsService {
  registerMeta(meta: MyDesktopWidgetMeta): () => void
  listWidgets(): readonly ResolvedMyDesktopWidget[]
  getMeta(id: string): ResolvedMyDesktopWidget | undefined
  subscribe(listener: () => void): () => void
}

// ---------------------------------------------------------------------------
// Host Cordis Fetch route interfaces (for `src/host/`)
// ---------------------------------------------------------------------------

/** HTTP methods handled by MyDesktop's wallpaper route (DSH 0.3.0-rc.4 Fetch contract). */
export type HostFetchMethod = 'GET' | 'HEAD' | 'POST'

/** Exact route registration object accepted by DSH `connection.fetch.register`. */
export interface HostFetchRoute {
  readonly path: string
  readonly methods: readonly HostFetchMethod[]
  readonly requestBody: 'buffered' | 'streaming'
  readonly fetch: (request: Request) => Promise<Response>
}

/** Narrowed host context inside `ctx.inject(['connection'], ...)`. */
export interface HostConnectionContext {
  readonly connection: {
    readonly fetch: {
      register(route: HostFetchRoute): () => void | Promise<void>
    }
  }
  effect(fn: () => void | (() => void | Promise<void>), label?: string): () => void | Promise<void>
}

/** Result returned by DSH's `ctx.credentials.resolve(ref)`. */
export interface DshHostCredentialHit {
  readonly value?: string
  readonly source?: string
}

/** Optional Host `ctx.credentials` service (`@deepseek-ai/dsh-credentials`). */
export interface DshHostCredentialsService {
  resolve?(ref: string): Promise<DshHostCredentialHit | string | undefined> | DshHostCredentialHit | string | undefined
  get?(ref: string): Promise<DshHostCredentialHit | string | undefined> | DshHostCredentialHit | string | undefined
}

/** Narrowed host context inside `ctx.inject(['credentials'], ...)`. */
export interface HostCredentialsContext {
  readonly credentials: DshHostCredentialsService
  effect(fn: () => void | (() => void | Promise<void>), label?: string): () => void | Promise<void>
}

/** Wallet entry returned by DSH's `deepseekAccount.getBalance()`. */
export interface DshAccountWalletEntry {
  readonly currency?: string
  readonly balance?: string | number
}

/** Balance response returned by DSH's `deepseekAccount.getBalance()`. */
export interface DshAccountBalanceResult {
  readonly status?: string
  readonly value?: readonly DshAccountWalletEntry[]
  readonly bonusWallets?: readonly DshAccountWalletEntry[]
}

/** Optional Host `deepseekAccount` service (DSH Desktop signed-in account). */
export interface DshHostDeepSeekAccountService {
  getState?():
    | {
        readonly userId?: string | number
        readonly profile?: { readonly userId?: string | number }
      }
    | null
    | undefined
  getBalance?(client: {
    readonly version: string
    readonly locale: string
    readonly timezoneOffsetSeconds: number
  }): Promise<DshAccountBalanceResult | null | undefined>
}

/** Narrowed host context inside `ctx.inject(['deepseekAccount'], ...)`. */
export interface HostDeepSeekAccountContext {
  readonly deepseekAccount: DshHostDeepSeekAccountService
  effect(fn: () => void | (() => void | Promise<void>), label?: string): () => void | Promise<void>
}

/** Minimal DSH host Cordis context contract consumed by `src/host/index.ts`. */
export interface DshHostContext {
  inject(deps: readonly ['connection'], callback: (ctx: HostConnectionContext) => void): void
  inject(deps: readonly ['credentials'], callback: (ctx: HostCredentialsContext) => void): void
  inject(deps: readonly ['deepseekAccount'], callback: (ctx: HostDeepSeekAccountContext) => void): void
  get?(name: 'credentials'): DshHostCredentialsService | undefined
  get?(name: 'deepseekAccount'): DshHostDeepSeekAccountService | undefined
  effect(fn: () => void | (() => void | Promise<void>), label?: string): () => void | Promise<void>
  readonly logger?: {
    info(...args: unknown[]): void
    warn(...args: unknown[]): void
    error(...args: unknown[]): void
  }
}
