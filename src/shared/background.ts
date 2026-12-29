/**
 * Pure desktop background configuration, validation/clamping, Windows-style
 * 5-mode wallpaper CSS generator, blur bleed compensation, radial vignette,
 * saturation optical tuning, and automatic text-legibility helpers for
 * `dsh-my-desktop`.
 */

import {
  BACKGROUND_PRESETS,
  BUILTIN_WALLPAPER_IDS,
  DEFAULT_WALLPAPER_ID,
  PRESET_MOTION_SPEEDS,
  PRESET_PALETTE_IDS,
  WALLPAPER_API_PATH,
  WALLPAPER_FIT_MODES,
  WALLPAPER_SLIDESHOW_ORDERS,
  WALLPAPER_SLIDESHOW_SOURCES,
} from './types.ts'
import type {
  BackgroundConfig,
  BackgroundMode,
  BackgroundPreset,
  BuiltinWallpaperId,
  MyDesktopPreferencesV1,
  PresetMotionSpeed,
  PresetPaletteId,
  WallpaperFitMode,
  WallpaperSlideshowConfig,
  WallpaperSlideshowOrder,
  WallpaperSlideshowSource,
} from './types.ts'
import { normalizeHex6, type RgbTuple } from './preset-theme.ts'
import type { WallpaperAnalysis } from './wallpaper-analysis.ts'

/** Minimum allowed scrim opacity (`0`). */
export const MIN_SCRIM_OPACITY = 0

/** Maximum allowed scrim opacity (`0.6`). */
export const MAX_SCRIM_OPACITY = 0.6

/** Minimum allowed wallpaper blur radius in pixels (`0`). */
export const MIN_BLUR_PX = 0

/** Maximum allowed wallpaper blur radius in pixels (`16`). */
export const MAX_BLUR_PX = 16

/** Minimum allowed edge vignette opacity (`0`, i.e. 0%). */
export const MIN_VIGNETTE_OPACITY = 0

/** Maximum allowed edge vignette opacity (`0.6`, i.e. 60%). */
export const MAX_VIGNETTE_OPACITY = 0.6

/** Minimum allowed wallpaper saturation multiplier (`0.8`, i.e. 80%). */
export const MIN_SATURATION = 0.8

/** Maximum allowed wallpaper saturation multiplier (`1.3`, i.e. 130%). */
export const MAX_SATURATION = 1.3

/** Minimum allowed slideshow rotation interval in seconds (`15`). */
export const MIN_SLIDESHOW_INTERVAL_SEC = 15

/** Maximum allowed slideshow rotation interval in seconds (`86400`, 24h). */
export const MAX_SLIDESHOW_INTERVAL_SEC = 86400

/** Default slideshow rotation interval in seconds (`300`, 5 min). */
export const DEFAULT_SLIDESHOW_INTERVAL_SEC = 300

/** Safe ID format for Host wallpaper library items (`'default'`, bundled curated IDs, or `wp-<hex>`). */
export const WALLPAPER_ID_PATTERN = /^(?:default|builtin-(?:whale-chan|liang-wufeng)|wp-[a-f0-9]{12,32})$/u

const BUILTIN_WALLPAPER_ID_SET: ReadonlySet<string> = new Set(BUILTIN_WALLPAPER_IDS)

/** Type guard verifying whether an ID refers to a bundled curated wallpaper. */
export function isBuiltinWallpaperId(
  value: string | null | undefined,
): value is BuiltinWallpaperId {
  return typeof value === 'string' && BUILTIN_WALLPAPER_ID_SET.has(value)
}

/** Legacy scale constant preserved for backwards compatibility. */
export const WALLPAPER_BLUR_SCALE = 1.06

/**
 * Dynamic negative-inset multiplier for blur edge-bleed compensation.
 * Expanding the blurred canvas by `-2.5 * blurPx` on every edge eliminates
 * transparent dark/white halos at any viewport width, including 16px blur on narrow screens.
 */
export const WALLPAPER_BLUR_INSET_MULTIPLIER = 2.5

