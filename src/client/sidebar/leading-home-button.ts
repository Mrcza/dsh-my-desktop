/**
 * Injects a native-styled "Return to Desktop" (MyDesktop) icon button to the
 * right of DSH's `shell.leading` controls (sidebar toggle + new chat) so the
 * user can jump back to MyDesktop from any plugin or conversation view while
 * the left sidebar is collapsed or in drawer mode.
 *
 * Verified against `packages/client/ui-layout/src/client/AppFrame.tsx`,
 * `AppFrame.module.css`, and `packages/client/ui-sidebar/src/client/HeaderLeadingControls.tsx`:
 * - `AppFrame` mounts `<div className={css.leadingSeat} data-shell-leading>`
 *   whenever `drawer || (darwin && sidebarCollapsed)`.
 * - `shell.leading` is a `'single'` slot occupied by `ui-sidebar`'s
 *   `HeaderLeadingControls` (`<div className={css.controls}>` containing the
 *   28×28 sidebar toggle and new-session buttons with an 8px gap).
 * - Rather than replacing the `'single'` `shell.leading` slot (which would
 *   break `ui-sidebar`'s native controls), we append a sibling `<button>`
 *   directly inside `[data-shell-leading]` (outside React's inner `.controls`
 *   tree), observe mount/unmount transitions via `MutationObserver`, and bump
 *   `--dsh-frame-leading-clearance` by +36px (8px gap + 28px button) via a
 *   scoped `:has()` rule so main panels never collide with the extra button.
 * - Disposing `ctx.effect()` removes both the button and `<style>` node,
 *   restoring 100% of native DSH DOM and CSS.
 */
import { MY_DESKTOP_PANEL_ID, MY_DESKTOP_SHORTCUT_ID } from '../../shared/types.ts'
import type {
  DshLayoutService,
  DshLocaleService,
  DshShortcutsService,
} from '../dsh-types.ts'
import { formatShortcutKeys } from '../shortcuts/shortcut-controller.ts'

import { installScopedStyle } from '../styles/style-registry.ts'

export const LEADING_HOME_STYLE_MARKER = 'leading-home'
export const LEADING_HOME_BUTTON_ATTR = 'data-my-desktop-leading-home'
export const SHELL_LEADING_SELECTOR = '[data-shell-leading]'

const SVG_NS = 'http://www.w3.org/2000/svg'

interface RectSpec {
  readonly x: string
  readonly y: string
}

const SQUIRCLE_RECTS: readonly RectSpec[] = [
  { x: '2.5', y: '2.5' },
  { x: '11.25', y: '2.5' },
  { x: '2.5', y: '11.25' },
  { x: '11.25', y: '11.25' },
]

/**
 * Native-matched button styles (matching DSH's frameless 28×28 thin-stroke
 * leading controls), unified Apple liquid-glass horizontal capsule wrapping the
 * entire `[data-shell-leading]` group (native sidebar toggle + new chat + any
 * visible leading controls) in wallpaper mode to mirror `.dsh-lp-toolbar`,
 * auto-hiding the injected "Return to Desktop" button while MyDesktop itself is
 * active, and `--dsh-frame-leading-clearance` +36px adjustments scoped via
 * `:has()` only when the injected button is visible.
 */
