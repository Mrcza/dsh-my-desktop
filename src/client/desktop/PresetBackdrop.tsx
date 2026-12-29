/**
 * Hybrid GPU / Retina Canvas 2D atmospheric backdrop renderer (`PresetBackdrop`)
 * for `dsh-my-desktop`.
 *
 * Maps any persisted `BackgroundPreset` (including legacy merged v1 IDs) onto
 * one of the 4 distinct next-gen atmospheric worlds:
 * - `glow` (Prism Sanctuary): WebGL2/WebGL1 sculpted glass domes & prism glow shader
 * - `dotgrid` (Kinetic Matrix): Retina Canvas 2D inharmonic wave dot matrix
 * - `horizon` (Alpine Horizon): Retina Canvas 2D 5-layer ridges + spatial parallax
 * - `caustics` (Liquid Caustics): WebGL2/WebGL1 4-iteration optical caustics shader
 *
 * `variant="card"` NEVER allocates a WebGL or Canvas 2D context — it renders
 * lightweight artistic CSS/SVG thumbnails tinted live with `PresetThemeTokens`.
 * The same CSS/SVG layers also act as a seamless fallback if WebGL fails to
 * initialize or loses context.
 */
import type React from 'react'
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type {
  BackgroundPreset,
  PresetMotionSpeed,
  PresetPaletteId,
  StudioAtmospherePreset,
} from '../../shared/types.ts'
import {
  buildPresetThemeTokens,
  getMotionDurationMultiplier,
  resolveStudioPreset,
  type PresetThemeTokens,
} from '../../shared/preset-theme.ts'
import {
  createWebGLAtmosphere,
  type AtmosphereEngineHandle,
} from './atmosphere/webgl-engine.ts'
import {
  createDotgridCanvas,
  type CanvasAtmosphereHandle,
} from './atmosphere/dotgrid-canvas.ts'
import { createHorizonCanvas } from './atmosphere/horizon-canvas.ts'
import { isBlankDesktopTarget } from './motion-state.ts'

export interface PresetBackdropProps {
  readonly preset: BackgroundPreset
  readonly palette?: PresetPaletteId
  readonly customColor?: string
  readonly colorScheme: 'light' | 'dark'
  readonly animated?: boolean
  readonly motionSpeed?: PresetMotionSpeed
  readonly paused?: boolean
  readonly interactive?: boolean
  readonly variant?: 'canvas' | 'preview' | 'card'
  readonly className?: string
}

type EngineKind = 'webgl' | '2d'
type EngineSlot = 'webgl' | 'dotgrid' | 'horizon'

type EngineInstance =
  | {
      readonly kind: 'webgl'
      readonly handle: AtmosphereEngineHandle
    }
  | {
      readonly kind: 'canvas'
      readonly preset: 'dotgrid' | 'horizon'
      readonly handle: CanvasAtmosphereHandle
    }

interface LatestEngineOptions {
  readonly studioPreset: StudioAtmospherePreset
  readonly tokens: PresetThemeTokens
  readonly colorScheme: 'light' | 'dark'
  readonly animated: boolean
  readonly motionSpeed: PresetMotionSpeed
  readonly paused: boolean
  readonly interactive: boolean
  readonly variant: 'canvas' | 'preview' | 'card'
}

interface NormalizedPoint {
  readonly nx: number
  readonly ny: number
  readonly inside: boolean
}

function normalizePointerPoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): NormalizedPoint | null {
  if (rect.width <= 0 || rect.height <= 0) return null
  const rawX = (clientX - rect.left) / rect.width
  const rawY = (clientY - rect.top) / rect.height
  const inside = rawX >= 0 && rawX <= 1 && rawY >= 0 && rawY <= 1
  return {
    nx: Math.max(0, Math.min(1, rawX)),
    ny: Math.max(0, Math.min(1, rawY)),
    inside,
  }
}

