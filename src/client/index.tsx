/**
 * Browser client entry point for `dsh-my-desktop`.
 *
 * Registers every verified DeepSeek Harness extension point with deterministic
 * `ctx.effect()` teardown so disabling or uninstalling the plugin restores
 * 100% of DSH's native sidebar, shortcuts, and DOM state:
 * - `sidebar.panellist` (`id: 'my-desktop', order: -100`) + non-destructive `:has()` sidebar CSS
 * - `main` (`key: 'my-desktop'`) declaring BOTH `my-desktop.widget` (`list`, `root`)
 *   and `my-desktop.composer` (`single`, `session-maybe`, enabling `SessionProvider`)
 * - Optional Cordis service `myDesktopWidgets` (`ctx.reflect.provide`) + 3 built-in widgets
 * - `settings.section` (`id: 'my-desktop'`) + `settings.section.icon` (`id: 'my-desktop'`)
 * - Global shortcut `my-desktop.open` via `ctx.inject(['shortcuts'], ...)`
 * - Optional once-per-session `openOnStartup` trigger after Host config hydration
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  buildPresetThemeTokens,
  computePresetBaseLuminance,
  findMissingWidgetItems,
  resolveEffectiveBackground,
  resolveIconGlassTone,
  type BigScreenMetrics,
  type IconGlassTone,
} from '../shared/index.ts'
import {
  MY_DESKTOP_COMPOSER_SLOT,
  MY_DESKTOP_LOCALE_NS,
  MY_DESKTOP_NAMESPACE,
  MY_DESKTOP_PANEL_ID,
  MY_DESKTOP_WIDGET_SLOT,
  type AdaptiveCanvasKey,
  type DiscoveredApp,
  type GlassStylePreset,
  type IconOverridesMap,
  type IconStylePreset,
  type MyDesktopHostConfig,
  type WidgetConfigMap,
  type WidgetSize,
} from '../shared/types.ts'
import type {
  DshClientContext,
  DshMainSlotProps,
  DshSettingsSectionSlotProps,
  DshShortcutsService,
} from './dsh-types.ts'
import {
  MY_DESKTOP_DICTIONARIES,
  createMyDesktopTranslator,
  useMyDesktopLocale,
} from './i18n/index.ts'
import {
  MyDesktopSidebarIcon,
  installHostEnhancementsController,
  installSidebarExpandOnNewSessionClick,
} from './sidebar/index.ts'
import {
  createMyDesktopStore,
  useMyDesktopStore,
  type MyDesktopStore,
} from './store/index.ts'
import {
  MyDesktopView,
  type RenderWidgetItemArgs,
} from './desktop/index.ts'
import {
  createPluginManagerBridge,
  useDiscoveredApps,
  type PluginManagerBridge,
} from './discovery/index.ts'
import { installMyDesktopViewStyle } from './styles/index.ts'
import {
  WidgetCard,
  WidgetGalleryDrawer,
  createMyDesktopWidgetRegistry,
  extractForwardableSlotProps,
  registerBuiltinWidgets,
  scheduleWhenServiceActive,
  type MyDesktopWidgetRegistryHandle,
} from './widgets/index.ts'
import {
  MyDesktopComposerSlot,
  SpotlightChatPill,
  type SpotlightMode,
} from './composer/index.ts'
import { startNewChatOrOpenSpotlight } from './composer/start-new-chat.ts'
import {
  registerMyDesktopShortcut,
} from './shortcuts/index.ts'
import { restoreDisplacedShortcutsOnDispose } from './shortcuts/shortcut-transaction.ts'
import {
  DesktopManagerModal,
  SettingsDrawer,
  SettingsSection,
} from './settings/index.ts'
import { useEffectiveColorScheme } from './theme/useEffectiveColorScheme.ts'

const STARTUP_GUARD_SESSION_KEY = 'dsh.my-desktop.startup.triggered.v1'

/** Services required directly on `ctx` before applying MyDesktop. */
export const inject = ['slots', 'locale', 'configForms', 'layout', 'theme'] as const

interface ReactiveShortcutsHandle {
  getSnapshot(): DshShortcutsService | undefined
  subscribe(listener: () => void): () => void
  set(next: DshShortcutsService | undefined): void
}

function createReactiveShortcutsHandle(initial: DshShortcutsService | undefined): ReactiveShortcutsHandle {
  let current = initial
  const listeners = new Set<() => void>()
  return {
    getSnapshot: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (next) => {
      if (current === next) return
      current = next
      for (const listener of [...listeners]) {
        listener()
      }
    },
  }
}

function useReactiveShortcuts(handle: ReactiveShortcutsHandle): DshShortcutsService | undefined {
  const subscribe = useCallback((listener: () => void) => handle.subscribe(listener), [handle])
  const getSnapshot = useCallback(() => handle.getSnapshot(), [handle])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Crisp 2×2 squircle glyph for DSH's `settings.section.icon` slot.
 * Intentionally omits `data-my-desktop-entry` so that attribute remains exclusive
 * to `[data-slot="sidebar"]`.
 */
function MyDesktopSettingsNavIcon({
  size = 16,
  active = false,
}: {
  readonly size?: number
  readonly active?: boolean
}): React.ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="2.25"
        y="2.25"
        width="6.5"
        height="6.5"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="11.25"
        y="2.25"
        width="6.5"
        height="6.5"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="2.25"
        y="11.25"
        width="6.5"
        height="6.5"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="11.25"
        y="11.25"
        width="6.5"
        height="6.5"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  )
}

