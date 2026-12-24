/**
 * World ③ `horizon` (层峦意境 / Alpine Horizon)
 * Pure native Retina Canvas 2D atmospheric landscape renderer with zero dependencies.
 *
 * Features:
 * - 4-stop atmospheric scattering sky gradient
 * - Golden-ratio celestial sun/moon disc with multi-layer concentric glow pulse
 * - Light mode: 3 shimmering diagonal Tyndall sunbeams + floating sunlit dust motes
 * - Dark mode: deterministic twinkling starfield + slender periodic/interactive shooting stars
 * - 5 multi-harmonic alpine mountain ridges with backlit rim-light contours & 3 valley mist bands
 * - Apple Spatial 3D mouse parallax with generous horizontal bleed overdraw
 * - Smooth RGB/alpha palette transitions & strict idle rAF shutdown
 */

import type { PresetMotionSpeed } from '../../../shared/types.ts'
import {
  getMotionDurationMultiplier,
  parseCssColorToRgb,
  rgbToCss,
  type PresetThemeTokens,
  type RgbTuple,
} from '../../../shared/preset-theme.ts'

export interface CanvasAtmosphereOptions {
  readonly tokens: PresetThemeTokens
  readonly colorScheme: 'light' | 'dark'
  readonly animated: boolean
  readonly motionSpeed: PresetMotionSpeed
  readonly paused: boolean
  readonly interactive: boolean
  readonly variant: 'canvas' | 'preview'
}

export interface CanvasAtmosphereHandle {
  update(options: CanvasAtmosphereOptions): void
  setPointer(normX: number, normY: number, active: boolean): void
  triggerImpulse(normX: number, normY: number): void
  dispose(): void
}

type RgbaTuple = [number, number, number, number]
type MutableRgb = [number, number, number]

interface HorizonColorState {
  base1: MutableRgb
  base2: MutableRgb
  base3: MutableRgb
  c1: MutableRgb
  c2: MutableRgb
  c3: MutableRgb
  celestial: RgbaTuple
  mist: RgbaTuple
  rimLight: RgbaTuple
  mountains: [RgbaTuple, RgbaTuple, RgbaTuple, RgbaTuple, RgbaTuple]
  darkMix: number
}

interface HorizonColorTarget {
  base1: RgbTuple
  base2: RgbTuple
  base3: RgbTuple
  c1: RgbTuple
  c2: RgbTuple
  c3: RgbTuple
  celestial: readonly [number, number, number, number]
  mist: readonly [number, number, number, number]
  rimLight: readonly [number, number, number, number]
  mountains: readonly [
    readonly [number, number, number, number],
    readonly [number, number, number, number],
    readonly [number, number, number, number],
    readonly [number, number, number, number],
    readonly [number, number, number, number],
  ]
  darkMix: number
}

interface StarSpec {
  nx: number
  ny: number
  size: number
  alpha: number
  phase: number
  speed: number
  tint: RgbTuple
  flare: boolean
}

interface DustMoteSpec {
  nx: number
  ny: number
  size: number
  alpha: number
  driftX: number
  driftY: number
  phase: number
  speed: number
}

interface ShootingStar {
  startX: number
  startY: number
  dirX: number
  dirY: number
  distance: number
  tailLength: number
  age: number
  duration: number
}

interface LightPulse {
  normX: number
  normY: number
  age: number
  duration: number
}

interface RidgeLayerConfig {
  readonly baseRatioCanvas: number
  readonly baseRatioPreview: number
  readonly ampRatio: number
  readonly parallax: number
  readonly f1: number
  readonly p1: number
  readonly f2: number
  readonly p2: number
  readonly f3: number
  readonly p3: number
  readonly f4: number
  readonly p4: number
  readonly sharpMix: number
  readonly rimOpacity: number
  readonly rimWidth: number
}

const RIDGE_CONFIGS: readonly RidgeLayerConfig[] = [
  {
    baseRatioCanvas: 0.50,
    baseRatioPreview: 0.44,
    ampRatio: 0.115,
    parallax: 0.35,
    f1: 2.35,
    p1: 0.4,
    f2: 4.9,
    p2: 1.9,
    f3: 9.7,
    p3: 0.8,
    f4: 18.2,
    p4: 2.7,
    sharpMix: 0.36,
    rimOpacity: 0.62,
    rimWidth: 1.15,
  },
  {
    baseRatioCanvas: 0.585,
    baseRatioPreview: 0.535,
    ampRatio: 0.11,
    parallax: 0.50,
    f1: 2.85,
    p1: 2.1,
    f2: 6.1,
    p2: 0.6,
    f3: 11.4,
    p3: 3.4,
    f4: 21.6,
    p4: 1.2,
    sharpMix: 0.42,
    rimOpacity: 0.78,
    rimWidth: 1.3,
  },
  {
    baseRatioCanvas: 0.675,
    baseRatioPreview: 0.635,
    ampRatio: 0.105,
    parallax: 0.66,
    f1: 2.15,
    p1: 4.2,
    f2: 5.4,
    p2: 2.8,
    f3: 10.6,
    p3: 1.5,
    f4: 20.1,
    p4: 4.9,
    sharpMix: 0.46,
    rimOpacity: 0.86,
    rimWidth: 1.4,
  },
  {
    baseRatioCanvas: 0.765,
    baseRatioPreview: 0.74,
    ampRatio: 0.095,
    parallax: 0.83,
    f1: 3.1,
    p1: 1.1,
    f2: 6.8,
    p2: 4.3,
    f3: 13.1,
    p3: 2.2,
    f4: 24.5,
    p4: 0.5,
    sharpMix: 0.38,
    rimOpacity: 0.74,
    rimWidth: 1.3,
  },
  {
    baseRatioCanvas: 0.855,
    baseRatioPreview: 0.845,
    ampRatio: 0.085,
    parallax: 1.0,
    f1: 2.55,
    p1: 3.6,
    f2: 5.9,
    p2: 1.3,
    f3: 12.2,
    p3: 5.1,
    f4: 23.0,
    p4: 3.2,
    sharpMix: 0.30,
    rimOpacity: 0.54,
    rimWidth: 1.2,
  },
]

