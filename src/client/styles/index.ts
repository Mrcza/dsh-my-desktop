/**
 * Modular MyDesktop stylesheet entry (`<style data-dsh-my-desktop="desktop">`).
 *
 * Composes the 5 single-responsibility CSS modules in cascade order:
 * 1. `tokens.css`    — Single design token source (Apple liquid glass, Z-index ladder, springs)
 * 2. `desktop.css`   — Canvas, wallpaper layers, toolbar, grid, squircles, page dots, primitives
 * 3. `widgets.css`   — Open widget cards & 3 built-in boutique widgets
 * 4. `spotlight.css` — Bottom Spotlight pill & borderless expanded composer sheet
 * 5. `overlays.css`  — Modals, folder modal, context menu, drawers, settings & desktop manager
 *
 * Uses reference-counted `<style>` injection so concurrent mounts or hot-reloads
 * never strip an active instance's styles on unmount.
 */
import tokensCss from './tokens.css'
import desktopCss from './desktop.css'
import widgetsCss from './widgets.css'
import spotlightCss from './spotlight.css'
import overlaysCss from './overlays.css'
import { installScopedStyle } from './style-registry.ts'

export { installScopedStyle, getScopedStyleLeaseCount } from './style-registry.ts'

export const DESKTOP_STYLE_MARKER = 'desktop'

/** Modular MyDesktop visual system CSS modules in cascade order. */
export const MY_DESKTOP_STYLE_MODULES = {
  tokens: tokensCss,
  desktop: desktopCss,
  widgets: widgetsCss,
  spotlight: spotlightCss,
  overlays: overlaysCss,
} as const

/** Combined CSS text for MyDesktop's complete visual system. */
export const MY_DESKTOP_CSS: string = [
  tokensCss,
  desktopCss,
  widgetsCss,
  spotlightCss,
  overlaysCss,
].join('\n\n')

/**
 * Inject MyDesktop's scoped `.dsh-lp-*` stylesheet into `document.head` under
 * a reference-counted lease and return an idempotent disposer for `ctx.effect(...)`.
 */
export function installMyDesktopViewStyle(
  extraCss: readonly string[] = [],
  doc: Document = document,
): () => void {
  const combined = [MY_DESKTOP_CSS, ...extraCss].filter(Boolean).join('\n\n')
  return installScopedStyle(DESKTOP_STYLE_MARKER, combined, doc)
}
