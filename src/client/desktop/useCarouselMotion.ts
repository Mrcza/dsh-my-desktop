/**
 * Shared carousel sliding, 110ms rubber-band edge bounce, and touch swipe hook
 * reused by Classic/Free desktop stages and each independent Split-Zone carousel.
 */
import type React from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './motion-state.ts'
import {
  WHEEL_EDGE_BOUNCE_HOLD_MS,
  WHEEL_EDGE_BOUNCE_PX,
  type WheelDirection,
} from './wheel-paging.ts'

export const SWIPE_MIN_DISTANCE_PX = 44
export const SWIPE_HORIZONTAL_RATIO = 1.4

export type SwipeGestureOutcome =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'flip'
      readonly direction: WheelDirection
      readonly nextPage: number
    }
  | {
      readonly kind: 'edge-bounce'
      readonly direction: WheelDirection
    }

export interface ResolveTouchSwipeInput {
  readonly pointerType: string
  readonly dx: number
  readonly dy: number
  readonly currentPage: number
  readonly pageCount: number
  readonly isDragActive?: boolean
}

/**
 * Pure horizontal touch-swipe evaluator.
 *
 * Accepts only `pointerType === 'touch'` gestures with `|dx| >= 44px` and
 * `|dx| > |dy| * 1.4` when no desktop item drag is active.
 */
export function resolveTouchSwipeOutcome(input: ResolveTouchSwipeInput): SwipeGestureOutcome {
  const { pointerType, dx, dy, currentPage, pageCount, isDragActive } = input
  if (pointerType !== 'touch' || isDragActive === true || pageCount <= 1) {
    return { kind: 'none' }
  }
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return { kind: 'none' }
  }
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  if (absX < SWIPE_MIN_DISTANCE_PX || absX <= absY * SWIPE_HORIZONTAL_RATIO) {
    return { kind: 'none' }
  }
  // Swiping left (negative dx) advances forward (+1); swiping right goes back (-1).
  const direction: WheelDirection = dx < 0 ? 1 : -1
  const nextPage = currentPage + direction
  if (nextPage < 0 || nextPage >= pageCount) {
    return { kind: 'edge-bounce', direction }
  }
  return { kind: 'flip', direction, nextPage }
}

export interface UseCarouselMotionOptions {
  readonly pageIndex: number
  readonly pageCount: number
  readonly reduceMotion?: boolean
  readonly onPageChange?: (nextPageIndex: number) => void
  readonly isDragActive?: boolean
}

export interface UseCarouselMotionResult {
  readonly isSliding: boolean
  readonly edgeBounceOffsetPx: number
  readonly edgeBounceDir: WheelDirection | null
  readonly triggerEdgeBounce: (direction: WheelDirection) => void
  readonly clearEdgeBounce: () => void
  readonly handleTransitionEnd: (event: React.TransitionEvent<HTMLDivElement>) => void
  readonly onSwipePointerDown: (event: React.PointerEvent<HTMLElement>) => void
  readonly onSwipePointerUp: (event: React.PointerEvent<HTMLElement>) => void
  readonly onSwipePointerCancel: (event: React.PointerEvent<HTMLElement>) => void
}

interface TouchSwipeOrigin {
  readonly pointerId: number
  readonly startX: number
  readonly startY: number
}

/**
 * Manages horizontal carousel slide state, 110ms rubber-band edge-bounce,
 * and touch-only horizontal swipe paging for a single desktop viewport.
 */
