/**
 * Pure-JS deterministic optical refraction engine for Apple iOS 26 Crystal
 * Liquid Glass `tinted` icons.
 *
 * Generates a lossless RGBA PNG displacement map encoding a continuous-curvature
 * convex squircle bevel (`|x|^n + |y|^n <= 1`, `n = 4.6`) refracted via Snell's
 * Law (`IOR = 1.50`). Zero DOM/Canvas dependency so the map is deterministic,
 * memoized once per process, and directly unit-testable in Node.
 */

export const LIQUID_GLASS_MAP_SIZE = 128
export const LIQUID_GLASS_SQUIRCLE_EXPONENT = 4.6
export const LIQUID_GLASS_BEVEL_WIDTH = 0.26
export const LIQUID_GLASS_IOR = 1.5
export const LIQUID_GLASS_CORE_LENS_RATIO = 0.06
export const LIQUID_GLASS_BEVEL_SLOPE_SCALE = 1.85
export const LIQUID_GLASS_BEVEL_MAX_T = 0.82

export type LiquidGlassRefractionPresetId = 'crystal' | 'balanced' | 'hc' | 'preview'

export type LiquidGlassRefractionCssVar =
  | '--lp-tint-refract-crystal'
  | '--lp-tint-refract-balanced'
  | '--lp-tint-refract-hc'
  | '--lp-tint-refract-preview'

export interface LiquidGlassRefractionPreset {
  readonly id: LiquidGlassRefractionPresetId
  readonly filterSuffix:
    | 'refract-crystal'
    | 'refract-balanced'
    | 'refract-hc'
    | 'refract-preview'
  readonly cssVar: LiquidGlassRefractionCssVar
  /**
   * Peak displacement scale in `objectBoundingBox` units for
   * `<feDisplacementMap scale="..." />`.
   * Max pixel shift at the outer bevel edge is `0.5 * scale * boxSize`.
   */
  readonly scale: number
  /**
   * Relative RGB chromatic dispersion split around the green channel:
   * `R = scale * (1 + ratio)`, `G = scale`, `B = scale * (1 - ratio)`.
   */
  readonly dispersionRatio: number
  /**
   * Gaussian blur radius in `objectBoundingBox` units for
   * `<feGaussianBlur stdDeviation="..." />`.
   */
  readonly blurStdDev: number
  /** Gentle vibrancy boost for transmitted background light. */
  readonly saturation: number
}

/**
 * Optical filter presets matched to `GlassStylePreset` tiers plus the compact
 * Settings/Customize preview tile tier.
 */
export const LIQUID_GLASS_REFRACTION_PRESETS: readonly LiquidGlassRefractionPreset[] = [
  {
    id: 'crystal',
    filterSuffix: 'refract-crystal',
    cssVar: '--lp-tint-refract-crystal',
    scale: 0.25,
    dispersionRatio: 0.14,
    blurStdDev: 0.006,
    saturation: 1.24,
  },
  {
    id: 'balanced',
    filterSuffix: 'refract-balanced',
    cssVar: '--lp-tint-refract-balanced',
    scale: 0.2,
    dispersionRatio: 0.12,
    blurStdDev: 0.014,
    saturation: 1.22,
  },
  {
    id: 'hc',
    filterSuffix: 'refract-hc',
    cssVar: '--lp-tint-refract-hc',
    scale: 0.11,
    dispersionRatio: 0.07,
    blurStdDev: 0.056,
    saturation: 1.15,
  },
  {
    id: 'preview',
    filterSuffix: 'refract-preview',
    cssVar: '--lp-tint-refract-preview',
    scale: 0.28,
    dispersionRatio: 0.14,
    blurStdDev: 0.01,
    saturation: 1.26,
  },
] as const

export const LIQUID_GLASS_PREVIEW_PRESET: LiquidGlassRefractionPreset =
  LIQUID_GLASS_REFRACTION_PRESETS[3]!

export type LiquidGlassRefractionVars = Readonly<
  Record<LiquidGlassRefractionCssVar, string>
>