/** Default desktop background configuration. */
export const DEFAULT_BACKGROUND_CONFIG: BackgroundConfig = {
  mode: 'preset',
  preset: 'caustics',
  wallpaperId: null,
  imageFit: 'fill',
  imageBgColor: '#10141c',
  imageVersion: 0,
  scrimOpacity: 0.15,
  blurPx: 0,
  vignetteOpacity: 0,
  saturation: 1,
}

/** Pure CSS property map for rendering the isolated wallpaper layer. */
export interface WallpaperLayerStyle {
  readonly backgroundImage: string
  readonly backgroundSize: string
  readonly backgroundPosition: string
  readonly backgroundRepeat: string
  readonly backgroundColor?: string
  readonly filter?: string
  readonly inset?: string
}

/** Pure CSS property map for rendering the scrim darkening overlay. */
export interface ScrimLayerStyle {
  readonly backgroundColor: string
  readonly opacity: number
}

/** Pure CSS property map for rendering the user-controlled radial edge vignette. */
export interface VignetteLayerStyle {
  readonly background: string
  readonly opacity: number
}

const PRESET_SET: ReadonlySet<string> = new Set([...BACKGROUND_PRESETS, 'caustics'])
const FIT_MODE_SET: ReadonlySet<string> = new Set(WALLPAPER_FIT_MODES)
const PRESET_PALETTE_SET: ReadonlySet<string> = new Set(PRESET_PALETTE_IDS)
const PRESET_MOTION_SPEED_SET: ReadonlySet<string> = new Set(PRESET_MOTION_SPEEDS)
const SLIDESHOW_SOURCE_SET: ReadonlySet<string> = new Set(WALLPAPER_SLIDESHOW_SOURCES)
const SLIDESHOW_ORDER_SET: ReadonlySet<string> = new Set(WALLPAPER_SLIDESHOW_ORDERS)

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/u
const RGB_COLOR_RE =
  /^rgba?\(\s*(?:\d{1,3}%?)\s*,\s*(?:\d{1,3}%?)\s*,\s*(?:\d{1,3}%?)(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/u
const HSL_COLOR_RE =
  /^hsla?\(\s*\d{1,3}(?:deg)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/u

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  if (value < min) return min
  if (value > max) return max
  return value
}

/**
 * Type guard verifying a valid `BackgroundMode` (`'preset' | 'image'`).
 *
 * @param value - Untrusted candidate mode.
 * @returns True if valid.
 */
export function isBackgroundMode(value: unknown): value is BackgroundMode {
  return value === 'preset' || value === 'image'
}

/**
 * Type guard verifying a valid built-in `BackgroundPreset`.
 *
 * @param value - Untrusted candidate preset.
 * @returns True if valid.
 */
export function isBackgroundPreset(value: unknown): value is BackgroundPreset {
  return typeof value === 'string' && PRESET_SET.has(value)
}

/**
 * Type guard verifying a valid Windows `WallpaperFitMode`.
 *
 * @param value - Untrusted candidate fit mode.
 * @returns True if valid.
 */
export function isWallpaperFitMode(value: unknown): value is WallpaperFitMode {
  return typeof value === 'string' && FIT_MODE_SET.has(value)
}

/** Type guard verifying a valid `PresetPaletteId`. */
export function isPresetPaletteId(value: unknown): value is PresetPaletteId {
  return typeof value === 'string' && PRESET_PALETTE_SET.has(value)
}

/** Type guard verifying a valid `PresetMotionSpeed`. */
export function isPresetMotionSpeed(value: unknown): value is PresetMotionSpeed {
  return typeof value === 'string' && PRESET_MOTION_SPEED_SET.has(value)
}

/** Type guard verifying a valid `WallpaperSlideshowSource`. */
export function isWallpaperSlideshowSource(value: unknown): value is WallpaperSlideshowSource {
  return typeof value === 'string' && SLIDESHOW_SOURCE_SET.has(value)
}

/** Type guard verifying a valid `WallpaperSlideshowOrder`. */
export function isWallpaperSlideshowOrder(value: unknown): value is WallpaperSlideshowOrder {
  return typeof value === 'string' && SLIDESHOW_ORDER_SET.has(value)
}

/**
 * Sanitize an untrusted `slideshow` object into a validated `WallpaperSlideshowConfig`.
 * Returns `undefined` when absent or not a plain object so legacy `BackgroundConfig`
 * payloads remain byte-for-byte compatible.
 */
export function sanitizeWallpaperSlideshow(input: unknown): WallpaperSlideshowConfig | undefined {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return undefined
  }
  const obj = input as Record<string, unknown>
  const enabled = obj.enabled === true
  const source: WallpaperSlideshowSource = isWallpaperSlideshowSource(obj.source)
    ? obj.source
    : 'curated'
  const rawInterval = obj.intervalSec
  const intervalSec =
    typeof rawInterval === 'number' && Number.isFinite(rawInterval)
      ? Math.floor(
          clampNumber(
            rawInterval,
            MIN_SLIDESHOW_INTERVAL_SEC,
            MAX_SLIDESHOW_INTERVAL_SEC,
            DEFAULT_SLIDESHOW_INTERVAL_SEC,
          ),
        )
      : DEFAULT_SLIDESHOW_INTERVAL_SEC
  const order: WallpaperSlideshowOrder = isWallpaperSlideshowOrder(obj.order)
    ? obj.order
    : 'sequential'

  const dedupedIds: string[] = []
  if (Array.isArray(obj.selectedIds)) {
    const seen = new Set<string>()
    for (const rawId of obj.selectedIds) {
      if (typeof rawId !== 'string') continue
      const trimmed = rawId.trim()
      if (trimmed.length === 0 || seen.has(trimmed)) continue
      const validForSource =
        source === 'curated'
          ? isBuiltinWallpaperId(trimmed)
          : source === 'preset'
            ? isBackgroundPreset(trimmed)
            : WALLPAPER_ID_PATTERN.test(trimmed) && !isBuiltinWallpaperId(trimmed)
      if (!validForSource) continue
      seen.add(trimmed)
      dedupedIds.push(trimmed)
    }
  }

  const cyclePalettes = source === 'preset' && obj.cyclePalettes === true

  return {
    enabled,
    source,
    intervalSec,
    order,
    ...(dedupedIds.length > 0 ? { selectedIds: dedupedIds } : {}),
    ...(cyclePalettes ? { cyclePalettes: true } : {}),
  }
}

/**
 * Sanitize an untrusted `wallpaperId` into `'default'`, a valid `wp-<hex>` ID,
 * or `null` (legacy/unspecified).
 */
export function sanitizeWallpaperId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length === 0) return null
  return WALLPAPER_ID_PATTERN.test(trimmed) ? trimmed : null
}