interface SpotlightOpenOptions {
  readonly mode?: SpotlightMode
  readonly promptText?: string
}

interface MainBridgeProps extends DshMainSlotProps {
  readonly ctx: DshClientContext
  readonly store: MyDesktopStore
  readonly widgetRegistry: MyDesktopWidgetRegistryHandle
  readonly pluginManagerBridge: PluginManagerBridge
  readonly shortcutsHandle: ReactiveShortcutsHandle
  readonly onRegisterSpotlightOpener: (opener: ((options?: SpotlightOpenOptions) => boolean) | null) => void
  readonly onRenderableAppIdsChange: (ids: ReadonlySet<string> | null) => void
}

function SettingsDrawerBridge({
  store,
  shortcutsHandle,
  open,
  onClose,
  colorScheme,
  iconGlassTone,
  wallpaperAccent,
  bigScreenMetrics,
  onOpenDesktopManager,
  onResetLayout,
  onNotify,
  getLayout,
  t,
}: {
  readonly store: MyDesktopStore
  readonly shortcutsHandle: ReactiveShortcutsHandle
  readonly open: boolean
  readonly onClose: () => void
  readonly colorScheme: 'light' | 'dark'
  readonly iconGlassTone?: IconGlassTone
  readonly wallpaperAccent?: string | null
  readonly bigScreenMetrics?: BigScreenMetrics
  readonly onOpenDesktopManager: () => void
  readonly onResetLayout: () => void
  readonly onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void
  readonly getLayout: () => DshClientContext['layout'] | undefined
  readonly t: ReturnType<typeof useMyDesktopLocale>['t']
}): React.ReactElement {
  const state = useMyDesktopStore(store)
  const shortcuts = useReactiveShortcuts(shortcutsHandle)

  return (
    <SettingsDrawer
      open={open}
      onClose={onClose}
      colorScheme={colorScheme}
      iconGlassTone={iconGlassTone}
      openOnStartup={state.openOnStartup}
      onSetOpenOnStartup={(value) => {
        store.setOpenOnStartup(value)
      }}
      maxColumns={state.maxColumns}
      onSetMaxColumns={(value) => {
        store.setMaxColumns(value)
      }}
      background={state.background}
      preferences={state.preferences}
      layoutRecovery={state.layoutRecovery}
      bigScreenMetrics={bigScreenMetrics}
      wallpaperAccent={wallpaperAccent}
      wallpaperMissing={state.wallpaperMissing}
      onUpdateBackground={(patch) => {
        store.updateBackground(patch)
      }}
      onUpdatePreferences={(updater) => {
        store.updatePreferences(updater)
      }}
      onSetWallpaperPairEnabled={(enabled) => {
        store.setWallpaperPairEnabled(enabled)
      }}
      onUpdatePairedBackground={(scheme, patch) => {
        store.updatePairedBackground(scheme, patch)
      }}
      onReconcileDeletedWallpaper={(deletedId, fallback) => {
        store.reconcileDeletedWallpaper(deletedId, fallback)
      }}
      onWallpaperMissingChange={(missing) => {
        store.setWallpaperMissing(missing)
      }}
      onOpenDesktopManager={onOpenDesktopManager}
      onResetLayout={onResetLayout}
      onExportProfile={() => store.exportProfileJson()}
      onImportProfile={(rawJson) => store.importProfile(rawJson)}
      shortcuts={shortcuts}
      displacedShortcuts={state.displacedShortcuts}
      onSaveDisplacedShortcuts={(records) => store.setDisplacedShortcuts(records)}
      onNotify={onNotify}
      getLayout={getLayout}
      t={t}
    />
  )
}

function DesktopManagerBridge({
  store,
  widgetRegistry,
  open,
  onClose,
  discoveredApps,
  colorScheme,
  glassStyle,
  t,
}: {
  readonly store: MyDesktopStore
  readonly widgetRegistry: MyDesktopWidgetRegistryHandle
  readonly open: boolean
  readonly onClose: () => void
  readonly discoveredApps: readonly DiscoveredApp[]
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly t: ReturnType<typeof useMyDesktopLocale>['t']
}): React.ReactElement {
  const state = useMyDesktopStore(store)
  const subscribeRegistry = useCallback(
    (listener: () => void) => widgetRegistry.subscribe(listener),
    [widgetRegistry],
  )
  const getRegistrySnapshot = useCallback(
    () => widgetRegistry.getSnapshot(),
    [widgetRegistry],
  )
  const registeredWidgets = useSyncExternalStore(
    subscribeRegistry,
    getRegistrySnapshot,
    getRegistrySnapshot,
  )
  const registeredWidgetIds = useMemo(
    () => new Set(registeredWidgets.map((widget) => widget.id)),
    [registeredWidgets],
  )
  const missingWidgetCount = useMemo(
    () => findMissingWidgetItems(state.layout, registeredWidgetIds).length,
    [state.layout, registeredWidgetIds],
  )

  return (
    <DesktopManagerModal
      open={open}
      onClose={onClose}
      apps={discoveredApps}
      visibility={state.visibility}
      autoAlign={state.autoAlign}
      layoutRecovery={state.layoutRecovery}
      missingWidgetCount={missingWidgetCount}
      onSetAppsVisible={(targetApps, shown) => {
        store.setAppsVisible(targetApps, shown)
      }}
      onSetAutoAlign={(enabled) => {
        store.setAutoAlign(enabled)
      }}
      onPruneMissingWidgets={() => {
        const removed = store.pruneMissingWidgets(registeredWidgetIds)
        if (removed > 0) {
          store.showToast({
            text: t('toast.missingWidgetsPruned', { count: removed }),
            tone: 'success',
          })
        }
      }}
      onResetLayout={() => {
        if (state.layoutRecovery !== null) {
          store.confirmResetLayoutRecovery(discoveredApps)
          store.showToast({
            text: t('toast.layoutReset'),
            tone: 'success',
          })
          onClose()
          return
        }
        const didReset = store.resetLayout(discoveredApps)
        if (didReset) {
          store.showToast({
            text: t('toast.layoutReset'),
            tone: 'success',
          })
          onClose()
        }
      }}
      colorScheme={colorScheme}
      glassStyle={glassStyle}
      t={t}
    />
  )
}

