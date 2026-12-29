/**
 * Built-in 10-swatch iPadOS squircle gradient palette, deterministic FNV-1a
 * hashing, custom symbol presets, hue extraction, and per-item override lookup
 * for `dsh-my-desktop`.
 */

import { DEFAULT_ICON_TINT_HUE, type IconOverridesMap, type IconPaletteEntry } from './types.ts'

/**
 * Ten handcrafted Apple-style vertical micro-gradients with natural daylight
 * luminance falloff, soft luminous Dark Icon accents, and subtle inner rims.
 */
export const ICON_PALETTE: readonly IconPaletteEntry[] = [
  {
    id: 'indigo',
    labelZh: '靛蓝',
    labelEn: 'Indigo',
    gradient: 'linear-gradient(180deg, #6373f5 0%, #4856db 100%)',
    accent: '#5564e8',
    darkAccent: '#8fa2ff',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'amber',
    labelZh: '琥珀橙',
    labelEn: 'Amber',
    gradient: 'linear-gradient(180deg, #f7a343 0%, #e07b20 100%)',
    accent: '#eb8f31',
    darkAccent: '#ffb969',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'emerald',
    labelZh: '翡翠绿',
    labelEn: 'Emerald',
    gradient: 'linear-gradient(180deg, #3ec78e 0%, #20a16b 100%)',
    accent: '#2eb47c',
    darkAccent: '#5ee8ad',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'coral',
    labelZh: '珊瑚红',
    labelEn: 'Coral',
    gradient: 'linear-gradient(180deg, #f46b66 0%, #db484a 100%)',
    accent: '#e75958',
    darkAccent: '#ff8a86',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'ocean-teal',
    labelZh: '深海青',
    labelEn: 'Ocean Teal',
    gradient: 'linear-gradient(180deg, #38b4cc 0%, #1d8ea8 100%)',
    accent: '#2aa1ba',
    darkAccent: '#67dbf2',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'violet',
    labelZh: '紫罗兰',
    labelEn: 'Violet',
    gradient: 'linear-gradient(180deg, #9a72f2 0%, #784ed8 100%)',
    accent: '#8960e5',
    darkAccent: '#be9eff',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'rose',
    labelZh: '玫瑰粉',
    labelEn: 'Rose',
    gradient: 'linear-gradient(180deg, #ef6ba3 0%, #d44682 100%)',
    accent: '#e25892',
    darkAccent: '#ff8fc0',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'graphite',
    labelZh: '石墨灰',
    labelEn: 'Graphite',
    gradient: 'linear-gradient(180deg, #68707d 0%, #4a515d 100%)',
    accent: '#59606d',
    darkAccent: '#c4cdd9',
    rim: 'rgba(255, 255, 255, 0.20)',
  },
  {
    id: 'warm-gold',
    labelZh: '暖金',
    labelEn: 'Warm Gold',
    gradient: 'linear-gradient(180deg, #e9bf4e 0%, #cf9a24 100%)',
    accent: '#dcac39',
    darkAccent: '#ffd975',
    rim: 'rgba(255, 255, 255, 0.24)',
  },
  {
    id: 'turquoise',
    labelZh: '松石蓝',
    labelEn: 'Turquoise',
    gradient: 'linear-gradient(180deg, #45c7ba 0%, #25a399 100%)',
    accent: '#35b5aa',
    darkAccent: '#69e8dc',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
] as const

/** Prefix used in `IconOverride.customSymbol` to identify built-in vector glyphs. */
export const ICON_GLYPH_PREFIX = 'glyph:' as const

/** Curated minimalist vector symbols for plugins without custom artwork. */
export const ICON_GLYPH_PRESETS = [
  { id: 'terminal', labelZh: '终端', labelEn: 'Terminal' },
  { id: 'planet', labelZh: '星球', labelEn: 'Planet' },
  { id: 'book', labelZh: '书本', labelEn: 'Book' },
  { id: 'sparkles', labelZh: '火花', labelEn: 'Sparkles' },
  { id: 'gauge', labelZh: '仪表盘', labelEn: 'Gauge' },
  { id: 'bolt', labelZh: '闪电', labelEn: 'Bolt' },
  { id: 'compass', labelZh: '指南针', labelEn: 'Compass' },
  { id: 'layers', labelZh: '图层', labelEn: 'Layers' },
  { id: 'cpu', labelZh: '芯片', labelEn: 'Chip' },
  { id: 'palette', labelZh: '调色盘', labelEn: 'Palette' },
  { id: 'music', labelZh: '音乐', labelEn: 'Music' },
  { id: 'shield', labelZh: '盾牌', labelEn: 'Shield' },
] as const

export type IconGlyphId = (typeof ICON_GLYPH_PRESETS)[number]['id']

/** Surface target category for luminance-preserving OKLCH tint duotone filters. */
export type TintDuotoneKind = 'glyph' | 'img' | 'emoji'

/** CSS custom property pair published for the active icon tint hue. */
export interface IconTintStyleVars {
  readonly '--lp-icon-tint-hue': string
  readonly '--lp-icon-tint-oklch-hue': string
}

const REC709_R = 0.2126
const REC709_G = 0.7152
const REC709_B = 0.0722

type DuotoneEndpoints = readonly [readonly [number, number], readonly [number, number]]

const TINT_DUOTONE_ENDPOINTS: Readonly<
  Record<TintDuotoneKind, Readonly<Record<'light' | 'dark', DuotoneEndpoints>>>
> = {
  glyph: {
    light: [
      [0.28, 0.155],
      [0.97, 0.02],
    ],
    dark: [
      [0.32, 0.14],
      [0.98, 0.035],
    ],
  },
  img: {
    light: [
      [0.46, 0.145],
      [0.98, 0.02],
    ],
    dark: [
      [0.16, 0.12],
      [0.92, 0.045],
    ],
  },
  emoji: {
    light: [
      [0.3, 0.11],
      [0.95, 0.03],
    ],
    dark: [
      [0.28, 0.12],
      [0.96, 0.035],
    ],
  },
}

const ICON_GLYPH_ID_SET: ReadonlySet<string> = new Set(ICON_GLYPH_PRESETS.map((g) => g.id))

/** Curated high-craft Emoji quick picks for single-icon customization. */
export const ICON_EMOJI_PRESETS = [
  '🚀',
  '🪐',
  '✨',
  '⚡',
  '📚',
  '🧠',
  '🎛️',
  '🎨',
  '🎵',
  '🔬',
  '🌿',
  '💎',
] as const

const PALETTE_BY_ID: ReadonlyMap<string, IconPaletteEntry> = new Map(
  ICON_PALETTE.map((entry) => [entry.id, entry]),
)

const FNV1A_OFFSET_BASIS = 0x811c9dc5
const FNV1A_PRIME = 0x01000193

/**
 * Compute an unsigned 32-bit FNV-1a hash of a UTF-16 string.
 *
 * @param input - String key (typically a stable `itemId`).
 * @returns Deterministic unsigned 32-bit integer hash (`0 .. 0xffffffff`).
 */
export function fnv1aHash(input: string): number {
  let hash = FNV1A_OFFSET_BASIS
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, FNV1A_PRIME) >>> 0
  }
  return hash >>> 0
}

