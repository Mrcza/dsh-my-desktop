/**
 * Reusable MyDesktop Settings Section (`SettingsSection`) and slide-over
 * Quick Settings Drawer (`SettingsDrawer`).
 *
 * Renders identically in BOTH:
 * - DSH native `settings.section` (`mode="page"`)
 * - MyDesktop desktop's in-page quick settings drawer (`mode="drawer"`)
 *
 * Includes:
 * - iPadOS 18 Icon Style visual selector (Default / Dark / Tinted + hue slider)
 * - Large Minimalist Icon Mode
 * - 3-Tier Glass Material Preset (Crystal / Balanced / High Contrast)
 * - On-demand UI Element Switches (Dock, Spotlight, Auto-hide Toolbar)
 * - 3-Tier Grid Density (5×3 / 6×4 / 8×5)
 * - Wallpaper Atmosphere Studio
 * - Hot-toggleable Host Integration Switches (no restart required)
 * - Unified Desktop Apps & Reset Layout controls
 * - Desktop Profile JSON Export / Import (strictly sanitized)
 * - Open on Startup toggle & Global ShortcutRecorder
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  DEFAULT_DISPLAY_LAYOUT_PREFERENCES,
  DEFAULT_ICON_TINT_HUE,
  GLASS_STYLE_PRESETS,
  ICON_STYLE_PRESETS,
  MAX_GRID_COLUMNS_OPTIONS,
  MY_DESKTOP_PANEL_ID,
  SPLIT_ZONE_ORDERS,
  type BackgroundConfig,
  type BigScreenArrangement,
  type DisplacedShortcutRecord,
  type DisplayLayoutPreferences,
  type GlassStylePreset,
  type HostIntegrationPreferences,
  type IconStylePreset,
  type LayoutRecoveryState,
  type MaxGridColumns,
  type MyDesktopPreferencesV1,
  type ProfileImportErrorCode,
  type ProfileImportResult,
  type SplitZoneOrder,
} from '../../shared/types.ts'
import { computeBigScreenMetrics, type BigScreenMetrics } from '../../shared/adaptive-layout.ts'
import { hexToHue, sanitizeIconTintHue } from '../../shared/icon-palette.ts'
import { parseProfileImport } from '../../shared/persistence.ts'
import type { DshLayoutService, DshShortcutsService } from '../dsh-types.ts'
import type { MyDesktopLocaleKey, MyDesktopTranslateFn } from '../i18n/index.ts'
import type { WallpaperDeletionFallback } from '../../shared/background.ts'
import { ShortcutRecorder } from '../shortcuts/ShortcutRecorder.tsx'
import { buildDrawerBackdropStyle } from '../a11y/drawer-clearance.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import { useDrawerTopClearance } from '../a11y/useDrawerTopClearance.ts'
import { useEscapeLayer } from '../a11y/useEscapeLayer.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { WallpaperControls } from './WallpaperControls.tsx'

// Temporarily hide the Profile Backup & Sharing card from the settings UI.
const SHOW_PROFILE_BACKUP_UI = false

export interface SettingsSectionProps {
  /** `'page'` inside DSH Settings, `'drawer'` inside MyDesktop quick settings. */
  readonly mode?: 'page' | 'drawer'
  readonly openOnStartup: boolean
  readonly onSetOpenOnStartup: (value: boolean) => void
  readonly maxColumns: MaxGridColumns
  readonly onSetMaxColumns: (value: MaxGridColumns) => void
  readonly background: BackgroundConfig
  readonly preferences?: MyDesktopPreferencesV1
  readonly layoutRecovery?: LayoutRecoveryState | null
  readonly bigScreenMetrics?: BigScreenMetrics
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
  readonly onReconcileDeletedWallpaper?: (
    deletedWallpaperId: string,
    fallback: WallpaperDeletionFallback | null,
  ) => void
  readonly onWallpaperMissingChange?: (missing: boolean) => void
  readonly onOpenDesktopManager?: () => void
  readonly onResetLayout?: () => void
  readonly onExportProfile?: () => string
  readonly onImportProfile?: (rawJson: string) => ProfileImportResult
  readonly shortcuts: DshShortcutsService | undefined
  readonly displacedShortcuts: readonly DisplacedShortcutRecord[]
  readonly onSaveDisplacedShortcuts: (
    records: readonly DisplacedShortcutRecord[],
  ) => void | boolean | Promise<void | boolean>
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

