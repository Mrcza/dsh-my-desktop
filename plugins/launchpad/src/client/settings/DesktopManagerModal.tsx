/**
 * Desktop Manager Modal (`DesktopManagerModal`).
 *
 * Allows users to:
 * 1. Restore manually hidden Class A/B apps back onto the desktop with one click.
 * 2. Toggle Class C background/tool plugins onto or off the desktop.
 * 3. Reset the desktop layout back to defaults with safe two-step confirmation.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import type { AppCategory, DiscoveredApp, VisibilityConfig } from '../../shared/types.ts'
import type { LaunchpadLocaleKey, LaunchpadTranslateFn } from '../i18n/index.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'

export interface DesktopManagerModalProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly apps: readonly DiscoveredApp[]
  readonly visibility: VisibilityConfig
  readonly onRestoreApp: (itemId: string) => void
  readonly onToggleBackgroundApp: (itemId: string, shown: boolean) => void
  readonly onResetLayout: () => void
  readonly colorScheme?: 'light' | 'dark'
  readonly t: LaunchpadTranslateFn
}

type ManagerTab = 'hidden' | 'background'

function categoryLabelKey(category: AppCategory): LaunchpadLocaleKey {
  switch (category) {
    case 'A':
      return 'manager.categoryA'
    case 'B':
      return 'manager.categoryB'
    case 'C':
      return 'manager.categoryC'
  }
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
 * Frosted glass modal for managing hidden apps, Class C background plugins, and layout resets.
 */
export function DesktopManagerModal({
  open,
  onClose,
  apps,
  visibility,
  onRestoreApp,
  onToggleBackgroundApp,
  onResetLayout,
  colorScheme = 'dark',
  t,
}: DesktopManagerModalProps): React.ReactElement | null {
  const [activeTab, setActiveTab] = useState<ManagerTab>('hidden')
  const [confirmingReset, setConfirmingReset] = useState(false)
  const modalRef = useRef<HTMLDivElement | null>(null)
  useFocusTrap(open, modalRef)

  useEffect(() => {
    if (!open) {
      setConfirmingReset(false)
      return undefined
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (confirmingReset) {
          setConfirmingReset(false)
        } else {
          onClose()
        }
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, confirmingReset, onClose])

  const hiddenApps = useMemo(() => {
    const hiddenSet = new Set(visibility.hiddenIds)
    return apps.filter((app) => app.category !== 'C' && hiddenSet.has(app.itemId))
  }, [apps, visibility.hiddenIds])

  const backgroundApps = useMemo(
    () => apps.filter((app) => app.category === 'C'),
    [apps],
  )

  const shownBgSet = useMemo(
    () => new Set(visibility.shownBackgroundIds),
    [visibility.shownBackgroundIds],
  )

  if (!open) return null

  return (
    <div
      className="dsh-lp-modal-backdrop"
      role="presentation"
      data-color-scheme={colorScheme}
      onClick={onClose}
    >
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
          <div className="dsh-lp-segmented" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'hidden'}
              className={`dsh-lp-segmented-btn${activeTab === 'hidden' ? ' is-active' : ''}`}
              onClick={() => {
                setActiveTab('hidden')
              }}
            >
              <span>{t('manager.hiddenTab')}</span>
              {hiddenApps.length > 0 && (
                <span className="dsh-lp-tab-count">{hiddenApps.length}</span>
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'background'}
              className={`dsh-lp-segmented-btn${activeTab === 'background' ? ' is-active' : ''}`}
              onClick={() => {
                setActiveTab('background')
              }}
            >
              <span>{t('manager.backgroundTab')}</span>
              {backgroundApps.length > 0 && (
                <span className="dsh-lp-tab-count">{backgroundApps.length}</span>
              )}
            </button>
          </div>

          <div className="dsh-lp-manager-list" role="tabpanel">
            {activeTab === 'hidden' ? (
              hiddenApps.length === 0 ? (
                <div className="dsh-lp-manager-empty">{t('manager.hiddenEmpty')}</div>
              ) : (
                hiddenApps.map((app) => (
                  <div key={app.itemId} className="dsh-lp-manager-row">
                    <AppMiniAvatar app={app} />
                    <div className="dsh-lp-manager-row-info">
                      <div className="dsh-lp-manager-row-title">{app.title}</div>
                      <div className="dsh-lp-manager-row-meta">
                        <span className="dsh-lp-cat-badge">{t(categoryLabelKey(app.category))}</span>
                        {app.packageName && <span>{app.packageName}</span>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                      onClick={() => {
                        onRestoreApp(app.itemId)
                      }}
                    >
                      {t('manager.restoreApp')}
                    </button>
                  </div>
                ))
              )
            ) : backgroundApps.length === 0 ? (
              <div className="dsh-lp-manager-empty">{t('manager.backgroundEmpty')}</div>
            ) : (
              backgroundApps.map((app) => {
                const shown = shownBgSet.has(app.itemId)
                return (
                  <div key={app.itemId} className="dsh-lp-manager-row">
                    <AppMiniAvatar app={app} />
                    <div className="dsh-lp-manager-row-info">
                      <div className="dsh-lp-manager-row-title">{app.title}</div>
                      <div className="dsh-lp-manager-row-meta">
                        <span className="dsh-lp-cat-badge">{t(categoryLabelKey(app.category))}</span>
                        <span>{app.description ?? app.packageName ?? app.itemId}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={shown}
                      aria-label={`${t('manager.showOnDesktop')}: ${app.title}`}
                      className={`dsh-lp-switch${shown ? ' is-on' : ''}`}
                      onClick={() => {
                        onToggleBackgroundApp(app.itemId, !shown)
                      }}
                    >
                      <span className="dsh-lp-switch-thumb" />
                    </button>
                  </div>
                )
              })
            )}
          </div>

          <section className="dsh-lp-manager-reset">
            {!confirmingReset ? (
              <div className="dsh-lp-manager-reset-row">
                <div className="dsh-lp-manager-reset-copy">
                  <div className="dsh-lp-manager-reset-title">{t('manager.resetSectionTitle')}</div>
                  <div className="dsh-lp-manager-reset-desc">{t('manager.resetSectionDesc')}</div>
                </div>
                <button
                  type="button"
                  className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
                  onClick={() => {
                    setConfirmingReset(true)
                  }}
                >
                  {t('manager.resetButton')}
                </button>
              </div>
            ) : (
              <div className="dsh-lp-manager-confirm" role="alert">
                <div className="dsh-lp-manager-reset-title">{t('manager.resetConfirmTitle')}</div>
                <div className="dsh-lp-manager-reset-desc">{t('manager.resetConfirmBody')}</div>
                <div className="dsh-lp-manager-confirm-actions">
                  <button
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
    </div>
  )
}