const MIST_CONFIGS = [
  { afterLayer: 0, parallax: 0.44, yOffsetRatio: 0.055, bandHeightRatio: 0.21, speed: 0.011, alphaScale: 0.72 },
  { afterLayer: 1, parallax: 0.59, yOffsetRatio: 0.06, bandHeightRatio: 0.19, speed: -0.016, alphaScale: 0.58 },
  { afterLayer: 2, parallax: 0.76, yOffsetRatio: 0.055, bandHeightRatio: 0.17, speed: 0.022, alphaScale: 0.46 },
] as const

const ALPHA_RE = /rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)/u
const COLOR_LERP_RATE = 7.5
const COLOR_EPSILON = 0.0025
const PARALLAX_STIFFNESS = 52
const PARALLAX_DAMPING = 14.5
const PARALLAX_POS_EPS = 0.0006
const PARALLAX_VEL_EPS = 0.002

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function parseColorWithAlpha(css: string, fallbackAlpha: number = 1): readonly [number, number, number, number] {
  const rgb = parseCssColorToRgb(css)
  const match = ALPHA_RE.exec(css)
  const alpha = match ? Math.max(0, Math.min(1, Number(match[1]))) : fallbackAlpha
  return [rgb[0], rgb[1], rgb[2], alpha]
}

function buildTargetColors(tokens: PresetThemeTokens, colorScheme: 'light' | 'dark'): HorizonColorTarget {
  return {
    base1: tokens.rgb.base1,
    base2: tokens.rgb.base2,
    base3: tokens.rgb.base3,
    c1: tokens.rgb.c1,
    c2: tokens.rgb.c2,
    c3: tokens.rgb.c3,
    celestial: parseColorWithAlpha(tokens.celestialColor, colorScheme === 'dark' ? 0.58 : 0.9),
    mist: parseColorWithAlpha(tokens.mistColor, colorScheme === 'dark' ? 0.2 : 0.58),
    rimLight: parseColorWithAlpha(tokens.rimLightColor, colorScheme === 'dark' ? 0.42 : 0.62),
    mountains: [
      parseColorWithAlpha(tokens.mountainLayers[0], 0.6),
      parseColorWithAlpha(tokens.mountainLayers[1], 0.72),
      parseColorWithAlpha(tokens.mountainLayers[2], 0.8),
      parseColorWithAlpha(tokens.mountainLayers[3], 0.88),
      parseColorWithAlpha(tokens.mountainLayers[4], 0.95),
    ],
    darkMix: colorScheme === 'dark' ? 1 : 0,
  }
}

function copyColors(target: HorizonColorTarget): HorizonColorState {
  return {
    base1: [target.base1[0], target.base1[1], target.base1[2]],
    base2: [target.base2[0], target.base2[1], target.base2[2]],
    base3: [target.base3[0], target.base3[1], target.base3[2]],
    c1: [target.c1[0], target.c1[1], target.c1[2]],
    c2: [target.c2[0], target.c2[1], target.c2[2]],
    c3: [target.c3[0], target.c3[1], target.c3[2]],
    celestial: [...target.celestial] as RgbaTuple,
    mist: [...target.mist] as RgbaTuple,
    rimLight: [...target.rimLight] as RgbaTuple,
    mountains: [
      [...target.mountains[0]] as RgbaTuple,
      [...target.mountains[1]] as RgbaTuple,
      [...target.mountains[2]] as RgbaTuple,
      [...target.mountains[3]] as RgbaTuple,
      [...target.mountains[4]] as RgbaTuple,
    ],
    darkMix: target.darkMix,
  }
}

function lerpRgbInPlace(cur: MutableRgb, target: RgbTuple, k: number): boolean {
  let dirty = false
  for (let i = 0; i < 3; i += 1) {
    const d = target[i]! - cur[i]!
    if (Math.abs(d) >= COLOR_EPSILON) {
      cur[i] = cur[i]! + d * k
      dirty = true
    } else {
      cur[i] = target[i]!
    }
  }
  return dirty
}

function lerpRgbaInPlace(
  cur: RgbaTuple,
  target: readonly [number, number, number, number],
  k: number,
): boolean {
  let dirty = false
  for (let i = 0; i < 4; i += 1) {
    const d = target[i]! - cur[i]!
    if (Math.abs(d) >= COLOR_EPSILON) {
      cur[i] = cur[i]! + d * k
      dirty = true
    } else {
      cur[i] = target[i]!
    }
  }
  return dirty
}

