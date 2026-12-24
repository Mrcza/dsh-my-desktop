/**
 * World ② `dotgrid` (韵律点阵 / Kinetic Matrix)
 * Pure native Retina Canvas 2D atmospheric renderer with zero dependencies.
 *
 * Features:
 * - Multi-stop ambient base gradient + slow drifting radial light pools
 * - Symmetrically centered adaptive dot matrix driven by 3 inharmonic waves
 * - Critically damped spring pointer physics with magnetic push & soft spotlight
 * - Up to 3 concurrent expanding radial click-ripple light waves
 * - Smooth RGB palette/scheme interpolation & strict idle rAF shutdown
 */

import type { PresetMotionSpeed } from '../../../shared/types.ts'
import {
  getMotionDurationMultiplier,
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

type MutableRgb = [number, number, number]

interface ColorState {
  base1: MutableRgb
  base2: MutableRgb
  base3: MutableRgb
  c1: MutableRgb
  c2: MutableRgb
  c3: MutableRgb
  accent: MutableRgb
  dot: MutableRgb
  darkMix: number
}

interface Ripple {
  normX: number
  normY: number
  age: number
  duration: number
}

const MAX_RIPPLES = 3
const RIPPLE_DURATION_SEC = 1.6
const COLOR_LERP_RATE = 7.5
const COLOR_EPSILON = 0.0025
const SPRING_STIFFNESS = 145
const SPRING_DAMPING = 18.5
const POINTER_SETTLE_POS_EPS = 0.0005
const POINTER_SETTLE_VEL_EPS = 0.002
const POINTER_STRENGTH_EPS = 0.003

function cloneRgb(rgb: RgbTuple): MutableRgb {
  return [rgb[0], rgb[1], rgb[2]]
}

function copyColorState(tokens: PresetThemeTokens, colorScheme: 'light' | 'dark'): ColorState {
  return {
    base1: cloneRgb(tokens.rgb.base1),
    base2: cloneRgb(tokens.rgb.base2),
    base3: cloneRgb(tokens.rgb.base3),
    c1: cloneRgb(tokens.rgb.c1),
    c2: cloneRgb(tokens.rgb.c2),
    c3: cloneRgb(tokens.rgb.c3),
    accent: cloneRgb(tokens.rgb.accent),
    dot: cloneRgb(tokens.rgb.dot),
    darkMix: colorScheme === 'dark' ? 1 : 0,
  }
}

function lerpRgbInPlace(cur: MutableRgb, target: RgbTuple, k: number): boolean {
  const dr = target[0] - cur[0]
  const dg = target[1] - cur[1]
  const db = target[2] - cur[2]
  if (
    Math.abs(dr) < COLOR_EPSILON &&
    Math.abs(dg) < COLOR_EPSILON &&
    Math.abs(db) < COLOR_EPSILON
  ) {
    cur[0] = target[0]
    cur[1] = target[1]
    cur[2] = target[2]
    return false
  }
  cur[0] += dr * k
  cur[1] += dg * k
  cur[2] += db * k
  return true
}

function stepColorState(
  cur: ColorState,
  targetTokens: PresetThemeTokens,
  targetScheme: 'light' | 'dark',
  dt: number,
): boolean {
  const k = Math.min(1, 1 - Math.exp(-dt * COLOR_LERP_RATE))
  const t = targetTokens.rgb
  let dirty = false
  if (lerpRgbInPlace(cur.base1, t.base1, k)) dirty = true
  if (lerpRgbInPlace(cur.base2, t.base2, k)) dirty = true
  if (lerpRgbInPlace(cur.base3, t.base3, k)) dirty = true
  if (lerpRgbInPlace(cur.c1, t.c1, k)) dirty = true
  if (lerpRgbInPlace(cur.c2, t.c2, k)) dirty = true
  if (lerpRgbInPlace(cur.c3, t.c3, k)) dirty = true
  if (lerpRgbInPlace(cur.accent, t.accent, k)) dirty = true
  if (lerpRgbInPlace(cur.dot, t.dot, k)) dirty = true

  const targetDark = targetScheme === 'dark' ? 1 : 0
  const dd = targetDark - cur.darkMix
  if (Math.abs(dd) < COLOR_EPSILON) {
    cur.darkMix = targetDark
  } else {
    cur.darkMix += dd * k
    dirty = true
  }
  return dirty
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5
  return Math.max(0, Math.min(1, value))
}

function mixChannel(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function rgbaMixed(
  a: RgbTuple,
  b: RgbTuple,
  t: number,
  alpha: number,
): string {
  const r = Math.round(Math.max(0, Math.min(1, mixChannel(a[0], b[0], t))) * 255)
  const g = Math.round(Math.max(0, Math.min(1, mixChannel(a[1], b[1], t))) * 255)
  const bl = Math.round(Math.max(0, Math.min(1, mixChannel(a[2], b[2], t))) * 255)
  const al = Math.round(Math.max(0, Math.min(1, alpha)) * 1000) / 1000
  return `rgba(${r}, ${g}, ${bl}, ${al})`
}

function getDpr(): number {
  if (typeof window === 'undefined') return 1
  const raw = window.devicePixelRatio || 1
  return Math.max(1, Math.min(raw, 2))
}

/**
 * Create a pure Retina Canvas 2D renderer for the `dotgrid` (Kinetic Matrix) world.
 * Returns `null` if the canvas cannot provide a 2D rendering context.
 */
export function createDotgridCanvas(
  canvas: HTMLCanvasElement,
  initial: CanvasAtmosphereOptions,
): CanvasAtmosphereHandle | null {
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) return null
  const ctx: CanvasRenderingContext2D = context

  let options: CanvasAtmosphereOptions = initial
  let colors: ColorState = copyColorState(initial.tokens, initial.colorScheme)
  let colorDirty = false

  let width = 1
  let height = 1
  let dpr = getDpr()

  let elapsed = 0
  let lastFrameMs = 0
  let rafId = 0
  let disposed = false

  // Critically damped pointer spring state (normalized 0..1)
  let pointerTargetX = 0.5
  let pointerTargetY = 0.5
  let pointerX = 0.5
  let pointerY = 0.5
  let pointerVx = 0
  let pointerVy = 0
  let pointerActive = false
  let pointerStrength = 0

  const ripples: Ripple[] = []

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

  const hasActivePointerMotion = (): boolean => {
    const targetStrength = pointerActive && options.interactive ? 1 : 0
    if (Math.abs(pointerStrength - targetStrength) > POINTER_STRENGTH_EPS) return true
    if (targetStrength === 0 && pointerStrength === 0) return false
    const dx = Math.abs(pointerTargetX - pointerX)
    const dy = Math.abs(pointerTargetY - pointerY)
    const speed = Math.abs(pointerVx) + Math.abs(pointerVy)
    return dx > POINTER_SETTLE_POS_EPS || dy > POINTER_SETTLE_POS_EPS || speed > POINTER_SETTLE_VEL_EPS
  }

  const stepPhysics = (dt: number): void => {
    const safeDt = Math.max(0.001, Math.min(dt, 0.05))

    if (options.animated) {
      const rate = 1 / getMotionDurationMultiplier(options.motionSpeed)
      elapsed += safeDt * rate
    }

    colorDirty = stepColorState(colors, options.tokens, options.colorScheme, safeDt)

    // Smooth pointer strength & damped spring position
    const targetStrength = pointerActive && options.interactive ? 1 : 0
    const strengthRate = targetStrength > pointerStrength ? 10.5 : 5.2
    const sk = Math.min(1, 1 - Math.exp(-safeDt * strengthRate))
    pointerStrength += (targetStrength - pointerStrength) * sk
    if (Math.abs(targetStrength - pointerStrength) < POINTER_STRENGTH_EPS) {
      pointerStrength = targetStrength
    }

    // Sub-step spring physics for rock-solid stability across varying frame rates
    const steps = safeDt > 0.025 ? 2 : 1
    const h = safeDt / steps
    for (let s = 0; s < steps; s += 1) {
      const ax = (pointerTargetX - pointerX) * SPRING_STIFFNESS - pointerVx * SPRING_DAMPING
      const ay = (pointerTargetY - pointerY) * SPRING_STIFFNESS - pointerVy * SPRING_DAMPING
      pointerVx += ax * h
      pointerVy += ay * h
      pointerX += pointerVx * h
      pointerY += pointerVy * h
    }
    if (
      Math.abs(pointerTargetX - pointerX) < POINTER_SETTLE_POS_EPS &&
      Math.abs(pointerTargetY - pointerY) < POINTER_SETTLE_POS_EPS &&
      Math.abs(pointerVx) + Math.abs(pointerVy) < POINTER_SETTLE_VEL_EPS
    ) {
      pointerX = pointerTargetX
      pointerY = pointerTargetY
      pointerVx = 0
      pointerVy = 0
    }

    // Advance click ripples
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      const r = ripples[i]!
      r.age += safeDt
      if (r.age >= r.duration) {
        ripples.splice(i, 1)
      }
    }
  }

  const drawFrame = (): void => {
    const w = width
    const h = height
    if (w <= 0 || h <= 0) return

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const dark = colors.darkMix
    const light = 1 - dark
    const isPreview = options.variant === 'preview'

    // 1. Multi-stop base background gradient
    const baseGrad = ctx.createLinearGradient(0, 0, w * 0.9, h)
    baseGrad.addColorStop(0, rgbToCss(colors.base1, 1))
    baseGrad.addColorStop(0.52, rgbToCss(colors.base2, 1))
    baseGrad.addColorStop(1, rgbToCss(colors.base3, 1))
    ctx.fillStyle = baseGrad
    ctx.fillRect(0, 0, w, h)

    // 2. Roaming ambient light pools (c1, c2, subtle c3)
    const minDim = Math.min(w, h)
    const maxDim = Math.max(w, h)

    const p1x = w * (0.28 + 0.16 * Math.sin(elapsed * 0.19 + 0.4))
    const p1y = h * (0.34 + 0.14 * Math.cos(elapsed * 0.14 + 1.1))
    const p1r = maxDim * 0.56
    const pool1Alpha = mixChannel(0.22, 0.30, dark)
    const g1 = ctx.createRadialGradient(p1x, p1y, 0, p1x, p1y, p1r)
    g1.addColorStop(0, rgbToCss(colors.c1, pool1Alpha))
    g1.addColorStop(0.55, rgbToCss(colors.c1, pool1Alpha * 0.32))
    g1.addColorStop(1, rgbToCss(colors.c1, 0))
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)

    const p2x = w * (0.74 + 0.15 * Math.cos(elapsed * 0.17 + 2.3))
    const p2y = h * (0.68 + 0.14 * Math.sin(elapsed * 0.13 + 0.7))
    const p2r = maxDim * 0.54
    const pool2Alpha = mixChannel(0.18, 0.25, dark)
    const g2 = ctx.createRadialGradient(p2x, p2y, 0, p2x, p2y, p2r)
    g2.addColorStop(0, rgbToCss(colors.c2, pool2Alpha))
    g2.addColorStop(0.55, rgbToCss(colors.c2, pool2Alpha * 0.28))
    g2.addColorStop(1, rgbToCss(colors.c2, 0))
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, w, h)

    // Subtle soft atmospheric vignette framing the kinetic matrix
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, minDim * 0.22, w * 0.5, h * 0.5, maxDim * 0.78)
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)')
    vig.addColorStop(1, dark > 0.5 ? `rgba(2, 6, 18, ${(0.34 * dark).toFixed(3)})` : `rgba(255, 255, 255, ${(0.22 * light).toFixed(3)})`)
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)

    // 3. Soft cursor ambient spotlight underneath the matrix
    const ptrX = pointerX * w
    const ptrY = pointerY * h
    const influenceRadius = isPreview
      ? Math.max(58, minDim * 0.48)
      : Math.max(130, Math.min(220, minDim * 0.24))

    if (pointerStrength > 0.004) {
      const spotR = influenceRadius * 1.45
      const spotAlpha = mixChannel(0.14, 0.24, dark) * pointerStrength
      const spot = ctx.createRadialGradient(ptrX, ptrY, 0, ptrX, ptrY, spotR)
      spot.addColorStop(0, rgbToCss(colors.accent, spotAlpha))
      spot.addColorStop(0.5, rgbToCss(colors.c1, spotAlpha * 0.42))
      spot.addColorStop(1, rgbToCss(colors.accent, 0))
      ctx.fillStyle = spot
      ctx.fillRect(0, 0, w, h)
    }

    // 4. Click ripple ambient ring strokes (delicate secondary light echo)
    const maxRippleDist = isPreview ? maxDim * 0.68 : minDim * 0.58
    const rippleBand = isPreview ? 28 : 48
    if (ripples.length > 0) {
      for (let i = 0; i < ripples.length; i += 1) {
        const rip = ripples[i]!
        const progress = Math.max(0, Math.min(1, rip.age / rip.duration))
        // Smooth ease-out expansion
        const eased = 1 - Math.pow(1 - progress, 2.15)
        const rad = eased * maxRippleDist
        const env = (1 - progress) * (1 - progress * 0.35)
        const rx = rip.normX * w
        const ry = rip.normY * h

        if (rad > 2 && env > 0.01) {
          ctx.beginPath()
          ctx.arc(rx, ry, rad, 0, Math.PI * 2)
          ctx.strokeStyle = rgbToCss(colors.accent, mixChannel(0.16, 0.24, dark) * env)
          ctx.lineWidth = isPreview ? 1 : 1.35
          ctx.stroke()
        }
      }
    }

    // 5. Symmetrically centered adaptive dot matrix
    const spacing = isPreview
      ? Math.max(15, Math.min(20, Math.round(minDim * 0.11)))
      : Math.max(28, Math.min(34, Math.round(w / 46)))

    const pad = spacing * 0.65
    const cols = Math.max(2, Math.floor((w - pad * 2) / spacing) + 1)
    const rows = Math.max(2, Math.floor((h - pad * 2) / spacing) + 1)
    const gridW = (cols - 1) * spacing
    const gridH = (rows - 1) * spacing
    const originX = (w - gridW) * 0.5
    const originY = (h - gridH) * 0.5

    // Scale wave spatial frequency for preview so wave crests stay clearly legible
    const freqScale = isPreview ? 1.85 : 1.0
    const baseRadius = isPreview ? 1.15 : 1.65
    const maxFloat = spacing * 0.09
    const maxPush = isPreview ? 6.0 : 12.0
    const invInfluence = 1 / influenceRadius
    const invRippleBand2 = 1 / (rippleBand * rippleBand)

    // Precompute ripple pixel coords & eased radii once per frame
    const rCount = ripples.length
    const rxs = [0, 0, 0]
    const rys = [0, 0, 0]
    const rrads = [0, 0, 0]
    const renvs = [0, 0, 0]
    for (let i = 0; i < rCount; i += 1) {
      const rip = ripples[i]!
      const prog = Math.max(0, Math.min(1, rip.age / rip.duration))
      const eased = 1 - Math.pow(1 - prog, 2.15)
      rxs[i] = rip.normX * w
      rys[i] = rip.normY * h
      rrads[i] = eased * maxRippleDist
      renvs[i] = (1 - prog) * Math.min(1, prog * 9)
    }

    const t1 = elapsed * 1.08
    const t2 = elapsed * 0.73 + 1.7
    const t3 = elapsed * 0.57 + 3.1
    const edgeFadeX = Math.max(spacing * 1.2, w * 0.09)
    const edgeFadeY = Math.max(spacing * 1.2, h * 0.11)
    const twoPi = Math.PI * 2
    const brightTip: RgbTuple = [1, 1, 1]

    for (let row = 0; row < rows; row += 1) {
      const gy = originY + row * spacing
      const fyEdge = Math.min(1, Math.min(gy, h - gy) / edgeFadeY)
      const fy = fyEdge * fyEdge * (3 - 2 * fyEdge)

      for (let col = 0; col < cols; col += 1) {
        const gx = originX + col * spacing
        const fxEdge = Math.min(1, Math.min(gx, w - gx) / edgeFadeX)
        const edgeMask = (fxEdge * fxEdge * (3 - 2 * fxEdge)) * fy
        if (edgeMask < 0.03) continue

        // Three inharmonic intersecting sine/cosine wave vectors
        const w1 = Math.sin((gx * 0.0083 + gy * 0.0049) * freqScale - t1)
        const w2 = Math.cos((gx * -0.0046 + gy * 0.0102) * freqScale + t2)
        const w3 = Math.sin((gx * -0.0094 - gy * 0.0072) * freqScale - t3)

        const waveSum = w1 * 0.44 + w2 * 0.34 + w3 * 0.22
        const waveNorm = Math.max(0, Math.min(1, (waveSum + 1) * 0.5))
        const crest = waveNorm * waveNorm

        // Subtle kinetic float offset from wave phase gradient
        let dx = (w2 * 0.65 - w3 * 0.35) * maxFloat
        let dy = (w1 * 0.65 + w3 * 0.35) * maxFloat
        let boost = 0
        let rippleHighlight = 0

        // Magnetic pointer push & glow
        if (pointerStrength > 0.004) {
          const pdx = gx - ptrX
          const pdy = gy - ptrY
          const pDist2 = pdx * pdx + pdy * pdy
          if (pDist2 < influenceRadius * influenceRadius) {
            const pDist = Math.sqrt(pDist2)
            const fall = 1 - pDist * invInfluence
            const weight = fall * fall * pointerStrength
            if (pDist > 0.001) {
              const inv = weight / pDist
              dx += pdx * inv * maxPush
              dy += pdy * inv * maxPush
            }
            boost += weight
          }
        }

        // Expanding click ripples
        for (let i = 0; i < rCount; i += 1) {
          const rdx = gx - rxs[i]!
          const rdy = gy - rys[i]!
          const dist = Math.sqrt(rdx * rdx + rdy * rdy)
          const delta = dist - rrads[i]!
          const band = Math.exp(-delta * delta * invRippleBand2) * renvs[i]!
          if (band > 0.015) {
            if (dist > 0.001) {
              const disp = band * (isPreview ? 5.0 : 9.5)
              dx += (rdx / dist) * disp
              dy += (rdy / dist) * disp
            }
            rippleHighlight = Math.max(rippleHighlight, band)
          }
        }

        const totalHighlight = Math.min(1, boost * 0.95 + rippleHighlight * 1.15)
        const radius =
          baseRadius +
          crest * (isPreview ? 0.92 : 1.55) +
          boost * (isPreview ? 1.35 : 2.25) +
          rippleHighlight * (isPreview ? 1.5 : 2.55)

        const baseAlpha = mixChannel(0.24, 0.22, dark)
        const crestAlpha = mixChannel(0.46, 0.56, dark)
        const alpha = Math.min(
          0.96,
          (baseAlpha + crest * crestAlpha + totalHighlight * 0.58) * (0.3 + 0.7 * edgeMask),
        )

        const px = gx + dx
        const py = gy + dy

        // Blend dot color along wave crests between c1/c3 and accent
        const toneMix = Math.max(0, Math.min(1, (w1 - w3) * 0.35 + 0.5))
        const waveTintR = mixChannel(colors.c1[0], colors.c3[0], toneMix)
        const waveTintG = mixChannel(colors.c1[1], colors.c3[1], toneMix)
        const waveTintB = mixChannel(colors.c1[2], colors.c3[2], toneMix)
        const waveTint: RgbTuple = [waveTintR, waveTintG, waveTintB]

        const accentMix = Math.min(1, crest * 0.78 + totalHighlight * 0.95)
        const dotTarget = totalHighlight > 0.15 ? colors.accent : waveTint

        // Soft luminous halo behind strongly energized dots (wave peak / hover / ripple)
        const haloStrength = Math.max(totalHighlight * 0.9, Math.max(0, crest - 0.62) * 0.55)
        if (haloStrength > 0.08) {
          const haloRadius = radius * (2.25 + haloStrength * 0.85)
          const haloAlpha = mixChannel(0.14, 0.22, dark) * haloStrength * edgeMask
          ctx.beginPath()
          ctx.arc(px, py, haloRadius, 0, twoPi)
          ctx.fillStyle = rgbToCss(dotTarget, haloAlpha)
          ctx.fill()
        }

        // Core dot
        let fillStyle: string
        if (dark > 0.35 && totalHighlight > 0.45) {
          const tipMix = (totalHighlight - 0.45) * 0.55 * dark
          fillStyle = rgbaMixed(dotTarget, brightTip, tipMix, alpha)
        } else {
          fillStyle = rgbaMixed(colors.dot, dotTarget, accentMix, alpha)
        }

        ctx.beginPath()
        ctx.arc(px, py, radius, 0, twoPi)
        ctx.fillStyle = fillStyle
        ctx.fill()
      }
    }
  }

  const shouldKeepRunning = (): boolean => {
    if (disposed || options.paused) return false
    if (options.animated) return true
    if (colorDirty) return true
    if (hasActivePointerMotion()) return true
    if (ripples.length > 0) return true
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

  // Initial sizing and first paint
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
        colorDirty = true
      }

      if (!next.interactive) {
        pointerActive = false
      }

      if (next.paused) {
        stopLoop()
        return
      }

      if (prevVariant !== next.variant) {
        resize()
      }

      // Render immediately when waking from pause or when static frame updates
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
        if (pointerActive) {
          pointerActive = false
          if (!options.paused && (pointerStrength > 0 || shouldKeepRunning())) {
            ensureLoop()
          }
        }
        return
      }
      const nx = clamp01(normX)
      const ny = clamp01(normY)
      if (!pointerActive && pointerStrength < 0.02) {
        // Snap spring on initial hover so spotlight blooms immediately at cursor
        pointerX = nx
        pointerY = ny
        pointerVx = 0
        pointerVy = 0
      }
      pointerTargetX = nx
      pointerTargetY = ny
      pointerActive = true
      if (!options.paused) {
        ensureLoop()
      }
    },

    triggerImpulse(normX: number, normY: number): void {
      if (disposed || !options.interactive) return
      const nx = clamp01(normX)
      const ny = clamp01(normY)
      if (ripples.length >= MAX_RIPPLES) {
        ripples.shift()
      }
      ripples.push({
        normX: nx,
        normY: ny,
        age: 0,
        duration: RIPPLE_DURATION_SEC,
      })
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
      ripples.length = 0
    },
  }
}