/**
 * Sanitize an icon tint hue angle into an integer within `[0, 360]`.
 *
 * @param value - Untrusted numeric hue candidate.
 * @returns Normalized integer degree (`0 .. 360`), defaulting to `DEFAULT_ICON_TINT_HUE`.
 */
export function sanitizeIconTintHue(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_ICON_TINT_HUE
  }
  const rounded = Math.round(value)
  if (rounded < 0) return ((rounded % 360) + 360) % 360
  if (rounded > 360) return rounded % 360
  return rounded
}

/**
 * Extract the HSL hue angle (`0 .. 359`) from a 3- or 6-digit hex color string
 * (such as `--lp-wallpaper-accent` / `wallpaperAnalysis.dominantAccent`).
 * Returns `null` when the input is malformed or achromatic (zero chroma).
 *
 * @param hex - CSS hex color string (`#rrggbb` or `#rgb`).
 * @returns Integer hue angle in degrees, or `null` when unavailable/gray.
 */
export function hexToHue(hex: string | null | undefined): number | null {
  if (typeof hex !== 'string') return null
  const clean = hex.trim().replace(/^#/, '')
  let rByte: number
  let gByte: number
  let bByte: number
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    rByte = Number.parseInt(clean.slice(0, 2), 16)
    gByte = Number.parseInt(clean.slice(2, 4), 16)
    bByte = Number.parseInt(clean.slice(4, 6), 16)
  } else if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    rByte = Number.parseInt(clean[0]! + clean[0]!, 16)
    gByte = Number.parseInt(clean[1]! + clean[1]!, 16)
    bByte = Number.parseInt(clean[2]! + clean[2]!, 16)
  } else {
    return null
  }
  const r = rByte / 255
  const g = gByte / 255
  const b = bByte / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const delta = max - min
  if (delta < 1e-4) return null
  let hue: number
  if (max === r) {
    hue = ((g - b) / delta) % 6
  } else if (max === g) {
    hue = (b - r) / delta + 2
  } else {
    hue = (r - g) / delta + 4
  }
  const deg = Math.round(hue * 60)
  return ((deg % 360) + 360) % 360
}

