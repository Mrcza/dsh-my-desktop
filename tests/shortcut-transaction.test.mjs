import test from 'node:test'
import assert from 'node:assert/strict'

import {
  commitShortcutBindingTransaction,
  computeRemainingDisplacedAfterFailure,
  restoreDisplacedShortcutsOnDispose,
  restoreShortcutDefaultsTransaction,
  runShortcutEditTransaction,
} from '../src/client/shortcuts/shortcut-transaction.ts'
import { MY_DESKTOP_SHORTCUT_ID } from '../src/shared/index.ts'

const LP = MY_DESKTOP_SHORTCUT_ID
const LP_DEFAULT = { code: 'KeyH', modifiers: ['shift', 'meta'] }
const CTRL_B = { code: 'KeyB', modifiers: ['control'] }
const CTRL_K = { code: 'KeyK', modifiers: ['control'] }
const CTRL_J = { code: 'KeyJ', modifiers: ['control'] }
const ALT_P = { code: 'KeyP', modifiers: ['alt'] }

function cloneBinding(binding) {
  if (binding === null || binding === undefined) return null
  return {
    code: binding.code,
    ...(binding.secondCode !== undefined ? { secondCode: binding.secondCode } : {}),
    modifiers: [...binding.modifiers],
  }
}

function cloneDisplaced(records) {
  return records.map((record) => ({
    commandId: record.commandId,
    wasModified: Boolean(record.wasModified),
    previousBinding: cloneBinding(record.previousBinding),
  }))
}

function cloneOp(op) {
  if (op.type === 'set') return { type: 'set', id: op.id, binding: cloneBinding(op.binding) }
  if (op.type === 'reset') return { type: 'reset', id: op.id }
  return { type: 'reset-all' }
}

/**
 * In-memory fake of the `ctx.shortcuts` surface used by the transaction module:
 * accepted-revision threading, `stale` responses, scripted failure/throw per edit
 * call, and an optional shared event log for ordering assertions.
 */
function createFakeShortcuts(options = {}) {
  const state = new Map()
  for (const [id, binding] of Object.entries(options.bindings ?? {})) {
    state.set(id, cloneBinding(binding))
  }
  const defaults = new Map()
  for (const [id, binding] of Object.entries(options.defaults ?? {})) {
    defaults.set(id, cloneBinding(binding))
  }
  const failOnCalls = new Set(options.failOnCalls ?? [])
  const staleOnCalls = new Set(options.staleOnCalls ?? [])
  const throwOnCalls = new Set(options.throwOnCalls ?? [])
  const eventLog = options.eventLog ?? []
  const edits = []
  let revision = options.initialRevision ?? 'rev-0'
  let seq = 0
  let call = 0

  return {
    config: { getSnapshot: () => ({ revision }) },
    catalog: {
      getSnapshot: () =>
        [...state.entries()].map(([id, binding]) => ({
          id,
          binding: cloneBinding(binding),
          keys: binding === null ? [] : [...binding.modifiers, binding.code],
        })),
    },
    eventLog,
    edits,
    bindingOf(id) {
      return state.has(id) ? cloneBinding(state.get(id)) : undefined
    },
    async edit(op, givenRevision) {
      call += 1
      const record = { call, op: cloneOp(op), revision: givenRevision, status: 'pending' }
      edits.push(record)
      eventLog.push({
        kind: 'edit',
        call,
        id: op.type === 'reset-all' ? '*' : op.id,
        type: op.type,
        revision: givenRevision,
      })
      if (throwOnCalls.has(call)) {
        record.status = 'exception'
        throw new Error('injected throw on edit #' + String(call))
      }
      if (givenRevision !== revision) {
        record.status = 'stale'
        record.returnedRevision = revision
        return { status: 'stale', snapshot: { revision } }
      }
      if (staleOnCalls.has(call)) {
        revision = revision + '!'
        record.status = 'stale'
        record.returnedRevision = revision
        return { status: 'stale', snapshot: { revision } }
      }
      if (failOnCalls.has(call)) {
        const status = options.failStatus ?? 'write-failed'
        record.status = status
        record.returnedRevision = revision
        return { status, snapshot: { revision } }
      }
      if (op.type === 'set') {
        state.set(op.id, cloneBinding(op.binding))
      } else if (op.type === 'reset') {
        state.set(op.id, cloneBinding(defaults.get(op.id) ?? null))
      } else {
        for (const id of [...state.keys()]) {
          state.set(id, cloneBinding(defaults.get(id) ?? null))
        }
      }
      seq += 1
      revision = 'rev-' + String(seq) + '-next'
      record.status = 'saved'
      record.returnedRevision = revision
      return { status: 'saved', snapshot: { revision } }
    },
  }
}

