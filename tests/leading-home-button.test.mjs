import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  LEADING_HOME_BUTTON_ATTR,
  LEADING_HOME_BUTTON_CSS,
  LEADING_HOME_STYLE_MARKER,
  SHELL_LEADING_SELECTOR,
  installLeadingHomeButton,
} from '../src/client/sidebar/leading-home-button.ts'

function createFakeElement(tag) {
  const attrs = new Map()
  const children = []
  const listeners = new Map()

  const el = {
    tagName: tag.toUpperCase(),
    type: '',
    title: '',
    textContent: '',
    parentElement: null,
    get isConnected() {
      let cur = el
      while (cur) {
        if (cur.tagName === 'BODY' || cur.tagName === 'HEAD') return true
        cur = cur.parentElement
      }
      return false
    },
    get children() {
      return children
    },
    get lastElementChild() {
      return children.length > 0 ? children[children.length - 1] : null
    },
    setAttribute(name, value) {
      attrs.set(name, String(value))
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null
    },
    removeAttribute(name) {
      attrs.delete(name)
    },
    appendChild(child) {
      if (child.parentElement && child.parentElement !== el) {
        child.remove()
      } else {
        const idx = children.indexOf(child)
        if (idx !== -1) children.splice(idx, 1)
      }
      child.parentElement = el
      children.push(child)
      return child
    },
    remove() {
      if (!el.parentElement) return
      const siblings = el.parentElement.children
      const idx = siblings.indexOf(el)
      if (idx !== -1) siblings.splice(idx, 1)
      el.parentElement = null
    },
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(listener)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener)
    },
    click() {
      for (const listener of [...(listeners.get('click') ?? [])]) {
        listener({ target: el })
      }
    },
    querySelector(selector) {
      if (selector === `style[data-dsh-my-desktop="${LEADING_HOME_STYLE_MARKER}"]`) {
        return (
          children.find(
            (child) =>
              child.tagName === 'STYLE' &&
              child.getAttribute('data-dsh-my-desktop') === LEADING_HOME_STYLE_MARKER,
          ) ?? null
        )
      }
      return null
    },
  }

  return el
}

function createFakeDocument() {
  const head = createFakeElement('head')
  const body = createFakeElement('body')
  let leadingSeat = null

  const doc = {
    head,
    body,
    documentElement: body,
    createElement(tag) {
      return createFakeElement(tag)
    },
    createElementNS(_ns, tag) {
      return createFakeElement(tag)
    },
    querySelector(selector) {
      if (selector === SHELL_LEADING_SELECTOR) return leadingSeat
      return null
    },
    mountLeadingSeat() {
      const seat = createFakeElement('div')
      const nativeControls = createFakeElement('div')
      seat.appendChild(nativeControls)
      body.appendChild(seat)
      leadingSeat = seat
      return { seat, nativeControls }
    },
    unmountLeadingSeat() {
      if (leadingSeat) {
        leadingSeat.remove()
        leadingSeat = null
      }
    },
  }

  return doc
}

function createFakeObserverClass() {
  const instances = []
  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback
      this.disconnected = false
      this.target = null
      instances.push(this)
    }
    observe(target) {
      this.target = target
    }
    disconnect() {
      this.disconnected = true
    }
    trigger() {
      if (!this.disconnected) this.callback([], this)
    }
  }
  return { FakeMutationObserver, instances }
}

function createObservable(initial) {
  let value = initial
  const listeners = new Set()
  return {
    getSnapshot: () => value,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set(next) {
      value = next
      for (const listener of [...listeners]) listener()
    },
    listenerCount: () => listeners.size,
  }
}

