/**
 * Pure generative color palette engine, RGB shader token parser, 4-world
 * studio preset mapping, motion timing, and deterministic slideshow math for
 * `dsh-my-desktop`.
 *
 * Zero DOM or Node built-in dependencies so every module in `src/shared/`,
 * `src/client/`, and `tests/` can import directly under strict TypeScript
 * and native Node strip-types.
 */

import {
  BACKGROUND_PRESETS,
  BUILTIN_WALLPAPER_IDS,
  STUDIO_ATMOSPHERE_PRESETS,
  type BackgroundPreset,
  type PresetMotionSpeed,
  type PresetPaletteId,
  type StudioAtmospherePreset,
  type WallpaperSlideshowConfig,
} from './types.ts'

/** Normalized RGB tuple (`0..1` per channel) ready for WebGL uniforms. */
export type RgbTuple = readonly [number, number, number]

/** Non-custom palettes eligible for automatic palette cycling and random picks. */
export const CYCLABLE_PALETTE_IDS = [
  'ocean',
  'nebula',
  'sunset',
  'emerald',
  'sakura',
  'cyber',
  'obsidian',
] as const

export type CuratedPresetPaletteId = Exclude<PresetPaletteId, 'custom'>

interface PaletteModeTokens {
  readonly base1: string
  readonly base2: string
  readonly base3: string
  readonly c1: string
  readonly c2: string
  readonly c3: string
  readonly c4: string
  readonly dot: string
  readonly accent: string
  readonly celestial: string
  readonly mist: string
  readonly ridges: readonly [string, string, string]
  readonly rimLight?: string
}

/** Pre-parsed normalized RGB tuples consumed by WebGL shaders & Canvas 2D engines. */
export interface PresetRgbTokens {
  readonly base1: RgbTuple
  readonly base2: RgbTuple
  readonly base3: RgbTuple
  readonly c1: RgbTuple
  readonly c2: RgbTuple
  readonly c3: RgbTuple
  readonly c4: RgbTuple
  readonly accent: RgbTuple
  readonly celestial: RgbTuple
  readonly mist: RgbTuple
  readonly dot: RgbTuple
}

/** Metadata and dual-scheme color tokens for a curated generative palette. */
export interface PresetPaletteSpec {
  readonly id: CuratedPresetPaletteId
  readonly previewColors: readonly [string, string, string]
  readonly accentHex: string
  readonly light: PaletteModeTokens
  readonly dark: PaletteModeTokens
}

/** Resolved CSS variables, normalized RGB uniforms, and mountain depth stops. */
export interface PresetThemeTokens {
  readonly cssVars: Readonly<Record<string, string>>
  readonly dominantAccent: string
  readonly ridgeColors: readonly [string, string, string]
  readonly mountainLayers: readonly [string, string, string, string, string]
  readonly rimLightColor: string
  readonly celestialColor: string
  readonly mistColor: string
  readonly rgb: PresetRgbTokens
}

/** Quick artistic seed swatches offered inside the custom color studio. */
export const CUSTOM_COLOR_SEED_SWATCHES = [
  '#3b82f6',
  '#8b5cf6',
  '#f97316',
  '#10b981',
  '#ec4899',
  '#06b6d4',
] as const

const SHORT_HEX_RE = /^#([0-9a-fA-F]{3})$/u
const FULL_HEX_RE = /^#([0-9a-fA-F]{6})$/u
const RGBA_RE = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/u
const ALL_VALID_PRESETS: ReadonlySet<string> = new Set([...BACKGROUND_PRESETS, 'caustics'])

/**
 * Map any persisted `BackgroundPreset` (including legacy merged v1 IDs) onto
 * one of the 4 distinct next-gen atmospheric worlds.
 */
export function resolveStudioPreset(preset: BackgroundPreset): StudioAtmospherePreset {
  switch (preset) {
    case 'dotgrid':
      return 'dotgrid'
    case 'horizon':
      return 'horizon'
    case 'caustics':
      return 'caustics'
    case 'minimal':
    case 'glow':
    case 'aurora':
    case 'studiofilm':
    default:
      return 'glow'
  }
}

/**
 * Validate and normalize a `#rgb` or `#rrggbb` color literal into lowercase `#rrggbb`.
 * Rejects CSS expressions, alpha hex, or malformed values.
 */
export function normalizeHex6(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  const fullMatch = FULL_HEX_RE.exec(trimmed)
  if (fullMatch) {
    return `#${fullMatch[1]!.toLowerCase()}`
  }
  const shortMatch = SHORT_HEX_RE.exec(trimmed)
  if (shortMatch) {
    const [r, g, b] = shortMatch[1]!.toLowerCase()
    return `#${r}${r}${g}${g}${b}${b}`
  }
  return null
}

/**
 * Convert a `#rrggbb` (or `#rgb`) hex string into HSL (`h: 0..360`, `s: 0..100`, `l: 0..100`).
 */