/**
 * Validate a safe CSS color literal (`#hex`, `rgb/rgba(...)`, `hsl/hsla(...)`,
 * or `transparent`) while rejecting injection payloads or unsafe expressions.
 *
 * @param value - Untrusted color string.
 * @returns True if safe and syntactically valid.
 */
export function isValidCssColor(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > 64) return false
  if (trimmed.toLowerCase() === 'transparent') return true
  return HEX_COLOR_RE.test(trimmed) || RGB_COLOR_RE.test(trimmed) || HSL_COLOR_RE.test(trimmed)
}

/**
 * Sanitize and clamp any partial or untrusted background config into a complete,
 * valid `BackgroundConfig`. Fully backward-compatible with pre-Phase-3A payloads
 * missing `wallpaperId`, `vignetteOpacity`, or `saturation`.
 *
 * @param input - Partial or untrusted configuration object.
 * @returns Validated and clamped `BackgroundConfig`.
 */
export function sanitizeBackgroundConfig(input: unknown): BackgroundConfig {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return { ...DEFAULT_BACKGROUND_CONFIG }
  }
  const obj = input as Record<string, unknown>
  const mode: BackgroundMode = isBackgroundMode(obj.mode)
    ? obj.mode
    : DEFAULT_BACKGROUND_CONFIG.mode
  const preset: BackgroundPreset = isBackgroundPreset(obj.preset)
    ? obj.preset
    : DEFAULT_BACKGROUND_CONFIG.preset
  const wallpaperId = sanitizeWallpaperId(obj.wallpaperId)
  const imageFit: WallpaperFitMode = isWallpaperFitMode(obj.imageFit)
    ? obj.imageFit
    : DEFAULT_BACKGROUND_CONFIG.imageFit
  const imageBgColor = isValidCssColor(obj.imageBgColor)
    ? obj.imageBgColor.trim()
    : DEFAULT_BACKGROUND_CONFIG.imageBgColor
  const rawVersion = obj.imageVersion
  const imageVersion =
    typeof rawVersion === 'number' && Number.isFinite(rawVersion) && rawVersion >= 0
      ? Math.floor(rawVersion)
      : DEFAULT_BACKGROUND_CONFIG.imageVersion
  const scrimOpacity =
    Math.round(
      clampNumber(
        obj.scrimOpacity,
        MIN_SCRIM_OPACITY,
        MAX_SCRIM_OPACITY,
        DEFAULT_BACKGROUND_CONFIG.scrimOpacity,
      ) * 1000,
    ) / 1000
  const blurPx =
    Math.round(
      clampNumber(obj.blurPx, MIN_BLUR_PX, MAX_BLUR_PX, DEFAULT_BACKGROUND_CONFIG.blurPx) * 100,
    ) / 100
  const vignetteOpacity =
    Math.round(
      clampNumber(
        obj.vignetteOpacity,
        MIN_VIGNETTE_OPACITY,
        MAX_VIGNETTE_OPACITY,
        DEFAULT_BACKGROUND_CONFIG.vignetteOpacity,
      ) * 1000,
    ) / 1000
  const saturation =
    Math.round(
      clampNumber(
        obj.saturation,
        MIN_SATURATION,
        MAX_SATURATION,
        DEFAULT_BACKGROUND_CONFIG.saturation,
      ) * 1000,
    ) / 1000

  const presetPalette = isPresetPaletteId(obj.presetPalette) && obj.presetPalette !== 'default'
    ? obj.presetPalette
    : undefined
  const presetCustomColor = normalizeHex6(obj.presetCustomColor) ?? undefined
  const presetAnimated = obj.presetAnimated === false ? false : undefined
  const presetInteractive = obj.presetInteractive === false ? false : undefined
  const presetMotionSpeed =
    isPresetMotionSpeed(obj.presetMotionSpeed) && obj.presetMotionSpeed !== 'gentle'
      ? obj.presetMotionSpeed
      : undefined
  const slideshow = sanitizeWallpaperSlideshow(obj.slideshow)

  return {
    mode,
    preset,
    wallpaperId,
    imageFit,
    imageBgColor,
    imageVersion,
    scrimOpacity,
    blurPx,
    vignetteOpacity,
    saturation,
    ...(presetPalette !== undefined ? { presetPalette } : {}),
    ...(presetCustomColor !== undefined ? { presetCustomColor } : {}),
    ...(presetAnimated !== undefined ? { presetAnimated } : {}),
    ...(presetInteractive !== undefined ? { presetInteractive } : {}),
    ...(presetMotionSpeed !== undefined ? { presetMotionSpeed } : {}),
    ...(slideshow !== undefined ? { slideshow } : {}),
  }
}

