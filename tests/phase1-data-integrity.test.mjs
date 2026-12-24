import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

import * as shared from '../src/shared/index.ts'

const {
  MY_DESKTOP_PROFILE_SCHEMA,
  createDefaultSnapshot,
  findItemLocation,
  parseLayoutJson,
  parseProfileImport,
  sanitizeWidgetConfig,
  serializeLayoutJson,
  serializeProfileExport,
  serializeSnapshotToHostConfig,
} = shared

const reactStubUrl = 'my-desktop-phase1-test:react'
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

function makeSharedHostForm(initialValue = serializeSnapshotToHostConfig(createDefaultSnapshot())) {
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: { ...initialValue },
  }
  const listeners = new Set()
  const mutateCalls = []

  const form = {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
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
      for (const listener of [...listeners]) listener()
      return true
    },
    async set(field, value) {
      return form.mutate([{ op: 'set', path: [field], value }])
    },
    setHostSnapshot(nextValue, nextRevision = snapshot.revision + 1) {
      snapshot = { ...snapshot, revision: nextRevision, value: { ...nextValue } }
      for (const listener of [...listeners]) listener()
    },
  }

  return { form, mutateCalls }
}

test('Phase 1.1: in-flight write + new edit + failure retries automatically with merged fields without tight-looping', async () => {
  let releaseFirst
  const firstEntered = new Promise((resolve) => {
    releaseFirst = resolve
  })
  let resumeFirst
  const firstGate = new Promise((resolve) => {
    resumeFirst = resolve
  })

  let attempt = 0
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
      attempt += 1
      mutateCalls.push({ ops, expectedRevision })
      if (attempt === 1) {
        releaseFirst()
        await firstGate
        return false
      }
      // Second attempt succeeds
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
  const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })

  store.setOpenOnStartup(true)
  await firstEntered

  // New edit arrives while the first write is in flight, and its debounce fires
  // BEFORE write #1 settles (and fails).
  store.setIconOverride('panel:plugins', { customTitle: 'Edited During Failure' })
  await sleep(15)
  resumeFirst()
  await sleep(40)

  // Must have automatically retried with BOTH fields merged!
  assert.equal(mutateCalls.length, 2, 'new edit during failed in-flight write must trigger follow-up retry')
  const secondFields = mutateCalls[1].ops.map((op) => op.path[0]).sort()
  assert.deepEqual(secondFields, ['iconOverridesJson', 'openOnStartup'])
  assert.equal(store.getSnapshot().saveError, false)
  assert.equal(store.getSnapshot().openOnStartup, true)
  assert.equal(store.getSnapshot().iconOverrides['panel:plugins']?.customTitle, 'Edited During Failure')
  store.dispose()
})

test('Phase 1.1b: in-flight write + new edit + dispose() still commits final merged snapshot', async () => {
  let releaseFirst
  const firstEntered = new Promise((resolve) => {
    releaseFirst = resolve
  })
  let resumeFirst
  const firstGate = new Promise((resolve) => {
    resumeFirst = resolve
  })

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
      if (mutateCalls.length === 1) {
        releaseFirst()
        await firstGate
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
  const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })

  store.setOpenOnStartup(true)
  await firstEntered

  // New edit arrives while write #1 is in flight, then store is immediately disposed
  store.setIconOverride('panel:plugins', { customTitle: 'Before Dispose' })
  store.dispose()

  resumeFirst()
  await sleep(40)

  assert.equal(mutateCalls.length, 2, 'dispose() during in-flight write must not drop queued edit')
  assert.equal(JSON.parse(snapshot.value.iconOverridesJson)['panel:plugins']?.customTitle, 'Before Dispose')
  assert.equal(snapshot.value.openOnStartup, true)
})