export function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const normalized = normalizeHex6(hex)
  if (!normalized) return null
  const r = parseInt(normalized.slice(1, 3), 16) / 255
  const g = parseInt(normalized.slice(3, 5), 16) / 255
  const b = parseInt(normalized.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  const l = (max + min) / 2

  let h = 0
  let s = 0
  if (delta > 0.00001) {
    s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min)
    if (max === r) {
      h = ((g - b) / delta + (g < b ? 6 : 0)) / 6
    } else if (max === g) {
      h = ((b - r) / delta + 2) / 6
    } else {
      h = ((r - g) / delta + 4) / 6
    }
  }
  return {
    h: Math.round(h * 360) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

function clampUnit(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

function wrapHue(deg: number): number {
  const mod = deg % 360
  return mod < 0 ? mod + 360 : mod
}

/**
 * Convert HSL (`h: 0..360`, `s: 0..100`, `l: 0..100`) to lowercase `#rrggbb`.
 */
export function hslToHex(h: number, s: number, l: number): string {
  const hue = wrapHue(h) / 360
  const sat = clampUnit(s, 0, 100) / 100
  const light = clampUnit(l, 0, 100) / 100

  const toHex = (n: number): string =>
    Math.round(clampUnit(n, 0, 1) * 255)
      .toString(16)
      .padStart(2, '0')

  if (sat === 0) {
    const ch = toHex(light)
    return `#${ch}${ch}${ch}`
  }

  const q = light < 0.5 ? light * (1 + sat) : light + sat - light * sat
  const p = 2 * light - q
  const hue2rgb = (t: number): number => {
    let tt = t
    if (tt < 0) tt += 1
    if (tt > 1) tt -= 1
    if (tt < 1 / 6) return p + (q - p) * 6 * tt
    if (tt < 1 / 2) return q
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6
    return p
  }

  return `#${toHex(hue2rgb(hue + 1 / 3))}${toHex(hue2rgb(hue))}${toHex(hue2rgb(hue - 1 / 3))}`
}

function hexToRgba(hex: string, alpha: number): string {
  const normalized = normalizeHex6(hex) ?? '#4f7dff'
  const r = parseInt(normalized.slice(1, 3), 16)
  const g = parseInt(normalized.slice(3, 5), 16)
  const b = parseInt(normalized.slice(5, 7), 16)
  const a = Math.round(clampUnit(alpha, 0, 1) * 1000) / 1000
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

/** Parse any `#rgb`, `#rrggbb`, or `rgb(a)(r, g, b, ...)` string to normalized `0..1` `RgbTuple`. */
export function parseCssColorToRgb(value: string): RgbTuple {
  const hex = normalizeHex6(value)
  if (hex) {
    return [
      parseInt(hex.slice(1, 3), 16) / 255,
      parseInt(hex.slice(3, 5), 16) / 255,
      parseInt(hex.slice(5, 7), 16) / 255,
    ]
  }
  const match = RGBA_RE.exec(value)
  if (match) {
    return [
      clampUnit(Number(match[1]) / 255, 0, 1),
      clampUnit(Number(match[2]) / 255, 0, 1),
      clampUnit(Number(match[3]) / 255, 0, 1),
    ]
  }
  return [0.31, 0.49, 1]
}

/** Format a normalized `0..1` `RgbTuple` into a CSS `rgba(...)` string for Canvas 2D. */
export function rgbToCss(rgb: RgbTuple, alpha: number = 1): string {
  const r = Math.round(clampUnit(rgb[0], 0, 1) * 255)
  const g = Math.round(clampUnit(rgb[1], 0, 1) * 255)
  const b = Math.round(clampUnit(rgb[2], 0, 1) * 255)
  const a = Math.round(clampUnit(alpha, 0, 1) * 1000) / 1000
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

function mixRgb(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = clampUnit(t, 0, 1)
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ]
}

function buildMountainLayers(mode: PaletteModeTokens, colorScheme: 'light' | 'dark'): readonly [string, string, string, string, string] {
  const r0 = parseCssColorToRgb(mode.ridges[0])
  const r1 = parseCssColorToRgb(mode.ridges[1])
  const r2 = parseCssColorToRgb(mode.ridges[2])
  const skyMist = parseCssColorToRgb(mode.mist)
  const deepAnchor = colorScheme === 'dark' ? ([0.02, 0.03, 0.06] as RgbTuple) : mixRgb(r2, [0.1, 0.14, 0.22], 0.35)

  if (colorScheme === 'dark') {
    return [
      rgbToCss(mixRgb(r0, skyMist, 0.24), 0.72),
      rgbToCss(mixRgb(r0, r1, 0.55), 0.80),
      rgbToCss(r1, 0.88),
      rgbToCss(mixRgb(r1, r2, 0.65), 0.94),
      rgbToCss(mixRgb(r2, deepAnchor, 0.52), 0.98),
    ]
  }
  return [
    rgbToCss(mixRgb(r0, skyMist, 0.38), 0.50),
    rgbToCss(mixRgb(r0, r1, 0.50), 0.62),
    rgbToCss(r1, 0.74),
    rgbToCss(mixRgb(r1, r2, 0.58), 0.84),
    rgbToCss(mixRgb(r2, deepAnchor, 0.28), 0.92),
  ]
}

function tokensToResult(mode: PaletteModeTokens, colorScheme: 'light' | 'dark'): PresetThemeTokens {
  const rgb: PresetRgbTokens = {
    base1: parseCssColorToRgb(mode.base1),
    base2: parseCssColorToRgb(mode.base2),
    base3: parseCssColorToRgb(mode.base3),
    c1: parseCssColorToRgb(mode.c1),
    c2: parseCssColorToRgb(mode.c2),
    c3: parseCssColorToRgb(mode.c3),
    c4: parseCssColorToRgb(mode.c4),
    accent: parseCssColorToRgb(mode.accent),
    celestial: parseCssColorToRgb(mode.celestial),
    mist: parseCssColorToRgb(mode.mist),
    dot: parseCssColorToRgb(mode.dot),
  }
  const rimLightColor =
    mode.rimLight ??
    rgbToCss(
      mixRgb(rgb.celestial, [1, 1, 1], colorScheme === 'dark' ? 0.32 : 0.45),
      colorScheme === 'dark' ? 0.42 : 0.62,
    )

  return {
    cssVars: {
      '--lp-p-base-1': mode.base1,
      '--lp-p-base-2': mode.base2,
      '--lp-p-base-3': mode.base3,
      '--lp-p-c1': mode.c1,
      '--lp-p-c2': mode.c2,
      '--lp-p-c3': mode.c3,
      '--lp-p-c4': mode.c4,
      '--lp-p-dot': mode.dot,
      '--lp-p-accent': mode.accent,
      '--lp-p-celestial': mode.celestial,
      '--lp-p-mist': mode.mist,
    },
    dominantAccent: mode.accent,
    ridgeColors: mode.ridges,
    mountainLayers: buildMountainLayers(mode, colorScheme),
    rimLightColor,
    celestialColor: mode.celestial,
    mistColor: mode.mist,
    rgb,
  }
}

/** Curated designer palettes tailored for both light and dark desktop surfaces. */
export const PRESET_PALETTE_SPECS: readonly PresetPaletteSpec[] = [
  {
    id: 'default',
    previewColors: ['#638aff', '#a78bfa', '#38bdf8'],
    accentHex: '#4f7dff',
    light: {
      base1: '#f2f5fc',
      base2: '#e9f0fc',
      base3: '#f0f5fc',
      c1: 'rgba(99, 138, 255, 0.34)',
      c2: 'rgba(167, 139, 250, 0.30)',
      c3: 'rgba(56, 189, 248, 0.28)',
      c4: 'rgba(244, 114, 182, 0.22)',
      dot: 'rgba(30, 58, 138, 0.22)',
      accent: '#4f7dff',
      celestial: 'rgba(255, 237, 213, 0.88)',
      mist: 'rgba(255, 255, 255, 0.56)',
      ridges: ['rgba(139, 165, 196, 0.42)', 'rgba(100, 127, 163, 0.52)', 'rgba(65, 88, 124, 0.68)'],
    },
    dark: {
      base1: '#070b18',
      base2: '#0f142b',
      base3: '#091122',
      c1: 'rgba(79, 125, 255, 0.48)',
      c2: 'rgba(168, 85, 247, 0.40)',
      c3: 'rgba(34, 211, 238, 0.34)',
      c4: 'rgba(244, 114, 182, 0.28)',
      dot: 'rgba(191, 219, 254, 0.22)',
      accent: '#5b8cff',
      celestial: 'rgba(186, 206, 255, 0.58)',
      mist: 'rgba(148, 163, 214, 0.20)',
      ridges: ['rgba(38, 52, 88, 0.72)', 'rgba(22, 31, 56, 0.84)', 'rgba(10, 15, 30, 0.94)'],
    },
  },
  {
    id: 'ocean',
    previewColors: ['#0284c7', '#06b6d4', '#2dd4bf'],
    accentHex: '#0ea5e9',
    light: {
      base1: '#eaf6fc',
      base2: '#def1fa',
      base3: '#e5f7f5',
      c1: 'rgba(14, 165, 233, 0.36)',
      c2: 'rgba(6, 182, 212, 0.32)',
      c3: 'rgba(45, 212, 191, 0.28)',
      c4: 'rgba(56, 189, 248, 0.24)',
      dot: 'rgba(3, 105, 161, 0.24)',
      accent: '#0284c7',
      celestial: 'rgba(186, 230, 253, 0.88)',
      mist: 'rgba(224, 247, 250, 0.58)',
      ridges: ['rgba(56, 152, 186, 0.42)', 'rgba(14, 116, 144, 0.54)', 'rgba(12, 74, 110, 0.68)'],
    },
    dark: {
      base1: '#030f1a',
      base2: '#061d2e',
      base3: '#051a24',
      c1: 'rgba(14, 165, 233, 0.50)',
      c2: 'rgba(6, 182, 212, 0.42)',
      c3: 'rgba(45, 212, 191, 0.34)',
      c4: 'rgba(37, 99, 235, 0.32)',
      dot: 'rgba(125, 211, 252, 0.26)',
      accent: '#38bdf8',
      celestial: 'rgba(125, 211, 252, 0.56)',
      mist: 'rgba(56, 189, 248, 0.18)',
      ridges: ['rgba(12, 62, 92, 0.72)', 'rgba(8, 38, 60, 0.84)', 'rgba(4, 20, 35, 0.95)'],
    },
  },
  {
    id: 'nebula',
    previewColors: ['#8b5cf6', '#ec4899', '#6366f1'],
    accentHex: '#8b5cf6',
    light: {
      base1: '#f4eefc',
      base2: '#efe8fc',
      base3: '#faedf7',
      c1: 'rgba(139, 92, 246, 0.34)',
      c2: 'rgba(236, 72, 153, 0.28)',
      c3: 'rgba(99, 102, 241, 0.30)',
      c4: 'rgba(192, 132, 252, 0.28)',
      dot: 'rgba(109, 40, 217, 0.22)',
      accent: '#7c3aed',
      celestial: 'rgba(245, 208, 254, 0.86)',
      mist: 'rgba(243, 232, 255, 0.56)',
      ridges: ['rgba(147, 112, 198, 0.42)', 'rgba(109, 74, 166, 0.54)', 'rgba(76, 49, 128, 0.68)'],
    },
    dark: {
      base1: '#0e071c',
      base2: '#1a0c30',
      base3: '#140924',
      c1: 'rgba(139, 92, 246, 0.52)',
      c2: 'rgba(236, 72, 153, 0.42)',
      c3: 'rgba(99, 102, 241, 0.40)',
      c4: 'rgba(192, 132, 252, 0.34)',
      dot: 'rgba(216, 180, 254, 0.24)',
      accent: '#a78bfa',
      celestial: 'rgba(232, 121, 249, 0.50)',
      mist: 'rgba(167, 139, 250, 0.18)',
      ridges: ['rgba(68, 36, 108, 0.72)', 'rgba(39, 20, 72, 0.84)', 'rgba(19, 9, 38, 0.95)'],
    },
  },
  {
    id: 'sunset',
    previewColors: ['#f97316', '#f43f5e', '#f59e0b'],
    accentHex: '#f97316',
    light: {
      base1: '#fdf1e6',
      base2: '#fce8dc',
      base3: '#f9e6ea',
      c1: 'rgba(249, 115, 22, 0.34)',
      c2: 'rgba(244, 63, 94, 0.28)',
      c3: 'rgba(245, 158, 11, 0.32)',
      c4: 'rgba(251, 146, 60, 0.28)',
      dot: 'rgba(194, 65, 12, 0.22)',
      accent: '#ea580c',
      celestial: 'rgba(254, 215, 170, 0.92)',
      mist: 'rgba(255, 237, 213, 0.60)',
      ridges: ['rgba(204, 134, 118, 0.44)', 'rgba(171, 98, 96, 0.56)', 'rgba(128, 66, 78, 0.70)'],
    },
    dark: {
      base1: '#180a0a',
      base2: '#281116',
      base3: '#1c0e16',
      c1: 'rgba(249, 115, 22, 0.48)',
      c2: 'rgba(244, 63, 94, 0.40)',
      c3: 'rgba(245, 158, 11, 0.36)',
      c4: 'rgba(192, 132, 252, 0.26)',
      dot: 'rgba(253, 186, 116, 0.24)',
      accent: '#fb923c',
      celestial: 'rgba(251, 146, 60, 0.56)',
      mist: 'rgba(253, 186, 116, 0.16)',
      ridges: ['rgba(102, 42, 48, 0.72)', 'rgba(60, 24, 34, 0.84)', 'rgba(28, 12, 18, 0.95)'],
    },
  },
  {
    id: 'emerald',
    previewColors: ['#10b981', '#14b8a6', '#84cc16'],
    accentHex: '#10b981',
    light: {
      base1: '#ebf8f2',
      base2: '#e1f4ee',
      base3: '#eef8e9',
      c1: 'rgba(16, 185, 129, 0.34)',
      c2: 'rgba(20, 184, 166, 0.30)',
      c3: 'rgba(132, 204, 22, 0.24)',
      c4: 'rgba(52, 211, 153, 0.28)',
      dot: 'rgba(4, 120, 87, 0.22)',
      accent: '#059669',
      celestial: 'rgba(209, 250, 229, 0.90)',
      mist: 'rgba(236, 253, 245, 0.58)',
      ridges: ['rgba(74, 148, 130, 0.42)', 'rgba(39, 114, 100, 0.54)', 'rgba(21, 82, 74, 0.68)'],
    },
    dark: {
      base1: '#04120f',
      base2: '#07201a',
      base3: '#051915',
      c1: 'rgba(16, 185, 129, 0.46)',
      c2: 'rgba(20, 184, 166, 0.38)',
      c3: 'rgba(101, 163, 13, 0.28)',
      c4: 'rgba(56, 189, 248, 0.28)',
      dot: 'rgba(110, 231, 183, 0.24)',
      accent: '#34d399',
      celestial: 'rgba(110, 231, 183, 0.48)',
      mist: 'rgba(52, 211, 153, 0.16)',
      ridges: ['rgba(18, 72, 60, 0.72)', 'rgba(10, 44, 38, 0.84)', 'rgba(5, 22, 19, 0.95)'],
    },
  },
  {
    id: 'sakura',
    previewColors: ['#ec4899', '#f472b6', '#c084fc'],
    accentHex: '#ec4899',
    light: {
      base1: '#fceef5',
      base2: '#f8e9f6',
      base3: '#fcebf0',
      c1: 'rgba(244, 114, 182, 0.36)',
      c2: 'rgba(192, 132, 252, 0.28)',
      c3: 'rgba(251, 146, 60, 0.22)',
      c4: 'rgba(249, 168, 212, 0.34)',
      dot: 'rgba(190, 24, 93, 0.22)',
      accent: '#db2777',
      celestial: 'rgba(252, 231, 243, 0.92)',
      mist: 'rgba(255, 241, 247, 0.60)',
      ridges: ['rgba(196, 128, 162, 0.42)', 'rgba(162, 96, 132, 0.54)', 'rgba(128, 68, 102, 0.68)'],
    },
    dark: {
      base1: '#170914',
      base2: '#240f20',
      base3: '#1a0b1b',
      c1: 'rgba(236, 72, 153, 0.46)',
      c2: 'rgba(192, 132, 252, 0.36)',
      c3: 'rgba(244, 114, 182, 0.38)',
      c4: 'rgba(251, 146, 60, 0.22)',
      dot: 'rgba(249, 168, 212, 0.24)',
      accent: '#f472b6',
      celestial: 'rgba(249, 168, 212, 0.52)',
      mist: 'rgba(244, 114, 182, 0.16)',
      ridges: ['rgba(92, 38, 74, 0.72)', 'rgba(56, 22, 48, 0.84)', 'rgba(26, 10, 24, 0.95)'],
    },
  },
  {
    id: 'cyber',
    previewColors: ['#06b6d4', '#a855f7', '#3b82f6'],
    accentHex: '#06b6d4',
    light: {
      base1: '#eaf5fc',
      base2: '#efecfd',
      base3: '#e7f9fc',
      c1: 'rgba(6, 182, 212, 0.36)',
      c2: 'rgba(168, 85, 247, 0.32)',
      c3: 'rgba(59, 130, 246, 0.32)',
      c4: 'rgba(236, 72, 153, 0.26)',
      dot: 'rgba(14, 116, 144, 0.24)',
      accent: '#0891b2',
      celestial: 'rgba(165, 243, 252, 0.86)',
      mist: 'rgba(224, 242, 254, 0.56)',
      ridges: ['rgba(88, 134, 198, 0.42)', 'rgba(102, 82, 178, 0.54)', 'rgba(42, 86, 138, 0.68)'],
    },
    dark: {
      base1: '#040916',
      base2: '#0f0926',
      base3: '#061422',
      c1: 'rgba(6, 182, 212, 0.54)',
      c2: 'rgba(168, 85, 247, 0.48)',
      c3: 'rgba(59, 130, 246, 0.42)',
      c4: 'rgba(236, 72, 153, 0.34)',
      dot: 'rgba(103, 232, 249, 0.26)',
      accent: '#22d3ee',
      celestial: 'rgba(34, 211, 238, 0.54)',
      mist: 'rgba(168, 85, 247, 0.18)',
      ridges: ['rgba(30, 58, 112, 0.72)', 'rgba(24, 26, 74, 0.84)', 'rgba(8, 12, 32, 0.95)'],
    },
  },
  {
    id: 'obsidian',
    previewColors: ['#64748b', '#94a3b8', '#334155'],
    accentHex: '#64748b',
    light: {
      base1: '#f2f4f7',
      base2: '#e8ecf1',
      base3: '#eef0f4',
      c1: 'rgba(100, 116, 139, 0.28)',
      c2: 'rgba(148, 163, 184, 0.28)',
      c3: 'rgba(71, 85, 105, 0.22)',
      c4: 'rgba(203, 213, 225, 0.34)',
      dot: 'rgba(51, 65, 85, 0.22)',
      accent: '#475569',
      celestial: 'rgba(226, 232, 240, 0.88)',
      mist: 'rgba(255, 255, 255, 0.56)',
      ridges: ['rgba(148, 163, 184, 0.44)', 'rgba(100, 116, 139, 0.54)', 'rgba(51, 65, 85, 0.68)'],
    },
    dark: {
      base1: '#07080c',
      base2: '#12151d',
      base3: '#0b0d12',
      c1: 'rgba(148, 163, 184, 0.34)',
      c2: 'rgba(100, 116, 139, 0.30)',
      c3: 'rgba(203, 213, 225, 0.22)',
      c4: 'rgba(71, 85, 105, 0.30)',
      dot: 'rgba(226, 232, 240, 0.20)',
      accent: '#94a3b8',
      celestial: 'rgba(226, 232, 240, 0.38)',
      mist: 'rgba(148, 163, 184, 0.14)',
      ridges: ['rgba(52, 58, 72, 0.72)', 'rgba(28, 33, 44, 0.84)', 'rgba(12, 14, 20, 0.95)'],
    },
  },
]

const PALETTE_SPEC_MAP: ReadonlyMap<string, PresetPaletteSpec> = new Map(
  PRESET_PALETTE_SPECS.map((spec) => [spec.id, spec]),
)

function buildSignatureDefaultTokens(
  preset: BackgroundPreset,
  colorScheme: 'light' | 'dark',
): PaletteModeTokens {
  const studio = resolveStudioPreset(preset)
  const base = PALETTE_SPEC_MAP.get('default')![colorScheme]
  switch (studio) {
    case 'caustics':
      return colorScheme === 'dark'
        ? {
            base1: '#03121e',
            base2: '#072235',
            base3: '#051a2a',
            c1: 'rgba(34, 211, 238, 0.56)',
            c2: 'rgba(59, 130, 246, 0.44)',
            c3: 'rgba(45, 212, 191, 0.40)',
            c4: 'rgba(167, 139, 250, 0.34)',
            dot: 'rgba(165, 243, 252, 0.24)',
            accent: '#22d3ee',
            celestial: 'rgba(165, 243, 252, 0.52)',
            mist: 'rgba(56, 189, 248, 0.18)',
            ridges: base.ridges,
          }
        : {
            base1: '#e6f6fc',
            base2: '#dff1fa',
            base3: '#e9f7f6',
            c1: 'rgba(14, 165, 233, 0.40)',
            c2: 'rgba(99, 102, 241, 0.28)',
            c3: 'rgba(20, 184, 166, 0.34)',
            c4: 'rgba(236, 72, 153, 0.20)',
            dot: 'rgba(3, 105, 161, 0.22)',
            accent: '#0284c7',
            celestial: 'rgba(224, 242, 254, 0.90)',
            mist: 'rgba(255, 255, 255, 0.58)',
            ridges: base.ridges,
          }
    case 'horizon':
      return colorScheme === 'dark'
        ? {
            base1: '#070b1a',
            base2: '#131b38',
            base3: '#26294b',
            c1: 'rgba(129, 140, 248, 0.40)',
            c2: 'rgba(99, 102, 241, 0.30)',
            c3: 'rgba(192, 132, 252, 0.24)',
            c4: 'rgba(56, 189, 248, 0.20)',
            dot: 'rgba(226, 232, 240, 0.22)',
            accent: '#818cf8',
            celestial: 'rgba(219, 229, 255, 0.62)',
            mist: 'rgba(165, 180, 252, 0.22)',
            ridges: ['rgba(34, 46, 78, 0.72)', 'rgba(20, 28, 52, 0.84)', 'rgba(10, 15, 28, 0.95)'],
          }
        : {
            base1: '#cfe5fb',
            base2: '#e4e3fa',
            base3: '#f7e1ea',
            c1: 'rgba(255, 237, 213, 0.72)',
            c2: 'rgba(199, 210, 254, 0.46)',
            c3: 'rgba(249, 168, 212, 0.32)',
            c4: 'rgba(186, 230, 253, 0.42)',
            dot: 'rgba(71, 85, 105, 0.20)',
            accent: '#6366f1',
            celestial: 'rgba(255, 241, 219, 0.94)',
            mist: 'rgba(255, 255, 255, 0.62)',
            ridges: ['rgba(139, 165, 196, 0.42)', 'rgba(96, 123, 160, 0.54)', 'rgba(64, 86, 122, 0.68)'],
          }
    case 'glow':
      return colorScheme === 'dark'
        ? {
            base1: '#050814',
            base2: '#0c1229',
            base3: '#090b1c',
            c1: 'rgba(125, 226, 242, 0.46)',
            c2: 'rgba(185, 156, 255, 0.42)',
            c3: 'rgba(244, 213, 166, 0.36)',
            c4: 'rgba(99, 140, 255, 0.34)',
            dot: 'rgba(203, 213, 225, 0.22)',
            accent: '#8da4ff',
            celestial: 'rgba(219, 234, 254, 0.56)',
            mist: 'rgba(148, 163, 240, 0.18)',
            ridges: base.ridges,
          }
        : {
            base1: '#eef3fc',
            base2: '#f3eefb',
            base3: '#edf7f9',
            c1: 'rgba(56, 189, 248, 0.36)',
            c2: 'rgba(167, 139, 250, 0.32)',
            c3: 'rgba(245, 200, 148, 0.34)',
            c4: 'rgba(125, 211, 252, 0.30)',
            dot: 'rgba(51, 65, 85, 0.20)',
            accent: '#6366f1',
            celestial: 'rgba(244, 240, 255, 0.92)',
            mist: 'rgba(255, 255, 255, 0.60)',
            ridges: base.ridges,
          }
    case 'dotgrid':
    default:
      return base
  }
}

function buildCustomPaletteTokens(
  customColor: string | undefined,
  colorScheme: 'light' | 'dark',
): PaletteModeTokens {
  const safeHex = normalizeHex6(customColor) ?? '#4f7dff'
  const hsl = hexToHsl(safeHex) ?? { h: 224, s: 100, l: 65 }
  const isNeutral = hsl.s < 14

  if (isNeutral) {
    return colorScheme === 'dark'
      ? {
          base1: hslToHex(hsl.h, 6, 6),
          base2: hslToHex(hsl.h, 7, 10),
          base3: hslToHex(hsl.h, 6, 8),
          c1: hexToRgba(hslToHex(hsl.h, 6, 72), 0.32),
          c2: hexToRgba(hslToHex(hsl.h, 6, 54), 0.28),
          c3: hexToRgba(hslToHex(hsl.h, 5, 84), 0.22),
          c4: hexToRgba(hslToHex(hsl.h, 8, 42), 0.26),
          dot: 'rgba(226, 232, 240, 0.20)',
          accent: hslToHex(hsl.h, 6, 68),
          celestial: 'rgba(226, 232, 240, 0.42)',
          mist: 'rgba(148, 163, 184, 0.16)',
          ridges: [
            hexToRgba(hslToHex(hsl.h, 6, 30), 0.72),
            hexToRgba(hslToHex(hsl.h, 6, 18), 0.84),
            hexToRgba(hslToHex(hsl.h, 6, 9), 0.95),
          ],
        }
      : {
          base1: hslToHex(hsl.h, 8, 96),
          base2: hslToHex(hsl.h, 8, 92),
          base3: hslToHex(hsl.h, 7, 94),
          c1: hexToRgba(hslToHex(hsl.h, 8, 56), 0.26),
          c2: hexToRgba(hslToHex(hsl.h, 6, 68), 0.28),
          c3: hexToRgba(hslToHex(hsl.h, 6, 44), 0.22),
          c4: hexToRgba(hslToHex(hsl.h, 6, 80), 0.30),
          dot: 'rgba(51, 65, 85, 0.22)',
          accent: hslToHex(hsl.h, 8, 42),
          celestial: 'rgba(241, 245, 249, 0.90)',
          mist: 'rgba(255, 255, 255, 0.58)',
          ridges: [
            hexToRgba(hslToHex(hsl.h, 8, 66), 0.44),
            hexToRgba(hslToHex(hsl.h, 8, 50), 0.54),
            hexToRgba(hslToHex(hsl.h, 8, 34), 0.68),
          ],
        }
  }

  const h0 = hsl.h
  const hAnalog = wrapHue(h0 + 34)
  const hCool = wrapHue(h0 - 42)
  const hSplit = wrapHue(h0 + 74)
  const coreSat = clampUnit(hsl.s, 46, 94)

  if (colorScheme === 'dark') {
    const c1Hex = hslToHex(h0, coreSat, 58)
    const c2Hex = hslToHex(hAnalog, clampUnit(coreSat - 4, 40, 88), 56)
    const c3Hex = hslToHex(hCool, clampUnit(coreSat - 6, 36, 86), 54)
    const c4Hex = hslToHex(hSplit, clampUnit(coreSat - 12, 32, 80), 62)
    return {
      base1: hslToHex(h0, clampUnit(coreSat * 0.44, 20, 42), 6),
      base2: hslToHex(hAnalog, clampUnit(coreSat * 0.40, 18, 38), 11),
      base3: hslToHex(hCool, clampUnit(coreSat * 0.38, 18, 38), 8),
      c1: hexToRgba(c1Hex, 0.50),
      c2: hexToRgba(c2Hex, 0.40),
      c3: hexToRgba(c3Hex, 0.36),
      c4: hexToRgba(c4Hex, 0.30),
      dot: hexToRgba(hslToHex(h0, clampUnit(coreSat, 44, 84), 80), 0.25),
      accent: hslToHex(h0, clampUnit(coreSat, 58, 92), 66),
      celestial: hexToRgba(hslToHex(h0, clampUnit(coreSat, 54, 92), 78), 0.52),
      mist: hexToRgba(c2Hex, 0.18),
      ridges: [
        hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.48, 22, 44), 26), 0.72),
        hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.46, 20, 42), 15), 0.84),
        hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.44, 18, 40), 8), 0.95),
      ],
    }
  }

  const c1Hex = hslToHex(h0, clampUnit(coreSat, 50, 92), 60)
  const c2Hex = hslToHex(hAnalog, clampUnit(coreSat - 6, 44, 86), 65)
  const c3Hex = hslToHex(hCool, clampUnit(coreSat - 8, 40, 82), 62)
  const c4Hex = hslToHex(hSplit, clampUnit(coreSat - 14, 36, 78), 70)
  return {
    base1: hslToHex(h0, clampUnit(coreSat * 0.42, 20, 44), 95),
    base2: hslToHex(hAnalog, clampUnit(coreSat * 0.38, 18, 40), 92),
    base3: hslToHex(hCool, clampUnit(coreSat * 0.38, 18, 40), 94),
    c1: hexToRgba(c1Hex, 0.38),
    c2: hexToRgba(c2Hex, 0.32),
    c3: hexToRgba(c3Hex, 0.28),
    c4: hexToRgba(c4Hex, 0.24),
    dot: hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.75, 34, 72), 38), 0.24),
    accent: hslToHex(h0, clampUnit(coreSat, 56, 90), 48),
    celestial: hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.7, 36, 78), 88), 0.90),
    mist: hexToRgba(hslToHex(hAnalog, 30, 96), 0.58),
    ridges: [
      hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.40, 20, 42), 62), 0.42),
      hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.44, 22, 46), 48), 0.54),
      hexToRgba(hslToHex(h0, clampUnit(coreSat * 0.48, 24, 48), 34), 0.68),
    ],
  }
}

