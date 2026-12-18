/**
 * Injects a native-styled "Return to Desktop" (Launchpad) icon button to the
 * right of DSH's `shell.leading` controls (sidebar toggle + new chat) so the
 * user can jump back to Launchpad from any plugin or conversation view while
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
import { LAUNCHPAD_PANEL_ID, LAUNCHPAD_SHORTCUT_ID } from '../../shared/types.ts'
import type {
  DshLayoutService,
  DshLocaleService,
  DshShortcutsService,
} from '../dsh-types.ts'
import { formatShortcutKeys } from '../shortcuts/shortcut-controller.ts'

import { installScopedStyle } from '../styles/style-registry.ts'

export const LEADING_HOME_STYLE_MARKER = 'leading-home'
export const LEADING_HOME_BUTTON_ATTR = 'data-launchpad-leading-home'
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
 * leading controls), Apple liquid-glass floating capsule treatment when
 * Launchpad is active over a photographic wallpaper, plus
 * `--dsh-frame-leading-clearance` +36px adjustments scoped via `:has()`.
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

/* Keep the active state frameless & visually harmonious with adjacent DSH
   native titlebar icons (sidebar toggle / new chat) — no chunky gray block. */
[${LEADING_HOME_BUTTON_ATTR}="true"][data-active="true"] {
  background: transparent;
  color: var(--dsw-alias-label-primary, currentColor);
  opacity: 0.78;
}

@media (hover: hover) {
  [${LEADING_HOME_BUTTON_ATTR}="true"][data-active="true"]:hover {
    background: var(--dsw-alias-interactive-bg-hover);
    opacity: 1;
  }
}

/* Wallpaper mode: float as a compact circular Apple liquid frosted glass
   capsule echoing Launchpad's top-right toolbar across light & dark photos. */
html:has(.dsh-lp-root.dsh-lp-on-wallpaper) [${LEADING_HOME_BUTTON_ATTR}="true"] {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  corner-shape: round;
  background: rgba(255, 255, 255, 0.66);
  border-color: rgba(255, 255, 255, 0.58);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.86),
    inset 0 -0.5px 0 rgba(15, 23, 42, 0.08),
    0 4px 14px rgba(15, 23, 42, 0.16);
  backdrop-filter: blur(26px) saturate(185%);
  -webkit-backdrop-filter: blur(26px) saturate(185%);
  color: rgba(15, 23, 42, 0.78);
  opacity: 1;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper) [${LEADING_HOME_BUTTON_ATTR}="true"]:hover,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper) [${LEADING_HOME_BUTTON_ATTR}="true"][data-active="true"] {
  background: rgba(255, 255, 255, 0.78);
  border-color: rgba(255, 255, 255, 0.76);
  color: #0f172a;
  opacity: 1;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]) [${LEADING_HOME_BUTTON_ATTR}="true"] {
  background: rgba(26, 29, 38, 0.62);
  border-color: rgba(255, 255, 255, 0.18);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 0 -0.5px 0 rgba(0, 0, 0, 0.36),
    0 6px 18px rgba(0, 0, 0, 0.36);
  color: rgba(248, 250, 252, 0.88);
  opacity: 1;
}

html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]) [${LEADING_HOME_BUTTON_ATTR}="true"]:hover,
html:has(.dsh-lp-root.dsh-lp-on-wallpaper[data-color-scheme="dark"]) [${LEADING_HOME_BUTTON_ATTR}="true"][data-active="true"] {
  background: rgba(34, 38, 50, 0.76);
  border-color: rgba(255, 255, 255, 0.28);
  color: #ffffff;
  opacity: 1;
}

/* Reserve +36px (8px gap + 28px button) in DSH's leading chrome clearance so
   conversation headers, plugin pages, and Launchpad itself never overlap the button. */
html [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]) {
  --dsh-frame-leading-clearance: 120px;
}

html:not([data-platform]) [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]) {
  --dsh-frame-leading-clearance: 84px;
}

html[data-platform='darwin'] [data-sidebar-collapsed]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]),
html[data-platform='darwin'] [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]) {
  --dsh-frame-leading-clearance: 196px;
}

html[data-platform='darwin'][data-fullscreen] [data-sidebar-collapsed]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]),
html[data-platform='darwin'][data-fullscreen] [data-sidebar-drawer]:has(> ${SHELL_LEADING_SELECTOR} [${LEADING_HOME_BUTTON_ATTR}="true"]) {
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
 * Inject `<style data-dsh-launchpad="leading-home">` into `document.head`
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
    if (active) {
      button.setAttribute('data-active', 'true')
      button.setAttribute('aria-current', 'page')
    } else {
      button.removeAttribute('data-active')
      button.removeAttribute('aria-current')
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
  const entry = shortcuts.catalog.getSnapshot().find((item) => item.id === LAUNCHPAD_SHORTCUT_ID)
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
      layout.selectPanel(LAUNCHPAD_PANEL_ID)
    } catch {
      // Main panel may have unloaded concurrently; ignore safely.
    }
  }
  button.addEventListener('click', onClick)

  const syncActiveState = (): void => {
    const activePanelId = getLayout()?.panelInfo.getSnapshot().activePanelId ?? null
    setActive(activePanelId === LAUNCHPAD_PANEL_ID)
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
