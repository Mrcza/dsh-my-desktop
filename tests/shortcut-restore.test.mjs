import test from 'node:test'
import assert from 'node:assert/strict'

import {
  MY_DESKTOP_DEFAULT_SHORTCUTS,
  MY_DESKTOP_SHORTCUT_ID,
  areBindingsEqual,
  classifyShortcutCandidate,
  planRestoreDefaults,
  planShortcutOverwrite,
  recordDisplacedShortcuts,
} from '../src/shared/index.ts'

const BIND_CTRL_B = { code: 'KeyB', modifiers: ['control'] }
const BIND_CTRL_K = { code: 'KeyK', modifiers: ['control'] }
const BIND_ALT_SHIFT_P = { code: 'KeyP', modifiers: ['alt', 'shift'] }
const BIND_META_SHIFT_H = { code: 'KeyH', modifiers: ['shift', 'meta'] }

const SAMPLE_CATALOG = [
  { id: MY_DESKTOP_SHORTCUT_ID, label: 'Open MyDesktop', binding: BIND_META_SHIFT_H, modified: false },
  { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: BIND_CTRL_B, modified: false },
  { id: 'search.open', label: 'Quick Search', binding: BIND_CTRL_K, modified: true },
  { id: 'palette.open', label: 'Command Palette', binding: BIND_ALT_SHIFT_P, modified: false },
]

const SAMPLE_FIXED = [
  { id: 'session.stop', label: 'Stop Generation' },
  { id: 'composer.send', label: 'Send Message' },
]

test('MY_DESKTOP_DEFAULT_SHORTCUTS avoids desktop:linux reserved primary+KeyH and omits web:linux', () => {
  assert.deepEqual(MY_DESKTOP_DEFAULT_SHORTCUTS['desktop:macos'], {
    code: 'KeyH',
    modifiers: ['primary', 'shift'],
  })
  assert.deepEqual(MY_DESKTOP_DEFAULT_SHORTCUTS['desktop:windows'], {
    code: 'KeyH',
    modifiers: ['primary', 'shift'],
  })
  assert.deepEqual(MY_DESKTOP_DEFAULT_SHORTCUTS['desktop:linux'], {
    code: 'KeyH',
    modifiers: ['alt', 'shift'],
  })
  assert.deepEqual(MY_DESKTOP_DEFAULT_SHORTCUTS['web:macos'], {
    code: 'KeyH',
    modifiers: ['primary', 'alt'],
  })
  assert.equal(MY_DESKTOP_DEFAULT_SHORTCUTS['web:linux'], undefined)
})

test('classifyShortcutCandidate separates invalid, fixed, editable-conflict, and clear outcomes', () => {
  // Invalid issue takes top priority
  assert.deepEqual(
    classifyShortcutCandidate(
      { binding: BIND_CTRL_B, issue: 'reserved', conflicts: ['sidebar.toggle'] },
      SAMPLE_CATALOG,
      SAMPLE_FIXED,
    ),
    { kind: 'invalid', issue: 'reserved' },
  )

  // Fixed command conflict blocks save and takes precedence over simultaneous editable conflict
  assert.deepEqual(
    classifyShortcutCandidate(
      { binding: BIND_CTRL_B, issue: null, conflicts: ['sidebar.toggle', 'session.stop'] },
      SAMPLE_CATALOG,
      SAMPLE_FIXED,
    ),
    {
      kind: 'fixed',
      conflictIds: ['session.stop'],
      conflictLabels: ['Stop Generation'],
    },
  )

  // Editable conflict returns structured candidate with modified flag and original binding
  assert.deepEqual(
    classifyShortcutCandidate(
      { binding: BIND_CTRL_K, issue: null, conflicts: ['search.open'] },
      SAMPLE_CATALOG,
      SAMPLE_FIXED,
    ),
    {
      kind: 'editable-conflict',
      conflicts: [
        {
          id: 'search.open',
          label: 'Quick Search',
          binding: BIND_CTRL_K,
          modified: true,
        },
      ],
    },
  )

  // Self-only conflict and empty conflicts classify as clear
  assert.deepEqual(
    classifyShortcutCandidate(
      { binding: BIND_META_SHIFT_H, issue: null, conflicts: [MY_DESKTOP_SHORTCUT_ID] },
      SAMPLE_CATALOG,
      SAMPLE_FIXED,
    ),
    { kind: 'clear' },
  )
  assert.deepEqual(
    classifyShortcutCandidate(
      { binding: null, issue: null, conflicts: [] },
      SAMPLE_CATALOG,
      SAMPLE_FIXED,
    ),
    { kind: 'clear' },
  )
})

