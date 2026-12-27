/**
 * Pure wheel-paging gesture engine and target-scroll yield helpers for the
 * desktop carousel. Zero React dependencies.
 */

export const WHEEL_LINE_HEIGHT_PX = 40
export const WHEEL_PAGE_HEIGHT_PX = 400
export const WHEEL_TRIGGER_THRESHOLD_PX = 42
export const WHEEL_GESTURE_IDLE_MS = 160
export const WHEEL_MIN_COOLDOWN_MS = 240
export const WHEEL_REVERSE_GRACE_MS = 140
export const WHEEL_REVERSE_THRESHOLD_PX = 24
export const WHEEL_REARM_MIN_MS = 380
export const WHEEL_REARM_MIN_DELTA_PX = 18
export const WHEEL_REARM_ACCELERATION_RATIO = 2.5
export const WHEEL_EDGE_BOUNCE_PX = 18
export const WHEEL_EDGE_BOUNCE_HOLD_MS = 110

export type WheelAxis = 'x' | 'y'
export type WheelDirection = -1 | 1

export interface WheelDeltaInput {
  readonly deltaX: number
  readonly deltaY: number
  readonly deltaMode?: number
}

export interface NormalizedWheelDeltas {
  readonly dx: number
  readonly dy: number
}

export interface WheelPagingInput extends WheelDeltaInput {
  readonly now: number
  readonly currentPage: number
  readonly pageCount: number
}

export type WheelPagingOutcome =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'flip'
      readonly direction: WheelDirection
      readonly nextPage: number
      readonly axis: WheelAxis
    }
  | {
      readonly kind: 'edge-bounce'
      readonly direction: WheelDirection
      readonly axis: WheelAxis
    }

export interface WheelPagingController {
  handleEvent(input: WheelPagingInput): WheelPagingOutcome
  reset(): void
}

export interface WheelTargetElementLike {
  readonly tagName?: string
  readonly isContentEditable?: boolean
  readonly parentElement?: WheelTargetElementLike | null
  readonly scrollHeight?: number
  readonly clientHeight?: number
  readonly scrollWidth?: number
  readonly clientWidth?: number
  getAttribute?(name: string): string | null
  matches?(selector: string): boolean
}

export interface WheelTargetComputedStyle {
  readonly overflowX: string
  readonly overflowY: string
}

export type WheelTargetStyleReader<T extends WheelTargetElementLike> = (
  el: T,
) => WheelTargetComputedStyle | null

interface LockedGestureState {
  axis: WheelAxis
  direction: WheelDirection
  flipTime: number
  trailingMinAbs: number
  reverseAcc: number
}

const NOISE_EPSILON_PX = 0.5
const REARM_TRACKING_START_MS = 200
const YIELDING_ROLES = new Set(['menu', 'listbox', 'dialog', 'alertdialog'])
const NONE_OUTCOME: WheelPagingOutcome = { kind: 'none' }

function sanitizeFinite(value: number): number {
  return Number.isFinite(value) ? value : 0
}

function isScrollableOverflow(value: string | undefined): boolean {
  return value === 'auto' || value === 'scroll' || value === 'overlay'
}

function defaultReadStyle<T extends WheelTargetElementLike>(el: T): WheelTargetComputedStyle | null {
  if (typeof getComputedStyle !== 'function') return null
  if (typeof Element === 'undefined' || !(el instanceof Element)) return null
  try {
    const style = getComputedStyle(el)
    return {
      overflowX: style.overflowX,
      overflowY: style.overflowY,
    }
  } catch {
    return null
  }
}

export function normalizeWheelDeltas(input: WheelDeltaInput): NormalizedWheelDeltas {
  const mode = input.deltaMode
  const scale = mode === 1 ? WHEEL_LINE_HEIGHT_PX : mode === 2 ? WHEEL_PAGE_HEIGHT_PX : 1
  return {
    dx: sanitizeFinite(input.deltaX) * scale,
    dy: sanitizeFinite(input.deltaY) * scale,
  }
}

export function resolveDominantWheelAxis(dx: number, dy: number): WheelAxis | null {
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  if (absX < NOISE_EPSILON_PX && absY < NOISE_EPSILON_PX) return null
  return absX >= absY ? 'x' : 'y'
}

