/**
 * Isolated desktop background & local wallpaper layer for `dsh-my-desktop`.
 *
 * - Renders the 6 built-in living atmospheric presets (`minimal`, `glow`,
 *   `dotgrid`, `aurora`, `horizon`, `studiofilm`) via `PresetBackdrop` with
 *   dynamic generative color palettes, GPU-only ambient animations, and smooth
 *   700ms crossfades when switching presets or palettes (including slideshows).
 * - Renders local & curated image wallpapers across all 5 Windows display modes
 *   (`fill`, `fit`, `stretch`, `tile`, `center`), edge fill color, independent
 *   scrim darkening overlay, and dynamic negative-inset blur edge-bleed
 *   compensation (`calc(-2.5 * var(--lp-blur-px))`).
 * - Crossfades cleanly when `imageVersion` or `wallpaperId` changes by
 *   retaining the previous loaded wallpaper underneath until the new image
 *   fires `onload`, eliminating preset flash jumps.
 * - Automatically pauses ambient animations when the desktop is inactive,
 *   the document tab is hidden, or `reduceMotion` is enabled.
 * - Samples loaded wallpaper pixels on a `32×32` offscreen Canvas to determine
 *   perceived luminance (`'light-photo'` vs `'dark-photo'`) and dominant accent
 *   (`--lp-wallpaper-accent`), enabling automatic subtle edge vignette protection
 *   on high-brightness snow/sky photographs when scrim is low.
 */
import type React from 'react'
import { memo, useEffect, useRef, useState } from 'react'
import {
  WALLPAPER_API_PATH,
  type BackgroundConfig,
  type BackgroundPreset,
  type PresetPaletteId,
  type StudioAtmospherePreset,
} from '../../shared/types.ts'
import { resolveStudioPreset } from '../../shared/preset-theme.ts'
import {
  DEFAULT_BACKGROUND_CONFIG,
  buildScrimLayerStyle,
  buildVignetteLayerStyle,
  buildWallpaperLayerStyle,
  buildWallpaperUrl,
  sanitizeBackgroundConfig,
} from '../../shared/background.ts'
import {
  LIGHT_PHOTO_LOW_SCRIM_THRESHOLD,
  WALLPAPER_SAMPLE_SIZE,
  analyzeWallpaperPixels,
  type WallpaperAnalysis,
} from '../../shared/wallpaper-analysis.ts'
import { PresetBackdrop } from './PresetBackdrop.tsx'

export type WallpaperLoadState = 'idle' | 'loaded' | 'missing'

export interface BackgroundLayerProps {
  readonly config: BackgroundConfig
  readonly colorScheme: 'light' | 'dark'
  readonly isDesktopActive?: boolean
  readonly reduceMotion?: boolean
  readonly onWallpaperStateChange?: (state: WallpaperLoadState) => void
  readonly onWallpaperAnalysisChange?: (analysis: WallpaperAnalysis | null) => void
}

interface PresetLayerState {
  readonly preset: BackgroundPreset
  readonly palette?: PresetPaletteId
  readonly customColor?: string
  readonly colorScheme: 'light' | 'dark'
  readonly key: string
}

const PRESET_CROSSFADE_SETTLE_MS = 780
const IMAGE_CROSSFADE_SETTLE_MS = 680

function sampleImageElement(img: HTMLImageElement): WallpaperAnalysis | null {
  if (typeof document === 'undefined') return null
  try {
    const canvas = document.createElement('canvas')
    canvas.width = WALLPAPER_SAMPLE_SIZE
    canvas.height = WALLPAPER_SAMPLE_SIZE
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.drawImage(img, 0, 0, WALLPAPER_SAMPLE_SIZE, WALLPAPER_SAMPLE_SIZE)
    const { data } = ctx.getImageData(0, 0, WALLPAPER_SAMPLE_SIZE, WALLPAPER_SAMPLE_SIZE)
    return analyzeWallpaperPixels(data, WALLPAPER_SAMPLE_SIZE, WALLPAPER_SAMPLE_SIZE)
  } catch {
    // Tainted canvas or unsupported headless context — degrade gracefully.
    return null
  }
}