/**
 * Resolve complete CSS variables, normalized RGB tuples, and mountain layers
 * for a preset + palette combination tailored to the active color scheme.
 */
export function buildPresetThemeTokens(
  preset: BackgroundPreset,
  palette: PresetPaletteId | undefined,
  customColor: string | undefined,
  colorScheme: 'light' | 'dark',
): PresetThemeTokens {
  if (!palette || palette === 'default') {
    return tokensToResult(buildSignatureDefaultTokens(preset, colorScheme), colorScheme)
  }
  if (palette === 'custom') {
    return tokensToResult(buildCustomPaletteTokens(customColor, colorScheme), colorScheme)
  }
  const spec = PALETTE_SPEC_MAP.get(palette)
  if (!spec) {
    return tokensToResult(buildSignatureDefaultTokens(preset, colorScheme), colorScheme)
  }
  return tokensToResult(spec[colorScheme], colorScheme)
}

/**
 * Return the duration multiplier for living preset animations.
 * Higher values slow animations down; lower values make them livelier.
 */
export function getMotionDurationMultiplier(speed?: PresetMotionSpeed): number {
  switch (speed) {
    case 'calm':
      return 1.65
    case 'lively':
      return 0.58
    case 'gentle':
    default:
      return 1
  }
}

/**
 * Pick a fresh artistic world + palette pairing from the 4 studio worlds,
 * avoiding an immediate repeat of the current combination.
 */
