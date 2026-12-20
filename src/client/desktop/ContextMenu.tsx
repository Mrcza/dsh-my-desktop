/**
 * Frosted glass context menu for desktop app icons, folders, and widgets.
 * Portaled to `document.body` with automatic viewport edge clamping,
 * singleton mutual exclusion across instances, and full keyboard
 * (Arrow / Home / End / Escape / Tab) + outside-pointer dismissal.
 */
import type React from 'react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { GlassStylePreset, WidgetSize } from '../../shared/types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'

export type ContextMenuActionItem =
  | {
      readonly kind: 'action'
      readonly id: string
      readonly label: string
      readonly danger?: boolean
      readonly disabled?: boolean
      readonly icon?: React.ReactNode
      readonly onSelect: () => void
    }
  | {
      readonly kind: 'separator'
      readonly id: string
    }
  | {
      readonly kind: 'sizes'
      readonly id: string
      readonly label: string
      readonly sizes: readonly WidgetSize[]
      readonly currentSize: WidgetSize
      readonly onSelectSize: (size: WidgetSize) => void
    }
  | {
      readonly kind: 'custom'
      readonly id: string
      readonly render: () => React.ReactNode
    }

export interface ContextMenuState {
  readonly x: number
  readonly y: number
  readonly items: readonly ContextMenuActionItem[]
  readonly ariaLabel?: string
}

export interface ContextMenuProps {
  readonly menu: ContextMenuState | null
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  readonly onClose: () => void
  readonly t?: MyDesktopTranslateFn
}

const VIEWPORT_MARGIN = 12

/** Ensures only one portaled ContextMenu can be open at any time. */
let activeContextMenuEntry: { readonly id: symbol; readonly close: () => void } | null = null

function isFormInputElement(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

/**
 * Portaled context menu clamped safely inside viewport bounds.
 */
export function ContextMenu({
  menu,
  colorScheme,
  glassStyle = 'balanced',
  onClose,
}: ContextMenuProps): React.ReactElement | null {
  const menuRef = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const isOpen = menu !== null
  const anchorX = menu?.x ?? 0
  const anchorY = menu?.y ?? 0
  const itemCount = menu?.items.length ?? 0

  useLayoutEffect(() => {
    if (!isOpen) {
      setPosition(null)
      return
    }
    const el = menuRef.current
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    const width = el?.offsetWidth ?? 224
    const height = el?.offsetHeight ?? 200
    const left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(anchorX, vw - width - VIEWPORT_MARGIN),
    )
    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(anchorY, vh - height - VIEWPORT_MARGIN),
    )
    setPosition({ left, top })
  }, [isOpen, anchorX, anchorY, itemCount])

  useEffect(() => {
    if (!isOpen) return
    const entryId = Symbol('my-desktop-context-menu')
    const selfClose = (): void => {
      onCloseRef.current()
    }
    if (activeContextMenuEntry && activeContextMenuEntry.id !== entryId) {
      activeContextMenuEntry.close()
    }
    activeContextMenuEntry = { id: entryId, close: selfClose }

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      restoreFocusRef.current = document.activeElement
    }
    const focusFrame = window.requestAnimationFrame(() => {
      menuRef.current
        ?.querySelector<HTMLButtonElement>('button[role="menuitem"]:not(:disabled)')
        ?.focus({ preventScroll: true })
    })

    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (target instanceof Node && menuRef.current?.contains(target)) return
      onCloseRef.current()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key === 'Tab') {
        event.preventDefault()
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp' ||
        event.key === 'Home' ||
        event.key === 'End'
      ) {
        if (isFormInputElement(document.activeElement)) return
        const buttons = menuRef.current?.querySelectorAll<HTMLButtonElement>(
          'button[role="menuitem"]:not(:disabled)',
        )
        if (!buttons || buttons.length === 0) return
        event.preventDefault()
        const list = Array.from(buttons)
        const currentIndex = list.indexOf(document.activeElement as HTMLButtonElement)
        let nextIndex = 0
        if (event.key === 'ArrowDown') {
          nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % list.length
        } else if (event.key === 'ArrowUp') {
          nextIndex = currentIndex <= 0 ? list.length - 1 : currentIndex - 1
        } else if (event.key === 'End') {
          nextIndex = list.length - 1
        }
        list[nextIndex]?.focus()
      }
    }
    const onWindowDismiss = (): void => {
      onCloseRef.current()
    }

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', onWindowDismiss)
    window.addEventListener('blur', onWindowDismiss)
    return () => {
      if (activeContextMenuEntry?.id === entryId) {
        activeContextMenuEntry = null
      }
      window.cancelAnimationFrame(focusFrame)
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', onWindowDismiss)
      window.removeEventListener('blur', onWindowDismiss)
      const target = restoreFocusRef.current
      restoreFocusRef.current = null
      if (target && target.isConnected) {
        const activeEl = document.activeElement
        if (!activeEl || activeEl === document.body || menuRef.current?.contains(activeEl)) {
          target.focus({ preventScroll: true })
        }
      }
    }
  }, [isOpen])

  if (!menu || typeof document === 'undefined') return null

  const left = position?.left ?? menu.x
  const top = position?.top ?? menu.y

  const content = (
    <>
      <div
        className="dsh-lp-context-menu-backdrop"
        data-no-drag="true"
        aria-hidden="true"
        onPointerDown={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onClose()
        }}
      />
      <div
        ref={menuRef}
        role="menu"
        aria-label={menu.ariaLabel}
        className="dsh-lp-context-menu"
        data-color-scheme={colorScheme}
        data-glass-style={glassStyle}
        style={{ left, top }}
        onContextMenu={(event) => {
          event.preventDefault()
          onClose()
        }}
      >
        {menu.items.map((entry) => {
          if (entry.kind === 'separator') {
            return <div key={entry.id} role="separator" className="dsh-lp-menu-sep" />
          }
          if (entry.kind === 'custom') {
            return (
              <div key={entry.id} className="dsh-lp-menu-custom" data-lp-menu-custom="true">
                {entry.render()}
              </div>
            )
          }
          if (entry.kind === 'sizes') {
            return (
              <div key={entry.id}>
                <div className="dsh-lp-menu-section-label">{entry.label}</div>
                <div className="dsh-lp-menu-size-row">
                  {entry.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      role="menuitem"
                      className="dsh-lp-menu-size-chip"
                      data-active={size === entry.currentSize ? 'true' : undefined}
                      onClick={() => {
                        entry.onSelectSize(size)
                        onClose()
                      }}
                    >
                      {size.replace('x', '×')}
                    </button>
                  ))}
                </div>
              </div>
            )
          }
          return (
            <button
              key={entry.id}
              type="button"
              role="menuitem"
              className="dsh-lp-menu-item"
              data-danger={entry.danger ? 'true' : undefined}
              disabled={entry.disabled}
              onClick={() => {
                entry.onSelect()
                onClose()
              }}
            >
              {entry.icon && <span aria-hidden="true">{entry.icon}</span>}
              <span>{entry.label}</span>
            </button>
          )
        })}
      </div>
    </>
  )

  return createPortal(content, document.body)
}
