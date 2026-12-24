import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  createDefaultPreferences,
  parsePreferencesJson,
  sanitizePreferences,
  serializePreferencesJson,
} from '../src/shared/persistence.ts'
import {
  buildAppContextMenuItems,
  buildKeyboardMoveActions,
  sortItemsByVisualOrder,
} from '../src/client/desktop/context-menu-builder.ts'
import {
  findItemLocation,
  moveItemAcrossPages,
  placeItemWithReflow,
} from '../src/shared/grid-layout.ts'

const DEFAULT_PREFERENCES = createDefaultPreferences()

function makeMinimalStore(initialLayout) {
  let layout = initialLayout
  return {
    getSnapshot: () => ({ layout }),
    updateLayout: (updater) => {
      layout = updater(layout)
    },
    moveItem: (itemId, targetPageIndex, col, row) => {
      const loc = findItemLocation(layout, itemId)
      if (!loc) return
      if (loc.pageIndex === targetPageIndex) {
        layout = placeItemWithReflow(layout, targetPageIndex, itemId, col, row)
      } else {
        layout = moveItemAcrossPages(layout, itemId, targetPageIndex, col, row)
      }
    },
    addAppToFolder: () => {},
    hideApp: () => {},
    dissolveFolder: () => {},
    dispose: () => {},
  }
}

test('parsePreferencesJson migrates legacy payloads missing dock/appearance/hostIntegration fields', () => {
  // Empty / malformed JSON falls back to defaults
  assert.deepEqual(parsePreferencesJson(''), DEFAULT_PREFERENCES)
  assert.deepEqual(parsePreferencesJson('{invalid'), DEFAULT_PREFERENCES)

  // Legacy payload before dock, iconStyle, iconSize, and autoHideToolbar were added
  const legacyJson = JSON.stringify({
    version: 1,
    appearance: {
      glassStyle: 'high-contrast',
    },
    wallpaperPair: {
      enabled: true,
      light: { mode: 'preset', preset: 'aurora' },
    },
  })
  const migrated = parsePreferencesJson(legacyJson)
  assert.equal(migrated.appearance.glassStyle, 'high-contrast')
  assert.equal(migrated.appearance.iconStyle, DEFAULT_PREFERENCES.appearance.iconStyle)
  assert.equal(migrated.appearance.iconSize, DEFAULT_PREFERENCES.appearance.iconSize)
  assert.equal(migrated.appearance.autoHideToolbar, DEFAULT_PREFERENCES.appearance.autoHideToolbar)
  assert.equal(migrated.dock.showDock, true)
  assert.equal(migrated.dock.showSpotlight, true)
  assert.equal(migrated.hostIntegration.simplifySidebar, true)
  assert.equal(migrated.wallpaperPair.enabled, true)
  assert.equal(migrated.wallpaperPair.light.mode, 'preset')
  assert.equal(typeof migrated.wallpaperPair.light.preset, 'string')
})

test('sanitizePreferences clamps out-of-range values and preserves explicit Dock toggles', () => {
  const sanitized = sanitizePreferences({
    version: 1,
    appearance: {
      glassStyle: 'unknown-style',
      iconStyle: 'tinted',
      iconTintHue: 999,
      iconSize: 'large',
      autoHideToolbar: true,
    },
    dock: {
      showDock: false,
      showSpotlight: false,
    },
    hostIntegration: {
      simplifySidebar: false,
      autoCollapseSidebar: false,
      showLeadingHomeButton: false,
    },
  })

  assert.equal(sanitized.appearance.glassStyle, DEFAULT_PREFERENCES.appearance.glassStyle)
  assert.equal(sanitized.appearance.iconStyle, 'tinted')
  assert.ok(sanitized.appearance.iconTintHue >= 0 && sanitized.appearance.iconTintHue <= 360)
  assert.equal(sanitized.appearance.iconSize, 'large')
  assert.equal(sanitized.appearance.autoHideToolbar, true)
  assert.equal(sanitized.dock.showDock, false)
  assert.equal(sanitized.dock.showSpotlight, false)
  assert.equal(sanitized.hostIntegration.simplifySidebar, false)
  assert.equal(sanitized.hostIntegration.autoCollapseSidebar, false)
  assert.equal(sanitized.hostIntegration.showLeadingHomeButton, false)

  // Round-trip serialization preserves Dock & Appearance settings
  const reparsed = parsePreferencesJson(serializePreferencesJson(sanitized))
  assert.deepEqual(reparsed, sanitized)
})

