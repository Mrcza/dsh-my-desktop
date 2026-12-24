/**
 * Pure WAI-ARIA roving tabindex and Arrow / Home / End keyboard navigation
 * helper for custom `radiogroup` and `tablist` controls.
 */

export interface ResolveRovingSelectionOptions {
  readonly key: string
  readonly currentIndex: number
  readonly count: number
  readonly orientation?: 'horizontal' | 'vertical' | 'both'
  readonly loop?: boolean
}

/**
 * Compute the next selected index for Arrow / Home / End navigation, or `null`
 * if the pressed key is not a roving selection navigation key.
 */
export function resolveRovingSelectionIndex(
  options: ResolveRovingSelectionOptions,
): number | null {
  if (options.count <= 0) return null
  const current = Math.max(0, Math.min(options.count - 1, options.currentIndex))
  const orientation = options.orientation ?? 'both'
  const loop = options.loop ?? true
  const allowHorizontal = orientation === 'horizontal' || orientation === 'both'
  const allowVertical = orientation === 'vertical' || orientation === 'both'

  if (options.key === 'Home') return 0
  if (options.key === 'End') return options.count - 1

  const isNext =
    (allowHorizontal && options.key === 'ArrowRight') ||
    (allowVertical && options.key === 'ArrowDown')
  const isPrev =
    (allowHorizontal && options.key === 'ArrowLeft') ||
    (allowVertical && options.key === 'ArrowUp')

  if (isNext) {
    if (current + 1 < options.count) return current + 1
    return loop ? 0 : options.count - 1
  }
  if (isPrev) {
    if (current - 1 >= 0) return current - 1
    return loop ? options.count - 1 : 0
  }
  return null
}

/**
 * Handle `onKeyDown` on a `role="radiogroup"` or `role="tablist"` container,
 * moving selection and focus cleanly on Arrow / Home / End keys.
 */
export function handleRovingSelectionKeyDown(
  event: {
    readonly key: string
    readonly currentTarget: HTMLElement
    preventDefault: () => void
    stopPropagation?: () => void
  },
  options: {
    readonly currentIndex: number
    readonly count: number
    readonly itemSelector: string
    readonly orientation?: 'horizontal' | 'vertical' | 'both'
    readonly onSelectIndex: (nextIndex: number) => void
  },
): boolean {
  const nextIndex = resolveRovingSelectionIndex({
    key: event.key,
    currentIndex: options.currentIndex,
    count: options.count,
    orientation: options.orientation,
  })
  if (nextIndex === null) return false
  event.preventDefault()
  event.stopPropagation?.()
  if (nextIndex !== options.currentIndex) {
    options.onSelectIndex(nextIndex)
  }
  const items = event.currentTarget.querySelectorAll<HTMLElement>(options.itemSelector)
  items[nextIndex]?.focus({ preventScroll: true })
  return true
}
