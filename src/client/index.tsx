/**
 * Browser client entry point for `@local/dsh-launchpad`.
 *
 * Registers every verified DeepSeek Harness extension point with deterministic
 * `ctx.effect()` teardown so disabling or uninstalling the plugin restores
 * 100% of DSH's native sidebar, shortcuts, and DOM state:
 * - `sidebar.panellist` (`id: 'launchpad', order: -100`) + non-destructive `:has()` sidebar CSS
 * - `main` (`key: 'launchpad'`) declaring BOTH `launchpad.widget` (`list`, `root`)
 *   and `launchpad.composer` (`single`, `session-maybe`, enabling `SessionProvider`)
 * - Optional Cordis service `launchpadWidgets` (`ctx.reflect.provide`) + 3 built-in widgets
 * - `settings.section` (`id: 'launchpad'`) + `settings.section.icon` (`id: 'launchpad'`)
 * - Global shortcut `launchpad.open` via `ctx.inject(['shortcuts'], ...)`
 * - Optional once-per-session `openOnStartup` trigger after Host config hydration
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  LAUNCHPAD_COMPOSER_SLOT,
  LAUNCHPAD_LOCALE_NS,
  LAUNCHPAD_NAMESPACE,
  LAUNCHPAD_PANEL_ID,
  LAUNCHPAD_WIDGET_SLOT,
  type DiscoveredApp,
  type LaunchpadHostConfig,
  type WidgetSize,
} from '../shared/types.ts'
import type {
  DshClientContext,
  DshGlobalStandardProps,
  DshMainSlotProps,
  DshSettingsSectionSlotProps,
  DshShortcutsService,
} from './dsh-types.ts'
import {
  LAUNCHPAD_DICTIONARIES,
  createLaunchpadTranslator,
  useLaunchpadLocale,
} from './i18n/index.ts'
import {
  LaunchpadSidebarIcon,
  installLeadingHomeButton,
  installSidebarAutoCollapseOnLaunchpadClick,
  installSidebarSimplificationStyle,
} from './sidebar/index.ts'
import {
  createLaunchpadStore,
  useLaunchpadStore,
  type LaunchpadStore,
} from './store/index.ts'
import {
  LaunchpadDesktop,
  type RenderWidgetItemArgs,
} from './desktop/index.ts'
import {
  createPluginManagerBridge,
  type PluginManagerBridge,
} from './discovery/index.ts'
import { installLaunchpadDesktopStyle } from './styles/index.ts'
import {
  ECOSYS_CSS,
  WidgetCard,
  WidgetGalleryDrawer,
  createLaunchpadWidgetRegistry,
  registerBuiltinWidgets,
  type LaunchpadWidgetRegistryHandle,
} from './widgets/index.ts'
import {
  LaunchpadComposerSlot,
  SpotlightChatPill,
} from './composer/index.ts'
import {
  getLaunchpadShortcutHint,
  registerLaunchpadShortcut,
} from './shortcuts/index.ts'
import { restoreDisplacedShortcutsOnDispose } from './shortcuts/shortcut-transaction.ts'
import {
  DesktopManagerModal,
  SettingsDrawer,
  SettingsSection,
} from './settings/index.ts'

const STARTUP_GUARD_SESSION_KEY = 'dsh.launchpad.startup.triggered.v1'

/** Services required directly on `ctx` before applying Launchpad. */
export const inject = ['slots', 'locale', 'configForms', 'layout', 'theme'] as const

const NOOP_SUBSCRIBE = (): (() => void) => () => {}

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
  return useSyncExternalStore(
    (listener) => handle.subscribe(listener),
    () => handle.getSnapshot(),
    () => handle.getSnapshot(),
  )
}

/**
 * Subscribe reactively to Launchpad's formatted shortcut hint (e.g. `⌘⌥H`)
 * so the Spotlight pill updates immediately whenever the user rebinds `launchpad.open`.
 */
