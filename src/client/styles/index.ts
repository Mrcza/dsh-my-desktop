/**
 * Launchpad desktop stylesheet injection (`<style data-dsh-launchpad="desktop">`).
 * Disposed cleanly when the plugin unloads so zero styles linger in `document.head`.
 */
import launchpadCss from './launchpad.css'

export const DESKTOP_STYLE_MARKER = 'desktop'

/** Raw CSS text for Launchpad's desktop visual system. */
export const LAUNCHPAD_DESKTOP_CSS: string = launchpadCss

/**
 * Inject Launchpad's scoped `.dsh-lp-*` stylesheet into `document.head` and
 * return a deterministic disposer suitable for `ctx.effect(...)`.
 */
export function installLaunchpadDesktopStyle(
  extraCss: readonly string[] = [],
  doc: Document = document,
): () => void {
  const combined = [LAUNCHPAD_DESKTOP_CSS, ...extraCss].filter(Boolean).join('\n\n')
  const existing = doc.head.querySelector<HTMLStyleElement>(
    `style[data-dsh-launchpad="${DESKTOP_STYLE_MARKER}"]`,
  )
  if (existing) {
    existing.textContent = combined
    return () => {
      existing.remove()
    }
  }
  const style = doc.createElement('style')
  style.setAttribute('data-dsh-launchpad', DESKTOP_STYLE_MARKER)
  style.textContent = combined
  doc.head.appendChild(style)
  return () => {
    style.remove()
  }
}
