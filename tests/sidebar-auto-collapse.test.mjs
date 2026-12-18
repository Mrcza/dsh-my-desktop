import test from 'node:test'
import assert from 'node:assert/strict'

import {
  findMyDesktopSidebarButton,
  installSidebarAutoCollapseOnMyDesktopClick,
} from '../src/client/sidebar/sidebar-auto-collapse.ts'

function createFakeDom({
  collapsed = false,
  drawer = false,
  windowsTitlebar = false,
} = {}) {
  const frameAttrs = new Map()
  if (collapsed) frameAttrs.set('data-sidebar-collapsed', 'true')
  if (drawer) frameAttrs.set('data-sidebar-drawer', 'true')

  const docAttrs = new Map()
  if (windowsTitlebar) docAttrs.set('data-windows-titlebar', '')

  const frame = {
    getAttribute: (name) => frameAttrs.get(name) ?? null,
    hasAttribute: (name) => frameAttrs.has(name),
    setCollapsed(next) {
      if (next) frameAttrs.set('data-sidebar-collapsed', 'true')
      else frameAttrs.delete('data-sidebar-collapsed')
    },
    setDrawer(next) {
      if (next) frameAttrs.set('data-sidebar-drawer', 'true')
      else frameAttrs.delete('data-sidebar-drawer')
    },
  }

  const createElement = ({ tag, parent = null, hasMyDesktopEntry = false }) => {
    const el = {
      tag,
      parentElement: parent,
      closest(selector) {
        if (selector === 'button') {
          let cur = el
          while (cur) {
            if (cur.tag === 'button') return cur
            cur = cur.parentElement
          }
          return null
        }
        if (selector === '[data-sidebar-collapsed]') {
          return frameAttrs.has('data-sidebar-collapsed') ? frame : null
        }
        if (selector === '[data-sidebar-drawer]') {
          return frameAttrs.has('data-sidebar-drawer') ? frame : null
        }
        return null
      },
      querySelector(selector) {
        if (selector === '[data-my-desktop-entry="true"]') {
          return hasMyDesktopEntry ? { tag: 'span' } : null
        }
        return null
      },
    }
    return el
  }

  const myDesktopButton = createElement({ tag: 'button', hasMyDesktopEntry: true })
  const myDesktopSvgChild = createElement({ tag: 'rect', parent: myDesktopButton })
  const myDesktopLabelChild = createElement({ tag: 'span', parent: myDesktopButton })
  const myDesktopTextNode = { parentElement: myDesktopLabelChild }
  const otherButton = createElement({ tag: 'button', hasMyDesktopEntry: false })
  const otherChild = createElement({ tag: 'span', parent: otherButton })

  const listeners = new Set()
  const doc = {
    documentElement: {
      hasAttribute: (name) => docAttrs.has(name),
    },
    querySelector(selector) {
      if (selector === '[data-sidebar-collapsed]') {
        return frameAttrs.has('data-sidebar-collapsed') ? frame : null
      }
      if (selector === '[data-sidebar-drawer]') {
        return frameAttrs.has('data-sidebar-drawer') ? frame : null
      }
      return null
    },
    addEventListener(type, listener) {
      if (type === 'click') listeners.add(listener)
    },
    removeEventListener(type, listener) {
      if (type === 'click') listeners.delete(listener)
    },
    dispatchClick(target, { defaultPrevented = false } = {}) {
      for (const listener of [...listeners]) {
        listener({ target, defaultPrevented })
      }
    },
    listenerCount() {
      return listeners.size
    },
  }

  return {
    doc,
    frame,
    myDesktopButton,
    myDesktopSvgChild,
    myDesktopLabelChild,
    myDesktopTextNode,
    otherButton,
    otherChild,
  }
}