function useShortcutHint(shortcuts: DshShortcutsService | undefined): string | undefined {
  const subscribe = useCallback(
    (listener: () => void) => (shortcuts ? shortcuts.catalog.subscribe(listener) : NOOP_SUBSCRIBE()),
    [shortcuts],
  )
  const getSnapshot = useCallback(
    () => getLaunchpadShortcutHint(shortcuts),
    [shortcuts],
  )
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/**
 * Crisp 2×2 squircle glyph for DSH's `settings.section.icon` slot.
 * Intentionally omits `data-launchpad-entry` so that attribute remains exclusive
 * to `[data-slot="sidebar"]`.
 */
function LaunchpadSettingsNavIcon({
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

interface MainBridgeProps extends DshMainSlotProps {
  readonly ctx: DshClientContext
  readonly store: LaunchpadStore
  readonly widgetRegistry: LaunchpadWidgetRegistryHandle
  readonly pluginManagerBridge: PluginManagerBridge
  readonly shortcutsHandle: ReactiveShortcutsHandle
  readonly onRegisterSpotlightOpener: (opener: (() => void) | null) => void
}

/**
 * Main panel bridge wiring `LaunchpadDesktop` with `ui-ecosys` widgets,
 * Spotlight native composer, widget gallery, settings drawer, and desktop manager.
 */
function LaunchpadMainBridge({
  ctx,
  store,
  widgetRegistry,
  pluginManagerBridge,
  shortcutsHandle,
  onRegisterSpotlightOpener,
  ...slotProps
}: MainBridgeProps): React.ReactElement {
  const state = useLaunchpadStore(store)
  const { t } = useLaunchpadLocale(ctx.locale, slotProps.t)

  const shortcuts = useReactiveShortcuts(shortcutsHandle)
  const shortcutHint = useShortcutHint(shortcuts)

  const getSessions = useCallback(() => ctx.get('sessions'), [ctx])
  const getWorkspaces = useCallback(() => ctx.get('workspaces'), [ctx])
  const getUiWorkspace = useCallback(() => ctx.get('uiWorkspace'), [ctx])
  const getLayout = useCallback(() => ctx.get('layout') ?? ctx.layout, [ctx])
  const getPluginNavigation = useCallback(() => ctx.get('pluginNavigation'), [ctx])

  const expandSpotlightRef = useRef<((expanded: boolean) => void) | null>(null)

  useEffect(() => {
    onRegisterSpotlightOpener(() => {
      expandSpotlightRef.current?.(true)
    })
    return () => {
      onRegisterSpotlightOpener(null)
    }
  }, [onRegisterSpotlightOpener])

  const standardProps = useMemo<DshGlobalStandardProps>(
    () => ({
      ...(slotProps.useTheme ? { useTheme: slotProps.useTheme } : {}),
      ...(slotProps.useSessions ? { useSessions: slotProps.useSessions } : {}),
      ...(slotProps.useWorkspaces ? { useWorkspaces: slotProps.useWorkspaces } : {}),
      ...(slotProps.usePanelInfo ? { usePanelInfo: slotProps.usePanelInfo } : {}),
      ...(slotProps.renderFactorySlot ? { renderFactorySlot: slotProps.renderFactorySlot } : {}),
    }),
    [
      slotProps.useTheme,
      slotProps.useSessions,
      slotProps.useWorkspaces,
      slotProps.usePanelInfo,
      slotProps.renderFactorySlot,
    ],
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
      isDragging,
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
          registry={widgetRegistry}
          renderSlot={slotProps.renderSlot}
          standardProps={standardProps}
          getLayout={getLayout}
          getPluginNavigation={getPluginNavigation}
          onResize={onResizeWidget}
          onRemove={(itemId) => {
            onRemoveWidget(itemId, displayName)
          }}
          isDragging={isDragging}
          t={t}
        />
      )
    },
    [
      widgetRegistry,
      slotProps.renderSlot,
      standardProps,
      getLayout,
      getPluginNavigation,
      t,
    ],
  )

  const renderSpotlight = useCallback(
    ({
      colorScheme,
      expanded,
      onExpandedChange,
      isDesktopActive,
    }: {
      readonly colorScheme: 'light' | 'dark'
      readonly expanded: boolean
      readonly onExpandedChange: (expanded: boolean) => void
      readonly isDesktopActive: boolean
    }): React.ReactNode => {
      expandSpotlightRef.current = onExpandedChange
      return (
        <SpotlightChatPill
          colorScheme={colorScheme}
          expanded={expanded}
          onExpandedChange={onExpandedChange}
          isDesktopActive={isDesktopActive}
          getSessions={getSessions}
          getWorkspaces={getWorkspaces}
          getUiWorkspace={getUiWorkspace}
          getLayout={getLayout}
          renderSlot={slotProps.renderSlot}
          SessionProvider={slotProps.SessionProvider}
          shortcutHint={shortcutHint}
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
      shortcutHint,
      t,
    ],
  )

  const renderWidgetGallery = useCallback(
    ({
      open,
      onClose,
      currentPageIndex,
      colorScheme,
    }: {
      readonly open: boolean
      readonly onClose: () => void
      readonly currentPageIndex: number
      readonly colorScheme: 'light' | 'dark'
    }): React.ReactNode => (
      <WidgetGalleryDrawer
        open={open}
        onClose={onClose}
        registry={widgetRegistry}
        colorScheme={colorScheme}
        onAddWidget={(widgetId: string, size: WidgetSize, title: string) => {
          store.addWidget(widgetId, size, currentPageIndex)
          store.showToast({
            text: t('toast.widgetAdded', { name: title }),
            tone: 'success',
          })
          onClose()
        }}
        t={t}
      />
    ),
    [widgetRegistry, store, t],
  )

  const renderSettingsDrawer = useCallback(
    ({
      open,
      onClose,
      colorScheme,
    }: {
      readonly open: boolean
      readonly onClose: () => void
      readonly colorScheme: 'light' | 'dark'
    }): React.ReactNode => (
      <SettingsDrawer
        open={open}
        onClose={onClose}
        colorScheme={colorScheme}
        openOnStartup={state.openOnStartup}
        onSetOpenOnStartup={(value) => {
          store.setOpenOnStartup(value)
        }}
        background={state.background}
        wallpaperMissing={state.wallpaperMissing}
        onUpdateBackground={(patch) => {
          store.updateBackground(patch)
        }}
        onWallpaperMissingChange={(missing) => {
          store.setWallpaperMissing(missing)
        }}
        shortcuts={shortcuts}
        displacedShortcuts={state.displacedShortcuts}
        onSaveDisplacedShortcuts={(records) => {
          store.setDisplacedShortcuts(records)
        }}
        onNotify={handleSettingsNotify}
        getLayout={getLayout}
        t={t}
      />
    ),
    [state, store, shortcuts, handleSettingsNotify, getLayout, t],
  )

  const renderDesktopManager = useCallback(
    ({
      open,
      onClose,
      discoveredApps,
      colorScheme,
    }: {
      readonly open: boolean
      readonly onClose: () => void
      readonly discoveredApps: readonly DiscoveredApp[]
      readonly colorScheme: 'light' | 'dark'
    }): React.ReactNode => (
      <DesktopManagerModal
        open={open}
        onClose={onClose}
        apps={discoveredApps}
        visibility={state.visibility}
        onSetAppsVisible={(targetApps, shown) => {
          store.setAppsVisible(targetApps, shown)
        }}
        onResetLayout={() => {
          store.resetLayout(discoveredApps)
          store.showToast({
            text: t('toast.layoutReset'),
            tone: 'success',
          })
          onClose()
        }}
        colorScheme={colorScheme}
        t={t}
      />
    ),
    [state.visibility, store, t],
  )

  return (
    <LaunchpadDesktop
      {...slotProps}
      ctx={ctx}
      store={store}
      pluginManagerBridge={pluginManagerBridge}
      renderWidgetItem={renderWidgetItem}
      renderSpotlight={renderSpotlight}
      renderWidgetGallery={renderWidgetGallery}
      renderSettingsDrawer={renderSettingsDrawer}
      renderDesktopManager={renderDesktopManager}
    />
  )
}

interface SettingsBridgeProps extends DshSettingsSectionSlotProps {
  readonly ctx: DshClientContext
  readonly store: LaunchpadStore
  readonly shortcutsHandle: ReactiveShortcutsHandle
}

/**
 * Bridge for DSH's native `settings.section` (`id: 'launchpad'`).
 * Shows inline confirmation toasts right inside Settings so actions like
 * "Restore Defaults" give clear immediate feedback even while Launchpad is closed.
 */
function LaunchpadSettingsBridge({
  ctx,
  store,
  shortcutsHandle,
  t: slotT,
  useTheme,
  close,
}: SettingsBridgeProps): React.ReactElement {
  const state = useLaunchpadStore(store)
  const { t } = useLaunchpadLocale(ctx.locale, slotT)
  const shortcuts = useReactiveShortcuts(shortcutsHandle)

  const themeColorScheme = useTheme?.((snap) => snap.active.colorScheme)
  const colorScheme: 'light' | 'dark' =
    themeColorScheme ?? ctx.theme?.getTheme().active.colorScheme ?? 'light'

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

  return (
    <div className="dsh-lp-settings-slot-host" data-color-scheme={colorScheme}>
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
        background={state.background}
        wallpaperMissing={state.wallpaperMissing}
        onUpdateBackground={(patch) => {
          store.updateBackground(patch)
        }}
        onWallpaperMissingChange={(missing) => {
          store.setWallpaperMissing(missing)
        }}
        shortcuts={shortcuts}
        displacedShortcuts={state.displacedShortcuts}
        onSaveDisplacedShortcuts={(records) => {
          store.setDisplacedShortcuts(records)
        }}
        onNotify={handleNotify}
        getLayout={getLayout}
        onClose={close}
        colorScheme={colorScheme}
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
 * Mount the browser half of `@local/dsh-launchpad`.
 * @param ctx - DSH client Cordis context.
 */
export function apply(ctx: DshClientContext): void {
  // 1. Register bilingual dictionaries (disposed automatically on unload).
  ctx.effect(
    () => ctx.locale.register(LAUNCHPAD_LOCALE_NS, LAUNCHPAD_DICTIONARIES),
    'launchpad: locale dictionaries',
  )

  const boundT = ctx.locale.bind(LAUNCHPAD_LOCALE_NS)
  const liveT = (
    key: Parameters<ReturnType<typeof createLaunchpadTranslator>>[0],
    params?: Record<string, string | number>,
  ): string => createLaunchpadTranslator(boundT, ctx.locale.getSnapshot().active)(key, params)

  // 2. Inject scoped stylesheets and sidebar auto-collapse with deterministic teardown.
  ctx.effect(
    () => (typeof document === 'undefined' ? undefined : installSidebarSimplificationStyle()),
    'launchpad: sidebar simplification style',
  )
  ctx.effect(
    () =>
      typeof document === 'undefined'
        ? undefined
        : installSidebarAutoCollapseOnLaunchpadClick({
            getLayout: () => ctx.get('layout') ?? ctx.layout,
          }),
    'launchpad: sidebar auto-collapse on entry click',
  )
  ctx.effect(
    () => (typeof document === 'undefined' ? undefined : installLaunchpadDesktopStyle([ECOSYS_CSS])),
    'launchpad: desktop & ecosystem styles',
  )

  // 3. Create shared dual-write store & open widget registry.
  let storeDisposed = false
  const store = createLaunchpadStore(ctx)
  ctx.effect(() => () => {
    storeDisposed = true
    store.dispose()
  }, 'launchpad: store')

  const widgetRegistry = createLaunchpadWidgetRegistry(ctx)
  ctx.effect(() => {
    const disposeProvide = ctx.reflect.provide('launchpadWidgets', widgetRegistry)
    return () => {
      widgetRegistry.dispose()
      void disposeProvide()
    }
  }, 'launchpad: launchpadWidgets service')

  // Optional Plugin Manager remote: accessed only through an explicitly
  // injected child fiber so Cordis never raises "without inject" at render time.
  const pluginManagerBridge = createPluginManagerBridge(ctx)
  ctx.effect(() => () => {
    pluginManagerBridge.dispose()
  }, 'launchpad: plugin-manager bridge')

  // Track mounted Spotlight opener so built-in widgets can expand Spotlight directly.
  let openSpotlightHandler: (() => void) | null = null
  const onRegisterSpotlightOpener = (opener: (() => void) | null): void => {
    openSpotlightHandler = opener
  }

  const getInstalledAppCount = (): number => {
    const sidebarPanels = ctx.slots
      .entriesOfSlot('sidebar.panellist')
      .filter((entry) => entry.options.id !== undefined && entry.options.id !== LAUNCHPAD_PANEL_ID)
    let layoutApps = 0
    for (const page of store.getSnapshot().layout.pages) {
      for (const item of page.items) {
        if (item.kind === 'app') layoutApps += 1
        else if (item.kind === 'folder') layoutApps += item.children.length
      }
    }
    return Math.max(sidebarPanels.length, layoutApps)
  }

  const onStartNewChat = (): void => {
    if (openSpotlightHandler) {
      openSpotlightHandler()
      return
    }
    ctx.get('uiWorkspace')?.startSession()
  }

  const shortcutsHandle = createReactiveShortcutsHandle(ctx.get('shortcuts'))

  // 3.5 Inject a native-styled Return-to-Desktop button beside `shell.leading` controls.
  ctx.effect(
    () =>
      typeof document === 'undefined'
        ? undefined
        : installLeadingHomeButton({
            getLayout: () => ctx.get('layout') ?? ctx.layout,
            getLabel: () => liveT('shortcut.commandLabel'),
            locale: ctx.locale,
            shortcutsSource: shortcutsHandle,
          }),
    'launchpad: shell.leading home button',
  )

  // 4. Register top sidebar entry (`id: 'launchpad', order: -100`).
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      {
        name: 'sidebar.panellist',
        id: LAUNCHPAD_PANEL_ID,
        order: -100,
        label: () => liveT('nav.label'),
        locale: LAUNCHPAD_LOCALE_NS,
      },
      LaunchpadSidebarIcon,
    ),
  )

  // 5. Register `main` (`key: 'launchpad'`) with both open widget & session-maybe composer child slots.
  ctx.slots.inject('main', () =>
    ctx.slots.register(
      {
        name: 'main',
        key: LAUNCHPAD_PANEL_ID,
        locale: LAUNCHPAD_LOCALE_NS,
        children: {
          [LAUNCHPAD_WIDGET_SLOT]: { kind: 'list', scope: 'root' },
          [LAUNCHPAD_COMPOSER_SLOT]: { kind: 'single', scope: 'session-maybe' },
        },
      },
      (props: DshMainSlotProps) => (
        <LaunchpadMainBridge
          {...props}
          ctx={ctx}
          store={store}
          widgetRegistry={widgetRegistry}
          pluginManagerBridge={pluginManagerBridge}
          shortcutsHandle={shortcutsHandle}
          onRegisterSpotlightOpener={onRegisterSpotlightOpener}
        />
      ),
    ),
  )

  // 6. Register embedded Spotlight composer occupant into our `launchpad.composer` child slot.
  ctx.slots.inject(LAUNCHPAD_COMPOSER_SLOT, () =>
    ctx.slots.register(
      {
        name: LAUNCHPAD_COMPOSER_SLOT,
      },
      LaunchpadComposerSlot,
    ),
  )

  // 7. Register 3 built-in boutique widgets (`launchpad:clock`, `launchpad:recent-sessions`, `launchpad:workspace-pulse`).
  ctx.effect(
    () =>
      registerBuiltinWidgets(ctx, widgetRegistry, {
        getInstalledAppCount,
        onStartNewChat,
      }),
    'launchpad: built-in widgets',
  )

  // 8. Register DSH Settings section (`id: 'launchpad'`) and matching nav icon.
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      {
        name: 'settings.section',
        id: LAUNCHPAD_PANEL_ID,
        order: 45,
        label: () => liveT('settings.nav'),
        locale: LAUNCHPAD_LOCALE_NS,
      },
      (props: DshSettingsSectionSlotProps) => (
        <LaunchpadSettingsBridge
          {...props}
          ctx={ctx}
          store={store}
          shortcutsHandle={shortcutsHandle}
        />
      ),
    ),
  )

  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register(
      {
        name: 'settings.section.icon',
        id: LAUNCHPAD_PANEL_ID,
      },
      LaunchpadSettingsNavIcon,
    ),
  )

  // 9. Register global shortcut `launchpad.open` whenever DSH `shortcuts` service is active.
  ctx.inject(['shortcuts'], (shortcutCtx) => {
    shortcutCtx.effect(() => {
      const liveShortcuts = shortcutCtx.get('shortcuts')
      shortcutsHandle.set(liveShortcuts)
      const disposeShortcut = registerLaunchpadShortcut(shortcutCtx, liveT)
      return () => {
        disposeShortcut()
        shortcutsHandle.set(undefined)
        // Best-effort, non-blocking hand-back of displaced commands when the
        // plugin is disabled or uninstalled. Never overwrites a command the
        // user rebound later; failures keep that record in the ledger.
        const displaced = store.getSnapshot().displacedShortcuts
        if (liveShortcuts !== undefined && displaced.length > 0) {
          void restoreDisplacedShortcutsOnDispose(liveShortcuts, displaced, (remaining) => {
            if (!storeDisposed) {
              store.setDisplacedShortcuts(remaining)
              return
            }
            const form = ctx.configForms?.get<LaunchpadHostConfig>(LAUNCHPAD_NAMESPACE)
            if (!form) return
            const serialized = JSON.stringify(remaining)
            const persist =
              typeof form.mutate === 'function'
                ? form.mutate([{ op: 'set', path: ['displacedShortcutsJson'], value: serialized }])
                : form.set('displacedShortcutsJson', serialized)
            void Promise.resolve(persist).catch((error: unknown) => {
              console.warn('[dsh-launchpad] shortcut ledger write-back failed:', error)
            })
          }).catch((error: unknown) => {
            console.warn('[dsh-launchpad] shortcut cleanup failed:', error)
          })
        }
      }
    }, 'launchpad: global shortcut')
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
        .some((entry) => entry.options.key === LAUNCHPAD_PANEL_ID)
      if (!mainReady) return

      settled = true
      markStartupTriggeredInSession()
      cleanup()
      const layout = ctx.get('layout') ?? ctx.layout
      if (layout.panelInfo.getSnapshot().activePanelId === null) {
        try {
          layout.selectPanel(LAUNCHPAD_PANEL_ID)
        } catch {
          // Main panel may have unloaded concurrently; ignore safely.
        }
      }
    }

    unsubStore = store.subscribe(tryOpenOnStartup)
    unsubMain = ctx.slots.subscribe('main', tryOpenOnStartup)
    tryOpenOnStartup()

    return cleanup
  }, 'launchpad: openOnStartup observer')
}
