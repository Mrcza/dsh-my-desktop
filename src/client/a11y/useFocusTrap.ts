/**
 * Minimal stacked focus trap for modal dialogs/drawers.
 *
 * - Pushes onto a module-level stack so nested dialogs (e.g. the shortcut
 *   conflict confirmation inside the settings drawer) own Tab navigation.
 * - Focuses the first focusable control (or an explicit initial target) on open.
 * - Cycles Tab/Shift+Tab inside the container and pulls escaped focus back into
 *   the container on both forward Tab and Shift+Tab.
 * - Avoids hijacking focus when the user is interacting with an external DSH /
 *   Radix / Floating-UI portal dropdown (e.g. host select/popover menus).
 * - Restores focus to the previously focused element on close.
 */
import type React from 'react'
import { useLayoutEffect, useRef } from 'react'
import {
  EXTERNAL_PORTAL_SELECTOR,
  isFocusInsideExternalPortal,
  isTabbableElement,
  resolveFocusTrapTabAction,
  type FocusTrapContainerLike,
  type FocusTrapElementLike,
  type FocusTrapTabAction,
} from './focus-trap-logic.ts'

export {
  EXTERNAL_PORTAL_SELECTOR,
  isFocusInsideExternalPortal,
  isTabbableElement,
  resolveFocusTrapTabAction,
  type FocusTrapContainerLike,
  type FocusTrapElementLike,
  type FocusTrapTabAction,
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

interface FocusTrapEntry {
  readonly id: symbol
  readonly container: HTMLElement
  readonly restore: HTMLElement | null
}

const trapStack: FocusTrapEntry[] = []

export interface FocusTrapOptions {
  readonly initialFocusRef?: React.RefObject<HTMLElement | null>
  readonly initialFocusSelector?: string
  /** Skip moving focus (caller already manages initial focus). */
  readonly skipInitialFocus?: boolean
  /** Skip restoring focus on close (caller already manages it). */
  readonly skipRestoreFocus?: boolean
  /**
   * Explicit opener to restore focus to when the element focused at open time
   * has been unmounted meanwhile (e.g. a transient context-menu item that
   * launched the dialog). Falls back to the element focused at open time.
   */
  readonly restoreFocusRef?: React.RefObject<HTMLElement | null>
}

function visibleFocusables(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      isTabbableElement(el) &&
      el.getClientRects().length > 0 &&
      el.getAttribute('aria-hidden') !== 'true' &&
      !el.hasAttribute('inert') &&
      !el.closest('[inert]'),
  )
}

export function useFocusTrap(
  active: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
  options?: FocusTrapOptions,
): void {
  const optionsRef = useRef(options)
  optionsRef.current = options

  useLayoutEffect(() => {
    if (!active) return undefined
    const container = containerRef.current
    if (!container || typeof document === 'undefined') return undefined

    const entry: FocusTrapEntry = {
      id: Symbol('my-desktop-focus-trap'),
      container,
      restore: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    }
    trapStack.push(entry)

    const focusInitial = (): void => {
      if (trapStack[trapStack.length - 1] !== entry) return
      const opts = optionsRef.current
      if (opts?.skipInitialFocus) return
      const explicit = opts?.initialFocusRef?.current
      if (explicit && explicit.isConnected) {
        explicit.focus({ preventScroll: true })
        return
      }
      if (opts?.initialFocusSelector) {
        const selectorTarget = container.querySelector<HTMLElement>(opts.initialFocusSelector)
        if (selectorTarget && selectorTarget.isConnected) {
          selectorTarget.focus({ preventScroll: true })
          return
        }
      }
      const focusables = visibleFocusables(container)
      if (focusables[0]) {
        focusables[0].focus({ preventScroll: true })
        return
      }
      if (!container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1')
      container.focus({ preventScroll: true })
    }

    focusInitial()
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab' || trapStack[trapStack.length - 1] !== entry) return
      const action = resolveFocusTrapTabAction({
        shiftKey: event.shiftKey,
        activeEl: document.activeElement,
        container,
        focusables: visibleFocusables(container),
      })
      if (action.kind === 'focus-container') {
        event.preventDefault()
        container.focus({ preventScroll: true })
      } else if (action.kind === 'focus-target') {
        event.preventDefault()
        action.target.focus({ preventScroll: true })
      }
    }
    document.addEventListener('keydown', onKeyDown, true)

    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      const idx = trapStack.indexOf(entry)
      if (idx >= 0) trapStack.splice(idx, 1)
      if (optionsRef.current?.skipRestoreFocus) return
      const explicit = optionsRef.current?.restoreFocusRef?.current ?? null
      const restoreTarget =
        explicit !== null && explicit.isConnected ? explicit : entry.restore
      if (restoreTarget && restoreTarget.isConnected) {
        const activeEl = document.activeElement
        if (!activeEl || activeEl === document.body || container.contains(activeEl)) {
          restoreTarget.focus({ preventScroll: true })
        }
      }
    }
  }, [active, containerRef])
}
