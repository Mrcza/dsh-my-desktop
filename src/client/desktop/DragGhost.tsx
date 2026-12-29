/**
 * Portaled floating drag ghost for desktop app icons, folders, and widgets.
 * Renders both the live pointer-following ghost and the spring-settling
 * handoff ghost on drop.
 */
import type React from 'react'
import { createPortal } from 'react-dom'
import type {
  DesktopItem,
  DiscoveredApp,
  GlassStylePreset,
  IconSizePreset,
  IconStylePreset,
  IconOverridesMap,
} from '../../shared/types.ts'
import type { IconGlassTone } from '../../shared/background.ts'
import { buildIconTintStyleVars, resolveIconDisplayTitle } from '../../shared/icon-palette.ts'
import type { TintedIconFilterVars } from './TintedIconFilterDefs.tsx'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import { AppIconVisual } from './AppIconTile.tsx'
import {
  FLIP_EASING,
  GHOST_SETTLE_DURATION_MS,
  resolveWidgetGhostSummary,
} from './motion-state.ts'
import type { ActiveDesktopDrag, SettlingDesktopGhost } from './useDesktopDrag.ts'

export interface DragGhostProps {
  readonly activeDrag: ActiveDesktopDrag | null
  readonly settlingGhost: SettlingDesktopGhost | null
  readonly ghostRef: React.RefObject<HTMLDivElement | null>
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly iconOverrides: IconOverridesMap
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly resolveWidgetTitle?: (widgetId: string) => string | undefined
  readonly compact: boolean
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle: GlassStylePreset
  readonly iconStyle: IconStylePreset
  readonly iconTintHue: number
  readonly iconGlassTone?: IconGlassTone
  readonly tintFilterVars?: TintedIconFilterVars
  readonly liquidRefract?: boolean
  readonly iconSize: IconSizePreset
  /** Optional Big Screen CSS custom properties forwarded from `buildDragGhostMetricsVars`. */
  readonly metricsStyle?: React.CSSProperties
  /** True while dragging outside the owning Split-Zone boundary. */
  readonly isOutsideZone?: boolean
}

function renderGhostInner(params: {
  readonly item: DesktopItem
  readonly ghostWidth: number
  readonly ghostHeight: number
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly iconOverrides: IconOverridesMap
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly resolveWidgetTitle?: (widgetId: string) => string | undefined
  readonly compact: boolean
  readonly isBigScreen: boolean
  readonly hideLabel: boolean
}): React.ReactNode {
  const {
    item,
    ghostWidth,
    ghostHeight,
    appsById,
    iconOverrides,
    renderFactorySlot,
    resolveWidgetTitle,
    compact,
    isBigScreen,
    hideLabel,
  } = params

  if (item.kind === 'app') {
    const app = appsById.get(item.itemId)
    if (!app) return null
    const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, iconOverrides)
    return (
      <div className="dsh-lp-tile" style={{ width: ghostWidth }}>
        <AppIconVisual
          app={app}
          overrides={iconOverrides}
          renderFactorySlot={renderFactorySlot}
          variant="full"
          compact={compact}
        />
        {!hideLabel && <span className="dsh-lp-tile-label">{displayTitle}</span>}
      </div>
    )
  }

  if (item.kind === 'folder') {
    const previewApps = item.children
      .map((cid) => appsById.get(cid))
      .filter((a): a is DiscoveredApp => a !== undefined)
      .slice(0, 4)
    return (
      <div className="dsh-lp-tile" style={{ width: ghostWidth }}>
        <span className="dsh-lp-folder-squircle">
          {previewApps.map((childApp) => (
            <AppIconVisual
              key={childApp.itemId}
              app={childApp}
              overrides={iconOverrides}
              renderFactorySlot={renderFactorySlot}
              variant="mini"
            />
          ))}
        </span>
        {!hideLabel && <span className="dsh-lp-tile-label">{item.title}</span>}
      </div>
    )
  }

  const summary = resolveWidgetGhostSummary(
    item.widgetId,
    item.size,
    resolveWidgetTitle?.(item.widgetId),
  )
  const maxWidgetWidth = isBigScreen ? 420 : 340
  const maxWidgetHeight = isBigScreen ? 260 : 224
  return (
    <div
      className="dsh-lp-widget-drag-ghost"
      style={{
        width: Math.max(164, Math.min(ghostWidth, maxWidgetWidth)),
        height: Math.max(112, Math.min(ghostHeight, maxWidgetHeight)),
      }}
    >
      <div className="dsh-lp-widget-drag-ghost-head">
        <span className="dsh-lp-widget-drag-ghost-dot" aria-hidden="true" />
        <span className="dsh-lp-widget-drag-ghost-title">{summary.title}</span>
        <span className="dsh-lp-widget-drag-ghost-badge">{summary.sizeLabel}</span>
      </div>
      <div className="dsh-lp-widget-drag-ghost-preview" aria-hidden="true">
        <span className="dsh-lp-widget-drag-ghost-bar is-wide" />
        <span className="dsh-lp-widget-drag-ghost-bar is-mid" />
        {summary.rows >= 2 && <span className="dsh-lp-widget-drag-ghost-bar is-short" />}
      </div>
    </div>
  )
}