function createLedgerRecorder(initial = [], eventLog) {
  let ledger = cloneDisplaced(initial)
  const updates = []
  return {
    get value() {
      return ledger
    },
    updates,
    save(records) {
      ledger = cloneDisplaced(records)
      updates.push(cloneDisplaced(records))
      if (eventLog !== undefined) {
        eventLog.push({ kind: 'ledger', records: cloneDisplaced(records) })
      }
    },
  }
}

test('commit success persists the displaced ledger BEFORE edits and ends consistent', async () => {
  const eventLog = []
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B, 'search.open': CTRL_K },
    defaults: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B, 'search.open': CTRL_K },
    eventLog,
  })
  const recorder = createLedgerRecorder([], eventLog)
  const outcome = await commitShortcutBindingTransaction({
    shortcuts,
    candidate: CTRL_B,
    conflicts: [{ id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false }],
    displaced: recorder.value,
    onSaveDisplacedShortcuts: recorder.save,
  })

  const expectedLedger = [
    { commandId: 'sidebar.toggle', wasModified: false, previousBinding: CTRL_B },
  ]
  assert.equal(outcome.ok, true)
  assert.equal(outcome.failure, null)
  assert.equal(outcome.ledgerStatus, 'saved')
  assert.deepEqual(outcome.rollbackFailures, [])
  assert.deepEqual(outcome.operations, [
    { type: 'set', id: 'sidebar.toggle', binding: null },
    { type: 'set', id: LP, binding: CTRL_B },
  ])
  assert.deepEqual(recorder.value, expectedLedger)
  assert.equal(recorder.updates.length, 1)
  assert.equal(shortcuts.bindingOf('sidebar.toggle'), null)
  assert.deepEqual(shortcuts.bindingOf(LP), CTRL_B)

  // The ledger snapshot is persisted before the first edit and never reverted.
  assert.equal(eventLog[0].kind, 'ledger')
  assert.deepEqual(eventLog[0].records, expectedLedger)
  assert.deepEqual(
    eventLog.map((event) => (event.kind === 'ledger' ? 'ledger' : 'edit:' + event.id)),
    ['ledger', 'edit:sidebar.toggle', 'edit:' + LP],
  )
  // Fresh revisions are threaded from each save result.
  assert.equal(shortcuts.edits[0].revision, 'rev-0')
  assert.equal(shortcuts.edits[1].revision, shortcuts.edits[0].returnedRevision)
})

test('commit without conflicts still persists the existing ledger before editing', async () => {
  const eventLog = []
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'palette.open': null },
    defaults: { [LP]: LP_DEFAULT, 'palette.open': ALT_P },
    eventLog,
  })
  const previousLedger = [
    { commandId: 'palette.open', wasModified: true, previousBinding: ALT_P },
  ]
  const recorder = createLedgerRecorder(previousLedger, eventLog)
  const outcome = await commitShortcutBindingTransaction({
    shortcuts,
    candidate: CTRL_J,
    conflicts: [],
    displaced: recorder.value,
    onSaveDisplacedShortcuts: recorder.save,
  })

  assert.equal(outcome.ok, true)
  assert.deepEqual(outcome.operations, [{ type: 'set', id: LP, binding: CTRL_J }])
  assert.deepEqual(recorder.value, previousLedger)
  assert.deepEqual(
    eventLog.map((event) => (event.kind === 'ledger' ? 'ledger' : 'edit')),
    ['ledger', 'edit'],
  )
  assert.deepEqual(shortcuts.bindingOf(LP), CTRL_J)
})

