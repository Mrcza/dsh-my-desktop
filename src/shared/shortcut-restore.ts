/**
 * Pure shortcut conflict classification, displaced-binding ledger, and
 * bidirectional Restore Defaults planner for `@local/dsh-my-desktop`.
 *
 * Aligned with verified DSH `packages/client/shortcuts` protocol:
 * - `ShortcutEditOp` uses `type: 'set' | 'reset' | 'reset-all'`.
 * - Clearing an editable command binding is `{ type: 'set', id, binding: null }`.
 * - Fixed commands (`fixedCatalog`) and bindings with a non-null `issue` can
 *   never be overwritten.
 */

import { MY_DESKTOP_SHORTCUT_ID } from './types.ts'
import type {
  BindingIssue,
  DisplacedShortcutRecord,
  NormalizedBinding,
  ShortcutBinding,
  ShortcutConflictCandidate,
  ShortcutConflictClassification,
  ShortcutEditOp,
  ShortcutProfile,
} from './types.ts'

/**
 * Verified conflict-free default bindings for `my-desktop.open` across DSH profiles.
 * `desktop:linux` avoids `primary+KeyH` (reserved by DSH); `web:linux` is intentionally omitted.
 */
export const MY_DESKTOP_DEFAULT_SHORTCUTS: Readonly<Partial<Record<ShortcutProfile, ShortcutBinding>>> = {
  'desktop:macos': { code: 'KeyH', modifiers: ['primary', 'shift'] },
  'desktop:windows': { code: 'KeyH', modifiers: ['primary', 'shift'] },
  'desktop:linux': { code: 'KeyH', modifiers: ['alt', 'shift'] },
  'web:macos': { code: 'KeyH', modifiers: ['primary', 'alt'] },
  'web:windows': { code: 'KeyH', modifiers: ['primary', 'alt'] },
}

/** Minimal result shape returned by `ctx.shortcuts.describeBinding`. */
export interface DescribeBindingInput {
  readonly binding: NormalizedBinding | null
  readonly issue: BindingIssue | null
  readonly conflicts: readonly string[]
}

/** Minimal editable catalog entry required for conflict analysis and restoration. */
export interface ShortcutCatalogEntryInput {
  readonly id: string
  readonly label: string
  readonly binding: NormalizedBinding | null
  readonly modified: boolean
}

/** Minimal fixed catalog entry required to detect system-reserved shortcuts. */
export interface ShortcutFixedEntryInput {
  readonly id: string
  readonly label: string
}

/** Deterministic edit plan for restoring MyDesktop and previously displaced commands. */
export interface RestoreDefaultsPlan {
  readonly operations: readonly ShortcutEditOp[]
  readonly restoredCommandIds: readonly string[]
  readonly skippedCommandIds: readonly string[]
}

function cloneNormalizedBinding(binding: NormalizedBinding | null): NormalizedBinding | null {
  if (binding === null) return null
  return {
    code: binding.code,
    ...(binding.secondCode !== undefined ? { secondCode: binding.secondCode } : {}),
    modifiers: [...binding.modifiers],
  }
}

/**
 * Deeply compare two normalized shortcut bindings for exact equality.
 *
 * @param a - First binding or `null`.
 * @param b - Second binding or `null`.
 * @returns True if both bindings represent the identical key chord and modifiers.
 */
export function areBindingsEqual(
  a: NormalizedBinding | null,
  b: NormalizedBinding | null,
): boolean {
  if (a === b) return true
  if (a === null || b === null) return false
  if (a.code !== b.code) return false
  if ((a.secondCode ?? undefined) !== (b.secondCode ?? undefined)) return false
  if (a.modifiers.length !== b.modifiers.length) return false
  for (let i = 0; i < a.modifiers.length; i += 1) {
    if (a.modifiers[i] !== b.modifiers[i]) return false
  }
  return true
}

/**
 * Classify a newly recorded shortcut candidate against DSH's `describeBinding`
 * output, editable catalog, and fixed (read-only) catalog.
 *
 * Precedence:
 * 1. `invalid` if `describeResult.issue !== null`.
 * 2. `clear` if `describeResult.binding === null`.
 * 3. `fixed` if any conflicting command (excluding `selfCommandId`) belongs to `fixedCatalog`.
 * 4. `editable-conflict` if one or more editable commands (excluding `selfCommandId`) conflict.
 * 5. `clear` otherwise.
 *
 * @param describeResult - Output from `ctx.shortcuts.describeBinding(candidate)`.
 * @param catalog - Active editable commands (`ctx.shortcuts.catalog`).
 * @param fixedCatalog - Active fixed commands (`ctx.shortcuts.fixedCatalog`).
 * @param selfCommandId - Command being edited (defaults to `'my-desktop.open'`).
 * @returns Classified outcome driving the recorder UI.
 */
