/**
 * Glassmorphic desktop widget container (`WidgetCard`).
 *
 * Renders one placed `WidgetDesktopItem` via DSH's `my-desktop.widget` list slot,
 * wraps it in a per-instance `WidgetErrorBoundary` (with crash & retry state
 * strictly isolated by `item.itemId`), forwards `t` on direct retry/fallback
 * mounts, and provides a context menu for resizing, per-widget style options
 * (such as Clock Digital/Analog dial), and removal.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  CLOCK_STYLES,
  MY_DESKTOP_WIDGET_SLOT,
  WIDGET_SIZE_SPANS,
  type ClockStyle,
  type MyDesktopWidgetOwnerProps,
  type ResolvedMyDesktopWidget,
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
import { CLOCK_WIDGET_ID } from './ClockWidget.tsx'
import { WidgetErrorBoundary } from './WidgetErrorBoundary.tsx'
import { resolveClockStyle } from './widget-helpers.ts'
import type { MyDesktopWidgetRegistryHandle } from './widget-registry.ts'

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
  readonly onUpdateConfig?: (
    itemId: string,
    patch: Readonly<Record<string, string | number | boolean | null | undefined>>,
  ) => void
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

  const ownerProps = useMemo<MyDesktopWidgetOwnerProps>(
    () => ({
      itemId: item.itemId,
      size: item.size,
      cols,
      rows,
      colorScheme,
      ...(item.config ? { config: item.config } : {}),
      openApp,
    }),
    [item.itemId, item.size, item.config, cols, rows, colorScheme, openApp],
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

  const isClockWidget = item.widgetId === CLOCK_WIDGET_ID
  const activeClockStyle: ClockStyle = resolveClockStyle(item.config)

  const openMenuAt = useCallback(
    (clientX: number, clientY: number): void => {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
        menuReturnFocusRef.current = document.activeElement
      }
      setMenuPos(clampMenuCoords(clientX, clientY, 224, isClockWidget ? 308 : 240))
    },
    [isClockWidget],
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
      openMenuAt(rect.right - 216, rect.bottom + 6)
    },
    [openMenuAt],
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
              ...(ownerProps.config ? { config: ownerProps.config } : {}),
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
              className="dsh-lp-widget-menu"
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

              {isClockWidget && onUpdateConfig && (
                <>
                  <div className="dsh-lp-widget-menu-divider" role="separator" />
                  <div className="dsh-lp-widget-menu-section-title">{t('widget.clock.styleLabel')}</div>
                  <div
                    className="dsh-lp-widget-menu-sizes"
                    role="group"
                    aria-label={t('widget.clock.styleLabel')}
                  >
                    {CLOCK_STYLES.map((candidate) => {
                      const active = candidate === activeClockStyle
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
                              onUpdateConfig(item.itemId, { clockStyle: candidate })
                            }
                          }}
                        >
                          <span>
                            {candidate === 'analog'
                              ? t('widget.clock.styleAnalog')
                              : t('widget.clock.styleDigital')}
                          </span>
                        </button>
                      )
                    })}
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
