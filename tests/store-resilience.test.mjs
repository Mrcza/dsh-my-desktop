import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

import {
  createDefaultSnapshot,
  findItemLocation,
  serializeSnapshotToHostConfig,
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

function makeStoreHarness({ mutateImpl } = {}) {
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
  const store = createMyDesktopStore(ctx, {
    storage: makeMemoryStorage(),
    debounceMs: 5,
  })
  return { store, form, mutateCalls }
}

test('failed Host write preserves optimistic state and retries failed fields on the next edit', async () => {
  let rejectWrites = true
  const { store, mutateCalls } = makeStoreHarness({
    mutateImpl: async () => (rejectWrites ? false : undefined),
  })

  store.setOpenOnStartup(true)
  assert.equal(store.getSnapshot().openOnStartup, true)
  await sleep(30)

  // The rejected write must NOT roll the local optimistic state back.
  assert.equal(store.getSnapshot().openOnStartup, true)
  assert.equal(store.getSnapshot().saveError, true)
  assert.equal(mutateCalls.length, 1)

  rejectWrites = false
  store.setIconOverride('panel:plugins', { customTitle: 'My Plugins' })
  await sleep(30)

  assert.equal(store.getSnapshot().saveError, false)
  assert.equal(store.getSnapshot().openOnStartup, true)
  assert.equal(store.getSnapshot().iconOverrides['panel:plugins']?.customTitle, 'My Plugins')
  assert.equal(mutateCalls.length, 2)
  const retriedFields = mutateCalls[1].map((op) => op.path[0]).sort()
  assert.deepEqual(retriedFields, ['iconOverridesJson', 'openOnStartup'])
  const openOnStartupOp = mutateCalls[1].find((op) => op.path[0] === 'openOnStartup')
  assert.equal(openOnStartupOp?.value, true)
  store.dispose()
})

test('non-pruning reconcile preserves saved Class B entries while bundle discovery is unsettled', () => {
  const { store } = makeStoreHarness()
  const saved = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [{ kind: 'app', itemId: 'bundle:@deepseek-ai/dsh-base', col: 0, row: 0 }],
      },
    ],
  }
  store.setLayout(saved)
  const panelApp = {
    itemId: 'panel:plugins',
    category: 'A',
    source: 'marketplace',
    enabled: true,
    title: 'Plugins',
    defaultVisible: true,
    order: 10,
    panelId: 'plugins',
  }

  store.reconcileWithApps([panelApp], { allowPruneAndPersist: false })
  let layout = store.getSnapshot().layout
  assert.ok(findItemLocation(layout, 'bundle:@deepseek-ai/dsh-base'))
  assert.ok(findItemLocation(layout, 'panel:plugins'))

  // Once discovery is settled, pruning is allowed and removes the unknown bundle.
  store.reconcileWithApps([panelApp], { allowPruneAndPersist: true })
  layout = store.getSnapshot().layout
  assert.equal(findItemLocation(layout, 'bundle:@deepseek-ai/dsh-base'), null)
  assert.ok(findItemLocation(layout, 'panel:plugins'))
  store.dispose()
})

test('widget Undo restores the removed widget without reverting concurrent layout edits', () => {
  const { store } = makeStoreHarness()
  const clockId = store.addWidget('my-desktop:clock', '2x2')
  const recentId = store.addWidget('my-desktop:recent-sessions', '2x2')

  store.removeWidget(clockId, 'Undo', 'removed')
  const undo = store.getSnapshot().toast?.onUndo
  assert.equal(typeof undo, 'function')

  store.resizeWidget(recentId, '2x1')
  undo()

  const layout = store.getSnapshot().layout
  const clockLoc = findItemLocation(layout, clockId)
  const recentLoc = findItemLocation(layout, recentId)
  assert.ok(clockLoc)
  assert.ok(recentLoc)
  assert.equal(recentLoc.item.kind, 'widget')
  assert.equal(recentLoc.item.size, '2x1')
  store.dispose()
})