/**
 * Parse a `customSymbol` override into either a validated vector glyph ID or
 * a trimmed emoji/text symbol.
 */
export function parseCustomSymbol(
  symbol: string | undefined,
):
  | { readonly kind: 'glyph'; readonly glyphId: IconGlyphId }
  | { readonly kind: 'emoji'; readonly text: string }
  | null {
  if (typeof symbol !== 'string') return null
  const trimmed = symbol.trim()
  if (trimmed.length === 0) return null
  if (trimmed.startsWith(ICON_GLYPH_PREFIX)) {
    const id = trimmed.slice(ICON_GLYPH_PREFIX.length)
    return ICON_GLYPH_ID_SET.has(id) ? { kind: 'glyph', glyphId: id as IconGlyphId } : null
  }
  return { kind: 'emoji', text: trimmed }
}

/**
 * Resolve the effective custom symbol override for an app, if configured.
 */
export function resolveIconCustomSymbol(
  itemId: string,
  overrides?: IconOverridesMap,
): ReturnType<typeof parseCustomSymbol> {
  return parseCustomSymbol(overrides?.[itemId]?.customSymbol)
}

/**
 * Look up a built-in palette swatch by ID.
 *
 * @param paletteId - Swatch ID (e.g. `'indigo'`, `'ocean-teal'`).
 * @returns Matching `IconPaletteEntry`, or `undefined` if unknown.
 */
export function getPaletteById(paletteId: string | undefined): IconPaletteEntry | undefined {
  if (!paletteId) return undefined
  return PALETTE_BY_ID.get(paletteId)
}

/**
 * Deterministically map an `itemId` to one of the 10 built-in icon palettes via
 * FNV-1a hashing.
 *
 * @param itemId - Stable app item ID.
 * @returns Deterministic `IconPaletteEntry`.
 */
export function getDefaultPaletteForItem(itemId: string): IconPaletteEntry {
  const index = fnv1aHash(itemId) % ICON_PALETTE.length
  return ICON_PALETTE[index] ?? ICON_PALETTE[0]!
}

/**
 * Resolve the effective icon palette for an app, honoring a valid user override
 * when present and otherwise falling back to the deterministic FNV-1a swatch.
 *
 * @param itemId - Stable app item ID.
 * @param overrides - Optional per-app override map.
 * @returns Effective `IconPaletteEntry`.
 */
export function resolveIconPalette(
  itemId: string,
  overrides?: IconOverridesMap,
): IconPaletteEntry {
  const overridePaletteId = overrides?.[itemId]?.paletteId
  const matched = getPaletteById(overridePaletteId)
  return matched ?? getDefaultPaletteForItem(itemId)
}

/**
 * Resolve the effective display label for an app, honoring a non-empty trimmed
 * `customTitle` override when present.
 *
 * @param itemId - Stable app item ID.
 * @param defaultTitle - Localized fallback app title.
 * @param overrides - Optional per-app override map.
 * @returns Effective display title.
 */
