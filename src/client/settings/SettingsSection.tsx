/**
 * Reusable MyDesktop Settings Section (`SettingsSection`) and slide-over
 * Quick Settings Drawer (`SettingsDrawer`).
 *
 * Renders identically in BOTH:
 * - DSH native `settings.section` (`mode="page"`)
 * - MyDesktop desktop's in-page quick settings drawer (`mode="drawer"`)
 *
 * Includes: iPadOS 18 Icon Style visual selector (Default / Dark / Tinted +
 * hue slider & one-click wallpaper accent sampler), Large Minimalist Icon Mode,
 * 3-tier Grid Density (5×3 / 6×4 / 8×5), Wallpaper Atmosphere Studio, Open on
 * Startup toggle, and the embedded `ShortcutRecorder`.
 */
import React, { useEffect, useRef } from 'react'
import {
  DEFAULT_ICON_TINT_HUE,
  ICON_STYLE_PRESETS,
  MAX_GRID_COLUMNS_OPTIONS,
  MY_DESKTOP_PANEL_ID,
  type BackgroundConfig,
  type DisplacedShortcutRecord,
  type IconStylePreset,
  type MaxGridColumns,
  type MyDesktopPreferencesV1,
} from '../../shared/types.ts'
import { hexToHue, sanitizeIconTintHue } from '../../shared/icon-palette.ts'
import type { DshLayoutService, DshShortcutsService } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { ShortcutRecorder } from '../shortcuts/ShortcutRecorder.tsx'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { WallpaperControls } from './WallpaperControls.tsx'

export interface SettingsSectionProps {
  /** `'page'` inside DSH Settings, `'drawer'` inside MyDesktop quick settings. */
  readonly mode?: 'page' | 'drawer'
  readonly openOnStartup: boolean
  readonly onSetOpenOnStartup: (value: boolean) => void
  readonly maxColumns: MaxGridColumns
  readonly onSetMaxColumns: (value: MaxGridColumns) => void
  readonly background: BackgroundConfig
  readonly preferences?: MyDesktopPreferencesV1
  readonly wallpaperAccent?: string | null
  readonly wallpaperMissing?: boolean
  readonly onUpdateBackground: (patch: Partial<BackgroundConfig>) => void
  readonly onUpdatePreferences?: (
    updater: (current: MyDesktopPreferencesV1) => MyDesktopPreferencesV1,
  ) => void
  readonly onSetWallpaperPairEnabled?: (enabled: boolean) => void
  readonly onUpdatePairedBackground?: (
    scheme: 'light' | 'dark',
    patch: Partial<BackgroundConfig>,
  ) => void
  readonly onWallpaperMissingChange?: (missing: boolean) => void
  readonly shortcuts: DshShortcutsService | undefined
  readonly displacedShortcuts: readonly DisplacedShortcutRecord[]
  readonly onSaveDisplacedShortcuts: (records: readonly DisplacedShortcutRecord[]) => void
  readonly onNotify?: (message: string, tone?: 'info' | 'success' | 'error') => void
  readonly getLayout?: () => DshLayoutService | undefined
  readonly onClose?: () => void
  readonly colorScheme?: 'light' | 'dark'
  readonly t: MyDesktopTranslateFn
}

function readLiveWallpaperAccent(propAccent: string | null | undefined): string | null {
  if (typeof propAccent === 'string' && propAccent.trim().length > 0) {
    return propAccent.trim()
  }
  if (typeof document === 'undefined' || typeof window === 'undefined') return null
  const root = document.querySelector<HTMLElement>('.dsh-lp-root')
  if (!root) return null
  const cssVal = window.getComputedStyle(root).getPropertyValue('--lp-wallpaper-accent').trim()
  return cssVal.length > 0 ? cssVal : null
}

