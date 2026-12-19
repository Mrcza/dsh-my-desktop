import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

import {
  MY_DESKTOP_CACHE_KEY,
  addAppToFolder,
  createDefaultSnapshot,
  findItemLocation,
  parseWarmCacheJson,
  serializeLayoutJson,
  serializeSnapshotToHostConfig,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

const reactStubUrl = 'my-desktop-test:react'
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') return { shortCircuit: true, url: reactStubUrl }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === reactStubUrl) {
      return {
        shortCircuit: true,
        format: 'module',
        source:
          'export function useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot() }\nexport default { useSyncExternalStore };\n',
      }
    }
    return nextLoad(url, context)
  },
})

const { createMyDesktopStore } = await import('../src/client/store/my-desktop-store.ts')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function makeMemoryStorage() {
  const data = new Map()
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
  }
}

function makeStoreHarness({ mutateImpl, debounceMs = 5 } = {}) {
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: serializeSnapshotToHostConfig(createDefaultSnapshot()),
  }
  const listeners = new Set()
  const mutateCalls = []
  const form = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async mutate(ops) {
      mutateCalls.push(ops)
      if (mutateImpl && (await mutateImpl(ops, snapshot.value)) === false) {
        return false
      }
      const value = { ...snapshot.value }
      for (const op of ops) {
        if (op.op === 'set') value[op.path[0]] = op.value
      }
      snapshot = { ...snapshot, revision: snapshot.revision + 1, value }
      for (const listener of [...listeners]) listener()
      return true
    },
    async set(field, value) {
      return form.mutate([{ op: 'set', path: [field], value }])
    },
  }
  const ctx = {
    configForms: {
      get(namespace) {
        return namespace === 'dsh-my-desktop' ? form : undefined
      },
    },
  }
  const storage = makeMemoryStorage()
  const store = createMyDesktopStore(ctx, { storage, debounceMs })
  return { store, form, mutateCalls, storage }
}

function listAppOccurrences(layout) {
  const ids = []
  for (const page of layout.pages) {
    for (const item of page.items) {
      if (item.kind === 'app') ids.push(item.itemId)
      else if (item.kind === 'folder') ids.push(...item.children)
    }
  }
  return ids
}

function assertUniqueApps(layout) {
  const ids = listAppOccurrences(layout)
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
  assert.deepEqual(duplicates, [], `duplicate app ids: ${duplicates.join(', ')}`)
  assert.deepEqual(validateLayoutInvariants(layout).errors, [])
}

function makeFakeTarget() {
  const listeners = new Map()
  return {
    addEventListener(type, listener) {
      let bucket = listeners.get(type)
      if (!bucket) {
        bucket = new Set()
        listeners.set(type, bucket)
      }
      bucket.add(listener)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener)
    },
    dispatch(type) {
      for (const listener of [...(listeners.get(type) ?? [])]) listener({ type })
    },
    listenerCount(type) {
      return listeners.get(type)?.size ?? 0
    },
  }
}

function installLifecycleTargets() {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const fakeWindow = makeFakeTarget()
  const fakeDocument = Object.assign(makeFakeTarget(), { visibilityState: 'visible' })
  Object.defineProperty(globalThis, 'window', {
    value: fakeWindow,
    configurable: true,
    writable: true,
  })
  Object.defineProperty(globalThis, 'document', {
    value: fakeDocument,
    configurable: true,
    writable: true,
  })
  return {
    fakeWindow,
    fakeDocument,
    restore() {
      if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
      else delete globalThis.window
      if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument)
      else delete globalThis.document
    },
  }
}

test('SSR/node environment without window or document still creates and flushes a store', async () => {
  assert.equal(typeof window, 'undefined')
  assert.equal(typeof document, 'undefined')
  const { store, mutateCalls } = makeStoreHarness({ debounceMs: 5 })
  store.setOpenOnStartup(true)
  await sleep(30)
  assert.equal(mutateCalls.length, 1)
  assert.equal(mutateCalls[0][0].value, true)
  store.dispose()
})