for (const failN of [1, 2, 3]) {
  test('commit failure on edit #' + String(failN) + ' rolls back cleared commands and restores the previous ledger', async () => {
    const eventLog = []
    const shortcuts = createFakeShortcuts({
      bindings: {
        [LP]: LP_DEFAULT,
        'sidebar.toggle': CTRL_B,
        'search.open': CTRL_K,
        'palette.open': null,
      },
      defaults: {
        [LP]: LP_DEFAULT,
        'sidebar.toggle': CTRL_B,
        'search.open': CTRL_K,
        'palette.open': ALT_P,
      },
      failOnCalls: [failN],
      eventLog,
    })
    const previousLedger = [
      { commandId: 'palette.open', wasModified: true, previousBinding: ALT_P },
    ]
    const recorder = createLedgerRecorder(previousLedger, eventLog)
    const outcome = await commitShortcutBindingTransaction({
      shortcuts,
      candidate: CTRL_B,
      conflicts: [
        { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false },
        { id: 'search.open', label: 'Quick Search', binding: CTRL_K, modified: true },
      ],
      displaced: recorder.value,
      onSaveDisplacedShortcuts: recorder.save,
    })

    assert.equal(outcome.ok, false)
    assert.equal(outcome.failure.index, failN - 1)
    assert.equal(outcome.failure.status, 'write-failed')
    assert.deepEqual(outcome.rollbackFailures, [])
    // (a) conflicting commands get exactly their original bindings back.
    assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
    assert.deepEqual(shortcuts.bindingOf('search.open'), CTRL_K)
    // MyDesktop's own binding was never lost.
    assert.deepEqual(shortcuts.bindingOf(LP), LP_DEFAULT)
    // (c) ledger is restored to the exact value from before the call.
    assert.deepEqual(recorder.value, previousLedger)
    assert.equal(recorder.updates.length, 2)
    assert.deepEqual(recorder.updates.at(-1), previousLedger)
    assert.deepEqual(
      eventLog.map((event) => event.kind),
      ['ledger', ...Array(failN * 2 - 1).fill('edit'), 'ledger'],
    )
    assert.equal(eventLog[0].kind, 'ledger')
    assert.equal(eventLog.at(-1).kind, 'ledger')
    assert.deepEqual(eventLog.at(-1).records, previousLedger)
    // Every subsequent edit (rollback included) threads the prior fresh revision.
    for (let i = 1; i < shortcuts.edits.length; i += 1) {
      assert.equal(shortcuts.edits[i].revision, shortcuts.edits[i - 1].returnedRevision)
    }
    const rollbackSummary = shortcuts.edits
      .slice(failN)
      .map((edit) =>
        edit.op.type === 'set'
          ? { type: 'set', id: edit.op.id, binding: edit.op.binding }
          : edit.op,
      )
    if (failN === 1) {
      assert.deepEqual(rollbackSummary, [])
    } else if (failN === 2) {
      assert.deepEqual(rollbackSummary, [{ type: 'set', id: 'sidebar.toggle', binding: CTRL_B }])
    } else {
      assert.deepEqual(rollbackSummary, [
        { type: 'set', id: 'search.open', binding: CTRL_K },
        { type: 'set', id: 'sidebar.toggle', binding: CTRL_B },
      ])
    }
  })
}