function IconStyleMiniPreview({
  stylePreset,
  tintHue,
}: {
  readonly stylePreset: IconStylePreset
  readonly tintHue: number
}): React.ReactElement {
  return (
    <span
      className={`dsh-lp-style-preview is-${stylePreset}`}
      style={{ '--lp-preview-hue': String(tintHue) } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="dsh-lp-style-preview-tile is-a">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
          <path
            d="M8 2.5l1.3 3.5L12.8 7.3 9.3 8.6 8 12.1 6.7 8.6 3.2 7.3l3.5-1.3L8 2.5z"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="dsh-lp-style-preview-tile is-b">
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
          <circle cx="8" cy="8" r="4.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 5.2v2.8l2 1.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </span>
    </span>
  )
}

/**
 * Full MyDesktop settings surface (Icon Style, Icon Size/Labels, Grid Density,
 * Wallpaper Atmosphere Studio, Startup, and Global Shortcut).
 */
export function SettingsSection({
  mode = 'page',
  openOnStartup,
  onSetOpenOnStartup,
  maxColumns,
  onSetMaxColumns,
  background,
  preferences,
  wallpaperAccent,
  wallpaperMissing = false,
  onUpdateBackground,
  onUpdatePreferences,
  onSetWallpaperPairEnabled,
  onUpdatePairedBackground,
  onWallpaperMissingChange,
  shortcuts,
  displacedShortcuts,
  onSaveDisplacedShortcuts,
  onNotify,
  getLayout,
  onClose,
  colorScheme = 'dark',
  t,
}: SettingsSectionProps): React.ReactElement {
  const isDrawer = mode === 'drawer'
  const iconStyle: IconStylePreset = preferences?.appearance.iconStyle ?? 'default'
  const iconTintHue: number = sanitizeIconTintHue(
    preferences?.appearance.iconTintHue ?? DEFAULT_ICON_TINT_HUE,
  )
  const isLargeMode = preferences?.appearance.iconSize === 'large'

  const handleOpenMyDesktop = (): void => {
    getLayout?.()?.selectPanel(MY_DESKTOP_PANEL_ID)
    onClose?.()
  }

  const handleSetIconStyle = (nextStyle: IconStylePreset): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        iconStyle: nextStyle,
      },
    }))
  }

  const handleSetIconTintHue = (nextHue: number): void => {
    if (!onUpdatePreferences) return
    const normalized = sanitizeIconTintHue(nextHue)
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        iconStyle: 'tinted',
        iconTintHue: normalized,
      },
    }))
  }

  const handleSampleWallpaperAccent = (): void => {
    const accentHex = readLiveWallpaperAccent(wallpaperAccent)
    const sampledHue = hexToHue(accentHex)
    if (sampledHue === null) {
      onNotify?.(t('settings.iconTintSampleUnavailable'), 'info')
      return
    }
    handleSetIconTintHue(sampledHue)
  }

  const handleSetLargeMode = (large: boolean): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        iconSize: large ? 'large' : 'standard',
      },
    }))
  }

  const densityLabelKey = (colsOption: MaxGridColumns) => {
    if (colsOption === 5) return 'settings.maxColumns.5' as const
    if (colsOption === 8) return 'settings.maxColumns.8' as const
    return 'settings.maxColumns.6' as const
  }

  const liveAccentHex = readLiveWallpaperAccent(wallpaperAccent)

  return (
    <div
      className={`dsh-lp-settings${isDrawer ? ' is-drawer' : ' is-page'}`}
      data-color-scheme={colorScheme}
    >
      <header className="dsh-lp-settings-header">
        <div className="dsh-lp-drawer-title-group">
          <h2 className="dsh-lp-settings-title">
            {isDrawer ? t('settings.drawerTitle') : t('settings.title')}
          </h2>
          {!isDrawer && <p className="dsh-lp-settings-subtitle">{t('settings.subtitle')}</p>}
        </div>
        <div className="dsh-lp-settings-header-actions">
          {!isDrawer && getLayout && (
            <button
              type="button"
              className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
              onClick={handleOpenMyDesktop}
            >
              {t('shortcut.commandLabel')}
            </button>
          )}
          {isDrawer && onClose && (
            <button
              type="button"
              className="dsh-lp-icon-close-btn"
              aria-label={t('settings.close')}
              onClick={onClose}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          )}
        </div>
      </header>

      <div className="dsh-lp-settings-body">
        {/* iPadOS 18 Icon Visual Styles + Large Minimalist Mode */}
        {onUpdatePreferences && (
          <section className="dsh-lp-settings-group">
            <h3 className="dsh-lp-settings-group-title">{t('settings.iconStyleTitle')}</h3>
            <div className="dsh-lp-settings-card dsh-lp-appearance-card">
              <div className="dsh-lp-toggle-copy">
                <div className="dsh-lp-toggle-desc">{t('settings.iconStyleDesc')}</div>
              </div>

              <div
                className="dsh-lp-icon-style-grid"
                role="radiogroup"
                aria-label={t('settings.iconStyleTitle')}
              >
                {ICON_STYLE_PRESETS.map((preset) => {
                  const active = iconStyle === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`dsh-lp-icon-style-card${active ? ' is-active' : ''}`}
                      onClick={() => {
                        handleSetIconStyle(preset)
                      }}
                    >
                      <IconStyleMiniPreview stylePreset={preset} tintHue={iconTintHue} />
                      <span className="dsh-lp-icon-style-name">
                        {t(`settings.iconStyle.${preset}` as const)}
                      </span>
                      <span className="dsh-lp-icon-style-sub">
                        {t(`settings.iconStyle.${preset}Sub` as const)}
                      </span>
                    </button>
                  )
                })}
              </div>

              {iconStyle === 'tinted' && (
                <div className="dsh-lp-tint-panel">
                  <div className="dsh-lp-tint-header">
                    <span className="dsh-lp-tint-label">
                      <span
                        className="dsh-lp-tint-dot"
                        style={{ background: `hsl(${iconTintHue} 82% 62%)` }}
                        aria-hidden="true"
                      />
                      {t('settings.iconTintHue')}
                      <span className="dsh-lp-tint-deg">{iconTintHue}°</span>
                    </span>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle dsh-lp-sample-accent-btn"
                      onClick={handleSampleWallpaperAccent}
                    >
                      {liveAccentHex && (
                        <span
                          className="dsh-lp-sample-accent-dot"
                          style={{ background: liveAccentHex }}
                          aria-hidden="true"
                        />
                      )}
                      {t('settings.iconTintSampleWallpaper')}
                    </button>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={iconTintHue}
                    aria-label={t('settings.iconTintHue')}
                    className="dsh-lp-hue-slider"
                    onChange={(event) => {
                      handleSetIconTintHue(Number(event.target.value))
                    }}
                  />
                </div>
              )}

              <div className="dsh-lp-appearance-divider" />

              <div className="dsh-lp-appearance-subblock">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.iconModeTitle')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.iconModeDesc')}</div>
                </div>
                <div
                  className="dsh-lp-segmented"
                  role="radiogroup"
                  aria-label={t('settings.iconModeTitle')}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!isLargeMode}
                    className={`dsh-lp-segmented-btn${!isLargeMode ? ' is-active' : ''}`}
                    onClick={() => {
                      handleSetLargeMode(false)
                    }}
                  >
                    {t('settings.iconMode.standard')}
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isLargeMode}
                    className={`dsh-lp-segmented-btn${isLargeMode ? ' is-active' : ''}`}
                    onClick={() => {
                      handleSetLargeMode(true)
                    }}
                  >
                    {t('settings.iconMode.large')}
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Desktop layout grid density (5×3 / 6×4 / 8×5) */}
        <section className="dsh-lp-settings-group">
          <h3 className="dsh-lp-settings-group-title">{t('settings.layoutTitle')}</h3>
          <div className="dsh-lp-settings-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="dsh-lp-toggle-copy">
              <div className="dsh-lp-toggle-title">{t('settings.maxColumns')}</div>
              <div className="dsh-lp-toggle-desc">{t('settings.maxColumnsDesc')}</div>
            </div>
            <div
              className="dsh-lp-segmented"
              role="radiogroup"
              aria-label={t('settings.maxColumns')}
            >
              {MAX_GRID_COLUMNS_OPTIONS.map((colsOption) => {
                const active = maxColumns === colsOption
                return (
                  <button
                    key={colsOption}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`dsh-lp-segmented-btn${active ? ' is-active' : ''}`}
                    onClick={() => {
                      onSetMaxColumns(colsOption)
                    }}
                  >
                    {t(densityLabelKey(colsOption))}
                  </button>
                )
              })}
            </div>
          </div>
        </section>

        {/* Background presets & local wallpaper */}
        <section className="dsh-lp-settings-group">
          <h3 className="dsh-lp-settings-group-title">{t('settings.backgroundTitle')}</h3>
          <div className="dsh-lp-settings-card">
            <WallpaperControls
              background={background}
              preferences={preferences}
              wallpaperMissing={wallpaperMissing}
              onUpdateBackground={onUpdateBackground}
              onSetWallpaperPairEnabled={onSetWallpaperPairEnabled}
              onUpdatePairedBackground={onUpdatePairedBackground}
              onWallpaperMissingChange={onWallpaperMissingChange}
              colorScheme={colorScheme}
              t={t}
            />
          </div>
        </section>

        {/* Startup behavior */}
        <section className="dsh-lp-settings-group">
          <h3 className="dsh-lp-settings-group-title">{t('settings.startupTitle')}</h3>
          <div className="dsh-lp-settings-card dsh-lp-toggle-row">
            <div className="dsh-lp-toggle-copy">
              <div className="dsh-lp-toggle-title">{t('settings.openOnStartup')}</div>
              <div className="dsh-lp-toggle-desc">{t('settings.openOnStartupDesc')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={openOnStartup}
              aria-label={t('settings.openOnStartup')}
              className={`dsh-lp-switch${openOnStartup ? ' is-on' : ''}`}
              onClick={() => {
                onSetOpenOnStartup(!openOnStartup)
              }}
            >
              <span className="dsh-lp-switch-thumb" />
            </button>
          </div>
        </section>

        {/* Global keyboard shortcut */}
        <section className="dsh-lp-settings-group">
          <h3 className="dsh-lp-settings-group-title">{t('shortcut.sectionTitle')}</h3>
          <div className="dsh-lp-settings-card">
            <ShortcutRecorder
              shortcuts={shortcuts}
              displacedShortcuts={displacedShortcuts}
              onSaveDisplacedShortcuts={onSaveDisplacedShortcuts}
              onNotify={onNotify}
              colorScheme={colorScheme}
              t={t}
            />
          </div>
        </section>
      </div>
    </div>
  )
}