function glassStyleLabelKeys(preset: GlassStylePreset): {
  readonly main: MyDesktopLocaleKey
  readonly sub: MyDesktopLocaleKey
} {
  switch (preset) {
    case 'crystal':
      return {
        main: 'settings.glassStyle.crystal',
        sub: 'settings.glassStyle.crystalSub',
      }
    case 'high-contrast':
      return {
        main: 'settings.glassStyle.highContrast',
        sub: 'settings.glassStyle.highContrastSub',
      }
    case 'balanced':
    default:
      return {
        main: 'settings.glassStyle.balanced',
        sub: 'settings.glassStyle.balancedSub',
      }
  }
}

function profileImportErrorKey(code: ProfileImportErrorCode): MyDesktopLocaleKey {
  switch (code) {
    case 'empty':
      return 'settings.backupImportError.empty'
    case 'invalid_json':
      return 'settings.backupImportError.invalidJson'
    case 'not_object':
      return 'settings.backupImportError.notObject'
    case 'unsupported_schema':
      return 'settings.backupImportError.unsupportedSchema'
    case 'unsupported_version':
      return 'settings.backupImportError.unsupportedVersion'
    case 'missing_sections':
      return 'settings.backupImportError.missingSections'
    case 'invalid_section':
      return 'settings.backupImportError.invalidSection'
    case 'layout_recovery_blocked':
      return 'settings.backupImportError.layoutRecoveryBlocked'
  }
}

function buildExportFilename(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `mydesktop-profile-${y}${m}${d}.json`
}

type LayoutModeOption = 'classic' | 'free' | 'split'

const LAYOUT_MODE_OPTIONS: readonly LayoutModeOption[] = ['free', 'split', 'classic'] as const

function LayoutModeMiniPreview({
  option,
  splitOrder,
}: {
  readonly option: LayoutModeOption
  readonly splitOrder: SplitZoneOrder
}): React.ReactElement {
  if (option === 'classic') {
    return (
      <span className="dsh-lp-layout-preview is-classic" aria-hidden="true">
        <span className="dsh-lp-layout-preview-canvas">
          <span className="dsh-lp-layout-preview-widget" />
          <span className="dsh-lp-layout-preview-icons is-2x2">
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
          </span>
        </span>
        <span className="dsh-lp-layout-preview-dots-row">
          <span className="dsh-lp-layout-preview-dots">
            <span className="dsh-lp-layout-preview-dot is-active" />
            <span className="dsh-lp-layout-preview-dot" />
          </span>
        </span>
      </span>
    )
  }

  if (option === 'free') {
    return (
      <span className="dsh-lp-layout-preview is-free" aria-hidden="true">
        <span className="dsh-lp-layout-preview-canvas">
          <span className="dsh-lp-layout-preview-widget" />
          <span className="dsh-lp-layout-preview-icons is-4col">
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
          </span>
        </span>
        <span className="dsh-lp-layout-preview-dots-row">
          <span className="dsh-lp-layout-preview-dots">
            <span className="dsh-lp-layout-preview-dot is-active" />
            <span className="dsh-lp-layout-preview-dot" />
            <span className="dsh-lp-layout-preview-dot" />
          </span>
        </span>
      </span>
    )
  }

  return (
    <span className="dsh-lp-layout-preview is-split" aria-hidden="true">
      <span
        className="dsh-lp-layout-preview-canvas"
        style={splitOrder === 'widgets-right' ? { flexDirection: 'row-reverse' } : undefined}
      >
        <span className="dsh-lp-layout-preview-zone is-widgets">
          <span className="dsh-lp-layout-preview-widget is-wide" />
          <span className="dsh-lp-layout-preview-widget is-wide" />
        </span>
        <span className="dsh-lp-layout-preview-divider" />
        <span className="dsh-lp-layout-preview-zone is-apps">
          <span className="dsh-lp-layout-preview-icons">
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
            <span className="dsh-lp-layout-preview-icon" />
          </span>
        </span>
      </span>
      <span
        className="dsh-lp-layout-preview-dots-row"
        style={splitOrder === 'widgets-right' ? { flexDirection: 'row-reverse' } : undefined}
      >
        <span className="dsh-lp-layout-preview-dots">
          <span className="dsh-lp-layout-preview-dot is-active" />
          <span className="dsh-lp-layout-preview-dot" />
        </span>
        <span className="dsh-lp-layout-preview-dots">
          <span className="dsh-lp-layout-preview-dot is-active" />
          <span className="dsh-lp-layout-preview-dot" />
        </span>
      </span>
    </span>
  )
}