test('commit rollback edits retry once on stale and keep threading revisions', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B, 'search.open': CTRL_K },
    defaults: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B, 'search.open': CTRL_K },
    failOnCalls: [3],
    staleOnCalls: [4],
  })
  const recorder = createLedgerRecorder([])
  const outcome = await commitShortcutBindingTransaction({
    shortcuts,
    candidate: CTRL_B,
    conflicts: [
      { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false },
      { id: 'search.open', label: 'Quick Search', binding: CTRL_K, modified: true },
    ],
    displaced: recorder.value,
    onSaveDisplacedShortcuts: recorder.save,
  })

  assert.equal(outcome.ok, false)
  assert.deepEqual(outcome.rollbackFailures, [])
  // call 4 (first rollback edit) is stale; call 5 retries it with the fresh revision.
  assert.equal(shortcuts.edits[3].status, 'stale')
  assert.equal(shortcuts.edits[4].revision, shortcuts.edits[3].returnedRevision)
  assert.equal(shortcuts.edits[5].revision, shortcuts.edits[4].returnedRevision)
  assert.equal(shortcuts.edits.length, 6)
  assert.deepEqual(shortcuts.bindingOf('search.open'), CTRL_K)
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  assert.deepEqual(recorder.value, [])
})

test('failure during rollback continues with remaining compensations and reports them', async () => {
  const eventLog = []
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B, 'search.open': CTRL_K },
    defaults: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B, 'search.open': CTRL_K },
    failOnCalls: [3, 4],
    eventLog,
  })
  const recorder = createLedgerRecorder([], eventLog)
  const outcome = await commitShortcutBindingTransaction({
    shortcuts,
    candidate: CTRL_B,
    conflicts: [
      { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false },
      { id: 'search.open', label: 'Quick Search', binding: CTRL_K, modified: true },
    ],
    displaced: recorder.value,
    onSaveDisplacedShortcuts: recorder.save,
  })

  assert.equal(outcome.ok, false)
  assert.deepEqual(outcome.rollbackFailures, [
    { commandId: 'search.open', status: 'write-failed' },
  ])
  // Rollback continued past the failed compensation and restored the next command.
  assert.equal(shortcuts.bindingOf('search.open'), null)
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  assert.equal(shortcuts.edits.length, 5)
  // Failed-rollback command (`search.open`) remains unbound, so the ledger retains
  // it rather than wiping it out; the rolled-back command (`sidebar.toggle`) is dropped.
  assert.deepEqual(recorder.value, [
    { commandId: 'search.open', wasModified: true, previousBinding: CTRL_K },
  ])
  assert.equal(eventLog.at(-1).kind, 'ledger')
})

test('commit aborts without editing bindings when the ledger cannot be persisted', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
    defaults: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
  })
  const saveCalls = []
  const outcome = await commitShortcutBindingTransaction({
    shortcuts,
    candidate: CTRL_B,
    conflicts: [{ id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false }],
    displaced: [],
    onSaveDisplacedShortcuts(records) {
      saveCalls.push(cloneDisplaced(records))
      if (saveCalls.length === 1) throw new Error('ledger storage unavailable')
    },
  })

  assert.equal(outcome.ok, false)
  assert.equal(outcome.failure.status, 'ledger-save-failed')
  assert.equal(outcome.failure.index, -1)
  assert.equal(outcome.ledgerStatus, 'save-failed')
  assert.equal(shortcuts.edits.length, 0)
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  assert.deepEqual(shortcuts.bindingOf(LP), LP_DEFAULT)
  // Best-effort restore of the previous ledger was attempted.
  assert.equal(saveCalls.length, 2)
  assert.deepEqual(saveCalls.at(-1), [])
})

const RESTORE_DISPLACED = [
  { commandId: 'sidebar.toggle', wasModified: false, previousBinding: CTRL_B },
  { commandId: 'search.open', wasModified: true, previousBinding: CTRL_K },
]

function createRestoreFixture(options = {}) {
  return createFakeShortcuts({
    bindings: {
      [LP]: CTRL_J,
      'sidebar.toggle': null,
      'search.open': null,
      ...(options.bindings ?? {}),
    },
    defaults: {
      [LP]: LP_DEFAULT,
      'sidebar.toggle': CTRL_B,
      'search.open': CTRL_K,
    },
    ...options,
  })
}