test('Phase 1.2: dual-store concurrent layoutJson edit triggers saveConflict with expectedRevision and supports reload or overwrite', async () => {
  const { form, mutateCalls } = makeSharedHostForm()
  const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }

  const storeA = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
  const storeB = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 30 })

  const layoutA = {
    version: 1,
    pages: [{ id: 'page-1', items: [{ kind: 'app', itemId: 'panel:from-a', col: 0, row: 0 }] }],
  }
  const layoutB = {
    version: 1,
    pages: [{ id: 'page-1', items: [{ kind: 'app', itemId: 'panel:from-b', col: 2, row: 1 }] }],
  }

  // Both start editing at revision 0
  storeA.setLayout(layoutA)
  storeB.setLayout(layoutB)

  // Store A flushes first (revision 0 -> 1)
  await sleep(15)
  assert.equal(form.getSnapshot().revision, 1)
  assert.equal(mutateCalls[0].expectedRevision, 0)
  assert.ok(findItemLocation(parseLayoutJson(form.getSnapshot().value.layoutJson), 'panel:from-a'))

  // Store B flushes next with stale expectedRevision 0 -> must conflict, NOT silently overwrite A
  await sleep(40)
  assert.equal(form.getSnapshot().revision, 1, 'Store B must not silently overwrite Store A')
  assert.ok(findItemLocation(parseLayoutJson(form.getSnapshot().value.layoutJson), 'panel:from-a'))
  assert.equal(findItemLocation(parseLayoutJson(form.getSnapshot().value.layoutJson), 'panel:from-b'), null)

  // Store B preserves its local pending layout and exposes saveConflict
  assert.ok(storeB.getSnapshot().saveConflict, 'Store B must expose saveConflict state')
  assert.ok(findItemLocation(storeB.getSnapshot().layout, 'panel:from-b'))

  // Choice 1: overwriteHostWithLocal() pushes B's local layout with fresh revision 1 -> 2
  assert.equal(typeof storeB.overwriteHostWithLocal, 'function')
  storeB.overwriteHostWithLocal()
  await sleep(25)
  assert.equal(storeB.getSnapshot().saveConflict, null)
  assert.equal(form.getSnapshot().revision, 2)
  assert.ok(findItemLocation(parseLayoutJson(form.getSnapshot().value.layoutJson), 'panel:from-b'))

  // Now create a second conflict on Store A and test Choice 2: reloadFromHost()
  storeA.setLayout({
    version: 1,
    pages: [{ id: 'page-1', items: [{ kind: 'app', itemId: 'panel:a-stale', col: 4, row: 0 }] }],
  })
  // Simulate Store B advancing Host to revision 3 before Store A flushes
  form.setHostSnapshot(
    {
      ...form.getSnapshot().value,
      layoutJson: serializeLayoutJson({
        version: 1,
        pages: [{ id: 'page-1', items: [{ kind: 'app', itemId: 'panel:host-latest', col: 1, row: 1 }] }],
      }),
    },
    3,
  )
  await sleep(25)
  assert.ok(storeA.getSnapshot().saveConflict)
  assert.equal(typeof storeA.reloadFromHost, 'function')
  storeA.reloadFromHost()
  assert.equal(storeA.getSnapshot().saveConflict, null)
  assert.ok(findItemLocation(storeA.getSnapshot().layout, 'panel:host-latest'))
  assert.equal(findItemLocation(storeA.getSnapshot().layout, 'panel:a-stale'), null)

  storeA.dispose()
  storeB.dispose()
})