test('mounts Return-to-Desktop button as last child of [data-shell-leading] and navigates to my-desktop on click', () => {
  const doc = createFakeDocument()
  const { seat, nativeControls } = doc.mountLeadingSeat()
  const { FakeMutationObserver, instances } = createFakeObserverClass()
  const panelInfo = createObservable({ activePanelId: 'plugins' })
  const selected = []

  const dispose = installLeadingHomeButton({
    doc,
    getLayout: () => ({
      panelInfo,
      selectPanel(id) {
        selected.push(id)
        panelInfo.set({ activePanelId: id })
      },
    }),
    getLabel: () => '返回桌面',
    ObserverCtor: FakeMutationObserver,
  })

  assert.equal(seat.children.length, 2)
  assert.equal(seat.children[0], nativeControls)
  const button = seat.lastElementChild
  assert.equal(button.getAttribute(LEADING_HOME_BUTTON_ATTR), 'true')
  assert.equal(button.getAttribute('aria-label'), '返回桌面')
  assert.equal(button.title, '返回桌面')
  assert.equal(button.getAttribute('data-active'), null)
  assert.equal(button.hidden, false)
  assert.equal(button.getAttribute('hidden'), null)
  assert.equal(doc.head.children.length, 1)

  button.click()
  assert.deepEqual(selected, ['my-desktop'])
  assert.equal(button.getAttribute('data-active'), 'true')
  assert.equal(button.getAttribute('aria-current'), 'page')
  assert.equal(button.hidden, true)
  assert.equal(button.getAttribute('hidden'), '')

  // Switching to another plugin clears active state and shows the button again.
  panelInfo.set({ activePanelId: 'disk-monitor' })
  assert.equal(button.getAttribute('data-active'), null)
  assert.equal(button.getAttribute('aria-current'), null)
  assert.equal(button.hidden, false)
  assert.equal(button.getAttribute('hidden'), null)

  dispose()
  assert.equal(seat.children.length, 1)
  assert.equal(doc.head.children.length, 0)
  assert.equal(instances[0].disconnected, true)
  assert.equal(panelInfo.listenerCount(), 0)
})

test('re-mounts automatically via rAF batching and short-circuits querySelector when already connected', () => {
  const doc = createFakeDocument()
  let queryCount = 0
  const origQuerySelector = doc.querySelector.bind(doc)
  doc.querySelector = (selector) => {
    if (selector === SHELL_LEADING_SELECTOR) queryCount += 1
    return origQuerySelector(selector)
  }
  const { FakeMutationObserver, instances } = createFakeObserverClass()
  const panelInfo = createObservable({ activePanelId: null })
  const queuedFrames = []
  const flushFrames = () => {
    while (queuedFrames.length > 0) {
      const fn = queuedFrames.shift()
      fn()
    }
  }

  const dispose = installLeadingHomeButton({
    doc,
    getLayout: () => ({
      panelInfo,
      selectPanel() {},
    }),
    getLabel: () => 'Open MyDesktop',
    ObserverCtor: FakeMutationObserver,
    scheduleFrame(cb) {
      let cancelled = false
      queuedFrames.push(() => {
        if (!cancelled) cb()
      })
      return () => {
        cancelled = true
      }
    },
  })

  assert.equal(queryCount, 1)
  assert.equal(doc.body.children.length, 0)

  // Multiple rapid mutations coalesce into one rAF sync.
  const first = doc.mountLeadingSeat()
  instances[0].trigger()
  instances[0].trigger()
  instances[0].trigger()
  assert.equal(queuedFrames.length, 1)
  flushFrames()
  assert.equal(queryCount, 2)
  assert.equal(first.seat.children.length, 2)
  assert.equal(first.seat.lastElementChild.getAttribute(LEADING_HOME_BUTTON_ATTR), 'true')

  // Unrelated DOM mutations while button stays connected short-circuit completely.
  instances[0].trigger()
  instances[0].trigger()
  assert.equal(queuedFrames.length, 0)
  assert.equal(queryCount, 2)

  doc.unmountLeadingSeat()
  instances[0].trigger()
  flushFrames()

  const second = doc.mountLeadingSeat()
  instances[0].trigger()
  flushFrames()
  assert.equal(second.seat.children.length, 2)
  assert.equal(second.seat.lastElementChild.getAttribute(LEADING_HOME_BUTTON_ATTR), 'true')

  dispose()
  assert.equal(second.seat.children.length, 1)
})