test('sortItemsByVisualOrder sorts by row ascending then col ascending', () => {
  const raw = [
    { kind: 'app', itemId: 'p:r1c2', col: 2, row: 1 },
    { kind: 'app', itemId: 'p:r0c3', col: 3, row: 0 },
    { kind: 'app', itemId: 'p:r0c0', col: 0, row: 0 },
    { kind: 'app', itemId: 'p:r1c0', col: 0, row: 1 },
  ]
  const sorted = sortItemsByVisualOrder(raw)
  assert.deepEqual(
    sorted.map((item) => item.itemId),
    ['p:r0c0', 'p:r0c3', 'p:r1c0', 'p:r1c2'],
  )
})

test('buildKeyboardMoveActions supports widgets and reads live layout on execution', () => {
  const store = makeMinimalStore({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          // Intentionally out-of-order array indices vs visual reading order
          { kind: 'widget', itemId: 'widget:clock:1', widgetId: 'my-desktop:clock', size: '2x2', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 0, row: 2 },
        ],
      },
      {
        id: 'page-2',
        items: [{ kind: 'app', itemId: 'panel:c', col: 0, row: 0 }],
      },
    ],
  })

  const actions = buildKeyboardMoveActions({
    itemId: 'widget:clock:1',
    store,
    t: (key) => key,
  })
  const ids = actions.map((entry) => entry.id)
  assert.deepEqual(ids, ['move-earlier', 'move-later', 'move-next-page'])

  // Execute move-next-page and verify widget lands on page 2
  const moveNext = actions.find((entry) => entry.id === 'move-next-page')
  moveNext.onSelect()
  const locAfter = findItemLocation(store.getSnapshot().layout, 'widget:clock:1')
  assert.equal(locAfter?.pageIndex, 1)
  store.dispose()
})

test('buildAppContextMenuItems lists all eligible folders without 3-folder truncation', () => {
  const store = makeMinimalStore({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:target', col: 0, row: 0 },
          { kind: 'folder', itemId: 'folder:1', title: 'F1', col: 1, row: 0, children: ['a1', 'a2'] },
          { kind: 'folder', itemId: 'folder:2', title: 'F2', col: 2, row: 0, children: ['b1', 'b2'] },
          { kind: 'folder', itemId: 'folder:3', title: 'F3', col: 3, row: 0, children: ['c1', 'c2'] },
          { kind: 'folder', itemId: 'folder:4', title: 'F4', col: 4, row: 0, children: ['d1', 'd2'] },
          { kind: 'folder', itemId: 'folder:5', title: 'F5', col: 0, row: 1, children: ['e1', 'e2'] },
        ],
      },
    ],
  })

  const menuItems = buildAppContextMenuItems({
    app: {
      itemId: 'panel:target',
      category: 'A',
      panelId: 'target',
      title: 'Target',
      enabled: true,
      defaultVisible: true,
    },
    store,
    ctx: { layout: { selectPanel: () => {} }, get: () => undefined },
    iconOverrides: {},
    t: (key, params) => (params?.name ? `${key}:${params.name}` : key),
    onCloseFolder: () => {},
    onCustomize: () => {},
  })

  const folderEntries = menuItems.filter((item) => item.id.startsWith('move-into-folder:'))
  assert.equal(folderEntries.length, 5)
  assert.deepEqual(
    folderEntries.map((item) => item.id),
    [
      'move-into-folder:folder:1',
      'move-into-folder:folder:2',
      'move-into-folder:folder:3',
      'move-into-folder:folder:4',
      'move-into-folder:folder:5',
    ],
  )
  store.dispose()
})

test('MyDesktopView wires showPageDots, reduceMotion, and labelStyle preferences', () => {
  const viewSrc = readFileSync(
    new URL('../src/client/desktop/MyDesktopView.tsx', import.meta.url),
    'utf8',
  )
  assert.match(viewSrc, /const showPageDots = state\.preferences\.dock\.showPageDots/u)
  assert.match(viewSrc, /showPageDots=\{showPageDots\}/u)
  assert.match(viewSrc, /\{showDock && showPageDots && \(/u)
  assert.match(viewSrc, /const reduceMotion = state\.preferences\.appearance\.reduceMotion/u)
  assert.match(viewSrc, /const labelStyle = state\.preferences\.appearance\.labelStyle/u)
  assert.match(viewSrc, /data-reduce-motion=\{reduceMotion \? 'true' : undefined\}/u)
  assert.match(viewSrc, /data-label-style=\{labelStyle\}/u)
})
