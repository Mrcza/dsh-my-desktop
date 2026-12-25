/**
 * Unit & integration tests for the guarded top-bar window-drag region.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  EXTERNAL_WINDOW_DRAG_BLOCKER_SELECTOR,
  hasBlockingExternalOverlay,
  observeExternalOverlayState,
  shouldEnableHeaderWindowDrag,
} from '../src/client/desktop/window-drag.ts'

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

function makeDialogNode({
  attrs = {},
  connected = true,
  hidden = false,
  rects = [{}],
  closestHiddenOrInert = false,
  closestAriaHidden = false,
  display = 'block',
  visibility = 'visible',
} = {}) {
  return {
    isConnected: connected,
    hidden,
    __style: { display, visibility },
    getClientRects: () => rects,
    getAttribute: (name) => (Object.prototype.hasOwnProperty.call(attrs, name) ? attrs[name] : null),
    closest: (selector) => {
      if (selector === '[aria-hidden="true"]') return closestAriaHidden ? {} : null
      if (selector === '[hidden], [inert]') return closestHiddenOrInert ? {} : null
      return null
    },
  }
}

const readFakeStyle = (node) => node.__style ?? null

function makeDoc(nodes, { body = { nodeName: 'BODY' }, documentElement = { nodeName: 'HTML' } } = {}) {
  return {
    body,
    documentElement,
    querySelectorAll: (selector) => {
      assert.equal(selector, EXTERNAL_WINDOW_DRAG_BLOCKER_SELECTOR)
      return nodes
    },
  }
}

test('shouldEnableHeaderWindowDrag enables drag only when desktop is active and unobstructed', () => {
  assert.equal(
    shouldEnableHeaderWindowDrag({
      isDesktopActive: true,
      overlayActive: false,
      itemDragActive: false,
      externalOverlayOpen: false,
    }),
    true,
  )
  assert.equal(
    shouldEnableHeaderWindowDrag({
      isDesktopActive: false,
      overlayActive: false,
      itemDragActive: false,
      externalOverlayOpen: false,
    }),
    false,
  )
  assert.equal(
    shouldEnableHeaderWindowDrag({
      isDesktopActive: true,
      overlayActive: true,
      itemDragActive: false,
      externalOverlayOpen: false,
    }),
    false,
  )
  assert.equal(
    shouldEnableHeaderWindowDrag({
      isDesktopActive: true,
      overlayActive: false,
      itemDragActive: true,
      externalOverlayOpen: false,
    }),
    false,
  )
  assert.equal(
    shouldEnableHeaderWindowDrag({
      isDesktopActive: true,
      overlayActive: false,
      itemDragActive: false,
      externalOverlayOpen: true,
    }),
    false,
  )
})

test('hasBlockingExternalOverlay ignores absent, Spotlight, internal, and hidden dialogs', () => {
  assert.equal(hasBlockingExternalOverlay(null), false)
  assert.equal(hasBlockingExternalOverlay(undefined), false)
  assert.equal(hasBlockingExternalOverlay(makeDoc([]), null, readFakeStyle), false)

  const collapsedSpotlight = makeDialogNode({ attrs: { 'data-spotlight-dialog': 'true' } })
  const internalDialog = makeDialogNode({ attrs: { role: 'dialog' } })
  const ariaHiddenAncestor = makeDialogNode({ attrs: { role: 'dialog' }, closestAriaHidden: true })
  const hiddenFlag = makeDialogNode({ attrs: { role: 'dialog' }, hidden: true })
  const inertAncestor = makeDialogNode({ attrs: { role: 'dialog' }, closestHiddenOrInert: true })
  const selfAriaHidden = makeDialogNode({ attrs: { role: 'dialog', 'aria-hidden': 'true' } })
  const zeroRect = makeDialogNode({ attrs: { role: 'dialog' }, rects: [] })
  const displayNone = makeDialogNode({ attrs: { role: 'dialog' }, display: 'none' })
  const visibilityHidden = makeDialogNode({ attrs: { role: 'dialog' }, visibility: 'hidden' })
  const disconnected = makeDialogNode({ attrs: { role: 'dialog' }, connected: false })

  const rootEl = { contains: (node) => node === internalDialog }

  assert.equal(
    hasBlockingExternalOverlay(
      makeDoc([
        collapsedSpotlight,
        internalDialog,
        ariaHiddenAncestor,
        hiddenFlag,
        inertAncestor,
        selfAriaHidden,
        zeroRect,
        displayNone,
        visibilityHidden,
        disconnected,
      ]),
      rootEl,
      readFakeStyle,
    ),
    false,
  )
})

test('hasBlockingExternalOverlay detects visible external dialog, alertdialog, aria-modal, and open dialog', () => {
  for (const attrs of [
    { role: 'dialog' },
    { role: 'alertdialog' },
    { 'aria-modal': 'true' },
    { open: '' },
  ]) {
    const dialog = makeDialogNode({ attrs })
    const rootEl = { contains: () => false }
    assert.equal(
      hasBlockingExternalOverlay(makeDoc([dialog]), rootEl, readFakeStyle),
      true,
      `expected attrs ${JSON.stringify(attrs)} to block window drag`,
    )
  }
})

test('observeExternalOverlayState reports initial state, ignores internal mutations, coalesces frames, and disposes cleanly', () => {
  let nodes = []
  const internalChild = { id: 'clock-tick' }
  const externalNode = { id: 'portal-dialog' }
  const rootEl = { contains: (node) => node === internalChild }

  const changes = []
  let scheduled = []
  let cancelledCount = 0
  let disconnected = false
  let observeArgs = null
  let mutationCallback = null

  class FakeObserver {
    constructor(cb) {
      mutationCallback = cb
    }
    observe(target, options) {
      observeArgs = { target, options }
    }
    disconnect() {
      disconnected = true
    }
  }

  const doc = makeDoc([])
  doc.querySelectorAll = () => nodes

  const dispose = observeExternalOverlayState({
    doc,
    rootEl,
    onChange: (open) => changes.push(open),
    ObserverCtor: FakeObserver,
    scheduleFrame: (cb) => {
      const entry = { cb, cancelled: false }
      scheduled.push(entry)
      return () => {
        entry.cancelled = true
        cancelledCount += 1
      }
    },
    readStyle: readFakeStyle,
  })

  // Initial synchronous report + observer wired to document.body.
  assert.deepEqual(changes, [false])
  assert.equal(observeArgs.target, doc.body)
  assert.equal(observeArgs.options.subtree, true)
  assert.equal(observeArgs.options.childList, true)
  assert.equal(observeArgs.options.attributes, true)

  // Internal mutations must not schedule a scan.
  mutationCallback([{ target: internalChild }])
  assert.equal(scheduled.length, 0)

  // Multiple external mutations coalesce into a single scheduled evaluation.
  nodes = [makeDialogNode({ attrs: { role: 'dialog' } })]
  mutationCallback([{ target: externalNode }])
  mutationCallback([{ target: externalNode }])
  assert.equal(scheduled.length, 1)

  scheduled[0].cb()
  assert.deepEqual(changes, [false, true])

  // Redundant external mutation with unchanged result does not emit again.
  mutationCallback([{ target: externalNode }])
  assert.equal(scheduled.length, 2)
  scheduled[1].cb()
  assert.deepEqual(changes, [false, true])

  // Closing the dialog emits false.
  nodes = []
  mutationCallback([{ target: externalNode }])
  assert.equal(scheduled.length, 3)
  scheduled[2].cb()
  assert.deepEqual(changes, [false, true, false])

  // Pending frame is cancelled and observer disconnected on dispose.
  mutationCallback([{ target: externalNode }])
  assert.equal(scheduled.length, 4)
  dispose()
  assert.equal(disconnected, true)
  assert.equal(cancelledCount, 1)

  // Calling a cancelled callback after dispose is a safe no-op.
  nodes = [makeDialogNode({ attrs: { role: 'dialog' } })]
  scheduled[3].cb()
  assert.deepEqual(changes, [false, true, false])
})

test('MyDesktopView, useExternalOverlayGuard, and desktop.css wire the top-bar drag strip cleanly', () => {
  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')
  assert.match(viewSrc, /useExternalOverlayGuard/u)
  assert.match(viewSrc, /shouldEnableHeaderWindowDrag/u)
  assert.match(viewSrc, /className="dsh-lp-window-drag-region"/u)
  assert.match(viewSrc, /data-window-drag=\{headerWindowDragEnabled \? 'true' : 'false'\}/u)

  const hookSrc = readSrc('../src/client/desktop/useExternalOverlayGuard.ts')
  assert.match(hookSrc, /observeExternalOverlayState/u)
  assert.match(hookSrc, /if \(!enabled\)/u)

  const desktopCss = readSrc('../src/client/styles/desktop.css')
  assert.match(desktopCss, /\.dsh-lp-header \{[\s\S]*?padding-top:\s*0;[\s\S]*?padding-left:\s*var\(--dsh-frame-leading-clearance,\s*0px\);/u)
  assert.match(desktopCss, /\.dsh-lp-toolbar \{[\s\S]*?margin-top:\s*10px;[\s\S]*?margin-bottom:\s*4px;/u)
  // Ensure the shared wallpaper selector targeting [data-shell-leading] does not gain toolbar margins.
  const sharedWallpaperRule =
    desktopCss.match(
      /\.dsh-lp-on-wallpaper \.dsh-lp-toolbar,\s*html:has\(\.dsh-lp-root\.dsh-lp-on-wallpaper:not\(\[data-desktop-active='false'\]\)\) \[data-shell-leading\] \{([^}]*)\}/u,
    )?.[1] ?? ''
  assert.doesNotMatch(sharedWallpaperRule, /\bmargin-top\b/u)
})
