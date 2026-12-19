/**
 * iPadOS continuous-curve Squircle App Icon tile and reusable icon visual.
 *
 * Icon rendering priority:
 * 1. Loadable bundle custom `iconUrl` (`<img>` with per-URL error fallback so
 *    failed loads NEVER show a broken image placeholder).
 * 2. `renderFactorySlot('sidebar.panel.icon', { id, size, active: false })`
 *    in crisp white atop the deterministic/customized 10-palette Squircle gradient.
 * 3. Clean typographic monogram fallback for Class B/C bundles lacking icons.
 */
import type React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { DiscoveredApp, IconOverridesMap } from '../../shared/types.ts'
import {
  resolveIconDisplayTitle,
  resolveIconPalette,
} from '../../shared/icon-palette.ts'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import { shouldActivateAppInMode } from './motion-state.ts'

/** Extract a balanced 1–2 glyph monogram from a localized plugin title. */
export function buildAppMonogram(title: string): string {
  const cleaned = title.trim()
  if (!cleaned) return '?'
  // For CJK / non-Latin scripts, a single crisp character reads best on a squircle.
  const firstChar = Array.from(cleaned)[0] ?? '?'
  if (/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/u.test(firstChar)) {
    return firstChar
  }
  const words = cleaned.split(/[\s\-_/.]+/u).filter(Boolean)
  if (words.length >= 2) {
    const a = Array.from(words[0] ?? '')[0] ?? ''
    const b = Array.from(words[1] ?? '')[0] ?? ''
    return (a + b).toUpperCase()
  }
  return Array.from(cleaned).slice(0, 2).join('').toUpperCase()
}

export interface AppIconVisualProps {
  readonly app: DiscoveredApp
  readonly overrides?: IconOverridesMap
  readonly renderFactorySlot?: RenderFactorySlotFn
  /** Render size mode (`'full'` for desktop/modal/dialog, `'mini'` for folder 2×2 grid). */
  readonly variant?: 'full' | 'mini'
  readonly compact?: boolean
}

/**
 * Reusable Squircle icon artwork shared by desktop tiles, folder 2×2 previews,
 * drag ghosts, and the icon customization dialog.
 */
export function AppIconVisual({
  app,
  overrides,
  renderFactorySlot,
  variant = 'full',
  compact = false,
}: AppIconVisualProps): React.ReactElement {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const palette = resolveIconPalette(app.itemId, overrides)
  const hasExplicitPalette = Boolean(overrides?.[app.itemId]?.paletteId)
  const canUseCustomImg =
    typeof app.iconUrl === 'string' &&
    app.iconUrl.length > 0 &&
    app.iconUrl !== failedUrl

  const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides)
  const glyphSize = variant === 'mini' ? 12 : compact ? 26 : 32

  const renderInner = (): React.ReactNode => {
    if (canUseCustomImg && app.iconUrl) {
      return (
        <img
          src={app.iconUrl}
          alt=""
          draggable={false}
          className="dsh-lp-squircle-custom-img"
          data-padded={hasExplicitPalette ? 'true' : undefined}
          onError={() => {
            setFailedUrl(app.iconUrl ?? null)
          }}
        />
      )
    }

    if (app.panelId && renderFactorySlot) {
      const rendered = renderFactorySlot('sidebar.panel.icon', {
        id: app.panelId,
        size: glyphSize,
        active: false,
      })
      if (rendered !== null && rendered !== undefined && rendered !== false) {
        return <span className="dsh-lp-squircle-glyph">{rendered}</span>
      }
    }

    return (
      <span
        className="dsh-lp-squircle-monogram"
        style={variant === 'mini' ? { fontSize: 9 } : undefined}
      >
        {buildAppMonogram(displayTitle)}
      </span>
    )
  }

  const className = variant === 'mini' ? 'dsh-lp-mini-squircle' : 'dsh-lp-squircle'
  const useNeutralImgBacking = canUseCustomImg && !hasExplicitPalette

  return (
    <span
      className={className}
      data-lp-squircle={variant === 'full' ? 'true' : undefined}
      data-custom-icon={useNeutralImgBacking ? 'true' : undefined}
      style={
        useNeutralImgBacking
          ? undefined
          : {
              background: palette.gradient,
            }
      }
      aria-hidden="true"
    >
      {renderInner()}
    </span>
  )
}

export interface AppIconTileProps {
  readonly app: DiscoveredApp
  readonly overrides?: IconOverridesMap
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly compact?: boolean
  readonly editMode?: boolean
  readonly removeAriaLabel?: string
  readonly isMergeTarget?: boolean
  readonly mergeHintLabel?: string
  readonly onActivate: (app: DiscoveredApp) => void
  readonly onQuickRemove?: (app: DiscoveredApp) => void
  readonly onContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    app: DiscoveredApp,
  ) => void
  readonly onPointerDown?: (event: React.PointerEvent<HTMLElement>) => void
}