export function classifyShortcutCandidate(
  describeResult: DescribeBindingInput,
  catalog: readonly ShortcutCatalogEntryInput[],
  fixedCatalog: readonly ShortcutFixedEntryInput[],
  selfCommandId: string = MY_DESKTOP_SHORTCUT_ID,
): ShortcutConflictClassification {
  if (describeResult.issue !== null) {
    return { kind: 'invalid', issue: describeResult.issue }
  }
  if (describeResult.binding === null) {
    return { kind: 'clear' }
  }

  const uniqueConflictIds: string[] = []
  const seen = new Set<string>()
  for (const id of describeResult.conflicts) {
    if (id === selfCommandId || seen.has(id)) continue
    seen.add(id)
    uniqueConflictIds.push(id)
  }

  if (uniqueConflictIds.length === 0) {
    return { kind: 'clear' }
  }

  const fixedById = new Map<string, ShortcutFixedEntryInput>()
  for (const entry of fixedCatalog) {
    fixedById.set(entry.id, entry)
  }

  const fixedConflictIds: string[] = []
  const fixedConflictLabels: string[] = []
  for (const id of uniqueConflictIds) {
    const fixedEntry = fixedById.get(id)
    if (fixedEntry) {
      fixedConflictIds.push(fixedEntry.id)
      fixedConflictLabels.push(fixedEntry.label)
    }
  }

  if (fixedConflictIds.length > 0) {
    return {
      kind: 'fixed',
      conflictIds: fixedConflictIds,
      conflictLabels: fixedConflictLabels,
    }
  }

  const catalogById = new Map<string, ShortcutCatalogEntryInput>()
  for (const entry of catalog) {
    catalogById.set(entry.id, entry)
  }

  const editableConflicts: ShortcutConflictCandidate[] = uniqueConflictIds.map((id) => {
    const entry = catalogById.get(id)
    return {
      id,
      label: entry?.label ?? id,
      binding: cloneNormalizedBinding(entry?.binding ?? null),
      modified: entry?.modified ?? false,
    }
  })

  return {
    kind: 'editable-conflict',
    conflicts: editableConflicts,
  }
}

/**
 * Append newly displaced editable commands to the persisted displaced-shortcut
 * ledger while ALWAYS preserving each command's earliest recorded original
 * binding across multiple consecutive rebinds.
 *
 * @param existing - Previously persisted displaced shortcut records.
 * @param newlyDisplaced - Editable commands about to be cleared by the current rebind.
 * @param selfCommandId - Command being edited (never recorded as displaced).
 * @returns Updated deduplicated array of `DisplacedShortcutRecord`.
 */
export function recordDisplacedShortcuts(
  existing: readonly DisplacedShortcutRecord[],
  newlyDisplaced: readonly ShortcutConflictCandidate[],
  selfCommandId: string = MY_DESKTOP_SHORTCUT_ID,
): DisplacedShortcutRecord[] {
  const result: DisplacedShortcutRecord[] = []
  const recordedIds = new Set<string>()

  for (const record of existing) {
    if (!record.commandId || record.commandId === selfCommandId || recordedIds.has(record.commandId)) {
      continue
    }
    recordedIds.add(record.commandId)
    result.push({
      commandId: record.commandId,
      wasModified: Boolean(record.wasModified),
      previousBinding: cloneNormalizedBinding(record.previousBinding),
    })
  }

  for (const candidate of newlyDisplaced) {
    if (!candidate.id || candidate.id === selfCommandId || recordedIds.has(candidate.id)) {
      continue
    }
    recordedIds.add(candidate.id)
    result.push({
      commandId: candidate.id,
      wasModified: Boolean(candidate.modified),
      previousBinding: cloneNormalizedBinding(candidate.binding),
    })
  }

  return result
}