function layoutModeLabelKeys(option: LayoutModeOption): {
  readonly name: MyDesktopLocaleKey
  readonly sub: MyDesktopLocaleKey
} {
  switch (option) {
    case 'free':
      return { name: 'settings.layoutMode.free', sub: 'settings.layoutMode.freeSub' }
    case 'split':
      return { name: 'settings.layoutMode.split', sub: 'settings.layoutMode.splitSub' }
    case 'classic':
    default:
      return { name: 'settings.layoutMode.classic', sub: 'settings.layoutMode.classicSub' }
  }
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
 * Full MyDesktop settings surface.
 */
export function SettingsSection({
  mode = 'page',
  openOnStartup,
  onSetOpenOnStartup,
  maxColumns,
  onSetMaxColumns,
  background,
  preferences,
  layoutRecovery = null,
  bigScreenMetrics,
  wallpaperAccent,
  wallpaperMissing = false,
  onUpdateBackground,
  onUpdatePreferences,
  onSetWallpaperPairEnabled,
  onUpdatePairedBackground,
  onReconcileDeletedWallpaper,
  onWallpaperMissingChange,
  onOpenDesktopManager,
  onResetLayout,
  onExportProfile,
  onImportProfile,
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
  const isLayoutRecovery = layoutRecovery !== null
  const iconStyle: IconStylePreset = preferences?.appearance.iconStyle ?? 'default'
  const iconTintHue: number = sanitizeIconTintHue(
    preferences?.appearance.iconTintHue ?? DEFAULT_ICON_TINT_HUE,
  )
  const isLargeMode = preferences?.appearance.iconSize === 'large'
  const glassStyle: GlassStylePreset = preferences?.appearance.glassStyle ?? 'balanced'
  const autoHideToolbar = preferences?.appearance.autoHideToolbar ?? false
  const showDock = preferences?.dock.showDock ?? true
  const showSpotlight = preferences?.dock.showSpotlight ?? true
  const hostIntegration: HostIntegrationPreferences = preferences?.hostIntegration ?? {
    simplifySidebar: true,
    autoCollapseSidebar: true,
    showLeadingHomeButton: true,
  }
  const displayPrefs: DisplayLayoutPreferences =
    preferences?.display ?? DEFAULT_DISPLAY_LAYOUT_PREFERENCES
  const activeLayoutOption: LayoutModeOption =
    displayPrefs.mode === 'classic'
      ? 'classic'
      : displayPrefs.arrangement === 'split'
        ? 'split'
        : 'free'

  const [fallbackViewport, setFallbackViewport] = useState<{
    readonly width: number
    readonly height: number
  }>(() => ({
    width: typeof window !== 'undefined' ? Math.round(window.innerWidth) : 1440,
    height: typeof window !== 'undefined' ? Math.round(window.innerHeight) : 900,
  }))

  useEffect(() => {
    if (bigScreenMetrics || typeof window === 'undefined') return
    const handleResize = (): void => {
      const nextW = Math.round(window.innerWidth)
      const nextH = Math.round(window.innerHeight)
      setFallbackViewport((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      )
    }
    handleResize()
    window.addEventListener('resize', handleResize, { passive: true })
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [bigScreenMetrics])

  const resolvedMetrics: BigScreenMetrics = useMemo(
    () =>
      bigScreenMetrics ??
      computeBigScreenMetrics({
        viewportWidth: fallbackViewport.width,
        viewportHeight: fallbackViewport.height,
        stageHeight: Math.max(480, fallbackViewport.height - 150),
        iconSize: isLargeMode ? 'large' : 'standard',
        arrangement: displayPrefs.arrangement,
        showZonePageDots: showDock && (preferences?.dock.showPageDots ?? true),
      }),
    [
      bigScreenMetrics,
      fallbackViewport.width,
      fallbackViewport.height,
      isLargeMode,
      displayPrefs.arrangement,
      showDock,
      preferences?.dock.showPageDots,
    ],
  )

  const [confirmingReset, setConfirmingReset] = useState(false)
  const resetLayoutBtnRef = useRef<HTMLButtonElement | null>(null)
  const resetLayoutCancelBtnRef = useRef<HTMLButtonElement | null>(null)
  const prevConfirmingResetRef = useRef(false)
  const [pendingImport, setPendingImport] = useState<{
    readonly fileName: string
    readonly rawJson: string
  } | null>(null)
  const importBtnRef = useRef<HTMLButtonElement | null>(null)
  const importCancelBtnRef = useRef<HTMLButtonElement | null>(null)
  const prevPendingImportRef = useRef(false)
  const [backupNotice, setBackupNotice] = useState<{
    readonly tone: 'success' | 'error'
    readonly text: string
  } | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const wasConfirming = prevConfirmingResetRef.current
    prevConfirmingResetRef.current = confirmingReset
    if (confirmingReset && !wasConfirming) {
      resetLayoutCancelBtnRef.current?.focus({ preventScroll: true })
    } else if (!confirmingReset && wasConfirming) {
      resetLayoutBtnRef.current?.focus({ preventScroll: true })
    }
  }, [confirmingReset])

  useEffect(() => {
    const hasPending = pendingImport !== null
    const hadPending = prevPendingImportRef.current
    prevPendingImportRef.current = hasPending
    if (hasPending && !hadPending) {
      importCancelBtnRef.current?.focus({ preventScroll: true })
    } else if (!hasPending && hadPending) {
      importBtnRef.current?.focus({ preventScroll: true })
    }
  }, [pendingImport])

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

  const handleSetGlassStyle = (nextGlass: GlassStylePreset): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        glassStyle: nextGlass,
      },
    }))
  }

  const handleToggleAutoHideToolbar = (): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      appearance: {
        ...cur.appearance,
        autoHideToolbar: !cur.appearance.autoHideToolbar,
      },
    }))
  }

  const handleToggleDock = (): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      dock: {
        ...cur.dock,
        showDock: !cur.dock.showDock,
      },
    }))
  }

  const handleToggleSpotlight = (): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      dock: {
        ...cur.dock,
        showSpotlight: !cur.dock.showSpotlight,
      },
    }))
  }

  const handleToggleHostIntegration = (key: keyof HostIntegrationPreferences): void => {
    if (!onUpdatePreferences) return
    onUpdatePreferences((cur) => ({
      ...cur,
      hostIntegration: {
        ...cur.hostIntegration,
        [key]: !cur.hostIntegration[key],
      },
    }))
  }

  const handleSelectLayoutOption = (option: LayoutModeOption): void => {
    if (!onUpdatePreferences || isLayoutRecovery) return
    if (option === 'classic') {
      onUpdatePreferences((cur) => ({
        ...cur,
        display: {
          ...cur.display,
          mode: 'classic',
        },
      }))
      return
    }
    const nextArrangement: BigScreenArrangement = option === 'split' ? 'split' : 'free'
    onUpdatePreferences((cur) => ({
      ...cur,
      display: {
        ...cur.display,
        mode: 'big-screen',
        arrangement: nextArrangement,
      },
    }))
  }

  const handleSetSplitZoneOrder = (nextOrder: SplitZoneOrder): void => {
    if (!onUpdatePreferences || isLayoutRecovery) return
    onUpdatePreferences((cur) => ({
      ...cur,
      display: {
        ...cur.display,
        splitZoneOrder: nextOrder,
      },
    }))
  }

  const handleExportProfile = (): void => {
    if (!onExportProfile) return
    const json = onExportProfile()
    if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = buildExportFilename()
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => {
        URL.revokeObjectURL(url)
      }, 1000)
    }
    const msg = t('settings.backupExportSuccess')
    setBackupNotice({ tone: 'success', text: msg })
    onNotify?.(msg, 'success')
  }

  const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !onImportProfile) return
    void file
      .text()
      .then((content) => {
        const validation = parseProfileImport(content)
        if (!validation.ok) {
          setPendingImport(null)
          const errText = t(profileImportErrorKey(validation.error))
          setBackupNotice({ tone: 'error', text: errText })
          onNotify?.(errText, 'error')
          return
        }
        setBackupNotice(null)
        setPendingImport({ fileName: file.name, rawJson: content })
      })
      .catch(() => {
        setPendingImport(null)
        const errText = t('settings.backupImportError.readFailed')
        setBackupNotice({ tone: 'error', text: errText })
        onNotify?.(errText, 'error')
      })
  }

  const handleConfirmProfileImport = (): void => {
    if (!pendingImport || !onImportProfile) return
    const { rawJson } = pendingImport
    setPendingImport(null)
    const result = onImportProfile(rawJson)
    if (!result.ok) {
      const errText = t(profileImportErrorKey(result.error))
      setBackupNotice({ tone: 'error', text: errText })
      onNotify?.(errText, 'error')
      return
    }
    const okText = t('settings.backupImportSuccess')
    setBackupNotice({ tone: 'success', text: okText })
    onNotify?.(okText, 'success')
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
      data-glass-style={glassStyle}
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
              className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle dsh-lp-drawer-done-btn"
              onClick={onClose}
            >
              {t('desktop.toolbar.done')}
            </button>
          )}
        </div>
      </header>

      <div className="dsh-lp-settings-body">
        {/* 1. iPadOS 18 Icon Visual Styles + Large Minimalist Mode + Glass Material */}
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
                onKeyDown={(event) => {
                  handleRovingSelectionKeyDown(event, {
                    currentIndex: Math.max(0, ICON_STYLE_PRESETS.indexOf(iconStyle)),
                    count: ICON_STYLE_PRESETS.length,
                    itemSelector: '[role="radio"]',
                    onSelectIndex: (nextIndex) => {
                      const nextPreset = ICON_STYLE_PRESETS[nextIndex]
                      if (nextPreset) handleSetIconStyle(nextPreset)
                    },
                  })
                }}
              >
                {ICON_STYLE_PRESETS.map((preset) => {
                  const active = iconStyle === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      tabIndex={active ? 0 : -1}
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
                  onKeyDown={(event) => {
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: isLargeMode ? 1 : 0,
                      count: 2,
                      itemSelector: '[role="radio"]',
                      onSelectIndex: (nextIndex) => {
                        handleSetLargeMode(nextIndex === 1)
                      },
                    })
                  }}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!isLargeMode}
                    tabIndex={!isLargeMode ? 0 : -1}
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
                    tabIndex={isLargeMode ? 0 : -1}
                    className={`dsh-lp-segmented-btn${isLargeMode ? ' is-active' : ''}`}
                    onClick={() => {
                      handleSetLargeMode(true)
                    }}
                  >
                    {t('settings.iconMode.large')}
                  </button>
                </div>
              </div>

              <div className="dsh-lp-appearance-divider" />

              {/* 3-Tier Glass Material Preset */}
              <div className="dsh-lp-appearance-subblock">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.glassStyleTitle')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.glassStyleDesc')}</div>
                </div>
                <div
                  className="dsh-lp-segmented"
                  role="radiogroup"
                  aria-label={t('settings.glassStyleTitle')}
                  onKeyDown={(event) => {
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: Math.max(0, GLASS_STYLE_PRESETS.indexOf(glassStyle)),
                      count: GLASS_STYLE_PRESETS.length,
                      itemSelector: '[role="radio"]',
                      onSelectIndex: (nextIndex) => {
                        const nextPreset = GLASS_STYLE_PRESETS[nextIndex]
                        if (nextPreset) handleSetGlassStyle(nextPreset)
                      },
                    })
                  }}
                >
                  {GLASS_STYLE_PRESETS.map((preset) => {
                    const active = glassStyle === preset
                    const keys = glassStyleLabelKeys(preset)
                    return (
                      <button
                        key={preset}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={active ? 0 : -1}
                        className={`dsh-lp-segmented-btn dsh-lp-segmented-btn--stacked${active ? ' is-active' : ''}`}
                        onClick={() => {
                          handleSetGlassStyle(preset)
                        }}
                      >
                        <span className="dsh-lp-segmented-main">{t(keys.main)}</span>
                        <span className="dsh-lp-segmented-sub">{t(keys.sub)}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* 2. On-demand UI Element Switches */}
        {onUpdatePreferences && (
          <section className="dsh-lp-settings-group">
            <h3 className="dsh-lp-settings-group-title">{t('settings.elementsTitle')}</h3>
            <div className="dsh-lp-settings-card dsh-lp-toggle-stack">
              <div className="dsh-lp-toggle-row">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.showDock')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.showDockDesc')}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showDock}
                  aria-label={t('settings.showDock')}
                  className={`dsh-lp-switch${showDock ? ' is-on' : ''}`}
                  onClick={handleToggleDock}
                >
                  <span className="dsh-lp-switch-thumb" />
                </button>
              </div>

              <div className="dsh-lp-toggle-stack-divider" />

              <div className="dsh-lp-toggle-row">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.showSpotlight')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.showSpotlightDesc')}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showSpotlight}
                  aria-label={t('settings.showSpotlight')}
                  className={`dsh-lp-switch${showSpotlight ? ' is-on' : ''}`}
                  onClick={handleToggleSpotlight}
                >
                  <span className="dsh-lp-switch-thumb" />
                </button>
              </div>

              <div className="dsh-lp-toggle-stack-divider" />

              <div className="dsh-lp-toggle-row">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.autoHideToolbar')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.autoHideToolbarDesc')}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoHideToolbar}
                  aria-label={t('settings.autoHideToolbar')}
                  className={`dsh-lp-switch${autoHideToolbar ? ' is-on' : ''}`}
                  onClick={handleToggleAutoHideToolbar}
                >
                  <span className="dsh-lp-switch-thumb" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 3. Desktop layout mode (Classic / Big Screen Free / Big Screen Split) */}
        <section className="dsh-lp-settings-group">
          <h3 className="dsh-lp-settings-group-title">{t('settings.layoutTitle')}</h3>
          <div className="dsh-lp-settings-card dsh-lp-appearance-card">
            {onUpdatePreferences && (
              <>
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.layoutModeTitle')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.layoutModeDesc')}</div>
                </div>
                <div
                  className="dsh-lp-layout-mode-grid"
                  role="radiogroup"
                  aria-label={t('settings.layoutModeTitle')}
                  aria-disabled={isLayoutRecovery || undefined}
                  onKeyDown={(event) => {
                    if (isLayoutRecovery) return
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: Math.max(0, LAYOUT_MODE_OPTIONS.indexOf(activeLayoutOption)),
                      count: LAYOUT_MODE_OPTIONS.length,
                      itemSelector: '[role="radio"]',
                      onSelectIndex: (nextIndex) => {
                        const nextOption = LAYOUT_MODE_OPTIONS[nextIndex]
                        if (nextOption) handleSelectLayoutOption(nextOption)
                      },
                    })
                  }}
                >
                  {LAYOUT_MODE_OPTIONS.map((option) => {
                    const active = activeLayoutOption === option
                    const keys = layoutModeLabelKeys(option)
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={isLayoutRecovery}
                        tabIndex={isLayoutRecovery ? -1 : active ? 0 : -1}
                        className={`dsh-lp-layout-mode-card${active ? ' is-active' : ''}`}
                        onClick={() => {
                          handleSelectLayoutOption(option)
                        }}
                      >
                        <LayoutModeMiniPreview
                          option={option}
                          splitOrder={displayPrefs.splitZoneOrder}
                        />
                        <span className="dsh-lp-layout-mode-name">{t(keys.name)}</span>
                        <span className="dsh-lp-layout-mode-sub">{t(keys.sub)}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="dsh-lp-appearance-divider" />
              </>
            )}

            {activeLayoutOption === 'classic' && (
              <div className="dsh-lp-appearance-subblock">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.maxColumns')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.maxColumnsDesc')}</div>
                </div>
                <div
                  className="dsh-lp-segmented"
                  role="radiogroup"
                  aria-label={t('settings.maxColumns')}
                  aria-disabled={isLayoutRecovery || undefined}
                  onKeyDown={(event) => {
                    if (isLayoutRecovery) return
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: Math.max(0, MAX_GRID_COLUMNS_OPTIONS.indexOf(maxColumns)),
                      count: MAX_GRID_COLUMNS_OPTIONS.length,
                      itemSelector: '[role="radio"]',
                      onSelectIndex: (nextIndex) => {
                        const nextCols = MAX_GRID_COLUMNS_OPTIONS[nextIndex]
                        if (nextCols !== undefined) onSetMaxColumns(nextCols)
                      },
                    })
                  }}
                >
                  {MAX_GRID_COLUMNS_OPTIONS.map((colsOption) => {
                    const active = maxColumns === colsOption
                    return (
                      <button
                        key={colsOption}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={isLayoutRecovery}
                        tabIndex={isLayoutRecovery ? -1 : active ? 0 : -1}
                        className={`dsh-lp-segmented-btn${active ? ' is-active' : ''}`}
                        onClick={() => {
                          if (isLayoutRecovery) return
                          onSetMaxColumns(colsOption)
                        }}
                      >
                        {t(densityLabelKey(colsOption))}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {activeLayoutOption === 'free' && (
              <div className="dsh-lp-layout-hint-bar" role="status">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                  <rect x="2" y="2.5" width="12" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.35" />
                  <path d="M5.5 6h5M5.5 9.5h3" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
                </svg>
                <span>
                  {t('settings.bigScreenFreeHint', {
                    cols: resolvedMetrics.freeCols,
                    rows: resolvedMetrics.rows,
                  })}
                </span>
              </div>
            )}

            {activeLayoutOption === 'split' && (
              <div className="dsh-lp-appearance-subblock">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.splitOrderTitle')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.splitOrderDesc')}</div>
                </div>
                <div
                  className="dsh-lp-segmented"
                  role="radiogroup"
                  aria-label={t('settings.splitOrderTitle')}
                  aria-disabled={isLayoutRecovery || undefined}
                  onKeyDown={(event) => {
                    if (isLayoutRecovery) return
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: Math.max(0, SPLIT_ZONE_ORDERS.indexOf(displayPrefs.splitZoneOrder)),
                      count: SPLIT_ZONE_ORDERS.length,
                      itemSelector: '[role="radio"]',
                      onSelectIndex: (nextIndex) => {
                        const nextOrder = SPLIT_ZONE_ORDERS[nextIndex]
                        if (nextOrder) handleSetSplitZoneOrder(nextOrder)
                      },
                    })
                  }}
                >
                  {SPLIT_ZONE_ORDERS.map((order) => {
                    const active = displayPrefs.splitZoneOrder === order
                    const labelKey =
                      order === 'widgets-right'
                        ? ('settings.splitOrder.widgetsRight' as const)
                        : ('settings.splitOrder.widgetsLeft' as const)
                    return (
                      <button
                        key={order}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={isLayoutRecovery}
                        tabIndex={isLayoutRecovery ? -1 : active ? 0 : -1}
                        className={`dsh-lp-segmented-btn${active ? ' is-active' : ''}`}
                        onClick={() => {
                          handleSetSplitZoneOrder(order)
                        }}
                      >
                        {t(labelKey)}
                      </button>
                    )
                  })}
                </div>
                <div className="dsh-lp-layout-hint-bar" role="status">
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                    <rect x="1.8" y="2.5" width="12.4" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.35" />
                    <path d="M7.5 3.5v9" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
                  </svg>
                  <span>
                    {resolvedMetrics.isSplitNarrow
                      ? t('settings.bigScreenSplitNarrowHint')
                      : t('settings.bigScreenSplitHint', {
                          widgetCols: resolvedMetrics.splitWidgetCols,
                          appCols: resolvedMetrics.splitAppCols,
                          rows: resolvedMetrics.rows,
                        })}
                  </span>
                </div>
              </div>
            )}

            {isLayoutRecovery && (
              <div className="dsh-lp-inline-notice is-warn" role="status">
                <span>{t('settings.layoutRecoveryHint')}</span>
              </div>
            )}
          </div>
        </section>

        {/* 4. Background presets & local wallpaper */}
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
              onReconcileDeletedWallpaper={onReconcileDeletedWallpaper}
              onWallpaperMissingChange={onWallpaperMissingChange}
              colorScheme={colorScheme}
              t={t}
            />
          </div>
        </section>

        {/* 5. Hot-toggleable Host Integration Enhancements */}
        {onUpdatePreferences && (
          <section className="dsh-lp-settings-group">
            <h3 className="dsh-lp-settings-group-title">{t('settings.hostTitle')}</h3>
            <div className="dsh-lp-settings-card dsh-lp-toggle-stack">
              <div className="dsh-lp-toggle-desc">{t('settings.hostDesc')}</div>

              <div className="dsh-lp-toggle-stack-divider" />

              <div className="dsh-lp-toggle-row">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.host.simplifySidebar')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.host.simplifySidebarDesc')}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hostIntegration.simplifySidebar}
                  aria-label={t('settings.host.simplifySidebar')}
                  className={`dsh-lp-switch${hostIntegration.simplifySidebar ? ' is-on' : ''}`}
                  onClick={() => {
                    handleToggleHostIntegration('simplifySidebar')
                  }}
                >
                  <span className="dsh-lp-switch-thumb" />
                </button>
              </div>

              <div className="dsh-lp-toggle-stack-divider" />

              <div className="dsh-lp-toggle-row">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.host.autoCollapseSidebar')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.host.autoCollapseSidebarDesc')}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hostIntegration.autoCollapseSidebar}
                  aria-label={t('settings.host.autoCollapseSidebar')}
                  className={`dsh-lp-switch${hostIntegration.autoCollapseSidebar ? ' is-on' : ''}`}
                  onClick={() => {
                    handleToggleHostIntegration('autoCollapseSidebar')
                  }}
                >
                  <span className="dsh-lp-switch-thumb" />
                </button>
              </div>

              <div className="dsh-lp-toggle-stack-divider" />

              <div className="dsh-lp-toggle-row">
                <div className="dsh-lp-toggle-copy">
                  <div className="dsh-lp-toggle-title">{t('settings.host.showLeadingHomeButton')}</div>
                  <div className="dsh-lp-toggle-desc">{t('settings.host.showLeadingHomeButtonDesc')}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hostIntegration.showLeadingHomeButton}
                  aria-label={t('settings.host.showLeadingHomeButton')}
                  className={`dsh-lp-switch${hostIntegration.showLeadingHomeButton ? ' is-on' : ''}`}
                  onClick={() => {
                    handleToggleHostIntegration('showLeadingHomeButton')
                  }}
                >
                  <span className="dsh-lp-switch-thumb" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 6. Unified Desktop Apps & Reset Layout */}
        {(onOpenDesktopManager || onResetLayout) && (
          <section className="dsh-lp-settings-group">
            <h3 className="dsh-lp-settings-group-title">{t('settings.manageTitle')}</h3>
            <div className="dsh-lp-settings-card dsh-lp-toggle-stack">
              <div className="dsh-lp-toggle-desc">{t('settings.manageDesc')}</div>
              {isLayoutRecovery && (
                <div className="dsh-lp-inline-notice is-warn" role="status">
                  <span>{t('settings.layoutRecoveryHint')}</span>
                </div>
              )}
              <div className="dsh-lp-settings-actions-row">
                {onOpenDesktopManager && (
                  <button
                    type="button"
                    className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                    onClick={onOpenDesktopManager}
                  >
                    {t('settings.manageAppsButton')}
                  </button>
                )}
                {onResetLayout && !confirmingReset && (
                  <button
                    ref={resetLayoutBtnRef}
                    type="button"
                    className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
                    onClick={() => {
                      setConfirmingReset(true)
                    }}
                  >
                    {t('settings.resetLayoutButton')}
                  </button>
                )}
              </div>
              {onResetLayout && confirmingReset && (
                <div className="dsh-lp-settings-reset-confirm" role="alert">
                  <div className="dsh-lp-toggle-title">{t('manager.resetConfirmTitle')}</div>
                  <div className="dsh-lp-toggle-desc">{t('manager.resetConfirmBody')}</div>
                  <div className="dsh-lp-settings-reset-confirm-actions">
                    <button
                      ref={resetLayoutCancelBtnRef}
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                      onClick={() => {
                        setConfirmingReset(false)
                      }}
                    >
                      {t('manager.cancel')}
                    </button>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--danger-solid"
                      onClick={() => {
                        setConfirmingReset(false)
                        onResetLayout()
                      }}
                    >
                      {t('manager.resetConfirmAction')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 7. Profile Backup & Sharing (Export / Import JSON) */}
        {SHOW_PROFILE_BACKUP_UI && (onExportProfile || onImportProfile) && (
          <section className="dsh-lp-settings-group">
            <h3 className="dsh-lp-settings-group-title">{t('settings.backupTitle')}</h3>
            <div className="dsh-lp-settings-card dsh-lp-toggle-stack">
              <div className="dsh-lp-toggle-desc">{t('settings.backupDesc')}</div>
              <div className="dsh-lp-settings-actions-row">
                {onExportProfile && (
                  <button
                    type="button"
                    className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                    onClick={handleExportProfile}
                  >
                    {t('settings.backupExport')}
                  </button>
                )}
                {onImportProfile && (
                  <>
                    <button
                      ref={importBtnRef}
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                      onClick={() => {
                        importInputRef.current?.click()
                      }}
                    >
                      {t('settings.backupImport')}
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="dsh-lp-sr-only"
                      aria-label={t('settings.backupImport')}
                      onChange={handleImportFileChange}
                    />
                  </>
                )}
              </div>
              {pendingImport && (
                <div className="dsh-lp-settings-reset-confirm" role="alert">
                  <div className="dsh-lp-toggle-title">{t('settings.backupImportConfirmTitle')}</div>
                  <div className="dsh-lp-toggle-desc">
                    {t('settings.backupImportConfirmBody', { name: pendingImport.fileName })}
                  </div>
                  <div className="dsh-lp-settings-reset-confirm-actions">
                    <button
                      ref={importCancelBtnRef}
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                      onClick={() => {
                        setPendingImport(null)
                      }}
                    >
                      {t('settings.backupImportCancel')}
                    </button>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                      onClick={handleConfirmProfileImport}
                    >
                      {t('settings.backupImportConfirmAction')}
                    </button>
                  </div>
                </div>
              )}
              {backupNotice && (
                <div
                  className={`dsh-lp-inline-notice ${backupNotice.tone === 'error' ? 'is-error' : 'is-success'}`}
                  role={backupNotice.tone === 'error' ? 'alert' : 'status'}
                >
                  {backupNotice.text}
                </div>
              )}
            </div>
          </section>
        )}

        {/* 8. Startup behavior */}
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

        {/* 9. Global keyboard shortcut */}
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
  const glassStyle: GlassStylePreset = rest.preferences?.appearance.glassStyle ?? 'balanced'
  useFocusTrap(open, drawerRef)
  useEscapeLayer(open, onClose)
  const topClearance = useDrawerTopClearance(open)
  const backdropStyle = buildDrawerBackdropStyle(topClearance)

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="dsh-lp-drawer-backdrop"
      style={backdropStyle}
      role="presentation"
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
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
    </div>,
    document.body,
  )
}