function FallbackLayers({
  studioPreset,
  tokens,
  mistGradBackId,
  mistGradFrontId,
}: {
  readonly studioPreset: StudioAtmospherePreset
  readonly tokens: PresetThemeTokens
  readonly mistGradBackId: string
  readonly mistGradFrontId: string
}): React.ReactElement {
  if (studioPreset === 'glow') {
    return (
      <>
        <div className="dsh-lp-prism-ambient" />
        <div className="dsh-lp-prism-arc is-1" />
        <div className="dsh-lp-prism-arc is-2" />
        <div className="dsh-lp-prism-arc is-3" />
        <div className="dsh-lp-prism-glint" />
      </>
    )
  }

  if (studioPreset === 'dotgrid') {
    return (
      <>
        <div className="dsh-lp-dotgrid-beam is-1" />
        <div className="dsh-lp-dotgrid-beam is-2" />
        <div className="dsh-lp-dotgrid-matrix" />
      </>
    )
  }

  if (studioPreset === 'caustics') {
    return (
      <>
        <div className="dsh-lp-caustics-pool" />
        <div className="dsh-lp-caustics-mesh is-1" />
        <div className="dsh-lp-caustics-mesh is-2" />
        <div className="dsh-lp-caustics-prism" />
      </>
    )
  }

  // `horizon`: 5 procedural-style depth-ordered alpine ridges + backlit rim-light crests + mist
  return (
    <>
      <div className="dsh-lp-horizon-celestial" />
      <svg
        className="dsh-lp-horizon-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={mistGradBackId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tokens.mistColor} stopOpacity="0" />
            <stop offset="50%" stopColor={tokens.mistColor} stopOpacity="0.58" />
            <stop offset="100%" stopColor={tokens.mistColor} stopOpacity="0" />
          </linearGradient>
          <linearGradient id={mistGradFrontId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tokens.mistColor} stopOpacity="0" />
            <stop offset="52%" stopColor={tokens.mistColor} stopOpacity="0.46" />
            <stop offset="100%" stopColor={tokens.mistColor} stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Layer 1 (farthest) */}
        <path
          d="M-60 545 C160 455 340 500 580 432 C820 364 1090 468 1500 402 L1500 940 L-60 940 Z"
          fill={tokens.mountainLayers[0]}
        />
        <path
          d="M-60 545 C160 455 340 500 580 432 C820 364 1090 468 1500 402"
          fill="none"
          stroke={tokens.rimLightColor}
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        {/* Back valley mist */}
        <rect
          x="-120"
          y="468"
          width="1680"
          height="150"
          fill={`url(#${mistGradBackId})`}
        />
        {/* Layer 2 */}
        <path
          d="M-60 608 C210 525 450 582 720 506 C975 435 1225 538 1500 484 L1500 940 L-60 940 Z"
          fill={tokens.mountainLayers[1]}
        />
        <path
          d="M-60 608 C210 525 450 582 720 506 C975 435 1225 538 1500 484"
          fill="none"
          stroke={tokens.rimLightColor}
          strokeOpacity="0.42"
          strokeWidth="2"
        />
        {/* Layer 3 (mid) */}
        <path
          d="M-60 668 C250 598 525 654 810 578 C1080 508 1280 606 1500 554 L1500 940 L-60 940 Z"
          fill={tokens.mountainLayers[2]}
        />
        <path
          d="M-60 668 C250 598 525 654 810 578 C1080 508 1280 606 1500 554"
          fill="none"
          stroke={tokens.rimLightColor}
          strokeOpacity="0.32"
          strokeWidth="1.8"
        />
        {/* Front valley mist */}
        <rect
          x="-120"
          y="610"
          width="1680"
          height="145"
          fill={`url(#${mistGradFrontId})`}
        />
        {/* Layer 4 */}
        <path
          d="M-60 730 C280 668 565 726 895 648 C1145 590 1335 676 1500 632 L1500 940 L-60 940 Z"
          fill={tokens.mountainLayers[3]}
        />
        <path
          d="M-60 730 C280 668 565 726 895 648 C1145 590 1335 676 1500 632"
          fill="none"
          stroke={tokens.rimLightColor}
          strokeOpacity="0.24"
          strokeWidth="1.6"
        />
        {/* Layer 5 (nearest) */}
        <path
          d="M-60 792 C320 740 620 790 960 726 C1200 682 1360 748 1500 714 L1500 940 L-60 940 Z"
          fill={tokens.mountainLayers[4]}
        />
        <path
          d="M-60 792 C320 740 620 790 960 726 C1200 682 1360 748 1500 714"
          fill="none"
          stroke={tokens.rimLightColor}
          strokeOpacity="0.18"
          strokeWidth="1.4"
        />
      </svg>
    </>
  )
}

