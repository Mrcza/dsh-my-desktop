/**
 * Non-destructive sidebar simplification stylesheet for `@local/dsh-my-desktop`.
 *
 * Verified against `packages/client/ui-sidebar/src/client/SidebarRoot.tsx`,
 * `packages/client/ui-primitives/src/client/Menu.tsx`, and `Tooltip.tsx`:
 * - `SidebarRoot` renders `<nav className={css.panelList}>` inside `[data-slot="sidebar"]`.
 * - Each `PanelRow` is a direct `<div className={css.panelEntry}>` child of `<nav>`,
 *   containing the primary `<button className={css.panelRow}>` (which wraps our
 *   `MyDesktopSidebarIcon` carrying `data-my-desktop-entry="true"`) plus an optional
 *   sibling `<button className={css.panelUnpin}>` when expanded.
 * - `PanelMoreMenu` renders `<Menu>` whose root element is a `<span>` (`.moreAnchor`)
 *   direct child of `<nav>`, wrapping `<button aria-haspopup="menu">`.
 *
 * Scoping to `nav:has([data-my-desktop-entry="true"])` guarantees:
 * 1. Every non-MyDesktop panel row AND the More menu wrapper are hidden across
 *    expanded sidebar, collapsed 56px icon rail, and narrow drawer modes.
 * 2. MyDesktop's own unpin button is hidden so the user cannot accidentally unpin
 *    MyDesktop into the hidden More menu.
 * 3. `sidebar.workspaces`, `sidebar.settings`, `newSessionRow`, `logoRow`, and any
 *    `<nav>` outside the panel list are NEVER affected.
 * 4. Disposing `ctx.effect()` releases the reference-counted `<style data-dsh-my-desktop="sidebar">`,
 *    instantly restoring 100% of native sidebar entries when the last instance unloads.
 */
import { installScopedStyle } from '../styles/style-registry.ts'

export const SIDEBAR_STYLE_MARKER = 'sidebar'

/** Stable DOM marker rendered inside `MyDesktopSidebarIcon` for `:has()` targeting. */
export const MY_DESKTOP_SIDEBAR_ENTRY_ATTR = 'data-my-desktop-entry'

/** Non-destructive CSS rules hiding non-MyDesktop sidebar panel entries and More menu. */
export const SIDEBAR_SIMPLIFY_CSS = `
/* Keep only the MyDesktop entry inside the sidebar panel navigation (expanded, rail, and drawer modes). */
[data-slot="sidebar"] nav:has([data-my-desktop-entry="true"]) > :not(:has([data-my-desktop-entry="true"])),
[data-sidebar-scrollport] nav:has([data-my-desktop-entry="true"]) > :not(:has([data-my-desktop-entry="true"])) {
  display: none !important;
}

/* Hide the hover unpin control on MyDesktop's own row so it cannot be unpinned into the hidden More menu. */
[data-slot="sidebar"] nav:has([data-my-desktop-entry="true"]) > :has([data-my-desktop-entry="true"]) > button:not(:has([data-my-desktop-entry="true"])),
[data-sidebar-scrollport] nav:has([data-my-desktop-entry="true"]) > :has([data-my-desktop-entry="true"]) > button:not(:has([data-my-desktop-entry="true"])) {
  display: none !important;
}
`.trim()

/**
 * Inject `<style data-dsh-my-desktop="sidebar">` into `document.head` under a
 * reference-counted lease and return an idempotent disposer for `ctx.effect(...)`.
 */
export function installSidebarSimplificationStyle(doc: Document = document): () => void {
  return installScopedStyle(SIDEBAR_STYLE_MARKER, SIDEBAR_SIMPLIFY_CSS, doc)
}
