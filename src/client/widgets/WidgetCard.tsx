/**
 * Glassmorphic desktop widget container (`WidgetCard`).
 *
 * Renders one placed `WidgetDesktopItem` via DSH's `my-desktop.widget` list slot,
 * wraps it in a per-instance `WidgetErrorBoundary` (with crash & retry state
 * strictly isolated by `item.itemId`), forwards `t`, `isPreview: false`,
 * sanitized `config`, and `updateConfig` to the widget, and uses the shared
 * `ContextMenu` for resizing, generic Protocol v2 declarative settings,
 * full keyboard reordering, opening the owning plugin, and removal.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  MY_DESKTOP_WIDGET_SLOT,
  type GlassStylePreset,
  type IconStylePreset,
  type MyDesktopWidgetOwnerProps,
  type ResolvedMyDesktopWidget,
  type ResolvedWidgetSettingField,
  type WidgetConfigPatch,
  type WidgetConfigValue,
  type WidgetDesktopItem,
  type WidgetSize,
} from '../../shared/types.ts'
import type { IconGlassTone } from '../../shared/background.ts'
import type {
  DshGlobalStandardProps,
  DshLayoutService,
  DshPluginNavigationService,
  RenderSlotFn,
  TranslateFn,
} from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import type { MyDesktopStore } from '../store/index.ts'
import {
  ContextMenu,
  type ContextMenuActionItem,
  type ContextMenuState,
} from '../desktop/ContextMenu.tsx'
import {
  buildKeyboardMoveActions,
  type ActiveCanvasContext,
} from '../desktop/context-menu-builder.ts'
import { WidgetCrashFallback, WidgetErrorBoundary } from './WidgetErrorBoundary.tsx'
import { resolveAbdicatedRetryStrategy } from './widget-helpers.ts'
import {
  BUILTIN_WIDGET_PLUGIN_NAME,
  parseWidgetNumberDraft,
  resolveWidgetConfig,
  type MyDesktopWidgetRegistryHandle,
} from './widget-registry.ts'

export interface WidgetCardProps {
  readonly item: WidgetDesktopItem
  /** Effective rendered column span (after narrow-viewport clamping). */
  readonly cols: number
  /** Effective rendered row span. */
  readonly rows: number
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconGlassTone?: IconGlassTone
  readonly registry: MyDesktopWidgetRegistryHandle
  readonly store?: MyDesktopStore
  readonly renderSlot?: RenderSlotFn
  /** Standard/host slot props forwarded when directly retrying an abdicated slot entry. */
  readonly standardProps?: DshGlobalStandardProps & Readonly<Record<string, unknown>>
  /** Host slot `t` translator forwarded during direct retry / fallback rendering. */
  readonly slotT?: TranslateFn
  readonly getLayout?: () => DshLayoutService | undefined
  readonly getPluginNavigation?: () => DshPluginNavigationService | undefined
  readonly onResize: (itemId: string, size: WidgetSize) => void
  readonly onUpdateConfig?: (itemId: string, patch: WidgetConfigPatch) => void
  readonly onRemove: (itemId: string) => void
  /** Optional reload trigger when an abdicated widget cannot recover without host context. */
  readonly onReloadHost?: () => void
  /** Optional pointerdown hook forwarded from `DesktopGrid` drag engine. */
  readonly onPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void
  /** True while this widget instance is currently being dragged. */
  readonly isDragging?: boolean
  /** Optional adaptive canvas context for keyboard reorder actions in Free / Split modes. */
  readonly activeCanvas?: ActiveCanvasContext
  readonly t: MyDesktopTranslateFn
}

interface MenuCoords {
  readonly x: number
  readonly y: number
}

type RawWidgetComponent = React.ElementType<
  MyDesktopWidgetOwnerProps & DshGlobalStandardProps & { readonly t?: TranslateFn }
>

/**
 * Fallback rendered when a placed widget's plugin was disabled or uninstalled.
 */