export function pickRandomAtmosphere(
  currentPreset?: BackgroundPreset,
  currentPalette?: PresetPaletteId,
  rng: () => number = Math.random,
): {
  readonly preset: StudioAtmospherePreset
  readonly presetPalette: PresetPaletteId
} {
  const normalizedCurrent = currentPreset ? resolveStudioPreset(currentPreset) : undefined
  const candidates: Array<{ preset: StudioAtmospherePreset; presetPalette: PresetPaletteId }> = []
  for (const preset of STUDIO_ATMOSPHERE_PRESETS) {
    for (const presetPalette of CYCLABLE_PALETTE_IDS) {
      if (preset === normalizedCurrent && presetPalette === currentPalette) continue
      candidates.push({ preset, presetPalette })
    }
  }
  const idx = Math.floor(clampUnit(rng(), 0, 0.999999) * candidates.length)
  return (
    candidates[idx] ?? {
      preset: 'caustics',
      presetPalette: 'ocean',
    }
  )
}

/**
 * Resolve the ordered playlist IDs for a slideshow config and currently available local library IDs.
 * Defaults `preset` slideshows to the 4 distinct `STUDIO_ATMOSPHERE_PRESETS`.
 */
export function resolveSlideshowPlaylist(
  slideshow: WallpaperSlideshowConfig,
  availableLocalIds: readonly string[],
): string[] {
  let allowedPool: readonly string[]
  let defaultPool: readonly string[]
  switch (slideshow.source) {
    case 'curated':
      allowedPool = BUILTIN_WALLPAPER_IDS
      defaultPool = BUILTIN_WALLPAPER_IDS
      break
    case 'preset':
      allowedPool = [...ALL_VALID_PRESETS]
      defaultPool = STUDIO_ATMOSPHERE_PRESETS
      break
    case 'local':
      allowedPool = availableLocalIds
      defaultPool = availableLocalIds
      break
  }

  if (!slideshow.selectedIds || slideshow.selectedIds.length === 0) {
    return [...defaultPool]
  }
  const allowed = new Set(allowedPool)
  const filtered: string[] = []
  const seen = new Set<string>()
  for (const id of slideshow.selectedIds) {
    if (allowed.has(id) && !seen.has(id)) {
      seen.add(id)
      filtered.push(id)
    }
  }
  return filtered.length > 0 ? filtered : [...defaultPool]
}