/**
 * Build the cache-busted host wallpaper URL for a given `imageVersion` and
 * optional `wallpaperId` (`'default'` for bundled FiatCar, `wp-<hex>` for a
 * saved Host library item, or `null` for legacy active/default).
 *
 * @param imageVersion - Monotonic upload counter (`> 0` appends `v=<n>`).
 * @param apiPath - Base wallpaper endpoint path (defaults to `WALLPAPER_API_PATH`).
 * @param wallpaperId - Optional wallpaper library ID (`'default'` or `wp-<hex>`).
 * @returns Relative wallpaper URL string.
 */
export function buildWallpaperUrl(
  imageVersion: number,
  apiPath: string = WALLPAPER_API_PATH,
  wallpaperId?: string | null,
): string {
  const safeId = sanitizeWallpaperId(wallpaperId)
  const safeVersion =
    Number.isFinite(imageVersion) && imageVersion > 0 ? Math.floor(imageVersion) : 0

  if (safeId === DEFAULT_WALLPAPER_ID) {
    return `${apiPath}?default=1`
  }

  if (isBuiltinWallpaperId(safeId)) {
    return `${apiPath}?builtin=${encodeURIComponent(safeId)}`
  }

  const params: string[] = []
  if (safeId !== null) {
    params.push(`id=${encodeURIComponent(safeId)}`)
  }
  if (safeVersion > 0) {
    params.push(`v=${safeVersion}`)
  }
  return params.length > 0 ? `${apiPath}?${params.join('&')}` : apiPath
}