test('Phase 1.3: version:2 and corrupted layoutJson enter layoutRecovery read-only mode and are never overwritten by reconcile', async () => {
  assert.equal(typeof shared.inspectLayoutJson, 'function', 'inspectLayoutJson must be exported')

  assert.equal(shared.inspectLayoutJson('').status, 'missing')
  assert.equal(shared.inspectLayoutJson('{broken').status, 'invalid')
  const v2Raw = JSON.stringify({ version: 2, pages: [{ id: 'p1', items: [] }], futureField: true })
  const v2Inspected = shared.inspectLayoutJson(v2Raw)
  assert.equal(v2Inspected.status, 'unsupported')
  assert.equal(v2Inspected.detectedVersion, 2)
  assert.equal(v2Inspected.rawLayoutJson, v2Raw)

  for (const [label, rawLayoutJson, expectedStatus] of [
    ['future version:2', v2Raw, 'unsupported'],
    ['corrupted JSON', '{corrupt-layout-json', 'invalid'],
  ]) {
    const initial = {
      ...serializeSnapshotToHostConfig(createDefaultSnapshot()),
      layoutJson: rawLayoutJson,
    }
    const { form, mutateCalls } = makeSharedHostForm(initial)
    const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }
    const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })

    assert.equal(store.getSnapshot().layoutRecovery?.status, expectedStatus, `${label} must set layoutRecovery`)
    assert.equal(store.getSnapshot().layoutRecovery?.rawLayoutJson, rawLayoutJson)

    // Reconcile with allowPruneAndPersist:true must NOT overwrite Host layoutJson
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
    store.reconcileWithApps(apps, { allowPruneAndPersist: true })
    store.setLayout({
      version: 1,
      pages: [{ id: 'page-1', items: [{ kind: 'app', itemId: 'panel:plugins', col: 0, row: 0 }] }],
    })
    await sleep(30)

    assert.equal(mutateCalls.length, 0, `${label}: layoutRecovery must forbid writing back layoutJson`)
    assert.equal(form.getSnapshot().value.layoutJson, rawLayoutJson)

    // Explicit confirmed recovery reset clears layoutRecovery and writes fresh layout
    assert.equal(typeof store.confirmResetLayoutRecovery, 'function')
    store.confirmResetLayoutRecovery(apps)
    await sleep(30)

    assert.equal(store.getSnapshot().layoutRecovery, null)
    assert.equal(mutateCalls.length, 1)
    assert.ok(findItemLocation(parseLayoutJson(form.getSnapshot().value.layoutJson), 'panel:plugins'))
    store.dispose()
  }
})

test('Phase 1.4: strict profile import requires schema + version:1 and full sections unless allowPartial is explicitly enabled', () => {
  const fullJson = serializeProfileExport(createDefaultSnapshot(), '2026-12-20T00:00:00.000Z')
  assert.equal(parseProfileImport(fullJson).ok, true)

  // Missing schema must be rejected
  assert.deepEqual(
    parseProfileImport(JSON.stringify({ version: 1, preferences: {} })),
    { ok: false, error: 'unsupported_schema' },
  )

  // Missing version must be rejected
  assert.deepEqual(
    parseProfileImport(JSON.stringify({ schema: MY_DESKTOP_PROFILE_SCHEMA, preferences: {} })),
    { ok: false, error: 'unsupported_version' },
  )

  // Partial profile rejected by default
  const partialJson = JSON.stringify({
    schema: MY_DESKTOP_PROFILE_SCHEMA,
    version: 1,
    preferences: { appearance: { glassStyle: 'crystal' } },
  })
  assert.deepEqual(parseProfileImport(partialJson), { ok: false, error: 'missing_sections' })

  // Partial profile accepted ONLY when allowPartial: true is explicitly passed
  const partialAllowed = parseProfileImport(partialJson, { allowPartial: true })
  assert.equal(partialAllowed.ok, true)
  assert.equal(partialAllowed.profile.preferences?.appearance.glassStyle, 'crystal')
})

test('Phase 1.5: widget text config preserves up to 80 chars, leading/trailing spaces, and empty string', () => {
  const eightyChars = 'A'.repeat(80)
  const eightyFiveChars = 'B'.repeat(85)
  const padded = '  hello world  '

  const sanitized = sanitizeWidgetConfig({
    title80: eightyChars,
    title85: eightyFiveChars,
    padded,
    cleared: '',
  })

  assert.equal(sanitized?.title80, eightyChars)
  assert.equal(sanitized?.title85, 'B'.repeat(80))
  assert.equal(sanitized?.padded, padded)
  assert.equal(sanitized?.cleared, '')

  // Round-trip through layout serialization & parsing
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'widget',
            itemId: 'widget:test:1',
            widgetId: 'test:widget',
            size: '2x2',
            col: 0,
            row: 0,
            config: { title80: eightyChars, padded, cleared: '' },
          },
        ],
      },
    ],
  }
  const reparsed = parseLayoutJson(serializeLayoutJson(layout))
  const widget = reparsed.pages[0].items[0]
  assert.equal(widget.config?.title80, eightyChars)
  assert.equal(widget.config?.padded, padded)
  assert.equal(widget.config?.cleared, '')
})

