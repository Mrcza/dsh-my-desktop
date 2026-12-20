import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatShortcutKeys,
  getMyDesktopShortcutHint,
  registerMyDesktopShortcut,
  toggleMyDesktopPanel,
} from '../src/client/shortcuts/shortcut-controller.ts'
import { MY_DESKTOP_PANEL_ID, MY_DESKTOP_SHORTCUT_ID } from '../src/shared/types.ts'

test('toggleMyDesktopPanel switches between MyDesktop and workspace cleanly', () => {
  let activePanelId = null
  const selected = []
  const layout = {
    panelInfo: {
      getSnapshot: () => ({ activePanelId }),
    },
    selectPanel(id) {
      selected.push(id)
      activePanelId = id
    },
  }

  toggleMyDesktopPanel(layout)
  assert.equal(activePanelId, MY_DESKTOP_PANEL_ID)

  toggleMyDesktopPanel(layout)
  assert.equal(activePanelId, null)
  assert.deepEqual(selected, [MY_DESKTOP_PANEL_ID, null])

  // Undefined layout is a safe no-op
  toggleMyDesktopPanel(undefined)
})

test('formatShortcutKeys formats macOS and Windows/Linux keycaps properly', () => {
  assert.equal(formatShortcutKeys([], 'macos'), '')
  assert.equal(formatShortcutKeys(['⌥', '⌘', 'H'], 'macos'), '⌥⌘H')
  assert.equal(formatShortcutKeys(['Ctrl', '+', 'Shift', '+', 'L'], 'windows'), 'Ctrl+Shift+L')
  assert.equal(formatShortcutKeys(['Alt', 'Shift', 'H'], 'linux'), 'Alt Shift H')
})

test('getMyDesktopShortcutHint reads active keycap hint or returns undefined when unbound', () => {
  assert.equal(getMyDesktopShortcutHint(undefined), undefined)

  const boundShortcuts = {
    platform: 'macos',
    catalog: {
      getSnapshot: () => [
        { id: 'other.cmd', keys: ['⌘', 'K'] },
        { id: MY_DESKTOP_SHORTCUT_ID, keys: ['⌥', '⌘', 'H'] },
      ],
    },
  }
  assert.equal(getMyDesktopShortcutHint(boundShortcuts), '⌥⌘H')

  const unboundShortcuts = {
    platform: 'windows',
    catalog: {
      getSnapshot: () => [{ id: MY_DESKTOP_SHORTCUT_ID, keys: [] }],
    },
  }
  assert.equal(getMyDesktopShortcutHint(unboundShortcuts), undefined)
})

test('registerMyDesktopShortcut registers handler, passes on non-sidebar modals, and disposes cleanly', () => {
  let registeredDef = null
  let disposed = false
  let activePanelId = null

  const layout = {
    panelInfo: { getSnapshot: () => ({ activePanelId }) },
    selectPanel(id) {
      activePanelId = id
    },
  }
  const shortcuts = {
    platform: 'macos',
    catalog: { getSnapshot: () => [] },
    register(def) {
      registeredDef = def
      return () => {
        disposed = true
      }
    },
  }
  const ctx = {
    layout,
    get(key) {
      if (key === 'shortcuts') return shortcuts
      if (key === 'layout') return layout
      return undefined
    },
  }

  const dispose = registerMyDesktopShortcut(ctx, (key) => `tr:${key}`)
  assert.ok(registeredDef)
  assert.equal(registeredDef.id, MY_DESKTOP_SHORTCUT_ID)
  assert.equal(registeredDef.label(), 'tr:shortcut.commandLabel')

  // Passes when an unrelated modal is open
  assert.deepEqual(registeredDef.resolve({ modal: 'settings' }), { status: 'pass' })

  // Handles when no modal or sidebar modal is open
  const handled = registeredDef.resolve({ modal: null })
  assert.equal(handled.status, 'handled')
  handled.run()
  assert.equal(activePanelId, MY_DESKTOP_PANEL_ID)

  const sidebarHandled = registeredDef.resolve({ modal: 'sidebar' })
  assert.equal(sidebarHandled.status, 'handled')
  sidebarHandled.run()
  assert.equal(activePanelId, null)

  dispose()
  assert.equal(disposed, true)
})