/**
 * Generate pure CSS properties for the isolated wallpaper background layer
 * across all 5 Windows display modes (`fill`, `fit`, `stretch`, `tile`, `center`),
 * including edge fill colors, blur edge-bleed compensation, and saturation tuning.
 *
 * @param config - Background configuration (sanitized internally for safety).
 * @param wallpaperUrl - Optional explicit wallpaper URL; defaults to `buildWallpaperUrl(config.imageVersion, WALLPAPER_API_PATH, config.wallpaperId)`.
 * @returns CSS property object ready for inline style binding.
 */
export function buildWallpaperLayerStyle(
  config: BackgroundConfig,
  wallpaperUrl?: string,
): WallpaperLayerStyle {
  const safe = sanitizeBackgroundConfig(config)
  const resolvedUrl =
    wallpaperUrl ?? buildWallpaperUrl(safe.imageVersion, WALLPAPER_API_PATH, safe.wallpaperId)
  const sanitizedUrl = resolvedUrl.replace(/["'()\\\r\n]/gu, '')
  const backgroundImage = `url("${sanitizedUrl}")`

  let fitProps: {
    readonly backgroundSize: string
    readonly backgroundPosition: string
    readonly backgroundRepeat: string
    readonly backgroundColor?: string
  }

  switch (safe.imageFit) {
    case 'fill':
      fitProps = {
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
      break
    case 'fit':
      fitProps = {
        backgroundSize: 'contain',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundColor: safe.imageBgColor,
      }
      break
    case 'stretch':
      fitProps = {
        backgroundSize: '100% 100%',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }
      break
    case 'tile':
      fitProps = {
        backgroundSize: 'auto',
        backgroundPosition: 'top left',
        backgroundRepeat: 'repeat',
      }
      break
    case 'center':
      fitProps = {
        backgroundSize: 'auto',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundColor: safe.imageBgColor,
      }
      break
  }

  const filterParts: string[] = []
  if (safe.blurPx > 0) {
    filterParts.push(`blur(${safe.blurPx}px)`)
  }
  if (Math.abs(safe.saturation - 1) > 0.001) {
    filterParts.push(`saturate(${safe.saturation})`)
  }

  const filter = filterParts.length > 0 ? filterParts.join(' ') : undefined
  const inset =
    safe.blurPx > 0
      ? `-${Math.ceil(safe.blurPx * WALLPAPER_BLUR_INSET_MULTIPLIER)}px`
      : undefined

  return {
    backgroundImage,
    ...fitProps,
    ...(filter !== undefined ? { filter } : {}),
    ...(inset !== undefined ? { inset } : {}),
  }
}

/**
 * Generate pure CSS properties for the scrim darkening overlay above the wallpaper.
 *
 * @param config - Background configuration.
 * @returns Scrim style with clamped opacity (`0 .. 0.6`).
 */
export function buildScrimLayerStyle(config: BackgroundConfig): ScrimLayerStyle {
  const safe = sanitizeBackgroundConfig(config)
  return {
    backgroundColor: '#000000',
    opacity: safe.scrimOpacity,
  }
}

/**
 * Generate pure CSS properties for the user-controlled radial edge vignette.
 * Keeps the center of the wallpaper crisp and transparent while softly darkening
 * the perimeter up to `vignetteOpacity` (`0 .. 0.6`).
 *
 * @param config - Background configuration.
 * @returns Vignette layer style ready for inline binding.
 */
export function buildVignetteLayerStyle(config: BackgroundConfig): VignetteLayerStyle {
  const safe = sanitizeBackgroundConfig(config)
  return {
    background:
      'radial-gradient(ellipse 106% 96% at 50% 48%, rgba(6, 10, 18, 0) 44%, rgba(6, 10, 18, 0.42) 76%, rgba(6, 10, 18, 0.92) 100%)',
    opacity: safe.vignetteOpacity,
  }
}

/**
 * Determine whether desktop labels and page dots should switch to high-contrast
 * light foreground text + drop shadow over an active image wallpaper.
 *
 * Returns `false` when in preset mode or when the wallpaper file is missing (404 fallback).
 *
 * @param config - Active background configuration.
 * @param wallpaperAvailable - Whether the host wallpaper image loaded successfully (defaults to `true`).
 * @returns True when light foreground styling should be active over a wallpaper image.
 */
export function useLightForegroundOverImage(
  config: BackgroundConfig,
  wallpaperAvailable: boolean = true,
): boolean {
  const safe = sanitizeBackgroundConfig(config)
  return safe.mode === 'image' && wallpaperAvailable
}

/**
 * Non-`use*`-prefixed alias of `useLightForegroundOverImage` for callers running
 * under strict React hook naming lint rules.
 *
 * @param config - Active background configuration.
 * @param wallpaperAvailable - Whether the host wallpaper image loaded successfully (defaults to `true`).
 * @returns True when light foreground styling should be active over a wallpaper image.
 */
export function shouldUseLightForegroundOverImage(
  config: BackgroundConfig,
  wallpaperAvailable: boolean = true,
): boolean {
  return useLightForegroundOverImage(config, wallpaperAvailable)
}

export interface WallpaperDeletionFallback {
  readonly wallpaperId: string
  readonly imageVersion: number
}

function patchDeletedWallpaperSlot(
  slot: BackgroundConfig,
  deletedWallpaperId: string,
  fallback: WallpaperDeletionFallback | null,
): { readonly next: BackgroundConfig; readonly changed: boolean } {
  const activeMatched = slot.mode === 'image' && slot.wallpaperId === deletedWallpaperId
  const slideshowMatched =
    slot.slideshow?.source === 'local' &&
    Array.isArray(slot.slideshow.selectedIds) &&
    slot.slideshow.selectedIds.includes(deletedWallpaperId)

  if (!activeMatched && !slideshowMatched) {
    return { next: slot, changed: false }
  }

  let nextSlideshow: WallpaperSlideshowConfig | undefined = slot.slideshow
  if (slideshowMatched && slot.slideshow) {
    const remainingIds = (slot.slideshow.selectedIds ?? []).filter(
      (id) => id !== deletedWallpaperId,
    )
    const { selectedIds: _removed, ...restSlideshow } = slot.slideshow
    nextSlideshow =
      remainingIds.length > 0
        ? { ...restSlideshow, selectedIds: remainingIds }
        : restSlideshow
  }

  const patched = sanitizeBackgroundConfig({
    ...slot,
    ...(activeMatched
      ? {
          mode: 'image' as const,
          wallpaperId: fallback ? fallback.wallpaperId : DEFAULT_WALLPAPER_ID,
          imageVersion: fallback ? fallback.imageVersion : 0,
        }
      : {}),
    ...(slideshowMatched ? { slideshow: nextSlideshow } : {}),
  })
  return { next: patched, changed: true }
}

/**
 * Atomically reconcile every reference to a deleted wallpaper library item
 * across the base `background` and both `preferences.wallpaperPair.light/dark`
 * slots, falling back to `fallback` (the remaining first item) or the bundled
 * default wallpaper (`DEFAULT_WALLPAPER_ID`, `imageVersion: 0`).
 */
export function reconcileDeletedWallpaperReferences(
  background: BackgroundConfig,
  preferences: MyDesktopPreferencesV1,
  deletedWallpaperId: string,
  fallback: WallpaperDeletionFallback | null,
): {
  readonly background: BackgroundConfig
  readonly preferences: MyDesktopPreferencesV1
  readonly backgroundChanged: boolean
  readonly preferencesChanged: boolean
} {
  const baseResult = patchDeletedWallpaperSlot(background, deletedWallpaperId, fallback)
  const lightResult = patchDeletedWallpaperSlot(
    preferences.wallpaperPair.light,
    deletedWallpaperId,
    fallback,
  )
  const darkResult = patchDeletedWallpaperSlot(
    preferences.wallpaperPair.dark,
    deletedWallpaperId,
    fallback,
  )
  const preferencesChanged = lightResult.changed || darkResult.changed
  const nextPreferences: MyDesktopPreferencesV1 = preferencesChanged
    ? {
        ...preferences,
        wallpaperPair: {
          ...preferences.wallpaperPair,
          light: lightResult.next,
          dark: darkResult.next,
        },
      }
    : preferences
  return {
    background: baseResult.next,
    preferences: nextPreferences,
    backgroundChanged: baseResult.changed,
    preferencesChanged,
  }
}

/** Unified desktop surface luminance classification driving Liquid Glass icon tinting. */
export type IconGlassTone = 'light' | 'dark'

/** Base gradient RGB triplet (`0..1` per channel) extracted from a preset theme. */
export interface PresetBaseRgb {
  readonly base1: RgbTuple
  readonly base2: RgbTuple
  readonly base3: RgbTuple
}

/** Inputs required to classify the effective desktop surface tone under icons. */
export interface ResolveIconGlassToneInput {
  readonly backgroundMode: BackgroundMode
  readonly wallpaperLoaded: boolean
  readonly wallpaperAnalysis: WallpaperAnalysis | null
  readonly scrimOpacity: number
  readonly presetBaseLuminance: number
  readonly colorScheme: 'light' | 'dark'
}

const ICON_GLASS_LUMINANCE_THRESHOLD = 0.48
const ICON_GLASS_FALLBACK_SCRIM_DARK_THRESHOLD = 0.35

/**
 * Compute the average Rec. 709 perceived luminance across a preset theme's
 * three base RGB stops, clamped to `[0, 1]`.
 *
 * @param rgb - Preset base RGB tuples (`0..1` per channel).
 * @returns Average luminance in `[0, 1]`.
 */
export function computePresetBaseLuminance(rgb: PresetBaseRgb): number {
  const luma = (tuple: RgbTuple): number =>
    0.2126 * tuple[0] + 0.7152 * tuple[1] + 0.0722 * tuple[2]
  const avg = (luma(rgb.base1) + luma(rgb.base2) + luma(rgb.base3)) / 3
  if (!Number.isFinite(avg)) return 0
  if (avg <= 0) return 0
  if (avg >= 1) return 1
  return avg
}

/**
 * Resolve the effective desktop surface glass tone (`'light' | 'dark'`) for
 * Liquid Glass `tinted` icon styling based on the active wallpaper analysis +
 * scrim attenuation or the preset base luminance.
 *
 * @param input - Current background mode, wallpaper analysis, scrim, and scheme.
 * @returns `'light'` over bright surfaces, `'dark'` over dim/scrimmed surfaces.
 */
export function resolveIconGlassTone(input: ResolveIconGlassToneInput): IconGlassTone {
  if (input.backgroundMode === 'image' && input.wallpaperLoaded) {
    const clampedScrim = clampNumber(
      input.scrimOpacity,
      MIN_SCRIM_OPACITY,
      MAX_SCRIM_OPACITY,
      MIN_SCRIM_OPACITY,
    )
    if (input.wallpaperAnalysis !== null) {
      const effectiveLum = input.wallpaperAnalysis.overallLuminance * (1 - clampedScrim)
      return effectiveLum >= ICON_GLASS_LUMINANCE_THRESHOLD ? 'light' : 'dark'
    }
    return clampedScrim >= ICON_GLASS_FALLBACK_SCRIM_DARK_THRESHOLD ? 'dark' : input.colorScheme
  }
  return input.presetBaseLuminance >= ICON_GLASS_LUMINANCE_THRESHOLD ? 'light' : 'dark'
}
