/**
 * Isolated desktop background & local wallpaper layer for `@local/dsh-launchpad`.
 *
 * - Renders the 3 built-in presets (`minimal`, `glow`, `dotgrid`) tailored to
 *   DSH's active light/dark theme.
 * - Renders local image wallpapers across all 5 Windows display modes (`fill`,
 *   `fit`, `stretch`, `tile`, `center`), edge fill color, independent scrim
 *   darkening overlay, and blur with `scale(1.06)` edge-bleed compensation.
 * - Probes image loadability so a 404/corrupt wallpaper file automatically falls
 *   back to the built-in `glow` preset and reports `onWallpaperAvailabilityChange(false)`.
 */
import type React from 'react'
import { useEffect, useState } from 'react'
import type { BackgroundConfig } from '../../shared/types.ts'
import {
  buildScrimLayerStyle,
  buildWallpaperLayerStyle,
  buildWallpaperUrl,
  sanitizeBackgroundConfig,
} from '../../shared/background.ts'

export type WallpaperLoadState = 'idle' | 'loaded' | 'missing'

export interface BackgroundLayerProps {
  readonly config: BackgroundConfig
  readonly colorScheme: 'light' | 'dark'
  readonly onWallpaperStateChange?: (state: WallpaperLoadState) => void
}

/**
 * Render the isolated non-interactive desktop background stack.
 */
export function BackgroundLayer({
  config,
  colorScheme,
  onWallpaperStateChange,
}: BackgroundLayerProps): React.ReactElement {
  const safe = sanitizeBackgroundConfig(config)
  // `mode: 'image'` with `imageVersion: 0` means the user selected the local
  // wallpaper tab but has not uploaded a file yet. Do not probe the API in
  // that state (it would 404 and log a console error); keep the preset shown.
  const hasUploadedWallpaper = safe.mode === 'image' && safe.imageVersion > 0
  const imageUrl = hasUploadedWallpaper ? buildWallpaperUrl(safe.imageVersion) : null
  const [status, setStatus] = useState<WallpaperLoadState>('idle')

  useEffect(() => {
    if (!imageUrl) {
      setStatus('idle')
      onWallpaperStateChange?.('idle')
      return
    }

    let cancelled = false
    setStatus('idle')
    onWallpaperStateChange?.('idle')

    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      setStatus('loaded')
      onWallpaperStateChange?.('loaded')
    }
    img.onerror = () => {
      if (cancelled) return
      setStatus('missing')
      onWallpaperStateChange?.('missing')
    }
    img.src = imageUrl

    return () => {
      cancelled = true
      img.onload = null
      img.onerror = null
    }
  }, [imageUrl, onWallpaperStateChange])

  const showImage = imageUrl !== null && status !== 'missing'
  const fallbackPreset = safe.mode === 'image' ? 'glow' : safe.preset
  const wallpaperStyle = showImage ? buildWallpaperLayerStyle(safe, imageUrl) : undefined
  const scrimStyle = showImage ? buildScrimLayerStyle(safe) : undefined

  return (
    <div
      className="dsh-lp-bg-layer"
      data-bg-mode={showImage ? 'image' : 'preset'}
      data-bg-preset={fallbackPreset}
      data-color-scheme={colorScheme}
      aria-hidden="true"
    >
      {/* Always render preset underneath so loading transitions and 404 fallback are instant and flash-free. */}
      <div className={`dsh-lp-preset-${fallbackPreset}`} />

      {showImage && wallpaperStyle && (
        <>
          <div
            className="dsh-lp-wallpaper-canvas"
            data-wallpaper-fit={safe.imageFit}
            style={{
              backgroundImage: wallpaperStyle.backgroundImage,
              backgroundSize: wallpaperStyle.backgroundSize,
              backgroundPosition: wallpaperStyle.backgroundPosition,
              backgroundRepeat: wallpaperStyle.backgroundRepeat,
              backgroundColor: wallpaperStyle.backgroundColor,
              filter: wallpaperStyle.filter,
              transform: wallpaperStyle.transform,
              opacity: status === 'loaded' ? 1 : 0,
            }}
          />
          {scrimStyle && scrimStyle.opacity > 0 && (
            <div
              className="dsh-lp-scrim"
              style={{
                backgroundColor: scrimStyle.backgroundColor,
                opacity: status === 'loaded' ? scrimStyle.opacity : 0,
              }}
            />
          )}
        </>
      )}
    </div>
  )
}