export function DragGhost({
  activeDrag,
  settlingGhost,
  ghostRef,
  appsById,
  iconOverrides,
  renderFactorySlot,
  resolveWidgetTitle,
  compact,
  colorScheme,
  glassStyle,
  iconStyle,
  iconTintHue,
  iconGlassTone,
  tintFilterVars,
  liquidRefract,
  iconSize,
  metricsStyle,
  isOutsideZone,
}: DragGhostProps): React.ReactElement | null {
  if (typeof document === 'undefined') return null
  const isBigScreen = metricsStyle !== undefined
  const hideLabel = iconSize === 'large'
  const resolvedIconGlassTone: IconGlassTone = iconGlassTone ?? colorScheme
  const liquidRefractAttr = iconStyle === 'tinted' && liquidRefract ? 'svg' : undefined
  const tintVars = buildIconTintStyleVars(iconTintHue)

  if (activeDrag) {
    const inner = renderGhostInner({
      item: activeDrag.item,
      ghostWidth: activeDrag.ghostWidth,
      ghostHeight: activeDrag.ghostHeight,
      appsById,
      iconOverrides,
      renderFactorySlot,
      resolveWidgetTitle,
      compact,
      isBigScreen,
      hideLabel,
    })
    if (!inner) return null
    const initialX = activeDrag.pointerX - activeDrag.offsetX
    const initialY = activeDrag.pointerY - activeDrag.offsetY
    const outsideZone = isOutsideZone ?? activeDrag.isPointerOutsideZone === true
    return createPortal(
      <div
        ref={ghostRef}
        className="dsh-lp-drag-ghost"
        data-color-scheme={colorScheme}
        data-glass-style={glassStyle}
        data-icon-style={iconStyle}
        data-icon-glass-tone={resolvedIconGlassTone}
        data-liquid-refract={liquidRefractAttr}
        data-icon-size={iconSize}
        data-display-mode={isBigScreen ? 'big-screen' : undefined}
        data-merge-armed={activeDrag.armedMerge !== null ? 'true' : undefined}
        data-outside-zone={outsideZone ? 'true' : undefined}
        style={
          {
            ...metricsStyle,
            transform: `translate3d(${initialX}px, ${initialY}px, 0) scale(1.06)`,
            ...tintVars,
            ...(tintFilterVars ?? {}),
          } as React.CSSProperties
        }
      >
        {inner}
      </div>,
      document.body,
    )
  }

  if (settlingGhost) {
    const inner = renderGhostInner({
      item: settlingGhost.item,
      ghostWidth: settlingGhost.ghostWidth,
      ghostHeight: settlingGhost.ghostHeight,
      appsById,
      iconOverrides,
      renderFactorySlot,
      resolveWidgetTitle,
      compact,
      isBigScreen,
      hideLabel,
    })
    if (!inner) return null
    return createPortal(
      <div
        className="dsh-lp-drag-ghost is-settling"
        data-color-scheme={colorScheme}
        data-glass-style={glassStyle}
        data-icon-style={iconStyle}
        data-icon-glass-tone={resolvedIconGlassTone}
        data-liquid-refract={liquidRefractAttr}
        data-icon-size={iconSize}
        data-display-mode={isBigScreen ? 'big-screen' : undefined}
        style={
          {
            ...metricsStyle,
            transform: settlingGhost.settling
              ? `translate3d(${settlingGhost.toX}px, ${settlingGhost.toY}px, 0) scale(1)`
              : `translate3d(${settlingGhost.fromX}px, ${settlingGhost.fromY}px, 0) scale(1.06)`,
            transition: settlingGhost.settling
              ? `transform ${GHOST_SETTLE_DURATION_MS}ms ${FLIP_EASING}, filter ${GHOST_SETTLE_DURATION_MS}ms ease`
              : 'none',
            ...tintVars,
            ...(tintFilterVars ?? {}),
          } as React.CSSProperties
        }
      >
        {inner}
      </div>,
      document.body,
    )
  }

  return null
}