test('hide-app Undo restores the hidden app without reverting concurrent moves', () => {
  const { store } = makeStoreHarness()
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:plugins', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:schedules', col: 1, row: 0 },
        ],
      },
    ],
  })
  store.hideApp('panel:plugins', 'Undo', 'hidden')
  const undo = store.getSnapshot().toast?.onUndo
  assert.equal(typeof undo, 'function')

  store.updateLayout((layout) => ({
    version: 1,
    pages: layout.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.kind === 'app' && item.itemId === 'panel:schedules'
          ? { ...item, col: 4, row: 3 }
          : item,
      ),
    })),
  }))
  undo()

  const layout = store.getSnapshot().layout
  const restored = findItemLocation(layout, 'panel:plugins')
  const moved = findItemLocation(layout, 'panel:schedules')
  assert.ok(restored)
  assert.ok(moved)
  assert.equal(moved.item.col, 4)
  assert.equal(moved.item.row, 3)
  assert.equal(store.getSnapshot().visibility.hiddenIds.includes('panel:plugins'), false)
  store.dispose()
})

test('concurrent flushDirtyFields serializes writes and never rolls back on unchanged Host snapshot', async () => {
  let activeMutates = 0
  let maxConcurrentMutates = 0
  let releaseFirst
  const firstEntered = new Promise((resolve) => {
    releaseFirst = resolve
  })
  let resumeFirst
  const firstGate = new Promise((resolve) => {
    resumeFirst = resolve
  })

  // Custom harness where the Host resolves `mutate` BEFORE publishing a new snapshot reference.
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: serializeSnapshotToHostConfig(createDefaultSnapshot()),
  }
  const mutateCalls = []
  const form = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    async mutate(ops) {
      mutateCalls.push(ops)
      activeMutates += 1
      maxConcurrentMutates = Math.max(maxConcurrentMutates, activeMutates)
      if (mutateCalls.length === 1) {
        releaseFirst()
        await firstGate
      }
      activeMutates -= 1
      // Intentionally do NOT advance `snapshot` yet to simulate a delayed Host echo.
      return true
    },
    async set(field, value) {
      return form.mutate([{ op: 'set', path: [field], value }])
    },
  }
  const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })

  store.setOpenOnStartup(true)
  await firstEntered

  // Queue another edit while the first mutate is still in flight.
  store.setIconOverride('panel:plugins', { customTitle: 'Queued' })
  await sleep(15)
  assert.equal(maxConcurrentMutates, 1, 'second flush must wait until first mutate finishes')

  resumeFirst()
  await sleep(30)

  assert.equal(maxConcurrentMutates, 1)
  assert.equal(mutateCalls.length, 2)
  // Optimistic local state must NOT be rolled back by the stale pre-write Host snapshot!
  assert.equal(store.getSnapshot().openOnStartup, true)
  assert.equal(store.getSnapshot().iconOverrides['panel:plugins']?.customTitle, 'Queued')
  store.dispose()
})

test('skips redundant persistence writes when local mutations produce identical serialized state', async () => {
  const { store, mutateCalls } = makeStoreHarness()
  const initialBg = store.getSnapshot().background
  store.updateBackground(initialBg)
  store.setDisplacedShortcuts([])
  store.setLayout(store.getSnapshot().layout, 0)
  await sleep(25)
  assert.equal(mutateCalls.length, 0)
  store.dispose()
})

test('resetLayout returns false during layoutRecovery and true in normal state', async () => {
  const corruptRaw = '{corrupt-layout'
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: {
      ...serializeSnapshotToHostConfig(createDefaultSnapshot()),
      layoutJson: corruptRaw,
    },
  }
  const mutateCalls = []
  const form = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    async mutate(ops) {
      mutateCalls.push(ops)
      const value = { ...snapshot.value }
      for (const op of ops) {
        if (op.op === 'set') value[op.path[0]] = op.value
      }
      snapshot = { ...snapshot, revision: snapshot.revision + 1, value }
      return true
    },
    async set(field, value) {
      return form.mutate([{ op: 'set', path: [field], value }])
    },
  }
  const ctx = {
    configForms: {
      get: (namespace) => (namespace === 'dsh-my-desktop' ? form : undefined),
    },
  }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
  const apps = [
    {
      itemId: 'panel:plugins',
      category: 'A',
      source: 'marketplace',
      enabled: true,
      title: 'Plugins',
      defaultVisible: true,
      order: 1,
      panelId: 'plugins',
    },
  ]

  assert.ok(store.getSnapshot().layoutRecovery)
  assert.equal(store.resetLayout(apps), false)
  await sleep(20)
  assert.equal(mutateCalls.length, 0)
  assert.equal(form.getSnapshot().value.layoutJson, corruptRaw)

  store.confirmResetLayoutRecovery(apps)
  assert.equal(store.getSnapshot().layoutRecovery, null)
  assert.equal(store.resetLayout(apps), true)
  await sleep(20)
  assert.ok(mutateCalls.length >= 1)
  store.dispose()
})

