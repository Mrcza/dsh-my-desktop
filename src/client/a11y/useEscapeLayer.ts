/**
 * React hook registering an overlay onto the unified LIFO Escape stack.
 */
import { useEffect, useRef } from 'react'
import { pushEscapeHandler, type EscapeLayerHandler } from './escape-stack.ts'

/**
 * Register an Escape handler while `active` is true. Updating `onEscape`
 * does not reorder the layer in the stack.
 */
export function useEscapeLayer(active: boolean, onEscape: EscapeLayerHandler): void {
  const handlerRef = useRef(onEscape)
  handlerRef.current = onEscape

  useEffect(() => {
    if (!active) return
    return pushEscapeHandler((event) => handlerRef.current(event))
  }, [active])
}