test('hide-app Undo re-homes a sibling dragged into another folder without duplicating apps', () => {
  const { store } = makeStoreHarness()
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:work',
            title: 'Work',
            col: 0,
            row: 0,
            children: ['panel:plugins', 'panel:schedules'],
          },
          {
            kind: 'folder',
            itemId: 'folder:other',
            title: 'Other',
            col: 2,
            row: 0,
            children: ['panel:other', 'panel:more'],
          },
          { kind: 'app', itemId: 'panel:extra', col: 4, row: 0 },
        ],
      },
    ],
  })
  store.hideApp('panel:plugins', 'Undo', 'hidden')
  const undo = store.getSnapshot().toast?.onUndo
  assert.equal(typeof undo, 'function')

  // hideApp removed the hidden app from its two-child folder, which dissolved
  // into the surviving sibling at the folder's original cell.
  assert.equal(findItemLocation(store.getSnapshot().layout, 'folder:work'), null)
  assert.ok(findItemLocation(store.getSnapshot().layout, 'panel:schedules'))

  // While the toast is open the user drags that former sibling into another folder.
  store.updateLayout((layout) => addAppToFolder(layout, 'panel:schedules', 'folder:other'))
  const movedFolder = findItemLocation(store.getSnapshot().layout, 'folder:other')
  assert.equal(movedFolder?.item.kind, 'folder')
  if (movedFolder?.item.kind === 'folder') {
    assert.deepEqual(movedFolder.item.children, ['panel:other', 'panel:more', 'panel:schedules'])
  }
  assert.equal(findItemLocation(store.getSnapshot().layout, 'panel:schedules'), null)

  undo()
  let layout = store.getSnapshot().layout
  assertUniqueApps(layout)
  const restoredFolder = findItemLocation(layout, 'folder:work')
  assert.ok(restoredFolder)
  assert.equal(restoredFolder.item.kind, 'folder')
  if (restoredFolder.item.kind === 'folder') {
    assert.deepEqual(restoredFolder.item.children, ['panel:plugins', 'panel:schedules'])
  }
  const otherFolder = findItemLocation(layout, 'folder:other')
  assert.ok(otherFolder)
  assert.equal(otherFolder.item.kind, 'folder')
  if (otherFolder.item.kind === 'folder') {
    assert.deepEqual(otherFolder.item.children, ['panel:other', 'panel:more'])
  }
  assert.ok(findItemLocation(layout, 'panel:extra'))
  assert.equal(store.getSnapshot().visibility.hiddenIds.includes('panel:plugins'), false)

  // Repeating the captured undo callback must not duplicate anything.
  const layoutAfterFirstUndo = serializeLayoutJson(layout)
  const visibilityAfterFirstUndo = store.getSnapshot().visibility
  undo()
  undo()
  layout = store.getSnapshot().layout
  assert.equal(serializeLayoutJson(layout), layoutAfterFirstUndo)
  assert.deepEqual(store.getSnapshot().visibility, visibilityAfterFirstUndo)
  assertUniqueApps(layout)
  store.dispose()
})

test('hide-app Undo reinserts the app into a still-present folder at its original index', () => {
  const { store } = makeStoreHarness()
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:work',
            title: 'Work',
            col: 0,
            row: 0,
            children: ['panel:plugins', 'panel:schedules', 'panel:extra'],
          },
          { kind: 'app', itemId: 'panel:other', col: 2, row: 0 },
        ],
      },
    ],
  })
  store.hideApp('panel:schedules', 'Undo', 'hidden')
  const undo = store.getSnapshot().toast?.onUndo
  assert.equal(typeof undo, 'function')

  // Unrelated edit during the toast window must survive the undo.
  store.updateLayout((layout) => ({
    version: 1,
    pages: layout.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.kind === 'app' && item.itemId === 'panel:other'
          ? { ...item, col: 3, row: 2 }
          : item,
      ),
    })),
  }))
  undo()

  const layout = store.getSnapshot().layout
  assertUniqueApps(layout)
  const folder = findItemLocation(layout, 'folder:work')
  assert.equal(folder?.item.kind, 'folder')
  if (folder?.item.kind === 'folder') {
    assert.deepEqual(folder.item.children, ['panel:plugins', 'panel:schedules', 'panel:extra'])
  }
  assert.equal(findItemLocation(layout, 'panel:schedules'), null)
  const moved = findItemLocation(layout, 'panel:other')
  assert.ok(moved)
  assert.equal(moved.item.col, 3)
  assert.equal(moved.item.row, 2)
  store.dispose()
})