export interface DisplacementMapOptions {
  readonly size?: number
  readonly exponent?: number
  readonly bevelWidth?: number
  readonly ior?: number
  readonly coreLensRatio?: number
  readonly bevelSlopeScale?: number
}

export interface DisplacementMapBuffer {
  readonly width: number
  readonly height: number
  /** Tightly packed RGBA bytes (`width * height * 4`). */
  readonly rgba: Uint8Array
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  if (value <= min) return min
  if (value >= max) return max
  return value
}

/**
 * Compute Snell's Law lateral refraction magnitude for a ray entering glass
 * along `(0, 0, -1)` through a surface tilted at slope `slope`.
 */
function computeSnellDisplacement(slope: number, ior: number): number {
  if (slope <= 0 || ior <= 1) return 0
  const theta = Math.atan(slope)
  const sinThetaT = clamp(Math.sin(theta) / ior, -0.999, 0.999)
  const thetaT = Math.asin(sinThetaT)
  const delta = theta - thetaT
  return Math.tan(delta)
}

/**
 * Generate the raw RGBA displacement map for a continuous-curvature convex
 * squircle lens.
 *
 * Sign convention matches SVG `<feDisplacementMap>`:
 * `P'(x, y) = P(x + scale * (R - 0.5), y + scale * (G - 0.5))`.
 * Because a convex dome bends rays inward toward the optical axis, pixels on
 * the right bevel (`u > 0`) sample from further left (`R < 128`) and pixels on
 * the left bevel (`u < 0`) sample from further right (`R > 128`), visibly
 * magnifying and curving background lines around the rim.
 */
export function generateLiquidGlassDisplacementMap(
  options: DisplacementMapOptions = {},
): DisplacementMapBuffer {
  const size = Math.max(8, Math.round(options.size ?? LIQUID_GLASS_MAP_SIZE))
  const n = options.exponent ?? LIQUID_GLASS_SQUIRCLE_EXPONENT
  const bevelWidth = clamp(options.bevelWidth ?? LIQUID_GLASS_BEVEL_WIDTH, 0.05, 0.48)
  const ior = Math.max(1.01, options.ior ?? LIQUID_GLASS_IOR)
  const coreLensRatio = clamp(options.coreLensRatio ?? LIQUID_GLASS_CORE_LENS_RATIO, 0, 0.25)
  const bevelSlopeScale = Math.max(0.1, options.bevelSlopeScale ?? LIQUID_GLASS_BEVEL_SLOPE_SCALE)

  const count = size * size
  const rawDx = new Float32Array(count)
  const rawDy = new Float32Array(count)
  let maxMag = 0

  for (let y = 0; y < size; y += 1) {
    const v = ((y + 0.5) / size) * 2 - 1
    const av = Math.abs(v)
    for (let x = 0; x < size; x += 1) {
      const u = ((x + 0.5) / size) * 2 - 1
      const au = Math.abs(u)
      const idx = y * size + x

      const sumPow = au ** n + av ** n
      if (sumPow <= 1e-12) continue

      const r = sumPow ** (1 / n)
      if (r > 1) continue

      // Outward gradient of the implicit squircle radius r(u, v).
      const invR = r ** (1 - n)
      const gx = (u >= 0 ? 1 : -1) * au ** (n - 1) * invR
      const gy = (v >= 0 ? 1 : -1) * av ** (n - 1) * invR
      const gLen = Math.hypot(gx, gy)
      if (gLen <= 1e-9) continue
      const nx = gx / gLen
      const ny = gy / gLen

      const distFromEdge = 1 - r
      let bevelDisp = 0
      if (distFromEdge < bevelWidth) {
        // Plump convex dome h(t) = sqrt(1 - t^2). Clamping t below 0.82 keeps
        // 60%-85% of peak displacement spread across the visible outer bevel
        // instead of crushing it into the outermost 2 pixels.
        const t = clamp(1 - distFromEdge / bevelWidth, 0, LIQUID_GLASS_BEVEL_MAX_T)
        const dhdt = t / Math.sqrt(Math.max(1e-6, 1 - t * t))
        // Smooth shoulder fade over the inner 15% of the bevel avoids C1 crease.
        const shoulder = Math.min(1, t / 0.15)
        const smoothShoulder = shoulder * shoulder * (3 - 2 * shoulder)
        bevelDisp = computeSnellDisplacement(dhdt * bevelSlopeScale, ior) * smoothShoulder
      }

      // Gentle continuous optical lens curve across the entire interior.
      const coreDisp = coreLensRatio * r * r

      const totalMag = bevelDisp + coreDisp
      // Negative sign along outward normal -> inward sampling (magnifying glass).
      const dx = -nx * totalMag
      const dy = -ny * totalMag

      rawDx[idx] = dx
      rawDy[idx] = dy
      const mag = Math.hypot(dx, dy)
      if (mag > maxMag) maxMag = mag
    }
  }

  const rgba = new Uint8Array(count * 4)
  const invScale = maxMag > 1e-9 ? 1 / maxMag : 0

  for (let i = 0; i < count; i += 1) {
    const out = i * 4
    const dx = rawDx[i]! * invScale
    const dy = rawDy[i]! * invScale
    rgba[out] = Math.round(clamp(128 + dx * 127, 0, 255))
    rgba[out + 1] = Math.round(clamp(128 + dy * 127, 0, 255))
    rgba[out + 2] = 128
    rgba[out + 3] = 255
  }

  return { width: size, height: size, rgba }
}