function stepColors(cur: HorizonColorState, target: HorizonColorTarget, dt: number): boolean {
  const k = Math.min(1, 1 - Math.exp(-dt * COLOR_LERP_RATE))
  let dirty = false
  if (lerpRgbInPlace(cur.base1, target.base1, k)) dirty = true
  if (lerpRgbInPlace(cur.base2, target.base2, k)) dirty = true
  if (lerpRgbInPlace(cur.base3, target.base3, k)) dirty = true
  if (lerpRgbInPlace(cur.c1, target.c1, k)) dirty = true
  if (lerpRgbInPlace(cur.c2, target.c2, k)) dirty = true
  if (lerpRgbInPlace(cur.c3, target.c3, k)) dirty = true
  if (lerpRgbaInPlace(cur.celestial, target.celestial, k)) dirty = true
  if (lerpRgbaInPlace(cur.mist, target.mist, k)) dirty = true
  if (lerpRgbaInPlace(cur.rimLight, target.rimLight, k)) dirty = true
  for (let i = 0; i < 5; i += 1) {
    if (lerpRgbaInPlace(cur.mountains[i]!, target.mountains[i]!, k)) dirty = true
  }
  const dd = target.darkMix - cur.darkMix
  if (Math.abs(dd) >= COLOR_EPSILON) {
    cur.darkMix += dd * k
    dirty = true
  } else {
    cur.darkMix = target.darkMix
  }
  return dirty
}

function rgbaStr(c: readonly [number, number, number, number], alphaMul: number = 1): string {
  const r = Math.round(Math.max(0, Math.min(1, c[0])) * 255)
  const g = Math.round(Math.max(0, Math.min(1, c[1])) * 255)
  const b = Math.round(Math.max(0, Math.min(1, c[2])) * 255)
  const a = Math.round(Math.max(0, Math.min(1, c[3] * alphaMul)) * 1000) / 1000
  return `rgba(${r}, ${g}, ${b}, ${a})`
}

function mixChannel(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function mixRgbTuple(a: RgbTuple, b: RgbTuple, t: number): RgbTuple {
  const k = Math.max(0, Math.min(1, t))
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ]
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5
  return Math.max(0, Math.min(1, value))
}

function getDpr(): number {
  if (typeof window === 'undefined') return 1
  const raw = window.devicePixelRatio || 1
  return Math.max(1, Math.min(raw, 2))
}

function buildStars(count: number): StarSpec[] {
  const rng = createSeededRng(0x5a7f91c3)
  const tints: readonly RgbTuple[] = [
    [1, 1, 1],
    [0.86, 0.92, 1],
    [1, 0.95, 0.87],
    [0.91, 0.86, 1],
  ]
  const stars: StarSpec[] = []
  for (let i = 0; i < count; i += 1) {
    // Bias slightly toward upper sky so stars dissolve naturally into horizon glow
    const u = rng()
    const ny = Math.pow(u, 1.32) * 0.61
    const nx = rng()
    const mag = rng()
    const isBright = mag > 0.92
    stars.push({
      nx,
      ny,
      size: isBright ? 1.35 + rng() * 0.45 : 0.55 + mag * 0.95,
      alpha: isBright ? 0.88 : 0.28 + mag * 0.56,
      phase: rng() * Math.PI * 2,
      speed: 0.55 + rng() * 1.45,
      tint: tints[Math.floor(rng() * tints.length)]!,
      flare: isBright,
    })
  }
  return stars
}

function buildDustMotes(count: number): DustMoteSpec[] {
  const rng = createSeededRng(0x2c4e8b19)
  const motes: DustMoteSpec[] = []
  for (let i = 0; i < count; i += 1) {
    motes.push({
      nx: rng(),
      ny: 0.08 + rng() * 0.78,
      size: 1.2 + rng() * 2.6,
      alpha: 0.16 + rng() * 0.28,
      driftX: (rng() - 0.5) * 0.045,
      driftY: 0.015 + rng() * 0.025,
      phase: rng() * Math.PI * 2,
      speed: 0.18 + rng() * 0.34,
    })
  }
  return motes
}

function sampleRidgeHeight(
  normX: number,
  cfg: RidgeLayerConfig,
  ampPx: number,
): number {
  const s1 = Math.sin(normX * cfg.f1 + cfg.p1)
  const s2 = Math.sin(normX * cfg.f2 + cfg.p2)
  const r2 = 1 - Math.abs(s2) // subtle alpine crest sharpening
  const s3 = Math.cos(normX * cfg.f3 + cfg.p3)
  const s4 = Math.sin(normX * cfg.f4 + cfg.p4)

  const smooth = s1 * 0.50 + s2 * 0.27 + s3 * 0.15 + s4 * 0.08
  const ridged = s1 * 0.42 + (r2 * 2 - 1) * 0.34 + s3 * 0.16 + s4 * 0.08
  const mixed = smooth * (1 - cfg.sharpMix) + ridged * cfg.sharpMix
  return -mixed * ampPx
}

/**
 * Create a pure Retina Canvas 2D renderer for the `horizon` (Alpine Horizon) world.
 * Returns `null` if the canvas cannot provide a 2D rendering context.
 */