/**
 * Main panel bridge wiring `MyDesktopView` with `ui-ecosys` widgets,
 * Spotlight native composer, widget gallery, settings drawer, and desktop manager.
 *
 * Intentionally avoids subscribing to `store` at this top level so page flips
 * or toasts never re-render closed drawers or rebuild slot callbacks.
 */
function MyDesktopMainBridge({
  ctx,
  store,
  widgetRegistry,
  pluginManagerBridge,
  shortcutsHandle,
  onRegisterSpotlightOpener,
  onRenderableAppIdsChange,
  ...slotProps
}: MainBridgeProps): React.ReactElement {
  const { t } = useMyDesktopLocale(ctx.locale, slotProps.t)

  const getSessions = useCallback(() => ctx.get('sessions'), [ctx])
  const getWorkspaces = useCallback(() => ctx.get('workspaces'), [ctx])
  const getUiWorkspace = useCallback(() => ctx.get('uiWorkspace'), [ctx])
  const getLayout = useCallback(() => ctx.get('layout') ?? ctx.layout, [ctx])
  const getPluginNavigation = useCallback(() => ctx.get('pluginNavigation'), [ctx])

  const expandSpotlightRef = useRef<((expanded: boolean) => void) | null>(null)
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null)

  const handlePendingPromptConsumed = useCallback((): void => {
    setPendingPrompt(null)
  }, [])

  useEffect(() => {
    onRegisterSpotlightOpener((options) => {
      if (!store.getSnapshot().preferences.dock.showSpotlight) {
        return false
      }
      const expand = expandSpotlightRef.current
      if (!expand) {
        return false
      }
      if (options?.promptText) {
        setPendingPrompt(options.promptText)
      }
      expand(true)
      return true
    })
    return () => {
      expandSpotlightRef.current = null
      onRegisterSpotlightOpener(null)
    }
  }, [onRegisterSpotlightOpener, store])

  const standardProps = useMemo(
    () => extractForwardableSlotProps(slotProps as Record<string, unknown>),
    [slotProps],
  )

  const handleSettingsNotify = useCallback(
    (message: string, tone: 'info' | 'success' | 'error' = 'info'): void => {
      store.showToast({
        text: message,
        tone: tone === 'error' ? 'danger' : tone === 'success' ? 'success' : 'neutral',
      })
    },
    [store],
  )

  const renderWidgetItem = useCallback(
    ({
      item,
      colSpan,
      rowSpan,
      colorScheme,
      glassStyle,
      iconStyle,
      iconGlassTone,
      isDragging,
      activeCanvas,
      onResizeWidget,
      onRemoveWidget,
    }: RenderWidgetItemArgs): React.ReactNode => {
      const displayName = widgetRegistry.getMeta(item.widgetId)?.title ?? item.widgetId
      return (
        <WidgetCard
          item={item}
          cols={colSpan}
          rows={rowSpan}
          colorScheme={colorScheme}
          glassStyle={glassStyle}
          iconStyle={iconStyle}
          iconGlassTone={iconGlassTone}
          registry={widgetRegistry}
          store={store}
          renderSlot={slotProps.renderSlot}
          standardProps={standardProps}
          slotT={slotProps.t}
          getLayout={getLayout}
          getPluginNavigation={getPluginNavigation}
          onResize={onResizeWidget}
          onUpdateConfig={(itemId, patch) => {
            store.updateWidgetConfig(itemId, patch)
          }}
          onRemove={(itemId) => {
            onRemoveWidget(itemId, displayName)
          }}
          isDragging={isDragging}
          activeCanvas={activeCanvas}
          t={t}
        />
      )
    },
    [
      widgetRegistry,
      slotProps.renderSlot,
      slotProps.t,
      standardProps,
      getLayout,
      getPluginNavigation,
      store,
      t,
    ],
  )

  const renderSpotlight = useCallback(
    ({
      colorScheme,
      glassStyle,
      expanded,
      initialMode,
      onExpandedChange,
      isDesktopActive,
      discoveredApps,
      iconOverrides,
      onActivateApp,
      localeId,
    }: {
      readonly colorScheme: 'light' | 'dark'
      readonly glassStyle: GlassStylePreset
      readonly expanded: boolean
      readonly initialMode: SpotlightMode
      readonly onExpandedChange: (expanded: boolean) => void
      readonly isDesktopActive: boolean
      readonly discoveredApps: readonly DiscoveredApp[]
      readonly iconOverrides: IconOverridesMap
      readonly onActivateApp: (app: DiscoveredApp) => void
      readonly localeId: string
    }): React.ReactNode => {
      expandSpotlightRef.current = onExpandedChange
      return (
        <SpotlightChatPill
          colorScheme={colorScheme}
          glassStyle={glassStyle}
          expanded={expanded}
          initialMode={initialMode}
          onExpandedChange={onExpandedChange}
          isDesktopActive={isDesktopActive}
          getSessions={getSessions}
          getWorkspaces={getWorkspaces}
          getUiWorkspace={getUiWorkspace}
          getLayout={getLayout}
          renderSlot={slotProps.renderSlot}
          SessionProvider={slotProps.SessionProvider}
          discoveredApps={discoveredApps}
          iconOverrides={iconOverrides}
          onActivateApp={onActivateApp}
          localeId={localeId}
          pendingPrompt={pendingPrompt}
          onPendingPromptConsumed={handlePendingPromptConsumed}
          t={t}
        />
      )
    },
    [
      getSessions,
      getWorkspaces,
      getUiWorkspace,
      getLayout,
      slotProps.renderSlot,
      slotProps.SessionProvider,
      pendingPrompt,
      handlePendingPromptConsumed,
      t,
    ],
  )

  const renderWidgetGallery = useCallback(
    ({
      open,
      onClose,
      currentPageIndex,
      discoveredApps,
      colorScheme,
      glassStyle,
      iconStyle,
      iconGlassTone,
      adaptiveTarget,
      onWidgetAdded,
    }: {
      readonly open: boolean
      readonly onClose: () => void
      readonly currentPageIndex: number
      readonly discoveredApps: readonly DiscoveredApp[]
      readonly colorScheme: 'light' | 'dark'
      readonly glassStyle: GlassStylePreset
      readonly iconStyle?: IconStylePreset
      readonly iconGlassTone?: IconGlassTone
      readonly adaptiveTarget?: {
        readonly canvas: AdaptiveCanvasKey
        readonly cols: number
        readonly rows: number
      }
      readonly onWidgetAdded?: (itemId: string) => void
    }): React.ReactNode => (
      <WidgetGalleryDrawer
        open={open}
        onClose={onClose}
        registry={widgetRegistry}
        discoveredApps={discoveredApps}
        renderSlot={slotProps.renderSlot}
        standardProps={standardProps}
        slotT={slotProps.t}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        iconStyle={iconStyle}
        iconGlassTone={iconGlassTone}
        onAddWidget={(widgetId: string, size: WidgetSize, title: string, config?: WidgetConfigMap) => {
          const itemId = store.addWidget(widgetId, size, currentPageIndex, config, adaptiveTarget)
          if (itemId) {
            onWidgetAdded?.(itemId)
          }
          store.showToast({
            text: t('toast.widgetAdded', { name: title }),
            tone: 'success',
          })
          onClose()
        }}
        t={t}
      />
    ),
    [widgetRegistry, slotProps.renderSlot, standardProps, slotProps.t, store, t],
  )

  const renderSettingsDrawer = useCallback(
    ({
      open,
      onClose,
      colorScheme,
      iconGlassTone,
      wallpaperAccent,
      bigScreenMetrics,
      onOpenDesktopManager,
      onResetLayout,
    }: {
      readonly open: boolean
      readonly onClose: () => void
      readonly colorScheme: 'light' | 'dark'
      readonly iconGlassTone?: IconGlassTone
      readonly wallpaperAccent?: string | null
      readonly bigScreenMetrics?: BigScreenMetrics
      readonly onOpenDesktopManager: () => void
      readonly onResetLayout: () => void
    }): React.ReactNode => {
      if (!open) return null
      return (
        <SettingsDrawerBridge
          store={store}
          shortcutsHandle={shortcutsHandle}
          open={open}
          onClose={onClose}
          colorScheme={colorScheme}
          iconGlassTone={iconGlassTone}
          wallpaperAccent={wallpaperAccent}
          bigScreenMetrics={bigScreenMetrics}
          onOpenDesktopManager={onOpenDesktopManager}
          onResetLayout={onResetLayout}
          onNotify={handleSettingsNotify}
          getLayout={getLayout}
          t={t}
        />
      )
    },
    [store, shortcutsHandle, handleSettingsNotify, getLayout, t],
  )

  const renderDesktopManager = useCallback(
    ({
      open,
      onClose,
      discoveredApps,
      colorScheme,
      glassStyle,
    }: {
      readonly open: boolean
      readonly onClose: () => void
      readonly discoveredApps: readonly DiscoveredApp[]
      readonly colorScheme: 'light' | 'dark'
      readonly glassStyle: GlassStylePreset
    }): React.ReactNode => {
      if (!open) return null
      return (
        <DesktopManagerBridge
          store={store}
          widgetRegistry={widgetRegistry}
          open={open}
          onClose={onClose}
          discoveredApps={discoveredApps}
          colorScheme={colorScheme}
          glassStyle={glassStyle}
          t={t}
        />
      )
    },
    [store, widgetRegistry, t],
  )

  const resolveWidgetTitle = useCallback(
    (widgetId: string): string | undefined => widgetRegistry.getMeta(widgetId)?.title,
    [widgetRegistry],
  )

  return (
    <MyDesktopView
      {...slotProps}
      ctx={ctx}
      store={store}
      pluginManagerBridge={pluginManagerBridge}
      renderWidgetItem={renderWidgetItem}
      resolveWidgetTitle={resolveWidgetTitle}
      renderSpotlight={renderSpotlight}
      renderWidgetGallery={renderWidgetGallery}
      renderSettingsDrawer={renderSettingsDrawer}
      renderDesktopManager={renderDesktopManager}
      onRenderableAppIdsChange={onRenderableAppIdsChange}
    />
  )
}

