/**
 * Transactional shortcut edits for `dsh-my-desktop`.
 *
 * React-free orchestration shared by the recorder UI and plugin lifecycle:
 * - persist the displaced-shortcut ledger BEFORE touching DSH bindings;
 * - thread the accepted revision through every edit and retry once on `stale`;
 * - on any failure compensate already-applied edits in reverse order (restoring
 *   prior command bindings and MyDesktop's own previous binding), then restore
 *   the previous ledger and report rollback failures;
 * - on plugin dispose, best-effort restore displaced commands that are still
 *   unbound without ever overwriting a command the user rebound later.
 */
import {
  planRestoreDefaults,
  planShortcutOverwrite,
  recordDisplacedShortcuts,
} from '../../shared/shortcut-restore.ts'
import { MY_DESKTOP_SHORTCUT_ID } from '../../shared/types.ts'
import type {
  DisplacedShortcutRecord,
  NormalizedBinding,
  ShortcutBinding,
  ShortcutConflictCandidate,
  ShortcutEditOp,
} from '../../shared/types.ts'

/** Minimal config snapshot needed for optimistic revision threading. */
export interface ShortcutConfigRevisionSnapshot {
  readonly revision: string
}

/** Minimal catalog row needed to snapshot bindings before an edit. */
export interface ShortcutCatalogBindingEntry {
  readonly id: string
  readonly binding: NormalizedBinding | null
  readonly keys?: readonly string[]
}

/** Minimal save result returned by `ctx.shortcuts.edit`. */
export interface ShortcutEditSaveResult {
  readonly status: string
  readonly snapshot: ShortcutConfigRevisionSnapshot
}

/** Minimal `ctx.shortcuts` surface required by the transaction helpers. */
export interface ShortcutTransactionService {
  readonly config: { getSnapshot(): ShortcutConfigRevisionSnapshot }
  readonly catalog: { getSnapshot(): readonly ShortcutCatalogBindingEntry[] }
  edit(operation: ShortcutEditOp, revision: string): Promise<ShortcutEditSaveResult>
}

function cloneNormalizedBinding(binding: NormalizedBinding | null): NormalizedBinding | null {
  if (binding === null) return null
  return {
    code: binding.code,
    ...(binding.secondCode !== undefined ? { secondCode: binding.secondCode } : {}),
    modifiers: [...binding.modifiers],
  }
}

interface EditAttempt {
  readonly ok: boolean
  readonly status: string
  readonly revision: string
}

/**
 * Apply one edit against the supplied revision, retrying exactly once with the
 * fresh revision carried by a `stale` save result.
 */
async function applyEditWithStaleRetry(
  shortcuts: ShortcutTransactionService,
  operation: ShortcutEditOp,
  revision: string,
): Promise<EditAttempt> {
  let currentRevision = revision
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let result: ShortcutEditSaveResult
    try {
      result = await shortcuts.edit(operation, currentRevision)
    } catch {
      return { ok: false, status: 'exception', revision: currentRevision }
    }
    if (result.status === 'saved') {
      return { ok: true, status: 'saved', revision: result.snapshot.revision }
    }
    if (result.status === 'stale' && attempt === 0) {
      currentRevision = result.snapshot.revision
      continue
    }
    return { ok: false, status: result.status, revision: result.snapshot.revision }
  }
  return { ok: false, status: 'stale', revision: currentRevision }
}

/** Failure identifying the edit that aborted a transaction. */
export interface ShortcutTransactionFailure {
  readonly index: number
  readonly operation: ShortcutEditOp | null
  readonly status: string
}

/** One compensating edit that could not be applied during rollback. */
export interface ShortcutTransactionRollbackFailure {
  readonly commandId: string
  readonly status: string
}

/** Outcome of applying an ordered shortcut edit list as one rollback-able unit. */
export interface ShortcutTransactionOutcome {
  readonly ok: boolean
  readonly failure: ShortcutTransactionFailure | null
  readonly rollbackFailures: readonly ShortcutTransactionRollbackFailure[]
}

interface AppliedShortcutEdit {
  readonly operation: ShortcutEditOp
  readonly previousBinding: NormalizedBinding | null
}

function capturePreviousBinding(
  catalog: readonly ShortcutCatalogBindingEntry[],
  operation: ShortcutEditOp,
): NormalizedBinding | null {
  if (operation.type === 'reset-all') return null
  const entry = catalog.find((row) => row.id === operation.id)
  return cloneNormalizedBinding(entry?.binding ?? null)
}

