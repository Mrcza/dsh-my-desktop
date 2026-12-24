/**
 * Wallpaper Atmosphere Studio for `dsh-my-desktop`.
 *
 * Embedded inside `SettingsSection` (shared by both DSH native `settings.section`
 * and MyDesktop's in-desktop quick settings drawer).
 *
 * Features:
 * - Light / Dark Mode Independent Wallpaper Pairing (`preferences.wallpaperPair`)
 * - Strictly separated two-tab studio:
 *   1. "Curated & Presets" — Featured `FiatCar` photography card + 6 lightweight
 *      CSS/SVG atmospheric presets (`minimal`, `glow`, `dotgrid`, `aurora`,
 *      `horizon`, `studiofilm`)
 *   2. "My Wallpapers" — Multi-wallpaper Host library (up to 8 uploads, one-click
 *      switch, single-item delete) + drag-and-drop / file picker uploader
 * - Real-time flicker-free Optical Tuning in image mode:
 *   5 Windows fit modes, edge color, Scrim (0–60%), Vignette (0–60%),
 *   Blur (0–16px), and Saturation (80–130%).
 */
import React, { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  buildWallpaperUrl,
  type WallpaperDeletionFallback,
} from '../../shared/background.ts'
import {
  BACKGROUND_PRESETS,
  DEFAULT_WALLPAPER_ID,
  WALLPAPER_ALLOWED_MIMES,
  WALLPAPER_API_PATH,
  WALLPAPER_FIT_MODES,
  WALLPAPER_LIBRARY_MAX_ITEMS,
  WALLPAPER_MAX_BYTES,
  type BackgroundConfig,
  type BackgroundPreset,
  type MyDesktopPreferencesV1,
  type WallpaperErrorResponse,
  type WallpaperFitMode,
  type WallpaperLibraryItem,
  type WallpaperLibraryResponse,
  type WallpaperMime,
  type WallpaperUploadResponse,
} from '../../shared/types.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import type { MyDesktopLocaleKey, MyDesktopTranslateFn } from '../i18n/index.ts'

export interface WallpaperControlsProps {
  readonly background: BackgroundConfig
  readonly preferences?: MyDesktopPreferencesV1
  readonly wallpaperMissing?: boolean
  readonly onUpdateBackground: (patch: Partial<BackgroundConfig>) => void
  readonly onSetWallpaperPairEnabled?: (enabled: boolean) => void
  readonly onUpdatePairedBackground?: (
    scheme: 'light' | 'dark',
    patch: Partial<BackgroundConfig>,
  ) => void
  readonly onReconcileDeletedWallpaper?: (
    deletedWallpaperId: string,
    fallback: WallpaperDeletionFallback | null,
  ) => void
  readonly onWallpaperMissingChange?: (missing: boolean) => void
  readonly colorScheme?: 'light' | 'dark'
  readonly t: MyDesktopTranslateFn
}

type StudioTab = 'curated' | 'local'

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

function presetLabelKey(preset: BackgroundPreset): MyDesktopLocaleKey {
  switch (preset) {
    case 'minimal':
      return 'settings.preset.minimal'
    case 'glow':
      return 'settings.preset.glow'
    case 'dotgrid':
      return 'settings.preset.dotgrid'
    case 'aurora':
      return 'settings.preset.aurora'
    case 'horizon':
      return 'settings.preset.horizon'
    case 'studiofilm':
      return 'settings.preset.studiofilm'
  }
}