/**
 * Generate a Fisher-Yates shuffled index order `0 .. length - 1`.
 * When `length > 1` and `avoidFirstIndex` is valid, swaps index 0 so the first
 * item of the new cycle never immediately repeats the previous item.
 */
export function createShuffledOrder(
  length: number,
  avoidFirstIndex?: number,
  rng: () => number = Math.random,
): number[] {
  const n = Math.max(0, Math.floor(length))
  const indices: number[] = []
  for (let i = 0; i < n; i += 1) {
    indices.push(i)
  }
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(clampUnit(rng(), 0, 0.999999) * (i + 1))
    const tmp = indices[i]!
    indices[i] = indices[j]!
    indices[j] = tmp
  }
  if (
    n > 1 &&
    avoidFirstIndex !== undefined &&
    Number.isInteger(avoidFirstIndex) &&
    indices[0] === avoidFirstIndex
  ) {
    const swapIdx = 1 + Math.floor(clampUnit(rng(), 0, 0.999999) * (n - 1))
    const tmp = indices[0]!
    indices[0] = indices[swapIdx]!
    indices[swapIdx] = tmp
  }
  return indices
}

export interface AdvanceSlideshowInput {
  readonly playlistLength: number
  readonly currentIndex: number
  readonly order: 'sequential' | 'shuffle'
  readonly shuffleQueue: readonly number[]
  readonly shuffleCursor: number
  readonly rng?: () => number
}

