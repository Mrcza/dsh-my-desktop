/**
 * Built-in 10-swatch iPadOS squircle gradient palette, deterministic FNV-1a
 * hashing, and per-item override lookup for `@local/dsh-my-desktop`.
 */

import type { IconOverridesMap, IconPaletteEntry } from './types.ts'

/**
 * Ten handcrafted iPadOS multi-stop gradients with luminous accents and subtle
 * specular inner rims.
 */
export const ICON_PALETTE: readonly IconPaletteEntry[] = [
  {
    id: 'indigo',
    labelZh: '靛蓝',
    labelEn: 'Indigo',
    gradient: 'linear-gradient(145deg, #6378ff 0%, #4854e8 52%, #2f35b8 100%)',
    accent: '#4f5ef0',
    rim: 'rgba(189, 200, 255, 0.42)',
  },
  {
    id: 'amber',
    labelZh: '琥珀橙',
    labelEn: 'Amber',
    gradient: 'linear-gradient(145deg, #ffb443 0%, #f5821f 54%, #d4550c 100%)',
    accent: '#f5821f',
    rim: 'rgba(255, 224, 173, 0.45)',
  },
  {
    id: 'emerald',
    labelZh: '翡翠绿',
    labelEn: 'Emerald',
    gradient: 'linear-gradient(145deg, #34d399 0%, #10b981 52%, #05835c 100%)',
    accent: '#10b981',
    rim: 'rgba(167, 243, 208, 0.42)',
  },
  {
    id: 'coral',
    labelZh: '珊瑚红',
    labelEn: 'Coral',
    gradient: 'linear-gradient(145deg, #ff7b72 0%, #f24b53 54%, #c7283b 100%)',
    accent: '#f24b53',
    rim: 'rgba(255, 198, 194, 0.44)',
  },
  {
    id: 'ocean-teal',
    labelZh: '深海青',
    labelEn: 'Ocean Teal',
    gradient: 'linear-gradient(145deg, #2ec7d6 0%, #0e94b4 54%, #0a6385 100%)',
    accent: '#0e94b4',
    rim: 'rgba(174, 238, 247, 0.42)',
  },
  {
    id: 'violet',
    labelZh: '紫罗兰',
    labelEn: 'Violet',
    gradient: 'linear-gradient(145deg, #a774ff 0%, #7d48eb 54%, #5725bf 100%)',
    accent: '#7d48eb',
    rim: 'rgba(219, 198, 255, 0.44)',
  },
  {
    id: 'rose',
    labelZh: '玫瑰粉',
    labelEn: 'Rose',
    gradient: 'linear-gradient(145deg, #ff75b5 0%, #e83e8c 54%, #b81d66 100%)',
    accent: '#e83e8c',
    rim: 'rgba(255, 201, 227, 0.44)',
  },
  {
    id: 'graphite',
    labelZh: '石墨灰',
    labelEn: 'Graphite',
    gradient: 'linear-gradient(145deg, #747d8c 0%, #4b5262 54%, #2c313c 100%)',
    accent: '#4b5262',
    rim: 'rgba(214, 220, 232, 0.36)',
  },
  {
    id: 'warm-gold',
    labelZh: '暖金',
    labelEn: 'Warm Gold',
    gradient: 'linear-gradient(145deg, #f7d154 0%, #dca01a 54%, #a86f08 100%)',
    accent: '#dca01a',
    rim: 'rgba(255, 240, 184, 0.48)',
  },
  {
    id: 'turquoise',
    labelZh: '松石蓝',
    labelEn: 'Turquoise',
    gradient: 'linear-gradient(145deg, #43d9c8 0%, #18b0a8 54%, #0d7d7d 100%)',
    accent: '#18b0a8',
    rim: 'rgba(181, 245, 238, 0.44)',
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