test('collapses expanded sidebar after 1-frame deferral when clicking the MyDesktop icon, label, or text node', () => {
  const dom = createFakeDom({ collapsed: false, drawer: false })
  let toggleCount = 0
  const queued = []
  const dispose = installSidebarAutoCollapseOnMyDesktopClick({
    doc: dom.doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
    scheduleFrame(cb) {
      let cancelled = false
      queued.push(() => {
        if (!cancelled) cb()
      })
      return () => {
        cancelled = true
      }
    },
  })

  dom.doc.dispatchClick(dom.myDesktopSvgChild)
  assert.equal(toggleCount, 0)
  queued.shift()()
  assert.equal(toggleCount, 1)

  dom.doc.dispatchClick(dom.myDesktopLabelChild)
  queued.shift()()
  assert.equal(toggleCount, 2)

  dom.doc.dispatchClick(dom.myDesktopTextNode)
  queued.shift()()
  assert.equal(toggleCount, 3)

  // Even on non-Windows platforms, if selectPanel already collapsed the sidebar
  // before the deferred frame fires, do not mistakenly reopen it.
  dom.doc.dispatchClick(dom.myDesktopButton)
  dom.frame.setCollapsed(true)
  queued.shift()()
  assert.equal(toggleCount, 3)

  dispose()
  assert.equal(dom.doc.listenerCount(), 0)
  dom.doc.dispatchClick(dom.myDesktopButton)
  assert.equal(queued.length, 0)
  assert.equal(toggleCount, 3)
})

test('does not toggle when the sidebar is already collapsed (e.g. 56px icon rail)', () => {
  const dom = createFakeDom({ collapsed: true, drawer: false })
  let toggleCount = 0
  const dispose = installSidebarAutoCollapseOnMyDesktopClick({
    doc: dom.doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
  })

  dom.doc.dispatchClick(dom.myDesktopButton)
  assert.equal(toggleCount, 0)
  dispose()
})

test('does not toggle in drawer mode because selectPanel already closes the drawer', () => {
  const dom = createFakeDom({ collapsed: false, drawer: true })
  let toggleCount = 0
  const dispose = installSidebarAutoCollapseOnMyDesktopClick({
    doc: dom.doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
  })

  dom.doc.dispatchClick(dom.myDesktopButton)
  assert.equal(toggleCount, 0)
  dispose()
})

test('ignores clicks on non-MyDesktop buttons and defaultPrevented clicks', () => {
  const dom = createFakeDom({ collapsed: false, drawer: false })
  let toggleCount = 0
  const dispose = installSidebarAutoCollapseOnMyDesktopClick({
    doc: dom.doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
  })

  assert.equal(findMyDesktopSidebarButton(dom.otherChild), null)
  dom.doc.dispatchClick(dom.otherChild)
  dom.doc.dispatchClick(dom.myDesktopButton, { defaultPrevented: true })
  assert.equal(toggleCount, 0)
  dispose()
})

test('Windows titlebar mode defers one frame and skips toggle if selectPanel already collapsed it', () => {
  const dom = createFakeDom({ collapsed: false, drawer: false, windowsTitlebar: true })
  let toggleCount = 0
  const queued = []
  const dispose = installSidebarAutoCollapseOnMyDesktopClick({
    doc: dom.doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
    scheduleFrame(cb) {
      let cancelled = false
      queued.push(() => {
        if (!cancelled) cb()
      })
      return () => {
        cancelled = true
      }
    },
  })

  // Case 1: selectPanel already collapsed the sidebar before the next frame.
  dom.doc.dispatchClick(dom.myDesktopButton)
  assert.equal(toggleCount, 0)
  dom.frame.setCollapsed(true)
  queued.shift()()
  assert.equal(toggleCount, 0)

  // Case 2: sidebar remained expanded after selectPanel -> collapses on frame.
  dom.frame.setCollapsed(false)
  dom.doc.dispatchClick(dom.myDesktopButton)
  assert.equal(toggleCount, 0)
  queued.shift()()
  assert.equal(toggleCount, 1)

  // Case 3: dispose cancels any pending frame callback.
  dom.doc.dispatchClick(dom.myDesktopButton)
  dispose()
  queued.shift()()
  assert.equal(toggleCount, 1)
})
