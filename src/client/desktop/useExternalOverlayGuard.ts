/**
 * React hook wrapping `observeExternalOverlayState` for `MyDesktopView`.
 */
import { useEffect, useState, type RefObject } from 'react'
import { observeExternalOverlayState } from './window-drag.ts'

/**
 * Track whether an external modal/dialog is currently blocking the header
 * window-drag region. When `enabled` is `false`, no `MutationObserver` is
 * attached and the hook returns `false`.
 */
export function useExternalOverlayGuard(
  enabled: boolean,
  rootRef: RefObject<HTMLElement | null>,
): boolean {
  const [externalOverlayOpen, setExternalOverlayOpen] = useState(false)

  useEffect(() => {
    if (!enabled) {
      setExternalOverlayOpen(false)
      return
    }
    if (typeof document === 'undefined') {
      setExternalOverlayOpen(false)
      return
    }
    return observeExternalOverlayState({
      doc: document,
      rootEl: rootRef.current,
      onChange: setExternalOverlayOpen,
    })
  }, [enabled, rootRef])

  return enabled ? externalOverlayOpen : false
}