function MissingWidgetCard({
  widgetId,
  compact = false,
  narrow = false,
  onRemove,
  t,
}: {
  readonly widgetId: string
  readonly compact?: boolean
  readonly narrow?: boolean
  readonly onRemove: () => void
  readonly t: MyDesktopTranslateFn
}): React.ReactElement {
  const fallbackClassName = [
    'dsh-lp-widget-fallback',
    'is-missing',
    compact ? 'is-compact' : '',
    narrow ? 'is-narrow' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={fallbackClassName}
      data-compact={compact ? 'true' : undefined}
      data-narrow={narrow ? 'true' : undefined}
    >
      {narrow && (
        <div className="dsh-lp-widget-fallback-icon is-missing" aria-hidden="true">
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none">
            <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 6.8v3.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="10" cy="13.2" r="0.9" fill="currentColor" />
          </svg>
        </div>
      )}
      <div className="dsh-lp-widget-fallback-copy" title={widgetId}>
        <div className="dsh-lp-widget-fallback-title">{t('widget.missing.title')}</div>
        <div className="dsh-lp-widget-fallback-sub" title={widgetId}>
          {t('widget.missing.description')}
        </div>
      </div>
      <div className="dsh-lp-widget-fallback-actions" data-no-drag="true">
        <button
          type="button"
          className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
          onClick={onRemove}
        >
          {t('widget.error.remove')}
        </button>
      </div>
    </div>
  )
}

/**
 * Local-draft number input for widget context-menu settings so multi-digit
 * typing is never clamped mid-keystroke; commits immediately when in-range or
 * clamps/reverts on blur or Enter.
 */
function WidgetMenuNumberSettingRow({
  field,
  current,
  onCommit,
}: {
  readonly field: Extract<ResolvedWidgetSettingField, { readonly type: 'number' }>
  readonly current: number
  readonly onCommit: (next: number) => void
}): React.ReactElement {
  const [draft, setDraft] = useState<string>(() => String(current))
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!focused) {
      setDraft(String(current))
    }
  }, [current, focused])

  const commitDraft = (raw: string): void => {
    const parsed = parseWidgetNumberDraft(raw, { min: field.min, max: field.max })
    if (parsed.valid && parsed.clamped !== undefined) {
      setDraft(String(parsed.clamped))
      if (parsed.clamped !== current) {
        onCommit(parsed.clamped)
      }
      return
    }
    setDraft(String(current))
  }

  return (
    <label className="dsh-lp-widget-menu-setting-row">
      <span className="dsh-lp-widget-menu-setting-label">{field.label}</span>
      <span className="dsh-lp-widget-menu-number-wrap">
        <input
          type="number"
          className="dsh-lp-widget-menu-input is-number"
          aria-label={field.label}
          value={draft}
          min={field.min}
          max={field.max}
          step={field.step}
          onFocus={() => {
            setFocused(true)
          }}
          onChange={(event) => {
            const raw = event.target.value
            setDraft(raw)
            const parsed = parseWidgetNumberDraft(raw, { min: field.min, max: field.max })
            if (parsed.valid && parsed.inRange && parsed.value !== undefined) {
              onCommit(parsed.value)
            }
          }}
          onBlur={() => {
            setFocused(false)
            commitDraft(draft)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              commitDraft(draft)
            }
          }}
        />
        {field.unit && <span className="dsh-lp-widget-menu-unit">{field.unit}</span>}
      </span>
    </label>
  )
}

/**
 * Generic Protocol v2 declarative setting control rendered inside the shared context menu.
 */
