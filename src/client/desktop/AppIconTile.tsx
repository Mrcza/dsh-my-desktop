/**
 * iPadOS continuous-curve Squircle App Icon tile, minimalist vector glyph set,
 * and reusable icon visual.
 *
 * Icon rendering priority:
 * 1. User-selected `customSymbol` override (curated minimalist vector glyph or Emoji).
 * 2. Loadable bundle custom `iconUrl` (`<img>` with per-URL error fallback so
 *    failed loads NEVER show a broken image placeholder).
 * 3. `renderFactorySlot('sidebar.panel.icon', { id, size, active: false })`
 *    in crisp white/neon/tinted foreground atop the deterministic/customized Squircle.
 * 4. Clean typographic monogram fallback for Class B/C bundles lacking icons.
 */
import type React from 'react'
import { memo, useEffect, useRef, useState } from 'react'
import type { DesktopItem, DiscoveredApp, IconOverridesMap } from '../../shared/types.ts'
import {
  resolveIconCustomSymbol,
  resolveIconDisplayTitle,
  resolveIconPalette,
  type IconGlyphId,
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

export interface CustomVectorGlyphProps {
  readonly glyphId: IconGlyphId
  readonly size?: number
}

/**
 * Handcrafted SF-Symbols-inspired minimalist vector glyph used for per-app
 * icon customization and picker buttons. Uses `currentColor` so it responds
 * seamlessly to Default, Dark, and Tinted icon visual styles.
 */
export function CustomVectorGlyph({
  glyphId,
  size = 28,
}: CustomVectorGlyphProps): React.ReactElement {
  const common = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }

  switch (glyphId) {
    case 'terminal':
      return (
        <svg {...common}>
          <rect x="3" y="4.5" width="18" height="15" rx="3.2" />
          <path d="M7.5 10l3 2.5-3 2.5" />
          <path d="M12.5 15h4" />
        </svg>
      )
    case 'planet':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="5.5" />
          <path d="M4.2 15.8c-1.4-.9-1.5-2.7.5-4.3" />
          <path d="M19.8 8.2c1.4.9 1.5 2.7-.5 4.3-2.6 2.1-7.4 4.1-11.2 4.3-1.9.1-3.3-.2-3.9-1" />
        </svg>
      )
    case 'book':
      return (
        <svg {...common}>
          <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h11.5v16.5H7a2.5 2.5 0 0 0-2.5 2.5V5.5z" />
          <path d="M4.5 19.5A2.5 2.5 0 0 1 7 17h11.5" />
          <path d="M9 8h6" />
          <path d="M9 11.5h4.5" />
        </svg>
      )
    case 'sparkles':
      return (
        <svg {...common}>
          <path d="M12 3.5l1.7 4.8L18.5 10l-4.8 1.7L12 16.5l-1.7-4.8L5.5 10l4.8-1.7L12 3.5z" />
          <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2z" />
          <path d="M5.5 15.5l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5.5-1.4z" />
        </svg>
      )
    case 'gauge':
      return (
        <svg {...common}>
          <path d="M4.5 16.5a8.5 8.5 0 1 1 15 0" />
          <path d="M12 14.5l4-4.5" />
          <circle cx="12" cy="14.5" r="1.4" fill="currentColor" stroke="none" />
          <path d="M7.5 17.5h9" />
        </svg>
      )
    case 'bolt':
      return (
        <svg {...common}>
          <path d="M13.2 3L5.5 13.2h6L10.8 21l7.7-10.2h-6L13.2 3z" />
        </svg>
      )
    case 'compass':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" />
        </svg>
      )
    case 'layers':
      return (
        <svg {...common}>
          <polygon points="12,4 20,8.5 12,13 4,8.5" />
          <path d="M4 12.5L12 17l8-4.5" />
          <path d="M4 16.5L12 21l8-4.5" />
        </svg>
      )
    case 'cpu':
      return (
        <svg {...common}>
          <rect x="7" y="7" width="10" height="10" rx="2" />
          <rect x="10" y="10" width="4" height="4" rx="0.8" />
          <path d="M9.5 4v3M14.5 4v3M9.5 17v3M14.5 17v3M4 9.5h3M4 14.5h3M17 9.5h3M17 14.5h3" />
        </svg>
      )
    case 'palette':
      return (
        <svg {...common}>
          <path d="M12 3.5a8.5 8.5 0 1 0 0 17h1.4a2.2 2.2 0 0 0 1.6-3.7 1.8 1.8 0 0 1 1.3-3.1h1.7A4.5 4.5 0 0 0 20.5 9.8C20.5 6.3 16.7 3.5 12 3.5z" />
          <circle cx="8.2" cy="10.2" r="1" fill="currentColor" stroke="none" />
          <circle cx="11.4" cy="7.8" r="1" fill="currentColor" stroke="none" />
          <circle cx="15.2" cy="9.2" r="1" fill="currentColor" stroke="none" />
          <circle cx="8.6" cy="14.2" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    case 'music':
      return (
        <svg {...common}>
          <path d="M9.5 17.5V6.5l10-2v11" />
          <circle cx="7" cy="17.5" r="2.5" />
          <circle cx="17" cy="15.5" r="2.5" />
        </svg>
      )
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3.5l7 3v5.2c0 4.6-3 7.8-7 9.3-4-1.5-7-4.7-7-9.3V6.5l7-3z" />
          <path d="M9.2 12.2l2 2 3.8-4" />
        </svg>
      )
  }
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
function AppIconVisualInner({
  app,
  overrides,
  renderFactorySlot,
  variant = 'full',
  compact = false,
}: AppIconVisualProps): React.ReactElement {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const palette = resolveIconPalette(app.itemId, overrides)
  const customSymbol = resolveIconCustomSymbol(app.itemId, overrides)
  const hasExplicitPalette = Boolean(overrides?.[app.itemId]?.paletteId)
  const canUseCustomImg =
    customSymbol === null &&
    typeof app.iconUrl === 'string' &&
    app.iconUrl.length > 0 &&
    app.iconUrl !== failedUrl

  const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides)
  const glyphSize = variant === 'mini' ? 12 : compact ? 26 : 32

  const renderInner = (): React.ReactNode => {
    if (customSymbol !== null) {
      if (customSymbol.kind === 'glyph') {
        return (
          <span className="dsh-lp-squircle-glyph dsh-lp-squircle-custom-glyph">
            <CustomVectorGlyph glyphId={customSymbol.glyphId} size={glyphSize} />
          </span>
        )
      }
      return (
        <span
          className="dsh-lp-squircle-emoji"
          style={variant === 'mini' ? { fontSize: 11 } : undefined}
        >
          {customSymbol.text}
        </span>
      )
    }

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
  const squircleStyle = {
    ...(useNeutralImgBacking ? {} : { background: palette.gradient }),
    '--lp-swatch-accent': palette.accent,
    '--lp-swatch-dark-accent': palette.darkAccent,
  } as React.CSSProperties

  return (
    <span
      className={className}
      data-lp-squircle={variant === 'full' ? 'true' : undefined}
      data-custom-icon={useNeutralImgBacking ? 'true' : undefined}
      data-has-custom-symbol={customSymbol !== null ? customSymbol.kind : undefined}
      style={squircleStyle}
      aria-hidden="true"
    >
      {renderInner()}
    </span>
  )
}

export const AppIconVisual = memo(AppIconVisualInner)

export interface AppIconTileProps {
  readonly app: DiscoveredApp
  readonly item?: DesktopItem
  readonly pageIndex?: number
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
  readonly onItemPointerDown?: (
    event: React.PointerEvent<HTMLElement>,
    item: DesktopItem,
    pageIndex: number,
  ) => void
}

/**
 * Interactive desktop / folder app icon button with hover spring lift,
 * specular squircle rim, optional animated folder-merge preview halo,
 * Large Mode hover micro-tooltip, and iPadOS Jiggle Edit Mode quick-hide badge.
 */
function AppIconTileInner({
  app,
  item,
  pageIndex,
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
  onItemPointerDown,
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
          if (item !== undefined && pageIndex !== undefined) {
            onItemPointerDown?.(event, item, pageIndex)
          }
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
        <span className="dsh-lp-tile-hover-tip" aria-hidden="true">
          {displayTitle}
        </span>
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

export const AppIconTile = memo(AppIconTileInner)