async function rollbackAppliedEdits(
  shortcuts: ShortcutTransactionService,
  applied: readonly AppliedShortcutEdit[],
  revision: string,
): Promise<{ readonly revision: string; readonly failures: ShortcutTransactionRollbackFailure[] }> {
  let currentRevision = revision
  const failures: ShortcutTransactionRollbackFailure[] = []
  for (const appliedEdit of [...applied].reverse()) {
    const operation = appliedEdit.operation
    if (operation.type === 'reset-all') {
      failures.push({ commandId: '*', status: 'not-reversible' })
      continue
    }
    const rollbackOperation: ShortcutEditOp = {
      type: 'set',
      id: operation.id,
      binding: cloneNormalizedBinding(appliedEdit.previousBinding),
    }
    const attempt = await applyEditWithStaleRetry(shortcuts, rollbackOperation, currentRevision)
    currentRevision = attempt.revision
    if (!attempt.ok) {
      failures.push({ commandId: operation.id, status: attempt.status })
    }
  }
  return { revision: currentRevision, failures }
}

/**
 * Execute an ordered shortcut edit list, threading the fresh revision returned by
 * each save result (and retrying once on stale). On failure, compensate every
 * already-applied edit in reverse order with the same revision + stale-retry
 * discipline; rollback continues through all remaining edits even when some
 * compensating edits fail, and those failures are returned for reporting.
 */
export async function runShortcutEditTransaction(
  shortcuts: ShortcutTransactionService,
  operations: readonly ShortcutEditOp[],
): Promise<ShortcutTransactionOutcome> {
  let revision = shortcuts.config.getSnapshot().revision
  const applied: AppliedShortcutEdit[] = []

  for (let index = 0; index < operations.length; index += 1) {
    const operation = operations[index]
    if (operation === undefined) continue
    const previousBinding = capturePreviousBinding(shortcuts.catalog.getSnapshot(), operation)
    const attempt = await applyEditWithStaleRetry(shortcuts, operation, revision)
    revision = attempt.revision
    if (!attempt.ok) {
      const rollback = await rollbackAppliedEdits(shortcuts, applied, revision)
      return {
        ok: false,
        failure: { index, operation, status: attempt.status },
        rollbackFailures: rollback.failures,
      }
    }
    applied.push({ operation, previousBinding })
  }

  return { ok: true, failure: null, rollbackFailures: [] }
}

/** Ledger persistence callback; returning `false` or rejecting signals Host write failure. */
export type DisplacedShortcutsSaver = (
  records: readonly DisplacedShortcutRecord[],
) => void | boolean | Promise<void | boolean>

/** Ledger persistence result for a committed shortcut binding. */
export type ShortcutCommitLedgerStatus = 'saved' | 'restored' | 'restore-failed' | 'save-failed'

export interface CommitShortcutBindingInput {
  readonly shortcuts: ShortcutTransactionService
  readonly candidate: ShortcutBinding | null
  readonly conflicts: readonly ShortcutConflictCandidate[]
  readonly displaced: readonly DisplacedShortcutRecord[]
  readonly onSaveDisplacedShortcuts: DisplacedShortcutsSaver
  readonly selfCommandId?: string
}

export interface CommitShortcutBindingOutcome extends ShortcutTransactionOutcome {
  readonly operations: readonly ShortcutEditOp[]
  readonly nextDisplaced: readonly DisplacedShortcutRecord[]
  readonly ledgerStatus: ShortcutCommitLedgerStatus
}

/**
 * Commit a recorded binding: persist the next displaced-shortcut ledger first
 * and wait for Host acknowledgement before touching any DSH binding, then apply
 * the conflict-clear + self-set edit plan as a rollback-able transaction. On
 * ledger save failure, abort immediately without calling `shortcuts.edit`.
 * On any edit failure the ledger is restored to its previous value and the
 * outcome reports whether that restore and the binding rollback worked.
 */
