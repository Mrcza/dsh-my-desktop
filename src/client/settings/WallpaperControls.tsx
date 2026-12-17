/**
 * Reusable Background Preset & Windows-style Local Wallpaper Controls.
 *
 * Embedded inside `SettingsSection` (shared by both DSH native `settings.section`
 * and Launchpad's in-desktop quick settings drawer).
 *
 * Features:
 * - 3 visual preset cards (`minimal`, `glow`, `dotgrid`) with live mini-previews
 * - Drag-and-drop + file button local wallpaper upload with client-side MIME &
 *   25 MiB pre-validation against `/api/launchpad/wallpaper`
 * - `DELETE /api/launchpad/wallpaper` removal + 404 missing-file notice
 * - 5 Windows display fit modes (`fill`, `fit`, `stretch`, `tile`, `center`)
 * - Edge fill color swatches & picker for `fit` / `center`
 * - Scrim opacity (`0–60%`) and background blur (`0–16px`) sliders
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import { buildWallpaperLayerStyle, buildWallpaperUrl } from '../../shared/background.ts'
import {
  BACKGROUND_PRESETS,
  WALLPAPER_ALLOWED_MIMES,
  WALLPAPER_API_PATH,
  WALLPAPER_FIT_MODES,
  WALLPAPER_MAX_BYTES,
  type BackgroundConfig,
  type BackgroundPreset,
  type WallpaperErrorResponse,
  type WallpaperFitMode,
  type WallpaperMime,
} from '../../shared/types.ts'
import type { LaunchpadLocaleKey, LaunchpadTranslateFn } from '../i18n/index.ts'

export interface WallpaperControlsProps {
  readonly background: BackgroundConfig
  readonly wallpaperMissing?: boolean
  readonly onUpdateBackground: (patch: Partial<BackgroundConfig>) => void
  readonly onWallpaperMissingChange?: (missing: boolean) => void
  readonly colorScheme?: 'light' | 'dark'
  readonly t: LaunchpadTranslateFn
}

const ALLOWED_MIME_SET: ReadonlySet<string> = new Set(WALLPAPER_ALLOWED_MIMES)

const EXT_TO_MIME: Readonly<Record<string, WallpaperMime>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
}

const EDGE_COLOR_SWATCHES = [
  '#10141c',
  '#090b10',
  '#1c202a',
  '#252b3b',
  '#f4f5f7',
  '#e6ebf2',
] as const

function resolveUploadMime(file: File): WallpaperMime | null {
  const normalized = file.type.toLowerCase().trim()
  if (ALLOWED_MIME_SET.has(normalized)) {
    return normalized as WallpaperMime
  }
  const lowerName = file.name.toLowerCase()
  for (const [ext, mime] of Object.entries(EXT_TO_MIME)) {
    if (lowerName.endsWith(ext)) return mime
  }
  return null
}

function presetLabelKey(preset: BackgroundPreset): LaunchpadLocaleKey {
  switch (preset) {
    case 'minimal':
      return 'settings.preset.minimal'
    case 'glow':
      return 'settings.preset.glow'
    case 'dotgrid':
      return 'settings.preset.dotgrid'
  }
}

function fitModeLabelKey(mode: WallpaperFitMode): LaunchpadLocaleKey {
  switch (mode) {
    case 'fill':
      return 'settings.wallpaper.fit.fill'
    case 'fit':
      return 'settings.wallpaper.fit.fit'
    case 'stretch':
      return 'settings.wallpaper.fit.stretch'
    case 'tile':
      return 'settings.wallpaper.fit.tile'
    case 'center':
      return 'settings.wallpaper.fit.center'
  }
}

function FitModeGlyph({ mode }: { readonly mode: WallpaperFitMode }): React.ReactElement {
  switch (mode) {
    case 'fill':
      return (
        <svg viewBox="0 0 24 18" width="22" height="16" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
          <rect x="3" y="3" width="18" height="12" rx="1.5" fill="currentColor" fillOpacity="0.28" />
          <path d="M5 13l4.2-4.6 3 3.2 2.4-2.5L19 13H5Z" fill="currentColor" />
        </svg>
      )
    case 'fit':
      return (
        <svg viewBox="0 0 24 18" width="22" height="16" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
          <rect x="5" y="3.2" width="14" height="11.6" rx="1.4" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" />
        </svg>
      )
    case 'stretch':
      return (
        <svg viewBox="0 0 24 18" width="22" height="16" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M5 9h14M5 9l2.5-2.2M5 9l2.5 2.2M19 9l-2.5-2.2M19 9l-2.5 2.2" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'tile':
      return (
        <svg viewBox="0 0 24 18" width="22" height="16" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
          <rect x="4" y="4" width="7" height="4.2" rx="1" fill="currentColor" fillOpacity="0.45" />
          <rect x="13" y="4" width="7" height="4.2" rx="1" fill="currentColor" fillOpacity="0.45" />
          <rect x="4" y="9.8" width="7" height="4.2" rx="1" fill="currentColor" fillOpacity="0.45" />
          <rect x="13" y="9.8" width="7" height="4.2" rx="1" fill="currentColor" fillOpacity="0.45" />
        </svg>
      )
    case 'center':
      return (
        <svg viewBox="0 0 24 18" width="22" height="16" fill="none" aria-hidden="true">
          <rect x="1.5" y="1.5" width="21" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.2" />
          <rect x="7.5" y="5" width="9" height="8" rx="1.5" fill="currentColor" fillOpacity="0.45" stroke="currentColor" strokeWidth="1" />
        </svg>
      )
  }
}

/**
 * Miniature desktop thumbnail showing the look of each built-in background preset.
 */