export interface SettingsDrawerProps extends Omit<SettingsSectionProps, 'mode'> {
  readonly open: boolean
  readonly onClose: () => void
}

/**
 * Slide-over frosted glass drawer hosting `SettingsSection` directly inside MyDesktop.
 */
export function SettingsDrawer({
  open,
  onClose,
  colorScheme = 'dark',
  t,
  ...rest
}: SettingsDrawerProps): React.ReactElement | null {
  const drawerRef = useRef<HTMLElement | null>(null)
  useFocusTrap(open, drawerRef)
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      // Do not close the drawer if ShortcutRecorder is actively recording or showing a conflict modal.
      if (document.querySelector('[data-shortcut-modal="shortcut-edit"], .dsh-lp-conflict-modal')) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', onKeyDown, false)
    return () => {
      document.removeEventListener('keydown', onKeyDown, false)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="dsh-lp-drawer-backdrop"
      role="presentation"
      data-color-scheme={colorScheme}
      onClick={onClose}
    >
      <aside
        ref={drawerRef}
        className="dsh-lp-drawer dsh-lp-settings-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={t('settings.drawerTitle')}
        onClick={(event) => {
          event.stopPropagation()
        }}
      >
        <SettingsSection
          {...rest}
          mode="drawer"
          colorScheme={colorScheme}
          onClose={onClose}
          t={t}
        />
      </aside>
    </div>
  )
}