test('reactively updates tooltip, aria-label, and aria-keyshortcuts on locale or shortcut changes', () => {
  const doc = createFakeDocument()
  const { seat } = doc.mountLeadingSeat()
  const { FakeMutationObserver } = createFakeObserverClass()
  const panelInfo = createObservable({ activePanelId: null })
  const locale = createObservable('zh')
  const catalog = createObservable([
    { id: 'my-desktop.open', keys: ['⌘', '⌥', 'H'], aria: 'Meta+Alt+H' },
  ])
  const shortcutsSource = createObservable({ catalog })

  let label = '返回桌面'
  const dispose = installLeadingHomeButton({
    doc,
    getLayout: () => ({ panelInfo, selectPanel() {} }),
    getLabel: () => label,
    locale,
    shortcutsSource,
    ObserverCtor: FakeMutationObserver,
  })

  const button = seat.lastElementChild
  assert.equal(button.title, '返回桌面 (⌘⌥H)')
  assert.equal(button.getAttribute('aria-keyshortcuts'), 'Meta+Alt+H')

  // Shortcut rebound -> tooltip updates immediately.
  catalog.set([{ id: 'my-desktop.open', keys: ['⌘', '⇧', 'D'], aria: 'Meta+Shift+D' }])
  assert.equal(button.title, '返回桌面 (⌘⇧D)')
  assert.equal(button.getAttribute('aria-keyshortcuts'), 'Meta+Shift+D')

  // Locale switches to English -> label and title update.
  label = 'Open MyDesktop'
  locale.set('en')
  assert.equal(button.getAttribute('aria-label'), 'Open MyDesktop')
  assert.equal(button.title, 'Open MyDesktop (⌘⇧D)')

  // Shortcuts service detaches -> tooltip degrades cleanly.
  shortcutsSource.set(undefined)
  assert.equal(button.title, 'Open MyDesktop')
  assert.equal(button.getAttribute('aria-keyshortcuts'), null)

  dispose()
  assert.equal(locale.listenerCount(), 0)
  assert.equal(catalog.listenerCount(), 0)
  assert.equal(shortcutsSource.listenerCount(), 0)
})

test('passes shortcuts.platform to formatShortcutKeys and hides [data-active="true"] button cleanly', () => {
  const doc = createFakeDocument()
  const { seat } = doc.mountLeadingSeat()
  const { FakeMutationObserver } = createFakeObserverClass()
  const panelInfo = createObservable({ activePanelId: 'my-desktop' })
  const catalog = createObservable([
    { id: 'my-desktop.open', keys: ['Ctrl', 'Alt', 'H'], aria: 'Control+Alt+H' },
  ])
  const shortcutsSource = createObservable({ platform: 'win32', catalog })

  const dispose = installLeadingHomeButton({
    doc,
    getLayout: () => ({ panelInfo, selectPanel() {} }),
    getLabel: () => 'Open MyDesktop',
    shortcutsSource,
    ObserverCtor: FakeMutationObserver,
  })

  const button = seat.lastElementChild
  assert.equal(button.title, 'Open MyDesktop (Ctrl Alt H)')
  assert.equal(button.getAttribute('data-active'), 'true')
  assert.equal(button.hidden, true)
  assert.equal(button.getAttribute('hidden'), '')
  assert.match(
    LEADING_HOME_BUTTON_CSS,
    /\[data-my-desktop-leading-home="true"\]\[data-active="true"\],[\s\S]*?display:\s*none !important;/u,
  )

  dispose()
})