test('setDisplacedShortcuts and retrySave return false when configForms form is unavailable', async () => {
  const ctx = {
    configForms: {
      get: () => undefined,
    },
  }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
  const records = [
    {
      commandId: 'sidebar.toggle',
      wasModified: false,
      previousBinding: { code: 'KeyB', modifiers: ['control'] },
    },
  ]

  assert.equal(await store.setDisplacedShortcuts(records), false)
  assert.equal(await store.retrySave(), false)
  store.dispose()
})

test('retrySave recovers from transient mutate failure, clears saveError, flushes dirtyFields, and unblocks adoptFromHost', async () => {
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: serializeSnapshotToHostConfig(createDefaultSnapshot()),
  }
  const listeners = new Set()
  const mutateCalls = []
  let failWrites = true
  const form = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    async mutate(ops) {
      mutateCalls.push(ops)
      if (failWrites) return false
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
      get: (namespace) => (namespace === 'dsh-my-desktop' ? form : undefined),
    },
  }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })

  store.setOpenOnStartup(true)
  await sleep(25)
  assert.equal(store.getSnapshot().saveError, true)
  assert.equal(mutateCalls.length, 1)

  // While still failing, retrySave returns false and restores saveError: true.
  const retryFailed = await store.retrySave()
  assert.equal(retryFailed, false)
  assert.equal(store.getSnapshot().saveError, true)
  assert.equal(mutateCalls.length, 2)

  // Once Host recovers, retrySave succeeds, clears saveError, and flushes dirtyFields.
  failWrites = false
  const retryOk = await store.retrySave()
  assert.equal(retryOk, true)
  assert.equal(store.getSnapshot().saveError, false)
  assert.equal(mutateCalls.length, 3)
  assert.equal(form.getSnapshot().value.openOnStartup, true)

  // Subsequent Host updates are no longer blocked by stale dirtyFields.
  snapshot = {
    ...snapshot,
    revision: snapshot.revision + 1,
    value: { ...snapshot.value, autoAlign: true },
  }
  for (const listener of [...listeners]) listener()
  assert.equal(store.getSnapshot().autoAlign, true)

  // retrySave must return false after dispose.
  store.dispose()
  assert.equal(await store.retrySave(), false)
})

test('retrySave returns false without clearing conflict state when saveConflict is active', async () => {
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: serializeSnapshotToHostConfig(createDefaultSnapshot()),
  }
  const mutateCalls = []
  const form = {
    getSnapshot: () => snapshot,
    subscribe: () => () => {},
    async mutate(ops, expectedRevision) {
      mutateCalls.push({ ops, expectedRevision })
      if (expectedRevision !== undefined && expectedRevision !== snapshot.revision) {
        return false
      }
      const value = { ...snapshot.value }
      for (const op of ops) {
        if (op.op === 'set') value[op.path[0]] = op.value
      }
      snapshot = { ...snapshot, revision: snapshot.revision + 1, value }
      return true
    },
    async set(field, value) {
      return form.mutate([{ op: 'set', path: [field], value }])
    },
  }
  const ctx = {
    configForms: {
      get: (namespace) => (namespace === 'dsh-my-desktop' ? form : undefined),
    },
  }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })

  store.setOpenOnStartup(true)
  snapshot = { ...snapshot, revision: 1, value: { ...snapshot.value, autoAlign: true } }
  await sleep(25)

  assert.ok(store.getSnapshot().saveConflict)
  assert.equal(mutateCalls.length, 1)
  assert.equal(await store.retrySave(), false)
  assert.equal(mutateCalls.length, 1)
  assert.ok(store.getSnapshot().saveConflict)
  store.dispose()
})
