/**
 * Sleek glass Widget Gallery Drawer (`WidgetGalleryDrawer`).
 *
 * Discovers all registered `my-desktop.widget` entries (both explicit
 * `myDesktopWidgets.registerMeta` and fallback slot registrations), groups them
 * by plugin, renders proportional visual size badges for every declared size
 * (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`), and adds widgets to the active
 * desktop page in one click.
 */
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  WIDGET_SIZE_SPANS,
  type ResolvedMyDesktopWidget,
  type WidgetSize,
} from '../../shared/types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import type { MyDesktopWidgetRegistryHandle } from './widget-registry.ts'

export interface WidgetGalleryDrawerProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly registry: MyDesktopWidgetRegistryHandle
  readonly onAddWidget: (widgetId: string, size: WidgetSize, title: string) => void
  readonly colorScheme?: 'light' | 'dark'
  readonly t: MyDesktopTranslateFn
}

interface WidgetGroup {
  readonly key: string
  readonly label: string
  readonly builtin: boolean
  readonly widgets: readonly ResolvedMyDesktopWidget[]
}

/**
 * Miniature proportional 4×3 grid glyph illustrating a widget's footprint.
 */
function SizeGridBadge({ size }: { readonly size: WidgetSize }): React.ReactElement {
  const { cols, rows } = WIDGET_SIZE_SPANS[size]
  const totalCols = 4
  const totalRows = 3
  const cells: React.ReactElement[] = []
  for (let r = 0; r < totalRows; r += 1) {
    for (let c = 0; c < totalCols; c += 1) {
      const filled = c < cols && r < rows
      cells.push(
        <span
          key={`${c}-${r}`}
          className={`dsh-lp-size-grid-cell${filled ? ' is-filled' : ''}`}
        />,
      )
    }
  }
  return (
    <span className="dsh-lp-size-grid-badge" aria-hidden="true">
      {cells}
    </span>
  )
}

function formatSizeText(size: WidgetSize): string {
  const span = WIDGET_SIZE_SPANS[size]
  return `${span.cols}×${span.rows}`
}

function isBuiltinWidget(widget: ResolvedMyDesktopWidget): boolean {
  return widget.pluginName === '@local/dsh-my-desktop' || widget.id.startsWith('my-desktop:')
}

function formatPluginGroupLabel(pluginName: string | undefined, fallback: string): string {
  if (!pluginName) return fallback
  const stripped = pluginName.replace(/^@[^/]+\//u, '').replace(/^dsh-/u, '')
  return stripped || pluginName
}

/**
 * Frosted glass drawer for browsing and placing desktop widgets.
 */
export function WidgetGalleryDrawer({
  open,
  onClose,
  registry,
  onAddWidget,
  colorScheme = 'dark',
  t,
}: WidgetGalleryDrawerProps): React.ReactElement | null {
  const widgets = useSyncExternalStore(
    (listener) => registry.subscribe(listener),
    () => registry.getSnapshot(),
    () => registry.getSnapshot(),
  )

  const [selectedSizeByWidget, setSelectedSizeByWidget] = useState<Readonly<Record<string, WidgetSize>>>({})
  const drawerRef = useRef<HTMLElement | null>(null)
  useFocusTrap(open, drawerRef)

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, onClose])

  const groups = useMemo<readonly WidgetGroup[]>(() => {
    const builtinList: ResolvedMyDesktopWidget[] = []
    const byPlugin = new Map<string, ResolvedMyDesktopWidget[]>()

    for (const widget of widgets) {
      if (isBuiltinWidget(widget)) {
        builtinList.push(widget)
      } else {
        const key = widget.pluginName ?? '__third_party__'
        const bucket = byPlugin.get(key)
        if (bucket) {
          bucket.push(widget)
        } else {
          byPlugin.set(key, [widget])
        }
      }
    }

    const result: WidgetGroup[] = []
    if (builtinList.length > 0) {
      result.push({
        key: 'builtin',
        label: t('widget.gallery.builtinGroup'),
        builtin: true,
        widgets: builtinList,
      })
    }

    for (const [pluginKey, items] of byPlugin.entries()) {
      result.push({
        key: pluginKey,
        label:
          pluginKey === '__third_party__'
            ? t('widget.gallery.thirdPartyGroup')
            : formatPluginGroupLabel(pluginKey, t('widget.gallery.thirdPartyGroup')),
        builtin: false,
        widgets: items,
      })
    }

    return result
  }, [widgets, t])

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
        className="dsh-lp-drawer dsh-lp-widget-gallery"
        role="dialog"
        aria-modal="true"
        aria-label={t('widget.gallery.title')}
        onClick={(event) => {
          event.stopPropagation()
        }}
      >
        <header className="dsh-lp-drawer-header">
          <div className="dsh-lp-drawer-title-group">
            <h2 className="dsh-lp-drawer-title">{t('widget.gallery.title')}</h2>
            <p className="dsh-lp-drawer-subtitle">{t('widget.gallery.subtitle')}</p>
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

        <div className="dsh-lp-drawer-body">
          {groups.length === 0 ? (
            <div className="dsh-lp-gallery-empty">{t('widget.gallery.empty')}</div>
          ) : (
            groups.map((group) => (
              <section key={group.key} className="dsh-lp-gallery-group">
                <h3 className="dsh-lp-gallery-group-title">
                  <span>{group.label}</span>
                  <span className="dsh-lp-gallery-group-count">{group.widgets.length}</span>
                </h3>
                <div className="dsh-lp-gallery-cards">
                  {group.widgets.map((widget) => {
                    const chosen = selectedSizeByWidget[widget.id]
                    const activeSize =
                      chosen !== undefined && widget.sizes.includes(chosen)
                        ? chosen
                        : widget.defaultSize

                    return (
                      <article key={widget.id} className="dsh-lp-gallery-card">
                        <div className="dsh-lp-gallery-card-head">
                          <div className="dsh-lp-gallery-card-meta">
                            <div className="dsh-lp-gallery-card-title">{widget.title}</div>
                            {widget.description && (
                              <p className="dsh-lp-gallery-card-desc">{widget.description}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
                            onClick={() => {
                              onAddWidget(widget.id, activeSize, widget.title)
                              onClose()
                            }}
                          >
                            + {t('widget.gallery.add')}
                          </button>
                        </div>

                        <div
                          className="dsh-lp-gallery-sizes"
                          role="radiogroup"
                          aria-label={t('menu.resizeWidget')}
                        >
                          {widget.sizes.map((size) => {
                            const selected = size === activeSize
                            return (
                              <button
                                key={size}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                className={`dsh-lp-gallery-size-chip${selected ? ' is-selected' : ''}`}
                                onClick={() => {
                                  setSelectedSizeByWidget((prev) => ({
                                    ...prev,
                                    [widget.id]: size,
                                  }))
                                }}
                              >
                                <SizeGridBadge size={size} />
                                <span className="dsh-lp-gallery-size-text">{formatSizeText(size)}</span>
                              </button>
                            )
                          })}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </aside>
    </div>
  )
}
