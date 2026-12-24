/**
 * Wallpaper Atmosphere Studio v2 for `dsh-my-desktop`.
 *
 * Embedded inside `SettingsSection` (shared by both DSH native `settings.section`
 * and MyDesktop's in-desktop quick settings drawer).
 *
 * Architecture:
 * - Light / Dark Mode Independent Wallpaper Pairing (`preferences.wallpaperPair`)
 * - Compact Collection Hub with 3 tactile portal cards that drill down inline:
 *   1. Curated Wallpapers (3 bundled HD images + slideshow loop)
 *   2. Dynamic Color Atmospheres (6 living GPU-animated presets + generative
 *      color palettes + custom hue/hex picker + cadence + slideshow loop)
 *   3. My Local Wallpapers (Host library up to 8 images + upload + slideshow loop)
 * - Collapsible Optical Tuning Studio on Hub / expanded in image sub-views:
 *   5 Windows fit modes, edge color, Scrim (0–60%), Vignette (0–60%),
 *   Blur (0–16px), and Saturation (80–130%).
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  buildWallpaperUrl,
  isBackgroundPreset,
  isBuiltinWallpaperId,
  type WallpaperDeletionFallback,
} from '../../shared/background.ts'
import {
  CUSTOM_COLOR_SEED_SWATCHES,
  PRESET_PALETTE_SPECS,
  hexToHsl,
  hslToHex,
  normalizeHex6,
  pickRandomAtmosphere,
  resolveStudioPreset,
} from '../../shared/preset-theme.ts'
import {
  BUILTIN_LIANG_WALLPAPER_ID,
  BUILTIN_WALLPAPER_IDS,
  BUILTIN_WHALE_WALLPAPER_ID,
  DEFAULT_WALLPAPER_ID,
  PRESET_MOTION_SPEEDS,
  PRESET_PALETTE_IDS,
  STUDIO_ATMOSPHERE_PRESETS,
  WALLPAPER_ALLOWED_MIMES,
  WALLPAPER_API_PATH,
  WALLPAPER_FIT_MODES,
  WALLPAPER_LIBRARY_MAX_ITEMS,
  WALLPAPER_MAX_BYTES,
  WALLPAPER_SLIDESHOW_INTERVALS,
  WALLPAPER_SLIDESHOW_ORDERS,
  type BackgroundConfig,
  type BackgroundPreset,
  type BuiltinWallpaperId,
  type MyDesktopPreferencesV1,
  type PresetMotionSpeed,
  type PresetPaletteId,
  type StudioAtmospherePreset,
  type WallpaperErrorResponse,
  type WallpaperFitMode,
  type WallpaperLibraryItem,
  type WallpaperLibraryResponse,
  type WallpaperMime,
  type WallpaperSlideshowConfig,
  type WallpaperSlideshowOrder,
  type WallpaperSlideshowSource,
  type WallpaperUploadResponse,
} from '../../shared/types.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import { useEscapeLayer } from '../a11y/useEscapeLayer.ts'
import { PresetBackdrop } from '../desktop/PresetBackdrop.tsx'
import {
  useWallpaperSlideshowStatus,
  wallpaperSlideshowBus,
} from '../desktop/wallpaper-slideshow.ts'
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

type StudioView = 'hub' | 'curated' | 'preset' | 'local'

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

const DEFAULT_CUSTOM_COLOR = '#4f7dff'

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
    case 'caustics':
      return 'settings.preset.caustics'
  }
}

function presetSubtitleKey(preset: StudioAtmospherePreset): MyDesktopLocaleKey {
  switch (preset) {
    case 'glow':
      return 'settings.preset.glowSubtitle'
    case 'dotgrid':
      return 'settings.preset.dotgridSubtitle'
    case 'horizon':
      return 'settings.preset.horizonSubtitle'
    case 'caustics':
      return 'settings.preset.causticsSubtitle'
  }
}

function paletteLabelKey(palette: PresetPaletteId): MyDesktopLocaleKey {
  switch (palette) {
    case 'default':
      return 'settings.palette.default'
    case 'ocean':
      return 'settings.palette.ocean'
    case 'nebula':
      return 'settings.palette.nebula'
    case 'sunset':
      return 'settings.palette.sunset'
    case 'emerald':
      return 'settings.palette.emerald'
    case 'sakura':
      return 'settings.palette.sakura'
    case 'cyber':
      return 'settings.palette.cyber'
    case 'obsidian':
      return 'settings.palette.obsidian'
    case 'custom':
      return 'settings.palette.custom'
  }
}

function motionSpeedLabelKey(speed: PresetMotionSpeed): MyDesktopLocaleKey {
  switch (speed) {
    case 'calm':
      return 'settings.motion.calm'
    case 'lively':
      return 'settings.motion.lively'
    case 'gentle':
    default:
      return 'settings.motion.gentle'
  }
}

function intervalLabelKey(sec: number): MyDesktopLocaleKey {
  switch (sec) {
    case 30:
      return 'settings.slideshow.interval30s'
    case 60:
      return 'settings.slideshow.interval1m'
    case 300:
      return 'settings.slideshow.interval5m'
    case 900:
      return 'settings.slideshow.interval15m'
    case 1800:
      return 'settings.slideshow.interval30m'
    case 3600:
      return 'settings.slideshow.interval1h'
    default:
      return 'settings.slideshow.interval5m'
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

interface CuratedWallpaperSpec {
  readonly id: BuiltinWallpaperId
  readonly badgeKey: MyDesktopLocaleKey
  readonly titleKey: MyDesktopLocaleKey
  readonly descKey: MyDesktopLocaleKey
  readonly thumbPosition: string
  readonly hero: boolean
}

const CURATED_WALLPAPERS: readonly CuratedWallpaperSpec[] = [
  {
    id: DEFAULT_WALLPAPER_ID,
    badgeKey: 'settings.wallpaper.featuredBadge',
    titleKey: 'settings.wallpaper.featuredFiatTitle',
    descKey: 'settings.wallpaper.featuredFiatDesc',
    thumbPosition: 'center',
    hero: true,
  },
  {
    id: BUILTIN_WHALE_WALLPAPER_ID,
    badgeKey: 'settings.wallpaper.featuredBadgeArt',
    titleKey: 'settings.wallpaper.featuredWhaleTitle',
    descKey: 'settings.wallpaper.featuredWhaleDesc',
    thumbPosition: '68% 42%',
    hero: false,
  },
  {
    id: BUILTIN_LIANG_WALLPAPER_ID,
    badgeKey: 'settings.wallpaper.featuredBadgeCosmic',
    titleKey: 'settings.wallpaper.featuredLiangTitle',
    descKey: 'settings.wallpaper.featuredLiangDesc',
    thumbPosition: '50% 30%',
    hero: false,
  },
]

const CURATED_SPEC_MAP: ReadonlyMap<string, CuratedWallpaperSpec> = new Map(
  CURATED_WALLPAPERS.map((spec) => [spec.id, spec]),
)

function isLocalWallpaperActive(bg: BackgroundConfig): boolean {
  if (bg.mode !== 'image') return false
  if (isBuiltinWallpaperId(bg.wallpaperId)) return false
  return bg.wallpaperId !== null || bg.imageVersion > 0
}

function isCuratedWallpaperMode(bg: BackgroundConfig): boolean {
  if (bg.mode !== 'image') return false
  if (isBuiltinWallpaperId(bg.wallpaperId)) return true
  return bg.wallpaperId === null && bg.imageVersion === 0
}

function isBuiltinWallpaperActive(bg: BackgroundConfig, id: BuiltinWallpaperId): boolean {
  if (bg.mode !== 'image') return false
  if (id === DEFAULT_WALLPAPER_ID) {
    return (
      bg.wallpaperId === DEFAULT_WALLPAPER_ID ||
      (bg.wallpaperId === null && bg.imageVersion === 0)
    )
  }
  return bg.wallpaperId === id
}

function libraryItemVersion(item: WallpaperLibraryItem): number {
  const ms = Date.parse(item.updatedAt)
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms) : 1
}

function getEffectiveSlideshowIds(
  slideshow: WallpaperSlideshowConfig | undefined,
  source: WallpaperSlideshowSource,
  pool: readonly string[],
): readonly string[] {
  if (!slideshow || slideshow.source !== source || !slideshow.selectedIds || slideshow.selectedIds.length === 0) {
    return pool
  }
  const allowed = new Set(pool)
  const valid = slideshow.selectedIds.filter((id) => allowed.has(id))
  return valid.length > 0 ? valid : pool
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

function ChevronLeftIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChevronRightIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SkipNextIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
      <path d="M12.5 6.5A4.75 4.75 0 1 0 11 11.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12.8 3.2v3.5H9.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function PauseIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true">
      <rect x="2.6" y="2" width="3.1" height="10" rx="1" />
      <rect x="8.3" y="2" width="3.1" height="10" rx="1" />
    </svg>
  )
}

function PlayIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 14 14" width="11" height="11" fill="currentColor" aria-hidden="true">
      <path d="M3.2 2.2a.8.8 0 0 1 1.2-.7l7.3 4.8a.8.8 0 0 1 0 1.4l-7.3 4.8a.8.8 0 0 1-1.2-.7V2.2Z" />
    </svg>
  )
}

function SparkleIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
      <path
        d="M8 1.8l1.45 4.1L13.5 7.35l-4.05 1.45L8 12.9l-1.45-4.1L2.5 7.35l4.05-1.45L8 1.8Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.24"
      />
    </svg>
  )
}

function UploadFrameIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="3.2" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" fillOpacity="0.7" />
      <path d="M4.8 16.8l4.4-4.2 3.1 2.9 2.4-2.1 4.5 3.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function LoopIcon(): React.ReactElement {
  return (
    <svg viewBox="0 0 14 14" width="10" height="10" fill="none" aria-hidden="true">
      <path d="M10.5 3.8H4.2a2.2 2.2 0 0 0-2.2 2.2v.6M3.5 10.2h6.3a2.2 2.2 0 0 0 2.2-2.2v-.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M8.8 2l2 1.8-2 1.8M5.2 8.4l-2 1.8 2 1.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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

interface SlideshowControlCardProps {
  readonly source: WallpaperSlideshowSource
  readonly slideshow: WallpaperSlideshowConfig | undefined
  readonly title: string
  readonly desc: string
  readonly disabled?: boolean
  readonly disabledHint?: string
  readonly isEditingActiveScheme: boolean
  readonly paused: boolean
  readonly currentIndex: number
  readonly total: number
  readonly t: MyDesktopTranslateFn
  readonly onChange: (next: WallpaperSlideshowConfig) => void
}

function SlideshowControlCard({
  source,
  slideshow,
  title,
  desc,
  disabled = false,
  disabledHint,
  isEditingActiveScheme,
  paused,
  currentIndex,
  total,
  t,
  onChange,
}: SlideshowControlCardProps): React.ReactElement {
  const isEnabledForSource = slideshow?.enabled === true && slideshow.source === source
  const intervalSec = isEnabledForSource ? slideshow.intervalSec : 300
  const order: WallpaperSlideshowOrder = isEnabledForSource ? slideshow.order : 'sequential'
  const cyclePalettes = isEnabledForSource && slideshow.cyclePalettes === true

  const handleToggle = (): void => {
    if (disabled) return
    if (isEnabledForSource) {
      onChange({ ...slideshow, enabled: false })
    } else {
      onChange({
        enabled: true,
        source,
        intervalSec: slideshow?.intervalSec ?? 300,
        order: slideshow?.order ?? 'sequential',
        ...(slideshow?.source === source && slideshow.selectedIds ? { selectedIds: slideshow.selectedIds } : {}),
        ...(source === 'preset' && slideshow?.source === 'preset' && slideshow.cyclePalettes
          ? { cyclePalettes: true }
          : {}),
      })
    }
  }

  return (
    <div className={`dsh-lp-wp-cycle-card${isEnabledForSource ? ' is-active' : ''}`}>
      <div className="dsh-lp-toggle-row">
        <div className="dsh-lp-toggle-copy">
          <div className="dsh-lp-wp-cycle-title">
            <LoopIcon />
            <span>{title}</span>
          </div>
          <div className="dsh-lp-toggle-desc">
            {disabled && disabledHint ? disabledHint : desc}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isEnabledForSource}
          aria-label={title}
          disabled={disabled}
          className={`dsh-lp-switch${isEnabledForSource ? ' is-on' : ''}${disabled ? ' is-disabled' : ''}`}
          onClick={handleToggle}
        >
          <span className="dsh-lp-switch-thumb" />
        </button>
      </div>

      {isEnabledForSource && (
        <div className="dsh-lp-wp-cycle-body">
          <div className="dsh-lp-field-group">
            <span className="dsh-lp-field-label">{t('settings.slideshow.intervalLabel')}</span>
            <div
              className="dsh-lp-wp-interval-grid"
              role="radiogroup"
              aria-label={t('settings.slideshow.intervalLabel')}
              onKeyDown={(event) => {
                handleRovingSelectionKeyDown(event, {
                  currentIndex: Math.max(0, WALLPAPER_SLIDESHOW_INTERVALS.indexOf(intervalSec as (typeof WALLPAPER_SLIDESHOW_INTERVALS)[number])),
                  count: WALLPAPER_SLIDESHOW_INTERVALS.length,
                  itemSelector: '[role="radio"]',
                  onSelectIndex: (nextIndex) => {
                    const nextSec = WALLPAPER_SLIDESHOW_INTERVALS[nextIndex]
                    if (nextSec !== undefined) onChange({ ...slideshow, intervalSec: nextSec })
                  },
                })
              }}
            >
              {WALLPAPER_SLIDESHOW_INTERVALS.map((sec) => {
                const active = intervalSec === sec
                return (
                  <button
                    key={sec}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`dsh-lp-wp-interval-pill${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onChange({ ...slideshow, intervalSec: sec })
                    }}
                  >
                    {t(intervalLabelKey(sec))}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="dsh-lp-field-group">
            <span className="dsh-lp-field-label">{t('settings.slideshow.orderLabel')}</span>
            <div
              className="dsh-lp-segmented"
              role="radiogroup"
              aria-label={t('settings.slideshow.orderLabel')}
              onKeyDown={(event) => {
                handleRovingSelectionKeyDown(event, {
                  currentIndex: Math.max(0, WALLPAPER_SLIDESHOW_ORDERS.indexOf(order)),
                  count: WALLPAPER_SLIDESHOW_ORDERS.length,
                  itemSelector: '[role="radio"]',
                  onSelectIndex: (nextIndex) => {
                    const nextOrder = WALLPAPER_SLIDESHOW_ORDERS[nextIndex]
                    if (nextOrder) onChange({ ...slideshow, order: nextOrder })
                  },
                })
              }}
            >
              {WALLPAPER_SLIDESHOW_ORDERS.map((ord) => {
                const active = order === ord
                return (
                  <button
                    key={ord}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`dsh-lp-segmented-btn${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onChange({ ...slideshow, order: ord })
                    }}
                  >
                    {ord === 'sequential'
                      ? t('settings.slideshow.orderSequential')
                      : t('settings.slideshow.orderShuffle')}
                  </button>
                )
              })}
            </div>
          </div>

          {source === 'preset' && (
            <div className="dsh-lp-toggle-row">
              <div className="dsh-lp-toggle-copy">
                <div className="dsh-lp-field-label">{t('settings.slideshow.cyclePalettesTitle')}</div>
                <div className="dsh-lp-toggle-desc">{t('settings.slideshow.cyclePalettesDesc')}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={cyclePalettes}
                aria-label={t('settings.slideshow.cyclePalettesTitle')}
                className={`dsh-lp-switch${cyclePalettes ? ' is-on' : ''}`}
                onClick={() => {
                  onChange({
                    ...slideshow,
                    cyclePalettes: !cyclePalettes,
                  })
                }}
              >
                <span className="dsh-lp-switch-thumb" />
              </button>
            </div>
          )}

          {isEditingActiveScheme ? (
            <div className="dsh-lp-wp-cycle-transport">
              <span className="dsh-lp-wp-cycle-status">
                <span className={`dsh-lp-wp-live-dot${paused ? ' is-paused' : ''}`} aria-hidden="true" />
                <span>
                  {paused
                    ? t('settings.slideshow.pausedLabel')
                    : t('settings.slideshow.playingProgress', {
                        current: total > 0 ? currentIndex + 1 : 0,
                        total,
                      })}
                </span>
              </span>
              <div className="dsh-lp-wp-cycle-actions">
                <button
                  type="button"
                  className="dsh-lp-wp-mini-btn"
                  aria-label={paused ? t('settings.slideshow.resumeAria') : t('settings.slideshow.pauseAria')}
                  onClick={() => {
                    wallpaperSlideshowBus.togglePaused()
                  }}
                >
                  {paused ? <PlayIcon /> : <PauseIcon />}
                  <span>{paused ? t('settings.slideshow.resume') : t('settings.slideshow.pause')}</span>
                </button>
                <button
                  type="button"
                  className="dsh-lp-wp-mini-btn"
                  aria-label={t('settings.slideshow.nextAria')}
                  onClick={() => {
                    wallpaperSlideshowBus.triggerNext()
                  }}
                >
                  <SkipNextIcon />
                  <span>{t('settings.slideshow.next')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="dsh-lp-inline-notice" role="status">
              <span>{t('settings.slideshow.inactiveSchemeHint')}</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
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
  const reduceMotion = preferences?.appearance.reduceMotion === true
  const [editingScheme, setEditingScheme] = useState<'light' | 'dark'>(colorScheme)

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
  const isEditingActiveScheme = !pairEnabled || editingScheme === colorScheme

  const [studioView, setStudioView] = useState<StudioView>('hub')
  const [opticalExpandedOnHub, setOpticalExpandedOnHub] = useState(false)

  // Esc inside a drill-down sub-view returns to the Hub before closing Settings drawer.
  useEscapeLayer(studioView !== 'hub', () => {
    setStudioView('hub')
  })

  const slideshowStatus = useWallpaperSlideshowStatus()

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
  const customHueId = useId()
  const customHexId = useId()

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

  const syncLibraryState = useCallback((items: readonly WallpaperLibraryItem[]): void => {
    setLibraryItems(items)
    setLibraryLoaded(true)
    wallpaperSlideshowBus.notifyLibraryChanged(items)
  }, [])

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
      setLibraryMaxItems(payload.maxItems || WALLPAPER_LIBRARY_MAX_ITEMS)
      syncLibraryState(payload.items)
      return payload.items
    } catch {
      return null
    } finally {
      if (libraryAbortRef.current === controller) {
        libraryAbortRef.current = null
      }
    }
  }, [syncLibraryState])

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
          syncLibraryState(uploaded.items)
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
      syncLibraryState,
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

      const deletedPayload = parseDeleteResponse(rawText)
      let remaining: readonly WallpaperLibraryItem[]
      if (deletedPayload) {
        remaining = deletedPayload.items
        syncLibraryState(remaining)
      } else {
        const refreshed = await refreshLibrary()
        if (!mountedRef.current) return
        if (refreshed !== null) {
          remaining = refreshed
        } else {
          remaining = libraryItems.filter((entry) => entry.id !== item.id)
          syncLibraryState(remaining)
        }
      }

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

  // Slideshow & active collection helpers
  const slideshow = activeBg.slideshow
  const slideshowEnabled = slideshow?.enabled === true
  const slideshowSource: WallpaperSlideshowSource | null = slideshowEnabled ? slideshow.source : null

  const curatedLoopActive = slideshowSource === 'curated'
  const presetLoopActive = slideshowSource === 'preset'
  const localLoopActive = slideshowSource === 'local'

  const localIds = useMemo(() => libraryItems.map((i) => i.id), [libraryItems])
  const selectedCuratedIds = useMemo(
    () => getEffectiveSlideshowIds(slideshow, 'curated', BUILTIN_WALLPAPER_IDS),
    [slideshow],
  )
  const selectedPresetIds = useMemo(
    () => getEffectiveSlideshowIds(slideshow, 'preset', STUDIO_ATMOSPHERE_PRESETS),
    [slideshow],
  )
  const selectedLocalIds = useMemo(
    () => getEffectiveSlideshowIds(slideshow, 'local', localIds),
    [slideshow, localIds],
  )

  const curatedPortalActive = curatedLoopActive || (!slideshowEnabled && isCuratedWallpaperMode(activeBg))
  const presetPortalActive = presetLoopActive || (!slideshowEnabled && activeBg.mode === 'preset')
  const localPortalActive = localLoopActive || (!slideshowEnabled && isLocalWallpaperActive(activeBg))

  const updateSlideshow = useCallback(
    (next: WallpaperSlideshowConfig): void => {
      if (next.enabled) {
        if (next.source === 'curated') {
          const validTarget =
            isBuiltinWallpaperId(activeBgRef.current.wallpaperId)
              ? activeBgRef.current.wallpaperId
              : DEFAULT_WALLPAPER_ID
          applyBgPatch({
            mode: 'image',
            wallpaperId: validTarget,
            imageVersion: 0,
            slideshow: next,
          })
          return
        }
        if (next.source === 'preset') {
          applyBgPatch({
            mode: 'preset',
            slideshow: next,
          })
          return
        }
        if (next.source === 'local') {
          const firstLocal = libraryItems[0]
          const hasValidLocal =
            activeBgRef.current.mode === 'image' &&
            activeBgRef.current.wallpaperId !== null &&
            !isBuiltinWallpaperId(activeBgRef.current.wallpaperId) &&
            libraryItems.some((item) => item.id === activeBgRef.current.wallpaperId)
          applyBgPatch({
            mode: 'image',
            ...(hasValidLocal || !firstLocal
              ? {}
              : {
                  wallpaperId: firstLocal.id,
                  imageVersion: libraryItemVersion(firstLocal),
                }),
            slideshow: next,
          })
          return
        }
      }
      applyBgPatch({ slideshow: next })
    },
    [applyBgPatch, libraryItems],
  )

  const toggleLoopMembership = useCallback(
    (source: WallpaperSlideshowSource, pool: readonly string[], itemId: string): void => {
      if (!slideshow || slideshow.source !== source) return
      const current = getEffectiveSlideshowIds(slideshow, source, pool)
      const exists = current.includes(itemId)
      if (exists && current.length <= 2) {
        return
      }
      const nextIds = exists
        ? current.filter((id) => id !== itemId)
        : pool.filter((id) => current.includes(id) || id === itemId)
      applyBgPatch({
        slideshow: {
          ...slideshow,
          selectedIds: nextIds,
        },
      })
    },
    [applyBgPatch, slideshow],
  )

  // Live preset display values (honoring active palette cycling when editing active scheme)
  const activeStudioPreset: StudioAtmospherePreset = resolveStudioPreset(activeBg.preset)
  const activePalette: PresetPaletteId = activeBg.presetPalette ?? 'default'
  const effectiveCustomColor = normalizeHex6(activeBg.presetCustomColor) ?? DEFAULT_CUSTOM_COLOR
  const customHsl = hexToHsl(effectiveCustomColor) ?? { h: 224, s: 88, l: 64 }
  const presetAnimated = activeBg.presetAnimated !== false
  const presetInteractive = activeBg.presetInteractive !== false
  const presetMotionSpeed: PresetMotionSpeed = activeBg.presetMotionSpeed ?? 'gentle'

  const liveDisplayPreset: StudioAtmospherePreset =
    isEditingActiveScheme && presetLoopActive && slideshowStatus.currentId &&
    isBackgroundPreset(slideshowStatus.currentId)
      ? resolveStudioPreset(slideshowStatus.currentId)
      : activeStudioPreset
  const liveDisplayPalette: PresetPaletteId =
    isEditingActiveScheme && presetLoopActive && slideshowStatus.currentPalette
      ? slideshowStatus.currentPalette
      : activePalette

  const liveCuratedId: BuiltinWallpaperId =
    isEditingActiveScheme && curatedLoopActive && isBuiltinWallpaperId(slideshowStatus.currentId)
      ? slideshowStatus.currentId
      : isBuiltinWallpaperId(activeBg.wallpaperId)
        ? activeBg.wallpaperId
        : DEFAULT_WALLPAPER_ID
  const liveCuratedSpec = CURATED_SPEC_MAP.get(liveCuratedId) ?? CURATED_WALLPAPERS[0]!
  const liveCuratedUrl = buildWallpaperUrl(0, WALLPAPER_API_PATH, liveCuratedId)

  const liveLocalItem =
    (isEditingActiveScheme && localLoopActive && slideshowStatus.currentId
      ? libraryItems.find((item) => item.id === slideshowStatus.currentId)
      : undefined) ??
    libraryItems.find((item) => item.id === activeBg.wallpaperId) ??
    libraryItems[0]

  const scrimPercent = Math.round(Math.min(0.6, Math.max(0, activeBg.scrimOpacity)) * 100)
  const vignettePercent = Math.round(Math.min(0.6, Math.max(0, activeBg.vignetteOpacity)) * 100)
  const blurPx = Math.round(Math.min(16, Math.max(0, activeBg.blurPx)))
  const saturationPercent = Math.round(Math.min(1.3, Math.max(0.8, activeBg.saturation)) * 100)
  const showEdgeColor = activeBg.imageFit === 'fit' || activeBg.imageFit === 'center'

  const handleSurpriseMe = (): void => {
    const pick = pickRandomAtmosphere(activeBg.preset, activePalette)
    applyBgPatch({
      mode: 'preset',
      preset: pick.preset,
      presetPalette: pick.presetPalette,
      presetAnimated: true,
    })
  }

  const renderOpticalTuning = (): React.ReactElement | null => {
    if (activeBg.mode !== 'image') return null
    return (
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
    )
  }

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

      {/* ================================================================
          HUB VIEW: 3 Compact Collection Portal Cards
          ================================================================ */}
      {studioView === 'hub' && (
        <div className="dsh-lp-wp-hub">
          <div className="dsh-lp-wp-portal-list">
            {/* Portal 1: Curated Wallpapers */}
            <div
              className={`dsh-lp-wp-portal-card${curatedPortalActive ? ' is-active' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={t('settings.portal.curatedTitle')}
              onClick={() => {
                setStudioView('curated')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setStudioView('curated')
                }
              }}
            >
              <div className="dsh-lp-wp-portal-thumb is-stack">
                <div
                  className="dsh-lp-wp-portal-photo"
                  style={{
                    backgroundImage: `url("${liveCuratedUrl}")`,
                    backgroundPosition: liveCuratedSpec.thumbPosition,
                  }}
                  aria-hidden="true"
                />
              </div>
              <div className="dsh-lp-wp-portal-meta">
                <div className="dsh-lp-wp-portal-title-row">
                  <span className="dsh-lp-wp-portal-title">{t('settings.portal.curatedTitle')}</span>
                  {curatedLoopActive ? (
                    <span className="dsh-lp-wp-portal-badge is-cycling">
                      <span className={`dsh-lp-wp-live-dot${slideshowStatus.paused ? ' is-paused' : ''}`} aria-hidden="true" />
                      {isEditingActiveScheme && slideshowStatus.total > 0
                        ? t('settings.portal.cyclingProgress', {
                            current: slideshowStatus.currentIndex + 1,
                            total: slideshowStatus.total,
                          })
                        : t('settings.portal.cyclingBadge')}
                    </span>
                  ) : curatedPortalActive ? (
                    <span className="dsh-lp-wp-portal-badge is-active">
                      {t('settings.portal.activeBadge')}
                    </span>
                  ) : null}
                </div>
                <span className="dsh-lp-wp-portal-sub">
                  {curatedPortalActive
                    ? t(liveCuratedSpec.titleKey)
                    : t('settings.portal.curatedSub')}
                </span>
              </div>
              <div className="dsh-lp-wp-portal-tail">
                {curatedLoopActive && isEditingActiveScheme && (
                  <button
                    type="button"
                    className="dsh-lp-wp-portal-next-btn"
                    title={t('settings.slideshow.nextAria')}
                    aria-label={t('settings.slideshow.nextAria')}
                    onClick={(event) => {
                      event.stopPropagation()
                      wallpaperSlideshowBus.triggerNext()
                    }}
                  >
                    <SkipNextIcon />
                  </button>
                )}
                <span className="dsh-lp-wp-portal-count">
                  {t('settings.portal.curatedCount', { count: CURATED_WALLPAPERS.length })}
                </span>
                <span className="dsh-lp-wp-portal-chevron" aria-hidden="true">
                  <ChevronRightIcon />
                </span>
              </div>
            </div>

            {/* Portal 2: Dynamic Color Atmosphere */}
            <div
              className={`dsh-lp-wp-portal-card${presetPortalActive ? ' is-active' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={t('settings.portal.presetTitle')}
              onClick={() => {
                setStudioView('preset')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setStudioView('preset')
                }
              }}
            >
              <div className="dsh-lp-wp-portal-thumb">
                <PresetBackdrop
                  preset={liveDisplayPreset}
                  palette={liveDisplayPalette}
                  customColor={effectiveCustomColor}
                  colorScheme={previewScheme}
                  animated={presetAnimated && !reduceMotion}
                  motionSpeed={presetMotionSpeed}
                  variant="card"
                  className="dsh-lp-wp-portal-live-bg"
                />
              </div>
              <div className="dsh-lp-wp-portal-meta">
                <div className="dsh-lp-wp-portal-title-row">
                  <span className="dsh-lp-wp-portal-title">{t('settings.portal.presetTitle')}</span>
                  {presetLoopActive ? (
                    <span className="dsh-lp-wp-portal-badge is-cycling">
                      <span className={`dsh-lp-wp-live-dot${slideshowStatus.paused ? ' is-paused' : ''}`} aria-hidden="true" />
                      {isEditingActiveScheme && slideshowStatus.total > 0
                        ? t('settings.portal.cyclingProgress', {
                            current: slideshowStatus.currentIndex + 1,
                            total: slideshowStatus.total,
                          })
                        : t('settings.portal.cyclingBadge')}
                    </span>
                  ) : presetPortalActive ? (
                    <span className="dsh-lp-wp-portal-badge is-active">
                      {t('settings.portal.activeBadge')}
                    </span>
                  ) : null}
                </div>
                <span className="dsh-lp-wp-portal-sub">
                  {t('settings.portal.presetSub', {
                    preset: t(presetLabelKey(liveDisplayPreset)),
                    palette: t(paletteLabelKey(liveDisplayPalette)),
                    motion:
                      presetAnimated && !reduceMotion
                        ? t('settings.portal.motionOn')
                        : t('settings.portal.motionOff'),
                  })}
                </span>
              </div>
              <div className="dsh-lp-wp-portal-tail">
                {presetLoopActive && isEditingActiveScheme && (
                  <button
                    type="button"
                    className="dsh-lp-wp-portal-next-btn"
                    title={t('settings.slideshow.nextAria')}
                    aria-label={t('settings.slideshow.nextAria')}
                    onClick={(event) => {
                      event.stopPropagation()
                      wallpaperSlideshowBus.triggerNext()
                    }}
                  >
                    <SkipNextIcon />
                  </button>
                )}
                <span className="dsh-lp-wp-portal-count">
                  {t('settings.portal.presetCount', { count: STUDIO_ATMOSPHERE_PRESETS.length })}
                </span>
                <span className="dsh-lp-wp-portal-chevron" aria-hidden="true">
                  <ChevronRightIcon />
                </span>
              </div>
            </div>

            {/* Portal 3: My Local Wallpapers */}
            <div
              className={`dsh-lp-wp-portal-card${localPortalActive ? ' is-active' : ''}`}
              role="button"
              tabIndex={0}
              aria-label={t('settings.portal.localTitle')}
              onClick={() => {
                setStudioView('local')
                void refreshLibrary()
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setStudioView('local')
                  void refreshLibrary()
                }
              }}
            >
              <div className={`dsh-lp-wp-portal-thumb${libraryItems.length > 1 ? ' is-stack' : ''}`}>
                {liveLocalItem ? (
                  <div
                    className="dsh-lp-wp-portal-photo"
                    style={{
                      backgroundImage: `url("${buildWallpaperUrl(libraryItemVersion(liveLocalItem), WALLPAPER_API_PATH, liveLocalItem.id)}")`,
                    }}
                    aria-hidden="true"
                  />
                ) : (
                  <div className="dsh-lp-wp-portal-empty-thumb" aria-hidden="true">
                    <UploadFrameIcon />
                  </div>
                )}
              </div>
              <div className="dsh-lp-wp-portal-meta">
                <div className="dsh-lp-wp-portal-title-row">
                  <span className="dsh-lp-wp-portal-title">{t('settings.portal.localTitle')}</span>
                  {localLoopActive ? (
                    <span className="dsh-lp-wp-portal-badge is-cycling">
                      <span className={`dsh-lp-wp-live-dot${slideshowStatus.paused ? ' is-paused' : ''}`} aria-hidden="true" />
                      {isEditingActiveScheme && slideshowStatus.total > 0
                        ? t('settings.portal.cyclingProgress', {
                            current: slideshowStatus.currentIndex + 1,
                            total: slideshowStatus.total,
                          })
                        : t('settings.portal.cyclingBadge')}
                    </span>
                  ) : localPortalActive ? (
                    <span className="dsh-lp-wp-portal-badge is-active">
                      {t('settings.portal.activeBadge')}
                    </span>
                  ) : null}
                </div>
                <span className="dsh-lp-wp-portal-sub">
                  {liveLocalItem
                    ? (localPortalActive ? liveLocalItem.name : t('settings.portal.localSubWithCount', { count: libraryItems.length }))
                    : t('settings.portal.localSubEmpty')}
                </span>
              </div>
              <div className="dsh-lp-wp-portal-tail">
                {localLoopActive && isEditingActiveScheme && (
                  <button
                    type="button"
                    className="dsh-lp-wp-portal-next-btn"
                    title={t('settings.slideshow.nextAria')}
                    aria-label={t('settings.slideshow.nextAria')}
                    onClick={(event) => {
                      event.stopPropagation()
                      wallpaperSlideshowBus.triggerNext()
                    }}
                  >
                    <SkipNextIcon />
                  </button>
                )}
                <span className="dsh-lp-wp-portal-count">
                  {libraryItems.length}/{libraryMaxItems}
                </span>
                <span className="dsh-lp-wp-portal-chevron" aria-hidden="true">
                  <ChevronRightIcon />
                </span>
              </div>
            </div>
          </div>

          {/* Compact Live Playback Summary Bar */}
          {slideshowEnabled && slideshow && (
            <div className="dsh-lp-wp-playback-bar">
              <div className="dsh-lp-wp-playback-copy">
                <span className={`dsh-lp-wp-live-dot${slideshowStatus.paused ? ' is-paused' : ''}`} aria-hidden="true" />
                <span>
                  {t('settings.slideshow.summaryBar', {
                    interval: t(intervalLabelKey(slideshow.intervalSec)),
                    order:
                      slideshow.order === 'sequential'
                        ? t('settings.slideshow.orderSequential')
                        : t('settings.slideshow.orderShuffle'),
                  })}
                </span>
              </div>
              {isEditingActiveScheme && (
                <div className="dsh-lp-wp-cycle-actions">
                  <button
                    type="button"
                    className="dsh-lp-wp-mini-btn"
                    aria-label={slideshowStatus.paused ? t('settings.slideshow.resumeAria') : t('settings.slideshow.pauseAria')}
                    onClick={() => {
                      wallpaperSlideshowBus.togglePaused()
                    }}
                  >
                    {slideshowStatus.paused ? <PlayIcon /> : <PauseIcon />}
                  </button>
                  <button
                    type="button"
                    className="dsh-lp-wp-mini-btn"
                    aria-label={t('settings.slideshow.nextAria')}
                    onClick={() => {
                      wallpaperSlideshowBus.triggerNext()
                    }}
                  >
                    <SkipNextIcon />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Optical Tuning Accordion on Hub (Image mode only) */}
          {activeBg.mode === 'image' && (
            <div className="dsh-lp-wp-optical-accordion">
              <button
                type="button"
                className="dsh-lp-wp-optical-trigger"
                aria-expanded={opticalExpandedOnHub}
                onClick={() => {
                  setOpticalExpandedOnHub((prev) => !prev)
                }}
              >
                <span className="dsh-lp-wp-optical-label">{t('settings.optical.accordionTitle')}</span>
                <span className="dsh-lp-wp-optical-summary">
                  {t('settings.optical.accordionSummary', {
                    fit: t(fitModeLabelKey(activeBg.imageFit)),
                    scrim: scrimPercent,
                    blur: blurPx,
                  })}
                </span>
                <span
                  className={`dsh-lp-wp-optical-caret${opticalExpandedOnHub ? ' is-open' : ''}`}
                  aria-hidden="true"
                >
                  <ChevronRightIcon />
                </span>
              </button>
              {opticalExpandedOnHub && renderOpticalTuning()}
            </div>
          )}
        </div>
      )}

      {/* ================================================================
          SUB-VIEW 1: Curated Bundled Wallpapers
          ================================================================ */}
      {studioView === 'curated' && (
        <div className="dsh-lp-wp-subpage">
          <div className="dsh-lp-wp-subhead">
            <button
              type="button"
              className="dsh-lp-wp-back-btn"
              onClick={() => {
                setStudioView('hub')
              }}
            >
              <ChevronLeftIcon />
              <span>{t('settings.portal.back')}</span>
            </button>
            <h4 className="dsh-lp-wp-subtitle">{t('settings.portal.curatedTitle')}</h4>
            <span className="dsh-lp-wp-subcount">
              {t('settings.portal.curatedCount', { count: CURATED_WALLPAPERS.length })}
            </span>
          </div>

          <SlideshowControlCard
            source="curated"
            slideshow={slideshow}
            title={t('settings.slideshow.curatedTitle')}
            desc={t('settings.slideshow.curatedDesc')}
            isEditingActiveScheme={isEditingActiveScheme}
            paused={slideshowStatus.paused}
            currentIndex={slideshowStatus.currentIndex}
            total={slideshowStatus.total}
            t={t}
            onChange={updateSlideshow}
          />

          <div className="dsh-lp-featured-wp-grid">
            {CURATED_WALLPAPERS.map((card) => {
              const cardUrl = buildWallpaperUrl(0, WALLPAPER_API_PATH, card.id)
              const isShowing = curatedLoopActive && isEditingActiveScheme
                ? slideshowStatus.currentId === card.id
                : isBuiltinWallpaperActive(activeBg, card.id)
              const inLoop = selectedCuratedIds.includes(card.id)
              const canToggleOff = !inLoop || selectedCuratedIds.length > 2
              return (
                <div
                  key={card.id}
                  className={`dsh-lp-featured-wp-wrap${card.hero ? ' is-hero' : ''}`}
                >
                  <button
                    type="button"
                    aria-pressed={isShowing}
                    className={`dsh-lp-featured-wp-card${card.hero ? ' is-hero' : ''}${isShowing ? ' is-active' : ''}`}
                    onClick={() => {
                      setLocalMissing(false)
                      onWallpaperMissingChange?.(false)
                      if (curatedLoopActive && isEditingActiveScheme && inLoop) {
                        wallpaperSlideshowBus.jumpToId(card.id)
                        return
                      }
                      applyBgPatch({
                        mode: 'image',
                        wallpaperId: card.id,
                        imageVersion: 0,
                        ...(curatedLoopActive && slideshow
                          ? { slideshow: { ...slideshow, enabled: false } }
                          : {}),
                      })
                    }}
                  >
                    <div
                      className="dsh-lp-featured-wp-thumb"
                      style={{
                        backgroundImage: `url("${cardUrl}")`,
                        backgroundPosition: card.thumbPosition,
                      }}
                      aria-hidden="true"
                    />
                    <div className="dsh-lp-featured-wp-scrim" aria-hidden="true" />
                    <div className="dsh-lp-featured-wp-meta">
                      <span className="dsh-lp-featured-wp-badge">
                        {t(card.badgeKey)}
                      </span>
                      <span className="dsh-lp-featured-wp-title">
                        {t(card.titleKey)}
                      </span>
                      <span className="dsh-lp-featured-wp-desc">
                        {t(card.descKey)}
                      </span>
                    </div>
                    {isShowing && (
                      <span className="dsh-lp-wp-active-check" aria-hidden="true">
                        <CheckBadgeIcon />
                      </span>
                    )}
                  </button>
                  {curatedLoopActive && (
                    <button
                      type="button"
                      className={`dsh-lp-wp-loop-toggle${inLoop ? ' is-included' : ''}`}
                      aria-pressed={inLoop}
                      disabled={!canToggleOff}
                      title={
                        !canToggleOff
                          ? t('settings.slideshow.minTwoHint')
                          : t('settings.slideshow.includeInLoopAria', { name: t(card.titleKey) })
                      }
                      aria-label={t('settings.slideshow.includeInLoopAria', { name: t(card.titleKey) })}
                      onClick={(event) => {
                        event.stopPropagation()
                        toggleLoopMembership('curated', BUILTIN_WALLPAPER_IDS, card.id)
                      }}
                    >
                      <LoopIcon />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {renderOpticalTuning()}
        </div>
      )}

      {/* ================================================================
          SUB-VIEW 2: Dynamic Color Atmosphere Studio
          ================================================================ */}
      {studioView === 'preset' && (
        <div className="dsh-lp-wp-subpage">
          <div className="dsh-lp-wp-subhead">
            <button
              type="button"
              className="dsh-lp-wp-back-btn"
              onClick={() => {
                setStudioView('hub')
              }}
            >
              <ChevronLeftIcon />
              <span>{t('settings.portal.back')}</span>
            </button>
            <h4 className="dsh-lp-wp-subtitle">{t('settings.portal.presetTitle')}</h4>
            <button
              type="button"
              className="dsh-lp-wp-surprise-btn"
              onClick={handleSurpriseMe}
            >
              <SparkleIcon />
              <span>{t('settings.palette.surprise')}</span>
            </button>
          </div>

          {/* Live Interactive Desktop Stage Preview (16:7) */}
          <div
            className="dsh-lp-preset-stage"
            data-color-scheme={previewScheme}
            data-interactive={presetInteractive && !reduceMotion ? 'true' : 'false'}
          >
            <PresetBackdrop
              preset={liveDisplayPreset}
              palette={liveDisplayPalette}
              customColor={effectiveCustomColor}
              colorScheme={previewScheme}
              animated={presetAnimated && !reduceMotion}
              motionSpeed={presetMotionSpeed}
              interactive={presetInteractive && !reduceMotion}
              variant="preview"
            />
            <div className="dsh-lp-preset-stage-chrome" aria-hidden="true">
              <div className="dsh-lp-preset-stage-pills">
                <span className="dsh-lp-preset-stage-pill">
                  {t(presetLabelKey(liveDisplayPreset))} · {t(paletteLabelKey(liveDisplayPalette))}
                </span>
                <span className={`dsh-lp-preset-stage-pill${presetAnimated && !reduceMotion ? ' is-live' : ''}`}>
                  {presetAnimated && !reduceMotion
                    ? t('settings.motion.liveBadge')
                    : t('settings.motion.staticBadge')}
                </span>
              </div>
              <div className="dsh-lp-preset-stage-icons">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <div className="dsh-lp-preset-stage-dock" />
            </div>
          </div>

          {/* 4 Next-Gen Atmosphere Worlds (2×2 Grid) tinted live with active palette */}
          <div
            className="dsh-lp-preset-grid"
            role="radiogroup"
            aria-label={t('settings.portal.presetTitle')}
            onKeyDown={(event) => {
              const currentPresetIndex =
                activeBg.mode === 'preset'
                  ? Math.max(0, STUDIO_ATMOSPHERE_PRESETS.indexOf(activeStudioPreset))
                  : 0
              handleRovingSelectionKeyDown(event, {
                currentIndex: currentPresetIndex,
                count: STUDIO_ATMOSPHERE_PRESETS.length,
                itemSelector: '[role="radio"]',
                onSelectIndex: (nextIndex) => {
                  const nextPreset = STUDIO_ATMOSPHERE_PRESETS[nextIndex]
                  if (nextPreset) applyBgPatch({ mode: 'preset', preset: nextPreset })
                },
              })
            }}
          >
            {STUDIO_ATMOSPHERE_PRESETS.map((preset, index) => {
              const active =
                presetLoopActive &&
                isEditingActiveScheme &&
                slideshowStatus.currentId &&
                isBackgroundPreset(slideshowStatus.currentId)
                  ? resolveStudioPreset(slideshowStatus.currentId) === preset
                  : activeBg.mode === 'preset' && activeStudioPreset === preset
              const isTabStop = active || (activeBg.mode !== 'preset' && index === 0)
              const inLoop = selectedPresetIds.includes(preset)
              const canToggleOff = !inLoop || selectedPresetIds.length > 2
              return (
                <div key={preset} className="dsh-lp-preset-card-wrap">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={isTabStop ? 0 : -1}
                    className={`dsh-lp-preset-card${active ? ' is-active' : ''}`}
                    onClick={() => {
                      if (presetLoopActive && isEditingActiveScheme && inLoop) {
                        wallpaperSlideshowBus.jumpToId(preset)
                        return
                      }
                      applyBgPatch({
                        mode: 'preset',
                        preset,
                        ...(presetLoopActive && slideshow
                          ? { slideshow: { ...slideshow, enabled: false } }
                          : {}),
                      })
                    }}
                  >
                    <div
                      className={`dsh-lp-preset-thumb${preset === 'caustics' ? ' dsh-lp-preset-thumb--caustics' : ''}`}
                      data-color-scheme={previewScheme}
                      aria-hidden="true"
                    >
                      <PresetBackdrop
                        preset={preset}
                        palette={activePalette}
                        customColor={effectiveCustomColor}
                        colorScheme={previewScheme}
                        animated={false}
                        variant="card"
                        className="dsh-lp-preset-thumb-bg"
                      />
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
                    <div className="dsh-lp-preset-meta">
                      <span className="dsh-lp-preset-name">{t(presetLabelKey(preset))}</span>
                      <span className="dsh-lp-preset-sub">{t(presetSubtitleKey(preset))}</span>
                    </div>
                  </button>
                  {presetLoopActive && (
                    <button
                      type="button"
                      className={`dsh-lp-wp-loop-toggle is-preset${inLoop ? ' is-included' : ''}`}
                      aria-pressed={inLoop}
                      disabled={!canToggleOff}
                      title={
                        !canToggleOff
                          ? t('settings.slideshow.minTwoHint')
                          : t('settings.slideshow.includeInLoopAria', { name: t(presetLabelKey(preset)) })
                      }
                      aria-label={t('settings.slideshow.includeInLoopAria', { name: t(presetLabelKey(preset)) })}
                      onClick={(event) => {
                        event.stopPropagation()
                        toggleLoopMembership('preset', STUDIO_ATMOSPHERE_PRESETS, preset)
                      }}
                    >
                      <LoopIcon />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {/* Generative Color Palette Studio */}
          <div className="dsh-lp-palette-studio">
            <div className="dsh-lp-field-label">{t('settings.palette.title')}</div>
            <div
              className="dsh-lp-palette-orbs"
              role="radiogroup"
              aria-label={t('settings.palette.title')}
              onKeyDown={(event) => {
                handleRovingSelectionKeyDown(event, {
                  currentIndex: Math.max(0, PRESET_PALETTE_IDS.indexOf(activePalette)),
                  count: PRESET_PALETTE_IDS.length,
                  itemSelector: '[role="radio"]',
                  onSelectIndex: (nextIndex) => {
                    const nextPal = PRESET_PALETTE_IDS[nextIndex]
                    if (nextPal) {
                      applyBgPatch({
                        mode: 'preset',
                        presetPalette: nextPal,
                        ...(nextPal === 'custom' ? { presetCustomColor: effectiveCustomColor } : {}),
                      })
                    }
                  },
                })
              }}
            >
              {PRESET_PALETTE_SPECS.map((spec) => {
                const active = activePalette === spec.id
                return (
                  <button
                    key={spec.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`dsh-lp-palette-orb-btn${active ? ' is-active' : ''}`}
                    onClick={() => {
                      applyBgPatch({
                        mode: 'preset',
                        presetPalette: spec.id,
                      })
                    }}
                  >
                    <span
                      className="dsh-lp-palette-orb"
                      style={{
                        background: `radial-gradient(circle at 28% 26%, rgba(255,255,255,0.48), transparent 46%), conic-gradient(from 210deg, ${spec.previewColors[0]}, ${spec.previewColors[1]}, ${spec.previewColors[2]}, ${spec.previewColors[0]})`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="dsh-lp-palette-orb-name">{t(paletteLabelKey(spec.id))}</span>
                  </button>
                )
              })}
              <button
                type="button"
                role="radio"
                aria-checked={activePalette === 'custom'}
                tabIndex={activePalette === 'custom' ? 0 : -1}
                className={`dsh-lp-palette-orb-btn${activePalette === 'custom' ? ' is-active' : ''}`}
                onClick={() => {
                  applyBgPatch({
                    mode: 'preset',
                    presetPalette: 'custom',
                    presetCustomColor: effectiveCustomColor,
                  })
                }}
              >
                <span
                  className="dsh-lp-palette-orb is-custom"
                  style={
                    activePalette === 'custom'
                      ? {
                          background: `radial-gradient(circle at 30% 26%, rgba(255,255,255,0.46), transparent 45%), ${effectiveCustomColor}`,
                        }
                      : undefined
                  }
                  aria-hidden="true"
                />
                <span className="dsh-lp-palette-orb-name">{t('settings.palette.custom')}</span>
              </button>
            </div>

            {activePalette === 'custom' && (
              <div className="dsh-lp-custom-color-bar">
                <div className="dsh-lp-slider-row">
                  <div className="dsh-lp-slider-head">
                    <label className="dsh-lp-field-label" htmlFor={customHueId}>
                      {t('settings.palette.customHue')}
                    </label>
                    <span className="dsh-lp-slider-val">{customHsl.h}°</span>
                  </div>
                  <input
                    id={customHueId}
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={customHsl.h}
                    className="dsh-lp-hue-slider"
                    onChange={(event) => {
                      const nextHue = Number(event.target.value)
                      if (Number.isFinite(nextHue)) {
                        const nextHex = hslToHex(nextHue, Math.max(58, customHsl.s), Math.min(68, Math.max(46, customHsl.l)))
                        applyBgPatch({
                          mode: 'preset',
                          presetPalette: 'custom',
                          presetCustomColor: nextHex,
                        })
                      }
                    }}
                  />
                </div>
                <div className="dsh-lp-custom-color-row">
                  <label className="dsh-lp-color-picker-wrap">
                    <input
                      id={customHexId}
                      type="color"
                      className="dsh-lp-color-input"
                      aria-label={t('settings.palette.customPickerAria')}
                      value={effectiveCustomColor}
                      onChange={(event) => {
                        const safeHex = normalizeHex6(event.target.value)
                        if (safeHex) {
                          applyBgPatch({
                            mode: 'preset',
                            presetPalette: 'custom',
                            presetCustomColor: safeHex,
                          })
                        }
                      }}
                    />
                    <span className="dsh-lp-color-hex">{effectiveCustomColor}</span>
                  </label>
                  <div className="dsh-lp-custom-seeds">
                    {CUSTOM_COLOR_SEED_SWATCHES.map((seedHex) => {
                      const active = effectiveCustomColor === seedHex
                      return (
                        <button
                          key={seedHex}
                          type="button"
                          className={`dsh-lp-color-swatch${active ? ' is-active' : ''}`}
                          style={{ backgroundColor: seedHex }}
                          aria-label={seedHex}
                          aria-pressed={active}
                          onClick={() => {
                            applyBgPatch({
                              mode: 'preset',
                              presetPalette: 'custom',
                              presetCustomColor: seedHex,
                            })
                          }}
                        />
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Living Ambient Animation Controls */}
          <div className="dsh-lp-motion-card">
            <div className="dsh-lp-toggle-row">
              <div className="dsh-lp-toggle-copy">
                <div className="dsh-lp-toggle-title">{t('settings.motion.title')}</div>
                <div className="dsh-lp-toggle-desc">{t('settings.motion.desc')}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={presetAnimated}
                aria-label={t('settings.motion.title')}
                className={`dsh-lp-switch${presetAnimated ? ' is-on' : ''}`}
                onClick={() => {
                  applyBgPatch({ presetAnimated: !presetAnimated })
                }}
              >
                <span className="dsh-lp-switch-thumb" />
              </button>
            </div>

            {presetAnimated && (
              <div className="dsh-lp-field-group">
                <span className="dsh-lp-field-label">{t('settings.motion.speedLabel')}</span>
                <div
                  className="dsh-lp-segmented"
                  role="radiogroup"
                  aria-label={t('settings.motion.speedLabel')}
                  onKeyDown={(event) => {
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: Math.max(0, PRESET_MOTION_SPEEDS.indexOf(presetMotionSpeed)),
                      count: PRESET_MOTION_SPEEDS.length,
                      itemSelector: '[role="radio"]',
                      onSelectIndex: (nextIndex) => {
                        const nextSpeed = PRESET_MOTION_SPEEDS[nextIndex]
                        if (nextSpeed) applyBgPatch({ presetMotionSpeed: nextSpeed })
                      },
                    })
                  }}
                >
                  {PRESET_MOTION_SPEEDS.map((speed) => {
                    const active = presetMotionSpeed === speed
                    return (
                      <button
                        key={speed}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={active ? 0 : -1}
                        className={`dsh-lp-segmented-btn${active ? ' is-active' : ''}`}
                        onClick={() => {
                          applyBgPatch({ presetMotionSpeed: speed })
                        }}
                      >
                        {t(motionSpeedLabelKey(speed))}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="dsh-lp-motion-divider" aria-hidden="true" />

            <div className="dsh-lp-toggle-row">
              <div className="dsh-lp-toggle-copy">
                <div className="dsh-lp-toggle-title">{t('settings.motion.interactiveTitle')}</div>
                <div className="dsh-lp-toggle-desc">{t('settings.motion.interactiveDesc')}</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={presetInteractive}
                aria-label={t('settings.motion.interactiveTitle')}
                className={`dsh-lp-switch${presetInteractive ? ' is-on' : ''}`}
                onClick={() => {
                  applyBgPatch({ presetInteractive: !presetInteractive })
                }}
              >
                <span className="dsh-lp-switch-thumb" />
              </button>
            </div>

            {reduceMotion && (
              <div className="dsh-lp-inline-notice" role="status">
                <span>{t('settings.motion.reduceMotionNote')}</span>
              </div>
            )}
          </div>

          <SlideshowControlCard
            source="preset"
            slideshow={slideshow}
            title={t('settings.slideshow.presetTitle')}
            desc={t('settings.slideshow.presetDesc')}
            isEditingActiveScheme={isEditingActiveScheme}
            paused={slideshowStatus.paused}
            currentIndex={slideshowStatus.currentIndex}
            total={slideshowStatus.total}
            t={t}
            onChange={updateSlideshow}
          />
        </div>
      )}

      {/* ================================================================
          SUB-VIEW 3: My Local Wallpapers (Multi-Image Library + Upload)
          ================================================================ */}
      {studioView === 'local' && (
        <div className="dsh-lp-wp-subpage dsh-lp-wp-upload-block">
          <div className="dsh-lp-wp-subhead">
            <button
              type="button"
              className="dsh-lp-wp-back-btn"
              onClick={() => {
                setStudioView('hub')
              }}
            >
              <ChevronLeftIcon />
              <span>{t('settings.portal.back')}</span>
            </button>
            <h4 className="dsh-lp-wp-subtitle">{t('settings.portal.localTitle')}</h4>
            <span className="dsh-lp-wp-subcount">
              {t('settings.wallpaper.libraryCount', {
                count: libraryItems.length,
                max: libraryMaxItems,
              })}
            </span>
          </div>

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

          <SlideshowControlCard
            source="local"
            slideshow={slideshow}
            title={t('settings.slideshow.localTitle')}
            desc={t('settings.slideshow.localDesc')}
            disabled={libraryItems.length < 2}
            disabledHint={t('settings.slideshow.localNeedTwoHint')}
            isEditingActiveScheme={isEditingActiveScheme}
            paused={slideshowStatus.paused}
            currentIndex={slideshowStatus.currentIndex}
            total={slideshowStatus.total}
            t={t}
            onChange={updateSlideshow}
          />

          {/* Saved Multi-Wallpaper Grid */}
          {libraryItems.length > 0 ? (
            <div
              className="dsh-lp-wp-lib-grid"
              role="list"
              aria-label={t('settings.wallpaper.libraryTitle')}
            >
              {libraryItems.map((item) => {
                const isSelected = localLoopActive && isEditingActiveScheme && slideshowStatus.currentId
                  ? slideshowStatus.currentId === item.id
                  : activeBg.mode === 'image' && activeBg.wallpaperId === item.id
                const isDeleting = deletingId === item.id
                const itemVer = libraryItemVersion(item)
                const thumbUrl = buildWallpaperUrl(itemVer, WALLPAPER_API_PATH, item.id)
                const inLoop = selectedLocalIds.includes(item.id)
                const canToggleOff = !inLoop || selectedLocalIds.length > 2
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
                        if (localLoopActive && isEditingActiveScheme && inLoop) {
                          wallpaperSlideshowBus.jumpToId(item.id)
                          return
                        }
                        applyBgPatch({
                          mode: 'image',
                          wallpaperId: item.id,
                          imageVersion: itemVer,
                          ...(localLoopActive && slideshow
                            ? { slideshow: { ...slideshow, enabled: false } }
                            : {}),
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
                    {localLoopActive && (
                      <button
                        type="button"
                        className={`dsh-lp-wp-loop-toggle is-local${inLoop ? ' is-included' : ''}`}
                        aria-pressed={inLoop}
                        disabled={!canToggleOff}
                        title={
                          !canToggleOff
                            ? t('settings.slideshow.minTwoHint')
                            : t('settings.slideshow.includeInLoopAria', { name: item.name })
                        }
                        aria-label={t('settings.slideshow.includeInLoopAria', { name: item.name })}
                        onClick={(event) => {
                          event.stopPropagation()
                          toggleLoopMembership('local', localIds, item.id)
                        }}
                      >
                        <LoopIcon />
                      </button>
                    )}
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

          {renderOpticalTuning()}
        </div>
      )}
    </div>
  )
}