test('scopes --dsh-frame-leading-clearance bump to non-active panels and unifies [data-shell-leading] with .dsh-lp-toolbar in tokens.css + desktop.css', () => {
  // Every clearance rule must exclude [data-active="true"] so MyDesktop never reserves phantom width.
  const clearanceRules = LEADING_HOME_BUTTON_CSS.match(/--dsh-frame-leading-clearance:\s*\d+px;/gu) ?? []
  assert.equal(clearanceRules.length, 4)
  const rawUnscopedHas = LEADING_HOME_BUTTON_CSS.match(
    /:has\(> \[data-shell-leading\] \[data-my-desktop-leading-home="true"\]\)/gu,
  )
  assert.equal(rawUnscopedHas, null)
  const scopedHas = LEADING_HOME_BUTTON_CSS.match(
    /:has\(> \[data-shell-leading\] \[data-my-desktop-leading-home="true"\]:not\(\[data-active="true"\]\)\)/gu,
  )
  assert.equal(scopedHas?.length, 6)

  // Wallpaper glass capsule CSS must NOT be duplicated inside leading-home-button.ts
  // (decoupled from showLeadingHomeButton toggle; single source of truth in tokens.css + desktop.css).
  assert.doesNotMatch(LEADING_HOME_BUTTON_CSS, /\.dsh-lp-on-wallpaper/u)

  const tokensCss = readFileSync(new URL('../src/client/styles/tokens.css', import.meta.url), 'utf8')
  const desktopCss = readFileSync(new URL('../src/client/styles/desktop.css', import.meta.url), 'utf8')

  // tokens.css binds [data-shell-leading] directly onto the exact same wallpaper & 3-tier glass token blocks.
  assert.match(
    tokensCss,
    /\.dsh-lp-root\.dsh-lp-on-wallpaper,\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{/u,
  )
  assert.match(
    tokensCss,
    /\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\],\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\]:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{/u,
  )
  assert.match(
    tokensCss,
    /\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-glass-style='crystal'\],\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-glass-style='crystal'\]:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{/u,
  )
  assert.match(
    tokensCss,
    /\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\]\[data-glass-style='crystal'\],\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\]\[data-glass-style='crystal'\]:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{/u,
  )
  assert.match(
    tokensCss,
    /\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-glass-style='high-contrast'\],\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-glass-style='high-contrast'\]:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{/u,
  )
  assert.match(
    tokensCss,
    /\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\]\[data-glass-style='high-contrast'\],\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\]\[data-glass-style='high-contrast'\]:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{/u,
  )

  // desktop.css shares one capsule rule & button interaction rules (hover, active spring scale, focus-visible)
  // across both .dsh-lp-toolbar and [data-shell-leading], while keeping auto-hide scoped to .dsh-lp-toolbar only.
  assert.match(
    desktopCss,
    /\.dsh-lp-on-wallpaper \.dsh-lp-toolbar,\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{[\s\S]*?height:\s*34px;[\s\S]*?background:\s*var\(--lp-glass-bg\);/u,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-on-wallpaper \.dsh-lp-toolbar-btn,\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] button \{[\s\S]*?width:\s*28px;[\s\S]*?height:\s*28px;[\s\S]*?color:\s*#1e293b;/u,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-on-wallpaper \.dsh-lp-toolbar-btn:active,\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] button:active \{[\s\S]*?transform:\s*scale\(0\.93\);/u,
  )
  assert.match(
    desktopCss,
    /\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\] \.dsh-lp-toolbar-btn,\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper\[data-color-scheme='dark'\]:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] button \{[\s\S]*?color:\s*#f1f5f9;/u,
  )
  assert.doesNotMatch(desktopCss, /\[data-auto-hide='true'\][\s\S]{0,120}\[data-shell-leading\]/u)
})

test('MyDesktopView differentiates top-right toolbar icons and exposes data-desktop-active', () => {
  const src = readFileSync(new URL('../src/client/desktop/MyDesktopView.tsx', import.meta.url), 'utf8')
  const plusBlock = src.match(/function ToolbarPlusIcon\(\)[\s\S]*?\n\}/u)?.[0] ?? ''
  const manageBlock = src.match(/function ToolbarManageIcon\(\)[\s\S]*?\n\}/u)?.[0] ?? ''
  const settingsBlock = src.match(/function ToolbarSettingsIcon\(\)[\s\S]*?\n\}/u)?.[0] ?? ''

  // All 3 right-side toolbar icons match DSH native 18x18 / 20x20 viewBox & 1.35 stroke scale.
  assert.match(plusBlock, /width="18" height="18" viewBox="0 0 20 20"/u)
  assert.match(manageBlock, /width="18" height="18" viewBox="0 0 20 20"/u)
  assert.match(settingsBlock, /width="18" height="18" viewBox="0 0 20 20"/u)

  // ToolbarPlusIcon renders a minimal widget card + corner plus (no inner clutter, not a bare plus).
  assert.match(plusBlock, /M15 2\.75v4\.5M12\.75 5h4\.5/u)
  assert.doesNotMatch(plusBlock, /<rect\b/u)

  // ToolbarManageIcon uses a clean 2-row app list rather than a 2x2 four-square grid.
  assert.equal((manageBlock.match(/<rect\b/gu) ?? []).length, 2)
  assert.equal((manageBlock.match(/<path\b/gu) ?? []).length, 2)

  // Root element exposes data-desktop-active so wallpaper chrome rules never leak to non-desktop views.
  assert.match(src, /data-desktop-active=\{isDesktopActive \? 'true' : 'false'\}/u)
})