test('restoreApp does not insert a second copy when the hidden app already exists in a folder', () => {
  const { store } = makeStoreHarness()
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:manual',
            title: 'Manual',
            col: 0,
            row: 0,
            children: ['panel:plugins', 'panel:schedules'],
          },
          { kind: 'app', itemId: 'panel:extra', col: 2, row: 0 },
        ],
      },
    ],
  })
  store.hideApp('panel:plugins', 'Undo', 'hidden')
  assert.ok(store.getSnapshot().visibility.hiddenIds.includes('panel:plugins'))

  // Simulate the layout (but not the visibility ledger) already containing the
  // hidden app inside a folder when restoreApp runs.
  store.updateLayout((layout) => ({
    version: 1,
    pages: layout.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.kind === 'app' && item.itemId === 'panel:schedules'
          ? {
              kind: 'folder',
              itemId: 'folder:manual',
              title: 'Manual',
              col: item.col,
              row: item.row,
              children: ['panel:plugins', 'panel:schedules'],
            }
          : item,
      ),
    })),
  }))

  store.restoreApp('panel:plugins')
  let layout = store.getSnapshot().layout
  assertUniqueApps(layout)
  assert.equal(findItemLocation(layout, 'panel:plugins'), null)
  const folder = findItemLocation(layout, 'folder:manual')
  assert.equal(folder?.item.kind, 'folder')
  if (folder?.item.kind === 'folder') {
    assert.deepEqual(folder.item.children, ['panel:plugins', 'panel:schedules'])
  }
  assert.equal(store.getSnapshot().visibility.hiddenIds.includes('panel:plugins'), false)

  // A genuinely hidden, absent app still receives exactly one fresh slot.
  store.hideApp('panel:plugins', 'Undo', 'hidden')
  assert.equal(listAppOccurrences(store.getSnapshot().layout).filter((id) => id === 'panel:plugins').length, 0)
  store.restoreApp('panel:plugins')
  layout = store.getSnapshot().layout
  assertUniqueApps(layout)
  assert.equal(listAppOccurrences(layout).filter((id) => id === 'panel:plugins').length, 1)
  assert.ok(findItemLocation(layout, 'panel:plugins'))
  store.dispose()
})

test('setBackgroundPluginShown(true) does not duplicate an app already inside a folder', () => {
  const { store } = makeStoreHarness()
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:bg',
            title: 'Background',
            col: 0,
            row: 0,
            children: ['bundle:alpha', 'bundle:beta'],
          },
          { kind: 'app', itemId: 'panel:extra', col: 2, row: 0 },
        ],
      },
    ],
  })
  store.setBackgroundPluginShown('bundle:beta', true)
  const layout = store.getSnapshot().layout
  assertUniqueApps(layout)
  assert.equal(findItemLocation(layout, 'bundle:beta'), null)
  const folder = findItemLocation(layout, 'folder:bg')
  assert.equal(folder?.item.kind, 'folder')
  if (folder?.item.kind === 'folder') {
    assert.deepEqual(folder.item.children, ['bundle:alpha', 'bundle:beta'])
  }
  assert.deepEqual(store.getSnapshot().visibility.shownBackgroundIds, ['bundle:beta'])
  store.dispose()
})

