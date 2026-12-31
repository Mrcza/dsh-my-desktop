/**
 * Pure animation, FLIP reflow, folder transform-origin, widget ghost summary,
 * and Jiggle Edit Mode helpers for `dsh-my-desktop`.
 *
 * Kept DOM-light and framework-agnostic so both React components and Node unit
 * tests can verify every calculation deterministically.
 */
import { WIDGET_SIZE_SPANS, type WidgetSize } from '../../shared/types.ts'

export const GHOST_SETTLE_DURATION_MS = 180
export const FLIP_REFLOW_DURATION_MS = 260
export const FLIP_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
export const RESIZE_SETTLE_DEBOUNCE_MS = 130
export const RESIZE_FLIP_DURATION_MS = 320
export const RESIZE_FLIP_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
export const RESIZE_ENTER_DURATION_MS = 220
export const RESIZE_PREVIEW_MIN_SCALE = 0.55
export const FOLDER_CLOSE_DURATION_MS = 190
export const BLANK_LONG_PRESS_MS = 500
export const BLANK_LONG_PRESS_MOVE_TOLERANCE_PX = 6

export interface Point2D {
  readonly x: number
  readonly y: number
}

export interface CenterPoint {
  readonly cx: number
  readonly cy: number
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

export interface ResizeFlipBridge {
  generation: number
  preRects: Map<string, CenterPoint>
  readonly collectors: Set<() => ReadonlyMap<string, CenterPoint>>
  flushPreviewTransform: () => void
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
 * Compute a pure GPU shrink-preview scale factor keeping a frozen desktop grid
 * proportionally framed when the viewport temporarily shrinks below its size.
 * Returns `1` when the grid already fits or inputs are invalid.
 */
export function computeResizeFitScale(
  naturalWidth: number,
  naturalHeight: number,
  availableWidth: number,
  availableHeight: number,
  minScale: number = RESIZE_PREVIEW_MIN_SCALE,
): number {
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    !Number.isFinite(availableWidth) ||
    !Number.isFinite(availableHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0 ||
    availableWidth <= 0 ||
    availableHeight <= 0
  ) {
    return 1
  }
  const raw = Math.min(1, availableWidth / naturalWidth, availableHeight / naturalHeight)
  if (raw >= 0.995) {
    return 1
  }
  return Math.max(minScale, Number(raw.toFixed(4)))
}

/**
 * Compute center-anchored FLIP translation deltas `(prevCenter - nextCenter)`
 * so items whose dimensions change on window resize glide crisply with
 * position-only `translate3d` and zero raster `scale()` stretching.
 */
export function computeCenterFlipDeltas(
  prevCenters: ReadonlyMap<string, CenterPoint>,
  nextCenters: ReadonlyMap<string, CenterPoint>,
  excludeIds?: ReadonlySet<string>,
  minDeltaPx: number = 0.5,
): Map<string, FlipDelta> {
  const deltas = new Map<string, FlipDelta>()
  for (const [id, next] of nextCenters) {
    if (excludeIds?.has(id)) continue
    const prev = prevCenters.get(id)
    if (!prev) continue
    const dx = prev.cx - next.cx
    const dy = prev.cy - next.cy
    if (Math.abs(dx) >= minDeltaPx || Math.abs(dy) >= minDeltaPx) {
      deltas.set(id, { dx, dy })
    }
  }
  return deltas
}

/**
 * Identify items newly entering the visible page (e.g. reflowed from a later
 * page when enlarging the window) so they can fade/lift in alongside FLIP.
 */
export function findEnteringItemIds(
  prevIds: ReadonlySet<string>,
  nextIds: ReadonlySet<string>,
  excludeIds?: ReadonlySet<string>,
): Set<string> {
  const entering = new Set<string>()
  for (const id of nextIds) {
    if (excludeIds?.has(id)) continue
    if (!prevIds.has(id)) {
      entering.add(id)
    }
  }
  return entering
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
  const isElementLike =
    typeof Element !== 'undefined'
      ? target instanceof Element
      : Boolean(
          target &&
            typeof target === 'object' &&
            typeof (target as { closest?: unknown }).closest === 'function',
        )
  if (!isElementLike) return false
  const el = target as Element
  if (
    el.closest(
      '.dsh-lp-tile, .dsh-lp-widget-card, .dsh-lp-jiggle-remove-btn, .dsh-lp-zone-empty-card, .dsh-lp-split-narrow-tabs, .dsh-lp-split-narrow-tab, .dsh-lp-page-dots, .dsh-lp-page-dot, .dsh-lp-toolbar, .dsh-lp-footer, .dsh-lp-toast, .dsh-lp-empty, button, a, input, textarea, select, [role="tab"], [role="tablist"], [role="menu"], [role="dialog"]',
    ) !== null
  ) {
    return false
  }
  return (
    el.closest(
      '.dsh-lp-stage, .dsh-lp-grid, .dsh-lp-page-slide, .dsh-lp-split-stage, .dsh-lp-split-divider, .dsh-lp-zone, .dsh-lp-zone-viewport, .dsh-lp-zone-dots-slot',
    ) !== null
  )
}

export interface JiggleMotionProfile {
  /** Rotation half-cycle duration in ms (used with `infinite alternate`). */
  readonly rotDurationMs: number
  /** Negative rotation animation delay in ms for immediate phase desynchronization. */
  readonly rotDelayMs: number
  readonly rotDirection: 'alternate' | 'alternate-reverse'
  /** Rotation amplitude in degrees (±deg). */
  readonly angleDeg: number
  /** Independent 2D micro-drift half-cycle duration in ms. */
  readonly posDurationMs: number
  /** Negative drift animation delay in ms. */
  readonly posDelayMs: number
  readonly posDirection: 'alternate' | 'alternate-reverse'
  /** Horizontal micro-drift amplitude in px (signed for diagonal diversity). */
  readonly translateXPx: number
  /** Vertical micro-drift amplitude in px (signed for diagonal diversity). */
  readonly translateYPx: number
  /** Subtle per-item transform-origin around visual center. */
  readonly origin: string
}

function hashJiggleSeed(input: string): number {
  // 32-bit FNV-1a + Murmur finalizer for well-distributed deterministic randomness
  let h = 2166136261 >>> 0
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  h ^= h >>> 16
  h = Math.imul(h, 2246822507) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 3266489909) >>> 0
  h ^= h >>> 16
  return h >>> 0
}

function nextUnit(seed: number, salt: number): number {
  const mixed = hashJiggleSeed(`${seed}:${salt}`)
  return (mixed & 0xffffff) / 0x1000000
}

function lerp(min: number, max: number, t: number): number {
  return min + (max - min) * t
}

/**
 * Compute an iOS / iPadOS SpringBoard-style per-item jiggle profile.
 *
 * Mirrors Apple's dual-animation approach (`transform.rotation` + independent
 * `position` micro-drift with incommensurate periods and randomized phase
 * offsets) while scaling angular amplitude down for wider/larger widgets so
 * corner displacement feels physically balanced across 1×1 icons and 2×1/2×2/4×2 widgets.
 */
export function computeJiggleMotionProfile(
  itemId: string,
  kind: 'app' | 'folder' | 'widget' = 'app',
  colSpan: number = 1,
  rowSpan: number = 1,
): JiggleMotionProfile {
  const seed = hashJiggleSeed(itemId || 'item')
  const uRotDur = nextUnit(seed, 1)
  const uRotDelay = nextUnit(seed, 2)
  const uRotDir = nextUnit(seed, 3)
  const uAngle = nextUnit(seed, 4)
  const uPosDur = nextUnit(seed, 5)
  const uPosDelay = nextUnit(seed, 6)
  const uPosDir = nextUnit(seed, 7)
  const uTx = nextUnit(seed, 8)
  const uTy = nextUnit(seed, 9)
  const uSignX = nextUnit(seed, 10)
  const uSignY = nextUnit(seed, 11)
  const uOriginX = nextUnit(seed, 12)
  const uOriginY = nextUnit(seed, 13)

  const area = Math.max(1, colSpan * rowSpan)
  const maxSpan = Math.max(1, colSpan, rowSpan)

  let rotMin = 122
  let rotMax = 146
  let angleMin = 1.75
  let angleMax = 2.25
  let driftMin = 0.45
  let driftMax = 0.9
  let originYMin = 37
  let originYMax = 43

  if (kind === 'widget') {
    originYMin = 47
    originYMax = 53
    if (area >= 6 || maxSpan >= 4) {
      // Large widgets (e.g. 4×2, 4×4): heavier inertia, subtler rotation angle
      rotMin = 146
      rotMax = 172
      angleMin = 0.48
      angleMax = 0.66
      driftMin = 0.4
      driftMax = 0.72
    } else if (area >= 4) {
      // Square medium widgets (e.g. 2×2)
      rotMin = 138
      rotMax = 164
      angleMin = 0.78
      angleMax = 1.02
      driftMin = 0.45
      driftMax = 0.78
    } else {
      // Compact widgets (e.g. 2×1)
      rotMin = 132
      rotMax = 156
      angleMin = 0.95
      angleMax = 1.22
      driftMin = 0.45
      driftMax = 0.82
    }
  }

  const rotDurationMs = Math.round(lerp(rotMin, rotMax, uRotDur))
  // Keep position drift period incommensurate with rotation period so modules
  // continuously drift in and out of phase like real iOS SpringBoard icons.
  const posDurationMs = Math.round(rotDurationMs + lerp(26, 54, uPosDur))
  const rotDelayMs = -Math.round(lerp(8, rotDurationMs * 2, uRotDelay))
  const posDelayMs = -Math.round(lerp(12, posDurationMs * 2, uPosDelay))
  const angleDeg = Number(lerp(angleMin, angleMax, uAngle).toFixed(2))
  const signX = uSignX < 0.5 ? -1 : 1
  const signY = uSignY < 0.5 ? -1 : 1
  const translateXPx = Number((lerp(driftMin, driftMax, uTx) * signX).toFixed(2))
  const translateYPx = Number((lerp(driftMin, driftMax, uTy) * signY).toFixed(2))
  const originX = Math.round(lerp(46, 54, uOriginX))
  const originY = Math.round(lerp(originYMin, originYMax, uOriginY))

  return {
    rotDurationMs,
    rotDelayMs,
    rotDirection: uRotDir < 0.5 ? 'alternate' : 'alternate-reverse',
    angleDeg,
    posDurationMs,
    posDelayMs,
    posDirection: uPosDir < 0.5 ? 'alternate' : 'alternate-reverse',
    translateXPx,
    translateYPx,
    origin: `${originX}% ${originY}%`,
  }
}

/**
 * Convert a `JiggleMotionProfile` into CSS custom properties applied on a
 * grid cell or folder cell during Jiggle Edit Mode.
 */
export function buildJiggleCssVars(
  profile: JiggleMotionProfile,
): Record<string, string> {
  return {
    '--lp-jiggle-rot-dur': `${profile.rotDurationMs}ms`,
    '--lp-jiggle-rot-delay': `${profile.rotDelayMs}ms`,
    '--lp-jiggle-rot-dir': profile.rotDirection,
    '--lp-jiggle-deg': `${profile.angleDeg}deg`,
    '--lp-jiggle-pos-dur': `${profile.posDurationMs}ms`,
    '--lp-jiggle-pos-delay': `${profile.posDelayMs}ms`,
    '--lp-jiggle-pos-dir': profile.posDirection,
    '--lp-jiggle-tx': `${profile.translateXPx}px`,
    '--lp-jiggle-ty': `${profile.translateYPx}px`,
    '--lp-jiggle-origin': profile.origin,
  }
}

/**
 * Detect whether the user prefers reduced motion (explicit preference or OS setting).
 */
export function prefersReducedMotion(userReduceMotion?: boolean): boolean {
  if (userReduceMotion === true) {
    return true
  }
  if (
    userReduceMotion === undefined &&
    typeof document !== 'undefined' &&
    typeof document.querySelector === 'function'
  ) {
    try {
      if (document.querySelector('.dsh-lp-root[data-reduce-motion="true"]') !== null) {
        return true
      }
    } catch {
      // Ignore selector errors and fall through to OS media query.
    }
  }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}