export function useCarouselMotion(options: UseCarouselMotionOptions): UseCarouselMotionResult {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [isSliding, setIsSliding] = useState(false)
  const [edgeBounceOffsetPx, setEdgeBounceOffsetPx] = useState(0)
  const [edgeBounceDir, setEdgeBounceDir] = useState<WheelDirection | null>(null)

  const prevPageIndexRef = useRef(options.pageIndex)
  const slideEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const edgeBounceHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const edgeBounceClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const swipeOriginRef = useRef<TouchSwipeOrigin | null>(null)

  const clearSlideEndTimer = useCallback((): void => {
    if (slideEndTimerRef.current !== null) {
      clearTimeout(slideEndTimerRef.current)
      slideEndTimerRef.current = null
    }
  }, [])

  const clearEdgeBounceTimers = useCallback((): void => {
    if (edgeBounceHoldTimerRef.current !== null) {
      clearTimeout(edgeBounceHoldTimerRef.current)
      edgeBounceHoldTimerRef.current = null
    }
    if (edgeBounceClearTimerRef.current !== null) {
      clearTimeout(edgeBounceClearTimerRef.current)
      edgeBounceClearTimerRef.current = null
    }
  }, [])

  const clearEdgeBounce = useCallback((): void => {
    clearEdgeBounceTimers()
    setEdgeBounceOffsetPx(0)
    setEdgeBounceDir(null)
  }, [clearEdgeBounceTimers])

  const triggerEdgeBounce = useCallback(
    (direction: WheelDirection): void => {
      if (prefersReducedMotion(optionsRef.current.reduceMotion)) return
      clearEdgeBounceTimers()
      clearSlideEndTimer()
      setIsSliding(true)
      setEdgeBounceDir(direction)
      setEdgeBounceOffsetPx(-direction * WHEEL_EDGE_BOUNCE_PX)
      edgeBounceHoldTimerRef.current = setTimeout(() => {
        edgeBounceHoldTimerRef.current = null
        setEdgeBounceOffsetPx(0)
        setEdgeBounceDir(null)
      }, WHEEL_EDGE_BOUNCE_HOLD_MS)
      edgeBounceClearTimerRef.current = setTimeout(() => {
        edgeBounceClearTimerRef.current = null
        if (slideEndTimerRef.current === null) {
          setIsSliding(false)
        }
      }, WHEEL_EDGE_BOUNCE_HOLD_MS + 420)
    },
    [clearEdgeBounceTimers, clearSlideEndTimer],
  )

  useEffect(() => {
    if (prevPageIndexRef.current !== options.pageIndex) {
      prevPageIndexRef.current = options.pageIndex
      clearEdgeBounce()
      setIsSliding(true)
      clearSlideEndTimer()
      slideEndTimerRef.current = setTimeout(() => {
        slideEndTimerRef.current = null
        setIsSliding(false)
      }, 460)
    }
  }, [options.pageIndex, clearEdgeBounce, clearSlideEndTimer])

  useEffect(() => {
    if (options.isDragActive) {
      swipeOriginRef.current = null
    }
  }, [options.isDragActive])

  useEffect(() => clearSlideEndTimer, [clearSlideEndTimer])
  useEffect(() => clearEdgeBounceTimers, [clearEdgeBounceTimers])

  const handleTransitionEnd = useCallback(
    (event: React.TransitionEvent<HTMLDivElement>): void => {
      if (event.target !== event.currentTarget || event.propertyName !== 'transform') return
      clearSlideEndTimer()
      setIsSliding(false)
    },
    [clearSlideEndTimer],
  )

  const onSwipePointerDown = useCallback((event: React.PointerEvent<HTMLElement>): void => {
    if (event.pointerType !== 'touch' || optionsRef.current.isDragActive) {
      swipeOriginRef.current = null
      return
    }
    if (swipeOriginRef.current !== null && swipeOriginRef.current.pointerId !== event.pointerId) {
      // Multi-touch cancels single-finger swipe paging.
      swipeOriginRef.current = null
      return
    }
    swipeOriginRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    }
  }, [])

  const onSwipePointerUp = useCallback(
    (event: React.PointerEvent<HTMLElement>): void => {
      const origin = swipeOriginRef.current
      if (!origin || origin.pointerId !== event.pointerId) return
      swipeOriginRef.current = null
      const live = optionsRef.current
      const outcome = resolveTouchSwipeOutcome({
        pointerType: event.pointerType,
        dx: event.clientX - origin.startX,
        dy: event.clientY - origin.startY,
        currentPage: live.pageIndex,
        pageCount: live.pageCount,
        isDragActive: live.isDragActive,
      })
      if (outcome.kind === 'flip') {
        live.onPageChange?.(outcome.nextPage)
      } else if (outcome.kind === 'edge-bounce') {
        triggerEdgeBounce(outcome.direction)
      }
    },
    [triggerEdgeBounce],
  )

  const onSwipePointerCancel = useCallback((event: React.PointerEvent<HTMLElement>): void => {
    if (swipeOriginRef.current?.pointerId === event.pointerId) {
      swipeOriginRef.current = null
    }
  }, [])

  return {
    isSliding,
    edgeBounceOffsetPx,
    edgeBounceDir,
    triggerEdgeBounce,
    clearEdgeBounce,
    handleTransitionEnd,
    onSwipePointerDown,
    onSwipePointerUp,
    onSwipePointerCancel,
  }
}