test('restore defaults does not clear the ledger until all edits succeed', async () => {
  const eventLog = []
  const shortcuts = createRestoreFixture({ eventLog })
  const recorder = createLedgerRecorder(RESTORE_DISPLACED, eventLog)
  const outcome = await restoreShortcutDefaultsTransaction({
    shortcuts,
    displaced: recorder.value,
    onSaveDisplacedShortcuts: recorder.save,
  })

  assert.equal(outcome.ok, true)
  assert.equal(outcome.ledgerStatus, 'cleared')
  assert.deepEqual(outcome.restoredCommandIds, ['sidebar.toggle', 'search.open'])
  assert.deepEqual(outcome.skippedCommandIds, [])
  assert.deepEqual(outcome.remainingDisplaced, [])
  assert.deepEqual(recorder.value, [])
  assert.equal(recorder.updates.length, 1)
  assert.deepEqual(recorder.updates[0], [])
  assert.deepEqual(shortcuts.bindingOf(LP), LP_DEFAULT)
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  assert.deepEqual(shortcuts.bindingOf('search.open'), CTRL_K)
  assert.deepEqual(
    eventLog.map((event) => event.kind),
    ['edit', 'edit', 'edit', 'ledger'],
  )
})

for (const failN of [1, 2, 3]) {
  test('restore defaults failure on edit #' + String(failN) + ' rolls back my-desktop + commands and retains the ledger', async () => {
    const eventLog = []
    const shortcuts = createRestoreFixture({ failOnCalls: [failN], eventLog })
    const recorder = createLedgerRecorder(RESTORE_DISPLACED, eventLog)
    const outcome = await restoreShortcutDefaultsTransaction({
      shortcuts,
      displaced: recorder.value,
      onSaveDisplacedShortcuts: recorder.save,
    })

    assert.equal(outcome.ok, false)
    assert.equal(outcome.failure.index, failN - 1)
    assert.equal(outcome.failure.status, 'write-failed')
    assert.deepEqual(outcome.rollbackFailures, [])
    assert.equal(outcome.ledgerStatus, 'retained')
    assert.deepEqual(outcome.restoredCommandIds, ['sidebar.toggle', 'search.open'])
    assert.deepEqual(outcome.remainingDisplaced, RESTORE_DISPLACED)
    // The call did not leave a half-restored state: my-desktop and commands match the original catalog.
    assert.deepEqual(shortcuts.bindingOf(LP), CTRL_J)
    assert.equal(shortcuts.bindingOf('sidebar.toggle'), null)
    assert.equal(shortcuts.bindingOf('search.open'), null)
    // The ledger still records every restored command and was never cleared.
    assert.deepEqual(recorder.value, RESTORE_DISPLACED)
    assert.equal(recorder.updates.length, 1)
    assert.deepEqual(recorder.updates[0], RESTORE_DISPLACED)
    assert.ok(recorder.updates.every((records) => records.length === 2))
    assert.equal(eventLog.at(-1).kind, 'ledger')
    assert.deepEqual(eventLog.at(-1).records, RESTORE_DISPLACED)
    for (let i = 1; i < shortcuts.edits.length; i += 1) {
      assert.equal(shortcuts.edits[i].revision, shortcuts.edits[i - 1].returnedRevision)
    }
    const rollbackSummary = shortcuts.edits
      .slice(failN)
      .map((edit) =>
        edit.op.type === 'set'
          ? { type: 'set', id: edit.op.id, binding: edit.op.binding }
          : edit.op,
      )
    if (failN === 1) {
      assert.deepEqual(rollbackSummary, [])
    } else if (failN === 2) {
      assert.deepEqual(rollbackSummary, [{ type: 'set', id: LP, binding: CTRL_J }])
    } else {
      assert.deepEqual(rollbackSummary, [
        { type: 'set', id: 'sidebar.toggle', binding: null },
        { type: 'set', id: LP, binding: CTRL_J },
      ])
    }
  })
}

