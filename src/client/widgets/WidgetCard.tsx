/**
 * Glassmorphic desktop widget container (`WidgetCard`).
 *
 * Renders one placed `WidgetDesktopItem` via DSH's `my-desktop.widget` list slot,
 * wraps it in a per-instance `WidgetErrorBoundary` (with crash & retry state
 * strictly isolated by `item.itemId`), forwards `t`, `isPreview: false`,
 * sanitized `config`, and `updateConfig` to the widget, and provides a context
 * menu for resizing, generic Protocol v2 declarative settings, opening the
 * owning plugin, and removal.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  MY_DESKTOP_WIDGET_SLOT,
  WIDGET_SIZE_SPANS,
  type MyDesktopWidgetOwnerProps,
  type ResolvedMyDesktopWidget,
  type ResolvedWidgetSettingField,
  type WidgetConfigPatch,
  type WidgetConfigValue,
  type WidgetDesktopItem,
  type WidgetSize,
} from '../../shared/types.ts'
import type {
  DshGlobalStandardProps,
  DshLayoutService,
  DshPluginNavigationService,
  RenderSlotFn,
  TranslateFn,
} from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { WidgetErrorBoundary } from './WidgetErrorBoundary.tsx'
import { resolveWidgetConfig, type MyDesktopWidgetRegistryHandle } from './widget-registry.ts'

export interface WidgetCardProps {
  readonly item: WidgetDesktopItem
  /** Effective rendered column span (after narrow-viewport clamping). */
  readonly cols: number
  /** Effective rendered row span. */
  readonly rows: number
  readonly colorScheme: 'light' | 'dark'
  readonly registry: MyDesktopWidgetRegistryHandle
  readonly renderSlot?: RenderSlotFn
  /** Standard props forwarded only when directly retrying an abdicated slot entry. */
  readonly standardProps?: DshGlobalStandardProps
  /** Host slot `t` translator forwarded during direct retry / fallback rendering. */
  readonly slotT?: TranslateFn
  readonly getLayout?: () => DshLayoutService | undefined
  readonly getPluginNavigation?: () => DshPluginNavigationService | undefined
  readonly onResize: (itemId: string, size: WidgetSize) => void
  readonly onUpdateConfig?: (itemId: string, patch: WidgetConfigPatch) => void
  readonly onRemove: (itemId: string) => void
  /** Optional pointerdown hook forwarded from `DesktopGrid` drag engine. */
  readonly onPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void
  /** True while this widget instance is currently being dragged. */
  readonly isDragging?: boolean
  readonly t: MyDesktopTranslateFn
}

interface MenuCoords {
  readonly x: number
  readonly y: number
}

function formatSizeLabel(size: WidgetSize): string {
  const span = WIDGET_SIZE_SPANS[size]
  return `${span.cols}×${span.rows}`
}

function clampMenuCoords(x: number, y: number, width: number, height: number): MenuCoords {
  if (typeof window === 'undefined') return { x, y }
  const pad = 12
  return {
    x: Math.max(pad, Math.min(x, window.innerWidth - width - pad)),
    y: Math.max(pad, Math.min(y, window.innerHeight - height - pad)),
  }
}

type RawWidgetComponent = React.ComponentType<
  MyDesktopWidgetOwnerProps & DshGlobalStandardProps & { readonly t?: TranslateFn }
>

function isReactComponentFn(value: unknown): value is RawWidgetComponent {
  return typeof value === 'function'
}

/**
 * Fallback rendered when a placed widget's plugin was disabled or uninstalled.
 */