function fitModeLabelKey(mode: WallpaperFitMode): MyDesktopLocaleKey {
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

function isLocalWallpaperActive(bg: BackgroundConfig): boolean {
  if (bg.mode !== 'image') return false
  if (bg.wallpaperId === DEFAULT_WALLPAPER_ID) return false
  return bg.wallpaperId !== null || bg.imageVersion > 0
}

function isFeaturedFiatActive(bg: BackgroundConfig): boolean {
  if (bg.mode !== 'image') return false
  return (
    bg.wallpaperId === DEFAULT_WALLPAPER_ID ||
    (bg.wallpaperId === null && bg.imageVersion === 0)
  )
}

function libraryItemVersion(item: WallpaperLibraryItem): number {
  const ms = Date.parse(item.updatedAt)
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 1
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

function CheckBadgeIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 14 14" width="11" height="11" fill="none" aria-hidden="true">
      <path
        d="M2.8 7.2 5.6 10l5.6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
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

function parseLibraryResponse(text: string): WallpaperLibraryResponse | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as { ok?: unknown }).ok === true &&
      Array.isArray((parsed as { items?: unknown }).items)
    ) {
      return parsed as WallpaperLibraryResponse
    }
    return null
  } catch {
    return null
  }
}

function parseUploadResponse(text: string): WallpaperUploadResponse | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed === 'object' && parsed !== null && (parsed as { ok?: unknown }).ok === true) {
      return parsed as WallpaperUploadResponse
    }
    return null
  } catch {
    return null
  }
}

