/**
 * Automatically expands DSH's left sidebar when the user clicks the top-left
 * New Session button while the sidebar is collapsed.
 *
 * Supports both host chrome layouts verified against `AppFrame.tsx`,
 * `SidebarRoot.tsx`, and `HeaderLeadingControls.tsx`:
 * - `[data-shell-leading]` (macOS collapsed / narrow drawer mode): native
 *   sidebar toggle (index 0) + New Session button (index 1), excluding our
 *   injected `[data-my-desktop-leading-home="true"]` button.
 * - `[data-slot="sidebar"]` (Windows/Linux 56px collapsed icon rail):
 *   `logoRow` (top button) + `newSessionRow` (button before panel `<nav>`).
 */
import type { DshLayoutService } from '../dsh-types.ts'
import { LEADING_HOME_BUTTON_ATTR, SHELL_LEADING_SELECTOR } from './leading-home-button.ts'
import { isSidebarCollapsed } from './sidebar-auto-collapse.ts'
import { MY_DESKTOP_SIDEBAR_ENTRY_ATTR } from './sidebar-style.ts'

const MY_DESKTOP_ENTRY_SELECTOR = `[${MY_DESKTOP_SIDEBAR_ENTRY_ATTR}="true"]`
const SIDEBAR_SLOT_SELECTOR = '[data-slot="sidebar"]'

const NEW_SESSION_ATTR_RE = /new[-_]?session|new[-_]?chat/iu
const NEW_SESSION_LABEL_RE =
  /^(?:new\s+(?:session|chat|conversation)|新建会话|新建对话|新会话|新对话|新しいチャット|新しいセッション|nouvelle\s+(?:session|conversation|discussion)|neue[rs]?\s+(?:sitzung|chat)|nueva\s+(?:sesión|conversación)|nova\s+(?:sessão|conversa)|новая\s+сессия|новый\s+чат)$/iu
const NON_NEW_SESSION_CUE_RE =
  /logo|sidebar|collapse|expand|toggle|侧边栏|收起|展开|search|搜索|settings|设置/iu

export interface SidebarExpandOnNewSessionOptions {
  readonly doc?: Document
  readonly getLayout: () => Pick<DshLayoutService, 'toggleSidebar'> | undefined
  readonly scheduleFrame?: (callback: () => void) => () => void
}

function defaultScheduleFrame(callback: () => void): () => void {
  if (typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function') {
    const id = requestAnimationFrame(callback)
    return () => {
      cancelAnimationFrame(id)
    }
  }
  const timer = setTimeout(callback, 0)
  return () => {
    clearTimeout(timer)
  }
}

function hasElementAttr(el: Element, name: string): boolean {
  if (typeof el.hasAttribute === 'function') {
    return el.hasAttribute(name)
  }
  if (typeof el.getAttribute === 'function') {
    return el.getAttribute(name) !== null
  }
  return false
}

function getElementAttr(el: Element, name: string): string | null {
  return typeof el.getAttribute === 'function' ? el.getAttribute(name) : null
}

function readClassString(el: Element): string {
  const raw = (el as { readonly className?: unknown }).className
  if (typeof raw === 'string') return raw
  return getElementAttr(el, 'class') ?? ''
}

function matchesNewSessionAttr(el: Element | null): boolean {
  if (!el) return false
  const candidates = [
    readClassString(el),
    (el as { readonly id?: string }).id ?? getElementAttr(el, 'id') ?? '',
    getElementAttr(el, 'data-testid') ?? '',
    getElementAttr(el, 'data-action') ?? '',
  ]
  return candidates.some((value) => value.length > 0 && NEW_SESSION_ATTR_RE.test(value))
}

function matchesNewSessionCue(button: Element): boolean {
  if (matchesNewSessionAttr(button) || matchesNewSessionAttr(button.parentElement)) {
    return true
  }
  const labels = [
    getElementAttr(button, 'aria-label'),
    getElementAttr(button, 'title'),
    button.textContent,
  ]
  return labels.some((raw) => {
    if (typeof raw !== 'string') return false
    const trimmed = raw.trim()
    return trimmed.length > 0 && NEW_SESSION_LABEL_RE.test(trimmed)
  })
}

function matchesNonNewSessionAttrOrLabel(el: Element | null): boolean {
  if (!el) return false
  const candidates = [
    getElementAttr(el, 'aria-label'),
    getElementAttr(el, 'title'),
    getElementAttr(el, 'data-testid'),
    readClassString(el),
  ]
  return candidates.some((value) => typeof value === 'string' && value.length > 0 && NON_NEW_SESSION_CUE_RE.test(value))
}

function matchesNonNewSessionCue(button: Element): boolean {
  return (
    matchesNonNewSessionAttrOrLabel(button) ||
    matchesNonNewSessionAttrOrLabel(button.parentElement)
  )
}

