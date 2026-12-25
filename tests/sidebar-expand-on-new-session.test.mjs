/**
 * Unit & integration tests for auto-expanding the left sidebar when clicking
 * DSH's top-left New Session button.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  findTopLeftNewSessionButton,
  installSidebarExpandOnNewSessionClick,
} from '../src/client/sidebar/sidebar-expand-on-new-session.ts'

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

function createFakeEl({
  tagName = 'DIV',
  attrs = {},
  className = '',
  id = '',
  textContent = '',
  parent = null,
  hasMyDesktopEntry = false,
  children = [],
} = {}) {
  const el = {
    tagName: tagName.toUpperCase(),
    className,
    id,
    textContent,
    parentElement: parent,
    children,
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name)
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null
    },
    closest(selector) {
      let cur = el
      while (cur) {
        if (matchesSimpleSelector(cur, selector)) return cur
        cur = cur.parentElement
      }
      return null
    },
    querySelector(selector) {
      if (selector === '[data-my-desktop-entry="true"]') {
        return hasMyDesktopEntry || findDescendant(el, (d) => d.hasMyDesktopEntry)
          ? { tagName: 'SPAN' }
          : null
      }
      if (selector === 'nav:has([data-my-desktop-entry="true"])') {
        return findDescendant(
          el,
          (d) =>
            d.tagName === 'NAV' &&
            Boolean(findDescendant(d, (inner) => inner.getAttribute('data-my-desktop-entry') === 'true')),
        )
      }
      if (selector === 'nav') {
        return findDescendant(el, (d) => d.tagName === 'NAV')
      }
      return null
    },
    querySelectorAll(selector) {
      const results = []
      const wanted = selector.split(',').map((s) => s.trim())
      walkDescendants(el, (node) => {
        if (wanted.some((w) => matchesSimpleSelector(node, w))) {
          results.push(node)
        }
      })
      return results
    },
    hasMyDesktopEntry,
  }
  return el
}

function matchesSimpleSelector(el, selector) {
  if (selector === 'button') return el.tagName === 'BUTTON'
  if (selector === 'nav') return el.tagName === 'NAV'
  if (selector === '[data-shell-leading]') return el.hasAttribute('data-shell-leading')
  if (selector === '[data-slot="sidebar"]') return el.getAttribute('data-slot') === 'sidebar'
  if (selector === '[data-sidebar-collapsed]') return el.hasAttribute('data-sidebar-collapsed')
  if (selector === '[data-sidebar-drawer]') return el.hasAttribute('data-sidebar-drawer')
  return false
}

function walkDescendants(root, visit) {
  for (const child of root.children ?? []) {
    visit(child)
    walkDescendants(child, visit)
  }
}

function findDescendant(root, predicate) {
  for (const child of root.children ?? []) {
    if (predicate(child)) return child
    const nested = findDescendant(child, predicate)
    if (nested) return nested
  }
  return null
}

function createFakeDoc({ collapsed = true, frameExtraAttrs = {} } = {}) {
  const frameAttrs = new Map(Object.entries(frameExtraAttrs))
  if (collapsed) frameAttrs.set('data-sidebar-collapsed', 'true')

  const frame = {
    tagName: 'DIV',
    parentElement: null,
    children: [],
    hasAttribute: (name) => frameAttrs.has(name),
    getAttribute: (name) => frameAttrs.get(name) ?? null,
    setCollapsed(next) {
      if (next) frameAttrs.set('data-sidebar-collapsed', 'true')
      else frameAttrs.delete('data-sidebar-collapsed')
    },
  }

  const listenerRecords = []
  const doc = {
    frame,
    listenerRecords,
    querySelector(selector) {
      if (selector === '[data-sidebar-collapsed]') {
        return frameAttrs.has('data-sidebar-collapsed') ? frame : null
      }
      if (selector === '[data-sidebar-drawer]') {
        return frameAttrs.has('data-sidebar-drawer') ? frame : null
      }
      return null
    },
    addEventListener(type, listener, capture) {
      if (type === 'click') {
        listenerRecords.push({ listener, capture: Boolean(capture) })
      }
    },
    removeEventListener(type, listener, capture) {
      if (type === 'click') {
        const idx = listenerRecords.findIndex(
          (r) => r.listener === listener && r.capture === Boolean(capture),
        )
        if (idx >= 0) listenerRecords.splice(idx, 1)
      }
    },
    dispatchClick(target, { defaultPrevented = false, button = 0 } = {}) {
      for (const rec of [...listenerRecords]) {
        rec.listener({ target, defaultPrevented, button })
      }
    },
  }
  return doc
}

function buildLeadingSeatFixture() {
  const seat = createFakeEl({ tagName: 'DIV', attrs: { 'data-shell-leading': '' } })
  const controls = createFakeEl({ tagName: 'DIV', parent: seat })
  const toggleBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'aria-label': 'Toggle sidebar' },
    parent: controls,
  })
  const newChatBtn = createFakeEl({
    tagName: 'BUTTON',
    parent: controls,
  })
  const newChatSvg = createFakeEl({ tagName: 'SVG', parent: newChatBtn })
  const newChatSpan = createFakeEl({ tagName: 'SPAN', parent: newChatBtn })
  const newChatText = { parentElement: newChatSpan }
  const homeBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'data-my-desktop-leading-home': 'true' },
    parent: seat,
  })
  controls.children = [toggleBtn, newChatBtn]
  newChatBtn.children = [newChatSvg, newChatSpan]
  seat.children = [controls, homeBtn]
  return { seat, toggleBtn, newChatBtn, newChatSvg, newChatText, homeBtn }
}

function buildSidebarRailFixture({ logoIsButton = true, newSessionCue = false } = {}) {
  const sidebar = createFakeEl({ tagName: 'ASIDE', attrs: { 'data-slot': 'sidebar' } })
  const logoRow = createFakeEl({ tagName: 'DIV', parent: sidebar })
  const logoControl = createFakeEl({
    tagName: logoIsButton ? 'BUTTON' : 'DIV',
    parent: logoRow,
  })
  logoRow.children = [logoControl]

  const newSessionRow = createFakeEl({
    tagName: 'DIV',
    className: newSessionCue ? 'SidebarRoot_newSessionRow__abc' : '',
    parent: sidebar,
  })
  const newSessionBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: newSessionCue ? { 'aria-label': '新建会话' } : {},
    parent: newSessionRow,
  })
  const newSessionIcon = createFakeEl({ tagName: 'PATH', parent: newSessionBtn })
  newSessionBtn.children = [newSessionIcon]
  newSessionRow.children = [newSessionBtn]

  const nav = createFakeEl({ tagName: 'NAV', parent: sidebar })
  const entryWrap = createFakeEl({ tagName: 'DIV', parent: nav })
  const entrySpan = createFakeEl({
    tagName: 'SPAN',
    attrs: { 'data-my-desktop-entry': 'true' },
  })
  const myDesktopBtn = createFakeEl({
    tagName: 'BUTTON',
    parent: entryWrap,
    hasMyDesktopEntry: true,
    children: [entrySpan],
  })
  entrySpan.parentElement = myDesktopBtn
  entryWrap.children = [myDesktopBtn]
  nav.children = [entryWrap]

  const searchBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'aria-label': 'Search' },
    parent: sidebar,
  })
  const settingsBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'aria-label': 'Settings' },
    parent: sidebar,
  })

  sidebar.children = [logoRow, newSessionRow, nav, searchBtn, settingsBtn]
  return { sidebar, logoControl, newSessionBtn, newSessionIcon, myDesktopBtn, searchBtn, settingsBtn }
}

function createFrameQueue() {
  const queue = []
  return {
    queue,
    scheduleFrame(cb) {
      let cancelled = false
      queue.push(() => {
        if (!cancelled) cb()
      })
      return () => {
        cancelled = true
      }
    },
    flush() {
      const batch = queue.splice(0)
      for (const fn of batch) fn()
    },
  }
}

test('expands collapsed sidebar after 1 frame when clicking the 2nd native button in [data-shell-leading]', () => {
  const doc = createFakeDoc({ collapsed: true })
  const leading = buildLeadingSeatFixture()
  const frames = createFrameQueue()
  let toggleCount = 0

  const dispose = installSidebarExpandOnNewSessionClick({
    doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
    scheduleFrame: frames.scheduleFrame,
  })

  assert.equal(doc.listenerRecords.length, 1)
  assert.equal(doc.listenerRecords[0].capture, true)

  // Button, SVG child, and text node inside the 2nd button all match.
  doc.dispatchClick(leading.newChatBtn)
  assert.equal(toggleCount, 0)
  frames.flush()
  assert.equal(toggleCount, 1)

  doc.dispatchClick(leading.newChatSvg)
  frames.flush()
  assert.equal(toggleCount, 2)

  doc.dispatchClick(leading.newChatText)
  frames.flush()
  assert.equal(toggleCount, 3)

  // 1st button (sidebar toggle) and injected Return-to-Desktop home button are ignored.
  assert.equal(findTopLeftNewSessionButton(leading.toggleBtn, doc), null)
  assert.equal(findTopLeftNewSessionButton(leading.homeBtn, doc), null)
  doc.dispatchClick(leading.toggleBtn)
  doc.dispatchClick(leading.homeBtn)
  frames.flush()
  assert.equal(toggleCount, 3)

  dispose()
  assert.equal(doc.listenerRecords.length, 0)
})

test('expands collapsed sidebar when clicking newSessionRow inside [data-slot="sidebar"] and ignores all other buttons', () => {
  const doc = createFakeDoc({ collapsed: true })
  const rail = buildSidebarRailFixture({ logoIsButton: true, newSessionCue: false })
  const railCueOnly = buildSidebarRailFixture({ logoIsButton: false, newSessionCue: true })
  const frames = createFrameQueue()
  let toggleCount = 0

  const dispose = installSidebarExpandOnNewSessionClick({
    doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
    scheduleFrame: frames.scheduleFrame,
  })

  // Positional match (2nd button before <nav>) and nested SVG path.
  doc.dispatchClick(rail.newSessionBtn)
  frames.flush()
  assert.equal(toggleCount, 1)

  doc.dispatchClick(rail.newSessionIcon)
  frames.flush()
  assert.equal(toggleCount, 2)

  // Cue match when logo is non-button.
  doc.dispatchClick(railCueOnly.newSessionBtn)
  frames.flush()
  assert.equal(toggleCount, 3)

  // Logo, MyDesktop nav button, search, and settings below <nav> are ignored.
  assert.equal(findTopLeftNewSessionButton(rail.logoControl, doc), null)
  assert.equal(findTopLeftNewSessionButton(rail.myDesktopBtn, doc), null)
  assert.equal(findTopLeftNewSessionButton(rail.searchBtn, doc), null)
  assert.equal(findTopLeftNewSessionButton(rail.settingsBtn, doc), null)
  doc.dispatchClick(rail.logoControl)
  doc.dispatchClick(rail.myDesktopBtn)
  doc.dispatchClick(rail.searchBtn)
  doc.dispatchClick(rail.settingsBtn)
  frames.flush()
  assert.equal(toggleCount, 3)

  dispose()
})

test('ignores expanded sidebar, pre-expanded deferred frame, disabled controls, defaultPrevented, and non-primary clicks', () => {
  const doc = createFakeDoc({ collapsed: false })
  const rail = buildSidebarRailFixture({ logoIsButton: true, newSessionCue: true })
  const frames = createFrameQueue()
  let toggleCount = 0

  const dispose = installSidebarExpandOnNewSessionClick({
    doc,
    getLayout: () => ({
      toggleSidebar() {
        toggleCount += 1
      },
    }),
    scheduleFrame: frames.scheduleFrame,
  })

  // Already expanded at click time -> no-op.
  doc.dispatchClick(rail.newSessionBtn)
  frames.flush()
  assert.equal(toggleCount, 0)

  // Collapsed at click time, but expands before the deferred frame -> no-op.
  doc.frame.setCollapsed(true)
  doc.dispatchClick(rail.newSessionBtn)
  assert.equal(frames.queue.length, 1)
  doc.frame.setCollapsed(false)
  frames.flush()
  assert.equal(toggleCount, 0)

  // defaultPrevented & right-click -> no-op.
  doc.frame.setCollapsed(true)
  doc.dispatchClick(rail.newSessionBtn, { defaultPrevented: true })
  doc.dispatchClick(rail.newSessionBtn, { button: 2 })
  assert.equal(frames.queue.length, 0)

  // Disabled / aria-disabled / menu triggers -> ignored.
  const seat = createFakeEl({ tagName: 'DIV', attrs: { 'data-shell-leading': '' } })
  const disabledBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'aria-label': 'New session', disabled: '' },
    parent: seat,
  })
  const ariaDisabledBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'aria-label': 'New chat', 'aria-disabled': 'true' },
    parent: seat,
  })
  const menuBtn = createFakeEl({
    tagName: 'BUTTON',
    attrs: { 'aria-label': 'New session', 'aria-haspopup': 'menu' },
    parent: seat,
  })
  assert.equal(findTopLeftNewSessionButton(disabledBtn, doc), null)
  assert.equal(findTopLeftNewSessionButton(ariaDisabledBtn, doc), null)
  assert.equal(findTopLeftNewSessionButton(menuBtn, doc), null)

  // Dispose cancels pending frame cleanly.
  doc.dispatchClick(rail.newSessionBtn)
  assert.equal(frames.queue.length, 1)
  dispose()
  frames.flush()
  assert.equal(toggleCount, 0)
  assert.equal(doc.listenerRecords.length, 0)
})

test('index.tsx and sidebar/index.ts wire installSidebarExpandOnNewSessionClick cleanly', () => {
  const indexSrc = readSrc('../src/client/index.tsx')
  assert.match(indexSrc, /installSidebarExpandOnNewSessionClick/u)
  assert.match(indexSrc, /my-desktop: expand sidebar on top-left new session/u)

  const sidebarBarrel = readSrc('../src/client/sidebar/index.ts')
  assert.match(sidebarBarrel, /sidebar-expand-on-new-session\.ts/u)
  assert.match(sidebarBarrel, /installSidebarExpandOnNewSessionClick/u)
  assert.match(sidebarBarrel, /findTopLeftNewSessionButton/u)
})
