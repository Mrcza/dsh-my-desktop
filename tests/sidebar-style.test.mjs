import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MY_DESKTOP_SIDEBAR_ENTRY_ATTR,
  SIDEBAR_SIMPLIFY_CSS,
  SIDEBAR_STYLE_MARKER,
  installSidebarSimplificationStyle,
} from '../src/client/sidebar/sidebar-style.ts'

const STYLE_ATTR_NAME = 'data-dsh-my-desktop'

function createFakeDocument() {
  const styles = []
  const head = {
    appendChild(node) {
      styles.push(node)
      node.parentNode = head
      return node
    },
    removeChild(node) {
      const idx = styles.indexOf(node)
      if (idx >= 0) styles.splice(idx, 1)
      node.parentNode = null
      return node
    },
    querySelector(selector) {
      const match = /\[([^=\]]+)="([^"]+)"\]/.exec(selector)
      if (!match) return null
      const [, attr, val] = match
      return styles.find((el) => el.getAttribute(attr) === val) ?? null
    },
  }
  return {
    head,
    styles,
    createElement(tag) {
      const attrs = new Map()
      const el = {
        tagName: tag.toUpperCase(),
        textContent: '',
        parentNode: null,
        setAttribute(k, v) {
          attrs.set(k, String(v))
        },
        getAttribute(k) {
          return attrs.get(k) ?? null
        },
        remove() {
          if (el.parentNode) el.parentNode.removeChild(el)
        },
      }
      return el
    },
    querySelectorAll(selector) {
      const match = /\[([^=\]]+)="([^"]+)"\]/.exec(selector)
      if (!match) return []
      const [, attr, val] = match
      return styles.filter((el) => el.getAttribute(attr) === val)
    },
  }
}

test('SIDEBAR_SIMPLIFY_CSS scopes strictly to nav:has(data-my-desktop-entry) and hides unpin control', () => {
  assert.equal(SIDEBAR_STYLE_MARKER, 'sidebar')
  assert.equal(MY_DESKTOP_SIDEBAR_ENTRY_ATTR, 'data-my-desktop-entry')
  assert.match(SIDEBAR_SIMPLIFY_CSS, /\[data-slot="sidebar"\]\s+nav:has\(\[data-my-desktop-entry="true"\]\)/)
  assert.match(SIDEBAR_SIMPLIFY_CSS, /\[data-sidebar-scrollport\]\s+nav:has\(\[data-my-desktop-entry="true"\]\)/)
  assert.match(SIDEBAR_SIMPLIFY_CSS, /> button:not\(:has\(\[data-my-desktop-entry="true"\]\)\)/)
})

test('installSidebarSimplificationStyle reference-counts leases and cleans up DOM on last dispose', () => {
  const doc = createFakeDocument()

  const dispose1 = installSidebarSimplificationStyle(doc)
  assert.equal(doc.styles.length, 1)
  assert.equal(doc.styles[0].getAttribute(STYLE_ATTR_NAME), SIDEBAR_STYLE_MARKER)
  assert.equal(doc.styles[0].textContent, SIDEBAR_SIMPLIFY_CSS)

  // Second concurrent lease reuses the exact same <style> element
  const dispose2 = installSidebarSimplificationStyle(doc)
  assert.equal(doc.styles.length, 1)

  // Disposing first lease keeps the stylesheet mounted
  dispose1()
  assert.equal(doc.styles.length, 1)

  // Calling dispose1 again is idempotent and does not prematurely remove the node
  dispose1()
  assert.equal(doc.styles.length, 1)

  // Disposing the last lease removes the <style> element completely
  dispose2()
  assert.equal(doc.styles.length, 0)
})