test('pagehide flushes a pending debounced write immediately while keeping the warm cache', async (t) => {
  const env = installLifecycleTargets()
  const { store, mutateCalls, storage } = makeStoreHarness({ debounceMs: 5000 })
  t.after(() => {
    store.dispose()
    env.restore()
  })

  assert.equal(env.fakeWindow.listenerCount('pagehide'), 1)
  assert.equal(env.fakeWindow.listenerCount('beforeunload'), 1)
  assert.equal(env.fakeDocument.listenerCount('visibilitychange'), 1)

  store.setOpenOnStartup(true)
  const warm = parseWarmCacheJson(storage.getItem(MY_DESKTOP_CACHE_KEY))
  assert.equal(warm?.snapshot.openOnStartup, true)
  assert.equal(mutateCalls.length, 0, 'debounce timer is still pending')

  const startedAt = Date.now()
  env.fakeWindow.dispatch('pagehide')
  assert.equal(mutateCalls.length, 1, 'pagehide must issue the Host write synchronously')
  await sleep(20)
  assert.ok(Date.now() - startedAt < 1000)
  assert.equal(mutateCalls.length, 1)
  const ops = mutateCalls[0]
  assert.deepEqual(ops.map((op) => op.path[0]), ['openOnStartup'])
  assert.equal(ops[0].value, true)
  assert.equal(store.getSnapshot().saveError, false)
})

test('beforeunload flushes immediately and cancels the debounce timer', async (t) => {
  const env = installLifecycleTargets()
  const { store, mutateCalls } = makeStoreHarness({ debounceMs: 60 })
  t.after(() => {
    store.dispose()
    env.restore()
  })

  store.setIconOverride('panel:plugins', { customTitle: 'My Plugins' })
  assert.equal(mutateCalls.length, 0)
  env.fakeWindow.dispatch('beforeunload')
  assert.equal(mutateCalls.length, 1)
  await sleep(140)
  assert.equal(mutateCalls.length, 1)
  const op = mutateCalls[0].find((entry) => entry.path[0] === 'iconOverridesJson')
  assert.ok(op)
  assert.equal(JSON.parse(op.value)['panel:plugins'].customTitle, 'My Plugins')
})

test('visibilitychange flushes only when the document becomes hidden', async (t) => {
  const env = installLifecycleTargets()
  const { store, mutateCalls } = makeStoreHarness({ debounceMs: 5000 })
  t.after(() => {
    store.dispose()
    env.restore()
  })

  store.setIconOverride('panel:plugins', { paletteId: 'ocean-teal' })
  env.fakeDocument.visibilityState = 'visible'
  env.fakeDocument.dispatch('visibilitychange')
  await sleep(10)
  assert.equal(mutateCalls.length, 0)

  env.fakeDocument.visibilityState = 'hidden'
  env.fakeDocument.dispatch('visibilitychange')
  assert.equal(mutateCalls.length, 1)
  await sleep(20)
  assert.equal(mutateCalls.length, 1)
  const op = mutateCalls[0].find((entry) => entry.path[0] === 'iconOverridesJson')
  assert.ok(op)
  assert.equal(JSON.parse(op.value)['panel:plugins'].paletteId, 'ocean-teal')
})

test('dispose flushes pending dirty fields and removes lifecycle listeners', async (t) => {
  const env = installLifecycleTargets()
  const { store, mutateCalls } = makeStoreHarness({ debounceMs: 5000 })
  t.after(() => {
    store.dispose()
    env.restore()
  })

  store.setOpenOnStartup(true)
  store.setIconOverride('panel:plugins', { customTitle: 'Pinned' })
  assert.equal(mutateCalls.length, 0)
  assert.equal(env.fakeWindow.listenerCount('pagehide'), 1)
  assert.equal(env.fakeWindow.listenerCount('beforeunload'), 1)
  assert.equal(env.fakeDocument.listenerCount('visibilitychange'), 1)

  store.dispose()
  assert.equal(mutateCalls.length, 1, 'dispose must issue the Host write synchronously')
  assert.equal(env.fakeWindow.listenerCount('pagehide'), 0)
  assert.equal(env.fakeWindow.listenerCount('beforeunload'), 0)
  assert.equal(env.fakeDocument.listenerCount('visibilitychange'), 0)
  await sleep(20)
  assert.equal(mutateCalls.length, 1)
  const fields = mutateCalls[0].map((op) => op.path[0]).sort()
  assert.deepEqual(fields, ['iconOverridesJson', 'openOnStartup'])
  const openOp = mutateCalls[0].find((op) => op.path[0] === 'openOnStartup')
  assert.equal(openOp.value, true)
  const iconsOp = mutateCalls[0].find((op) => op.path[0] === 'iconOverridesJson')
  assert.equal(JSON.parse(iconsOp.value)['panel:plugins'].customTitle, 'Pinned')

  // Lifecycle events after dispose must not revive writes.
  env.fakeWindow.dispatch('pagehide')
  env.fakeDocument.visibilityState = 'hidden'
  env.fakeDocument.dispatch('visibilitychange')
  await sleep(10)
  assert.equal(mutateCalls.length, 1)
})

