/**
 * Desktop Manager Modal (`DesktopManagerModal`).
 *
 * Organizes discovered plugins into two source tabs:
 * 1. System plugins (built-in / DSH installation plugins).
 * 2. Marketplace plugins (including locally built plugins).
 *
 * Each tab provides a top "Show all on desktop" toggle separated by a thin
 * horizontal rule from the individual plugin toggles below. Disabled plugins
 * are listed at the bottom in gray, never shown on the desktop, and clicking
 * their toggle displays a prompt instructing the user to enable them in Plugin
 * Settings first.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isAppVisible } from '../../shared/plugin-merge.ts'
import type {
  AppCategory,
  DiscoveredApp,
  GlassStylePreset,
  LayoutRecoveryState,
  PluginSourceKind,
  VisibilityConfig,
} from '../../shared/types.ts'
import type { MyDesktopLocaleKey, MyDesktopTranslateFn } from '../i18n/index.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import { useEscapeLayer } from '../a11y/useEscapeLayer.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'

export interface DesktopManagerModalProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly apps: readonly DiscoveredApp[]
  readonly visibility: VisibilityConfig
  readonly autoAlign: boolean
  readonly layoutRecovery?: LayoutRecoveryState | null
  readonly missingWidgetCount?: number
  readonly onSetAppsVisible: (apps: readonly DiscoveredApp[], shown: boolean) => void
  readonly onSetAutoAlign: (enabled: boolean) => void
  readonly onPruneMissingWidgets?: () => void
  readonly onResetLayout: () => void
  readonly colorScheme?: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  readonly t: MyDesktopTranslateFn
}

type ManagerTab = PluginSourceKind

const DISABLED_NOTICE_MS = 3200

function categoryLabelKey(category: AppCategory): MyDesktopLocaleKey {
  switch (category) {
    case 'A':
      return 'manager.categoryA'
    case 'B':
      return 'manager.categoryB'
    case 'C':
      return 'manager.categoryC'
  }
}

function sortEnabledFirst(list: readonly DiscoveredApp[]): DiscoveredApp[] {
  return [...list].sort((a, b) => {
    if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
    return 0
  })
}

function monogramOf(title: string): string {
  const clean = title.trim()
  if (clean.length === 0) return '?'
  return Array.from(clean)[0]?.toUpperCase() ?? '?'
}

function AppMiniAvatar({ app }: { readonly app: DiscoveredApp }): React.ReactElement {
  const [imgFailed, setImgFailed] = useState(false)
  if (app.iconUrl && !imgFailed) {
    return (
      <span className="dsh-lp-manager-avatar">
        <img
          src={app.iconUrl}
          alt=""
          onError={() => {
            setImgFailed(true)
          }}
        />
      </span>
    )
  }
  return (
    <span className="dsh-lp-manager-avatar is-monogram" aria-hidden="true">
      {monogramOf(app.title)}
    </span>
  )
}

/**
 * Frosted glass modal for managing system and marketplace/local plugin
 * visibility on the desktop, plus layout resets.
 */
