/**
 * Pure lifecycle helpers for `useEmbeddedBlankSession.ts`:
 * - Pending workspace hydration detection & one-shot recovery subscription
 * - Bounded `handedOffIds` set with FIFO eviction
 * - Localized error message resolution (zero hardcoded English strings)
 *
 * Kept JSX- and React-free so Node `--test` can verify delayed workspace
 * recovery and capacity bounds directly.
 */
import type {
  DshSessionSnapshot,
  DshWorkspaceSnapshot,
  DshWorkspacesClientService,
} from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'

/** Maximum number of handed-off session IDs retained in memory. */
export const MAX_HANDED_OFF_SESSION_IDS = 128 as const

export type BlankSessionErrorCode =
  | 'sessionsUnavailable'
  | 'invalidSessionRef'
  | 'uiWorkspaceUnavailable'

/**
 * Determine whether `workspaces.list` is still hydrating and has not yet
 * settled into a definitive empty or populated state.
 */
export function isWorkspaceSnapshotPending(
  snapshot: DshWorkspaceSnapshot | undefined,
): boolean {
  if (snapshot === undefined) return false
  if (snapshot.items.length > 0) return false
  return snapshot.phase === 'pending' || snapshot.state === 'loading'
}

/**
 * Subscribe to `workspaces.list` until it finishes hydrating (leaves `pending`
 * / `loading` or yields at least one workspace), then invoke `onHydrated` once
 * and automatically unsubscribe.
 *
 * Returns a disposer that cancels the subscription safely.
 */
export function subscribeUntilWorkspacesHydrated(
  workspacesService: DshWorkspacesClientService | undefined,
  onHydrated: (snapshot: DshWorkspaceSnapshot) => void,
): () => void {
  if (!workspacesService || typeof workspacesService.list?.subscribe !== 'function') {
    return () => {}
  }

  let active = true
  let unsubscribe = (): void => {}

  const check = (): void => {
    if (!active) return
    const snap = workspacesService.list.getSnapshot()
    if (!isWorkspaceSnapshotPending(snap)) {
      active = false
      unsubscribe()
      onHydrated(snap)
    }
  }

  unsubscribe = workspacesService.list.subscribe(check)
  // Re-check synchronously in case hydration completed between getSnapshot and subscribe.
  check()

  return () => {
    if (!active) return
    active = false
    unsubscribe()
  }
}

/**
 * Record a handed-off session ID into a bounded FIFO `Set<string>`, evicting
 * the oldest entry once capacity reaches `maxCapacity`.
 */
export function recordHandedOffSessionId(
  set: Set<string>,
  sessionId: string,
  maxCapacity: number = MAX_HANDED_OFF_SESSION_IDS,
): void {
  const safeCap = Math.max(1, Math.floor(maxCapacity))
  if (set.has(sessionId)) {
    // Refresh recency order
    set.delete(sessionId)
    set.add(sessionId)
    return
  }
  while (set.size >= safeCap) {
    const oldest = set.values().next().value
    if (oldest === undefined) break
    set.delete(oldest)
  }
  set.add(sessionId)
}

/**
 * Safely detect whether a `useSession` snapshot has progressed past its blank
 * initial state across DSH 0.3.x (with `pendingSubmissions`) and 0.4.1+ (where
 * `pendingSubmissions` / `promptAttempted` / `awaitingFirstTurn` may be omitted).
 */
export function isSessionSubmittedSnapshot(
  session: DshSessionSnapshot | undefined,
): boolean {
  if (session === undefined) return false
  const hasPendingSubmissions =
    Array.isArray(session.pendingSubmissions) && session.pendingSubmissions.length > 0
  return (
    !session.blank ||
    Boolean(session.promptAttempted) ||
    Boolean(session.awaitingFirstTurn) ||
    hasPendingSubmissions ||
    Boolean(session.running)
  )
}

/**
 * Resolve a localized user-facing error message for blank-session failures.
 */
export function resolveBlankSessionError(
  code: BlankSessionErrorCode,
  t: MyDesktopTranslateFn,
  params?: Record<string, string | number>,
): string {
  switch (code) {
    case 'sessionsUnavailable':
      return t('spotlight.error.sessionsUnavailable')
    case 'invalidSessionRef':
      return t('spotlight.error.invalidSessionRef', params)
    case 'uiWorkspaceUnavailable':
      return t('spotlight.error.uiWorkspaceUnavailable')
  }
}