test('restore defaults failure with an incomplete rollback keeps only still-displaced ledger entries', async () => {
  // call 3 (set search.open) fails; rollback call 4 (restore sidebar.toggle to null) also fails.
  const shortcuts = createRestoreFixture({ failOnCalls: [3, 4] })
  const recorder = createLedgerRecorder(RESTORE_DISPLACED)
  const outcome = await restoreShortcutDefaultsTransaction({
    shortcuts,
    displaced: recorder.value,
    onSaveDisplacedShortcuts: recorder.save,
  })

  assert.equal(outcome.ok, false)
  assert.deepEqual(outcome.rollbackFailures, [
    { commandId: 'sidebar.toggle', status: 'write-failed' },
  ])
  // my-desktop was rolled back; sidebar.toggle kept its restored default (non-null).
  assert.deepEqual(shortcuts.bindingOf(LP), CTRL_J)
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  assert.equal(shortcuts.bindingOf('search.open'), null)
  // Only the command that still needs restoration stays in the ledger.
  assert.deepEqual(outcome.remainingDisplaced, [RESTORE_DISPLACED[1]])
  assert.deepEqual(recorder.value, [RESTORE_DISPLACED[1]])
  assert.equal(outcome.ledgerStatus, 'retained')
})

test('computeRemainingDisplacedAfterFailure drops restored commands and keeps null/missing ones', () => {
  const remaining = computeRemainingDisplacedAfterFailure(
    [
      { commandId: 'a', wasModified: false, previousBinding: CTRL_B },
      { commandId: 'b', wasModified: false, previousBinding: CTRL_K },
      { commandId: 'c', wasModified: false, previousBinding: ALT_P },
    ],
    ['a', 'b'],
    [
      { id: 'a', binding: CTRL_B },
      { id: 'b', binding: null },
    ],
  )
  assert.deepEqual(
    remaining.map((record) => record.commandId),
    ['b', 'c'],
  )
})

test('runShortcutEditTransaction retries a stale forward edit once with the fresh revision', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
    staleOnCalls: [1],
  })
  const outcome = await runShortcutEditTransaction(shortcuts, [
    { type: 'set', id: LP, binding: CTRL_J },
    { type: 'set', id: 'sidebar.toggle', binding: null },
  ])

  assert.equal(outcome.ok, true)
  assert.equal(shortcuts.edits.length, 3)
  assert.equal(shortcuts.edits[0].status, 'stale')
  assert.equal(shortcuts.edits[1].revision, shortcuts.edits[0].returnedRevision)
  assert.equal(shortcuts.edits[2].revision, shortcuts.edits[1].returnedRevision)
  assert.deepEqual(shortcuts.bindingOf(LP), CTRL_J)
  assert.equal(shortcuts.bindingOf('sidebar.toggle'), null)
})

test('dispose restore only restores still-empty commands and never overwrites a rebound or missing one', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: {
      'sidebar.toggle': null,
      'search.open': CTRL_B,
      'noop.command': null,
    },
    defaults: {
      'sidebar.toggle': CTRL_B,
      'search.open': CTRL_K,
    },
  })
  const ledger = [
    { commandId: 'sidebar.toggle', wasModified: false, previousBinding: CTRL_B },
    { commandId: 'search.open', wasModified: true, previousBinding: CTRL_K },
    { commandId: 'removed.command', wasModified: false, previousBinding: ALT_P },
    { commandId: 'noop.command', wasModified: false, previousBinding: null },
  ]
  const recorder = createLedgerRecorder(ledger)
  const outcome = await restoreDisplacedShortcutsOnDispose(shortcuts, ledger, recorder.save)

  assert.deepEqual(outcome.restoredCommandIds, ['sidebar.toggle'])
  assert.deepEqual(outcome.skippedCommandIds, ['search.open', 'removed.command', 'noop.command'])
  assert.deepEqual(outcome.failedCommandIds, [])
  assert.equal(outcome.ledgerUpdated, true)
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  // The user's later binding is untouched; the missing command is not resurrected.
  assert.deepEqual(shortcuts.bindingOf('search.open'), CTRL_B)
  assert.equal(shortcuts.bindingOf('removed.command'), undefined)
  assert.equal(shortcuts.bindingOf('noop.command'), null)
  assert.equal(shortcuts.edits.length, 1)
  // Unmodified default shortcut must be restored via `reset` rather than `set`.
  assert.deepEqual(shortcuts.edits[0].op, { type: 'reset', id: 'sidebar.toggle' })
  assert.equal(shortcuts.edits[0].revision, 'rev-0')
  // Only the actually restored record leaves the ledger; skipped records remain pending.
  assert.deepEqual(outcome.remainingDisplaced, [ledger[1], ledger[2]])
  assert.deepEqual(recorder.value, [ledger[1], ledger[2]])
  assert.equal(recorder.updates.length, 1)
})