const CRC32_TABLE = new Uint32Array(256)
for (let i = 0; i < 256; i += 1) {
  let c = i
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  CRC32_TABLE[i] = c >>> 0
}

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC32_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let s1 = 1
  let s2 = 0
  const mod = 65521
  for (let i = 0; i < bytes.length; i += 1) {
    s1 = (s1 + bytes[i]!) % mod
    s2 = (s2 + s1) % mod
  }
  return ((s2 << 16) | s1) >>> 0
}

function writeUint32BE(target: Uint8Array, offset: number, value: number): void {
  target[offset] = (value >>> 24) & 0xff
  target[offset + 1] = (value >>> 16) & 0xff
  target[offset + 2] = (value >>> 8) & 0xff
  target[offset + 3] = value & 0xff
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length)
  writeUint32BE(chunk, 0, data.length)
  chunk[4] = type.charCodeAt(0)
  chunk[5] = type.charCodeAt(1)
  chunk[6] = type.charCodeAt(2)
  chunk[7] = type.charCodeAt(3)
  chunk.set(data, 8)
  const crcInput = chunk.subarray(4, 8 + data.length)
  writeUint32BE(chunk, 8 + data.length, crc32(crcInput))
  return chunk
}

function zlibStore(raw: Uint8Array): Uint8Array {
  const maxBlock = 65535
  const blockCount = Math.max(1, Math.ceil(raw.length / maxBlock))
  const outLen = 2 + blockCount * 5 + raw.length + 4
  const out = new Uint8Array(outLen)
  let pos = 0

  // Zlib header: CMF = 0x78 (deflate, 32K window), FLG = 0x01 ((0x7801 % 31) === 0).
  out[pos++] = 0x78
  out[pos++] = 0x01

  let offset = 0
  for (let b = 0; b < blockCount; b += 1) {
    const remaining = raw.length - offset
    const blockLen = Math.min(maxBlock, remaining)
    const isFinal = b === blockCount - 1
    out[pos++] = isFinal ? 0x01 : 0x00
    out[pos++] = blockLen & 0xff
    out[pos++] = (blockLen >>> 8) & 0xff
    const nlen = (~blockLen) & 0xffff
    out[pos++] = nlen & 0xff
    out[pos++] = (nlen >>> 8) & 0xff
    if (blockLen > 0) {
      out.set(raw.subarray(offset, offset + blockLen), pos)
      pos += blockLen
      offset += blockLen
    }
  }

  writeUint32BE(out, pos, adler32(raw))
  return out
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function encodeBase64(bytes: Uint8Array): string {
  const len = bytes.length
  const parts: string[] = []
  let i = 0
  while (i + 2 < len) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8) | bytes[i + 2]!
    parts.push(
      BASE64_CHARS[(n >>> 18) & 63]! +
        BASE64_CHARS[(n >>> 12) & 63]! +
        BASE64_CHARS[(n >>> 6) & 63]! +
        BASE64_CHARS[n & 63]!,
    )
    i += 3
  }
  const rem = len - i
  if (rem === 1) {
    const n = bytes[i]! << 16
    parts.push(BASE64_CHARS[(n >>> 18) & 63]! + BASE64_CHARS[(n >>> 12) & 63]! + '==')
  } else if (rem === 2) {
    const n = (bytes[i]! << 16) | (bytes[i + 1]! << 8)
    parts.push(
      BASE64_CHARS[(n >>> 18) & 63]! +
        BASE64_CHARS[(n >>> 12) & 63]! +
        BASE64_CHARS[(n >>> 6) & 63]! +
        '=',
    )
  }
  return parts.join('')
}

