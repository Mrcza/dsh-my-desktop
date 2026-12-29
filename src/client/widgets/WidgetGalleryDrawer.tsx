/**
 * Sleek glass Live Visual Preview Widget Gallery Drawer (`WidgetGalleryDrawer`).
 *
 * Mounts via `createPortal(..., document.body)` so `.dsh-lp-root`'s
 * `isolation: isolate` never clips it, dismisses cleanly on backdrop
 * `onPointerDown` (`target === currentTarget`), supports full keyboard
 * ArrowLeft / ArrowRight navigation across size chips, renders a proportionally
 * scaled, safely isolated live visual preview of every widget (`isPreview: true`),
 * and automatically builds Apple-styled controls for any widget declaring
 * Protocol v2 `settings`.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  WIDGET_SIZE_SPANS,
  type DiscoveredApp,
  type GlassStylePreset,
  type IconStylePreset,
  type MyDesktopWidgetOwnerProps,
  type ResolvedMyDesktopWidget,
  type ResolvedWidgetSettingField,
  type WidgetConfigMap,
  type WidgetConfigValue,
  type WidgetSize,
} from '../../shared/types.ts'
import type { IconGlassTone } from '../../shared/background.ts'
import type { DshGlobalStandardProps, RenderSlotFn, TranslateFn } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { buildDrawerBackdropStyle } from '../a11y/drawer-clearance.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import { useDrawerTopClearance } from '../a11y/useDrawerTopClearance.ts'
import { useEscapeLayer } from '../a11y/useEscapeLayer.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { sanitizePluginIconUrl } from '../discovery/useDiscoveredApps.ts'
import { computeWidgetPreviewGeometry, isValidReactElementType } from './widget-helpers.ts'
import {
  BUILTIN_WIDGET_PLUGIN_NAME,
  RESERVED_BUILTIN_WIDGET_PREFIX,
  parseWidgetNumberDraft,
  resolveWidgetConfig,
  type MyDesktopWidgetRegistryHandle,
} from './widget-registry.ts'

export interface WidgetGalleryDrawerProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly registry: MyDesktopWidgetRegistryHandle
  readonly discoveredApps?: readonly DiscoveredApp[]
  readonly onAddWidget: (
    widgetId: string,
    size: WidgetSize,
    title: string,
    config?: WidgetConfigMap,
  ) => void
  readonly renderSlot?: RenderSlotFn
  readonly standardProps?: DshGlobalStandardProps
  readonly slotT?: TranslateFn
  readonly colorScheme?: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconGlassTone?: IconGlassTone
  readonly t: MyDesktopTranslateFn
}

interface WidgetGroup {
  readonly key: string
  readonly label: string
  readonly iconUrl?: string
  readonly builtin: boolean
  readonly widgets: readonly ResolvedMyDesktopWidget[]
}

const NOOP = (): void => {}

interface PreviewBoundaryProps {
  readonly resetKey: string
  readonly fallbackLabel: string
  readonly children: React.ReactNode
}

interface PreviewBoundaryState {
  readonly hasError: boolean
}

class PreviewErrorBoundary extends React.Component<PreviewBoundaryProps, PreviewBoundaryState> {
  override state: PreviewBoundaryState = { hasError: false }

  static getDerivedStateFromError(): PreviewBoundaryState {
    return { hasError: true }
  }

  override componentDidUpdate(prevProps: PreviewBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="dsh-lp-gallery-preview-fallback" data-my-desktop-preview-error="true">
          <span>{this.props.fallbackLabel}</span>
        </div>
      )
    }
    return this.props.children
  }
}

interface GalleryDrawerBoundaryProps {
  readonly resetKey: boolean
  readonly fallbackLabel: string
  readonly children: React.ReactNode
}

interface GalleryDrawerBoundaryState {
  readonly hasError: boolean
}

/**
 * Drawer-level ErrorBoundary so malformed third-party metadata or unexpected
 * gallery render errors NEVER bubble up to abdicate MyDesktop's `main` slot.
 */