test('recordDisplacedShortcuts preserves earliest original binding across multiple consecutive rebinds', () => {
  // Rebind #1: displace unmodified sidebar.toggle (Ctrl+B)
  const afterFirst = recordDisplacedShortcuts([], [
    { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: BIND_CTRL_B, modified: false },
  ])
  assert.deepEqual(afterFirst, [
    { commandId: 'sidebar.toggle', wasModified: false, previousBinding: BIND_CTRL_B },
  ])

  // Rebind #2: displace custom-modified search.open (Ctrl+K)
  const afterSecond = recordDisplacedShortcuts(afterFirst, [
    { id: 'search.open', label: 'Quick Search', binding: BIND_CTRL_K, modified: true },
  ])
  assert.equal(afterSecond.length, 2)

  // Rebind #3: displace sidebar.toggle AGAIN with a different binding -> MUST keep earliest original!
  const afterThird = recordDisplacedShortcuts(afterSecond, [
    { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: BIND_ALT_SHIFT_P, modified: true },
    { id: 'palette.open', label: 'Command Palette', binding: BIND_ALT_SHIFT_P, modified: false },
  ])

  assert.deepEqual(afterThird, [
    { commandId: 'sidebar.toggle', wasModified: false, previousBinding: BIND_CTRL_B },
    { commandId: 'search.open', wasModified: true, previousBinding: BIND_CTRL_K },
    { commandId: 'palette.open', wasModified: false, previousBinding: BIND_ALT_SHIFT_P },
  ])
})

test('planShortcutOverwrite emits DSH type:set null clears BEFORE setting my-desktop.open', () => {
  const ops = planShortcutOverwrite(BIND_CTRL_B, [
    { id: 'sidebar.toggle', label: 'Toggle Sidebar', binding: BIND_CTRL_B, modified: false },
    { id: 'search.open', label: 'Quick Search', binding: BIND_CTRL_B, modified: true },
  ])

  assert.deepEqual(ops, [
    { type: 'set', id: 'sidebar.toggle', binding: null },
    { type: 'set', id: 'search.open', binding: null },
    { type: 'set', id: MY_DESKTOP_SHORTCUT_ID, binding: BIND_CTRL_B },
  ])
})

test('planRestoreDefaults performs bidirectional restoration and skips manually rebound or missing commands', () => {
  const displaced = [
    // Unmodified original -> restore via type:'reset'
    { commandId: 'sidebar.toggle', wasModified: false, previousBinding: BIND_CTRL_B },
    // Custom-modified original -> restore via type:'set' with previousBinding
    { commandId: 'search.open', wasModified: true, previousBinding: BIND_CTRL_K },
    // User manually re-bound palette.open later -> MUST SKIP!
    { commandId: 'palette.open', wasModified: false, previousBinding: BIND_ALT_SHIFT_P },
    // Uninstalled plugin command no longer in catalog -> MUST SKIP!
    { commandId: 'removed.cmd', wasModified: false, previousBinding: BIND_CTRL_B },
  ]

  const currentCatalog = [
    { id: MY_DESKTOP_SHORTCUT_ID, binding: BIND_ALT_SHIFT_P },
    { id: 'sidebar.toggle', binding: null },
    { id: 'search.open', binding: null },
    { id: 'palette.open', binding: { code: 'KeyJ', modifiers: ['control', 'shift'] } },
  ]

  const plan = planRestoreDefaults(displaced, currentCatalog)

  assert.deepEqual(plan.operations, [
    { type: 'reset', id: MY_DESKTOP_SHORTCUT_ID },
    { type: 'reset', id: 'sidebar.toggle' },
    { type: 'set', id: 'search.open', binding: BIND_CTRL_K },
  ])
  assert.deepEqual(plan.restoredCommandIds, ['sidebar.toggle', 'search.open'])
  assert.deepEqual(plan.skippedCommandIds, ['palette.open', 'removed.cmd'])

  assert.equal(areBindingsEqual(BIND_CTRL_K, { code: 'KeyK', modifiers: ['control'] }), true)
  assert.equal(areBindingsEqual(BIND_CTRL_K, BIND_CTRL_B), false)
  assert.equal(areBindingsEqual(null, null), true)
})