test('dispose restore of all eligible commands clears the ledger and retries stale once', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: {
      'sidebar.toggle': null,
      'search.open': null,
      'noop.command': null,
    },
    defaults: {
      'sidebar.toggle': CTRL_B,
      'search.open': CTRL_K,
    },
    staleOnCalls: [1],
  })
  const ledger = [
    { commandId: 'sidebar.toggle', wasModified: false, previousBinding: CTRL_B },
    { commandId: 'search.open', wasModified: true, previousBinding: CTRL_K },
    { commandId: 'noop.command', wasModified: false, previousBinding: null },
  ]
  const recorder = createLedgerRecorder(ledger)
  const outcome = await restoreDisplacedShortcutsOnDispose(shortcuts, ledger, recorder.save)

  assert.deepEqual(outcome.restoredCommandIds, ['sidebar.toggle', 'search.open'])
  assert.deepEqual(outcome.skippedCommandIds, ['noop.command'])
  assert.deepEqual(outcome.failedCommandIds, [])
  assert.deepEqual(outcome.remainingDisplaced, [])
  assert.equal(recorder.updates.length, 1)
  assert.deepEqual(recorder.updates[0], [])
  assert.deepEqual(recorder.value, [])
  assert.deepEqual(shortcuts.bindingOf('sidebar.toggle'), CTRL_B)
  assert.deepEqual(shortcuts.bindingOf('search.open'), CTRL_K)
  assert.equal(shortcuts.edits.length, 3)
  assert.equal(shortcuts.edits[0].status, 'stale')
  assert.deepEqual(shortcuts.edits[1].op, { type: 'reset', id: 'sidebar.toggle' })
  assert.deepEqual(shortcuts.edits[2].op, { type: 'set', id: 'search.open', binding: CTRL_K })
  assert.equal(shortcuts.edits[1].revision, shortcuts.edits[0].returnedRevision)
  assert.equal(shortcuts.edits[2].revision, shortcuts.edits[1].returnedRevision)
})

test('dispose restore keeps going after failures/throws and keeps unfinished records in the ledger', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: {
      'a.command': null,
      'b.command': null,
      'c.command': null,
    },
    defaults: {
      'a.command': CTRL_B,
      'b.command': CTRL_K,
      'c.command': ALT_P,
    },
    failOnCalls: [1],
    throwOnCalls: [2],
  })
  const ledger = [
    { commandId: 'a.command', wasModified: false, previousBinding: CTRL_B },
    { commandId: 'b.command', wasModified: false, previousBinding: CTRL_K },
    { commandId: 'c.command', wasModified: false, previousBinding: ALT_P },
  ]
  const recorder = createLedgerRecorder(ledger)
  const outcome = await restoreDisplacedShortcutsOnDispose(shortcuts, ledger, recorder.save)

  assert.deepEqual(outcome.failedCommandIds, ['a.command', 'b.command'])
  assert.deepEqual(outcome.restoredCommandIds, ['c.command'])
  assert.deepEqual(outcome.remainingDisplaced, [ledger[0], ledger[1]])
  assert.deepEqual(recorder.value, [ledger[0], ledger[1]])
  assert.equal(outcome.ledgerUpdated, true)
  assert.equal(shortcuts.bindingOf('a.command'), null)
  assert.equal(shortcuts.bindingOf('b.command'), null)
  assert.deepEqual(shortcuts.bindingOf('c.command'), ALT_P)
  assert.equal(shortcuts.edits.length, 3)
})

