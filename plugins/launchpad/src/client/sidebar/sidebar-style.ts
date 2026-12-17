/**
 * Non-destructive sidebar simplification stylesheet for `@local/dsh-launchpad`.
 *
 * Verified against `packages/client/ui-sidebar/src/client/SidebarRoot.tsx`,
 * `packages/client/ui-primitives/src/client/Menu.tsx`, and `Tooltip.tsx`:
 * - `SidebarRoot` renders `<nav className={css.panelList}>` inside `[data-slot="sidebar"]`.
 * - Each `PanelRow` is a direct `<div className={css.panelEntry}>` child of `<nav>`,
 *   containing the primary `<button className={css.panelRow}>` (which wraps our
 *   `LaunchpadSidebarIcon` carrying `data-launchpad-entry="true"`) plus an optional
 *   sibling `<button className={css.panelUnpin}>` when expanded.
 * - `PanelMoreMenu` renders `<Menu>` whose root element is a `<span>` (`.moreAnchor`)
 *   direct child of `<nav>`, wrapping `<button aria-haspopup="menu">`.
 *
 * Scoping to `nav:has([data-launchpad-entry="true"])` guarantees:
 * 1. Every non-Launchpad panel row AND the More menu wrapper are hidden across
 *    expanded sidebar, collapsed 56px icon rail, and narrow drawer modes.
 * 2. Launchpad's own unpin button is hidden so the user cannot accidentally unpin
 *    Launchpad into the hidden More menu.
 * 3. `sidebar.workspaces`, `sidebar.settings`, `newSessionRow`, `logoRow`, and any
 *    `<nav>` outside the panel list are NEVER affected.
 * 4. Disposing `ctx.effect()` removes `<style data-dsh-launchpad="sidebar">`,
 *    instantly restoring 100% of native sidebar entries.
 */

export const SIDEBAR_STYLE_MARKER = 'sidebar'

/** Stable DOM marker rendered inside `LaunchpadSidebarIcon` for `:has()` targeting. */
export const LAUNCHPAD_SIDEBAR_ENTRY_ATTR = 'data-launchpad-entry'

/** Non-destructive CSS rules hiding non-Launchpad sidebar panel entries and More menu. */
export const SIDEBAR_SIMPLIFY_CSS = `
/* Keep only the Launchpad entry inside the sidebar panel navigation (expanded, rail, and drawer modes). */
[data-slot="sidebar"] nav:has([data-launchpad-entry="true"]) > :not(:has([data-launchpad-entry="true"])),
[data-sidebar-scrollport] nav:has([data-launchpad-entry="true"]) > :not(:has([data-launchpad-entry="true"])) {
  display: none !important;
}

/* Hide the hover unpin control on Launchpad's own row so it cannot be unpinned into the hidden More menu. */
[data-slot="sidebar"] nav:has([data-launchpad-entry="true"]) > :has([data-launchpad-entry="true"]) > button:not(:has([data-launchpad-entry="true"])),
[data-sidebar-scrollport] nav:has([data-launchpad-entry="true"]) > :has([data-launchpad-entry="true"]) > button:not(:has([data-launchpad-entry="true"])) {
  display: none !important;
}
`.trim()

/**
 * Inject `<style data-dsh-launchpad="sidebar">` into `document.head` and return
 * a deterministic disposer suitable for `ctx.effect(...)`.
 */
export function installSidebarSimplificationStyle(doc: Document = document): () => void {
  const existing = doc.head.querySelector<HTMLStyleElement>(
    `style[data-dsh-launchpad="${SIDEBAR_STYLE_MARKER}"]`,
  )
  if (existing) {
    existing.textContent = SIDEBAR_SIMPLIFY_CSS
    return () => {
      existing.remove()
    }
  }
  const style = doc.createElement('style')
  style.setAttribute('data-dsh-launchpad', SIDEBAR_STYLE_MARKER)
  style.textContent = SIDEBAR_SIMPLIFY_CSS
  doc.head.appendChild(style)
  return () => {
    style.remove()
  }
}
