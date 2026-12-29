/**
 * Native WebGL2/WebGL1 atmosphere engine for `dsh-my-desktop`.
 *
 * Renders the two procedural GPU shader worlds (`glow` Prism Sanctuary and
 * `caustics` Liquid Caustics) with zero third-party dependencies, smooth RGB
 * palette interpolation, DPR-capped resolution scaling, strict idle rAF
 * shutdown, and full WebGL context loss recovery.
 */
import type { PresetMotionSpeed } from '../../../shared/types.ts'
import {
  getMotionDurationMultiplier,
  type PresetThemeTokens,
  type RgbTuple,
} from '../../../shared/preset-theme.ts'
import {
  LIQUID_CAUSTICS_FRAGMENT_SRC,
  PRISM_SANCTUARY_FRAGMENT_SRC,
  VERTEX_SHADER_SRC,
} from './shaders.ts'

export type WebGLAtmospherePreset = 'glow' | 'caustics'

export interface WebGLAtmosphereOptions {
  readonly preset: WebGLAtmospherePreset
  readonly tokens: PresetThemeTokens
  readonly colorScheme: 'light' | 'dark'
  readonly animated: boolean
  readonly motionSpeed: PresetMotionSpeed
  readonly paused: boolean
  readonly interactive: boolean
  readonly resolutionScale?: number // default 0.7 (desktop), preview can pass 0.85
  readonly onContextLostChange?: (lost: boolean) => void
}

export interface AtmosphereEngineHandle {
  update(options: WebGLAtmosphereOptions): void
  setPointer(normX: number, normY: number, active: boolean): void
  triggerImpulse(normX: number, normY: number): void
  dispose(): void
}

interface UniformLocations {
  readonly uTime: WebGLUniformLocation | null
  readonly uResolution: WebGLUniformLocation | null
  readonly uIsDark: WebGLUniformLocation | null
  readonly uBase1: WebGLUniformLocation | null
  readonly uBase2: WebGLUniformLocation | null
  readonly uBase3: WebGLUniformLocation | null
  readonly uColor1: WebGLUniformLocation | null
  readonly uColor2: WebGLUniformLocation | null
  readonly uColor3: WebGLUniformLocation | null
  readonly uColor4: WebGLUniformLocation | null
  readonly uAccent: WebGLUniformLocation | null
  readonly uPointer: WebGLUniformLocation | null
  readonly uPointerStrength: WebGLUniformLocation | null
  readonly uRipples: readonly [
    WebGLUniformLocation | null,
    WebGLUniformLocation | null,
    WebGLUniformLocation | null,
  ]
}

interface CompiledProgram {
  readonly program: WebGLProgram
  readonly vertexShader: WebGLShader
  readonly fragmentShader: WebGLShader
  readonly aPosition: number
  readonly uniforms: UniformLocations
}

interface ColorState {
  base1: [number, number, number]
  base2: [number, number, number]
  base3: [number, number, number]
  c1: [number, number, number]
  c2: [number, number, number]
  c3: [number, number, number]
  c4: [number, number, number]
  accent: [number, number, number]
  isDark: number
}

interface RippleSlot {
  x: number
  y: number
  age: number
  active: boolean
}

const DEFAULT_RESOLUTION_SCALE = 0.7
const MAX_DPR = 2
const MAX_FRAME_DT = 0.05
const COLOR_LERP_RATE = 7.5
const POINTER_POS_RATE = 8.5
const POINTER_IN_RATE = 6.0
const POINTER_OUT_RATE = 3.8
const COLOR_EPSILON = 0.002
const POINTER_EPSILON = 0.002
const MAX_RIPPLE_AGE = 1.9
const INITIAL_PHASE_TIME = 12.5
const FULLSCREEN_TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3])

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.max(min, Math.min(max, value))
}

function copyRgb(tuple: RgbTuple): [number, number, number] {
  return [tuple[0], tuple[1], tuple[2]]
}