test('dispose restore resolves safely when saving the ledger throws', async () => {
  const shortcuts = createFakeShortcuts({
    bindings: { 'a.command': null },
    defaults: { 'a.command': CTRL_B },
  })
  const ledger = [{ commandId: 'a.command', wasModified: false, previousBinding: CTRL_B }]
  const outcome = await restoreDisplacedShortcutsOnDispose(shortcuts, ledger, () => {
    throw new Error('store disposed')
  })
  assert.deepEqual(outcome.restoredCommandIds, ['a.command'])
  assert.equal(outcome.ledgerUpdated, false)
  assert.deepEqual(outcome.remainingDisplaced, [])
  assert.deepEqual(shortcuts.bindingOf('a.command'), CTRL_B)
})

test('Phase 4 (P2-3): commit awaits async ledger Host ack and aborts before shortcuts.edit when saver returns false', async () => {
  const eventLog = []
  const shortcuts = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
    defaults: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
    eventLog,
  })

  // Case 1: async saver resolves true only after microtask/timer -> edit MUST wait for ack
  let resolveAck
  const ackPromise = new Promise((resolve) => {
    resolveAck = resolve
  })
  const commitPromise = commitShortcutBindingTransaction({
    shortcuts,
    candidate: CTRL_B,
    conflicts: [{ id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false }],
    displaced: [],
    async onSaveDisplacedShortcuts(records) {
      eventLog.push({ kind: 'ledger-start', count: records.length })
      const ok = await ackPromise
      eventLog.push({ kind: 'ledger-ack', ok })
      return ok
    },
  })

  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(shortcuts.edits.length, 0, 'shortcuts.edit must not start before ledger ack settles')
  resolveAck(true)
  const okOutcome = await commitPromise
  assert.equal(okOutcome.ok, true)
  assert.equal(eventLog[0].kind, 'ledger-start')
  assert.equal(eventLog[1].kind, 'ledger-ack')
  assert.equal(eventLog[2].kind, 'edit')

  // Case 2: async saver resolves false -> abort without executing any shortcuts.edit and rollback ledger
  const shortcuts2 = createFakeShortcuts({
    bindings: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
    defaults: { [LP]: LP_DEFAULT, 'sidebar.toggle': CTRL_B },
  })
  const ledgerCalls = []
  const failOutcome = await commitShortcutBindingTransaction({
    shortcuts: shortcuts2,
    candidate: CTRL_B,
    conflicts: [{ id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: CTRL_B, modified: false }],
    displaced: [],
    async onSaveDisplacedShortcuts(records) {
      ledgerCalls.push(cloneDisplaced(records))
      return ledgerCalls.length > 1
    },
  })
  assert.equal(failOutcome.ok, false)
  assert.equal(failOutcome.failure.status, 'ledger-save-failed')
  assert.equal(failOutcome.ledgerStatus, 'save-failed')
  assert.equal(shortcuts2.edits.length, 0)
  assert.equal(ledgerCalls.length, 2)
  assert.deepEqual(ledgerCalls[1], [])
})

test('Phase 4 (P2-3): restore defaults awaits async ledger clear and reports ledgerStatus failed if saver returns false', async () => {
  const shortcuts = createRestoreFixture()
  const outcome = await restoreShortcutDefaultsTransaction({
    shortcuts,
    displaced: RESTORE_DISPLACED,
    async onSaveDisplacedShortcuts() {
      return false
    },
  })
  assert.equal(outcome.ok, true)
  assert.equal(outcome.ledgerStatus, 'failed')
})