test('setAppsVisible toggles single and batch system/marketplace apps atomically and ignores disabled apps', () => {
  const { store } = makeStoreHarness()
  const apps = [
    {
      itemId: 'panel:plugins',
      category: 'A',
      source: 'system',
      enabled: true,
      title: 'Plugins',
      panelId: 'plugins',
      defaultVisible: false,
      order: 0,
    },
    {
      itemId: 'bundle:@local/theme',
      category: 'B',
      source: 'marketplace',
      enabled: true,
      title: 'Theme',
      packageName: '@local/theme',
      defaultVisible: true,
      order: 10_000,
    },
    {
      itemId: 'bundle:@local/mcp',
      category: 'C',
      source: 'marketplace',
      enabled: true,
      title: 'MCP',
      packageName: '@local/mcp',
      defaultVisible: false,
      order: 20_000,
    },
    {
      itemId: 'bundle:@local/disabled-tool',
      category: 'B',
      source: 'marketplace',
      enabled: false,
      title: 'Disabled Tool',
      packageName: '@local/disabled-tool',
      defaultVisible: false,
      order: 30_000,
    },
  ]

  // Show all (including default-hidden system & Class C apps) in one atomic call; disabled app is ignored.
  store.setAppsVisible(apps, true)
  let snap = store.getSnapshot()
  assertUniqueApps(snap.layout)
  assert.deepEqual(snap.visibility.hiddenIds, [])
  assert.deepEqual(snap.visibility.shownBackgroundIds, ['panel:plugins', 'bundle:@local/mcp'])
  assert.equal(listAppOccurrences(snap.layout).length, 3)

  // Calling show all again is a no-op with no duplicates.
  store.setAppsVisible(apps, true)
  snap = store.getSnapshot()
  assertUniqueApps(snap.layout)
  assert.equal(listAppOccurrences(snap.layout).length, 3)

  // Hide only the marketplace apps (Class B -> hiddenIds, Class C -> removed from shownBackgroundIds).
  store.setAppsVisible(apps.slice(1), false)
  snap = store.getSnapshot()
  assertUniqueApps(snap.layout)
  assert.deepEqual(snap.visibility.hiddenIds, ['bundle:@local/theme'])
  assert.deepEqual(snap.visibility.shownBackgroundIds, ['panel:plugins'])
  assert.deepEqual(listAppOccurrences(snap.layout), ['panel:plugins'])

  // Hide the system plugin -> removed from shownBackgroundIds and layout (never pollutes hiddenIds).
  store.setAppsVisible([apps[0]], false)
  snap = store.getSnapshot()
  assertUniqueApps(snap.layout)
  assert.deepEqual(snap.visibility.hiddenIds, ['bundle:@local/theme'])
  assert.deepEqual(snap.visibility.shownBackgroundIds, [])
  assert.deepEqual(listAppOccurrences(snap.layout), [])
  store.dispose()
})

test('hideApp on a !defaultVisible plugin removes it from shownBackgroundIds without polluting hiddenIds', () => {
  const { store } = makeStoreHarness()
  store.setBackgroundPluginShown('bundle:@local/mcp', true)
  assert.deepEqual(store.getSnapshot().visibility.shownBackgroundIds, ['bundle:@local/mcp'])

  store.hideApp('bundle:@local/mcp', 'Undo', 'hidden', { defaultVisible: false })
  let snap = store.getSnapshot()
  assert.deepEqual(snap.visibility.hiddenIds, [])
  assert.deepEqual(snap.visibility.shownBackgroundIds, [])
  assert.equal(listAppOccurrences(snap.layout).includes('bundle:@local/mcp'), false)

  // Undo restores it back to shownBackgroundIds and desktop without touching hiddenIds.
  snap.toast?.onUndo?.()
  snap = store.getSnapshot()
  assert.deepEqual(snap.visibility.hiddenIds, [])
  assert.deepEqual(snap.visibility.shownBackgroundIds, ['bundle:@local/mcp'])
  assert.equal(listAppOccurrences(snap.layout).includes('bundle:@local/mcp'), true)
  store.dispose()
})