/**
 * Render the isolated non-interactive desktop background stack.
 */
function BackgroundLayerInner({
  config,
  colorScheme,
  isDesktopActive = true,
  reduceMotion = false,
  onWallpaperStateChange,
  onWallpaperAnalysisChange,
}: BackgroundLayerProps): React.ReactElement {
  const safe = sanitizeBackgroundConfig(config)
  // In `image` mode, `wallpaperId: 'default'` selects the bundled FiatCar photo
  // (`?default=1`), `wallpaperId: 'wp-...'` selects a saved library item, and
  // `wallpaperId: null` preserves legacy single-slot behavior.
  const imageUrl =
    safe.mode === 'image'
      ? buildWallpaperUrl(safe.imageVersion, WALLPAPER_API_PATH, safe.wallpaperId)
      : null

  const [documentHidden, setDocumentHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState === 'hidden' : false,
  )

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onVisibilityChange = (): void => {
      setDocumentHidden(document.visibilityState === 'hidden')
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  const motionPaused = !isDesktopActive || documentHidden || reduceMotion
  const presetAnimated = safe.presetAnimated !== false && !reduceMotion
  const presetInteractive = safe.presetInteractive !== false && !reduceMotion
  const presetMotionSpeed = safe.presetMotionSpeed ?? 'gentle'

  const [status, setStatus] = useState<WallpaperLoadState>('idle')
  const [displayedUrl, setDisplayedUrl] = useState<string | null>(null)
  const [previousUrl, setPreviousUrl] = useState<string | null>(null)
  const [analysis, setAnalysis] = useState<WallpaperAnalysis | null>(null)

  const displayedUrlRef = useRef<string | null>(null)
  displayedUrlRef.current = displayedUrl

  // Preset crossfade state: key strictly by the 4 studio worlds so palette,
  // custom hue slider, and colorScheme changes morph smoothly in-place via
  // each engine's RGB lerp without tearing down WebGL/Canvas contexts.
  const fallbackPreset: BackgroundPreset =
    safe.mode === 'image' ? DEFAULT_BACKGROUND_CONFIG.preset : safe.preset
  const effectiveStudioPreset: StudioAtmospherePreset = resolveStudioPreset(fallbackPreset)
  const presetKey = effectiveStudioPreset
  const currentPresetRef = useRef<PresetLayerState>({
    preset: effectiveStudioPreset,
    palette: safe.presetPalette,
    customColor: safe.presetCustomColor,
    colorScheme,
    key: presetKey,
  })
  // Keep departing snapshot fresh when staying in the same world so a later
  // world switch crossfades from the colors actually on screen.
  if (currentPresetRef.current.key === presetKey) {
    currentPresetRef.current = {
      preset: effectiveStudioPreset,
      palette: safe.presetPalette,
      customColor: safe.presetCustomColor,
      colorScheme,
      key: presetKey,
    }
  }
  const latestPresetMetaRef = useRef({
    preset: effectiveStudioPreset,
    palette: safe.presetPalette,
    customColor: safe.presetCustomColor,
    colorScheme,
    mode: safe.mode,
    reduceMotion,
  })
  latestPresetMetaRef.current = {
    preset: effectiveStudioPreset,
    palette: safe.presetPalette,
    customColor: safe.presetCustomColor,
    colorScheme,
    mode: safe.mode,
    reduceMotion,
  }
  const presetFadeRafRef = useRef<number | null>(null)
  const presetFadeTimerRef = useRef<number | null>(null)
  const [previousPreset, setPreviousPreset] = useState<PresetLayerState | null>(null)
  const [presetFadeIn, setPresetFadeIn] = useState<boolean>(true)

  const clearPresetFadeTimers = (): void => {
    if (presetFadeRafRef.current !== null) {
      window.cancelAnimationFrame(presetFadeRafRef.current)
      presetFadeRafRef.current = null
    }
    if (presetFadeTimerRef.current !== null) {
      window.clearTimeout(presetFadeTimerRef.current)
      presetFadeTimerRef.current = null
    }
  }

  useEffect(() => () => {
    clearPresetFadeTimers()
  }, [])

  useEffect(() => {
    const prev = currentPresetRef.current
    if (prev.key === presetKey) return
    const meta = latestPresetMetaRef.current
    const nextState: PresetLayerState = {
      preset: meta.preset,
      palette: meta.palette,
      customColor: meta.customColor,
      colorScheme: meta.colorScheme,
      key: presetKey,
    }
    currentPresetRef.current = nextState

    clearPresetFadeTimers()
    if (meta.mode === 'preset' && !meta.reduceMotion) {
      setPreviousPreset(prev)
      setPresetFadeIn(false)
      presetFadeRafRef.current = window.requestAnimationFrame(() => {
        presetFadeRafRef.current = null
        setPresetFadeIn(true)
      })
      presetFadeTimerRef.current = window.setTimeout(() => {
        presetFadeTimerRef.current = null
        setPreviousPreset(null)
      }, PRESET_CROSSFADE_SETTLE_MS)
      return
    }
    setPreviousPreset(null)
    setPresetFadeIn(true)
  }, [presetKey])

  useEffect(() => {
    if (safe.mode !== 'preset' || reduceMotion) {
      clearPresetFadeTimers()
      setPreviousPreset(null)
      setPresetFadeIn(true)
    }
  }, [safe.mode, reduceMotion])

  useEffect(() => {
    if (!imageUrl) {
      setStatus('idle')
      setDisplayedUrl(null)
      setPreviousUrl(null)
      setAnalysis(null)
      onWallpaperStateChange?.('idle')
      onWallpaperAnalysisChange?.(null)
      return
    }

    let cancelled = false
    const prevLoaded = displayedUrlRef.current
    if (prevLoaded && prevLoaded !== imageUrl) {
      // Keep the previously loaded wallpaper visible while the next version loads
      // so replacing or cycling a wallpaper crossfades smoothly without flashing preset.
      setPreviousUrl(prevLoaded)
    }

    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      const sampled = sampleImageElement(img)
      setDisplayedUrl(imageUrl)
      setStatus('loaded')
      setAnalysis(sampled)
      onWallpaperStateChange?.('loaded')
      onWallpaperAnalysisChange?.(sampled)
    }
    img.onerror = () => {
      if (cancelled) return
      setDisplayedUrl(null)
      setPreviousUrl(null)
      setStatus('missing')
      setAnalysis(null)
      onWallpaperStateChange?.('missing')
      onWallpaperAnalysisChange?.(null)
    }
    img.src = imageUrl

    return () => {
      cancelled = true
      img.onload = null
      img.onerror = null
    }
  }, [imageUrl, onWallpaperStateChange, onWallpaperAnalysisChange])

  // Clear the crossfade underlay after the transition settles.
  useEffect(() => {
    if (!previousUrl || status !== 'loaded' || displayedUrl !== imageUrl) return undefined
    const timer = window.setTimeout(() => {
      setPreviousUrl(null)
    }, IMAGE_CROSSFADE_SETTLE_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [previousUrl, status, displayedUrl, imageUrl])

  const hasVisibleImage =
    imageUrl !== null && status !== 'missing' && (displayedUrl !== null || previousUrl !== null)
  const currentStyle =
    displayedUrl !== null && status !== 'missing'
      ? buildWallpaperLayerStyle(safe, displayedUrl)
      : undefined
  const previousStyle =
    previousUrl !== null && status !== 'missing'
      ? buildWallpaperLayerStyle(safe, previousUrl)
      : undefined
  const scrimStyle = hasVisibleImage ? buildScrimLayerStyle(safe) : undefined
  const userVignetteStyle = hasVisibleImage ? buildVignetteLayerStyle(safe) : undefined

  const enableLightPhotoVignette =
    hasVisibleImage &&
    analysis?.tone === 'light-photo' &&
    safe.scrimOpacity < LIGHT_PHOTO_LOW_SCRIM_THRESHOLD

  const blurCssVar = { '--lp-blur-px': `${safe.blurPx}px` } as React.CSSProperties
  const isBlurred = safe.blurPx > 0
  const isTransitioning = previousUrl !== null || (imageUrl !== null && (status !== 'loaded' || displayedUrl !== imageUrl))

  return (
    <div
      className="dsh-lp-bg-layer"
      data-bg-mode={hasVisibleImage ? 'image' : 'preset'}
      data-bg-preset={effectiveStudioPreset}
      data-color-scheme={colorScheme}
      data-wallpaper-tone={analysis?.tone}
      style={blurCssVar}
      aria-hidden="true"
    >
      {/* Always render living preset underneath so initial mount and 404 fallback are instant. */}
      {previousPreset && (
        <div
          key={`prev-${previousPreset.key}`}
          className="dsh-lp-preset-layer is-previous"
        >
          <PresetBackdrop
            preset={previousPreset.preset}
            palette={previousPreset.palette}
            customColor={previousPreset.customColor}
            colorScheme={previousPreset.colorScheme}
            animated={presetAnimated}
            motionSpeed={presetMotionSpeed}
            paused={motionPaused}
            interactive={false}
            variant="canvas"
          />
        </div>
      )}
      <div
        key={`cur-${presetKey}`}
        className="dsh-lp-preset-layer is-current"
        style={previousPreset ? { opacity: presetFadeIn ? 1 : 0 } : undefined}
      >
        <PresetBackdrop
          preset={effectiveStudioPreset}
          palette={safe.presetPalette}
          customColor={safe.presetCustomColor}
          colorScheme={colorScheme}
          animated={presetAnimated}
          motionSpeed={presetMotionSpeed}
          paused={motionPaused || hasVisibleImage}
          interactive={presetInteractive}
          variant="canvas"
        />
      </div>

      {previousStyle && (
        <div
          className="dsh-lp-wallpaper-canvas is-previous"
          data-wallpaper-fit={safe.imageFit}
          data-blurred={isBlurred ? 'true' : undefined}
          data-transitioning="true"
          style={{
            backgroundImage: previousStyle.backgroundImage,
            backgroundSize: previousStyle.backgroundSize,
            backgroundPosition: previousStyle.backgroundPosition,
            backgroundRepeat: previousStyle.backgroundRepeat,
            backgroundColor: previousStyle.backgroundColor,
            filter: previousStyle.filter,
            inset: previousStyle.inset,
            opacity: 1,
          }}
        />
      )}

      {currentStyle && (
        <div
          className="dsh-lp-wallpaper-canvas is-current"
          data-wallpaper-fit={safe.imageFit}
          data-blurred={isBlurred ? 'true' : undefined}
          data-transitioning={isTransitioning ? 'true' : undefined}
          style={{
            backgroundImage: currentStyle.backgroundImage,
            backgroundSize: currentStyle.backgroundSize,
            backgroundPosition: currentStyle.backgroundPosition,
            backgroundRepeat: currentStyle.backgroundRepeat,
            backgroundColor: currentStyle.backgroundColor,
            filter: currentStyle.filter,
            inset: currentStyle.inset,
            opacity: status === 'loaded' && displayedUrl === imageUrl ? 1 : 0,
          }}
        />
      )}

      {hasVisibleImage && scrimStyle && scrimStyle.opacity > 0 && (
        <div
          className="dsh-lp-scrim"
          style={{
            backgroundColor: scrimStyle.backgroundColor,
            opacity: status === 'loaded' || previousUrl !== null ? scrimStyle.opacity : 0,
          }}
        />
      )}

      {hasVisibleImage && userVignetteStyle && userVignetteStyle.opacity > 0 && (
        <div
          className="dsh-lp-wallpaper-user-vignette"
          style={{
            background: userVignetteStyle.background,
            opacity: status === 'loaded' || previousUrl !== null ? userVignetteStyle.opacity : 0,
          }}
        />
      )}

      {hasVisibleImage && (
        <div
          className="dsh-lp-wallpaper-vignette"
          data-active={enableLightPhotoVignette ? 'true' : undefined}
        />
      )}
    </div>
  )
}

export const BackgroundLayer = memo(BackgroundLayerInner)