function snapshotColorState(
  tokens: PresetThemeTokens,
  colorScheme: 'light' | 'dark',
): ColorState {
  const { rgb } = tokens
  return {
    base1: copyRgb(rgb.base1),
    base2: copyRgb(rgb.base2),
    base3: copyRgb(rgb.base3),
    c1: copyRgb(rgb.c1),
    c2: copyRgb(rgb.c2),
    c3: copyRgb(rgb.c3),
    c4: copyRgb(rgb.c4),
    accent: copyRgb(rgb.accent),
    isDark: colorScheme === 'dark' ? 1 : 0,
  }
}

function lerpRgbInPlace(
  current: [number, number, number],
  target: readonly [number, number, number],
  factor: number,
): boolean {
  let maxDiff = 0
  for (let i = 0; i < 3; i += 1) {
    const next = current[i]! + (target[i]! - current[i]!) * factor
    const diff = Math.abs(target[i]! - next)
    if (diff < COLOR_EPSILON) {
      current[i] = target[i]!
    } else {
      current[i] = next
      if (diff > maxDiff) maxDiff = diff
    }
  }
  return maxDiff >= COLOR_EPSILON
}

function stepColorState(current: ColorState, target: ColorState, dt: number): boolean {
  const factor = 1 - Math.exp(-dt * COLOR_LERP_RATE)
  let moving = false
  if (lerpRgbInPlace(current.base1, target.base1, factor)) moving = true
  if (lerpRgbInPlace(current.base2, target.base2, factor)) moving = true
  if (lerpRgbInPlace(current.base3, target.base3, factor)) moving = true
  if (lerpRgbInPlace(current.c1, target.c1, factor)) moving = true
  if (lerpRgbInPlace(current.c2, target.c2, factor)) moving = true
  if (lerpRgbInPlace(current.c3, target.c3, factor)) moving = true
  if (lerpRgbInPlace(current.c4, target.c4, factor)) moving = true
  if (lerpRgbInPlace(current.accent, target.accent, factor)) moving = true

  const nextDark = current.isDark + (target.isDark - current.isDark) * factor
  const darkDiff = Math.abs(target.isDark - nextDark)
  if (darkDiff < COLOR_EPSILON) {
    current.isDark = target.isDark
  } else {
    current.isDark = nextDark
    moving = true
  }
  return moving
}

function acquireWebGLContext(canvas: HTMLCanvasElement): WebGLRenderingContext | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  }
  try {
    const gl2 = canvas.getContext('webgl2', attrs)
    if (gl2) return gl2
  } catch {
    // Fallback to WebGL1
  }
  try {
    const gl1 = canvas.getContext('webgl', attrs)
    if (gl1) return gl1
  } catch {
    // Fallback to experimental-webgl
  }
  try {
    const exp = canvas.getContext('experimental-webgl', attrs) as WebGLRenderingContext | null
    if (exp) return exp
  } catch {
    // Unavailable
  }
  return null
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function buildProgram(
  gl: WebGLRenderingContext,
  fragmentSource: string,
): CompiledProgram | null {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC)
  if (!vertexShader) return null
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource)
  if (!fragmentShader) {
    gl.deleteShader(vertexShader)
    return null
  }
  const program = gl.createProgram()
  if (!program) {
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    return null
  }
  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    gl.deleteShader(vertexShader)
    gl.deleteShader(fragmentShader)
    return null
  }

  return {
    program,
    vertexShader,
    fragmentShader,
    aPosition: gl.getAttribLocation(program, 'aPosition'),
    uniforms: {
      uTime: gl.getUniformLocation(program, 'uTime'),
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uIsDark: gl.getUniformLocation(program, 'uIsDark'),
      uBase1: gl.getUniformLocation(program, 'uBase1'),
      uBase2: gl.getUniformLocation(program, 'uBase2'),
      uBase3: gl.getUniformLocation(program, 'uBase3'),
      uColor1: gl.getUniformLocation(program, 'uColor1'),
      uColor2: gl.getUniformLocation(program, 'uColor2'),
      uColor3: gl.getUniformLocation(program, 'uColor3'),
      uColor4: gl.getUniformLocation(program, 'uColor4'),
      uAccent: gl.getUniformLocation(program, 'uAccent'),
      uPointer: gl.getUniformLocation(program, 'uPointer'),
      uPointerStrength: gl.getUniformLocation(program, 'uPointerStrength'),
      uRipples: [
        gl.getUniformLocation(program, 'uRipples[0]'),
        gl.getUniformLocation(program, 'uRipples[1]'),
        gl.getUniformLocation(program, 'uRipples[2]'),
      ],
    },
  }
}