/**
 * Interactive desktop / folder app icon button with hover spring lift,
 * specular squircle rim, optional animated folder-merge preview halo, and
 * iPadOS Jiggle Edit Mode quick-hide badge.
 */
export function AppIconTile({
  app,
  overrides,
  renderFactorySlot,
  compact = false,
  editMode = false,
  removeAriaLabel,
  isMergeTarget = false,
  mergeHintLabel,
  onActivate,
  onQuickRemove,
  onContextMenu,
  onPointerDown,
}: AppIconTileProps): React.ReactElement {
  const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides)
  const longPressTimerRef = useRef<number | null>(null)
  const longPressResetTimerRef = useRef<number | null>(null)
  const longPressFiredRef = useRef(false)
  const pressOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null)

  const clearLongPress = (): void => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    pressOriginRef.current = null
  }

  const clearLongPressReset = (): void => {
    if (longPressResetTimerRef.current !== null) {
      window.clearTimeout(longPressResetTimerRef.current)
      longPressResetTimerRef.current = null
    }
  }

  useEffect(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
      if (longPressResetTimerRef.current !== null) {
        window.clearTimeout(longPressResetTimerRef.current)
        longPressResetTimerRef.current = null
      }
    },
    [],
  )

  return (
    <div className="dsh-lp-tile-shell" data-edit-mode={editMode ? 'true' : undefined}>
      <button
        type="button"
        className="dsh-lp-tile"
        data-lp-drop-target="true"
        data-lp-item-id={app.itemId}
        data-lp-item-kind="app"
        data-merge-target={isMergeTarget ? 'true' : undefined}
        data-edit-mode={editMode ? 'true' : undefined}
        aria-label={displayTitle}
        title={app.description ? `${displayTitle} — ${app.description}` : displayTitle}
        onClick={() => {
          if (longPressFiredRef.current) {
            longPressFiredRef.current = false
            clearLongPressReset()
            return
          }
          if (!shouldActivateAppInMode(editMode, false)) return
          onActivate(app)
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onContextMenu({ clientX: event.clientX, clientY: event.clientY }, app)
        }}
        onKeyDown={(event) => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
            event.preventDefault()
            event.stopPropagation()
            const rect = event.currentTarget.getBoundingClientRect()
            onContextMenu(
              { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
              app,
            )
          }
        }}
        onPointerDown={(event) => {
          clearLongPressReset()
          longPressFiredRef.current = false
          onPointerDown?.(event)
          if (editMode || event.pointerType === 'mouse') return
          clearLongPress()
          const rect = event.currentTarget.getBoundingClientRect()
          pressOriginRef.current = {
            x: event.clientX,
            y: event.clientY,
            pointerId: event.pointerId,
          }
          longPressTimerRef.current = window.setTimeout(() => {
            longPressTimerRef.current = null
            if (!pressOriginRef.current) return
            longPressFiredRef.current = true
            onContextMenu(
              { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
              app,
            )
          }, 500)
        }}
        onPointerMove={(event) => {
          const origin = pressOriginRef.current
          if (!origin || origin.pointerId !== event.pointerId) return
          if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 6) {
            clearLongPress()
          }
        }}
        onPointerUp={() => {
          if (longPressTimerRef.current !== null) {
            window.clearTimeout(longPressTimerRef.current)
            longPressTimerRef.current = null
          }
          pressOriginRef.current = null
          if (longPressFiredRef.current) {
            clearLongPressReset()
            longPressResetTimerRef.current = window.setTimeout(() => {
              longPressResetTimerRef.current = null
              longPressFiredRef.current = false
            }, 0)
          }
        }}
        onPointerCancel={() => {
          clearLongPress()
          clearLongPressReset()
          longPressFiredRef.current = false
        }}
      >
        <span className="dsh-lp-squircle-wrap">
          {isMergeTarget && (
            <>
              <span className="dsh-lp-merge-ring" aria-hidden="true" />
              {mergeHintLabel && (
                <span className="dsh-lp-merge-badge" aria-hidden="true">
                  {mergeHintLabel}
                </span>
              )}
            </>
          )}
          <AppIconVisual
            app={app}
            overrides={overrides}
            renderFactorySlot={renderFactorySlot}
            variant="full"
            compact={compact}
          />
        </span>
        <span className="dsh-lp-tile-label">{displayTitle}</span>
      </button>

      {editMode && onQuickRemove && (
        <button
          type="button"
          className="dsh-lp-jiggle-remove-btn"
          data-no-drag="true"
          aria-label={removeAriaLabel ?? displayTitle}
          title={removeAriaLabel ?? displayTitle}
          onPointerDown={(event) => {
            event.stopPropagation()
          }}
          onClick={(event) => {
            event.preventDefault()
            event.stopPropagation()
            onQuickRemove(app)
          }}
        >
          <span className="dsh-lp-jiggle-remove-minus" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
