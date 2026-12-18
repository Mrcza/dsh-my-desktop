/**
 * Built-in 10-swatch iPadOS squircle gradient palette, deterministic FNV-1a
 * hashing, and per-item override lookup for `@local/dsh-my-desktop`.
 */

import type { IconOverridesMap, IconPaletteEntry } from './types.ts'

/**
 * Ten handcrafted Apple-style vertical micro-gradients with natural daylight
 * luminance falloff and subtle translucent inner rims.
 */
export const ICON_PALETTE: readonly IconPaletteEntry[] = [
  {
    id: 'indigo',
    labelZh: '靛蓝',
    labelEn: 'Indigo',
    gradient: 'linear-gradient(180deg, #6373f5 0%, #4856db 100%)',
    accent: '#5564e8',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'amber',
    labelZh: '琥珀橙',
    labelEn: 'Amber',
    gradient: 'linear-gradient(180deg, #f7a343 0%, #e07b20 100%)',
    accent: '#eb8f31',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'emerald',
    labelZh: '翡翠绿',
    labelEn: 'Emerald',
    gradient: 'linear-gradient(180deg, #3ec78e 0%, #20a16b 100%)',
    accent: '#2eb47c',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'coral',
    labelZh: '珊瑚红',
    labelEn: 'Coral',
    gradient: 'linear-gradient(180deg, #f46b66 0%, #db484a 100%)',
    accent: '#e75958',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'ocean-teal',
    labelZh: '深海青',
    labelEn: 'Ocean Teal',
    gradient: 'linear-gradient(180deg, #38b4cc 0%, #1d8ea8 100%)',
    accent: '#2aa1ba',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'violet',
    labelZh: '紫罗兰',
    labelEn: 'Violet',
    gradient: 'linear-gradient(180deg, #9a72f2 0%, #784ed8 100%)',
    accent: '#8960e5',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'rose',
    labelZh: '玫瑰粉',
    labelEn: 'Rose',
    gradient: 'linear-gradient(180deg, #ef6ba3 0%, #d44682 100%)',
    accent: '#e25892',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
  {
    id: 'graphite',
    labelZh: '石墨灰',
    labelEn: 'Graphite',
    gradient: 'linear-gradient(180deg, #68707d 0%, #4a515d 100%)',
    accent: '#59606d',
    rim: 'rgba(255, 255, 255, 0.20)',
  },
  {
    id: 'warm-gold',
    labelZh: '暖金',
    labelEn: 'Warm Gold',
    gradient: 'linear-gradient(180deg, #e9bf4e 0%, #cf9a24 100%)',
    accent: '#dcac39',
    rim: 'rgba(255, 255, 255, 0.24)',
  },
  {
    id: 'turquoise',
    labelZh: '松石蓝',
    labelEn: 'Turquoise',
    gradient: 'linear-gradient(180deg, #45c7ba 0%, #25a399 100%)',
    accent: '#35b5aa',
    rim: 'rgba(255, 255, 255, 0.22)',
  },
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