export const LEADING_HOME_BUTTON_CSS = `
[${LEADING_HOME_BUTTON_ATTR}="true"] {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-left: 8px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
  appearance: none;
  -webkit-app-region: no-drag;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, opacity 160ms ease, box-shadow 180ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

@media (hover: hover) {
  [${LEADING_HOME_BUTTON_ATTR}="true"]:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    color: var(--dsw-alias-label-primary, currentColor);
  }
}

[${LEADING_HOME_BUTTON_ATTR}="true"]:active {
  transform: scale(0.93);
}

[${LEADING_HOME_BUTTON_ATTR}="true"]:focus-visible {
  outline: 2px solid var(--dsw-alias-interactive-accent, currentColor);
  outline-offset: -2px;
}

/* Hide the redundant "Return to Desktop" button when MyDesktop itself is active;
   it reappears automatically on conversation or other plugin panels. */
[${LEADING_HOME_BUTTON_ATTR}="true"][data-active="true"],
[${LEADING_HOME_BUTTON_ATTR}="true"][hidden] {
  display: none;
}

/* Wallpaper mode: wrap the entire [data-shell-leading] group (native sidebar
   toggle, new-chat +, and any visible leading buttons) in a horizontal Apple
   liquid frosted glass capsule matching MyDesktop's top-right .dsh-lp-toolbar. */
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 34px;
  padding: 2px 3px;
  box-sizing: border-box;
  border: 1px solid rgba(255, 255, 255, 0.58);
  border-radius: 999px;
  corner-shape: round;
  background: rgba(255, 255, 255, 0.66);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.86),
    inset 0 -0.5px 0 rgba(15, 23, 42, 0.08),
    0 2px 8px rgba(15, 23, 42, 0.07),
    0 1px 2px rgba(15, 23, 42, 0.04);
  backdrop-filter: blur(26px) saturate(185%);
  -webkit-backdrop-filter: blur(26px) saturate(185%);
  -webkit-app-region: no-drag;
  transition: background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease, padding 180ms ease;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} div {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 0;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button {
  width: 28px;
  height: 28px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  box-shadow: none;
  color: #1e293b;
  opacity: 1;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button > *,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button svg {
  color: inherit;
  opacity: 1;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button:hover {
  background: rgba(255, 255, 255, 0.45);
  color: #0f172a;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button[aria-expanded="true"],
html:has(.dsh-lp-root.dsh-lp-on-wallpaper:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button[data-active="true"] {
  background: rgba(255, 255, 255, 0.62);
  color: #0f172a;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} {
  background: rgba(26, 29, 38, 0.62);
  border-color: rgba(255, 255, 255, 0.18);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 -0.5px 0 rgba(0, 0, 0, 0.38),
    0 2px 10px rgba(0, 0, 0, 0.28),
    0 1px 2px rgba(0, 0, 0, 0.18);
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button {
  color: #f1f5f9;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button:hover {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button[aria-expanded="true"],
html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]:not([data-desktop-active="false"])) ${SHELL_LEADING_SELECTOR} button[data-active="true"] {
  background: rgba(255, 255, 255, 0.2);
  color: #ffffff;
}

/* Reserve +36px (8px gap + 28px button) in DSH's leading chrome clearance only
   when the injected Return-to-Desktop button is actually visible (non-desktop
   panels), avoiding empty overhang or layout jump on MyDesktop itself. */
html [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 120px;
}

html:not([data-platform]) [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 84px;
}

html[data-platform='darwin'] [data-sidebar-collapsed]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])),
html[data-platform='darwin'] [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 196px;
}

html[data-platform='darwin'][data-fullscreen] [data-sidebar-collapsed]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])),
html[data-platform='darwin'][data-fullscreen] [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]:not([data-active="true"])) {
  --dsh-frame-leading-clearance: 120px;
}
`.trim()

export interface LeadingHomeShortcutsSource {
  getSnapshot(): DshShortcutsService | undefined
  subscribe(listener: () => void): () => void
}