export function DesktopManagerModal({
  open,
  onClose,
  apps,
  visibility,
  autoAlign,
  layoutRecovery = null,
  missingWidgetCount = 0,
  onSetAppsVisible,
  onSetAutoAlign,
  onPruneMissingWidgets,
  onResetLayout,
  colorScheme = 'dark',
  glassStyle = 'balanced',
  t,
}: DesktopManagerModalProps): React.ReactElement | null {
  const [activeTab, setActiveTab] = useState<ManagerTab>('system')
  const isLayoutRecovery = layoutRecovery !== null
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [disabledNotice, setDisabledNotice] = useState<string | null>(null)
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const modalRef = useRef<HTMLDivElement | null>(null)
  const resetBtnRef = useRef<HTMLButtonElement | null>(null)
  const resetCancelBtnRef = useRef<HTMLButtonElement | null>(null)
  const prevConfirmingResetRef = useRef(false)
  useFocusTrap(open, modalRef)

  useEffect(() => {
    const isConfirming = open && confirmingReset
    const wasConfirming = prevConfirmingResetRef.current
    prevConfirmingResetRef.current = isConfirming
    if (isConfirming && !wasConfirming) {
      resetCancelBtnRef.current?.focus({ preventScroll: true })
    } else if (!isConfirming && wasConfirming && open) {
      resetBtnRef.current?.focus({ preventScroll: true })
    }
  }, [open, confirmingReset])

  const clearDisabledNotice = useCallback((): void => {
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current)
      noticeTimerRef.current = null
    }
    setDisabledNotice(null)
  }, [])

  const showDisabledPluginNotice = useCallback((): void => {
    if (noticeTimerRef.current !== null) {
      clearTimeout(noticeTimerRef.current)
    }
    setDisabledNotice(t('manager.disabledPluginNotice'))
    noticeTimerRef.current = setTimeout(() => {
      noticeTimerRef.current = null
      setDisabledNotice(null)
    }, DISABLED_NOTICE_MS)
  }, [t])

  useEffect(() => {
    if (!open) {
      setConfirmingReset(false)
      clearDisabledNotice()
    }
  }, [open, clearDisabledNotice])

  useEscapeLayer(open, () => {
    if (confirmingReset) {
      setConfirmingReset(false)
    } else {
      onClose()
    }
  })

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current)
        noticeTimerRef.current = null
      }
    }
  }, [])

  const systemApps = useMemo(
    () => sortEnabledFirst(apps.filter((app) => app.source === 'system')),
    [apps],
  )

  const marketplaceApps = useMemo(
    () => sortEnabledFirst(apps.filter((app) => app.source === 'marketplace')),
    [apps],
  )

  const currentApps = activeTab === 'system' ? systemApps : marketplaceApps

  const enabledApps = useMemo(
    () => currentApps.filter((app) => app.enabled),
    [currentApps],
  )

  const shownCount = useMemo(
    () => enabledApps.reduce((count, app) => count + (isAppVisible(app, visibility) ? 1 : 0), 0),
    [enabledApps, visibility],
  )

  const allShown = enabledApps.length > 0 && shownCount === enabledApps.length

  if (!open || typeof document === 'undefined') return null

  return createPortal(
    <div
      className="dsh-lp-modal-backdrop"
      role="presentation"
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      {disabledNotice !== null && (
        <div
          className="dsh-lp-manager-toast"
          role="status"
          aria-live="polite"
          onClick={(event) => {
            event.stopPropagation()
          }}
        >
          <span className="dsh-lp-manager-toast-text">{disabledNotice}</span>
          <button
            type="button"
            className="dsh-lp-toast-dismiss"
            aria-label={t('toast.dismiss')}
            onClick={clearDisabledNotice}
          >
            ×
          </button>
        </div>
      )}

      <div
        ref={modalRef}
        className="dsh-lp-modal dsh-lp-manager-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t('manager.title')}
        onClick={(event) => {
          event.stopPropagation()
        }}
      >
        <header className="dsh-lp-modal-header">
          <div className="dsh-lp-drawer-title-group">
            <h2 className="dsh-lp-drawer-title">{t('manager.title')}</h2>
            <p className="dsh-lp-drawer-subtitle">{t('manager.subtitle')}</p>
          </div>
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
        </header>

        <div className="dsh-lp-manager-body">
          <div
            className="dsh-lp-segmented"
            role="tablist"
            aria-label={t('manager.title')}
            onKeyDown={(event) => {
              handleRovingSelectionKeyDown(event, {
                currentIndex: activeTab === 'system' ? 0 : 1,
                count: 2,
                itemSelector: '[role="tab"]',
                orientation: 'horizontal',
                onSelectIndex: (nextIndex) => {
                  setActiveTab(nextIndex === 0 ? 'system' : 'marketplace')
                },
              })
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'system'}
              tabIndex={activeTab === 'system' ? 0 : -1}
              className={`dsh-lp-segmented-btn${activeTab === 'system' ? ' is-active' : ''}`}
              onClick={() => {
                setActiveTab('system')
              }}
            >
              <span>{t('manager.systemTab')}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'marketplace'}
              tabIndex={activeTab === 'marketplace' ? 0 : -1}
              className={`dsh-lp-segmented-btn${activeTab === 'marketplace' ? ' is-active' : ''}`}
              onClick={() => {
                setActiveTab('marketplace')
              }}
            >
              <span>{t('manager.marketplaceTab')}</span>
            </button>
          </div>

          <div className="dsh-lp-manager-panel" role="tabpanel">
            {currentApps.length === 0 ? (
              <div className="dsh-lp-manager-empty">
                {activeTab === 'system'
                  ? t('manager.systemEmpty')
                  : t('manager.marketplaceEmpty')}
              </div>
            ) : (
              <>
                <div className="dsh-lp-manager-show-all">
                  <div className="dsh-lp-manager-show-all-copy">
                    <div className="dsh-lp-manager-show-all-title">
                      {t('manager.showAllOnDesktop')}
                    </div>
                    <div className="dsh-lp-manager-show-all-meta">
                      {t('manager.shownCount', {
                        shown: shownCount,
                        total: enabledApps.length,
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={allShown}
                    aria-label={t('manager.showAllOnDesktop')}
                    className={`dsh-lp-switch${allShown ? ' is-on' : ''}${enabledApps.length === 0 ? ' is-disabled' : ''}`}
                    onClick={() => {
                      if (enabledApps.length === 0) {
                        showDisabledPluginNotice()
                        return
                      }
                      onSetAppsVisible(enabledApps, !allShown)
                    }}
                  >
                    <span className="dsh-lp-switch-thumb" />
                  </button>
                </div>

                <div className="dsh-lp-manager-divider" role="separator" />

                <div className="dsh-lp-manager-list">
                  {currentApps.map((app) => {
                    const isDisabled = !app.enabled
                    const shown = !isDisabled && isAppVisible(app, visibility)
                    return (
                      <div
                        key={app.itemId}
                        className={`dsh-lp-manager-row${isDisabled ? ' is-disabled' : ''}`}
                      >
                        <AppMiniAvatar app={app} />
                        <div className="dsh-lp-manager-row-info">
                          <div className="dsh-lp-manager-row-title">{app.title}</div>
                          <div className="dsh-lp-manager-row-meta">
                            {isDisabled && (
                              <span className="dsh-lp-cat-badge is-disabled">
                                {t('manager.disabledBadge')}
                              </span>
                            )}
                            <span className="dsh-lp-cat-badge">
                              {t(categoryLabelKey(app.category))}
                            </span>
                            <span>{app.description ?? app.packageName ?? app.itemId}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={shown}
                          aria-disabled={isDisabled || undefined}
                          aria-label={`${t('manager.showOnDesktop')}: ${app.title}`}
                          className={`dsh-lp-switch${shown ? ' is-on' : ''}${isDisabled ? ' is-disabled' : ''}`}
                          onClick={() => {
                            if (isDisabled) {
                              showDisabledPluginNotice()
                              return
                            }
                            onSetAppsVisible([app], !shown)
                          }}
                        >
                          <span className="dsh-lp-switch-thumb" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>

          <section className="dsh-lp-manager-reset">
            {!confirmingReset ? (
              <>
                <div className="dsh-lp-manager-reset-row">
                  <div className="dsh-lp-manager-reset-copy">
                    <div className="dsh-lp-manager-reset-title">{t('manager.compactSectionTitle')}</div>
                    <div className="dsh-lp-manager-reset-desc">{t('manager.compactSectionDesc')}</div>
                    {isLayoutRecovery && (
                      <div className="dsh-lp-inline-notice is-warn" role="status">
                        <span>{t('settings.layoutRecoveryHint')}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoAlign}
                    aria-disabled={isLayoutRecovery || undefined}
                    disabled={isLayoutRecovery}
                    aria-label={t('manager.compactSectionTitle')}
                    className={`dsh-lp-switch${autoAlign ? ' is-on' : ''}${isLayoutRecovery ? ' is-disabled' : ''}`}
                    onClick={() => {
                      if (isLayoutRecovery) return
                      onSetAutoAlign(!autoAlign)
                    }}
                  >
                    <span className="dsh-lp-switch-thumb" />
                  </button>
                </div>
                {onPruneMissingWidgets && (
                  <div className="dsh-lp-manager-reset-row">
                    <div className="dsh-lp-manager-reset-copy">
                      <div className="dsh-lp-manager-reset-title">{t('manager.pruneWidgetsTitle')}</div>
                      <div className="dsh-lp-manager-reset-desc">
                        {missingWidgetCount > 0
                          ? t('manager.pruneWidgetsDescWithCount', { count: missingWidgetCount })
                          : t('manager.pruneWidgetsDescEmpty')}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
                      disabled={missingWidgetCount === 0}
                      onClick={() => {
                        onPruneMissingWidgets()
                      }}
                    >
                      {t('manager.pruneWidgetsButton')}
                    </button>
                  </div>
                )}
                <div className="dsh-lp-manager-reset-row">
                  <div className="dsh-lp-manager-reset-copy">
                    <div className="dsh-lp-manager-reset-title">{t('manager.resetSectionTitle')}</div>
                    <div className="dsh-lp-manager-reset-desc">{t('manager.resetSectionDesc')}</div>
                  </div>
                  <button
                    ref={resetBtnRef}
                    type="button"
                    className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
                    onClick={() => {
                      setConfirmingReset(true)
                    }}
                  >
                    {t('manager.resetButton')}
                  </button>
                </div>
              </>
            ) : (
              <div className="dsh-lp-manager-confirm" role="alert">
                <div className="dsh-lp-manager-reset-title">{t('manager.resetConfirmTitle')}</div>
                <div className="dsh-lp-manager-reset-desc">{t('manager.resetConfirmBody')}</div>
                <div className="dsh-lp-manager-confirm-actions">
                  <button
                    ref={resetCancelBtnRef}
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
                      onClose()
                    }}
                  >
                    {t('manager.resetConfirmAction')}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  )
}