function PresetBackdropInner({
  preset,
  palette,
  customColor,
  colorScheme,
  animated = true,
  motionSpeed = 'gentle',
  paused = false,
  interactive = true,
  variant = 'canvas',
  className,
}: PresetBackdropProps): React.ReactElement {
  const uid = useId().replace(/:/gu, '')
  const studioPreset = resolveStudioPreset(preset)
  const engineKind: EngineKind =
    studioPreset === 'glow' || studioPreset === 'caustics' ? 'webgl' : '2d'
  const engineSlot: EngineSlot =
    engineKind === 'webgl' ? 'webgl' : studioPreset === 'dotgrid' ? 'dotgrid' : 'horizon'
  const useCanvas = variant === 'canvas' || variant === 'preview'
  const resolutionScale = variant === 'preview' ? 0.85 : 0.7

  const tokens = useMemo(
    () => buildPresetThemeTokens(studioPreset, palette, customColor, colorScheme),
    [studioPreset, palette, customColor, colorScheme],
  )
  const motionScale = getMotionDurationMultiplier(motionSpeed)

  const style = useMemo(
    () =>
      ({
        ...tokens.cssVars,
        '--lp-motion-scale': String(motionScale),
      }) as React.CSSProperties,
    [tokens.cssVars, motionScale],
  )

  const rootRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const engineRef = useRef<EngineInstance | null>(null)
  const [webglFallback, setWebglFallback] = useState(false)

  const latestOptionsRef = useRef<LatestEngineOptions>({
    studioPreset,
    tokens,
    colorScheme,
    animated,
    motionSpeed,
    paused,
    interactive,
    variant,
  })
  latestOptionsRef.current = {
    studioPreset,
    tokens,
    colorScheme,
    animated,
    motionSpeed,
    paused,
    interactive,
    variant,
  }

  const handleContextLostChange = useCallback((lost: boolean): void => {
    setWebglFallback(lost)
  }, [])

  // Mount/recreate the backing engine only when `engineSlot` (`webgl` | `dotgrid` | `horizon`)
  // or `variant` changes. Switching `glow` <-> `caustics` swaps shaders inside the same WebGL
  // context via `handle.update(...)`, while `key={engineKind}` on `<canvas>` guarantees a fresh
  // DOM element whenever crossing between WebGL and Canvas 2D contexts.
  useEffect(() => {
    if (!useCanvas) {
      if (engineRef.current) {
        engineRef.current.handle.dispose()
        engineRef.current = null
      }
      setWebglFallback(false)
      return undefined
    }

    const canvas = canvasRef.current
    if (!canvas) return undefined

    setWebglFallback(false)
    const opts = latestOptionsRef.current
    const engineVariant: 'canvas' | 'preview' =
      variant === 'preview' ? 'preview' : 'canvas'
    const engineScale = engineVariant === 'preview' ? 0.85 : 0.7

    let instance: EngineInstance | null = null

    if (engineSlot === 'webgl') {
      const initialWebGLPreset: 'glow' | 'caustics' =
        opts.studioPreset === 'caustics' ? 'caustics' : 'glow'
      const handle = createWebGLAtmosphere(canvas, {
        preset: initialWebGLPreset,
        tokens: opts.tokens,
        colorScheme: opts.colorScheme,
        animated: opts.animated,
        motionSpeed: opts.motionSpeed,
        paused: opts.paused,
        interactive: opts.interactive,
        resolutionScale: engineScale,
        onContextLostChange: handleContextLostChange,
      })
      if (handle) {
        instance = { kind: 'webgl', handle }
      }
    } else if (engineSlot === 'dotgrid') {
      const handle = createDotgridCanvas(canvas, {
        tokens: opts.tokens,
        colorScheme: opts.colorScheme,
        animated: opts.animated,
        motionSpeed: opts.motionSpeed,
        paused: opts.paused,
        interactive: opts.interactive,
        variant: engineVariant,
      })
      if (handle) {
        instance = { kind: 'canvas', preset: 'dotgrid', handle }
      }
    } else {
      const handle = createHorizonCanvas(canvas, {
        tokens: opts.tokens,
        colorScheme: opts.colorScheme,
        animated: opts.animated,
        motionSpeed: opts.motionSpeed,
        paused: opts.paused,
        interactive: opts.interactive,
        variant: engineVariant,
      })
      if (handle) {
        instance = { kind: 'canvas', preset: 'horizon', handle }
      }
    }

    if (!instance) {
      engineRef.current = null
      setWebglFallback(true)
      return undefined
    }

    engineRef.current = instance
    return () => {
      instance.handle.dispose()
      if (engineRef.current === instance) {
        engineRef.current = null
      }
    }
  }, [engineSlot, variant, useCanvas, handleContextLostChange])

  // Lightweight live uniform/shader/state update WITHOUT recreating the WebGL context.
  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    if (engine.kind === 'webgl') {
      const webglPreset: 'glow' | 'caustics' =
        studioPreset === 'caustics' ? 'caustics' : 'glow'
      engine.handle.update({
        preset: webglPreset,
        tokens,
        colorScheme,
        animated,
        motionSpeed,
        paused,
        interactive,
        resolutionScale,
        onContextLostChange: handleContextLostChange,
      })
    } else {
      engine.handle.update({
        tokens,
        colorScheme,
        animated,
        motionSpeed,
        paused,
        interactive,
        variant: variant === 'preview' ? 'preview' : 'canvas',
      })
    }
    if (!interactive || paused) {
      engine.handle.setPointer(0.5, 0.5, false)
    }
  }, [
    studioPreset,
    tokens,
    colorScheme,
    animated,
    motionSpeed,
    paused,
    interactive,
    variant,
    resolutionScale,
    handleContextLostChange,
  ])

  // Passive desktop-level pointer & blank-canvas impulse bridge.
  useEffect(() => {
    if (variant !== 'canvas') return undefined
    if (!interactive || paused) {
      engineRef.current?.handle.setPointer(0.5, 0.5, false)
      return undefined
    }

    const handlePointerMove = (event: PointerEvent): void => {
      const el = rootRef.current
      const engine = engineRef.current
      if (!el || !engine) return
      const pt = normalizePointerPoint(event.clientX, event.clientY, el.getBoundingClientRect())
      if (!pt) return
      engine.handle.setPointer(pt.nx, pt.ny, pt.inside)
    }

    const handlePointerDown = (event: PointerEvent): void => {
      if (event.button !== 0 || !isBlankDesktopTarget(event.target)) return
      const el = rootRef.current
      const engine = engineRef.current
      if (!el || !engine) return
      const pt = normalizePointerPoint(event.clientX, event.clientY, el.getBoundingClientRect())
      if (!pt || !pt.inside) return
      engine.handle.triggerImpulse(pt.nx, pt.ny)
    }

    const handlePointerLeave = (): void => {
      engineRef.current?.handle.setPointer(0.5, 0.5, false)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    window.addEventListener('blur', handlePointerLeave, { passive: true })
    document.documentElement.addEventListener('pointerleave', handlePointerLeave, { passive: true })

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('blur', handlePointerLeave)
      document.documentElement.removeEventListener('pointerleave', handlePointerLeave)
    }
  }, [variant, interactive, paused])

  const handlePreviewPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      if (variant !== 'preview' || !interactive || paused) return
      const engine = engineRef.current
      if (!engine) return
      const pt = normalizePointerPoint(
        event.clientX,
        event.clientY,
        event.currentTarget.getBoundingClientRect(),
      )
      if (!pt) return
      engine.handle.setPointer(pt.nx, pt.ny, pt.inside)
    },
    [variant, interactive, paused],
  )

  const handlePreviewPointerLeave = useCallback((): void => {
    if (variant !== 'preview') return
    engineRef.current?.handle.setPointer(0.5, 0.5, false)
  }, [variant])

  const handlePreviewPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>): void => {
      if (variant !== 'preview' || !interactive || paused || event.button !== 0) return
      const engine = engineRef.current
      if (!engine) return
      const pt = normalizePointerPoint(
        event.clientX,
        event.clientY,
        event.currentTarget.getBoundingClientRect(),
      )
      if (!pt || !pt.inside) return
      engine.handle.triggerImpulse(pt.nx, pt.ny)
    },
    [variant, interactive, paused],
  )

  const rootClassName = className
    ? `dsh-lp-preset-backdrop dsh-lp-preset-${studioPreset} ${className}`
    : `dsh-lp-preset-backdrop dsh-lp-preset-${studioPreset}`

  const mistGradBackId = `dsh-lp-mist-back-${uid}`
  const mistGradFrontId = `dsh-lp-mist-front-${uid}`

  return (
    <div
      ref={rootRef}
      className={rootClassName}
      data-color-scheme={colorScheme}
      data-variant={variant}
      data-animated={animated ? 'true' : 'false'}
      data-paused={paused ? 'true' : undefined}
      data-interactive={interactive ? 'true' : 'false'}
      data-webgl-fallback={webglFallback ? 'true' : undefined}
      style={style}
      aria-hidden="true"
      onPointerMove={variant === 'preview' ? handlePreviewPointerMove : undefined}
      onPointerLeave={variant === 'preview' ? handlePreviewPointerLeave : undefined}
      onPointerDown={variant === 'preview' ? handlePreviewPointerDown : undefined}
    >
      {useCanvas && (
        <canvas
          key={engineKind}
          ref={canvasRef}
          className="dsh-lp-atmosphere-canvas"
          style={webglFallback ? { opacity: 0 } : undefined}
        />
      )}

      {(!useCanvas || webglFallback) && (
        <FallbackLayers
          studioPreset={studioPreset}
          tokens={tokens}
          mistGradBackId={mistGradBackId}
          mistGradFrontId={mistGradFrontId}
        />
      )}
    </div>
  )
}

export const PresetBackdrop = memo(PresetBackdropInner)
