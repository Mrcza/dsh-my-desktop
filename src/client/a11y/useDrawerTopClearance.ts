/**
 * Reactive hook tracking host top titlebar clearance while a portaled side
 * drawer (`SettingsDrawer` or `WidgetGalleryDrawer`) is open.
 */
import { useEffect, useState } from 'react'
import {
  resolveDrawerTopClearance,
  type DrawerClearanceWindowLike,
} from './drawer-clearance.ts'

function measureCurrentClearance(): number {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 0
  return resolveDrawerTopClearance(document, window as DrawerClearanceWindowLike)
}

/**
 * Return the current top clearance in pixels for a floating side drawer.
 * Updates on open, window `resize`, and `windowControlsOverlay` geometry changes.
 */
export function useDrawerTopClearance(open: boolean): number {
  const [clearance, setClearance] = useState<number>(() =>
    open ? measureCurrentClearance() : 0,
  )

  useEffect(() => {
    if (!open || typeof document === 'undefined' || typeof window === 'undefined') {
      setClearance(0)
      return
    }

    const update = (): void => {
      const next = measureCurrentClearance()
      setClearance((prev) => (prev === next ? prev : next))
    }

    update()
    window.addEventListener('resize', update)
    const wco = (window as DrawerClearanceWindowLike).navigator?.windowControlsOverlay
    wco?.addEventListener?.('geometrychange', update)

    return () => {
      window.removeEventListener('resize', update)
      wco?.removeEventListener?.('geometrychange', update)
    }
  }, [open])

  return open ? clearance : 0
}