export function resolveIconDisplayTitle(
  itemId: string,
  defaultTitle: string,
  overrides?: IconOverridesMap,
): string {
  const customTitle = overrides?.[itemId]?.customTitle?.trim()
  return customTitle && customTitle.length > 0 ? customTitle : defaultTitle
}

function clamp01(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0
  if (value >= 1) return 1
  return value
}

function hslToSrgb(hDeg: number, s: number, l: number): readonly [number, number, number] {
  const h = ((hDeg % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2

  let r1 = 0
  let g1 = 0
  let b1 = 0
  if (h < 60) {
    r1 = c
    g1 = x
  } else if (h < 120) {
    r1 = x
    g1 = c
  } else if (h < 180) {
    g1 = c
    b1 = x
  } else if (h < 240) {
    g1 = x
    b1 = c
  } else if (h < 300) {
    r1 = x
    b1 = c
  } else {
    r1 = c
    b1 = x
  }

  return [clamp01(r1 + m), clamp01(g1 + m), clamp01(b1 + m)]
}

function srgbToLinear(channel: number): number {
  const c = clamp01(channel)
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

function linearToSrgb(channel: number): number {
  if (!Number.isFinite(channel) || channel <= 0) return 0
  if (channel >= 1) return 1
  return clamp01(
    channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055,
  )
}

function formatMatrixValue(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 1_000_000) / 1_000_000
  return rounded === 0 ? '0' : rounded.toFixed(6)
}

/**
 * Convert a legacy HSL tint hue (`appearance.iconTintHue`, 0-360) into its
 * perceptually corresponding OKLCH hue angle in `[0, 360)` rounded to 1 decimal
 * place, using `hsl(h, 82%, 56%)` as the canonical reference chroma/lightness.
 *
 * @param hslHue - Untrusted HSL hue angle in degrees.
 * @returns OKLCH hue angle in `[0, 360)` (`360` wraps to `0`).
 */
export function hslHueToOklchHue(hslHue: number): number {
  const safeHsl = sanitizeIconTintHue(hslHue)
  const [rSrgb, gSrgb, bSrgb] = hslToSrgb(safeHsl, 0.82, 0.56)
  const r = srgbToLinear(rSrgb)
  const g = srgbToLinear(gSrgb)
  const b = srgbToLinear(bSrgb)

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b

  const l_ = Math.cbrt(l)
  const m_ = Math.cbrt(m)
  const s_ = Math.cbrt(s)

  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const bLab = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_

  const rawDeg = (Math.atan2(bLab, a) * 180) / Math.PI
  const normalized = ((rawDeg % 360) + 360) % 360
  const rounded = Math.round(normalized * 10) / 10
  return rounded >= 360 || rounded === 0 ? 0 : rounded
}

/**
 * Convert an OKLCH color `(l, c, hDeg)` to gamma-encoded sRGB `[r, g, b]`
 * strictly clamped to `[0, 1]`.
 *
 * @param l - OKLab perceptual lightness (`0 .. 1`).
 * @param c - OKLCH chroma (`>= 0`).
 * @param hDeg - OKLCH hue angle in degrees.
 * @returns Clamped sRGB tuple in `[0, 1]`.
 */
export function oklchToSrgb(
  l: number,
  c: number,
  hDeg: number,
): readonly [number, number, number] {
  const safeL = Number.isFinite(l) ? l : 0
  const safeC = Number.isFinite(c) ? Math.max(0, c) : 0
  const safeH = Number.isFinite(hDeg) ? hDeg : 0
  const hRad = (safeH * Math.PI) / 180

  const a = safeC * Math.cos(hRad)
  const b = safeC * Math.sin(hRad)

  const l_ = safeL + 0.3963377774 * a + 0.2158037573 * b
  const m_ = safeL - 0.1055613458 * a - 0.0638541728 * b
  const s_ = safeL - 0.0894841775 * a - 1.291485548 * b

  const l3 = l_ * l_ * l_
  const m3 = m_ * m_ * m_
  const s3 = s_ * s_ * s_

  const rLin = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3

  return [linearToSrgb(rLin), linearToSrgb(gLin), linearToSrgb(bLin)]
}

/**
 * Build a 20-number whitespace-separated SVG `<feColorMatrix>` (4x5) string
 * mapping Rec. 709 luminance onto an OKLCH duotone ramp between tuned dark and
 * highlight endpoints.
 *
 * The 4th (alpha) row is always `0 0 0 0 1` so downstream
 * `<feComposite operator="in" in2="SourceAlpha" />` restores original source
 * alpha without squaring semi-transparent SVG strokes or fills.
 *
 * @param oklchHue - Target OKLCH hue angle in degrees.
 * @param tone - Resolved desktop surface glass tone (`'light' | 'dark'`).
 * @param kind - Icon artwork category (`'glyph' | 'img' | 'emoji'`).
 * @returns 20-number matrix string for `feColorMatrix.values`.
 */
export function buildTintDuotoneMatrix(
  oklchHue: number,
  tone: 'light' | 'dark',
  kind: TintDuotoneKind,
): string {
  const safeHue = Number.isFinite(oklchHue) ? ((oklchHue % 360) + 360) % 360 : 0
  const [[l0, ch0], [l1, ch1]] = TINT_DUOTONE_ENDPOINTS[kind][tone]
  const [r0, g0, b0] = oklchToSrgb(l0, ch0, safeHue)
  const [r1, g1, b1] = oklchToSrgb(l1, ch1, safeHue)

  const dr = r1 - r0
  const dg = g1 - g0
  const db = b1 - b0

  const rowR = [REC709_R * dr, REC709_G * dr, REC709_B * dr, 0, r0]
    .map(formatMatrixValue)
    .join(' ')
  const rowG = [REC709_R * dg, REC709_G * dg, REC709_B * dg, 0, g0]
    .map(formatMatrixValue)
    .join(' ')
  const rowB = [REC709_R * db, REC709_G * db, REC709_B * db, 0, b0]
    .map(formatMatrixValue)
    .join(' ')

  return `${rowR} ${rowG} ${rowB} 0 0 0 0 1`
}

const CLEAR_GLASS_ENDPOINTS: Readonly<
  Record<TintDuotoneKind, Readonly<Record<'light' | 'dark', readonly [number, number]>>>
> = {
  glyph: {
    light: [0.06, 0.98],
    dark: [0.58, 1.0],
  },
  img: {
    light: [0.08, 0.98],
    dark: [0.16, 1.0],
  },
  emoji: {
    light: [0.14, 0.98],
    dark: [0.22, 1.0],
  },
}

/**
 * Build a strictly achromatic (`R === G === B`) 20-number SVG `<feColorMatrix>`
 * (4x5) string mapping Rec. 709 luminance onto a high-contrast neutral crystal
 * ramp with zero hue tint.
 *
 * The 4th (alpha) row is always `0 0 0 0 1` so downstream
 * `<feComposite operator="in" in2="SourceAlpha" />` restores exact original
 * source alpha without squaring semi-transparent SVG strokes or fills.
 *
 * @param tone - Resolved desktop surface glass tone (`'light' | 'dark'`).
 * @param kind - Icon artwork category (`'glyph' | 'img' | 'emoji'`).
 * @returns 20-number matrix string for `feColorMatrix.values`.
 */
export function buildClearGlassMatrix(
  tone: 'light' | 'dark',
  kind: TintDuotoneKind,
): string {
  const [c0, c1] = CLEAR_GLASS_ENDPOINTS[kind][tone]
  const delta = c1 - c0
  const row = [REC709_R * delta, REC709_G * delta, REC709_B * delta, 0, c0]
    .map(formatMatrixValue)
    .join(' ')
  return `${row} ${row} ${row} 0 0 0 0 1`
}

/**
 * Build the CSS custom properties publishing both the legacy HSL hue and its
 * perceptually derived OKLCH hue for icon tint styling.
 *
 * @param hslHue - Legacy HSL hue angle (`0 .. 360`).
 * @returns Style variable map ready for inline binding.
 */
export function buildIconTintStyleVars(hslHue: number): IconTintStyleVars {
  const safeHsl = sanitizeIconTintHue(hslHue)
  return {
    '--lp-icon-tint-hue': String(safeHsl),
    '--lp-icon-tint-oklch-hue': String(hslHueToOklchHue(safeHsl)),
  }
}
