/**
 * Pure keyboard navigation logic for `ContextMenu`, supporting both standard
 * `menuitem` entries and Protocol v2 custom settings (`menuitemradio`,
 * `switch`, `select`, `input`).
 */

export const CONTEXT_MENU_TABBABLE_SELECTOR = [
  'button[role="menuitem"]:not(:disabled)',
  'button[role="menuitemradio"]:not(:disabled)',
  'button[role="switch"]:not(:disabled)',
  'button:not(:disabled)',
  'select:not(:disabled)',
  'input:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

export interface ContextMenuKeyInput {
  readonly key: string
  readonly shiftKey?: boolean
  readonly isFormInput: boolean
  readonly count: number
  readonly currentIndex: number
}

export type ContextMenuKeyAction =
  | { readonly kind: 'none' }
  | { readonly kind: 'focus'; readonly index: number }

/**
 * Resolves the next focus target index for `Tab`, `Shift+Tab`, `ArrowDown`,
 * `ArrowUp`, `Home`, and `End` inside an open `ContextMenu`.
 *
 * - `Tab` / `Shift+Tab` always cycles cleanly through all enabled controls in
 *   the menu (including Protocol v2 custom settings such as `menuitemradio`,
 *   `switch`, `select`, and `input`) instead of dismissing the menu.
 * - `ArrowDown` / `ArrowUp` / `Home` / `End` traverse all enabled controls when
 *   focus is not inside a native form input (`input` / `textarea` / `select`),
 *   preserving native arrow editing inside form controls.
 */
export function resolveContextMenuKeyAction(
  input: ContextMenuKeyInput,
): ContextMenuKeyAction {
  const { key, shiftKey = false, isFormInput, count, currentIndex } = input
  if (count <= 0) return { kind: 'none' }

  if (key === 'Tab') {
    if (shiftKey) {
      const prevIndex = currentIndex <= 0 ? count - 1 : currentIndex - 1
      return { kind: 'focus', index: prevIndex }
    }
    const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % count
    return { kind: 'focus', index: nextIndex }
  }

  if (isFormInput) {
    return { kind: 'none' }
  }

  if (key === 'ArrowDown') {
    const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % count
    return { kind: 'focus', index: nextIndex }
  }
  if (key === 'ArrowUp') {
    const prevIndex = currentIndex <= 0 ? count - 1 : currentIndex - 1
    return { kind: 'focus', index: prevIndex }
  }
  if (key === 'Home') {
    return { kind: 'focus', index: 0 }
  }
  if (key === 'End') {
    return { kind: 'focus', index: count - 1 }
  }

  return { kind: 'none' }
}
