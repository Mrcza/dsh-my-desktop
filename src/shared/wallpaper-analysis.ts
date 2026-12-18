/**
 * Pure pixel-level wallpaper luminance sensing and dominant accent extraction
 * for `@local/dsh-my-desktop`.
 *
 * Designed to run on a 32×32 offscreen Canvas RGBA buffer in the browser while
 * remaining 100% pure and unit-testable in Node without DOM dependencies.
 */

export type WallpaperTone = 'light-photo' | 'dark-photo'

export interface WallpaperAnalysis {
  /** Average perceived luminance (0..1) across the entire sampled image. */
  readonly overallLuminance: number
  /** Average perceived luminance (0..1) across the mid-to-lower region (y >= 45%). */
  readonly lowerLuminance: number
  /** Average perceived luminance (0..1) across the top chrome strip (y < 25%). */
  readonly topLuminance: number
  /** Adaptive tone classification driving vignette and contrast protection. */
  readonly tone: WallpaperTone
  /** Softly balanced dominant accent hex (`#rrggbb`), or `null` for monochrome photos. */
  readonly dominantAccent: string | null
}

/** Offscreen Canvas dimension used for fast, deterministic wallpaper sampling. */
export const WALLPAPER_SAMPLE_SIZE = 32

/** Scrim opacity below which light-photo adaptive contrast protection activates. */
export const LIGHT_PHOTO_LOW_SCRIM_THRESHOLD = 0.24

const LOWER_REGION_START_RATIO = 0.45
const TOP_REGION_END_RATIO = 0.25
const LIGHT_LOWER_THRESHOLD = 0.56
const LIGHT_OVERALL_THRESHOLD = 0.58

const HUE_BUCKETS = 12
const MIN_ACCENT_SATURATION = 0.22
const MIN_ACCENT_LIGHTNESS = 0.16
const MAX_ACCENT_LIGHTNESS = 0.88

function clamp01(value: number): number {
  if (value <= 0) return 0
  if (value >= 1) return 1
  return value
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  const l = (max + min) / 2

  if (delta === 0) return [0, 0, l]

  const s = delta / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (max === rn) {
    h = ((gn - bn) / delta) % 6
  } else if (max === gn) {
    h = (bn - rn) / delta + 2
  } else {
    h = (rn - gn) / delta + 4
  }
  h *= 60
  if (h < 0) h += 360
  return [h, clamp01(s), clamp01(l)]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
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

  return [
    Math.round(clamp01(r1 + m) * 255),
    Math.round(clamp01(g1 + m) * 255),
    Math.round(clamp01(b1 + m) * 255),
  ]
}

function toHexByte(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0')
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`
}

interface HueBucket {
  weight: number
  count: number
  rSum: number
  gSum: number
  bSum: number
}

/**
 * Sample an RGBA pixel buffer (typically 32×32) to determine overall/regional
 * perceptual luminance, `'light-photo'` vs `'dark-photo'` tone, and a softly
 * balanced dominant accent color for `--lp-wallpaper-accent`.
 */
export function analyzeWallpaperPixels(
  rgba: Uint8ClampedArray | readonly number[],
  width: number,
  height: number,
): WallpaperAnalysis {
  const safeW = Math.max(0, Math.floor(width))
  const safeH = Math.max(0, Math.floor(height))
  const pixelCount = Math.min(safeW * safeH, Math.floor(rgba.length / 4))

  if (pixelCount === 0) {
    return {
      overallLuminance: 0.5,
      lowerLuminance: 0.5,
      topLuminance: 0.5,
      tone: 'dark-photo',
      dominantAccent: null,
    }
  }

  const lowerStartRow = Math.floor(safeH * LOWER_REGION_START_RATIO)
  const topEndRow = Math.max(1, Math.ceil(safeH * TOP_REGION_END_RATIO))

  let totalLum = 0
  let totalCount = 0
  let lowerLum = 0
  let lowerCount = 0
  let topLum = 0
  let topCount = 0

  const buckets: HueBucket[] = Array.from({ length: HUE_BUCKETS }, () => ({
    weight: 0,
    count: 0,
    rSum: 0,
    gSum: 0,
    bSum: 0,
  }))

  for (let idx = 0; idx < pixelCount; idx += 1) {
    const offset = idx * 4
    const a = rgba[offset + 3] ?? 255
    if (a < 16) continue

    const r = rgba[offset] ?? 0
    const g = rgba[offset + 1] ?? 0
    const b = rgba[offset + 2] ?? 0

    // Rec. 709 perceived luma in [0, 1]
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    const row = Math.floor(idx / safeW)

    totalLum += lum
    totalCount += 1

    if (row >= lowerStartRow) {
      lowerLum += lum
      lowerCount += 1
    }
    if (row < topEndRow) {
      topLum += lum
      topCount += 1
    }

    const [h, s, l] = rgbToHsl(r, g, b)
    if (s >= MIN_ACCENT_SATURATION && l >= MIN_ACCENT_LIGHTNESS && l <= MAX_ACCENT_LIGHTNESS) {
      const bucketIndex = Math.floor(h / (360 / HUE_BUCKETS)) % HUE_BUCKETS
      const bucket = buckets[bucketIndex]
      if (bucket) {
        const w = s * (1 - Math.abs(l - 0.5) * 0.9)
        bucket.weight += w
        bucket.count += 1
        bucket.rSum += r * w
        bucket.gSum += g * w
        bucket.bSum += b * w
      }
    }
  }

  if (totalCount === 0) {
    return {
      overallLuminance: 0.5,
      lowerLuminance: 0.5,
      topLuminance: 0.5,
      tone: 'dark-photo',
      dominantAccent: null,
    }
  }

  const overallLuminance = Math.round((totalLum / totalCount) * 1000) / 1000
  const lowerLuminance =
    lowerCount > 0 ? Math.round((lowerLum / lowerCount) * 1000) / 1000 : overallLuminance
  const topLuminance =
    topCount > 0 ? Math.round((topLum / topCount) * 1000) / 1000 : overallLuminance

  const tone: WallpaperTone =
    lowerLuminance >= LIGHT_LOWER_THRESHOLD || overallLuminance >= LIGHT_OVERALL_THRESHOLD
      ? 'light-photo'
      : 'dark-photo'

  let bestBucket: HueBucket | null = null
  for (const bucket of buckets) {
    if (bucket.weight > (bestBucket?.weight ?? 0)) {
      bestBucket = bucket
    }
  }

  const minQualifyingPixels = Math.max(4, Math.floor(totalCount * 0.02))
  let dominantAccent: string | null = null
  if (bestBucket && bestBucket.count >= minQualifyingPixels && bestBucket.weight > 0) {
    const avgR = bestBucket.rSum / bestBucket.weight
    const avgG = bestBucket.gSum / bestBucket.weight
    const avgB = bestBucket.bSum / bestBucket.weight
    const [h, s, l] = rgbToHsl(avgR, avgG, avgB)
    // Softly balance saturation and lightness so the extracted accent stays tasteful.
    const balancedS = Math.max(0.38, Math.min(0.76, s))
    const balancedL = Math.max(0.42, Math.min(0.58, l))
    const [outR, outG, outB] = hslToRgb(h, balancedS, balancedL)
    dominantAccent = rgbToHex(outR, outG, outB)
  }

  return {
    overallLuminance,
    lowerLuminance,
    topLuminance,
    tone,
    dominantAccent,
  }
}
