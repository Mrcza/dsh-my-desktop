/**
 * Reference-counted scoped `<style data-dsh-my-desktop="...">` injector.
 *
 * Prevents multi-instance or hot-reload mount/unmount races from accidentally
 * stripping an active instance's stylesheet: each caller acquires a unique
 * lease token and the underlying `<style>` node is removed from `document.head`
 * only when the last active lease for `(doc, marker)` is disposed.
 */

interface StyleLeaseEntry {
  readonly style: HTMLStyleElement
  readonly leases: Map<symbol, string>
}

const REGISTRY = new WeakMap<Document, Map<string, StyleLeaseEntry>>()

function getDocRegistry(doc: Document): Map<string, StyleLeaseEntry> {
  let map = REGISTRY.get(doc)
  if (!map) {
    map = new Map<string, StyleLeaseEntry>()
    REGISTRY.set(doc, map)
  }
  return map
}

/**
 * Install or update `<style data-dsh-my-desktop="{marker}">` in `doc.head`
 * under a reference-counted lease, returning an idempotent disposer.
 */
export function installScopedStyle(
  marker: string,
  cssText: string,
  doc: Document = document,
): () => void {
  const docMap = getDocRegistry(doc)
  let entry = docMap.get(marker)

  if (!entry) {
    const existing = doc.head.querySelector<HTMLStyleElement>(
      `style[data-dsh-my-desktop="${marker}"]`,
    )
    const style = existing ?? doc.createElement('style')
    if (!existing) {
      style.setAttribute('data-dsh-my-desktop', marker)
      doc.head.appendChild(style)
    }
    entry = {
      style,
      leases: new Map<symbol, string>(),
    }
    docMap.set(marker, entry)
  }

  const token = Symbol(marker)
  entry.leases.set(token, cssText)
  entry.style.textContent = cssText

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true

    const current = docMap.get(marker)
    if (!current || !current.leases.has(token)) return
    current.leases.delete(token)

    if (current.leases.size === 0) {
      current.style.remove()
      docMap.delete(marker)
      return
    }

    // Re-apply the most recently registered remaining lease's stylesheet.
    let latestCss = ''
    for (const value of current.leases.values()) {
      latestCss = value
    }
    current.style.textContent = latestCss
  }
}

/**
 * Inspect active lease count for a given `(doc, marker)` pair (useful in tests).
 */
export function getScopedStyleLeaseCount(
  marker: string,
  doc: Document = document,
): number {
  return REGISTRY.get(doc)?.get(marker)?.leases.size ?? 0
}