export async function commitShortcutBindingTransaction(
  input: CommitShortcutBindingInput,
): Promise<CommitShortcutBindingOutcome> {
  const selfCommandId = input.selfCommandId ?? MY_DESKTOP_SHORTCUT_ID
  const operations = planShortcutOverwrite(input.candidate, input.conflicts, selfCommandId)
  const nextDisplaced = recordDisplacedShortcuts(input.displaced, input.conflicts, selfCommandId)

  let ledgerSaved = false
  try {
    const saveResult = await input.onSaveDisplacedShortcuts(nextDisplaced)
    ledgerSaved = saveResult !== false
  } catch {
    ledgerSaved = false
  }
  if (!ledgerSaved) {
    try {
      await input.onSaveDisplacedShortcuts(input.displaced)
    } catch {
      // Best-effort restore of the previous ledger; no binding edit was attempted.
    }
    return {
      ok: false,
      failure: { index: -1, operation: null, status: 'ledger-save-failed' },
      rollbackFailures: [],
      operations,
      nextDisplaced,
      ledgerStatus: 'save-failed',
    }
  }

  const outcome = await runShortcutEditTransaction(input.shortcuts, operations)
  if (outcome.ok) {
    return { ...outcome, operations, nextDisplaced, ledgerStatus: 'saved' }
  }

  const failedRollbackIds = new Set(outcome.rollbackFailures.map((f) => f.commandId))
  let ledgerToRestore: readonly DisplacedShortcutRecord[] = input.displaced
  if (failedRollbackIds.size > 0) {
    const liveBindings = new Map<string, NormalizedBinding | null>()
    for (const entry of input.shortcuts.catalog.getSnapshot()) {
      liveBindings.set(entry.id, entry.binding)
    }
    const existingIds = new Set(input.displaced.map((record) => record.commandId))
    const retainedFromNext = nextDisplaced.filter((record) => {
      if (existingIds.has(record.commandId)) return false
      if (!failedRollbackIds.has(record.commandId)) return false
      const liveBinding = liveBindings.get(record.commandId)
      return liveBinding === undefined || liveBinding === null
    })
    if (retainedFromNext.length > 0) {
      ledgerToRestore = [...input.displaced, ...retainedFromNext]
    }
  }

  let ledgerStatus: ShortcutCommitLedgerStatus = 'restored'
  try {
    const restoreResult = await input.onSaveDisplacedShortcuts(ledgerToRestore)
    if (restoreResult === false) {
      ledgerStatus = 'restore-failed'
    }
  } catch {
    ledgerStatus = 'restore-failed'
  }
  return { ...outcome, operations, nextDisplaced, ledgerStatus }
}

/** Ledger outcome for Restore Defaults. */
export type ShortcutRestoreLedgerStatus = 'cleared' | 'retained' | 'failed'

export interface RestoreShortcutDefaultsInput {
  readonly shortcuts: ShortcutTransactionService
  readonly displaced: readonly DisplacedShortcutRecord[]
  readonly onSaveDisplacedShortcuts: DisplacedShortcutsSaver
  readonly selfCommandId?: string
}

export interface RestoreShortcutDefaultsOutcome extends ShortcutTransactionOutcome {
  readonly operations: readonly ShortcutEditOp[]
  readonly restoredCommandIds: readonly string[]
  readonly skippedCommandIds: readonly string[]
  readonly remainingDisplaced: readonly DisplacedShortcutRecord[]
  readonly ledgerStatus: ShortcutRestoreLedgerStatus
}

/**
 * After a failed (and possibly only partially rolled back) Restore Defaults,
 * keep every ledger entry whose command still needs restoration. A command that
 * is bound again despite a failed rollback is no longer displaced.
 */
export function computeRemainingDisplacedAfterFailure(
  displaced: readonly DisplacedShortcutRecord[],
  restoredCommandIds: readonly string[],
  catalog: readonly Pick<ShortcutCatalogBindingEntry, 'id' | 'binding'>[],
): DisplacedShortcutRecord[] {
  const restored = new Set(restoredCommandIds)
  const bindings = new Map<string, NormalizedBinding | null>()
  for (const entry of catalog) {
    bindings.set(entry.id, entry.binding)
  }
  return displaced.filter((record) => {
    if (!restored.has(record.commandId)) return true
    const binding = bindings.get(record.commandId)
    return binding === undefined || binding === null
  })
}

/**
 * Restore MyDesktop defaults and displaced commands as one rollback-able
 * transaction. On edit failure the transaction compensates applied edits; the
 * ledger is never cleared on failure and is pruned only for commands that are
 * demonstrably rebound (so restoration actually took effect despite rollback
 * failure). On success the ledger is cleared only after all edits succeeded.
 */
