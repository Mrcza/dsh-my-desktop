/**
 * Built-in 10-swatch iPadOS squircle gradient palette, deterministic FNV-1a
 * hashing, custom symbol presets, hue extraction, and per-item override lookup
 * for `@local/dsh-my-desktop`.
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