export function createWheelPagingController(): WheelPagingController {
  let lastEventTime = -Infinity
  let accX = 0
  let accY = 0
  let locked: LockedGestureState | null = null

  function reset(): void {
    lastEventTime = -Infinity
    accX = 0
    accY = 0
    locked = null
  }

  function handleEvent(input: WheelPagingInput): WheelPagingOutcome {
    const { deltaX, deltaY, deltaMode, now, currentPage, pageCount } = input
    if (pageCount <= 1 || !Number.isFinite(now)) {
      reset()
      return NONE_OUTCOME
    }

    const { dx, dy } = normalizeWheelDeltas({ deltaX, deltaY, deltaMode })
    if (Math.abs(dx) < NOISE_EPSILON_PX && Math.abs(dy) < NOISE_EPSILON_PX) {
      return NONE_OUTCOME
    }

    const elapsedSinceEvent = now - lastEventTime
    let skipAccumulation = false

    if (locked !== null) {
      const elapsedSinceFlip = now - locked.flipTime

      // Unlock 1: idle stream end + min cooldown
      if (elapsedSinceEvent > WHEEL_GESTURE_IDLE_MS) {
        if (elapsedSinceFlip >= WHEEL_MIN_COOLDOWN_MS) {
          locked = null
          accX = 0
          accY = 0
        } else {
          return NONE_OUTCOME
        }
      } else {
        lastEventTime = now
        const eventAxis: WheelAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
        const primaryDelta = eventAxis === 'x' ? dx : dy
        const lockedAxisDelta = locked.axis === 'x' ? dx : dy
        const otherAxisDelta = locked.axis === 'x' ? dy : dx

        // Unlock 2: clean axis switch after cooldown
        if (
          eventAxis !== locked.axis &&
          Math.abs(primaryDelta) >= WHEEL_TRIGGER_THRESHOLD_PX &&
          elapsedSinceFlip >= WHEEL_MIN_COOLDOWN_MS
        ) {
          locked = null
          accX = 0
          accY = 0
        }
        // Unlock 3: direction reversal on locked axis
        else if (
          lockedAxisDelta * locked.direction < 0 &&
          Math.abs(lockedAxisDelta) >= Math.abs(otherAxisDelta)
        ) {
          if (elapsedSinceFlip >= WHEEL_REVERSE_GRACE_MS) {
            locked.reverseAcc += Math.abs(lockedAxisDelta)
            if (locked.reverseAcc >= WHEEL_REVERSE_THRESHOLD_PX) {
              const carried = -locked.direction * locked.reverseAcc
              const lockedAxis = locked.axis
              locked = null
              accX = lockedAxis === 'x' ? carried : 0
              accY = lockedAxis === 'y' ? carried : 0
              skipAccumulation = true
            }
          } else {
            return NONE_OUTCOME
          }
        }
        // Unlock 4: strong new acceleration impulse during decaying inertia
        else if (lockedAxisDelta * locked.direction > 0) {
          locked.reverseAcc = 0
          const absDelta = Math.abs(lockedAxisDelta)
          if (elapsedSinceFlip >= REARM_TRACKING_START_MS) {
            if (
              elapsedSinceFlip >= WHEEL_REARM_MIN_MS &&
              locked.trailingMinAbs < Infinity &&
              absDelta >= Math.max(WHEEL_REARM_MIN_DELTA_PX, locked.trailingMinAbs * WHEEL_REARM_ACCELERATION_RATIO)
            ) {
              locked = null
              accX = 0
              accY = 0
            } else {
              locked.trailingMinAbs = Math.min(locked.trailingMinAbs, absDelta)
            }
          }
        }

        if (locked !== null) {
          return NONE_OUTCOME
        }
      }
    }

    if (!skipAccumulation) {
      if (elapsedSinceEvent > WHEEL_GESTURE_IDLE_MS) {
        accX = 0
        accY = 0
      }
      lastEventTime = now
      if (dx !== 0 && accX !== 0 && Math.sign(dx) !== Math.sign(accX)) {
        accX = 0
      }
      if (dy !== 0 && accY !== 0 && Math.sign(dy) !== Math.sign(accY)) {
        accY = 0
      }
      accX += dx
      accY += dy
    }

    const axis: WheelAxis = Math.abs(accX) >= Math.abs(accY) ? 'x' : 'y'
    const primaryAcc = axis === 'x' ? accX : accY
    if (Math.abs(primaryAcc) < WHEEL_TRIGGER_THRESHOLD_PX) {
      return NONE_OUTCOME
    }

    const direction: WheelDirection = primaryAcc > 0 ? 1 : -1
    const nextPage = currentPage + direction
    locked = {
      axis,
      direction,
      flipTime: now,
      trailingMinAbs: Infinity,
      reverseAcc: 0,
    }
    accX = 0
    accY = 0

    if (nextPage < 0 || nextPage >= pageCount) {
      return { kind: 'edge-bounce', direction, axis }
    }
    return { kind: 'flip', direction, nextPage, axis }
  }

  return { handleEvent, reset }
}

export function shouldYieldWheelToTarget<T extends WheelTargetElementLike>(
  target: EventTarget | T | null,
  boundaryEl: T | null,
  axis: WheelAxis,
  readStyle?: WheelTargetStyleReader<T>,
): boolean {
  if (!target) return false

  const styleReader = readStyle ?? defaultReadStyle
  const candidate = target as WheelTargetElementLike & { readonly nodeType?: number }
  let current: WheelTargetElementLike | null =
    typeof candidate.tagName === 'string' && candidate.nodeType !== 3
      ? candidate
      : (candidate.parentElement ?? null)

  while (current !== null && current !== boundaryEl) {
    const tag = current.tagName?.toUpperCase()
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true
    if (current.isContentEditable === true) return true

    const role = current.getAttribute?.('role')?.toLowerCase()
    if (role && YIELDING_ROLES.has(role)) return true

    const style = styleReader(current as T)

    if (current.getAttribute?.('data-lp-widget-scroll') === 'true') {
      if (!style) return true
      const canScrollY = isScrollableOverflow(style.overflowY)
      const canScrollX = isScrollableOverflow(style.overflowX)
      if (!canScrollX && !canScrollY) return true
      if ((axis === 'y' && canScrollY) || (axis === 'x' && canScrollX)) return true
    }

    if (style) {
      if (
        axis === 'y' &&
        isScrollableOverflow(style.overflowY) &&
        (current.scrollHeight ?? 0) > (current.clientHeight ?? 0) + 1
      ) {
        return true
      }
      if (
        axis === 'x' &&
        isScrollableOverflow(style.overflowX) &&
        (current.scrollWidth ?? 0) > (current.clientWidth ?? 0) + 1
      ) {
        return true
      }
    }

    current = current.parentElement ?? null
  }

  return false
}
