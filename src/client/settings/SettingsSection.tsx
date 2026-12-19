/**
 * Reusable MyDesktop Settings Section (`SettingsSection`) and slide-over
 * Quick Settings Drawer (`SettingsDrawer`).
 *
 * Renders identically in BOTH:
 * - DSH native `settings.section` (`mode="page"`)
 * - MyDesktop desktop's in-page quick settings drawer (`mode="drawer"`)
 *
 * Includes: Open on Startup toggle, Background Presets & Local Wallpaper
 * Controls (5 Windows fit modes, edge color, scrim & blur sliders), and the
 * embedded `ShortcutRecorder` with conflict confirmation & bidirectional restore.
 */
import React, { useEffect, useRef } from 'react'
import {
  MAX_GRID_COLUMNS_OPTIONS,
  MY_DESKTOP_PANEL_ID,
  type BackgroundConfig,
  type DisplacedShortcutRecord,
  type MaxGridColumns,
  type MyDesktopPreferencesV1,
} from '../../shared/types.ts'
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
  readonly wallpaperMissing?: boolean
  readonly onUpdateBackground: (patch: Partial<BackgroundConfig>) => void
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

/**
 * Full MyDesktop settings surface (Startup, Background & Local Wallpaper, Shortcut).
 */
export function SettingsSection({
  mode = 'page',
  openOnStartup,
  onSetOpenOnStartup,
  maxColumns,
  onSetMaxColumns,
  background,
  preferences,
  wallpaperMissing = false,
  onUpdateBackground,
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

  const handleOpenMyDesktop = (): void => {
    getLayout?.()?.selectPanel(MY_DESKTOP_PANEL_ID)
    onClose?.()
  }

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

        {/* Desktop layout column ceiling */}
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
                    {t(colsOption === 8 ? 'settings.maxColumns.8' : 'settings.maxColumns.6')}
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