test('hideApp Undo does not resurrect a dissolved folder sibling that was also hidden in the meantime', () => {
  const { store } = makeStoreHarness()
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:pair',
            title: 'Pair',
            col: 1,
            row: 1,
            children: ['panel:alpha', 'panel:beta'],
          },
        ],
      },
    ],
  })

  // Hide alpha -> folder dissolves so beta becomes top-level.
  store.hideApp('panel:alpha', 'Undo', 'hidden alpha')
  const undoAlpha = store.getSnapshot().toast?.onUndo
  assert.equal(typeof undoAlpha, 'function')

  // Before undoing alpha, user also hides beta.
  store.hideApp('panel:beta', 'Undo', 'hidden beta')
  assert.equal(store.getSnapshot().visibility.hiddenIds.includes('panel:beta'), true)
  assert.deepEqual(listAppOccurrences(store.getSnapshot().layout), [])

  // Now undo alpha: beta must NOT be resurrected as a ghost item inside a recreated folder!
  undoAlpha()
  const snap = store.getSnapshot()
  assertUniqueApps(snap.layout)
  assert.equal(findItemLocation(snap.layout, 'folder:pair'), null)
  assert.ok(findItemLocation(snap.layout, 'panel:alpha'))
  assert.equal(listAppOccurrences(snap.layout).includes('panel:beta'), false)
  assert.equal(snap.visibility.hiddenIds.includes('panel:beta'), true)
  assert.equal(snap.visibility.hiddenIds.includes('panel:alpha'), false)
  store.dispose()
})

test('compactLayout compacts fragmented layout, persists changes, and Undo restores exact snapshot and page', async () => {
  const { store, mutateCalls, storage } = makeStoreHarness({ debounceMs: 5 })
  const fragmentedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:work',
            title: 'Work',
            col: 2,
            row: 0,
            children: ['panel:a', 'panel:b'],
          },
          {
            kind: 'widget',
            itemId: 'widget:clock:1',
            widgetId: 'my-desktop:clock',
            size: '2x2',
            col: 3,
            row: 2,
          },
        ],
      },
      {
        id: 'page-2',
        items: [{ kind: 'app', itemId: 'panel:c', col: 4, row: 3 }],
      },
    ],
  }
  store.setLayout(fragmentedLayout, 1)
  await sleep(25)
  const initialMutateCount = mutateCalls.length
  const beforeJson = serializeLayoutJson(store.getSnapshot().layout)
  assert.equal(store.getSnapshot().activePageIndex, 1)

  const changed = store.compactLayout({
    undoLabel: 'Undo',
    compactedText: 'Desktop layout auto-aligned',
    alreadyCompactText: 'Already aligned',
  })
  assert.equal(changed, true)

  let snap = store.getSnapshot()
  assertUniqueApps(snap.layout)
  assert.equal(snap.layout.pages.length, 1)
  assert.equal(snap.activePageIndex, 0)
  assert.equal(snap.toast?.text, 'Desktop layout auto-aligned')
  assert.equal(snap.toast?.undoLabel, 'Undo')
  assert.equal(typeof snap.toast?.onUndo, 'function')

  // Warm cache & Host persistence updated
  const warmAfterCompact = parseWarmCacheJson(storage.getItem(MY_DESKTOP_CACHE_KEY))
  assert.equal(serializeLayoutJson(warmAfterCompact.snapshot.layout), serializeLayoutJson(snap.layout))
  await sleep(25)
  assert.equal(mutateCalls.length, initialMutateCount + 1)
  assert.deepEqual(
    mutateCalls[mutateCalls.length - 1].map((op) => op.path[0]),
    ['layoutJson'],
  )

  // Undo restores exact pre-compaction layout & activePageIndex and dismisses toast
  const undo = snap.toast.onUndo
  undo()
  snap = store.getSnapshot()
  assert.equal(serializeLayoutJson(snap.layout), beforeJson)
  assert.equal(snap.activePageIndex, 1)
  assert.equal(snap.toast, null)
  await sleep(25)
  assert.equal(mutateCalls.length, initialMutateCount + 2)

  // Repeating Undo is a safe no-op with zero extra writes
  undo()
  await sleep(25)
  assert.equal(mutateCalls.length, initialMutateCount + 2)
  store.dispose()
})