function parseDeleteResponse(text: string): { readonly ok: true; readonly items: readonly WallpaperLibraryItem[] } | null {
  try {
    const parsed: unknown = JSON.parse(text)
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      (parsed as { ok?: unknown }).ok === true &&
      Array.isArray((parsed as { items?: unknown }).items)
    ) {
      return parsed as { readonly ok: true; readonly items: readonly WallpaperLibraryItem[] }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Wallpaper Atmosphere Studio control cluster for MyDesktop settings.
 */
export function WallpaperControls({
  background,
  preferences,
  wallpaperMissing = false,
  onUpdateBackground,
  onSetWallpaperPairEnabled,
  onUpdatePairedBackground,
  onReconcileDeletedWallpaper,
  onWallpaperMissingChange,
  colorScheme = 'dark',
  t,
}: WallpaperControlsProps): React.ReactElement {
  const pairEnabled = preferences?.wallpaperPair.enabled === true
  const [editingScheme, setEditingScheme] = useState<'light' | 'dark'>(colorScheme)

  // Keep `editingScheme` synced with host theme when pairing is off or first enabled.
  useEffect(() => {
    if (!pairEnabled) {
      setEditingScheme(colorScheme)
    }
  }, [pairEnabled, colorScheme])

  const activeBg: BackgroundConfig =
    pairEnabled && preferences
      ? preferences.wallpaperPair[editingScheme]
      : background
  const previewScheme: 'light' | 'dark' = pairEnabled ? editingScheme : colorScheme

  const [activeTab, setActiveTab] = useState<StudioTab>(() =>
    isLocalWallpaperActive(activeBg) ? 'local' : 'curated',
  )

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [localMissing, setLocalMissing] = useState(false)

  const [libraryItems, setLibraryItems] = useState<readonly WallpaperLibraryItem[]>([])
  const [libraryMaxItems, setLibraryMaxItems] = useState<number>(WALLPAPER_LIBRARY_MAX_ITEMS)
  const [libraryLoaded, setLibraryLoaded] = useState(false)

  const scrimId = useId()
  const vignetteId = useId()
  const blurId = useId()
  const saturationId = useId()
  const colorId = useId()

  const mountedRef = useRef(true)
  const uploadAbortRef = useRef<AbortController | null>(null)
  const libraryAbortRef = useRef<AbortController | null>(null)
  const onMissingChangeRef = useRef(onWallpaperMissingChange)
  onMissingChangeRef.current = onWallpaperMissingChange
  const activeBgRef = useRef(activeBg)
  activeBgRef.current = activeBg
  const uploadingRef = useRef(false)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      uploadAbortRef.current?.abort()
      uploadAbortRef.current = null
      libraryAbortRef.current?.abort()
      libraryAbortRef.current = null
    }
  }, [])

  const applyBgPatch = useCallback(
    (patch: Partial<BackgroundConfig>): void => {
      if (pairEnabled && onUpdatePairedBackground) {
        onUpdatePairedBackground(editingScheme, patch)
      } else {
        onUpdateBackground(patch)
      }
    },
    [pairEnabled, editingScheme, onUpdatePairedBackground, onUpdateBackground],
  )

  // Fetch multi-wallpaper library list from Host.
  const refreshLibrary = useCallback(async (): Promise<readonly WallpaperLibraryItem[] | null> => {
    libraryAbortRef.current?.abort()
    const controller = new AbortController()
    libraryAbortRef.current = controller
    try {
      const res = await fetch(`${WALLPAPER_API_PATH}?list=1`, {
        method: 'GET',
        signal: controller.signal,
      })
      if (!mountedRef.current || controller.signal.aborted) return null
      const rawText = await res.text().catch(() => '')
      if (!mountedRef.current || controller.signal.aborted) return null
      if (!res.ok) return null
      const payload = parseLibraryResponse(rawText)
      if (!payload) return null
      setLibraryItems(payload.items)
      setLibraryMaxItems(payload.maxItems || WALLPAPER_LIBRARY_MAX_ITEMS)
      setLibraryLoaded(true)
      return payload.items
    } catch {
      // Ignore transient offline or aborted errors; keep existing list state.
      return null
    } finally {
      if (libraryAbortRef.current === controller) {
        libraryAbortRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    void refreshLibrary()
  }, [refreshLibrary])

  // Verify active image wallpaper availability via HEAD.
  useEffect(() => {
    if (activeBg.mode !== 'image') {
      setLocalMissing(false)
      return undefined
    }
    let cancelled = false
    const url = buildWallpaperUrl(activeBg.imageVersion, WALLPAPER_API_PATH, activeBg.wallpaperId)
    void fetch(url, { method: 'HEAD' })
      .then(async (res) => {
        await res.text().catch(() => '')
        if (cancelled) return
        const missing = res.status === 404
        setLocalMissing(missing)
        if (!pairEnabled || editingScheme === colorScheme) {
          onMissingChangeRef.current?.(missing)
        }
      })
      .catch(() => {
        // Keep current state on network errors.
      })
    return () => {
      cancelled = true
    }
  }, [
    activeBg.mode,
    activeBg.imageVersion,
    activeBg.wallpaperId,
    pairEnabled,
    editingScheme,
    colorScheme,
  ])

  const effectiveMissing =
    (localMissing || ((!pairEnabled || editingScheme === colorScheme) && wallpaperMissing)) &&
    activeBg.mode === 'image'

  const isLibraryFull = libraryItems.length >= libraryMaxItems

  const uploadFile = useCallback(
    async (file: File): Promise<void> => {
      if (uploadingRef.current) return
      setErrorMessage(null)

      if (libraryItems.length >= libraryMaxItems) {
        setErrorMessage(t('settings.wallpaper.libraryFull', { max: libraryMaxItems }))
        return
      }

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

      const targetPairEnabled = pairEnabled
      const targetScheme = editingScheme
      const baseVersion = activeBgRef.current.imageVersion
      const controller = new AbortController()
      uploadAbortRef.current?.abort()
      uploadAbortRef.current = controller

      uploadingRef.current = true
      setUploading(true)
      try {
        const uploadUrl = `${WALLPAPER_API_PATH}?library=1&name=${encodeURIComponent(file.name)}`
        const res = await fetch(uploadUrl, {
          method: 'POST',
          headers: { 'Content-Type': mime },
          body: file,
          signal: controller.signal,
        })
        if (!mountedRef.current || controller.signal.aborted) return
        const rawText = await res.text().catch(() => '')
        if (!mountedRef.current || controller.signal.aborted) return
        if (!res.ok) {
          const payload = parseErrorPayload(rawText)
          if (res.status === 409 || payload?.error === 'library_full') {
            setErrorMessage(t('settings.wallpaper.libraryFull', { max: libraryMaxItems }))
          } else if (res.status === 413 || payload?.error === 'file_too_large') {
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

        const uploaded = parseUploadResponse(rawText)
        const nextVersion = Math.max(baseVersion + 1, Date.now())
        setLocalMissing(false)
        if (!targetPairEnabled || targetScheme === colorScheme) {
          onWallpaperMissingChange?.(false)
        }

        if (Array.isArray(uploaded?.items)) {
          setLibraryItems(uploaded.items)
          setLibraryLoaded(true)
        }
        const nextPatch: Partial<BackgroundConfig> = uploaded?.id
          ? {
              mode: 'image',
              wallpaperId: uploaded.id,
              imageVersion: nextVersion,
            }
          : {
              mode: 'image',
              wallpaperId: null,
              imageVersion: nextVersion,
            }
        if (targetPairEnabled && onUpdatePairedBackground) {
          onUpdatePairedBackground(targetScheme, nextPatch)
        } else {
          onUpdateBackground(nextPatch)
        }
        await refreshLibrary()
      } catch (error) {
        if (!mountedRef.current || controller.signal.aborted) return
        setErrorMessage(
          t('settings.wallpaper.uploadFailed', {
            reason: error instanceof Error ? error.message : String(error),
          }),
        )
      } finally {
        if (uploadAbortRef.current === controller) {
          uploadAbortRef.current = null
        }
        uploadingRef.current = false
        if (mountedRef.current) setUploading(false)
      }
    },
    [
      libraryItems.length,
      libraryMaxItems,
      pairEnabled,
      editingScheme,
      colorScheme,
      onUpdatePairedBackground,
      onUpdateBackground,
      onWallpaperMissingChange,
      refreshLibrary,
      t,
    ],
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

  const handleDeleteLibraryItem = async (item: WallpaperLibraryItem): Promise<void> => {
    if (uploadingRef.current || deletingId !== null) return
    setDeletingId(item.id)
    setErrorMessage(null)
    try {
      const res = await fetch(
        `${WALLPAPER_API_PATH}?action=delete&id=${encodeURIComponent(item.id)}`,
        {
          method: 'POST',
        },
      )
      const rawText = await res.text().catch(() => '')
      if (!mountedRef.current) return
      if (!res.ok) {
        const payload = parseErrorPayload(rawText)
        setErrorMessage(
          t('settings.wallpaper.removeFailed', {
            reason: payload?.message ?? `HTTP ${res.status}`,
          }),
        )
        return
      }

      // Prefer Host-authoritative `items` from delete response; if absent/unparseable,
      // re-fetch `?list=1` before reconciling fallback selection.
      const deletedPayload = parseDeleteResponse(rawText)
      let remaining: readonly WallpaperLibraryItem[]
      if (deletedPayload) {
        remaining = deletedPayload.items
        setLibraryItems(remaining)
      } else {
        const refreshed = await refreshLibrary()
        if (!mountedRef.current) return
        if (refreshed !== null) {
          remaining = refreshed
        } else {
          remaining = libraryItems.filter((entry) => entry.id !== item.id)
          setLibraryItems(remaining)
        }
      }

      // Atomically reconcile every reference to the deleted wallpaper across base background
      // and light/dark paired backgrounds, falling back to the remaining first item or default.
      const fallbackItem = remaining[0]
      const fallback: WallpaperDeletionFallback | null = fallbackItem
        ? { wallpaperId: fallbackItem.id, imageVersion: libraryItemVersion(fallbackItem) }
        : null
      if (onReconcileDeletedWallpaper) {
        onReconcileDeletedWallpaper(item.id, fallback)
      } else {
        const replacementPatch: Partial<BackgroundConfig> = fallback
          ? { mode: 'image', wallpaperId: fallback.wallpaperId, imageVersion: fallback.imageVersion }
          : { mode: 'image', wallpaperId: DEFAULT_WALLPAPER_ID, imageVersion: 0 }
        if (background.mode === 'image' && background.wallpaperId === item.id) {
          onUpdateBackground(replacementPatch)
        }
        if (preferences && onUpdatePairedBackground) {
          if (
            preferences.wallpaperPair.light.mode === 'image' &&
            preferences.wallpaperPair.light.wallpaperId === item.id
          ) {
            onUpdatePairedBackground('light', replacementPatch)
          }
          if (
            preferences.wallpaperPair.dark.mode === 'image' &&
            preferences.wallpaperPair.dark.wallpaperId === item.id
          ) {
            onUpdatePairedBackground('dark', replacementPatch)
          }
        }
      }
    } catch (error) {
      if (!mountedRef.current) return
      setErrorMessage(
        t('settings.wallpaper.removeFailed', {
          reason: error instanceof Error ? error.message : String(error),
        }),
      )
    } finally {
      if (mountedRef.current) setDeletingId(null)
    }
  }

  const scrimPercent = Math.round(Math.min(0.6, Math.max(0, activeBg.scrimOpacity)) * 100)
  const vignettePercent = Math.round(Math.min(0.6, Math.max(0, activeBg.vignetteOpacity)) * 100)
  const blurPx = Math.round(Math.min(16, Math.max(0, activeBg.blurPx)))
  const saturationPercent = Math.round(Math.min(1.3, Math.max(0.8, activeBg.saturation)) * 100)
  const showEdgeColor = activeBg.imageFit === 'fit' || activeBg.imageFit === 'center'
  const featuredFiatActive = isFeaturedFiatActive(activeBg)
  const featuredFiatUrl = buildWallpaperUrl(0, WALLPAPER_API_PATH, DEFAULT_WALLPAPER_ID)

  return (
    <div className="dsh-lp-wp-controls" data-color-scheme={colorScheme}>
      {/* Light / Dark Independent Wallpaper Pairing */}
      {onSetWallpaperPairEnabled && (
        <div className="dsh-lp-wp-pair-bar">
          <div className="dsh-lp-toggle-row">
            <div className="dsh-lp-toggle-copy">
              <div className="dsh-lp-toggle-title">{t('settings.wallpaper.pairTitle')}</div>
              <div className="dsh-lp-toggle-desc">{t('settings.wallpaper.pairDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={pairEnabled}
              aria-label={t('settings.wallpaper.pairTitle')}
              className={`dsh-lp-switch${pairEnabled ? ' is-on' : ''}`}
              onClick={() => {
                const next = !pairEnabled
                if (next) setEditingScheme(colorScheme)
                onSetWallpaperPairEnabled(next)
              }}
            >
              <span className="dsh-lp-switch-thumb" />
            </button>
          </div>

          {pairEnabled && (
            <div
              className="dsh-lp-segmented dsh-lp-wp-scheme-tabs"
              role="radiogroup"
              aria-label={t('settings.wallpaper.pairTitle')}
              onKeyDown={(event) => {
                handleRovingSelectionKeyDown(event, {
                  currentIndex: editingScheme === 'light' ? 0 : 1,
                  count: 2,
                  itemSelector: '[role="radio"]',
                  onSelectIndex: (nextIndex) => {
                    setEditingScheme(nextIndex === 0 ? 'light' : 'dark')
                  },
                })
              }}
            >
              <button
                type="button"
                role="radio"
                aria-checked={editingScheme === 'light'}
                tabIndex={editingScheme === 'light' ? 0 : -1}
                className={`dsh-lp-segmented-btn${editingScheme === 'light' ? ' is-active' : ''}`}
                onClick={() => {
                  setEditingScheme('light')
                }}
              >
                <span>{t('settings.wallpaper.pairLight')}</span>
                {colorScheme === 'light' && (
                  <span className="dsh-lp-wp-scheme-badge">{t('settings.wallpaper.pairActive')}</span>
                )}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={editingScheme === 'dark'}
                tabIndex={editingScheme === 'dark' ? 0 : -1}
                className={`dsh-lp-segmented-btn${editingScheme === 'dark' ? ' is-active' : ''}`}
                onClick={() => {
                  setEditingScheme('dark')
                }}
              >
                <span>{t('settings.wallpaper.pairDark')}</span>
                {colorScheme === 'dark' && (
                  <span className="dsh-lp-wp-scheme-badge">{t('settings.wallpaper.pairActive')}</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Strictly separated 2-tab Studio navigation */}
      <div
        className="dsh-lp-segmented"
        role="tablist"
        aria-label={t('settings.backgroundTitle')}
        onKeyDown={(event) => {
          handleRovingSelectionKeyDown(event, {
            currentIndex: activeTab === 'curated' ? 0 : 1,
            count: 2,
            itemSelector: '[role="tab"]',
            orientation: 'horizontal',
            onSelectIndex: (nextIndex) => {
              const nextTab: StudioTab = nextIndex === 0 ? 'curated' : 'local'
              setActiveTab(nextTab)
              if (nextTab === 'local') void refreshLibrary()
            },
          })
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'curated'}
          tabIndex={activeTab === 'curated' ? 0 : -1}
          className={`dsh-lp-segmented-btn${activeTab === 'curated' ? ' is-active' : ''}`}
          onClick={() => {
            setActiveTab('curated')
          }}
        >
          {t('settings.tabCurated')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'local'}
          tabIndex={activeTab === 'local' ? 0 : -1}
          className={`dsh-lp-segmented-btn${activeTab === 'local' ? ' is-active' : ''}`}
          onClick={() => {
            setActiveTab('local')
            void refreshLibrary()
          }}
        >
          <span>{t('settings.tabLocal')}</span>
          {libraryItems.length > 0 && (
            <span className="dsh-lp-wp-tab-count">{libraryItems.length}</span>
          )}
        </button>
      </div>

      {/* TAB 1: Curated Photography + 6 Atmospheric Presets */}
      {activeTab === 'curated' && (
        <div className="dsh-lp-wp-tab-panel" role="tabpanel">
          {/* Featured Bundled Photography Card (FiatCar) */}
          <button
            type="button"
            aria-pressed={featuredFiatActive}
            className={`dsh-lp-featured-wp-card${featuredFiatActive ? ' is-active' : ''}`}
            onClick={() => {
              setLocalMissing(false)
              onWallpaperMissingChange?.(false)
              applyBgPatch({
                mode: 'image',
                wallpaperId: DEFAULT_WALLPAPER_ID,
                imageVersion: 0,
              })
            }}
          >
            <div
              className="dsh-lp-featured-wp-thumb"
              style={{ backgroundImage: `url("${featuredFiatUrl}")` }}
              aria-hidden="true"
            />
            <div className="dsh-lp-featured-wp-scrim" aria-hidden="true" />
            <div className="dsh-lp-featured-wp-meta">
              <span className="dsh-lp-featured-wp-badge">
                {t('settings.wallpaper.featuredBadge')}
              </span>
              <span className="dsh-lp-featured-wp-title">
                {t('settings.wallpaper.featuredFiatTitle')}
              </span>
              <span className="dsh-lp-featured-wp-desc">
                {t('settings.wallpaper.featuredFiatDesc')}
              </span>
            </div>
            {featuredFiatActive && (
              <span className="dsh-lp-wp-active-check" aria-hidden="true">
                <CheckBadgeIcon />
              </span>
            )}
          </button>

          {/* 6 Built-in Atmospheric Preset Cards */}
          <div
            className="dsh-lp-preset-grid"
            role="radiogroup"
            aria-label={t('settings.tabCurated')}
            onKeyDown={(event) => {
              const currentPresetIndex =
                activeBg.mode === 'preset'
                  ? Math.max(0, BACKGROUND_PRESETS.indexOf(activeBg.preset))
                  : 0
              handleRovingSelectionKeyDown(event, {
                currentIndex: currentPresetIndex,
                count: BACKGROUND_PRESETS.length,
                itemSelector: '[role="radio"]',
                onSelectIndex: (nextIndex) => {
                  const nextPreset = BACKGROUND_PRESETS[nextIndex]
                  if (nextPreset) applyBgPatch({ mode: 'preset', preset: nextPreset })
                },
              })
            }}
          >
            {BACKGROUND_PRESETS.map((preset, index) => {
              const active = activeBg.mode === 'preset' && activeBg.preset === preset
              const isTabStop = active || (activeBg.mode !== 'preset' && index === 0)
              return (
                <button
                  key={preset}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={isTabStop ? 0 : -1}
                  className={`dsh-lp-preset-card${active ? ' is-active' : ''}`}
                  onClick={() => {
                    applyBgPatch({ mode: 'preset', preset })
                  }}
                >
                  <PresetPreview preset={preset} colorScheme={previewScheme} />
                  <span className="dsh-lp-preset-name">{t(presetLabelKey(preset))}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* TAB 2: My Local Wallpapers (Multi-Image Library + Upload Zone) */}
      {activeTab === 'local' && (
        <div className="dsh-lp-wp-tab-panel dsh-lp-wp-upload-block" role="tabpanel">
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

          {/* Library Header */}
          <div className="dsh-lp-wp-lib-header">
            <span className="dsh-lp-field-label">{t('settings.wallpaper.libraryTitle')}</span>
            <span className="dsh-lp-wp-lib-quota">
              {t('settings.wallpaper.libraryCount', {
                count: libraryItems.length,
                max: libraryMaxItems,
              })}
            </span>
          </div>

          {/* Saved Multi-Wallpaper Grid */}
          {libraryItems.length > 0 ? (
            <div
              className="dsh-lp-wp-lib-grid"
              role="list"
              aria-label={t('settings.wallpaper.libraryTitle')}
            >
              {libraryItems.map((item) => {
                const isSelected =
                  activeBg.mode === 'image' && activeBg.wallpaperId === item.id
                const isDeleting = deletingId === item.id
                const itemVer = libraryItemVersion(item)
                const thumbUrl = buildWallpaperUrl(itemVer, WALLPAPER_API_PATH, item.id)
                return (
                  <div
                    key={item.id}
                    role="listitem"
                    className={`dsh-lp-wp-lib-card${isSelected ? ' is-active' : ''}`}
                  >
                    <button
                      type="button"
                      className="dsh-lp-wp-lib-select"
                      aria-pressed={isSelected}
                      disabled={isDeleting}
                      onClick={() => {
                        setLocalMissing(false)
                        onWallpaperMissingChange?.(false)
                        applyBgPatch({
                          mode: 'image',
                          wallpaperId: item.id,
                          imageVersion: itemVer,
                        })
                      }}
                    >
                      <div
                        className="dsh-lp-wp-lib-thumb"
                        style={{ backgroundImage: `url("${thumbUrl}")` }}
                        aria-hidden="true"
                      />
                      <span className="dsh-lp-wp-lib-name" title={item.name}>
                        {item.name}
                      </span>
                      {isSelected && (
                        <span className="dsh-lp-wp-active-check" aria-hidden="true">
                          <CheckBadgeIcon />
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="dsh-lp-wp-lib-delete"
                      aria-label={t('settings.wallpaper.deleteItemAria', { name: item.name })}
                      title={t('settings.wallpaper.deleteItemAria', { name: item.name })}
                      disabled={uploading || isDeleting}
                      onClick={(event) => {
                        event.stopPropagation()
                        void handleDeleteLibraryItem(item)
                      }}
                    >
                      <svg viewBox="0 0 14 14" width="10" height="10" fill="none" aria-hidden="true">
                        <path
                          d="M3.5 3.5l7 7M10.5 3.5l-7 7"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                )
              })}
            </div>
          ) : (
            libraryLoaded && (
              <div className="dsh-lp-wp-lib-empty">{t('settings.wallpaper.libraryEmpty')}</div>
            )
          )}

          {/* Upload Dropzone */}
          <div
            className={`dsh-lp-wp-dropzone${dragOver ? ' is-drag-over' : ''}${isLibraryFull ? ' is-disabled' : ''}`}
            onDragOver={(event) => {
              event.preventDefault()
              if (!isLibraryFull) setDragOver(true)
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

            <div className="dsh-lp-wp-dropzone-body">
              <div className="dsh-lp-wp-dropzone-hint">
                {uploading
                  ? t('settings.wallpaper.uploading')
                  : isLibraryFull
                    ? t('settings.wallpaper.libraryFull', { max: libraryMaxItems })
                    : t('settings.wallpaper.dropHint')}
              </div>
              <div className="dsh-lp-wp-dropzone-actions">
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                  disabled={uploading || deletingId !== null || isLibraryFull}
                  onClick={() => {
                    fileInputRef.current?.click()
                  }}
                >
                  {t('settings.wallpaper.addToLibrary')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Optical Tuning Studio (active whenever the current target uses an image wallpaper) */}
      {activeBg.mode === 'image' && (
        <div className="dsh-lp-wp-tuning">
          <div className="dsh-lp-field-group">
            <span className="dsh-lp-field-label">{t('settings.wallpaper.fitLabel')}</span>
            <div
              className="dsh-lp-fit-modes"
              role="radiogroup"
              aria-label={t('settings.wallpaper.fitLabel')}
              onKeyDown={(event) => {
                handleRovingSelectionKeyDown(event, {
                  currentIndex: Math.max(0, WALLPAPER_FIT_MODES.indexOf(activeBg.imageFit)),
                  count: WALLPAPER_FIT_MODES.length,
                  itemSelector: '[role="radio"]',
                  onSelectIndex: (nextIndex) => {
                    const nextFit = WALLPAPER_FIT_MODES[nextIndex]
                    if (nextFit) applyBgPatch({ imageFit: nextFit })
                  },
                })
              }}
            >
              {WALLPAPER_FIT_MODES.map((fit) => {
                const active = activeBg.imageFit === fit
                return (
                  <button
                    key={fit}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`dsh-lp-fit-btn${active ? ' is-active' : ''}`}
                    onClick={() => {
                      applyBgPatch({ imageFit: fit })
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
                  const active = activeBg.imageBgColor.toLowerCase() === hex
                  return (
                    <button
                      key={hex}
                      type="button"
                      className={`dsh-lp-color-swatch${active ? ' is-active' : ''}`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                      aria-pressed={active}
                      onClick={() => {
                        applyBgPatch({ imageBgColor: hex })
                      }}
                    />
                  )
                })}
                <label className="dsh-lp-color-picker-wrap">
                  <input
                    id={colorId}
                    type="color"
                    className="dsh-lp-color-input"
                    value={activeBg.imageBgColor}
                    onChange={(event) => {
                      applyBgPatch({ imageBgColor: event.target.value })
                    }}
                  />
                  <span className="dsh-lp-color-hex">{activeBg.imageBgColor}</span>
                </label>
              </div>
            </div>
          )}

          {/* Scrim Opacity (0-60%) */}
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
                  applyBgPatch({ scrimOpacity: Math.round(nextPct) / 100 })
                }
              }}
            />
          </div>

          {/* Edge Vignette (0-60%) */}
          <div className="dsh-lp-slider-row">
            <div className="dsh-lp-slider-head">
              <label className="dsh-lp-field-label" htmlFor={vignetteId}>
                {t('settings.wallpaper.vignetteOpacity')}
              </label>
              <span className="dsh-lp-slider-val">{vignettePercent}%</span>
            </div>
            <input
              id={vignetteId}
              type="range"
              className="dsh-lp-range"
              min={0}
              max={60}
              step={1}
              value={vignettePercent}
              onChange={(event) => {
                const nextPct = Number(event.target.value)
                if (Number.isFinite(nextPct)) {
                  applyBgPatch({ vignetteOpacity: Math.round(nextPct) / 100 })
                }
              }}
            />
          </div>

          {/* Background Blur (0-16px) */}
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
                  applyBgPatch({ blurPx: Math.round(nextPx) })
                }
              }}
            />
          </div>

          {/* Saturation Tuning (80-130%) */}
          <div className="dsh-lp-slider-row">
            <div className="dsh-lp-slider-head">
              <label className="dsh-lp-field-label" htmlFor={saturationId}>
                {t('settings.wallpaper.saturation')}
              </label>
              <span className="dsh-lp-slider-val">{saturationPercent}%</span>
            </div>
            <input
              id={saturationId}
              type="range"
              className="dsh-lp-range"
              min={80}
              max={130}
              step={1}
              value={saturationPercent}
              onChange={(event) => {
                const nextPct = Number(event.target.value)
                if (Number.isFinite(nextPct)) {
                  applyBgPatch({ saturation: Math.round(nextPct) / 100 })
                }
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
