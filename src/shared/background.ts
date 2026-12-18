/**
 * Pure desktop background configuration, validation/clamping, Windows-style
 * 5-mode wallpaper CSS generator, blur bleed compensation, and automatic
 * text-legibility helpers for `@local/dsh-my-desktop`.
 */

import {
  BACKGROUND_PRESETS,
  WALLPAPER_API_PATH,
  WALLPAPER_FIT_MODES,
} from './types.ts'
import type {
  BackgroundConfig,
  BackgroundMode,
  BackgroundPreset,
  WallpaperFitMode,
} from './types.ts'

/** Minimum allowed scrim opacity (`0`). */
export const MIN_SCRIM_OPACITY = 0

/** Maximum allowed scrim opacity (`0.6`). */
export const MAX_SCRIM_OPACITY = 0.6

/** Minimum allowed wallpaper blur radius in pixels (`0`). */
export const MIN_BLUR_PX = 0

/** Maximum allowed wallpaper blur radius in pixels (`16`). */
export const MAX_BLUR_PX = 16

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
  preset: 'glow',
  imageFit: 'fill',
  imageBgColor: '#10141c',
  imageVersion: 0,
  scrimOpacity: 0.15,
  blurPx: 0,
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

const PRESET_SET: ReadonlySet<string> = new Set(BACKGROUND_PRESETS)
const FIT_MODE_SET: ReadonlySet<string> = new Set(WALLPAPER_FIT_MODES)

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
 * Type guard verifying a valid built-in `BackgroundPreset` (`'minimal' | 'glow' | 'dotgrid'`).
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
 * valid `BackgroundConfig`.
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

  return {
    mode,
    preset,
    imageFit,
    imageBgColor,
    imageVersion,
    scrimOpacity,
    blurPx,
  }
}

/**
 * Build the cache-busted host wallpaper URL for a given `imageVersion`.
 *
 * @param imageVersion - Monotonic upload counter (`> 0` appends `?v=<n>`).
 * @param apiPath - Base wallpaper endpoint path (defaults to `WALLPAPER_API_PATH`).
 * @returns Relative wallpaper URL string.
 */
export function buildWallpaperUrl(
  imageVersion: number,
  apiPath: string = WALLPAPER_API_PATH,
): string {
  const safeVersion =
    Number.isFinite(imageVersion) && imageVersion > 0 ? Math.floor(imageVersion) : 0
  return safeVersion > 0 ? `${apiPath}?v=${safeVersion}` : apiPath
}

/**
 * Generate pure CSS properties for the isolated wallpaper background layer
 * across all 5 Windows display modes (`fill`, `fit`, `stretch`, `tile`, `center`),
 * including edge fill colors and blur edge-bleed compensation (`scale(1.06)`).
 *
 * @param config - Background configuration (sanitized internally for safety).
 * @param wallpaperUrl - Optional explicit wallpaper URL; defaults to `buildWallpaperUrl(config.imageVersion)`.
 * @returns CSS property object ready for inline style binding.
 */
export function buildWallpaperLayerStyle(
  config: BackgroundConfig,
  wallpaperUrl?: string,
): WallpaperLayerStyle {
  const safe = sanitizeBackgroundConfig(config)
  const resolvedUrl = wallpaperUrl ?? buildWallpaperUrl(safe.imageVersion)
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

  if (safe.blurPx > 0) {
    const bleedPx = Math.ceil(safe.blurPx * WALLPAPER_BLUR_INSET_MULTIPLIER)
    return {
      backgroundImage,
      ...fitProps,
      filter: `blur(${safe.blurPx}px)`,
      inset: `-${bleedPx}px`,
    }
  }

  return {
    backgroundImage,
    ...fitProps,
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
