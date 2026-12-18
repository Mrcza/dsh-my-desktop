/**
 * Automatically collapses DSH's left sidebar when the user clicks the
 * MyDesktop entry in `sidebar.panellist`.
 *
 * Verified against `packages/client/ui-layout/src/client/AppFrame.tsx` and
 * `packages/client/ui-layout/src/client/stores.ts`:
 * - `AppFrame` renders `data-sidebar-collapsed` and `data-sidebar-drawer` on
 *   the root frame element wrapping `[data-slot="sidebar"]`.
 * - `ctx.layout.toggleSidebar()` collapses an expanded sidebar in wide and
 *   narrow non-drawer modes.
 * - In drawer mode (`data-sidebar-drawer`), `selectPanel()` already sets
 *   `narrowExpanded = false`, so calling `toggleSidebar()` would re-open it.
 * - When `data-windows-titlebar` is active below the drawer breakpoint,
 *   `selectPanel()` still sets `narrowExpanded = false` without marking
 *   `data-sidebar-drawer`; deferring by one frame lets React commit
 *   `data-sidebar-collapsed` first so we never re-open it.
 */
import type { DshLayoutService } from '../dsh-types.ts'
import { MY_DESKTOP_SIDEBAR_ENTRY_ATTR } from './sidebar-style.ts'

const MY_DESKTOP_ENTRY_SELECTOR = `[${MY_DESKTOP_SIDEBAR_ENTRY_ATTR}="true"]`

export interface SidebarAutoCollapseOptions {
  readonly doc?: Document
  readonly getLayout: () => Pick<DshLayoutService, 'toggleSidebar'> | undefined
  readonly scheduleFrame?: (callback: () => void) => () => void
}

function defaultScheduleFrame(callback: () => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(callback)
    return () => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id)
    }
  }
  const timer = setTimeout(callback, 0)
  return () => {
    clearTimeout(timer)
  }
}

/**
 * Resolve the MyDesktop sidebar button when an event originates from inside it.
 */
export function findMyDesktopSidebarButton(target: EventTarget | null): Element | null {
  if (target === null) return null
  const maybeElement = target as Partial<Element> & { readonly parentElement?: Element | null }
  const startElement =
    typeof maybeElement.closest === 'function'
      ? (target as Element)
      : maybeElement.parentElement ?? null
  if (startElement === null || typeof startElement.closest !== 'function') return null

  const button = startElement.closest('button')
  if (button === null || typeof button.querySelector !== 'function') return null
  return button.querySelector(MY_DESKTOP_ENTRY_SELECTOR) !== null ? button : null
}

/**
 * Check whether DSH's `AppFrame` currently reports the left sidebar as collapsed.
 */
export function isSidebarCollapsed(button: Element, doc: Document): boolean {
  const host =
    button.closest('[data-sidebar-collapsed]') ??
    doc.querySelector('[data-sidebar-collapsed]')
  if (host === null) return false
  return host.getAttribute('data-sidebar-collapsed') !== 'false'
}

/**
 * Check whether DSH's `AppFrame` is currently in narrow drawer mode.
 */
export function isSidebarDrawer(button: Element, doc: Document): boolean {
  const host =
    button.closest('[data-sidebar-drawer]') ??
    doc.querySelector('[data-sidebar-drawer]')
  if (host === null) return false
  return host.getAttribute('data-sidebar-drawer') !== 'false'
}

/**
 * Attach a bubble-phase click listener on `document` that collapses the left
 * sidebar whenever the user activates MyDesktop's sidebar entry while expanded.
 * Returns a deterministic disposer suitable for `ctx.effect(...)`.
 */
export function installSidebarAutoCollapseOnMyDesktopClick({
  doc = document,
  getLayout,
  scheduleFrame = defaultScheduleFrame,
}: SidebarAutoCollapseOptions): () => void {
  let cancelPendingFrame: (() => void) | null = null

  const onClick = (event: Event): void => {
    if (event.defaultPrevented) return
    const button = findMyDesktopSidebarButton(event.target)
    if (button === null) return
    if (isSidebarCollapsed(button, doc) || isSidebarDrawer(button, doc)) return

    const collapseIfExpanded = (): void => {
      if (isSidebarCollapsed(button, doc) || isSidebarDrawer(button, doc)) return
      getLayout()?.toggleSidebar()
    }

    cancelPendingFrame?.()
    cancelPendingFrame = scheduleFrame(() => {
      cancelPendingFrame = null
      collapseIfExpanded()
    })
  }

  doc.addEventListener('click', onClick)
  return () => {
    cancelPendingFrame?.()
    cancelPendingFrame = null
    doc.removeEventListener('click', onClick)
  }
}