test('compactLayout on an already-compact layout skips writes and shows lightweight toast without Undo', async () => {
  const { store, mutateCalls } = makeStoreHarness({ debounceMs: 5 })
  const compactInitial = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 1, row: 0 },
        ],
      },
    ],
  }
  store.setLayout(compactInitial)
  await sleep(25)
  const mutateCountBefore = mutateCalls.length

  const changed = store.compactLayout({
    undoLabel: 'Undo',
    compactedText: 'Desktop layout auto-aligned',
    alreadyCompactText: 'Desktop layout is already aligned',
  })
  assert.equal(changed, false)

  const snap = store.getSnapshot()
  assert.equal(snap.toast?.text, 'Desktop layout is already aligned')
  assert.equal(snap.toast?.undoLabel, undefined)
  assert.equal(snap.toast?.onUndo, undefined)

  await sleep(25)
  assert.equal(mutateCalls.length, mutateCountBefore, 'already-compact layout must not trigger Host writes')
  store.dispose()
})

test('setAutoAlign(true) compacts immediately and keeps layout continuously aligned on subsequent edits', async () => {
  const { ctx, mutateCalls } = createMockCtx()
  const store = createMyDesktopStore(ctx, { storage: null, debounceMs: 5 })

  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 4, row: 1 },
          { kind: 'app', itemId: 'panel:c', col: 1, row: 2 },
        ],
      },
    ],
  })
  assert.equal(store.getSnapshot().autoAlign, false)
  assert.deepEqual(
    store.getSnapshot().layout.pages[0]?.items.map((item) => [item.itemId, item.col, item.row]),
    [
      ['panel:a', 2, 0],
      ['panel:b', 4, 1],
      ['panel:c', 1, 2],
    ],
  )

  // Enabling autoAlign immediately compacts and persists both autoAlign and layoutJson.
  store.setAutoAlign(true)
  assert.equal(store.getSnapshot().autoAlign, true)
  assert.deepEqual(
    store.getSnapshot().layout.pages[0]?.items.map((item) => [item.itemId, item.col, item.row]),
    [
      ['panel:a', 0, 0],
      ['panel:b', 1, 0],
      ['panel:c', 2, 0],
    ],
  )
  await sleep(25)
  const lastOps = mutateCalls[mutateCalls.length - 1] ?? []
  const fields = lastOps.map((op) => op.path[0]).sort()
  assert.deepEqual(fields, ['autoAlign', 'layoutJson'])

  // Hiding the middle item automatically closes the gap without manual compact.
  store.hideApp('panel:b', 'Undo', 'Hidden')
  assert.deepEqual(
    store.getSnapshot().layout.pages[0]?.items.map((item) => [item.itemId, item.col, item.row]),
    [
      ['panel:a', 0, 0],
      ['panel:c', 1, 0],
    ],
  )

  // Drag/drop or manual setLayout with gaps is automatically compacted while autoAlign is ON.
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:c', col: 3, row: 2 },
        ],
      },
    ],
  })
  assert.deepEqual(
    store.getSnapshot().layout.pages[0]?.items.map((item) => [item.itemId, item.col, item.row]),
    [
      ['panel:a', 0, 0],
      ['panel:c', 1, 0],
    ],
  )

  // Turning autoAlign OFF stops auto-compacting future edits.
  store.setAutoAlign(false)
  assert.equal(store.getSnapshot().autoAlign, false)
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:c', col: 3, row: 2 },
        ],
      },
    ],
  })
  assert.deepEqual(
    store.getSnapshot().layout.pages[0]?.items.map((item) => [item.itemId, item.col, item.row]),
    [
      ['panel:a', 0, 0],
      ['panel:c', 3, 2],
    ],
  )

  store.dispose()
})