/**
 * Build the exact ordered sequence of DSH `ctx.shortcuts.edit` operations to
 * overwrite one or more editable conflicting commands with `candidate`.
 *
 * Conflicting commands are explicitly unbound (`{ type: 'set', id, binding: null }`)
 * BEFORE setting `selfCommandId` so intermediate states remain conflict-free.
 *
 * @param candidate - New shortcut binding (or `null` to unbind `selfCommandId`).
 * @param conflicts - Editable commands conflicting with `candidate`.
 * @param selfCommandId - Command being updated (defaults to `'my-desktop.open'`).
 * @returns Ordered list of `ShortcutEditOp` to apply sequentially with fresh revisions.
 */
export function planShortcutOverwrite(
  candidate: ShortcutBinding | null,
  conflicts: readonly ShortcutConflictCandidate[],
  selfCommandId: string = MY_DESKTOP_SHORTCUT_ID,
): ShortcutEditOp[] {
  const ops: ShortcutEditOp[] = []
  const clearedIds = new Set<string>()

  if (candidate !== null) {
    for (const conflict of conflicts) {
      if (!conflict.id || conflict.id === selfCommandId || clearedIds.has(conflict.id)) {
        continue
      }
      clearedIds.add(conflict.id)
      ops.push({ type: 'set', id: conflict.id, binding: null })
    }
  }

  ops.push({
    type: 'set',
    id: selfCommandId,
    binding:
      candidate === null
        ? null
        : {
            code: candidate.code,
            ...(candidate.secondCode !== undefined ? { secondCode: candidate.secondCode } : {}),
            modifiers: [...candidate.modifiers],
          },
  })

  return ops
}

/**
 * Build the exact ordered bidirectional `Restore Defaults` edit plan:
 * 1. Resets `selfCommandId` (`{ type: 'reset', id: selfCommandId }`) first to
 *    release whatever binding MyDesktop currently holds.
 * 2. For each recorded displaced command, inspects `currentCatalog`:
 *    - If the command is missing or the user manually re-bound it (`binding !== null`),
 *      skips it and lists it in `skippedCommandIds`.
 *    - If `wasModified === false`, restores its system default via `{ type: 'reset', id }`.
 *    - If `wasModified === true` and `previousBinding !== null`, restores its prior custom
 *      binding via `{ type: 'set', id, binding: previousBinding }`.
 *
 * @param displaced - Persisted `DisplacedShortcutRecord[]` ledger.
 * @param currentCatalog - Live snapshot of `ctx.shortcuts.catalog`.
 * @param selfCommandId - Command being reset (defaults to `'my-desktop.open'`).
 * @returns Ordered `RestoreDefaultsPlan` with `operations`, `restoredCommandIds`, and `skippedCommandIds`.
 */
export function planRestoreDefaults(
  displaced: readonly DisplacedShortcutRecord[],
  currentCatalog: readonly Pick<ShortcutCatalogEntryInput, 'id' | 'binding'>[],
  selfCommandId: string = MY_DESKTOP_SHORTCUT_ID,
): RestoreDefaultsPlan {
  const operations: ShortcutEditOp[] = [{ type: 'reset', id: selfCommandId }]
  const restoredCommandIds: string[] = []
  const skippedCommandIds: string[] = []

  const currentById = new Map<string, Pick<ShortcutCatalogEntryInput, 'id' | 'binding'>>()
  for (const entry of currentCatalog) {
    currentById.set(entry.id, entry)
  }

  const seen = new Set<string>()
  for (const record of displaced) {
    if (!record.commandId || record.commandId === selfCommandId || seen.has(record.commandId)) {
      continue
    }
    seen.add(record.commandId)

    const current = currentById.get(record.commandId)
    if (current === undefined || current.binding !== null) {
      skippedCommandIds.push(record.commandId)
      continue
    }

    if (!record.wasModified) {
      operations.push({ type: 'reset', id: record.commandId })
      restoredCommandIds.push(record.commandId)
      continue
    }

    if (record.previousBinding !== null) {
      operations.push({
        type: 'set',
        id: record.commandId,
        binding: {
          code: record.previousBinding.code,
          ...(record.previousBinding.secondCode !== undefined
            ? { secondCode: record.previousBinding.secondCode }
            : {}),
          modifiers: [...record.previousBinding.modifiers],
        },
      })
      restoredCommandIds.push(record.commandId)
      continue
    }

    skippedCommandIds.push(record.commandId)
  }

  return {
    operations,
    restoredCommandIds,
    skippedCommandIds,
  }
}