class GalleryDrawerErrorBoundary extends React.Component<
  GalleryDrawerBoundaryProps,
  GalleryDrawerBoundaryState
> {
  override state: GalleryDrawerBoundaryState = { hasError: false }

  static getDerivedStateFromError(): GalleryDrawerBoundaryState {
    return { hasError: true }
  }

  override componentDidCatch(error: unknown): void {
    console.error('[dsh-my-desktop] widget gallery drawer error:', error)
  }

  override componentDidUpdate(prevProps: GalleryDrawerBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false })
    }
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="dsh-lp-gallery-empty" role="alert" data-my-desktop-gallery-error="true">
          {this.props.fallbackLabel}
        </div>
      )
    }
    return this.props.children
  }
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
  return (
    widget.pluginName === BUILTIN_WIDGET_PLUGIN_NAME &&
    widget.id.startsWith(RESERVED_BUILTIN_WIDGET_PREFIX)
  )
}

function formatPluginGroupLabel(pluginName: unknown, fallback: string): string {
  if (typeof pluginName !== 'string' || pluginName.trim().length === 0) return fallback
  const stripped = pluginName.trim().replace(/^@[^/]+\//u, '').replace(/^dsh-/u, '')
  return stripped || pluginName.trim()
}

function serializeConfigKey(config: WidgetConfigMap | undefined): string {
  if (!config) return ''
  const entries = Object.entries(config).sort(([a], [b]) => a.localeCompare(b))
  return entries.map(([k, v]) => `${k}=${String(v)}`).join('&')
}

/**
 * Local-draft number input for Widget Gallery settings so typing multi-digit
 * values never clamps mid-keystroke; commits when in-range or on blur/Enter.
 */
function GalleryNumberSettingRow({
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
    <label className="dsh-lp-gallery-setting-row">
      <span className="dsh-lp-gallery-setting-label">{field.label}</span>
      <span className="dsh-lp-gallery-number-wrap">
        <input
          type="number"
          className="dsh-lp-gallery-input is-number"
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
        {field.unit && <span className="dsh-lp-gallery-input-unit">{field.unit}</span>}
      </span>
    </label>
  )
}

/**
 * Generic Protocol v2 declarative setting control rendered in the Widget Gallery.
 */
function GallerySettingFieldRow({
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
      const currentIndex = Math.max(
        0,
        field.options.findIndex((opt) => opt.value === current),
      )
      return (
        <div className="dsh-lp-gallery-setting-block">
          <div className="dsh-lp-gallery-setting-label">{field.label}</div>
          <div
            className="dsh-lp-gallery-style-row"
            role="radiogroup"
            aria-label={field.label}
            onKeyDown={(event) => {
              handleRovingSelectionKeyDown(event, {
                currentIndex,
                count: field.options.length,
                itemSelector: '[role="radio"]',
                orientation: 'horizontal',
                onSelectIndex: (nextIndex) => {
                  const nextOpt = field.options[nextIndex]
                  if (nextOpt) onChange(nextOpt.value)
                },
              })
            }}
          >
            {field.options.map((opt, idx) => {
              const active = opt.value === current
              const isTabStop = active || (currentIndex === 0 && idx === 0)
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={isTabStop ? 0 : -1}
                  className={`dsh-lp-gallery-style-pill${active ? ' is-selected' : ''}`}
                  onClick={() => {
                    onChange(opt.value)
                  }}
                >
                  {opt.label}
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
        <label className="dsh-lp-gallery-setting-row">
          <span className="dsh-lp-gallery-setting-label">{field.label}</span>
          <select
            className="dsh-lp-gallery-select"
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
        <div className="dsh-lp-gallery-setting-row">
          <span className="dsh-lp-gallery-setting-label">{field.label}</span>
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={field.label}
            className={`dsh-lp-gallery-switch${checked ? ' is-checked' : ''}`}
            onClick={() => {
              onChange(!checked)
            }}
          >
            <span className="dsh-lp-gallery-switch-thumb" aria-hidden="true" />
          </button>
        </div>
      )
    }

    case 'number': {
      const current = typeof value === 'number' && Number.isFinite(value) ? value : field.defaultValue
      return (
        <GalleryNumberSettingRow
          field={field}
          current={current}
          onCommit={onChange}
        />
      )
    }

    case 'text': {
      const current = typeof value === 'string' ? value : field.defaultValue
      return (
        <label className="dsh-lp-gallery-setting-row is-text">
          <span className="dsh-lp-gallery-setting-label">{field.label}</span>
          <input
            type="text"
            className="dsh-lp-gallery-input"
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
 * Proportionally scaled, non-interactive live visual preview of a widget inside
 * the Widget Gallery card.
 */
function WidgetLivePreviewStage({
  widget,
  size,
  config,
  colorScheme,
  glassStyle,
  iconStyle,
  iconGlassTone,
  registry,
  standardProps,
  forwardedTranslate,
  t,
}: {
  readonly widget: ResolvedMyDesktopWidget
  readonly size: WidgetSize
  readonly config?: WidgetConfigMap
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconGlassTone?: IconGlassTone
  readonly registry: MyDesktopWidgetRegistryHandle
  readonly standardProps?: DshGlobalStandardProps
  readonly forwardedTranslate: TranslateFn
  readonly t: MyDesktopTranslateFn
}): React.ReactElement {
  const geom = computeWidgetPreviewGeometry(size, 352, 168)
  const resetKey = `${widget.id}:${size}:${serializeConfigKey(config)}`
  const previewOwnerProps: MyDesktopWidgetOwnerProps = {
    itemId: `preview:${widget.id}`,
    size,
    cols: geom.cols,
    rows: geom.rows,
    colorScheme,
    isPreview: true,
    ...(config ? { config } : {}),
    openApp: NOOP,
  }
  const fallbackView = (
    <div className="dsh-lp-gallery-preview-fallback">
      <span>{widget.title}</span>
    </div>
  )

  // Render the widget component directly inside our isolated PreviewErrorBoundary
  // instead of going through DSH's shared `renderSlot`. A throw in preview mode
  // (`isPreview: true`, no `updateConfig`) MUST NOT abdicate the shared slot entry
  // or write into global/desktop crash state.
  const slotEntry = registry.getSlotEntry(widget.id)
  const PreviewComp =
    slotEntry && isValidReactElementType(slotEntry.component)
      ? (slotEntry.component as React.ElementType)
      : null
  const previewNode: React.ReactNode = PreviewComp
    ? React.createElement(PreviewComp, {
        ...standardProps,
        ...previewOwnerProps,
        t: forwardedTranslate,
      })
    : fallbackView

  return (
    <div
      className="dsh-lp-gallery-preview-stage"
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      data-icon-style={iconStyle}
      data-icon-glass-tone={iconGlassTone}
      aria-label={t('widget.gallery.previewAria', {
        title: widget.title,
        size: formatSizeText(size),
      })}
    >
      <div
        className="dsh-lp-gallery-preview-viewport"
        style={{
          width: `${geom.scaledWidth}px`,
          height: `${geom.scaledHeight}px`,
        }}
        aria-hidden="true"
        inert
      >
        <div
          className="dsh-lp-gallery-preview-scaler"
          style={{
            width: `${geom.naturalWidth}px`,
            height: `${geom.naturalHeight}px`,
            transform: `scale(${geom.scale})`,
          }}
        >
          <div
            className="dsh-lp-widget-card dsh-lp-gallery-preview-card"
            data-widget-size={size}
            data-widget-cols={geom.cols}
            data-widget-rows={geom.rows}
            data-color-scheme={colorScheme}
            data-glass-style={glassStyle}
            data-icon-style={iconStyle}
            data-icon-glass-tone={iconGlassTone}
          >
            <div className="dsh-lp-widget-inner">
              <PreviewErrorBoundary
                resetKey={resetKey}
                fallbackLabel={t('widget.gallery.previewFallback')}
              >
                {previewNode}
              </PreviewErrorBoundary>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Frosted glass drawer for browsing live widget previews, configuring
 * declarative widget settings, and placing widgets onto the desktop.
 */
export function WidgetGalleryDrawer({
  open,
  onClose,
  registry,
  discoveredApps,
  onAddWidget,
  standardProps,
  slotT,
  colorScheme = 'dark',
  glassStyle = 'balanced',
  iconStyle,
  iconGlassTone,
  t,
}: WidgetGalleryDrawerProps): React.ReactElement | null {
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

  const [selectedSizeByWidget, setSelectedSizeByWidget] = useState<
    Readonly<Record<string, WidgetSize>>
  >({})
  const [draftConfigByWidget, setDraftConfigByWidget] = useState<
    Readonly<Record<string, WidgetConfigMap>>
  >({})
  const drawerRef = useRef<HTMLElement | null>(null)
  const sizeChipRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map())
  useFocusTrap(open, drawerRef)
  useEscapeLayer(open, onClose)
  const topClearance = useDrawerTopClearance(open)
  const backdropStyle = buildDrawerBackdropStyle(topClearance)

  const appMetaByPackage = useMemo(() => {
    const map = new Map<string, DiscoveredApp>()
    if (!discoveredApps) return map
    for (const app of discoveredApps) {
      if (app.packageName && !map.has(app.packageName)) {
        map.set(app.packageName, app)
      }
    }
    return map
  }, [discoveredApps])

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
      const matchedApp = pluginKey !== '__third_party__' ? appMetaByPackage.get(pluginKey) : undefined
      result.push({
        key: pluginKey,
        label:
          pluginKey === '__third_party__'
            ? t('widget.gallery.thirdPartyGroup')
            : (matchedApp?.title ?? formatPluginGroupLabel(pluginKey, t('widget.gallery.thirdPartyGroup'))),
        ...(matchedApp?.iconUrl ? { iconUrl: matchedApp.iconUrl } : {}),
        builtin: false,
        widgets: items,
      })
    }

    return result
  }, [widgets, appMetaByPackage, t])

  const forwardedTranslate: TranslateFn = useMemo(
    () => slotT ?? ((key, params) => t(key as Parameters<MyDesktopTranslateFn>[0], params)),
    [slotT, t],
  )

  const updateDraftField = useCallback(
    (widgetId: string, key: string, value: WidgetConfigValue): void => {
      setDraftConfigByWidget((prev) => ({
        ...prev,
        [widgetId]: {
          ...prev[widgetId],
          [key]: value,
        },
      }))
    },
    [],
  )

  if (!open) return null

  const handleSizeRadioKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    widget: ResolvedMyDesktopWidget,
    currentIndex: number,
  ): void => {
    const count = widget.sizes.length
    if (count <= 1) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % count
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + count) % count
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = count - 1
    }
    if (nextIndex === null) return
    const nextSize = widget.sizes[nextIndex]
    if (!nextSize) return
    event.preventDefault()
    event.stopPropagation()
    setSelectedSizeByWidget((prev) => ({
      ...prev,
      [widget.id]: nextSize,
    }))
    sizeChipRefs.current.get(`${widget.id}:${nextSize}`)?.focus()
  }

  const drawerContent = (
    <div
      className="dsh-lp-drawer-backdrop"
      style={backdropStyle}
      role="presentation"
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      data-icon-style={iconStyle}
      data-icon-glass-tone={iconGlassTone}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <aside
        ref={drawerRef}
        className="dsh-lp-drawer dsh-lp-widget-gallery"
        role="dialog"
        aria-modal="true"
        aria-label={t('widget.gallery.title')}
      >
        <header className="dsh-lp-drawer-header">
          <div className="dsh-lp-drawer-title-group">
            <h2 className="dsh-lp-drawer-title">{t('widget.gallery.title')}</h2>
            <p className="dsh-lp-drawer-subtitle">{t('widget.gallery.subtitle')}</p>
          </div>
          <button
            type="button"
            className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle dsh-lp-drawer-done-btn"
            onClick={onClose}
          >
            {t('desktop.toolbar.done')}
          </button>
        </header>

        <div className="dsh-lp-drawer-body">
          <GalleryDrawerErrorBoundary
            resetKey={open}
            fallbackLabel={t('widget.gallery.previewFallback')}
          >
            {groups.length === 0 ? (
              <div className="dsh-lp-gallery-empty">{t('widget.gallery.empty')}</div>
            ) : (
              groups.map((group) => (
                <section key={group.key} className="dsh-lp-gallery-group">
                  <h3 className="dsh-lp-gallery-group-title">
                    <span className="dsh-lp-gallery-group-name">
                      {(() => {
                        const safeIconUrl = sanitizePluginIconUrl(group.iconUrl)
                        if (!safeIconUrl) return null
                        return (
                          <img
                            src={safeIconUrl}
                            alt=""
                            className="dsh-lp-gallery-group-icon"
                            referrerPolicy="no-referrer"
                            aria-hidden="true"
                          />
                        )
                      })()}
                      <span>{group.label}</span>
                    </span>
                    <span className="dsh-lp-gallery-group-count">{group.widgets.length}</span>
                  </h3>
                  <div className="dsh-lp-gallery-cards">
                    {group.widgets.map((widget) => {
                      const chosen = selectedSizeByWidget[widget.id]
                      const activeSize =
                        chosen !== undefined && widget.sizes.includes(chosen)
                          ? chosen
                          : widget.defaultSize
                      const resolvedConfig = resolveWidgetConfig(widget, draftConfigByWidget[widget.id])
                      const previewConfig: WidgetConfigMap | undefined =
                        Object.keys(resolvedConfig).length > 0 ? resolvedConfig : undefined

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
                                onAddWidget(widget.id, activeSize, widget.title, previewConfig)
                              }}
                            >
                              + {t('widget.gallery.add')}
                            </button>
                          </div>

                          <WidgetLivePreviewStage
                            widget={widget}
                            size={activeSize}
                            config={previewConfig}
                            colorScheme={colorScheme}
                            glassStyle={glassStyle}
                            iconStyle={iconStyle}
                            iconGlassTone={iconGlassTone}
                            registry={registry}
                            standardProps={standardProps}
                            forwardedTranslate={forwardedTranslate}
                            t={t}
                          />

                          {widget.settings.length > 0 && (
                            <div className="dsh-lp-gallery-settings">
                              {widget.settings.map((field) => (
                                <GallerySettingFieldRow
                                  key={field.key}
                                  field={field}
                                  value={resolvedConfig[field.key] ?? field.defaultValue}
                                  onChange={(nextValue) => {
                                    updateDraftField(widget.id, field.key, nextValue)
                                  }}
                                />
                              ))}
                            </div>
                          )}

                          <div
                            className="dsh-lp-gallery-sizes"
                            role="radiogroup"
                            aria-label={t('menu.resizeWidget')}
                          >
                            {widget.sizes.map((size, idx) => {
                              const selected = size === activeSize
                              return (
                                <button
                                  key={size}
                                  ref={(el) => {
                                    sizeChipRefs.current.set(`${widget.id}:${size}`, el)
                                  }}
                                  type="button"
                                  role="radio"
                                  aria-checked={selected}
                                  tabIndex={selected ? 0 : -1}
                                  className={`dsh-lp-gallery-size-chip${selected ? ' is-selected' : ''}`}
                                  onClick={() => {
                                    setSelectedSizeByWidget((prev) => ({
                                      ...prev,
                                      [widget.id]: size,
                                    }))
                                  }}
                                  onKeyDown={(event) => {
                                    handleSizeRadioKeyDown(event, widget, idx)
                                  }}
                                >
                                  <SizeGridBadge size={size} />
                                  <span className="dsh-lp-gallery-size-text">
                                    {formatSizeText(size)}
                                  </span>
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
          </GalleryDrawerErrorBoundary>
        </div>
      </aside>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(drawerContent, document.body) : drawerContent
}