interface SettingsBridgeProps extends DshSettingsSectionSlotProps {
  readonly ctx: DshClientContext
  readonly store: MyDesktopStore
  readonly widgetRegistry: MyDesktopWidgetRegistryHandle
  readonly pluginManagerBridge: PluginManagerBridge
  readonly shortcutsHandle: ReactiveShortcutsHandle
}

/**
 * Bridge for DSH's native `settings.section` (`id: 'my-desktop'`).
 * Shows inline confirmation toasts right inside Settings so actions like
 * "Restore Defaults" give clear immediate feedback even while MyDesktop is closed.
 */
function MyDesktopSettingsBridge({
  ctx,
  store,
  widgetRegistry,
  pluginManagerBridge,
  shortcutsHandle,
  t: slotT,
  useTheme,
  close,
}: SettingsBridgeProps): React.ReactElement {
  const state = useMyDesktopStore(store)
  const { t } = useMyDesktopLocale(ctx.locale, slotT)
  const { apps: discoveredApps } = useDiscoveredApps(ctx, pluginManagerBridge)
  const shortcuts = useReactiveShortcuts(shortcutsHandle)
  const subscribeRegistry = useCallback(
    (listener: () => void) => widgetRegistry.subscribe(listener),
    [widgetRegistry],
  )
  const getRegistrySnapshot = useCallback(
    () => widgetRegistry.getSnapshot(),
    [widgetRegistry],
  )
  const registeredWidgets = useSyncExternalStore(
    subscribeRegistry,
    getRegistrySnapshot,
    getRegistrySnapshot,
  )
  const registeredWidgetIds = useMemo(
    () => new Set(registeredWidgets.map((widget) => widget.id)),
    [registeredWidgets],
  )
  const missingWidgetCount = useMemo(
    () => findMissingWidgetItems(state.layout, registeredWidgetIds).length,
    [state.layout, registeredWidgetIds],
  )

  const colorScheme = useEffectiveColorScheme(ctx, useTheme)
  const glassStyle = state.preferences.appearance.glassStyle
  const effectiveBackground = useMemo(
    () => resolveEffectiveBackground(state.background, state.preferences, colorScheme),
    [state.background, state.preferences, colorScheme],
  )
  const iconGlassTone = useMemo<IconGlassTone>(() => {
    const presetTokens = buildPresetThemeTokens(
      effectiveBackground.preset,
      effectiveBackground.presetPalette,
      effectiveBackground.presetCustomColor,
      colorScheme,
    )
    const presetBaseLuminance = computePresetBaseLuminance(presetTokens.rgb)
    return resolveIconGlassTone({
      backgroundMode: effectiveBackground.mode,
      wallpaperLoaded: effectiveBackground.mode === 'image' && !state.wallpaperMissing,
      wallpaperAnalysis: null,
      scrimOpacity: effectiveBackground.scrimOpacity,
      presetBaseLuminance,
      colorScheme,
    })
  }, [effectiveBackground, state.wallpaperMissing, colorScheme])

  const [managerOpen, setManagerOpen] = useState(false)
  const [notice, setNotice] = useState<{
    readonly text: string
    readonly tone: 'info' | 'success' | 'error'
  } | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  const handleNotify = useCallback(
    (message: string, tone: 'info' | 'success' | 'error' = 'info'): void => {
      setNotice({ text: message, tone })
      if (timerRef.current !== null) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        timerRef.current = null
        setNotice(null)
      }, 4500)
      store.showToast({
        text: message,
        tone: tone === 'error' ? 'danger' : tone === 'success' ? 'success' : 'neutral',
      })
    },
    [store],
  )

  const getLayout = useCallback(() => ctx.get('layout') ?? ctx.layout, [ctx])

  const handleResetLayout = useCallback((): boolean => {
    if (store.getSnapshot().layoutRecovery !== null) {
      store.confirmResetLayoutRecovery(discoveredApps)
      handleNotify(t('toast.layoutReset'), 'success')
      return true
    }
    const didReset = store.resetLayout(discoveredApps)
    if (didReset) {
      handleNotify(t('toast.layoutReset'), 'success')
    }
    return didReset
  }, [discoveredApps, handleNotify, store, t])

  return (
    <div
      className="dsh-lp-settings-slot-host"
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
    >
      {notice !== null && (
        <div
          className={`dsh-lp-toast is-${notice.tone === 'error' ? 'danger' : notice.tone === 'success' ? 'success' : 'neutral'}`}
          role="status"
          aria-live="polite"
          style={{ position: 'static', transform: 'none', marginBottom: 14, maxWidth: '100%' }}
        >
          <span className="dsh-lp-toast-text">{notice.text}</span>
          <button
            type="button"
            className="dsh-lp-toast-dismiss"
            aria-label={t('toast.dismiss')}
            onClick={() => {
              setNotice(null)
            }}
          >
            ×
          </button>
        </div>
      )}
      <SettingsSection
        mode="page"
        openOnStartup={state.openOnStartup}
        onSetOpenOnStartup={(value) => {
          store.setOpenOnStartup(value)
        }}
        maxColumns={state.maxColumns}
        onSetMaxColumns={(value) => {
          store.setMaxColumns(value)
        }}
        background={state.background}
        preferences={state.preferences}
        layoutRecovery={state.layoutRecovery}
        wallpaperMissing={state.wallpaperMissing}
        onUpdateBackground={(patch) => {
          store.updateBackground(patch)
        }}
        onUpdatePreferences={(updater) => {
          store.updatePreferences(updater)
        }}
        onSetWallpaperPairEnabled={(enabled) => {
          store.setWallpaperPairEnabled(enabled)
        }}
        onUpdatePairedBackground={(scheme, patch) => {
          store.updatePairedBackground(scheme, patch)
        }}
        onReconcileDeletedWallpaper={(deletedId, fallback) => {
          store.reconcileDeletedWallpaper(deletedId, fallback)
        }}
        onWallpaperMissingChange={(missing) => {
          store.setWallpaperMissing(missing)
        }}
        onOpenDesktopManager={() => {
          setManagerOpen(true)
        }}
        onResetLayout={handleResetLayout}
        onExportProfile={() => store.exportProfileJson()}
        onImportProfile={(rawJson) => store.importProfile(rawJson)}
        shortcuts={shortcuts}
        displacedShortcuts={state.displacedShortcuts}
        onSaveDisplacedShortcuts={(records) => store.setDisplacedShortcuts(records)}
        onNotify={handleNotify}
        getLayout={getLayout}
        onClose={close}
        colorScheme={colorScheme}
        iconGlassTone={iconGlassTone}
        t={t}
      />
      <DesktopManagerModal
        open={managerOpen}
        onClose={() => {
          setManagerOpen(false)
        }}
        apps={discoveredApps}
        visibility={state.visibility}
        autoAlign={state.autoAlign}
        layoutRecovery={state.layoutRecovery}
        missingWidgetCount={missingWidgetCount}
        onSetAppsVisible={(targetApps, shown) => {
          store.setAppsVisible(targetApps, shown)
        }}
        onSetAutoAlign={(enabled) => {
          store.setAutoAlign(enabled)
        }}
        onPruneMissingWidgets={() => {
          const removed = store.pruneMissingWidgets(registeredWidgetIds)
          if (removed > 0) {
            handleNotify(t('toast.missingWidgetsPruned', { count: removed }), 'success')
          }
        }}
        onResetLayout={() => {
          if (handleResetLayout()) {
            setManagerOpen(false)
          }
        }}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        t={t}
      />
    </div>
  )
}