function resolveButtonFromTarget(target: EventTarget | null): Element | null {
  if (target === null) return null
  const maybeElement = target as Partial<Element> & { readonly parentElement?: Element | null }
  const startElement =
    typeof maybeElement.closest === 'function'
      ? (target as Element)
      : maybeElement.parentElement ?? null
  if (startElement === null || typeof startElement.closest !== 'function') return null
  return startElement.closest('button')
}

function findPanelNav(sidebar: Element): Element | null {
  if (typeof sidebar.querySelector !== 'function') return null
  try {
    const matched = sidebar.querySelector(`nav:has(${MY_DESKTOP_ENTRY_SELECTOR})`)
    if (matched !== null) return matched
  } catch {
    // Environments without `:has()` support fall back to the first `<nav>`.
  }
  return sidebar.querySelector('nav')
}

/**
 * Resolve DSH's top-left New Session button when a click originates inside it,
 * or return `null` for any other button or control.
 */
export function findTopLeftNewSessionButton(
  target: EventTarget | null,
  _doc?: Document,
): Element | null {
  const button = resolveButtonFromTarget(target)
  if (!button) return null
  if (hasElementAttr(button, 'disabled')) return null
  if (getElementAttr(button, 'aria-disabled') === 'true') return null
  if (getElementAttr(button, LEADING_HOME_BUTTON_ATTR) === 'true') return null
  if (typeof button.querySelector === 'function' && button.querySelector(MY_DESKTOP_ENTRY_SELECTOR) !== null) {
    return null
  }
  if (button.closest('nav') !== null) return null
  if (hasElementAttr(button, 'aria-haspopup')) return null
  if (hasElementAttr(button, 'aria-expanded')) return null

  const isExplicitNewSession = matchesNewSessionCue(button)
  if (!isExplicitNewSession && matchesNonNewSessionCue(button)) {
    return null
  }

  // Container 1: [data-shell-leading] (macOS collapsed / narrow drawer header)
  const leadingSeat = button.closest(SHELL_LEADING_SELECTOR)
  if (leadingSeat !== null) {
    if (isExplicitNewSession) return button
    if (typeof leadingSeat.querySelectorAll !== 'function') return null
    const nativeButtons = Array.from(leadingSeat.querySelectorAll('button')).filter(
      (candidate) => getElementAttr(candidate, LEADING_HOME_BUTTON_ATTR) !== 'true',
    )
    return nativeButtons.length >= 2 && nativeButtons[1] === button ? button : null
  }

  // Container 2: [data-slot="sidebar"] (Windows/Linux 56px collapsed rail)
  const sidebar = button.closest(SIDEBAR_SLOT_SELECTOR)
  if (sidebar !== null) {
    const panelNav = findPanelNav(sidebar)
    if (panelNav !== null) {
      if (typeof sidebar.querySelectorAll !== 'function') return null
      const buttonsBeforeNav: Element[] = []
      const nodes = sidebar.querySelectorAll('button, nav')
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i]
        if (!node) continue
        if (node === panelNav) break
        if (node.tagName?.toUpperCase() === 'BUTTON') {
          buttonsBeforeNav.push(node)
        }
      }
      if (!buttonsBeforeNav.includes(button)) return null
      if (isExplicitNewSession) return button
      return buttonsBeforeNav.length >= 2 &&
        buttonsBeforeNav[buttonsBeforeNav.length - 1] === button
        ? button
        : null
    }
    return isExplicitNewSession ? button : null
  }

  return null
}

/**
 * Attach a capture-phase click listener on `document` that expands DSH's left
 * sidebar after one frame whenever the user clicks the top-left New Session
 * button while the sidebar is collapsed. Returns a deterministic disposer
 * suitable for `ctx.effect(...)`.
 */
export function installSidebarExpandOnNewSessionClick({
  doc = document,
  getLayout,
  scheduleFrame = defaultScheduleFrame,
}: SidebarExpandOnNewSessionOptions): () => void {
  let cancelPendingFrame: (() => void) | null = null

  const onClick = (event: Event): void => {
    if (event.defaultPrevented) return
    if ('button' in event && typeof event.button === 'number' && event.button !== 0) {
      return
    }
    const button = findTopLeftNewSessionButton(event.target, doc)
    if (button === null) return
    if (!isSidebarCollapsed(button, doc)) return

    cancelPendingFrame?.()
    cancelPendingFrame = scheduleFrame(() => {
      cancelPendingFrame = null
      if (!isSidebarCollapsed(button, doc)) return
      getLayout()?.toggleSidebar()
    })
  }

  doc.addEventListener('click', onClick, true)
  return () => {
    cancelPendingFrame?.()
    cancelPendingFrame = null
    doc.removeEventListener('click', onClick, true)
  }
}
