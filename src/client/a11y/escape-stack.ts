/**
 * Unified LIFO Escape-key overlay stack for desktop modals, menus, and dialogs.
 *
 * Ensures that pressing `Escape` only dismisses the topmost active overlay
 * (e.g. ContextMenu above FolderModal, or IconCustomizeDialog above FolderModal)
 * instead of relying on DOM listener registration order.
 */

export type EscapeLayerHandler = (event: KeyboardEvent) => boolean | void

interface EscapeLayerEntry {
  readonly id: symbol
  readonly handler: EscapeLayerHandler
}

const escapeStack: EscapeLayerEntry[] = []
let globalListenerAttached = false

/**
 * Returns true when an Escape keydown should be ignored because it was already
 * handled or belongs to an active IME composition (e.g. Chinese/Japanese/Korean
 * candidate window dismissal where `isComposing` is true or `keyCode === 229`).
 */
export function shouldIgnoreEscapeEvent(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true
  if (event.isComposing) return true
  const legacyKeyCode = (event as { readonly keyCode?: number }).keyCode
  if (legacyKeyCode === 229) return true
  return false
}

function handleWindowEscapeKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return
  if (shouldIgnoreEscapeEvent(event)) return
  dispatchEscapeKey(event)
}

function syncGlobalListener(): void {
  if (typeof window === 'undefined') return
  if (escapeStack.length > 0 && !globalListenerAttached) {
    window.addEventListener('keydown', handleWindowEscapeKeyDown, true)
    globalListenerAttached = true
  } else if (escapeStack.length === 0 && globalListenerAttached) {
    window.removeEventListener('keydown', handleWindowEscapeKeyDown, true)
    globalListenerAttached = false
  }
}

/**
 * Push a handler onto the top of the Escape stack.
 * Returns a disposer that removes only this entry from the stack.
 */
export function pushEscapeHandler(handler: EscapeLayerHandler): () => void {
  const id = Symbol('escape-layer')
  escapeStack.push({ id, handler })
  syncGlobalListener()

  let removed = false
  return () => {
    if (removed) return
    removed = true
    const idx = escapeStack.findIndex((entry) => entry.id === id)
    if (idx !== -1) {
      escapeStack.splice(idx, 1)
    }
    syncGlobalListener()
  }
}

/**
 * Dispatch an Escape keyboard event to the topmost handler on the stack.
 * If a handler returns `false`, dispatching continues to the layer beneath it;
 * returning `true` or `undefined` marks the event handled and stops propagation.
 */
export function dispatchEscapeKey(event: KeyboardEvent): boolean {
  if (shouldIgnoreEscapeEvent(event)) return false
  for (let i = escapeStack.length - 1; i >= 0; i -= 1) {
    const entry = escapeStack[i]
    if (!entry) continue
    const result = entry.handler(event)
    if (result !== false) {
      event.preventDefault?.()
      event.stopPropagation?.()
      return true
    }
  }
  return false
}

/**
 * Clear all registered Escape handlers (primarily for deterministic tests).
 */
export function clearEscapeStack(): void {
  escapeStack.length = 0
  syncGlobalListener()
}

/**
 * Inspect the number of currently active Escape layers.
 */
export function getEscapeStackSize(): number {
  return escapeStack.length
}