/**
 * Encode tightly packed RGBA bytes into a valid lossless PNG (zlib-stored IDAT).
 */
export function encodeRgbaToPng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const expectedLen = width * height * 4
  if (rgba.length !== expectedLen) {
    throw new RangeError(`Expected ${expectedLen} RGBA bytes for ${width}x${height}, got ${rgba.length}`)
  }

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdrData = new Uint8Array(13)
  writeUint32BE(ihdrData, 0, width)
  writeUint32BE(ihdrData, 4, height)
  ihdrData[8] = 8 // bit depth
  ihdrData[9] = 6 // RGBA
  ihdrData[10] = 0 // compression: deflate
  ihdrData[11] = 0 // filter: adaptive
  ihdrData[12] = 0 // interlace: none

  const stride = width * 4
  const scanlines = new Uint8Array((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const dst = y * (stride + 1)
    scanlines[dst] = 0 // filter type None
    scanlines.set(rgba.subarray(y * stride, (y + 1) * stride), dst + 1)
  }

  const idatPayload = zlibStore(scanlines)
  const ihdrChunk = makePngChunk('IHDR', ihdrData)
  const idatChunk = makePngChunk('IDAT', idatPayload)
  const iendChunk = makePngChunk('IEND', new Uint8Array(0))

  const png = new Uint8Array(
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length,
  )
  let pos = 0
  png.set(signature, pos)
  pos += signature.length
  png.set(ihdrChunk, pos)
  pos += ihdrChunk.length
  png.set(idatChunk, pos)
  pos += idatChunk.length
  png.set(iendChunk, pos)
  return png
}

let cachedDisplacementMapDataUri: string | null = null

/**
 * Return the memoized lossless PNG data URI for the default iOS 26 convex
 * squircle Snell's Law displacement map.
 */
export function getLiquidGlassDisplacementMapDataUri(): string {
  if (cachedDisplacementMapDataUri !== null) {
    return cachedDisplacementMapDataUri
  }
  const map = generateLiquidGlassDisplacementMap()
  const png = encodeRgbaToPng(map.width, map.height, map.rgba)
  cachedDisplacementMapDataUri = `data:image/png;base64,${encodeBase64(png)}`
  return cachedDisplacementMapDataUri
}

/**
 * Compute per-channel chromatic dispersion scales from a preset.
 */
export function getLiquidGlassDispersionScales(preset: LiquidGlassRefractionPreset): {
  readonly r: number
  readonly g: number
  readonly b: number
} {
  return {
    r: Number((preset.scale * (1 + preset.dispersionRatio)).toFixed(4)),
    g: Number(preset.scale.toFixed(4)),
    b: Number((preset.scale * (1 - preset.dispersionRatio)).toFixed(4)),
  }
}

/**
 * Build CSS custom properties linking all four optical refraction SVG filters.
 */
export function buildLiquidGlassRefractionVars(prefix: string): LiquidGlassRefractionVars {
  return {
    '--lp-tint-refract-crystal': `url(#${prefix}-refract-crystal)`,
    '--lp-tint-refract-balanced': `url(#${prefix}-refract-balanced)`,
    '--lp-tint-refract-hc': `url(#${prefix}-refract-hc)`,
    '--lp-tint-refract-preview': `url(#${prefix}-refract-preview)`,
  }
}

