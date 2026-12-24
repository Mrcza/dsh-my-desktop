import type React from 'react'
import { useEffect, useRef } from 'react'

export interface TileLongPressPoint {
  readonly clientX: number
  readonly clientY: number
}

export interface UseTileLongPressOptions {
  /** Disable long-press triggering (e.g. while in Jiggle Edit Mode). */
  readonly disabled?: boolean
  /** Hold duration in ms before triggering the context menu. Defaults to 500ms. */
  readonly delayMs?: number
  /** Pointer movement threshold in px that cancels the pending long-press. Defaults to 6px. */
  readonly moveThresholdPx?: number
  readonly onLongPress: (point: TileLongPressPoint) => void
}

export interface UseTileLongPressResult {
  /**
   * Call at the top of `onClick`. Returns `true` if a long-press just fired and
   * the synthetic click should be suppressed.
   */
  readonly consumeLongPressClick: () => boolean
  readonly onPointerDown: (event: React.PointerEvent<HTMLElement>) => void
  readonly onPointerMove: (event: React.PointerEvent<HTMLElement>) => void
  readonly onPointerUp: () => void
  readonly onPointerCancel: () => void
}

/**
 * Shared touch/pen long-press gesture hook for AppIconTile and FolderTile.
 * Mouse right-click is handled natively by `onContextMenu`, so mouse pointers
 * bypass the timer cleanly.
 */
export function useTileLongPress({
  disabled = false,
  delayMs = 500,
  moveThresholdPx = 6,
  onLongPress,
}: UseTileLongPressOptions): UseTileLongPressResult {
  const longPressTimerRef = useRef<number | null>(null)
  const longPressResetTimerRef = useRef<number | null>(null)
  const longPressFiredRef = useRef(false)
  const pressOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null)
  const onLongPressRef = useRef(onLongPress)
  onLongPressRef.current = onLongPress

  const clearLongPress = (): void => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    pressOriginRef.current = null
  }

  const clearLongPressReset = (): void => {
    if (longPressResetTimerRef.current !== null) {
      window.clearTimeout(longPressResetTimerRef.current)
      longPressResetTimerRef.current = null
    }
  }

  useEffect(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
      if (longPressResetTimerRef.current !== null) {
        window.clearTimeout(longPressResetTimerRef.current)
        longPressResetTimerRef.current = null
      }
    },
    [],
  )

  return {
    consumeLongPressClick: () => {
      if (!longPressFiredRef.current) return false
      longPressFiredRef.current = false
      clearLongPressReset()
      return true
    },
    onPointerDown: (event) => {
      clearLongPressReset()
      longPressFiredRef.current = false
      if (disabled || event.pointerType === 'mouse') return
      clearLongPress()
      const rect = event.currentTarget.getBoundingClientRect()
      pressOriginRef.current = {
        x: event.clientX,
        y: event.clientY,
        pointerId: event.pointerId,
      }
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null
        if (!pressOriginRef.current) return
        pressOriginRef.current = null
        longPressFiredRef.current = true
        onLongPressRef.current({
          clientX: rect.left + rect.width / 2,
          clientY: rect.top + rect.height / 2,
        })
      }, delayMs)
    },
    onPointerMove: (event) => {
      const origin = pressOriginRef.current
      if (!origin || origin.pointerId !== event.pointerId) return
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > moveThresholdPx) {
        clearLongPress()
      }
    },
    onPointerUp: () => {
      clearLongPress()
      if (longPressFiredRef.current) {
        clearLongPressReset()
        longPressResetTimerRef.current = window.setTimeout(() => {
          longPressResetTimerRef.current = null
          longPressFiredRef.current = false
        }, 0)
      }
    },
    onPointerCancel: () => {
      clearLongPress()
      clearLongPressReset()
      longPressFiredRef.current = false
    },
  }
}