function WidgetMenuSettingField({
  field,
  value,
  onChange,
}: {
  readonly field: ResolvedWidgetSettingField
  readonly value: WidgetConfigValue
  readonly onChange: (next: WidgetConfigValue) => void
}): React.ReactElement {
  switch (field.type) {
    case 'segmented': {
      const current = typeof value === 'string' ? value : field.defaultValue
      return (
        <div className="dsh-lp-widget-menu-setting-block">
          <div className="dsh-lp-menu-section-label">{field.label}</div>
          <div className="dsh-lp-menu-size-row" role="group" aria-label={field.label}>
            {field.options.map((opt) => {
              const active = opt.value === current
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  className="dsh-lp-menu-size-chip"
                  data-active={active ? 'true' : undefined}
                  onClick={() => {
                    if (!active) {
                      onChange(opt.value)
                    }
                  }}
                >
                  <span>{opt.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      )
    }

    case 'select': {
      const current = typeof value === 'string' ? value : field.defaultValue
      return (
        <label className="dsh-lp-widget-menu-setting-row">
          <span className="dsh-lp-widget-menu-setting-label">{field.label}</span>
          <select
            className="dsh-lp-widget-menu-select"
            value={current}
            aria-label={field.label}
            onChange={(event) => {
              onChange(event.target.value)
            }}
          >
            {field.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      )
    }

    case 'toggle': {
      const checked = typeof value === 'boolean' ? value : field.defaultValue
      return (
        <div className="dsh-lp-widget-menu-setting-row">
          <span className="dsh-lp-widget-menu-setting-label">{field.label}</span>
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={field.label}
            className={`dsh-lp-widget-menu-switch${checked ? ' is-checked' : ''}`}
            onClick={() => {
              onChange(!checked)
            }}
          >
            <span className="dsh-lp-widget-menu-switch-thumb" aria-hidden="true" />
          </button>
        </div>
      )
    }

    case 'number': {
      const current = typeof value === 'number' && Number.isFinite(value) ? value : field.defaultValue
      return (
        <WidgetMenuNumberSettingRow
          field={field}
          current={current}
          onCommit={onChange}
        />
      )
    }

    case 'text': {
      const current = typeof value === 'string' ? value : field.defaultValue
      return (
        <label className="dsh-lp-widget-menu-setting-block is-text">
          <span className="dsh-lp-menu-section-label">{field.label}</span>
          <input
            type="text"
            className="dsh-lp-widget-menu-input"
            aria-label={field.label}
            value={current}
            maxLength={field.maxLength}
            placeholder={field.placeholder}
            onChange={(event) => {
              onChange(event.target.value.slice(0, field.maxLength))
            }}
          />
        </label>
      )
    }
  }
}

/**
 * Glassmorphic desktop widget card with per-instance error isolation and shared context menu.
 */
function WidgetCardInner({
  item,
  cols,
  rows,
  colorScheme,
  glassStyle = 'balanced',
  iconStyle,
  iconGlassTone,
  registry,
  store,
  renderSlot,
  standardProps,
  slotT,
  getLayout,
  getPluginNavigation,
  onResize,
  onUpdateConfig,
  onRemove,
  onReloadHost,
  onPointerDown,
  isDragging = false,
  activeCanvas,
  t,
}: WidgetCardProps): React.ReactElement {
  const subscribeRegistry = useCallback(
    (listener: () => void) => registry.subscribe(listener),
    [registry],
  )
  const getRegistrySnapshot = useCallback(() => registry.getSnapshot(), [registry])
  const widgets = useSyncExternalStore(
    subscribeRegistry,
    getRegistrySnapshot,
    getRegistrySnapshot,
  )

  const meta: ResolvedMyDesktopWidget | undefined = useMemo(
    () => widgets.find((w) => w.id === item.widgetId) ?? registry.getMeta(item.widgetId),
    [widgets, registry, item.widgetId],
  )

  const [retryKey, setRetryKey] = useState(0)
  const [directRetryMode, setDirectRetryMode] = useState(false)
  const [directRetryFailed, setDirectRetryFailed] = useState(false)
  const [menuPos, setMenuPos] = useState<MenuCoords | null>(null)

  useEffect(() => {
    setRetryKey(0)
    setDirectRetryMode(false)
    setDirectRetryFailed(false)
    return () => {
      registry.clearInstanceState(item.itemId)
    }
  }, [registry, item.itemId])

  const slotCrash = registry.getSlotCrash(item.widgetId, item.itemId)
  const slotLive = registry.isSlotLive(item.widgetId)
  const slotAbdicated = registry.isSlotAbdicated(item.widgetId)
  const slotEntry = registry.getSlotEntry(item.widgetId)

  // When a new healthy live winner takes over the same widget ID, exit direct-retry
  // mode automatically so the widget resumes normal DSH renderSlot rendering.
  const prevSlotEntryRef = useRef(slotEntry)
  useEffect(() => {
    if (slotLive && slotEntry !== undefined && slotEntry !== prevSlotEntryRef.current) {
      prevSlotEntryRef.current = slotEntry
      if (directRetryMode || directRetryFailed) {
        setDirectRetryMode(false)
        setDirectRetryFailed(false)
        setRetryKey((k) => k + 1)
      }
      return
    }
    prevSlotEntryRef.current = slotEntry
  }, [slotLive, slotEntry, directRetryMode, directRetryFailed])

  const openApp = useCallback((): void => {
    if (meta?.panelId) {
      getLayout?.()?.selectPanel(meta.panelId)
      return
    }
    if (meta?.pluginName) {
      getPluginNavigation?.()?.openBundle(meta.pluginName)
    }
  }, [meta?.panelId, meta?.pluginName, getLayout, getPluginNavigation])

  const canOpenOwningPlugin = Boolean(
    meta?.panelId || (meta?.pluginName && meta.pluginName !== BUILTIN_WIDGET_PLUGIN_NAME),
  )

  const effectiveConfig = useMemo(
    () => resolveWidgetConfig(meta, item.config),
    [meta, item.config],
  )
  const hasEffectiveConfig = Object.keys(effectiveConfig).length > 0

  const handleUpdateConfig = useCallback(
    (patch: WidgetConfigPatch): void => {
      onUpdateConfig?.(item.itemId, patch)
    },
    [onUpdateConfig, item.itemId],
  )

  const ownerProps = useMemo<MyDesktopWidgetOwnerProps>(
    () => ({
      itemId: item.itemId,
      size: item.size,
      cols,
      rows,
      colorScheme,
      isPreview: false,
      ...(hasEffectiveConfig ? { config: effectiveConfig } : {}),
      ...(onUpdateConfig ? { updateConfig: handleUpdateConfig } : {}),
      openApp,
    }),
    [
      item.itemId,
      item.size,
      cols,
      rows,
      colorScheme,
      hasEffectiveConfig,
      effectiveConfig,
      onUpdateConfig,
      handleUpdateConfig,
      openApp,
    ],
  )

  const handleRetry = useCallback((): void => {
    registry.clearSlotCrash(item.widgetId, item.itemId)
    setDirectRetryFailed(false)
    if (registry.isSlotAbdicated(item.widgetId)) {
      setDirectRetryMode(true)
    } else {
      setDirectRetryMode(false)
    }
    setRetryKey((k) => k + 1)
  }, [registry, item.widgetId, item.itemId])

  const handleReload = useCallback((): void => {
    if (onReloadHost) {
      onReloadHost()
      return
    }
    if (typeof window !== 'undefined' && typeof window.location?.reload === 'function') {
      window.location.reload()
    }
  }, [onReloadHost])

  const handleRemove = useCallback((): void => {
    setMenuPos(null)
    onRemove(item.itemId)
  }, [onRemove, item.itemId])

  const closeMenu = useCallback((): void => {
    setMenuPos(null)
  }, [])

  const settingFields = meta?.settings ?? []
  const hasDeclarativeSettings = settingFields.length > 0 && onUpdateConfig !== undefined

  const handleContextMenu = useCallback((event: React.MouseEvent<HTMLDivElement>): void => {
    event.preventDefault()
    event.stopPropagation()
    setMenuPos({ x: event.clientX, y: event.clientY })
  }, [])

  const handleMoreButtonClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      event.preventDefault()
      event.stopPropagation()
      const rect = event.currentTarget.getBoundingClientRect()
      const estimatedWidth = hasDeclarativeSettings ? 248 : 224
      setMenuPos({ x: rect.right - estimatedWidth, y: rect.bottom + 6 })
    },
    [hasDeclarativeSettings],
  )

  const handleCardKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault()
      event.stopPropagation()
      const rect = event.currentTarget.getBoundingClientRect()
      setMenuPos({ x: rect.left + rect.width / 2, y: rect.top + 36 })
    }
  }, [])

  const widgetTitle = meta?.title ?? item.widgetId
  const allowedSizes: readonly WidgetSize[] = meta?.sizes ?? ['2x2']

  const contextMenuState = useMemo<ContextMenuState | null>(() => {
    if (menuPos === null) return null
    const items: ContextMenuActionItem[] = [
      {
        kind: 'sizes',
        id: 'widget-sizes',
        label: t('menu.resizeWidget'),
        sizes: allowedSizes,
        currentSize: item.size,
        onSelectSize: (candidate) => {
          if (candidate !== item.size) {
            onResize(item.itemId, candidate)
          }
        },
      },
    ]

    if (hasDeclarativeSettings) {
      items.push({ kind: 'separator', id: 'sep-settings' })
      items.push({
        kind: 'custom',
        id: 'widget-settings',
        render: () => (
          <div className="dsh-lp-widget-menu-settings">
            {settingFields.map((field) => (
              <WidgetMenuSettingField
                key={field.key}
                field={field}
                value={effectiveConfig[field.key] ?? field.defaultValue}
                onChange={(nextValue) => {
                  handleUpdateConfig({ [field.key]: nextValue })
                }}
              />
            ))}
          </div>
        ),
      })
    }

    const moveItems = store
      ? buildKeyboardMoveActions({ itemId: item.itemId, store, t, activeCanvas })
      : []
    if (moveItems.length > 0) {
      items.push({ kind: 'separator', id: 'sep-move' })
      items.push(...moveItems)
    }

    items.push({ kind: 'separator', id: 'sep-actions' })

    if (canOpenOwningPlugin) {
      items.push({
        kind: 'action',
        id: 'open-owning-plugin',
        label: t('menu.openOwningPlugin'),
        onSelect: openApp,
      })
    }

    items.push({
      kind: 'action',
      id: 'remove-widget',
      label: t('menu.removeWidget'),
      danger: true,
      onSelect: handleRemove,
    })

    return {
      x: menuPos.x,
      y: menuPos.y,
      ariaLabel: widgetTitle,
      items,
    }
  }, [
    menuPos,
    t,
    allowedSizes,
    item.size,
    item.itemId,
    onResize,
    hasDeclarativeSettings,
    settingFields,
    effectiveConfig,
    handleUpdateConfig,
    store,
    activeCanvas,
    canOpenOwningPlugin,
    openApp,
    handleRemove,
    widgetTitle,
  ])

  const externalError =
    !directRetryMode && (slotCrash !== undefined || slotAbdicated)
      ? (slotCrash?.message ?? t('widget.error.title'))
      : null

  const forwardedTranslate: TranslateFn =
    slotT ?? ((key, params) => t(key as Parameters<MyDesktopTranslateFn>[0], params))

  const renderStrategy = resolveAbdicatedRetryStrategy({
    isAbdicated: slotAbdicated,
    directRetryMode,
    component: slotEntry?.component,
    hasRenderSlot: renderSlot !== undefined,
  })

  const isCompactFallback = rows <= 1 || item.size === '2x1'
  const isNarrowFallback = cols <= 1 || item.size === '1x2'

  const renderWidgetBody = (): React.ReactNode => {
    if (renderStrategy === 'direct-component' && slotEntry) {
      return React.createElement(slotEntry.component as RawWidgetComponent, {
        key: `${item.itemId}:${retryKey}`,
        ...standardProps,
        ...ownerProps,
        t: forwardedTranslate,
      })
    }

    if (renderStrategy === 'degraded-reload') {
      return (
        <WidgetCrashFallback
          widgetTitle={widgetTitle}
          errorMessage={slotCrash?.message ?? t('widget.error.title')}
          degradedHint={t('widget.error.degradedHint')}
          compact={isCompactFallback}
          narrow={isNarrowFallback}
          onReload={handleReload}
          onRemove={handleRemove}
          t={t}
        />
      )
    }

    if (renderStrategy === 'render-slot' && renderSlot) {
      return (
        <React.Fragment key={`${item.itemId}:${retryKey}`}>
          {renderSlot(
            MY_DESKTOP_WIDGET_SLOT,
            {
              itemId: ownerProps.itemId,
              size: ownerProps.size,
              cols: ownerProps.cols,
              rows: ownerProps.rows,
              colorScheme: ownerProps.colorScheme,
              isPreview: false,
              ...(ownerProps.config ? { config: ownerProps.config } : {}),
              ...(ownerProps.updateConfig ? { updateConfig: ownerProps.updateConfig } : {}),
              openApp: ownerProps.openApp,
            },
            {
              only: item.widgetId,
              fallback: (
                <MissingWidgetCard
                  widgetId={item.widgetId}
                  compact={isCompactFallback}
                  narrow={isNarrowFallback}
                  onRemove={handleRemove}
                  t={t}
                />
              ),
            },
          )}
        </React.Fragment>
      )
    }

    return (
      <MissingWidgetCard
        widgetId={item.widgetId}
        compact={isCompactFallback}
        narrow={isNarrowFallback}
        onRemove={handleRemove}
        t={t}
      />
    )
  }

  const showReloadDegradation = directRetryMode && directRetryFailed

  return (
    <div
      className={`dsh-lp-widget-card${isDragging ? ' is-dragging' : ''}`}
      data-widget-card="true"
      data-widget-id={item.widgetId}
      data-widget-item-id={item.itemId}
      data-widget-size={item.size}
      data-widget-cols={cols}
      data-widget-rows={rows}
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      data-icon-style={iconStyle}
      data-icon-glass-tone={iconGlassTone}
      onContextMenu={handleContextMenu}
      onKeyDown={handleCardKeyDown}
      onPointerDown={onPointerDown}
    >
      <button
        type="button"
        className="dsh-lp-widget-more-btn"
        data-no-drag="true"
        aria-label={t('widget.menuAria', { title: widgetTitle })}
        title={t('widget.menuAria', { title: widgetTitle })}
        aria-haspopup="menu"
        aria-expanded={menuPos !== null}
        onClick={handleMoreButtonClick}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
          <circle cx="3.2" cy="8" r="1.35" />
          <circle cx="8" cy="8" r="1.35" />
          <circle cx="12.8" cy="8" r="1.35" />
        </svg>
      </button>

      <div className="dsh-lp-widget-inner">
        <WidgetErrorBoundary
          key={item.itemId}
          widgetId={item.widgetId}
          widgetTitle={widgetTitle}
          resetKey={retryKey}
          compact={isCompactFallback}
          narrow={isNarrowFallback}
          externalError={externalError}
          degradedHint={showReloadDegradation ? t('widget.error.degradedHint') : null}
          onRetry={handleRetry}
          onReload={slotAbdicated || showReloadDegradation ? handleReload : undefined}
          onRemove={handleRemove}
          onError={() => {
            if (directRetryMode) {
              setDirectRetryFailed(true)
            }
          }}
          t={t}
        >
          {renderWidgetBody()}
        </WidgetErrorBoundary>
      </div>

      <ContextMenu
        menu={contextMenuState}
        colorScheme={colorScheme}
        glassStyle={glassStyle}
        onClose={closeMenu}
        t={t}
      />
    </div>
  )
}

export const WidgetCard = React.memo(WidgetCardInner)