export async function restoreShortcutDefaultsTransaction(
  input: RestoreShortcutDefaultsInput,
): Promise<RestoreShortcutDefaultsOutcome> {
  const selfCommandId = input.selfCommandId ?? MY_DESKTOP_SHORTCUT_ID
  const plan = planRestoreDefaults(input.displaced, input.shortcuts.catalog.getSnapshot(), selfCommandId)
  const outcome = await runShortcutEditTransaction(input.shortcuts, plan.operations)

  if (!outcome.ok) {
    const remainingDisplaced = computeRemainingDisplacedAfterFailure(
      input.displaced,
      plan.restoredCommandIds,
      input.shortcuts.catalog.getSnapshot(),
    )
    let ledgerStatus: ShortcutRestoreLedgerStatus = 'retained'
    try {
      const retainResult = await input.onSaveDisplacedShortcuts(remainingDisplaced)
      if (retainResult === false) {
        ledgerStatus = 'failed'
      }
    } catch {
      ledgerStatus = 'failed'
    }
    return {
      ...outcome,
      operations: plan.operations,
      restoredCommandIds: plan.restoredCommandIds,
      skippedCommandIds: plan.skippedCommandIds,
      remainingDisplaced,
      ledgerStatus,
    }
  }

  let ledgerStatus: ShortcutRestoreLedgerStatus = 'cleared'
  try {
    const clearResult = await input.onSaveDisplacedShortcuts([])
    if (clearResult === false) {
      ledgerStatus = 'failed'
    }
  } catch {
    ledgerStatus = 'failed'
  }
  return {
    ...outcome,
    operations: plan.operations,
    restoredCommandIds: plan.restoredCommandIds,
    skippedCommandIds: plan.skippedCommandIds,
    remainingDisplaced: [],
    ledgerStatus,
  }
}

export interface ShortcutDisposeRestoreOutcome {
  readonly restoredCommandIds: readonly string[]
  readonly skippedCommandIds: readonly string[]
  readonly failedCommandIds: readonly string[]
  readonly remainingDisplaced: readonly DisplacedShortcutRecord[]
  readonly ledgerUpdated: boolean
}

/**
 * Best-effort plugin-dispose restoration of displaced shortcut commands.
 *
 * Serial edits restore `previousBinding` ONLY for ledger records whose command
 * still exists AND is still unbound (empty keys, null binding). Commands the
 * user rebound later or that disappeared are skipped and never overwritten.
 * Records restored successfully (or carrying no previous binding) leave the
 * ledger; skipped/failed records remain so a later session can retry. The
 * ledger callback is invoked only when the remaining set actually changes; it is
 * isolated so a persistence failure cannot reject this teardown helper.
 */
export async function restoreDisplacedShortcutsOnDispose(
  shortcuts: ShortcutTransactionService,
  displaced: readonly DisplacedShortcutRecord[],
  onSaveDisplacedShortcuts: DisplacedShortcutsSaver,
): Promise<ShortcutDisposeRestoreOutcome> {
  const restoredCommandIds: string[] = []
  const skippedCommandIds: string[] = []
  const failedCommandIds: string[] = []
  const remaining: DisplacedShortcutRecord[] = []
  let revision = shortcuts.config.getSnapshot().revision

  for (const record of displaced) {
    const previousBinding = record.previousBinding
    if (previousBinding === null) {
      skippedCommandIds.push(record.commandId)
      continue
    }
    let entry: ShortcutCatalogBindingEntry | undefined
    try {
      entry = shortcuts.catalog.getSnapshot().find((row) => row.id === record.commandId)
    } catch {
      entry = undefined
    }
    const hasKeycaps = entry?.keys !== undefined && entry.keys.length > 0
    const isRebound = entry !== undefined && (entry.binding !== null || hasKeycaps)
    if (entry === undefined || isRebound) {
      skippedCommandIds.push(record.commandId)
      remaining.push(record)
      continue
    }
    const restoreOperation: ShortcutEditOp = record.wasModified
      ? { type: 'set', id: record.commandId, binding: cloneNormalizedBinding(previousBinding) }
      : { type: 'reset', id: record.commandId }
    const attempt = await applyEditWithStaleRetry(
      shortcuts,
      restoreOperation,
      revision,
    )
    revision = attempt.revision
    if (attempt.ok) {
      restoredCommandIds.push(record.commandId)
    } else {
      failedCommandIds.push(record.commandId)
      remaining.push(record)
    }
  }

  let ledgerUpdated = false
  if (remaining.length !== displaced.length) {
    try {
      const saved = await onSaveDisplacedShortcuts(remaining)
      ledgerUpdated = saved !== false
    } catch {
      ledgerUpdated = false
    }
  }
  return {
    restoredCommandIds,
    skippedCommandIds,
    failedCommandIds,
    remainingDisplaced: remaining,
    ledgerUpdated,
  }
}
