/**
 * Shared drag-click suppression state machine.
 *
 * A drag arms suppression so the single `click` the browser dispatches in
 * the same input turn as `pointerup` cannot activate the tile under the
 * pointer. Browsers do not dispatch that trailing click when the pointer
 * ends on empty canvas, so after `pointerup` the suppression expires in the
 * next macrotask: after the browser's trailing click, but before any genuine
 * following click can be swallowed.
 */
export interface ClickSuppressionTimers<Handle> {
  readonly setTimeout: (handler: () => void, delayMs: number) => Handle
  readonly clearTimeout: (handle: Handle) => void
}

export interface ClickSuppression {
  /** Arm suppression when a drag gesture starts (movement threshold crossed). */
  readonly arm: () => void
  /** Call from the pointerup handler to auto-disarm after the trailing click round. */
  readonly expireAfterPointerUp: () => void
  /** Consume suppression for the single trailing click; true means swallow it. */
  readonly consume: () => boolean
  /** Drop suppression immediately (fresh pointerdown, cancel, unmount). */
  readonly reset: () => void
  readonly isArmed: () => boolean
}

/**
 * `0` schedules a macrotask. Browsers dispatch the trailing click in the same
 * input turn as `pointerup`, before timers queued from that handler run.
 */
export const CLICK_SUPPRESS_FALLBACK_MS = 0

export function createClickSuppression<Handle>(
  timers: ClickSuppressionTimers<Handle>,
  fallbackMs: number = CLICK_SUPPRESS_FALLBACK_MS,
): ClickSuppression {
  let armed = false
  let expiry: Handle | null = null

  const cancelExpiry = (): void => {
    if (expiry !== null) {
      timers.clearTimeout(expiry)
      expiry = null
    }
  }

  return {
    arm: () => {
      cancelExpiry()
      armed = true
    },
    expireAfterPointerUp: () => {
      if (!armed) return
      cancelExpiry()
      expiry = timers.setTimeout(() => {
        expiry = null
        armed = false
      }, fallbackMs)
    },
    consume: () => {
      if (!armed) return false
      armed = false
      cancelExpiry()
      return true
    },
    reset: () => {
      armed = false
      cancelExpiry()
    },
    isArmed: () => armed,
  }
}

/** Browser-timer variant shared by the desktop drag hook and FolderModal. */
export function createBrowserClickSuppression(): ClickSuppression {
  return createClickSuppression<ReturnType<typeof setTimeout>>({
    setTimeout: (handler, delayMs) => setTimeout(handler, delayMs),
    clearTimeout: (handle) => clearTimeout(handle),
  })
}