test('Phase 4 (P2-1): parseProfileImport validates raw sections/nested versions/visibility; inspectLayoutJson rejects malformed structures; layoutRecovery blocks layout import', async () => {
  // inspectLayoutJson rejects structurally malformed layouts
  assert.equal(
    shared.inspectLayoutJson(JSON.stringify({ version: 1, pages: [null] })).status,
    'invalid',
  )
  assert.equal(
    shared.inspectLayoutJson(JSON.stringify({ version: 1, pages: [{ id: 'p1', items: {} }] })).status,
    'invalid',
  )
  assert.equal(
    shared.inspectLayoutJson(
      JSON.stringify({
        version: 1,
        pages: [{ id: 'p1', items: [{ kind: 'unknown-kind', itemId: 'x', col: 0, row: 0 }] }],
      }),
    ).status,
    'invalid',
  )

  const baseProfile = JSON.parse(
    serializeProfileExport(createDefaultSnapshot(), '2026-12-21T00:00:00.000Z'),
  )
  assert.equal(parseProfileImport(JSON.stringify(baseProfile)).ok, true)

  // Missing visibility in strict mode is rejected
  const withoutVisibility = { ...baseProfile }
  delete withoutVisibility.visibility
  assert.deepEqual(parseProfileImport(JSON.stringify(withoutVisibility)), {
    ok: false,
    error: 'missing_sections',
  })

  // Malformed nested versions or section shapes are rejected before sanitize
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        ...baseProfile,
        background: { ...baseProfile.background, version: 2 },
      }),
    ),
    { ok: false, error: 'invalid_section' },
  )
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        ...baseProfile,
        preferences: { ...baseProfile.preferences, version: 2 },
      }),
    ),
    { ok: false, error: 'invalid_section' },
  )
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        ...baseProfile,
        layout: { version: 1, pages: [null] },
      }),
    ),
    { ok: false, error: 'invalid_section' },
  )
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        ...baseProfile,
        visibility: { 'panel:a': 'yes' },
      }),
    ),
    { ok: false, error: 'invalid_section' },
  )

  // layoutRecovery read-only state must reject importing a layout instead of silently returning ok:true
  const corruptRaw = '{corrupt-layout'
  const { form, mutateCalls } = makeSharedHostForm({
    ...serializeSnapshotToHostConfig(createDefaultSnapshot()),
    layoutJson: corruptRaw,
  })
  const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
  assert.equal(store.getSnapshot().layoutRecovery?.status, 'invalid')

  const importRes = store.importProfile(JSON.stringify(baseProfile))
  assert.deepEqual(importRes, { ok: false, error: 'layout_recovery_blocked' })
  await sleep(25)
  assert.equal(mutateCalls.length, 0)
  assert.equal(form.getSnapshot().value.layoutJson, corruptRaw)
  store.dispose()
})

test('Phase 4 (P2-3): store.setDisplacedShortcuts awaits Host ack and returns false when Host write fails', async () => {
  const { form } = makeSharedHostForm()
  const ctx = { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined) } }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs: 50 })

  const records = [
    {
      commandId: 'sidebar.toggle',
      wasModified: false,
      previousBinding: { code: 'KeyB', modifiers: ['control'] },
    },
  ]
  const acked = await store.setDisplacedShortcuts(records)
  assert.equal(acked, true)
  assert.equal(JSON.parse(form.getSnapshot().value.displacedShortcutsJson).length, 1)
  store.dispose()

  // Failing Host form must resolve false
  const failingForm = {
    getSnapshot: () => ({
      status: 'ready',
      writable: true,
      revision: 0,
      value: serializeSnapshotToHostConfig(createDefaultSnapshot()),
    }),
    subscribe: () => () => {},
    async mutate() {
      return false
    },
    async set() {
      return false
    },
  }
  const failingStore = createMyDesktopStore(
    { configForms: { get: (ns) => (ns === 'dsh-my-desktop' ? failingForm : undefined) } },
    { storage: makeMemoryStorage(), debounceMs: 50 },
  )
  const failedAck = await failingStore.setDisplacedShortcuts(records)
  assert.equal(failedAck, false)
  failingStore.dispose()
})

