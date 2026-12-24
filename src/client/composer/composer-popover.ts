/**
 * Detection helpers for DSH composer popovers/menus.
 *
 * DSH renders menus in portals positioned with `position: fixed` (or CSS
 * anchor positioning), where `offsetParent` is `null` even while visible.
 * Visibility therefore has to be checked from layout rects and computed style.
 */

/** Popup/menu containers DSH renders for composer pickers and command menus. */
export const COMPOSER_POPOVER_SELECTOR = [
  '[data-menu-popup]',
  '[data-model-menu]',
  '[data-dsh-menu="true"]',
  '[data-dsh-popover="true"]',
  '[role="menu"]',
  '[role="listbox"]',
].join(', ')

export const COMPOSER_DIALOG_SELECTOR = '[role="dialog"], [role="alertdialog"]'

/** Structural element subset used by the pure visibility check (HTMLElement satisfies it). */
export interface PopoverElementLike {
  readonly isConnected?: boolean
  readonly hidden?: boolean
  getClientRects(): ArrayLike<unknown>
  getAttribute(name: string): string | null
  closest(selector: string): unknown
}

export interface PopoverComputedStyle {
  readonly display: string
  readonly visibility: string
}

export type PopoverStyleReader<T extends PopoverElementLike> = (
  element: T,
) => PopoverComputedStyle | null

export function isVisiblePopoverElement<T extends PopoverElementLike>(
  element: T,
  readStyle: PopoverStyleReader<T>,
): boolean {
  if (element.isConnected === false) return false
  if (element.hidden === true) return false
  if (element.getAttribute('aria-hidden') === 'true') return false
  if (element.getAttribute('inert') !== null) return false
  if (element.closest('[hidden], [inert]') !== null) return false
  if (element.getClientRects().length === 0) return false
  const style = readStyle(element)
  if (
    style !== null &&
    (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse')
  ) {
    return false
  }
  return true
}

export function findVisiblePopover<T extends PopoverElementLike>(
  nodes: Iterable<T>,
  readStyle: PopoverStyleReader<T>,
): T | null {
  for (const node of nodes) {
    if (isVisiblePopoverElement(node, readStyle)) return node
  }
  return null
}

function readBrowserStyle(element: HTMLElement): PopoverComputedStyle | null {
  if (typeof getComputedStyle !== 'function') return null
  const style = getComputedStyle(element)
  return { display: style.display, visibility: style.visibility }
}

/**
 * Whether any external (non-Spotlight) modal dialog (`[role="dialog"]` or
 * `[role="alertdialog"]`) is currently visible in the document.
 *
 * Used by `MyDesktopView`'s global `keydown` handler so pressing `/`,
 * `Ctrl/Cmd+K`, `Escape`, or arrow keys while DSH Settings or another plugin's
 * dialog is open does not interfere with that dialog.
 */
export function hasOpenExternalDialog(
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
  readStyle: PopoverStyleReader<HTMLElement> = readBrowserStyle,
): boolean {
  if (doc === undefined) return false
  const dialogs = Array.from(doc.querySelectorAll<HTMLElement>(COMPOSER_DIALOG_SELECTOR)).filter(
    (node) => node.dataset.spotlightDialog !== 'true',
  )
  return findVisiblePopover(dialogs, readStyle) !== null
}

/**
 * Whether a DSH composer popover/menu (or secondary dialog) is open, so Esc
 * should close that layer first rather than collapsing Spotlight.
 *
 * `dialogEl` may be null; in that case only document-level popup checks run.
 */
export function hasOpenComposerPopover(
  dialogEl: HTMLElement | null,
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
  readStyle: PopoverStyleReader<HTMLElement> = readBrowserStyle,
): boolean {
  if (
    dialogEl !== null &&
    dialogEl.querySelector('[aria-expanded="true"][aria-haspopup]') !== null
  ) {
    return true
  }
  if (doc === undefined) return false
  const popups = Array.from(doc.querySelectorAll<HTMLElement>(COMPOSER_POPOVER_SELECTOR)).filter(
    (node) => node.dataset.spotlightSearchResults !== 'true',
  )
  if (findVisiblePopover(popups, readStyle) !== null) return true
  const dialogs = Array.from(doc.querySelectorAll<HTMLElement>(COMPOSER_DIALOG_SELECTOR)).filter(
    (node) => node !== dialogEl && node.dataset.spotlightDialog !== 'true',
  )
  return findVisiblePopover(dialogs, readStyle) !== null
}

/**
 * Capture-to-bubble Escape guard preventing a single `Esc` keypress from
 * closing both an open DSH composer popover AND the entire Spotlight sheet.
 *
 * Usage:
 * - In a **capture-phase** `keydown` listener, call `guard.recordCapture(event, hasOpenPopover)`.
 * - In a **bubble-phase** `keydown` listener, call `guard.shouldIgnoreBubble(event, hasOpenPopover)`.
 */
export interface EscDoubleCloseGuard {
  recordCapture(event: object, popoverOpenAtCapture: boolean): void
  shouldIgnoreBubble(event: object, popoverOpenAtBubble: boolean): boolean
  reset(): void
}

export function createEscDoubleCloseGuard(): EscDoubleCloseGuard {
  let consumedEvent: object | null = null
  return {
    recordCapture(event: object, popoverOpenAtCapture: boolean): void {
      consumedEvent = popoverOpenAtCapture ? event : null
    },
    shouldIgnoreBubble(event: object, popoverOpenAtBubble: boolean): boolean {
      const matchedCapture = consumedEvent === event
      if (matchedCapture) {
        consumedEvent = null
      }
      return matchedCapture || popoverOpenAtBubble
    },
    reset(): void {
      consumedEvent = null
    },
  }
}
