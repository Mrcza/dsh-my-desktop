/**
 * Isolated desktop background & local wallpaper layer for `@local/dsh-my-desktop`.
 *
 * - Renders the 3 built-in presets (`minimal`, `glow`, `dotgrid`) tailored to
 *   DSH's active light/dark theme.
 * - Renders local image wallpapers across all 5 Windows display modes (`fill`,
 *   `fit`, `stretch`, `tile`, `center`), edge fill color, independent scrim
 *   darkening overlay, and dynamic negative-inset blur edge-bleed compensation
 *   (`calc(-2.5 * var(--lp-blur-px))`).
 * - Crossfades cleanly when `imageVersion` changes by retaining the previous
 *   loaded wallpaper underneath until the new image fires `onload`, eliminating
 *   preset flash jumps.
 * - Samples loaded wallpaper pixels on a `32×32` offscreen Canvas to determine
 *   perceived luminance (`'light-photo'` vs `'dark-photo'`) and dominant accent
 *   (`--lp-wallpaper-accent`), enabling automatic subtle edge vignette protection
 *   on high-brightness snow/sky photographs when scrim is low.
 */
import type React from 'react'
import { memo, useEffect, useRef, useState } from 'react'
import { WALLPAPER_API_PATH, type BackgroundConfig } from '../../shared/types.ts'
import {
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

export type WallpaperLoadState = 'idle' | 'loaded' | 'missing'

export interface BackgroundLayerProps {
  readonly config: BackgroundConfig
  readonly colorScheme: 'light' | 'dark'
  readonly onWallpaperStateChange?: (state: WallpaperLoadState) => void
  readonly onWallpaperAnalysisChange?: (analysis: WallpaperAnalysis | null) => void
}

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

  const [status, setStatus] = useState<WallpaperLoadState>('idle')
  const [displayedUrl, setDisplayedUrl] = useState<string | null>(null)
  const [previousUrl, setPreviousUrl] = useState<string | null>(null)
  const [analysis, setAnalysis] = useState<WallpaperAnalysis | null>(null)

  const displayedUrlRef = useRef<string | null>(null)
  displayedUrlRef.current = displayedUrl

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
      // so replacing a wallpaper crossfades smoothly without flashing back to preset.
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
    }, 420)
    return () => {
      window.clearTimeout(timer)
    }
  }, [previousUrl, status, displayedUrl, imageUrl])

  const hasVisibleImage =
    imageUrl !== null && status !== 'missing' && (displayedUrl !== null || previousUrl !== null)
  const fallbackPreset = safe.mode === 'image' ? 'glow' : safe.preset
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
      data-bg-preset={fallbackPreset}
      data-color-scheme={colorScheme}
      data-wallpaper-tone={analysis?.tone}
      style={blurCssVar}
      aria-hidden="true"
    >
      {/* Always render preset underneath so initial mount and 404 fallback are instant. */}
      <div className={`dsh-lp-preset-${fallbackPreset}`} />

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
