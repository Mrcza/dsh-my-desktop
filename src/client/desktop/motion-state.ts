/**
 * Pure animation, FLIP reflow, folder transform-origin, widget ghost summary,
 * and Jiggle Edit Mode helpers for `@local/dsh-my-desktop`.
 *
 * Kept DOM-light and framework-agnostic so both React components and Node unit
 * tests can verify every calculation deterministically.
 */
import { WIDGET_SIZE_SPANS, type WidgetSize } from '../../shared/types.ts'

export const GHOST_SETTLE_DURATION_MS = 180
export const FLIP_REFLOW_DURATION_MS = 260
export const FLIP_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
export const FOLDER_CLOSE_DURATION_MS = 190
export const BLANK_LONG_PRESS_MS = 500
export const BLANK_LONG_PRESS_MOVE_TOLERANCE_PX = 6

export interface Point2D {
  readonly x: number
  readonly y: number
}

export interface RectLike {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export interface FlipDelta {
  readonly dx: number
  readonly dy: number
}

export interface WidgetGhostSummary {
  readonly title: string
  readonly sizeLabel: string
  readonly cols: number
  readonly rows: number
}

/**
 * Compute FLIP translation deltas `(prev - next)` for elements present in both
 * snapshots, skipping sub-pixel jitter and excluded item IDs (e.g. dragged item).
 */
export function computeFlipDeltas(
  prevRects: ReadonlyMap<string, { readonly left: number; readonly top: number }>,
  nextRects: ReadonlyMap<string, { readonly left: number; readonly top: number }>,
  excludeIds?: ReadonlySet<string>,
  minDeltaPx: number = 0.5,
): Map<string, FlipDelta> {
  const deltas = new Map<string, FlipDelta>()
  for (const [id, next] of nextRects) {
    if (excludeIds?.has(id)) continue
    const prev = prevRects.get(id)
    if (!prev) continue
    const dx = prev.left - next.left
    const dy = prev.top - next.top
    if (Math.abs(dx) >= minDeltaPx || Math.abs(dy) >= minDeltaPx) {
      deltas.set(id, { dx, dy })
    }
  }
  return deltas
}

/**
 * Compute CSS `transform-origin` relative to a folder container's viewport rect
 * so the folder modal expands and collapses directly from the clicked folder tile.
 */
export function computeFolderTransformOrigin(
  originPoint: Point2D | null | undefined,
  containerRect: RectLike | null | undefined,
): string {
  if (
    !originPoint ||
    !containerRect ||
    containerRect.width <= 0 ||
    containerRect.height <= 0
  ) {
    return '50% 50%'
  }
  const rawX = originPoint.x - containerRect.left
  const rawY = originPoint.y - containerRect.top
  const minX = -containerRect.width * 1.25
  const maxX = containerRect.width * 2.25
  const minY = -containerRect.height * 1.25
  const maxY = containerRect.height * 2.25
  const clampedX = Math.round(Math.max(minX, Math.min(maxX, rawX)))
  const clampedY = Math.round(Math.max(minY, Math.min(maxY, rawY)))
  return `${clampedX}px ${clampedY}px`
}

/**
 * Resolve a clean display title and size badge for the upgraded widget drag ghost
 * so raw internal IDs (e.g. `launchpad:workspace-pulse` / `my-desktop:clock`)
 * are never exposed to the user.
 */
export function resolveWidgetGhostSummary(
  widgetId: string,
  size: WidgetSize,
  resolvedTitle?: string,
): WidgetGhostSummary {
  const span = WIDGET_SIZE_SPANS[size] ?? { cols: 2, rows: 2 }
  const sizeLabel = `${span.cols}×${span.rows}`
  const trimmed = resolvedTitle?.trim()
  if (trimmed && trimmed.length > 0 && trimmed !== widgetId) {
    return {
      title: trimmed,
      sizeLabel,
      cols: span.cols,
      rows: span.rows,
    }
  }

  const slug = widgetId.includes(':') ? (widgetId.split(':').pop() ?? widgetId) : widgetId
  const humanized = slug
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase())

  return {
    title: humanized || 'Widget',
    sizeLabel,
    cols: span.cols,
    rows: span.rows,
  }
}

/**
 * In Jiggle Edit Mode (or immediately after a drag release), tapping an app tile
 * must never launch the underlying plugin.
 */
export function shouldActivateAppInMode(editMode: boolean, suppressClick: boolean): boolean {
  return !editMode && !suppressClick
}

/**
 * Determine whether a pointer/click target is blank desktop canvas rather than
 * an interactive tile, widget, toolbar control, or overlay.
 */
export function isBlankDesktopTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (
    target.closest(
      '.dsh-lp-tile, .dsh-lp-widget-card, .dsh-lp-jiggle-remove-btn, .dsh-lp-toolbar, .dsh-lp-footer, .dsh-lp-toast, .dsh-lp-empty, button, a, input, textarea, select, [role="menu"], [role="dialog"]',
    ) !== null
  ) {
    return false
  }
  return target.closest('.dsh-lp-stage, .dsh-lp-grid, .dsh-lp-page-slide') !== null
}

/**
 * Detect whether the user prefers reduced motion.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