function deleteCompiledProgram(gl: WebGLRenderingContext, entry: CompiledProgram | null): void {
  if (!entry) return
  gl.deleteProgram(entry.program)
  gl.deleteShader(entry.vertexShader)
  gl.deleteShader(entry.fragmentShader)
}

/**
 * Create a native WebGL2/WebGL1 atmospheric background engine bound to `canvas`.
 * Returns `null` if WebGL is unavailable or shader compilation fails so callers
 * can cleanly fall back to CSS layers.
 */
export function createWebGLAtmosphere(
  canvas: HTMLCanvasElement,
  initial: WebGLAtmosphereOptions,
): AtmosphereEngineHandle | null {
  const gl = acquireWebGLContext(canvas)
  if (!gl) return null

  let programs: Record<WebGLAtmospherePreset, CompiledProgram> | null = null
  let vertexBuffer: WebGLBuffer | null = null

  const initResources = (): boolean => {
    const glowProgram = buildProgram(gl, PRISM_SANCTUARY_FRAGMENT_SRC)
    if (!glowProgram) return false
    const causticsProgram = buildProgram(gl, LIQUID_CAUSTICS_FRAGMENT_SRC)
    if (!causticsProgram) {
      deleteCompiledProgram(gl, glowProgram)
      return false
    }
    const buffer = gl.createBuffer()
    if (!buffer) {
      deleteCompiledProgram(gl, glowProgram)
      deleteCompiledProgram(gl, causticsProgram)
      return false
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_TRIANGLE, gl.STATIC_DRAW)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.STENCIL_TEST)
    gl.disable(gl.BLEND)

    programs = {
      glow: glowProgram,
      caustics: causticsProgram,
    }
    vertexBuffer = buffer
    return true
  }

  const releaseResources = (): void => {
    if (!contextLost) {
      if (programs) {
        deleteCompiledProgram(gl, programs.glow)
        deleteCompiledProgram(gl, programs.caustics)
      }
      if (vertexBuffer) {
        gl.deleteBuffer(vertexBuffer)
      }
    }
    programs = null
    vertexBuffer = null
  }

  let contextLost = false
  if (!initResources()) {
    return null
  }

  let disposed = false
  let options: WebGLAtmosphereOptions = initial
  let onContextLostChange = initial.onContextLostChange
  let rafId = 0
  let lastFrameMs = 0
  let elapsedTime = INITIAL_PHASE_TIME

  const currentColors = snapshotColorState(initial.tokens, initial.colorScheme)
  let targetColors = snapshotColorState(initial.tokens, initial.colorScheme)
  let colorSettling = false

  let pointerX = 0.5
  let pointerY = 0.5
  let pointerTargetX = 0.5
  let pointerTargetY = 0.5
  let pointerStrength = 0
  let pointerTargetStrength = 0

  const ripples: [RippleSlot, RippleSlot, RippleSlot] = [
    { x: 0.5, y: 0.5, age: 0, active: false },
    { x: 0.5, y: 0.5, age: 0, active: false },
    { x: 0.5, y: 0.5, age: 0, active: false },
  ]
  let nextRippleCursor = 0

  let cssWidth = 0
  let cssHeight = 0
  let bufferWidth = 0
  let bufferHeight = 0

  const cancelLoop = (): void => {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
    lastFrameMs = 0
  }

  const hasActiveRipple = (): boolean =>
    ripples[0].active || ripples[1].active || ripples[2].active

  const isPointerSettling = (): boolean =>
    Math.abs(pointerTargetStrength - pointerStrength) >= POINTER_EPSILON ||
    (pointerStrength > POINTER_EPSILON &&
      (Math.abs(pointerTargetX - pointerX) >= POINTER_EPSILON ||
        Math.abs(pointerTargetY - pointerY) >= POINTER_EPSILON))

  const needsContinuousFrames = (): boolean => {
    if (disposed || contextLost || options.paused) return false
    return options.animated || colorSettling || isPointerSettling() || hasActiveRipple()
  }

  const syncBufferSize = (width: number, height: number): boolean => {
    if (width <= 0 || height <= 0) return false
    cssWidth = width
    cssHeight = height
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, MAX_DPR)
    const scale = clamp(options.resolutionScale ?? DEFAULT_RESOLUTION_SCALE, 0.25, 1.5)
    const nextW = Math.max(1, Math.round(cssWidth * dpr * scale))
    const nextH = Math.max(1, Math.round(cssHeight * dpr * scale))
    if (nextW === bufferWidth && nextH === bufferHeight) {
      return false
    }
    bufferWidth = nextW
    bufferHeight = nextH
    canvas.width = nextW
    canvas.height = nextH
    return true
  }

  const measureAndResize = (): boolean => {
    const rect = canvas.getBoundingClientRect()
    return syncBufferSize(rect.width, rect.height)
  }

  const renderFrame = (): void => {
    if (disposed || contextLost || !programs || !vertexBuffer) return
    if (bufferWidth <= 0 || bufferHeight <= 0) {
      measureAndResize()
      if (bufferWidth <= 0 || bufferHeight <= 0) return
    }

    const entry = programs[options.preset]
    const { uniforms } = entry

    gl.viewport(0, 0, bufferWidth, bufferHeight)
    gl.useProgram(entry.program)
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
    if (entry.aPosition >= 0) {
      gl.enableVertexAttribArray(entry.aPosition)
      gl.vertexAttribPointer(entry.aPosition, 2, gl.FLOAT, false, 0, 0)
    }

    if (uniforms.uTime) gl.uniform1f(uniforms.uTime, elapsedTime)
    if (uniforms.uResolution) gl.uniform2f(uniforms.uResolution, bufferWidth, bufferHeight)
    if (uniforms.uIsDark) gl.uniform1f(uniforms.uIsDark, currentColors.isDark)

    if (uniforms.uBase1) {
      gl.uniform3f(uniforms.uBase1, currentColors.base1[0], currentColors.base1[1], currentColors.base1[2])
    }
    if (uniforms.uBase2) {
      gl.uniform3f(uniforms.uBase2, currentColors.base2[0], currentColors.base2[1], currentColors.base2[2])
    }
    if (uniforms.uBase3) {
      gl.uniform3f(uniforms.uBase3, currentColors.base3[0], currentColors.base3[1], currentColors.base3[2])
    }
    if (uniforms.uColor1) {
      gl.uniform3f(uniforms.uColor1, currentColors.c1[0], currentColors.c1[1], currentColors.c1[2])
    }
    if (uniforms.uColor2) {
      gl.uniform3f(uniforms.uColor2, currentColors.c2[0], currentColors.c2[1], currentColors.c2[2])
    }
    if (uniforms.uColor3) {
      gl.uniform3f(uniforms.uColor3, currentColors.c3[0], currentColors.c3[1], currentColors.c3[2])
    }
    if (uniforms.uColor4) {
      gl.uniform3f(uniforms.uColor4, currentColors.c4[0], currentColors.c4[1], currentColors.c4[2])
    }
    if (uniforms.uAccent) {
      gl.uniform3f(uniforms.uAccent, currentColors.accent[0], currentColors.accent[1], currentColors.accent[2])
    }

    if (uniforms.uPointer) gl.uniform2f(uniforms.uPointer, pointerX, pointerY)
    if (uniforms.uPointerStrength) gl.uniform1f(uniforms.uPointerStrength, pointerStrength)

    for (let i = 0; i < 3; i += 1) {
      const loc = uniforms.uRipples[i]
      if (!loc) continue
      const slot = ripples[i]!
      gl.uniform4f(loc, slot.x, slot.y, slot.age, slot.active ? 1 : 0)
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const stepSimulation = (dt: number): void => {
    if (options.animated) {
      const durationMult = getMotionDurationMultiplier(options.motionSpeed)
      const speedRate = durationMult > 0 ? 1 / durationMult : 1
      elapsedTime += dt * speedRate
    }

    if (colorSettling) {
      colorSettling = stepColorState(currentColors, targetColors, dt)
    }

    const posFactor = 1 - Math.exp(-dt * POINTER_POS_RATE)
    const strRate = pointerTargetStrength > pointerStrength ? POINTER_IN_RATE : POINTER_OUT_RATE
    const strFactor = 1 - Math.exp(-dt * strRate)

    const nextStr = pointerStrength + (pointerTargetStrength - pointerStrength) * strFactor
    if (Math.abs(pointerTargetStrength - nextStr) < POINTER_EPSILON) {
      pointerStrength = pointerTargetStrength
    } else {
      pointerStrength = nextStr
    }

    const nextX = pointerX + (pointerTargetX - pointerX) * posFactor
    const nextY = pointerY + (pointerTargetY - pointerY) * posFactor
    pointerX = Math.abs(pointerTargetX - nextX) < POINTER_EPSILON ? pointerTargetX : nextX
    pointerY = Math.abs(pointerTargetY - nextY) < POINTER_EPSILON ? pointerTargetY : nextY

    for (let i = 0; i < 3; i += 1) {
      const slot = ripples[i]!
      if (!slot.active) continue
      slot.age += dt
      if (slot.age >= MAX_RIPPLE_AGE) {
        slot.active = false
        slot.age = 0
      }
    }
  }

  const tick = (nowMs: number): void => {
    rafId = 0
    if (disposed || contextLost || options.paused) return

    const dt = lastFrameMs > 0 ? clamp((nowMs - lastFrameMs) / 1000, 0.001, MAX_FRAME_DT) : 1 / 60
    lastFrameMs = nowMs

    stepSimulation(dt)
    renderFrame()

    if (needsContinuousFrames()) {
      rafId = requestAnimationFrame(tick)
    } else {
      lastFrameMs = 0
    }
  }

  const ensureLoop = (): void => {
    if (rafId !== 0 || !needsContinuousFrames()) return
    lastFrameMs = 0
    rafId = requestAnimationFrame(tick)
  }

  const handleContextLost = (event: Event): void => {
    event.preventDefault()
    if (disposed) return
    contextLost = true
    cancelLoop()
    programs = null
    vertexBuffer = null
    onContextLostChange?.(true)
  }

  const handleContextRestored = (): void => {
    if (disposed) return
    if (!initResources()) {
      return
    }
    contextLost = false
    bufferWidth = 0
    bufferHeight = 0
    measureAndResize()
    onContextLostChange?.(false)
    if (!options.paused) {
      renderFrame()
      ensureLoop()
    }
  }

  canvas.addEventListener('webglcontextlost', handleContextLost)
  canvas.addEventListener('webglcontextrestored', handleContextRestored)

  let resizeObserver: ResizeObserver | null = null
  const handleWindowResize = (): void => {
    if (disposed || contextLost) return
    if (measureAndResize() && !options.paused) {
      renderFrame()
      ensureLoop()
    }
  }

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver((entries) => {
      if (disposed || contextLost) return
      const entry = entries[0]
      const changed = entry
        ? syncBufferSize(entry.contentRect.width, entry.contentRect.height)
        : measureAndResize()
      if (changed && !options.paused) {
        renderFrame()
        ensureLoop()
      }
    })
    resizeObserver.observe(canvas)
  } else if (typeof window !== 'undefined') {
    window.addEventListener('resize', handleWindowResize)
  }

  const checkColorsChanged = (next: ColorState): boolean => {
    if (Math.abs(next.isDark - targetColors.isDark) >= COLOR_EPSILON) return true
    const keys: readonly ('base1' | 'base2' | 'base3' | 'c1' | 'c2' | 'c3' | 'c4' | 'accent')[] = [
      'base1',
      'base2',
      'base3',
      'c1',
      'c2',
      'c3',
      'c4',
      'accent',
    ]
    for (const key of keys) {
      const a = targetColors[key]
      const b = next[key]
      if (
        Math.abs(a[0] - b[0]) >= COLOR_EPSILON ||
        Math.abs(a[1] - b[1]) >= COLOR_EPSILON ||
        Math.abs(a[2] - b[2]) >= COLOR_EPSILON
      ) {
        return true
      }
    }
    return false
  }

  measureAndResize()
  if (!options.paused) {
    renderFrame()
    ensureLoop()
  }

  return {
    update(next: WebGLAtmosphereOptions): void {
      if (disposed) return
      const prevScale = options.resolutionScale
      const prevPreset = options.preset
      const prevInteractive = options.interactive
      options = next
      onContextLostChange = next.onContextLostChange

      const nextTarget = snapshotColorState(next.tokens, next.colorScheme)
      if (checkColorsChanged(nextTarget)) {
        targetColors = nextTarget
        colorSettling = true
      } else {
        targetColors = nextTarget
      }

      if (!next.interactive && prevInteractive) {
        pointerTargetStrength = 0
      }

      if (next.resolutionScale !== prevScale) {
        measureAndResize()
      }

      if (next.paused) {
        cancelLoop()
        return
      }

      if (next.preset !== prevPreset || !rafId) {
        renderFrame()
      }
      ensureLoop()
    },

    setPointer(normX: number, normY: number, active: boolean): void {
      if (disposed) return
      if (!options.interactive) {
        pointerTargetStrength = 0
        return
      }
      const uvX = clamp(normX, 0, 1)
      const uvY = 1 - clamp(normY, 0, 1)
      if (active && pointerStrength <= POINTER_EPSILON && pointerTargetStrength <= POINTER_EPSILON) {
        pointerX = uvX
        pointerY = uvY
      }
      pointerTargetX = uvX
      pointerTargetY = uvY
      pointerTargetStrength = active ? 1 : 0
      if (!options.paused && !contextLost) {
        ensureLoop()
      }
    },

    triggerImpulse(normX: number, normY: number): void {
      if (disposed || !options.interactive || options.paused || contextLost) return
      const uvX = clamp(normX, 0, 1)
      const uvY = 1 - clamp(normY, 0, 1)

      let chosen = -1
      let oldestAge = -1
      for (let i = 0; i < 3; i += 1) {
        const slot = ripples[i]!
        if (!slot.active) {
          chosen = i
          break
        }
        if (slot.age > oldestAge) {
          oldestAge = slot.age
          chosen = i
        }
      }
      const index = chosen >= 0 ? chosen : nextRippleCursor % 3
      nextRippleCursor = (index + 1) % 3
      const target = ripples[index]!
      target.x = uvX
      target.y = uvY
      target.age = 0
      target.active = true

      ensureLoop()
    },

    dispose(): void {
      if (disposed) return
      disposed = true
      cancelLoop()
      onContextLostChange = undefined
      if (resizeObserver) {
        resizeObserver.disconnect()
        resizeObserver = null
      } else if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleWindowResize)
      }
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      canvas.removeEventListener('webglcontextrestored', handleContextRestored)
      releaseResources()
    },
  }
}