function PresetPreview({
  preset,
  colorScheme,
}: {
  readonly preset: BackgroundPreset
  readonly colorScheme: 'light' | 'dark'
}): React.ReactElement {
  return (
    <div
      className={`dsh-lp-preset-thumb dsh-lp-preset-thumb--${preset}`}
      data-color-scheme={colorScheme}
      aria-hidden="true"
    >
      <div className="dsh-lp-preset-thumb-grid">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <div className="dsh-lp-preset-thumb-pill" />
    </div>
  )
}

function parseErrorPayload(text: string): WallpaperErrorResponse | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed === 'object' && parsed !== null && (parsed as { ok?: unknown }).ok === false) {
      return parsed as WallpaperErrorResponse
    }
    return null
  } catch {
    return null
  }
}

/**
 * Wallpaper & background preset control cluster for Launchpad settings.
 */
export function WallpaperControls({
  background,
  wallpaperMissing = false,
  onUpdateBackground,
  onWallpaperMissingChange,
  colorScheme = 'dark',
  t,
}: WallpaperControlsProps): React.ReactElement {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [localMissing, setLocalMissing] = useState(false)
  const scrimId = useId()
  const blurId = useId()
  const colorId = useId()
  const onMissingChangeRef = useRef(onWallpaperMissingChange)
  onMissingChangeRef.current = onWallpaperMissingChange
  const backgroundRef = useRef(background)
  backgroundRef.current = background
  const uploadingRef = useRef(false)

  // Verify local wallpaper availability when opened in `image` mode (e.g. inside DSH Settings).
  useEffect(() => {
    if (background.mode !== 'image' || background.imageVersion <= 0) {
      setLocalMissing(false)
      return undefined
    }
    let cancelled = false
    const url = buildWallpaperUrl(background.imageVersion)
    void fetch(url, { method: 'HEAD' })
      .then(async (res) => {
        // Chromium exposes a (empty) ReadableStream even on HEAD responses;
        // consume it instead of cancelling so the request completes cleanly.
        await res.text().catch(() => '')
        if (cancelled) return
        const missing = res.status === 404
        setLocalMissing(missing)
        onMissingChangeRef.current?.(missing)
      })
      .catch(() => {
        // Network errors keep current state rather than falsely asserting file deletion.
      })
    return () => {
      cancelled = true
    }
  }, [background.mode, background.imageVersion])

  const effectiveMissing = (wallpaperMissing || localMissing) && background.mode === 'image'
  const hasWallpaperImage =
    background.mode === 'image' && background.imageVersion > 0 && !effectiveMissing

  useEffect(() => {
    if (background.mode !== 'image' || background.imageVersion <= 0) {
      setConfirmRemove(false)
    }
  }, [background.mode, background.imageVersion])

  const uploadFile = useCallback(
    async (file: File): Promise<void> => {
      if (uploadingRef.current) return
      setErrorMessage(null)

      const mime = resolveUploadMime(file)
      if (mime === null) {
        setErrorMessage(t('settings.wallpaper.invalidType'))
        return
      }
      if (file.size > WALLPAPER_MAX_BYTES) {
        setErrorMessage(t('settings.wallpaper.tooLarge'))
        return
      }
      if (file.size === 0) {
        setErrorMessage(t('settings.wallpaper.invalidType'))
        return
      }

      uploadingRef.current = true
      setUploading(true)
      try {
        const res = await fetch(WALLPAPER_API_PATH, {
          method: 'POST',
          headers: { 'Content-Type': mime },
          body: file,
        })
        if (!res.ok) {
          const rawText = await res.text().catch(() => '')
          const payload = parseErrorPayload(rawText)
          if (res.status === 413 || payload?.error === 'file_too_large') {
            setErrorMessage(t('settings.wallpaper.tooLarge'))
          } else if (
            res.status === 415 ||
            payload?.error === 'unsupported_media_type' ||
            payload?.error === 'invalid_image'
          ) {
            setErrorMessage(t('settings.wallpaper.invalidType'))
          } else {
            setErrorMessage(
              t('settings.wallpaper.uploadFailed', {
                reason: payload?.message ?? `HTTP ${res.status}`,
              }),
            )
          }
          return
        }

        // Drain the response body so the browser releases the connection cleanly.
        await res.text().catch(() => '')
        setLocalMissing(false)
        onWallpaperMissingChange?.(false)
        onUpdateBackground({
          mode: 'image',
          // Use a monotonic cache-busting value derived from the latest known
          // version and the wall clock so concurrent tabs cannot collide on an
          // immutable `?v=` URL.
          imageVersion: Math.max(backgroundRef.current.imageVersion + 1, Date.now()),
        })
      } catch (error) {
        setErrorMessage(
          t('settings.wallpaper.uploadFailed', {
            reason: error instanceof Error ? error.message : String(error),
          }),
        )
      } finally {
        uploadingRef.current = false
        setUploading(false)
      }
    },
    [background.imageVersion, onUpdateBackground, onWallpaperMissingChange, t],
  )

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (uploadingRef.current) return
    if (file) {
      void uploadFile(file)
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>): void => {
    event.preventDefault()
    event.stopPropagation()
    setDragOver(false)
    if (uploadingRef.current) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      void uploadFile(file)
    }
  }

  const handleRemoveWallpaper = async (): Promise<void> => {
    if (uploadingRef.current || removing) return
    setRemoving(true)
    setErrorMessage(null)
    try {
      const res = await fetch(WALLPAPER_API_PATH, { method: 'DELETE' })
      const rawText = await res.text().catch(() => '')
      if (!res.ok) {
        const payload = parseErrorPayload(rawText)
        setErrorMessage(
          t('settings.wallpaper.removeFailed', {
            reason: payload?.message ?? `HTTP ${res.status}`,
          }),
        )
        return
      }
      setLocalMissing(false)
      onWallpaperMissingChange?.(false)
      setConfirmRemove(false)
      onUpdateBackground({ mode: 'preset' })
    } catch (error) {
      setErrorMessage(
        t('settings.wallpaper.removeFailed', {
          reason: error instanceof Error ? error.message : String(error),
        }),
      )
    } finally {
      setRemoving(false)
    }
  }

  const scrimPercent = Math.round(Math.min(0.6, Math.max(0, background.scrimOpacity)) * 100)
  const blurPx = Math.round(Math.min(16, Math.max(0, background.blurPx)))
  const showEdgeColor = background.imageFit === 'fit' || background.imageFit === 'center'
  const showRemoveWallpaper = background.mode === 'image' && background.imageVersion > 0
  const wallpaperPreviewUrl = buildWallpaperUrl(background.imageVersion)
  const previewLayerStyle = buildWallpaperLayerStyle(
    { ...background, blurPx: 0 },
    wallpaperPreviewUrl,
  )

  return (
    <div className="dsh-lp-wp-controls" data-color-scheme={colorScheme}>
      {/* Mode segmented toggle */}
      <div className="dsh-lp-segmented" role="tablist" aria-label={t('settings.backgroundTitle')}>
        <button
          type="button"
          role="tab"
          aria-selected={background.mode === 'preset'}
          className={`dsh-lp-segmented-btn${background.mode === 'preset' ? ' is-active' : ''}`}
          onClick={() => {
            onUpdateBackground({ mode: 'preset' })
          }}
        >
          {t('settings.modePreset')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={background.mode === 'image'}
          className={`dsh-lp-segmented-btn${background.mode === 'image' ? ' is-active' : ''}`}
          onClick={() => {
            onUpdateBackground({ mode: 'image' })
          }}
        >
          {t('settings.modeImage')}
        </button>
      </div>

      {/* 3 Built-in Background Preset cards */}
      <div className="dsh-lp-preset-grid" role="radiogroup" aria-label={t('settings.modePreset')}>
        {BACKGROUND_PRESETS.map((preset) => {
          const active = background.mode === 'preset' && background.preset === preset
          return (
            <button
              key={preset}
              type="button"
              role="radio"
              aria-checked={active}
              className={`dsh-lp-preset-card${active ? ' is-active' : ''}`}
              onClick={() => {
                onUpdateBackground({ mode: 'preset', preset })
              }}
            >
              <PresetPreview preset={preset} colorScheme={colorScheme} />
              <span className="dsh-lp-preset-name">{t(presetLabelKey(preset))}</span>
            </button>
          )
        })}
      </div>

      {/* Local Wallpaper Upload Zone & Preview */}
      <div className="dsh-lp-wp-upload-block">
        {effectiveMissing && (
          <div className="dsh-lp-inline-notice is-warn" role="status">
            <span>{t('settings.wallpaper.missingNotice')}</span>
          </div>
        )}

        {errorMessage && (
          <div className="dsh-lp-inline-notice is-error" role="alert">
            <span>{errorMessage}</span>
          </div>
        )}

        <div
          className={`dsh-lp-wp-dropzone${dragOver ? ' is-drag-over' : ''}${hasWallpaperImage ? ' has-image' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => {
            setDragOver(false)
          }}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={WALLPAPER_ALLOWED_MIMES.join(',')}
            hidden
            onChange={handleFileChange}
          />

          {hasWallpaperImage && (
            <div className="dsh-lp-wp-thumb" style={previewLayerStyle}>
              <img
                src={wallpaperPreviewUrl}
                alt=""
                className="dsh-lp-sr-only"
                onError={() => {
                  setLocalMissing(true)
                  onWallpaperMissingChange?.(true)
                }}
              />
            </div>
          )}

          <div className="dsh-lp-wp-dropzone-body">
            <div className="dsh-lp-wp-dropzone-hint">
              {uploading ? t('settings.wallpaper.uploading') : t('settings.wallpaper.dropHint')}
            </div>
            <div className="dsh-lp-wp-dropzone-actions">
              <button
                type="button"
                className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                disabled={uploading || removing}
                onClick={() => {
                  fileInputRef.current?.click()
                }}
              >
                {hasWallpaperImage
                  ? t('settings.wallpaper.replace')
                  : t('settings.wallpaper.upload')}
              </button>
              {showRemoveWallpaper && !confirmRemove && (
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
                  disabled={uploading || removing}
                  onClick={() => {
                    setConfirmRemove(true)
                  }}
                >
                  {t('settings.wallpaper.remove')}
                </button>
              )}
            </div>
          </div>
        </div>
        {showRemoveWallpaper && confirmRemove && (
          <div className="dsh-lp-wp-remove-confirm" role="group" aria-label={t('settings.wallpaper.remove')}>
            <div className="dsh-lp-inline-notice is-warn" role="status">
              <span>{t('settings.wallpaper.removeConfirmHint')}</span>
            </div>
            <div className="dsh-lp-wp-dropzone-actions">
              <button
                type="button"
                className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
                disabled={uploading || removing}
                onClick={() => {
                  void handleRemoveWallpaper()
                }}
              >
                {t('settings.wallpaper.removeConfirm')}
              </button>
              <button
                type="button"
                className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                disabled={removing}
                onClick={() => {
                  setConfirmRemove(false)
                }}
              >
                {t('settings.wallpaper.removeCancel')}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Windows 5 Fit Modes & Sliders (active when using image wallpaper) */}
      {background.mode === 'image' && background.imageVersion > 0 && (
        <div className="dsh-lp-wp-tuning">
          <div className="dsh-lp-field-group">
            <span className="dsh-lp-field-label">{t('settings.wallpaper.fitLabel')}</span>
            <div
              className="dsh-lp-fit-modes"
              role="radiogroup"
              aria-label={t('settings.wallpaper.fitLabel')}
            >
              {WALLPAPER_FIT_MODES.map((fit) => {
                const active = background.imageFit === fit
                return (
                  <button
                    key={fit}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`dsh-lp-fit-btn${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onUpdateBackground({ imageFit: fit })
                    }}
                  >
                    <FitModeGlyph mode={fit} />
                    <span>{t(fitModeLabelKey(fit))}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {showEdgeColor && (
            <div className="dsh-lp-field-group">
              <label className="dsh-lp-field-label" htmlFor={colorId}>
                {t('settings.wallpaper.edgeColor')}
              </label>
              <div className="dsh-lp-edge-colors">
                {EDGE_COLOR_SWATCHES.map((hex) => {
                  const active = background.imageBgColor.toLowerCase() === hex
                  return (
                    <button
                      key={hex}
                      type="button"
                      className={`dsh-lp-color-swatch${active ? ' is-active' : ''}`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                      aria-pressed={active}
                      onClick={() => {
                        onUpdateBackground({ imageBgColor: hex })
                      }}
                    />
                  )
                })}
                <label className="dsh-lp-color-picker-wrap">
                  <input
                    id={colorId}
                    type="color"
                    className="dsh-lp-color-input"
                    value={background.imageBgColor}
                    onChange={(event) => {
                      onUpdateBackground({ imageBgColor: event.target.value })
                    }}
                  />
                  <span className="dsh-lp-color-hex">{background.imageBgColor}</span>
                </label>
              </div>
            </div>
          )}

          <div className="dsh-lp-slider-row">
            <div className="dsh-lp-slider-head">
              <label className="dsh-lp-field-label" htmlFor={scrimId}>
                {t('settings.wallpaper.scrimOpacity')}
              </label>
              <span className="dsh-lp-slider-val">{scrimPercent}%</span>
            </div>
            <input
              id={scrimId}
              type="range"
              className="dsh-lp-range"
              min={0}
              max={60}
              step={1}
              value={scrimPercent}
              onChange={(event) => {
                const nextPct = Number(event.target.value)
                if (Number.isFinite(nextPct)) {
                  onUpdateBackground({ scrimOpacity: Math.round(nextPct) / 100 })
                }
              }}
            />
          </div>

          <div className="dsh-lp-slider-row">
            <div className="dsh-lp-slider-head">
              <label className="dsh-lp-field-label" htmlFor={blurId}>
                {t('settings.wallpaper.blurPx')}
              </label>
              <span className="dsh-lp-slider-val">{blurPx}px</span>
            </div>
            <input
              id={blurId}
              type="range"
              className="dsh-lp-range"
              min={0}
              max={16}
              step={1}
              value={blurPx}
              onChange={(event) => {
                const nextPx = Number(event.target.value)
                if (Number.isFinite(nextPx)) {
                  onUpdateBackground({ blurPx: Math.round(nextPx) })
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