export function createHorizonCanvas(
  canvas: HTMLCanvasElement,
  initial: CanvasAtmosphereOptions,
): CanvasAtmosphereHandle | null {
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) return null
  const ctx: CanvasRenderingContext2D = context

  let options: CanvasAtmosphereOptions = initial
  let targetColors: HorizonColorTarget = buildTargetColors(initial.tokens, initial.colorScheme)
  let colors: HorizonColorState = copyColors(targetColors)
  let colorDirty = false

  let width = 1
  let height = 1
  let dpr = getDpr()

  let elapsed = 0
  let lastFrameMs = 0
  let rafId = 0
  let disposed = false

  // Spatial 3D mouse parallax offset in [-0.5, 0.5]
  let targetPx = 0
  let targetPy = 0
  let curPx = 0
  let curPy = 0
  let velPx = 0
  let velPy = 0

  // Deterministic celestial particles
  let stars: StarSpec[] = buildStars(initial.variant === 'preview' ? 28 : 68)
  let motes: DustMoteSpec[] = buildDustMotes(initial.variant === 'preview' ? 14 : 30)

  // Shooting star (meteor) state for dark mode
  const meteorRng = createSeededRng(0x9e3779b9)
  let meteor: ShootingStar | null = null
  let nextMeteorCountdown = 9 + meteorRng() * 6 // 9–15s natural cadence

  // Light mode sunbeam/dust shimmer pulse triggered on click
  let lightPulse: LightPulse | null = null

  const spawnMeteor = (normX?: number, normY?: number): void => {
    const isPreview = options.variant === 'preview'
    const angle = (22 + meteorRng() * 14) * (Math.PI / 180)
    const dirX = Math.cos(angle)
    const dirY = Math.sin(angle)
    const span = Math.max(width, height)
    const distance = isPreview ? span * 0.42 : Math.min(480, span * 0.36)
    const tailLength = isPreview ? 52 : 128

    let startX: number
    let startY: number
    if (normX !== undefined && normY !== undefined) {
      // Launch poetically near/toward the upper sky around click position
      const clickX = clamp01(normX) * width
      const clickY = Math.min(clamp01(normY), 0.42) * height
      startX = clickX - dirX * distance * 0.38
      startY = Math.max(height * 0.04, clickY - dirY * distance * 0.38)
    } else {
      startX = width * (0.08 + meteorRng() * 0.52)
      startY = height * (0.04 + meteorRng() * 0.22)
    }

    meteor = {
      startX,
      startY,
      dirX,
      dirY,
      distance,
      tailLength,
      age: 0,
      duration: isPreview ? 0.9 : 1.1,
    }
    nextMeteorCountdown = 9 + meteorRng() * 6
  }

  const resize = (): void => {
    if (disposed) return
    const rect = canvas.getBoundingClientRect()
    const nextW = Math.max(1, Math.round(rect.width || canvas.clientWidth || 1))
    const nextH = Math.max(1, Math.round(rect.height || canvas.clientHeight || 1))
    const nextDpr = getDpr()
    if (nextW === width && nextH === height && nextDpr === dpr) return
    width = nextW
    height = nextH
    dpr = nextDpr
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    if (!options.paused) {
      drawFrame()
      if (shouldKeepRunning()) {
        ensureLoop()
      }
    }
  }

  let resizeObserver: ResizeObserver | null = null
  const onWindowResize = (): void => resize()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', onWindowResize, { passive: true })
  }

  const hasParallaxMotion = (): boolean => {
    return (
      Math.abs(targetPx - curPx) > PARALLAX_POS_EPS ||
      Math.abs(targetPy - curPy) > PARALLAX_POS_EPS ||
      Math.abs(velPx) + Math.abs(velPy) > PARALLAX_VEL_EPS
    )
  }

  const stepPhysics = (dt: number): void => {
    const safeDt = Math.max(0.001, Math.min(dt, 0.05))

    if (options.animated) {
      const rate = 1 / getMotionDurationMultiplier(options.motionSpeed)
      elapsed += safeDt * rate
    }

    colorDirty = stepColors(colors, targetColors, safeDt)

    // Smooth Spatial 3D parallax spring
    const steps = safeDt > 0.025 ? 2 : 1
    const h = safeDt / steps
    for (let s = 0; s < steps; s += 1) {
      const ax = (targetPx - curPx) * PARALLAX_STIFFNESS - velPx * PARALLAX_DAMPING
      const ay = (targetPy - curPy) * PARALLAX_STIFFNESS - velPy * PARALLAX_DAMPING
      velPx += ax * h
      velPy += ay * h
      curPx += velPx * h
      curPy += velPy * h
    }
    if (
      Math.abs(targetPx - curPx) <= PARALLAX_POS_EPS &&
      Math.abs(targetPy - curPy) <= PARALLAX_POS_EPS &&
      Math.abs(velPx) + Math.abs(velPy) <= PARALLAX_VEL_EPS
    ) {
      curPx = targetPx
      curPy = targetPy
      velPx = 0
      velPy = 0
    }

    // Meteor countdown & flight
    if (meteor) {
      meteor.age += safeDt
      if (meteor.age >= meteor.duration) {
        meteor = null
      }
    } else if (options.animated && colors.darkMix > 0.25) {
      nextMeteorCountdown -= safeDt
      if (nextMeteorCountdown <= 0) {
        spawnMeteor()
      }
    }

    // Light-mode click shimmer pulse
    if (lightPulse) {
      lightPulse.age += safeDt
      if (lightPulse.age >= lightPulse.duration) {
        lightPulse = null
      }
    }
  }

  const drawFrame = (): void => {
    const w = width
    const h = height
    if (w <= 0 || h <= 0) return

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const isPreview = options.variant === 'preview'
    const dark = colors.darkMix
    const light = 1 - dark
    const minDim = Math.min(w, h)
    const maxDim = Math.max(w, h)

    // Generous horizontal overdraw so parallax never exposes side edges
    const bleedX = isPreview ? 44 : 96
    const bleedBottom = isPreview ? 24 : 48
    const maxShiftX = isPreview ? 18 : 48 // full range = ±9px preview, ±24px desktop
    const maxShiftY = isPreview ? 8 : 20 // full range = ±4px preview, ±10px desktop

    // Spatial "window looking into depth" shift
    const shiftX = (depth: number): number => -curPx * maxShiftX * depth
    const shiftY = (depth: number): number => -curPy * maxShiftY * depth

    const pulseEnv = lightPulse
      ? Math.sin(Math.min(1, lightPulse.age / lightPulse.duration) * Math.PI)
      : 0

    // 1. 4-stop atmospheric scattering sky gradient
    const celestialRgb: RgbTuple = [colors.celestial[0], colors.celestial[1], colors.celestial[2]]
    const horizonGlow = mixRgbTuple(colors.base3, mixRgbTuple(colors.c1, celestialRgb, 0.45), light > 0.5 ? 0.52 : 0.30)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.92)
    skyGrad.addColorStop(0, rgbToCss(colors.base1, 1))
    skyGrad.addColorStop(0.34, rgbToCss(colors.base2, 1))
    skyGrad.addColorStop(0.66, rgbToCss(colors.base3, 1))
    skyGrad.addColorStop(1, rgbToCss(horizonGlow, 1))
    ctx.fillStyle = skyGrad
    ctx.fillRect(0, 0, w, h)

    // Golden-ratio celestial coordinates
    const sunX = w * 0.618 + shiftX(0.28)
    const sunY = h * 0.28 + shiftY(0.28)

    // Subtle wide atmospheric scattering dome anchored to celestial azimuth
    const scatterR = maxDim * 0.72
    const scatterGrad = ctx.createRadialGradient(sunX, sunY + h * 0.08, 0, sunX, sunY + h * 0.08, scatterR)
    scatterGrad.addColorStop(0, rgbToCss(celestialRgb, (light * 0.30 + dark * 0.14) + pulseEnv * 0.08))
    scatterGrad.addColorStop(0.45, rgbToCss(colors.c1, light * 0.14 + dark * 0.10))
    scatterGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = scatterGrad
    ctx.fillRect(0, 0, w, h)

    // 2. Dark mode extras: deterministic twinkling stars & shooting star
    if (dark > 0.01) {
      const starOx = shiftX(0.15)
      const starOy = shiftY(0.15)
      const twoPi = Math.PI * 2
      for (let i = 0; i < stars.length; i += 1) {
        const st = stars[i]!
        const sx = st.nx * (w + 24) - 12 + starOx
        const sy = st.ny * h + starOy
        if (sx < -6 || sx > w + 6 || sy < -6 || sy > h * 0.72) continue
        const twinkle = 0.56 + 0.44 * Math.sin(elapsed * st.speed + st.phase)
        const a = st.alpha * twinkle * dark
        if (a < 0.03) continue

        ctx.beginPath()
        ctx.arc(sx, sy, st.size, 0, twoPi)
        ctx.fillStyle = rgbToCss(st.tint, a)
        ctx.fill()

        if (st.flare && a > 0.32) {
          const fl = st.size * (isPreview ? 3.2 : 4.4)
          ctx.strokeStyle = rgbToCss(st.tint, a * 0.46)
          ctx.lineWidth = isPreview ? 0.6 : 0.75
          ctx.beginPath()
          ctx.moveTo(sx - fl, sy)
          ctx.lineTo(sx + fl, sy)
          ctx.moveTo(sx, sy - fl)
          ctx.lineTo(sx, sy + fl)
          ctx.stroke()
        }
      }

      if (meteor) {
        const prog = Math.max(0, Math.min(1, meteor.age / meteor.duration))
        const eased = 1 - Math.pow(1 - prog, 1.5)
        const headX = meteor.startX + meteor.dirX * meteor.distance * eased + starOx
        const headY = meteor.startY + meteor.dirY * meteor.distance * eased + starOy
        const tailLen = meteor.tailLength * (0.45 + 0.55 * Math.sin(prog * Math.PI))
        const tailX = headX - meteor.dirX * tailLen
        const tailY = headY - meteor.dirY * tailLen
        const env = Math.sin(prog * Math.PI) * dark

        ctx.save()
        ctx.globalCompositeOperation = 'lighter'

        // Tapered glowing trail
        const trailGrad = ctx.createLinearGradient(headX, headY, tailX, tailY)
        trailGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.92 * env).toFixed(3)})`)
        trailGrad.addColorStop(0.28, rgbaStr(colors.celestial, 0.55 * env))
        trailGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')

        ctx.beginPath()
        ctx.moveTo(tailX, tailY)
        ctx.lineTo(headX, headY)
        ctx.strokeStyle = trailGrad
        ctx.lineWidth = isPreview ? 1.2 : 1.7
        ctx.lineCap = 'round'
        ctx.stroke()

        // Razor-crisp luminous meteor head glow
        const headR = isPreview ? 5 : 9
        const headGlow = ctx.createRadialGradient(headX, headY, 0, headX, headY, headR)
        headGlow.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * env).toFixed(3)})`)
        headGlow.addColorStop(0.35, rgbaStr(colors.celestial, 0.45 * env))
        headGlow.addColorStop(1, 'rgba(255, 255, 255, 0)')
        ctx.fillStyle = headGlow
        ctx.beginPath()
        ctx.arc(headX, headY, headR, 0, twoPi)
        ctx.fill()

        ctx.restore()
      }
    }

    // 3. Golden-ratio sun / moon celestial disc & multi-layered breathing halo
    const pulse = 1 + 0.045 * Math.sin(elapsed * 0.72) + pulseEnv * 0.09
    const discRadius = (isPreview ? Math.max(10, minDim * 0.072) : Math.max(24, Math.min(44, minDim * 0.044))) * (1 + (pulse - 1) * 0.35)

    // Wide outer atmospheric corona
    const outerR = discRadius * 6.4 * pulse
    const outerGlow = ctx.createRadialGradient(sunX, sunY, discRadius * 0.3, sunX, sunY, outerR)
    outerGlow.addColorStop(0, rgbaStr(colors.celestial, (light * 0.46 + dark * 0.36) + pulseEnv * 0.14))
    outerGlow.addColorStop(0.35, rgbaStr(colors.celestial, (light * 0.18 + dark * 0.14) + pulseEnv * 0.06))
    outerGlow.addColorStop(1, rgbaStr(colors.celestial, 0))
    ctx.fillStyle = outerGlow
    ctx.beginPath()
    ctx.arc(sunX, sunY, outerR, 0, Math.PI * 2)
    ctx.fill()

    // Mid concentric aureole
    const midR = discRadius * 2.75 * pulse
    const midGlow = ctx.createRadialGradient(sunX, sunY, discRadius * 0.4, sunX, sunY, midR)
    midGlow.addColorStop(0, `rgba(255, 252, 245, ${(light * 0.72 + dark * 0.48 + pulseEnv * 0.12).toFixed(3)})`)
    midGlow.addColorStop(0.5, rgbaStr(colors.celestial, light * 0.28 + dark * 0.22))
    midGlow.addColorStop(1, rgbaStr(colors.celestial, 0))
    ctx.fillStyle = midGlow
    ctx.beginPath()
    ctx.arc(sunX, sunY, midR, 0, Math.PI * 2)
    ctx.fill()

    // Crisp luminous celestial disc
    const discGrad = ctx.createRadialGradient(sunX - discRadius * 0.18, sunY - discRadius * 0.18, discRadius * 0.1, sunX, sunY, discRadius)
    if (dark > 0.5) {
      discGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.90 + 0.08 * dark).toFixed(3)})`)
      discGrad.addColorStop(0.76, rgbaStr(colors.celestial, 0.92))
      discGrad.addColorStop(1, rgbaStr(colors.celestial, 0.0))
    } else {
      discGrad.addColorStop(0, 'rgba(255, 255, 250, 0.96)')
      discGrad.addColorStop(0.72, rgbaStr(colors.celestial, 0.88))
      discGrad.addColorStop(1, rgbaStr(colors.celestial, 0.0))
    }
    ctx.fillStyle = discGrad
    ctx.beginPath()
    ctx.arc(sunX, sunY, discRadius, 0, Math.PI * 2)
    ctx.fill()

    // 4. Light mode extras: 3 diagonal Tyndall sunbeams + floating sunlit dust motes
    if (light > 0.01) {
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      const beamLength = maxDim * 0.95
      const beams = [
        { angle: 2.08, widthTop: discRadius * 0.55, widthBot: discRadius * 3.8, phase: 0.2, speed: 0.42, baseAlpha: 0.16 },
        { angle: 2.34, widthTop: discRadius * 0.72, widthBot: discRadius * 4.6, phase: 1.9, speed: 0.31, baseAlpha: 0.14 },
        { angle: 2.62, widthTop: discRadius * 0.48, widthBot: discRadius * 3.2, phase: 3.7, speed: 0.51, baseAlpha: 0.11 },
      ]

      for (let i = 0; i < beams.length; i += 1) {
        const bm = beams[i]!
        const shimmer = 0.68 + 0.32 * Math.sin(elapsed * bm.speed + bm.phase)
        const alpha = (bm.baseAlpha * shimmer + pulseEnv * 0.12) * light
        const dirX = Math.cos(bm.angle)
        const dirY = Math.sin(bm.angle)
        const perpX = -dirY
        const perpY = dirX
        const endX = sunX + dirX * beamLength
        const endY = sunY + dirY * beamLength

        const beamGrad = ctx.createLinearGradient(sunX, sunY, endX, endY)
        beamGrad.addColorStop(0, `rgba(255, 250, 236, ${alpha.toFixed(3)})`)
        beamGrad.addColorStop(0.55, `rgba(255, 245, 224, ${(alpha * 0.38).toFixed(3)})`)
        beamGrad.addColorStop(1, 'rgba(255, 245, 224, 0)')

        ctx.beginPath()
        ctx.moveTo(sunX + perpX * bm.widthTop, sunY + perpY * bm.widthTop)
        ctx.lineTo(endX + perpX * bm.widthBot, endY + perpY * bm.widthBot)
        ctx.lineTo(endX - perpX * bm.widthBot, endY - perpY * bm.widthBot)
        ctx.lineTo(sunX - perpX * bm.widthTop, sunY - perpY * bm.widthTop)
        ctx.closePath()
        ctx.fillStyle = beamGrad
        ctx.fill()
      }
      ctx.restore()

      // Soft sunlit impulse ring on click in light mode
      if (lightPulse && pulseEnv > 0.01) {
        const pProg = Math.min(1, lightPulse.age / lightPulse.duration)
        const pRad = (isPreview ? 32 : 95) + pProg * (isPreview ? 110 : 280)
        const lx = lightPulse.normX * w
        const ly = lightPulse.normY * h
        const pGrad = ctx.createRadialGradient(lx, ly, pRad * 0.45, lx, ly, pRad)
        pGrad.addColorStop(0, 'rgba(255, 248, 226, 0)')
        pGrad.addColorStop(0.75, `rgba(255, 244, 214, ${(0.18 * pulseEnv * light).toFixed(3)})`)
        pGrad.addColorStop(1, 'rgba(255, 248, 226, 0)')
        ctx.fillStyle = pGrad
        ctx.beginPath()
        ctx.arc(lx, ly, pRad, 0, Math.PI * 2)
        ctx.fill()
      }

      // Floating sunlit dust motes
      const moteOx = shiftX(0.24)
      const moteOy = shiftY(0.24)
      for (let i = 0; i < motes.length; i += 1) {
        const m = motes[i]!
        const mx = ((m.nx + elapsed * m.driftX * 0.14 + Math.sin(elapsed * m.speed + m.phase) * 0.018) % 1 + 1) % 1
        const my = ((m.ny - elapsed * m.driftY * 0.12 + Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.014) % 0.86 + 0.86) % 0.86
        const px = mx * w + moteOx
        const py = my * h + moteOy
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * m.speed * 1.9 + m.phase)
        const alpha = (m.alpha * twinkle + pulseEnv * 0.14) * light
        const r = m.size * (isPreview ? 0.8 : 1.15)
        const mg = ctx.createRadialGradient(px, py, 0, px, py, r * 2.2)
        mg.addColorStop(0, `rgba(255, 250, 232, ${Math.min(0.85, alpha).toFixed(3)})`)
        mg.addColorStop(1, 'rgba(255, 250, 232, 0)')
        ctx.fillStyle = mg
        ctx.beginPath()
        ctx.arc(px, py, r * 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // 5. Render 5 depth-ordered alpine mountain ridges interleaved with 3 valley mist bands
    const sampleStep = isPreview ? 5 : 9
    const totalW = w + bleedX * 2
    const xStart = -bleedX
    const xEnd = w + bleedX

    const drawMistBand = (bandIdx: number): void => {
      const mc = MIST_CONFIGS[bandIdx]!
      const refRidge = RIDGE_CONFIGS[mc.afterLayer]!
      const baseRatio = isPreview ? refRidge.baseRatioPreview : refRidge.baseRatioCanvas
      const mxShift = shiftX(mc.parallax)
      const myShift = shiftY(mc.parallax)
      const bandTop = h * (baseRatio + mc.yOffsetRatio) + myShift
      const bandH = h * mc.bandHeightRatio
      const bandBottom = bandTop + bandH
      const mistScale = mc.alphaScale * mixChannel(0.95, 0.82, dark)

      // Smooth atmospheric vertical veil
      const veilGrad = ctx.createLinearGradient(0, bandTop - bandH * 0.3, 0, bandBottom)
      veilGrad.addColorStop(0, rgbaStr(colors.mist, 0))
      veilGrad.addColorStop(0.55, rgbaStr(colors.mist, mistScale * 0.42))
      veilGrad.addColorStop(1, rgbaStr(colors.mist, 0))
      ctx.fillStyle = veilGrad
      ctx.fillRect(xStart, bandTop - bandH * 0.3, totalW, bandH * 1.3)

      // Soft drifting volumetric mist clouds
      const cloudCount = isPreview ? 4 : 6
      for (let c = 0; c < cloudCount; c += 1) {
        const phase = (c / cloudCount + elapsed * mc.speed) % 1
        const wrapped = phase < 0 ? phase + 1 : phase
        const cx = xStart - 80 + wrapped * (totalW + 160) + mxShift * 0.4
        const cy = bandTop + bandH * (0.42 + 0.16 * Math.sin(c * 2.1 + bandIdx * 1.3))
        const rx = (isPreview ? 115 : 290) * (0.85 + 0.35 * ((c * 37) % 10) / 10)
        const ry = bandH * (0.58 + 0.16 * ((c * 19) % 10) / 10)

        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(1, ry / rx)
        const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
        cg.addColorStop(0, rgbaStr(colors.mist, mistScale * 0.65))
        cg.addColorStop(0.55, rgbaStr(colors.mist, mistScale * 0.25))
        cg.addColorStop(1, rgbaStr(colors.mist, 0))
        ctx.fillStyle = cg
        ctx.beginPath()
        ctx.arc(0, 0, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }

    const drawMountainLayer = (index: number): void => {
      const cfg = RIDGE_CONFIGS[index]!
      const col = colors.mountains[index]!
      const baseRatio = isPreview ? cfg.baseRatioPreview : cfg.baseRatioCanvas
      const baseY = h * baseRatio + shiftY(cfg.parallax)
      const ampPx = h * cfg.ampRatio
      const ox = shiftX(cfg.parallax)

      const xs: number[] = []
      const ys: number[] = []
      let minY = h + bleedBottom

      for (let x = xStart; x <= xEnd + sampleStep; x += sampleStep) {
        const clampedX = Math.min(xEnd, x)
        const normX = (clampedX - ox) / w
        const y = baseY + sampleRidgeHeight(normX, cfg, ampPx)
        xs.push(clampedX)
        ys.push(y)
        if (y < minY) minY = y
        if (clampedX === xEnd) break
      }

      // Vertical depth-shaded ridge body fill
      const bodyGrad = ctx.createLinearGradient(0, minY, 0, h + bleedBottom)
      const deepen = 0.08 + index * 0.055
      const bottomRgb: RgbTuple = [
        Math.max(0, col[0] * (1 - deepen)),
        Math.max(0, col[1] * (1 - deepen)),
        Math.max(0, col[2] * (1 - deepen * 0.72)),
      ]
      bodyGrad.addColorStop(0, rgbaStr(col, 1))
      bodyGrad.addColorStop(1, rgbToCss(bottomRgb, Math.min(1, col[3] + 0.08)))

      ctx.beginPath()
      ctx.moveTo(xStart, h + bleedBottom)
      for (let i = 0; i < xs.length; i += 1) {
        ctx.lineTo(xs[i]!, ys[i]!)
      }
      ctx.lineTo(xEnd, h + bleedBottom)
      ctx.closePath()
      ctx.fillStyle = bodyGrad
      ctx.fill()

      // Backlit rim-light crest contour peaking near celestial sun/moon azimuth
      const rimGrad = ctx.createLinearGradient(0, 0, w, 0)
      const sunNorm = Math.max(0.12, Math.min(0.88, sunX / w))
      const rimScale = cfg.rimOpacity * (1 + pulseEnv * 0.25)
      rimGrad.addColorStop(0, rgbaStr(colors.rimLight, rimScale * 0.08))
      rimGrad.addColorStop(Math.max(0.01, sunNorm - 0.34), rgbaStr(colors.rimLight, rimScale * 0.24))
      rimGrad.addColorStop(sunNorm, rgbaStr(colors.rimLight, rimScale))
      rimGrad.addColorStop(Math.min(0.99, sunNorm + 0.32), rgbaStr(colors.rimLight, rimScale * 0.26))
      rimGrad.addColorStop(1, rgbaStr(colors.rimLight, rimScale * 0.06))

      ctx.beginPath()
      ctx.moveTo(xs[0]!, ys[0]!)
      for (let i = 1; i < xs.length; i += 1) {
        ctx.lineTo(xs[i]!, ys[i]!)
      }
      ctx.strokeStyle = rimGrad
      ctx.lineWidth = isPreview ? cfg.rimWidth * 0.85 : cfg.rimWidth
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.stroke()
    }

    drawMountainLayer(0)
    drawMistBand(0)
    drawMountainLayer(1)
    drawMistBand(1)
    drawMountainLayer(2)
    drawMistBand(2)
    drawMountainLayer(3)
    drawMountainLayer(4)
  }

  const shouldKeepRunning = (): boolean => {
    if (disposed || options.paused) return false
    if (options.animated) return true
    if (colorDirty) return true
    if (hasParallaxMotion()) return true
    if (meteor !== null) return true
    if (lightPulse !== null) return true
    return false
  }

  const stopLoop = (): void => {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    lastFrameMs = 0
  }

  const tick = (nowMs: number): void => {
    rafId = 0
    if (disposed || options.paused) {
      lastFrameMs = 0
      return
    }
    const dt = lastFrameMs > 0 ? Math.max(0.001, (nowMs - lastFrameMs) * 0.001) : 1 / 60
    lastFrameMs = nowMs

    stepPhysics(dt)
    drawFrame()

    if (shouldKeepRunning()) {
      rafId = requestAnimationFrame(tick)
    } else {
      lastFrameMs = 0
    }
  }

  const ensureLoop = (): void => {
    if (disposed || options.paused) {
      stopLoop()
      return
    }
    if (rafId === 0) {
      lastFrameMs = 0
      rafId = requestAnimationFrame(tick)
    }
  }

  // Initial sizing & first paint
  resize()
  if (width === 1 && height === 1) {
    const rect = canvas.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width || canvas.clientWidth || 320))
    height = Math.max(1, Math.round(rect.height || canvas.clientHeight || 180))
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  drawFrame()
  if (shouldKeepRunning()) {
    ensureLoop()
  }

  return {
    update(next: CanvasAtmosphereOptions): void {
      if (disposed) return
      const prevPaused = options.paused
      const prevTokens = options.tokens
      const prevScheme = options.colorScheme
      const prevVariant = options.variant
      options = next

      if (prevTokens !== next.tokens || prevScheme !== next.colorScheme) {
        targetColors = buildTargetColors(next.tokens, next.colorScheme)
        colorDirty = true
      }

      if (prevVariant !== next.variant) {
        stars = buildStars(next.variant === 'preview' ? 28 : 68)
        motes = buildDustMotes(next.variant === 'preview' ? 14 : 30)
        resize()
      }

      if (!next.interactive) {
        targetPx = 0
        targetPy = 0
      }

      if (next.paused) {
        stopLoop()
        return
      }

      if (prevPaused || !next.animated) {
        drawFrame()
      }
      if (shouldKeepRunning()) {
        ensureLoop()
      }
    },

    setPointer(normX: number, normY: number, active: boolean): void {
      if (disposed) return
      if (!active || !options.interactive) {
        if (targetPx !== 0 || targetPy !== 0) {
          targetPx = 0
          targetPy = 0
          if (!options.paused) {
            ensureLoop()
          }
        }
        return
      }
      targetPx = clamp01(normX) - 0.5
      targetPy = clamp01(normY) - 0.5
      if (!options.paused) {
        ensureLoop()
      }
    },

    triggerImpulse(normX: number, normY: number): void {
      if (disposed || !options.interactive) return
      const nx = clamp01(normX)
      const ny = clamp01(normY)
      if (options.colorScheme === 'dark' || colors.darkMix >= 0.5) {
        spawnMeteor(nx, ny)
      } else {
        lightPulse = {
          normX: nx,
          normY: ny,
          age: 0,
          duration: 1.5,
        }
      }
      if (!options.paused) {
        ensureLoop()
      }
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      stopLoop()
      if (resizeObserver) {
        resizeObserver.disconnect()
        resizeObserver = null
      } else if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onWindowResize)
      }
      meteor = null
      lightPulse = null
    },
  }
}
