/**
 * Pure focus-trap decision logic (React-free for direct Node unit testing).
 *
 * Handles forward Tab, Shift+Tab, escaped-focus pull-back, empty focusable
 * lists, and external DSH / Radix / Floating-UI portal dropdown coexistence.
 */

export const EXTERNAL_PORTAL_SELECTOR = [
  '[data-radix-popper-content-wrapper]',
  '[data-radix-menu-content]',
  '[data-radix-select-content]',
  '[data-floating-ui-portal]',
  '[data-dsh-portal]',
  '[data-popover-content]',
  '[data-select-content]',
  '[role="listbox"]',
  '[role="menu"]',
].join(',')

export type FocusTrapTabAction<T = HTMLElement> =
  | { readonly kind: 'ignore' }
  | { readonly kind: 'focus-container' }
  | { readonly kind: 'focus-target'; readonly target: T }

export interface FocusTrapElementLike {
  readonly closest?: (selector: string) => unknown
  readonly tabIndex?: number
}

export interface FocusTrapContainerLike {
  readonly contains: (node: Node | null) => boolean
}

/**
 * Returns true when an element is reachable via sequential Tab navigation
 * (excludes negative `tabIndex`, e.g. roving-tabindex inactive items).
 */
export function isTabbableElement(el: FocusTrapElementLike | null | undefined): boolean {
  if (!el) return false
  if (typeof el.tabIndex === 'number' && el.tabIndex < 0) return false
  return true
}

/**
 * Returns true when `activeEl` lives outside `container` inside an external
 * portal dropdown/menu (such as a DSH host Radix/Floating-UI select or popover),
 * so the focus trap should not steal Tab navigation from that portal.
 */
export function isFocusInsideExternalPortal(
  activeEl: FocusTrapElementLike | null | undefined,
  container: FocusTrapContainerLike,
): boolean {
  if (!activeEl || container.contains(activeEl as Node | null)) return false
  if (typeof activeEl.closest !== 'function') return false
  return Boolean(activeEl.closest(EXTERNAL_PORTAL_SELECTOR))
}

/**
 * Pure Tab-handling decision for the focus trap.
 * Handles forward Tab, Shift+Tab, escaped focus pull-back, empty focusable lists,
 * and external portal dropdown coexistence.
 */
export function resolveFocusTrapTabAction<T extends FocusTrapElementLike>(params: {
  readonly shiftKey: boolean
  readonly activeEl: FocusTrapElementLike | null | undefined
  readonly container: FocusTrapContainerLike
  readonly focusables: readonly T[]
}): FocusTrapTabAction<T> {
  const { shiftKey, activeEl, container, focusables } = params
  if (isFocusInsideExternalPortal(activeEl, container)) {
    return { kind: 'ignore' }
  }
  if (focusables.length === 0) {
    return { kind: 'focus-container' }
  }
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  if (!first || !last) return { kind: 'ignore' }

  const inside =
    activeEl !== null && activeEl !== undefined && container.contains(activeEl as Node | null)
  if (shiftKey) {
    if (!inside || activeEl === first || activeEl === (container as unknown)) {
      return { kind: 'focus-target', target: last }
    }
    return { kind: 'ignore' }
  }
  if (!inside || activeEl === last) {
    return { kind: 'focus-target', target: first }
  }
  return { kind: 'ignore' }
}