export interface LeadingHomeButtonOptions {
  readonly doc?: Document
  readonly getLayout: () => Pick<DshLayoutService, 'panelInfo' | 'selectPanel'> | undefined
  readonly getLabel: () => string
  readonly locale?: Pick<DshLocaleService, 'subscribe'>
  readonly shortcutsSource?: LeadingHomeShortcutsSource
  readonly ObserverCtor?: typeof MutationObserver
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

/**
 * Inject `<style data-dsh-my-desktop="leading-home">` into `document.head`
 * under a reference-counted lease.
 */
export function installLeadingHomeButtonStyle(doc: Document = document): () => void {
  return installScopedStyle(LEADING_HOME_STYLE_MARKER, LEADING_HOME_BUTTON_CSS, doc)
}

interface CreatedLeadingButton {
  readonly button: HTMLButtonElement
  readonly setActive: (active: boolean) => void
  readonly setCopy: (label: string, shortcutHint?: string, shortcutAria?: string) => void
}

function createLeadingHomeButtonElement(doc: Document): CreatedLeadingButton {
  const button = doc.createElement('button')
  button.type = 'button'
  button.setAttribute(LEADING_HOME_BUTTON_ATTR, 'true')

  const svg = doc.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('width', '16')
  svg.setAttribute('height', '16')
  svg.setAttribute('viewBox', '0 0 20 20')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')

  for (const spec of SQUIRCLE_RECTS) {
    const rect = doc.createElementNS(SVG_NS, 'rect')
    rect.setAttribute('x', spec.x)
    rect.setAttribute('y', spec.y)
    rect.setAttribute('width', '6.25')
    rect.setAttribute('height', '6.25')
    rect.setAttribute('rx', '1.85')
    rect.setAttribute('fill', 'none')
    rect.setAttribute('stroke', 'currentColor')
    rect.setAttribute('stroke-width', '1.3')
    svg.appendChild(rect)
  }

  button.appendChild(svg)

  const setActive = (active: boolean): void => {
    button.hidden = active
    if (active) {
      button.setAttribute('data-active', 'true')
      button.setAttribute('aria-current', 'page')
      button.setAttribute('hidden', '')
    } else {
      button.removeAttribute('data-active')
      button.removeAttribute('aria-current')
      button.removeAttribute('hidden')
    }
  }

  const setCopy = (label: string, shortcutHint?: string, shortcutAria?: string): void => {
    button.setAttribute('aria-label', label)
    button.title = shortcutHint ? `${label} (${shortcutHint})` : label
    if (shortcutAria) {
      button.setAttribute('aria-keyshortcuts', shortcutAria)
    } else {
      button.removeAttribute('aria-keyshortcuts')
    }
  }

  return { button, setActive, setCopy }
}

function readShortcutDisplay(shortcuts: DshShortcutsService | undefined): {
  readonly hint?: string
  readonly aria?: string
} {
  if (!shortcuts) return {}
  const entry = shortcuts.catalog.getSnapshot().find((item) => item.id === MY_DESKTOP_SHORTCUT_ID)
  if (!entry) return {}
  const hint = entry.keys.length > 0 ? formatShortcutKeys(entry.keys, shortcuts.platform) : undefined
  return {
    ...(hint ? { hint } : {}),
    ...(entry.aria ? { aria: entry.aria } : {}),
  }
}

/**
 * Mount and keep synchronized a "Return to Desktop" button inside DSH's
 * `[data-shell-leading]` chrome seat. Returns a deterministic disposer
 * suitable for `ctx.effect(...)`.
 */
export function installLeadingHomeButton({
  doc = document,
  getLayout,
  getLabel,
  locale,
  shortcutsSource,
  ObserverCtor = typeof MutationObserver === 'function' ? MutationObserver : undefined,
  scheduleFrame = defaultScheduleFrame,
}: LeadingHomeButtonOptions): () => void {
  const disposeStyle = installLeadingHomeButtonStyle(doc)
  const { button, setActive, setCopy } = createLeadingHomeButtonElement(doc)

  const onClick = (): void => {
    const layout = getLayout()
    if (!layout) return
    try {
      layout.selectPanel(MY_DESKTOP_PANEL_ID)
    } catch {
      // Main panel may have unloaded concurrently; ignore safely.
    }
  }
  button.addEventListener('click', onClick)

  const syncActiveState = (): void => {
    const activePanelId = getLayout()?.panelInfo.getSnapshot().activePanelId ?? null
    setActive(activePanelId === MY_DESKTOP_PANEL_ID)
  }

  const syncCopy = (): void => {
    const { hint, aria } = readShortcutDisplay(shortcutsSource?.getSnapshot())
    setCopy(getLabel(), hint, aria)
  }

  let lastSeat: Element | null = null
  let cancelScheduledMount: (() => void) | null = null

  const syncMount = (): void => {
    const seat = doc.querySelector(SHELL_LEADING_SELECTOR)
    lastSeat = seat
    if (seat === null) {
      if (button.parentElement !== null) {
        button.remove()
      }
      return
    }
    if (button.parentElement !== seat || seat.lastElementChild !== button) {
      seat.appendChild(button)
    }
  }

  const scheduleSyncMount = (): void => {
    if (
      button.isConnected === true &&
      lastSeat !== null &&
      button.parentElement === lastSeat &&
      lastSeat.lastElementChild === button
    ) {
      return
    }
    if (cancelScheduledMount !== null) return
    cancelScheduledMount = scheduleFrame(() => {
      cancelScheduledMount = null
      syncMount()
    })
  }

  syncActiveState()
  syncCopy()
  syncMount()

  const unsubPanelInfo = getLayout()?.panelInfo.subscribe(syncActiveState)
  const unsubLocale = locale?.subscribe(syncCopy)

  let unsubCatalog: (() => void) | null = null
  const bindCatalog = (): void => {
    unsubCatalog?.()
    unsubCatalog = null
    const liveShortcuts = shortcutsSource?.getSnapshot()
    if (liveShortcuts) {
      unsubCatalog = liveShortcuts.catalog.subscribe(syncCopy)
    }
    syncCopy()
  }
  const unsubShortcutsSource = shortcutsSource?.subscribe(bindCatalog)
  if (shortcutsSource) {
    bindCatalog()
  }

  let observer: MutationObserver | null = null
  const observeRoot = doc.body ?? doc.documentElement
  if (ObserverCtor && observeRoot) {
    observer = new ObserverCtor(() => {
      scheduleSyncMount()
    })
    observer.observe(observeRoot, { childList: true, subtree: true })
  }

  return () => {
    cancelScheduledMount?.()
    cancelScheduledMount = null
    lastSeat = null
    observer?.disconnect()
    observer = null
    unsubPanelInfo?.()
    unsubLocale?.()
    unsubCatalog?.()
    unsubCatalog = null
    unsubShortcutsSource?.()
    button.removeEventListener('click', onClick)
    button.remove()
    disposeStyle()
  }
}