export interface AdvanceSlideshowResult {
  readonly nextIndex: number
  readonly shuffleQueue: readonly number[]
  readonly shuffleCursor: number
}

/**
 * Compute the next slideshow slide index deterministically without immediate
 * repeats in shuffle mode.
 */
export function advanceSlideshowStep(input: AdvanceSlideshowInput): AdvanceSlideshowResult {
  const { playlistLength, currentIndex, order, rng = Math.random } = input
  if (playlistLength <= 1) {
    return {
      nextIndex: 0,
      shuffleQueue: playlistLength === 1 ? [0] : [],
      shuffleCursor: 0,
    }
  }

  const safeCurrent = ((Math.floor(currentIndex) % playlistLength) + playlistLength) % playlistLength

  if (order === 'sequential') {
    return {
      nextIndex: (safeCurrent + 1) % playlistLength,
      shuffleQueue: input.shuffleQueue,
      shuffleCursor: input.shuffleCursor,
    }
  }

  let queue = input.shuffleQueue.filter((i) => Number.isInteger(i) && i >= 0 && i < playlistLength)
  let cursor = input.shuffleCursor + 1
  if (queue.length !== playlistLength || cursor >= queue.length) {
    queue = createShuffledOrder(playlistLength, safeCurrent, rng)
    cursor = 0
  }
  let nextIndex = queue[cursor]!
  if (nextIndex === safeCurrent) {
    cursor = (cursor + 1) % queue.length
    nextIndex = queue[cursor]!
  }
  return {
    nextIndex,
    shuffleQueue: queue,
    shuffleCursor: cursor,
  }
}