/**
 * Detect whether the runtime engine safely supports `backdrop-filter: url(#...)`.
 *
 * Returns `false` in SSR, Firefox, pure Safari, and iOS WebKit browsers
 * (WebKit Bug #245510). Returns `true` on Blink/Chromium/Electron engines when
 * `CSS.supports('backdrop-filter', 'url(#test)')` passes (or is unavailable in
 * headless/test environments with an explicit Blink UA).
 */
export function supportsSvgBackdropRefraction(
  userAgentOverride?: string,
  cssSupportsOverride?: (property: string, value: string) => boolean,
): boolean {
  const ua =
    userAgentOverride !== undefined
      ? userAgentOverride
      : typeof navigator !== 'undefined'
        ? navigator.userAgent
        : ''

  if (typeof ua !== 'string' || ua.trim().length === 0) {
    return false
  }

  // Firefox does not support SVG filter url() in backdrop-filter.
  if (/\bFirefox\/\d/u.test(ua)) return false
  // All iOS browsers run on WebKit (WebKit Bug #245510).
  if (/\b(?:CriOS|FxiOS|EdgiOS|OPiOS|iP(?:hone|ad|od))\b/u.test(ua)) return false
  // Must be a Blink/Chromium/Electron browser.
  const isBlink = /\b(?:Chrome|Chromium|Edg|OPR|Electron)\/\d/u.test(ua)
  if (!isBlink) return false

  const supportsFn =
    cssSupportsOverride !== undefined
      ? cssSupportsOverride
      : typeof CSS !== 'undefined' && typeof CSS.supports === 'function'
        ? (property: string, value: string) => CSS.supports(property, value)
        : null

  if (supportsFn !== null) {
    try {
      return supportsFn('backdrop-filter', 'url(#dsh-liquid-glass-probe)')
    } catch {
      return false
    }
  }

  return true
}

/**
 * Build standalone SVG markup for a single optical refraction `<filter>` element.
 * Useful for external showcase/workbench scripts so rendered `<filter>` XML stays
 * 100% identical to `TintedIconFilterDefs.tsx`.
 */
export function buildLiquidGlassRefractionFilterSvg(
  prefix: string,
  preset: LiquidGlassRefractionPreset,
  mapDataUri: string = getLiquidGlassDisplacementMapDataUri(),
): string {
  const scales = getLiquidGlassDispersionScales(preset)
  return [
    `<filter id="${prefix}-${preset.filterSuffix}" x="0" y="0" width="1" height="1" filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">`,
    `  <feImage href="${mapDataUri}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="dispMap" />`,
    `  <feGaussianBlur in="SourceGraphic" stdDeviation="${preset.blurStdDev}" edgeMode="duplicate" result="softSource" />`,
    `  <feColorMatrix in="softSource" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0 1" result="opaqueSource" />`,
    `  <feDisplacementMap in="opaqueSource" in2="dispMap" scale="${scales.r}" xChannelSelector="R" yChannelSelector="G" result="dispR" />`,
    `  <feColorMatrix in="dispR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanR" />`,
    `  <feDisplacementMap in="opaqueSource" in2="dispMap" scale="${scales.g}" xChannelSelector="R" yChannelSelector="G" result="dispG" />`,
    `  <feColorMatrix in="dispG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chanG" />`,
    `  <feDisplacementMap in="opaqueSource" in2="dispMap" scale="${scales.b}" xChannelSelector="R" yChannelSelector="G" result="dispB" />`,
    `  <feColorMatrix in="dispB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chanB" />`,
    `  <feComposite in="chanR" in2="chanG" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="rg" />`,
    `  <feComposite in="rg" in2="chanB" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="recombined" />`,
    `  <feColorMatrix in="recombined" type="saturate" values="${preset.saturation}" result="vibrant" />`,
    `  <feComposite in="vibrant" in2="softSource" operator="in" />`,
    `</filter>`,
  ].join('\n')
}