function MissingWidgetCard({
  widgetId,
  onRemove,
  t,
}: {
  readonly widgetId: string
  readonly onRemove: () => void
  readonly t: MyDesktopTranslateFn
}): React.ReactElement {
  return (
    <div className="dsh-lp-widget-fallback is-missing">
      <div className="dsh-lp-widget-fallback-copy">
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
 * Generic Protocol v2 declarative setting control rendered inside the widget `⋯` menu.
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
          <div className="dsh-lp-widget-menu-section-title">{field.label}</div>
          <div className="dsh-lp-widget-menu-sizes" role="group" aria-label={field.label}>
            {field.options.map((opt) => {
              const active = opt.value === current
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  className={`dsh-lp-widget-size-chip${active ? ' is-active' : ''}`}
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
        <label className="dsh-lp-widget-menu-setting-row">
          <span className="dsh-lp-widget-menu-setting-label">{field.label}</span>
          <span className="dsh-lp-widget-menu-number-wrap">
            <input
              type="number"
              className="dsh-lp-widget-menu-input is-number"
              aria-label={field.label}
              value={current}
              min={field.min}
              max={field.max}
              step={field.step}
              onChange={(event) => {
                const parsed = Number(event.target.value)
                if (Number.isFinite(parsed)) {
                  onChange(parsed)
                }
              }}
            />
            {field.unit && <span className="dsh-lp-widget-menu-unit">{field.unit}</span>}
          </span>
        </label>
      )
    }

    case 'text': {
      const current = typeof value === 'string' ? value : field.defaultValue
      return (
        <label className="dsh-lp-widget-menu-setting-block is-text">
          <span className="dsh-lp-widget-menu-section-title">{field.label}</span>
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
 * Glassmorphic desktop widget card with per-instance error isolation and context menu.
 */
function WidgetCardInner({
  item,
  cols,
  rows,
  colorScheme,
  registry,
  renderSlot,
  standardProps,
  slotT,
  getLayout,
  getPluginNavigation,
  onResize,
  onUpdateConfig,
  onRemove,
  onPointerDown,
  isDragging = false,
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
  const [menuPos, setMenuPos] = useState<MenuCoords | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const menuReturnFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    setRetryKey(0)
    setDirectRetryMode(false)
    return () => {
      registry.clearInstanceState(item.itemId)
    }
  }, [registry, item.itemId])

  const slotCrash = registry.getSlotCrash(item.widgetId, item.itemId)
  const slotAbdicated = registry.isSlotAbdicated(item.widgetId)
  const slotEntry = registry.getSlotEntry(item.widgetId)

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
    meta?.panelId || (meta?.pluginName && meta.pluginName !== '@local/dsh-my-desktop'),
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
    if (registry.isSlotAbdicated(item.widgetId)) {
      // DSH's SlotCore permanently abdicates a crashed StoredEntry for its registration
      // lifetime; re-mount its component directly inside our per-instance WidgetErrorBoundary.
      setDirectRetryMode(true)
    }
    setRetryKey((k) => k + 1)
  }, [registry, item.widgetId, item.itemId])

  const handleRemove = useCallback((): void => {
    setMenuPos(null)
    onRemove(item.itemId)
  }, [onRemove, item.itemId])

  const settingFields = meta?.settings ?? []
  const hasDeclarativeSettings = settingFields.length > 0 && onUpdateConfig !== undefined

  const openMenuAt = useCallback(
    (clientX: number, clientY: number): void => {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        menuReturnFocusRef.current = document.activeElement
      }
      const menuWidth = hasDeclarativeSettings ? 248 : 224
      const estimatedHeight = Math.min(480, 232 + settingFields.length * 56)
      setMenuPos(clampMenuCoords(clientX, clientY, menuWidth, estimatedHeight))
    },
    [hasDeclarativeSettings, settingFields.length],
  )

  const handleContextMenu = useCallback(
    (event: React.MouseEvent<HTMLDivElement>): void => {
      event.preventDefault()
      event.stopPropagation()
      openMenuAt(event.clientX, event.clientY)
    },
    [openMenuAt],
  )

  const handleMoreButtonClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      event.preventDefault()
      event.stopPropagation()
      const rect = event.currentTarget.getBoundingClientRect()
      const menuWidth = hasDeclarativeSettings ? 240 : 216
      openMenuAt(rect.right - menuWidth, rect.bottom + 6)
    },
    [openMenuAt, hasDeclarativeSettings],
  )

  useEffect(() => {
    if (menuPos === null) return undefined
    const focusTimer = window.setTimeout(() => {
      const first = menuRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')
      first?.focus({ preventScroll: true })
    }, 0)
    const onPointerDownDoc = (event: PointerEvent): void => {
      const target = event.target as Node | null
      if (menuRef.current && target && menuRef.current.contains(target)) return
      setMenuPos(null)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setMenuPos(null)
      }
    }
    const onScroll = (): void => {
      setMenuPos(null)
    }
    document.addEventListener('pointerdown', onPointerDownDoc, true)
    document.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', onScroll)
    window.addEventListener('blur', onScroll)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('pointerdown', onPointerDownDoc, true)
      document.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', onScroll)
      window.removeEventListener('blur', onScroll)
    }
  }, [menuPos])

  useEffect(() => {
    if (menuPos !== null) return undefined
    const target = menuReturnFocusRef.current
    menuReturnFocusRef.current = null
    const activeEl = document.activeElement
    if (
      target &&
      target.isConnected &&
      (!activeEl || activeEl === document.body || menuRef.current?.contains(activeEl))
    ) {
      target.focus({ preventScroll: true })
    }
    return undefined
  }, [menuPos])

  const widgetTitle = meta?.title ?? item.widgetId
  const allowedSizes: readonly WidgetSize[] = meta?.sizes ?? ['2x2']

  // When DSH's inner SlotErrorBoundary caught a throw and abdicated the slot entry
  // (before THIS instance retried), surface our localized crash fallback immediately.
  const externalError =
    !directRetryMode && (slotCrash !== undefined || slotAbdicated)
      ? (slotCrash?.message ?? t('widget.error.title'))
      : null

  const forwardedTranslate: TranslateFn = slotT ?? ((key, params) => t(key as Parameters<MyDesktopTranslateFn>[0], params))

  const renderWidgetBody = (): React.ReactNode => {
    if (directRetryMode && slotEntry && isReactComponentFn(slotEntry.component)) {
      const DirectWidget = slotEntry.component
      return (
        <DirectWidget
          key={`${item.itemId}:${retryKey}`}
          {...standardProps}
          {...ownerProps}
          t={forwardedTranslate}
        />
      )
    }

    if (renderSlot) {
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
                  onRemove={handleRemove}
                  t={t}
                />
              ),
            },
          )}
        </React.Fragment>
      )
    }

    if (slotEntry && isReactComponentFn(slotEntry.component)) {
      const FallbackWidget = slotEntry.component
      return (
        <FallbackWidget
          key={`${item.itemId}:${retryKey}`}
          {...standardProps}
          {...ownerProps}
          t={forwardedTranslate}
        />
      )
    }

    return <MissingWidgetCard widgetId={item.widgetId} onRemove={handleRemove} t={t} />
  }

  return (
    <div
      className={`dsh-lp-widget-card${isDragging ? ' is-dragging' : ''}`}
      data-widget-card="true"
      data-widget-id={item.widgetId}
      data-widget-item-id={item.itemId}
      data-widget-size={item.size}
      data-color-scheme={colorScheme}
      onContextMenu={handleContextMenu}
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
          externalError={externalError}
          onRetry={handleRetry}
          onRemove={handleRemove}
          t={t}
        >
          {renderWidgetBody()}
        </WidgetErrorBoundary>
      </div>

      {menuPos !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="dsh-lp-widget-menu-backdrop"
              data-no-drag="true"
              aria-hidden="true"
              onPointerDown={(event) => {
                event.preventDefault()
                event.stopPropagation()
                setMenuPos(null)
              }}
              onContextMenu={(event) => {
                event.preventDefault()
                event.stopPropagation()
                setMenuPos(null)
              }}
            />
            <div
              ref={menuRef}
              className={`dsh-lp-widget-menu${hasDeclarativeSettings ? ' has-settings' : ''}`}
              role="menu"
              aria-label={widgetTitle}
              data-color-scheme={colorScheme}
              data-no-drag="true"
              style={{ left: `${menuPos.x}px`, top: `${menuPos.y}px` }}
              onPointerDown={(event) => {
                event.stopPropagation()
              }}
            >
              <div className="dsh-lp-widget-menu-section-title">{t('menu.resizeWidget')}</div>
              <div className="dsh-lp-widget-menu-sizes" role="group" aria-label={t('menu.resizeWidget')}>
                {allowedSizes.map((candidate) => {
                  const active = candidate === item.size
                  return (
                    <button
                      key={candidate}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      className={`dsh-lp-widget-size-chip${active ? ' is-active' : ''}`}
                      onClick={() => {
                        setMenuPos(null)
                        if (!active) {
                          onResize(item.itemId, candidate)
                        }
                      }}
                    >
                      <span>{formatSizeLabel(candidate)}</span>
                    </button>
                  )
                })}
              </div>

              {hasDeclarativeSettings && (
                <>
                  <div className="dsh-lp-widget-menu-divider" role="separator" />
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
                </>
              )}

              <div className="dsh-lp-widget-menu-divider" role="separator" />

              {canOpenOwningPlugin && (
                <button
                  type="button"
                  role="menuitem"
                  className="dsh-lp-widget-menu-item"
                  onClick={() => {
                    setMenuPos(null)
                    openApp()
                  }}
                >
                  <span>{t('menu.openOwningPlugin')}</span>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                className="dsh-lp-widget-menu-item is-danger"
                onClick={handleRemove}
              >
                <span>{t('menu.removeWidget')}</span>
              </button>
            </div>
          </>,
          document.body,
        )}
    </div>
  )
}

export const WidgetCard = React.memo(WidgetCardInner)