function hasStartupTriggeredInSession(): boolean {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(STARTUP_GUARD_SESSION_KEY) === '1'
    }
  } catch {
    // Restricted storage contexts fall back to the per-apply local boolean.
  }
  return false
}

function markStartupTriggeredInSession(): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(STARTUP_GUARD_SESSION_KEY, '1')
    }
  } catch {
    // Best-effort per-tab guard; ignore storage errors.
  }
}

/**
 * Mount the browser half of `dsh-my-desktop`.
 * @param ctx - DSH client Cordis context.
 */
export function apply(ctx: DshClientContext): void {
  // 1. Register bilingual dictionaries (disposed automatically on unload).
  ctx.effect(
    () => ctx.locale.register(MY_DESKTOP_LOCALE_NS, MY_DESKTOP_DICTIONARIES),
    'my-desktop: locale dictionaries',
  )

  const boundT = ctx.locale.bind(MY_DESKTOP_LOCALE_NS)
  const liveT = (
    key: Parameters<ReturnType<typeof createMyDesktopTranslator>>[0],
    params?: Record<string, string | number>,
  ): string => createMyDesktopTranslator(boundT, ctx.locale.getSnapshot().active)(key, params)

  // 2. Inject scoped desktop & ecosystem stylesheets with deterministic teardown.
  ctx.effect(
    () => (typeof document === 'undefined' ? undefined : installMyDesktopViewStyle()),
    'my-desktop: desktop & ecosystem styles',
  )

  // 3. Create shared dual-write store & open widget registry.
  let storeDisposed = false
  const store = createMyDesktopStore(ctx)
  ctx.effect(() => () => {
    storeDisposed = true
    store.dispose()
  }, 'my-desktop: store')

  const widgetRegistry = createMyDesktopWidgetRegistry(ctx)
  const publicWidgetsService = widgetRegistry.toPublicService()
  ctx.effect(() => {
    const disposeProvide = ctx.reflect.provide('myDesktopWidgets', publicWidgetsService)
    return () => {
      widgetRegistry.dispose()
      void disposeProvide()
    }
  }, 'my-desktop: myDesktopWidgets service')

  // Optional Plugin Manager remote: accessed only through an explicitly
  // injected child fiber so Cordis never raises "without inject" at render time.
  const pluginManagerBridge = createPluginManagerBridge(ctx)
  ctx.effect(() => () => {
    pluginManagerBridge.dispose()
  }, 'my-desktop: plugin-manager bridge')

  // Track mounted Spotlight opener so built-in widgets can expand Spotlight directly.
  let openSpotlightHandler: ((options?: SpotlightOpenOptions) => boolean) | null = null
  const onRegisterSpotlightOpener = (
    opener: ((options?: SpotlightOpenOptions) => boolean) | null,
  ): void => {
    openSpotlightHandler = opener
  }

  let liveRenderableAppIds: ReadonlySet<string> | null = null
  const appCountListeners = new Set<() => void>()

  const handleRenderableAppIdsChange = (nextIds: ReadonlySet<string> | null): void => {
    if (liveRenderableAppIds === nextIds) return
    if (
      liveRenderableAppIds !== null &&
      nextIds !== null &&
      liveRenderableAppIds.size === nextIds.size
    ) {
      let identical = true
      for (const id of nextIds) {
        if (!liveRenderableAppIds.has(id)) {
          identical = false
          break
        }
      }
      if (identical) return
    }
    liveRenderableAppIds = nextIds
    for (const listener of [...appCountListeners]) {
      listener()
    }
  }

  const getInstalledAppCount = (): number => {
    const snap = store.getSnapshot()
    let layoutApps = 0
    for (const page of snap.layout.pages) {
      for (const item of page.items) {
        if (item.kind === 'app') {
          if (liveRenderableAppIds === null || liveRenderableAppIds.has(item.itemId)) {
            layoutApps += 1
          }
        } else if (item.kind === 'folder') {
          for (const childId of item.children) {
            if (liveRenderableAppIds === null || liveRenderableAppIds.has(childId)) {
              layoutApps += 1
            }
          }
        }
      }
    }
    if (layoutApps > 0 || snap.visibility.hiddenIds.length > 0 || liveRenderableAppIds !== null) {
      return layoutApps
    }
    const sidebarPanels = ctx.slots
      .entriesOfSlot('sidebar.panellist')
      .filter((entry) => entry.options.id !== undefined && entry.options.id !== MY_DESKTOP_PANEL_ID)
    return sidebarPanels.length
  }

  const subscribeInstalledAppCount = (listener: () => void): (() => void) => {
    const unsubStore = store.subscribe(listener)
    const unsubSlots = ctx.slots.subscribe('sidebar.panellist', listener)
    appCountListeners.add(listener)
    return () => {
      unsubStore()
      unsubSlots()
      appCountListeners.delete(listener)
    }
  }

  const onStartNewChat = (): void => {
    const layout = ctx.get('layout') ?? ctx.layout
    startNewChatOrOpenSpotlight({
      showSpotlight: store.getSnapshot().preferences.dock.showSpotlight,
      openSpotlight: openSpotlightHandler
        ? () => openSpotlightHandler?.({ mode: 'chat' }) === true
        : null,
      startSession: () => {
        ctx.get('uiWorkspace')?.startSession()
      },
      selectPanel: (panelId) => {
        layout?.selectPanel(panelId)
      },
    })
  }



  const shortcutsHandle = createReactiveShortcutsHandle(ctx.get('shortcuts'))

  // 3.5 Hot-toggleable host DOM enhancements (sidebar simplification, auto-collapse, leading home button).
  ctx.effect(
    () =>
      typeof document === 'undefined'
        ? undefined
        : installHostEnhancementsController({
            getHostIntegration: () => store.getSnapshot().preferences.hostIntegration,
            subscribe: (listener) => store.subscribe(listener),
            autoCollapseOptions: {
              getLayout: () => ctx.get('layout') ?? ctx.layout,
            },
            leadingButtonOptions: {
              getLayout: () => ctx.get('layout') ?? ctx.layout,
              getLabel: () => liveT('shortcut.commandLabel'),
              locale: ctx.locale,
              shortcutsSource: shortcutsHandle,
            },
          }),
    'my-desktop: host enhancements controller',
  )

  ctx.effect(
    () =>
      typeof document === 'undefined'
        ? undefined
        : installSidebarExpandOnNewSessionClick({
            getLayout: () => ctx.get('layout') ?? ctx.layout,
          }),
    'my-desktop: expand sidebar on top-left new session',
  )

  // 4. Register top sidebar entry (`id: 'my-desktop', order: -100`).
  ctx.effect(
    () =>
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: MY_DESKTOP_PANEL_ID,
            order: -100,
            label: () => liveT('nav.label'),
            locale: MY_DESKTOP_LOCALE_NS,
          },
          MyDesktopSidebarIcon,
        ),
      ),
    'my-desktop: sidebar entry',
  )

  // 5. Register `main` (`key: 'my-desktop'`) with both open widget & session-maybe composer child slots.
  // Defer until `myDesktopWidgets` is ACTIVE in Cordis so pre-loaded third-party plugins
  // (and MyDesktop hot-reloads) always receive the live service inside `ctx.slots.inject('my-desktop.widget')`.
  ctx.effect(
    () =>
      scheduleWhenServiceActive(ctx, 'myDesktopWidgets', () =>
        ctx.slots.inject('main', () =>
          ctx.slots.register(
            {
              name: 'main',
              key: MY_DESKTOP_PANEL_ID,
              locale: MY_DESKTOP_LOCALE_NS,
              children: {
                [MY_DESKTOP_WIDGET_SLOT]: { kind: 'list', scope: 'root' },
                [MY_DESKTOP_COMPOSER_SLOT]: { kind: 'single', scope: 'session-maybe' },
              },
            },
            (props: DshMainSlotProps) => (
              <MyDesktopMainBridge
                {...props}
                ctx={ctx}
                store={store}
                widgetRegistry={widgetRegistry}
                pluginManagerBridge={pluginManagerBridge}
                shortcutsHandle={shortcutsHandle}
                onRegisterSpotlightOpener={onRegisterSpotlightOpener}
                onRenderableAppIdsChange={handleRenderableAppIdsChange}
              />
            ),
          ),
        ),
      ),
    'my-desktop: main panel slot',
  )

  // 6. Register embedded Spotlight composer occupant into our `my-desktop.composer` child slot.
  ctx.effect(
    () =>
      ctx.slots.inject(MY_DESKTOP_COMPOSER_SLOT, () =>
        ctx.slots.register(
          {
            name: MY_DESKTOP_COMPOSER_SLOT,
          },
          MyDesktopComposerSlot,
        ),
      ),
    'my-desktop: composer slot',
  )

  // 7. Register 5 built-in boutique widgets (clock, recent-sessions, workspace-pulse, pending-approvals, deepseek-balance).
  ctx.effect(
    () =>
      registerBuiltinWidgets(ctx, widgetRegistry, {
        getInstalledAppCount,
        subscribeInstalledAppCount,
        onStartNewChat,
      }),
    'my-desktop: built-in widgets',
  )

  // 8. Register DSH Settings section (`id: 'my-desktop'`) and matching nav icon.
  ctx.effect(
    () =>
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register(
          {
            name: 'settings.section',
            id: MY_DESKTOP_PANEL_ID,
            order: 45,
            label: () => liveT('settings.nav'),
            locale: MY_DESKTOP_LOCALE_NS,
          },
          (props: DshSettingsSectionSlotProps) => (
            <MyDesktopSettingsBridge
              {...props}
              ctx={ctx}
              store={store}
              widgetRegistry={widgetRegistry}
              pluginManagerBridge={pluginManagerBridge}
              shortcutsHandle={shortcutsHandle}
            />
          ),
        ),
      ),
    'my-desktop: settings section',
  )

  ctx.effect(
    () =>
      ctx.slots.inject('settings.section.icon', () =>
        ctx.slots.register(
          {
            name: 'settings.section.icon',
            id: MY_DESKTOP_PANEL_ID,
          },
          MyDesktopSettingsNavIcon,
        ),
      ),
    'my-desktop: settings section icon',
  )

  // 9. Register global shortcut `my-desktop.open` whenever DSH `shortcuts` service is active.
  ctx.inject(['shortcuts'], (shortcutCtx) => {
    shortcutCtx.effect(() => {
      const liveShortcuts = shortcutCtx.get('shortcuts')
      shortcutsHandle.set(liveShortcuts)
      const disposeShortcut = registerMyDesktopShortcut(shortcutCtx, liveT)
      return () => {
        disposeShortcut()
        shortcutsHandle.set(undefined)
        // Best-effort, non-blocking hand-back of displaced commands when the
        // plugin is disabled or uninstalled. Never overwrites a command the
        // user rebound later; failures keep that record in the ledger.
        const displaced = store.getSnapshot().displacedShortcuts
        if (liveShortcuts !== undefined && displaced.length > 0) {
          void restoreDisplacedShortcutsOnDispose(liveShortcuts, displaced, async (remaining) => {
            if (!storeDisposed) {
              return store.setDisplacedShortcuts(remaining)
            }
            const form = ctx.configForms?.get<MyDesktopHostConfig>(MY_DESKTOP_NAMESPACE)
            if (!form) return false
            const serialized = JSON.stringify(remaining)
            try {
              const ok =
                typeof form.mutate === 'function'
                  ? await form.mutate([{ op: 'set', path: ['displacedShortcutsJson'], value: serialized }])
                  : await form.set('displacedShortcutsJson', serialized)
              return ok !== false
            } catch (error: unknown) {
              console.warn('[dsh-my-desktop] shortcut ledger write-back failed:', error)
              return false
            }
          }).catch((error: unknown) => {
            console.warn('[dsh-my-desktop] shortcut cleanup failed:', error)
          })
        }
      }
    }, 'my-desktop: global shortcut')
  })

  // 10. Optional `openOnStartup` once-per-session trigger after Host config hydrates.
  ctx.effect(() => {
    let settled = hasStartupTriggeredInSession()
    if (settled) return undefined

    let unsubStore = (): void => {}
    let unsubMain = (): void => {}

    const cleanup = (): void => {
      unsubStore()
      unsubMain()
      unsubStore = () => {}
      unsubMain = () => {}
    }

    const tryOpenOnStartup = (): void => {
      if (settled) return
      const snap = store.getSnapshot()
      if (!snap.hydrated) return
      if (!snap.openOnStartup) {
        settled = true
        cleanup()
        return
      }
      const mainReady = ctx.slots
        .entries('main')
        .some((entry) => entry.options.key === MY_DESKTOP_PANEL_ID)
      if (!mainReady) return

      settled = true
      markStartupTriggeredInSession()
      cleanup()
      const layout = ctx.get('layout') ?? ctx.layout
      if (layout.panelInfo.getSnapshot().activePanelId === null) {
        try {
          layout.selectPanel(MY_DESKTOP_PANEL_ID)
        } catch {
          // Main panel may have unloaded concurrently; ignore safely.
        }
      }
    }

    unsubStore = store.subscribe(tryOpenOnStartup)
    unsubMain = ctx.slots.subscribe('main', tryOpenOnStartup)
    tryOpenOnStartup()

    return cleanup
  }, 'my-desktop: openOnStartup observer')
}
