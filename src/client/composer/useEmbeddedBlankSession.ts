/**
 * Deterministic blank-session retain & workspace-switch lifecycle hook for
 * MyDesktop's embedded Spotlight composer.
 *
 * Guarantees:
 * - Zero leaked `SessionReference` handles across workspace switches, submission
 *   handoff, collapse, or unmount.
 * - Zero-workspace safety: resolves cleanly to `sessionRef: null` so DSH's native
 *   Hero workspace picker renders without crashing.
 * - Draft-preserving workspace switching via `uiWorkspace.connectWorkspace(...)`:
 *   retains the new blank session BEFORE calling `adopt(nextId)` and releases the
 *   previous session AFTER, matching DSH's `moveDraft` contract without closing
 *   MyDesktop.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  DshLayoutService,
  DshSessionListState,
  DshSessionReference,
  DshSessionsClientService,
  DshUiWorkspaceService,
  DshWorkspaceSnapshot,
  DshWorkspaceView,
  DshWorkspacesClientService,
  WorkspaceSelectedHandler,
} from '../dsh-types.ts'

export const MY_DESKTOP_SPOTLIGHT_RETAIN_SOURCE = 'my-desktop-spotlight' as const

export interface UseEmbeddedBlankSessionOptions {
  readonly getSessions: () => DshSessionsClientService | undefined
  readonly getWorkspaces: () => DshWorkspacesClientService | undefined
  readonly getUiWorkspace: () => DshUiWorkspaceService | undefined
  readonly getLayout: () => DshLayoutService | undefined
  readonly onSubmitted?: (sessionId: string) => void
}

export type EmbeddedBlankSessionStatus = 'idle' | 'loading' | 'ready' | 'no-workspace' | 'error'

export interface UseEmbeddedBlankSessionResult {
  readonly sessionRef: DshSessionReference | null
  readonly sessionId: string | undefined
  readonly status: EmbeddedBlankSessionStatus
  readonly errorMessage: string | null
  /** Lazily resolve & retain the most recent workspace's blank session. */
  readonly ensureBlankSession: () => Promise<void>
  /** Workspace picker handler passed directly to DSH's `conversation.content` factory. */
  readonly handleWorkspaceSelected: WorkspaceSelectedHandler
  /** Hand off a submitted session smoothly to DSH's main Conversation panel. */
  readonly handleSessionSubmitted: (submittedSessionId: string) => void
  /** Explicitly release the currently retained blank session (idempotent). */
  readonly releaseSession: () => void
}

function isValidReference(value: unknown): value is DshSessionReference {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { readonly release?: unknown }).release === 'function' &&
    typeof (value as { readonly sessionId?: unknown }).sessionId === 'string'
  )
}

/**
 * Pick the most recently active workspace using the same ranking as DSH's
 * `ui-workspace` (`navigation.ts:recentWorkspace`).
 */
function pickRecentWorkspaceId(
  workspaces: readonly DshWorkspaceView[],
  sessionsById: DshSessionListState['byId'],
): string | undefined {
  let selected: string | undefined
  let selectedTime = Number.NEGATIVE_INFINITY

  for (const workspace of workspaces) {
    let latest = Number.NEGATIVE_INFINITY
    for (const sid of workspace.sessionIds) {
      const summary = sessionsById[sid]
      if (summary !== undefined && Number.isFinite(summary.updatedAt)) {
        latest = Math.max(latest, summary.updatedAt)
      }
    }
    if (latest === Number.NEGATIVE_INFINITY) {
      const created = Date.parse(workspace.updatedAt || workspace.createdAt)
      latest = Number.isFinite(created) ? created : 0
    }
    if (selected === undefined || latest > selectedTime) {
      selected = workspace.workspaceId
      selectedTime = latest
    }
  }
  return selected
}

function safeRelease(ref: DshSessionReference | null): void {
  if (ref === null) return
  try {
    ref.release()
  } catch (error) {
    console.warn('[dsh-my-desktop] failed to release spotlight session reference:', error)
  }
}

/**
 * Manage a single retained blank session for MyDesktop's Spotlight composer.
 */
export function useEmbeddedBlankSession({
  getSessions,
  getWorkspaces,
  getUiWorkspace,
  getLayout,
  onSubmitted,
}: UseEmbeddedBlankSessionOptions): UseEmbeddedBlankSessionResult {
  const [sessionRef, setSessionRef] = useState<DshSessionReference | null>(null)
  const [status, setStatus] = useState<EmbeddedBlankSessionStatus>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const activeRef = useRef<DshSessionReference | null>(null)
  const mountedRef = useRef(true)
  const opSeqRef = useRef(0)
  const handedOffIdsRef = useRef<Set<string>>(new Set())
  const inflightEnsureRef = useRef<Promise<void> | null>(null)
  const onSubmittedRef = useRef(onSubmitted)
  onSubmittedRef.current = onSubmitted

  const releaseSession = useCallback((): void => {
    const prev = activeRef.current
    activeRef.current = null
    safeRelease(prev)
    if (mountedRef.current) {
      setSessionRef(null)
      setStatus('idle')
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      opSeqRef.current += 1
      const prev = activeRef.current
      activeRef.current = null
      safeRelease(prev)
    }
  }, [])

  const retainFresh = useCallback(
    (targetSessionId: string): DshSessionReference => {
      const sessions = getSessions()
      if (!sessions || typeof sessions.retain !== 'function') {
        throw new Error('DSH sessions service is unavailable')
      }
      const nextRef = sessions.retain(targetSessionId, {
        source: MY_DESKTOP_SPOTLIGHT_RETAIN_SOURCE,
        facets: { conversation: true },
      })
      if (!isValidReference(nextRef)) {
        throw new Error(`sessions.retain("${targetSessionId}") returned an invalid reference`)
      }
      return nextRef
    },
    [getSessions],
  )

  const ensureBlankSession = useCallback(async (): Promise<void> => {
    if (activeRef.current !== null) {
      // Verify the held session is still blank and present; otherwise resolve a fresh blank.
      const heldId = activeRef.current.sessionId
      const summary = getSessions()?.list.getSnapshot().byId[heldId]
      const archived = getWorkspaces()?.list.getSnapshot().archivedSessionIds ?? []
      if (summary !== undefined && summary.blank && !archived.includes(heldId)) {
        if (mountedRef.current) setStatus('ready')
        return
      }
      releaseSession()
    }

    if (inflightEnsureRef.current !== null) {
      return inflightEnsureRef.current
    }

    const seq = (opSeqRef.current += 1)

    const run = async (): Promise<void> => {
      const workspacesService = getWorkspaces()
      const sessionsService = getSessions()
      const uiWorkspace = getUiWorkspace()

      const wsSnapshot: DshWorkspaceSnapshot | undefined = workspacesService?.list.getSnapshot()
      const sessionsSnapshot: DshSessionListState | undefined = sessionsService?.list.getSnapshot()

      if (!wsSnapshot || wsSnapshot.items.length === 0) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null)
          setStatus('no-workspace')
        }
        return
      }

      if (!uiWorkspace || !sessionsService) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null)
          setStatus('no-workspace')
        }
        return
      }

      const targetWorkspaceId = pickRecentWorkspaceId(
        wsSnapshot.items,
        sessionsSnapshot?.byId ?? {},
      )
      if (targetWorkspaceId === undefined) {
        if (mountedRef.current && opSeqRef.current === seq) {
          setErrorMessage(null)
          setStatus('no-workspace')
        }
        return
      }

      if (mountedRef.current && opSeqRef.current === seq) {
        setStatus('loading')
        setErrorMessage(null)
      }

      try {
        const blankSessionId = await uiWorkspace.connectWorkspace(targetWorkspaceId)
        if (!mountedRef.current || opSeqRef.current !== seq) return

        const nextRef = retainFresh(blankSessionId)
        if (!mountedRef.current || opSeqRef.current !== seq) {
          safeRelease(nextRef)
          return
        }

        const prev = activeRef.current
        activeRef.current = nextRef
        setSessionRef(nextRef)
        setStatus('ready')
        setErrorMessage(null)
        safeRelease(prev)
      } catch (error) {
        if (!mountedRef.current || opSeqRef.current !== seq) return
        setErrorMessage(error instanceof Error ? error.message : String(error))
        setStatus('error')
      }
    }

    const promise = run().finally(() => {
      if (inflightEnsureRef.current === promise) {
        inflightEnsureRef.current = null
      }
    })
    inflightEnsureRef.current = promise
    return promise
  }, [getSessions, getWorkspaces, getUiWorkspace, retainFresh, releaseSession])

  const handleWorkspaceSelected: WorkspaceSelectedHandler = useCallback(
    async (workspaceId, adopt) => {
      const uiWorkspace = getUiWorkspace()
      if (!uiWorkspace) {
        throw new Error('DSH uiWorkspace service is unavailable')
      }

      const seq = (opSeqRef.current += 1)
      setErrorMessage(null)

      const nextSessionId = await uiWorkspace.connectWorkspace(workspaceId)
      if (!mountedRef.current || opSeqRef.current !== seq) return

      const prevRef = activeRef.current
      if (prevRef !== null && prevRef.sessionId === nextSessionId) {
        setStatus('ready')
        return
      }

      const nextRef = retainFresh(nextSessionId)
      if (!mountedRef.current || opSeqRef.current !== seq) {
        safeRelease(nextRef)
        return
      }

      // Per ui-conversation's `WorkspaceSessionAdopter` contract, `adopt(nextSessionId)`
      // MUST run synchronously while BOTH previous and next sessions are retained.
      try {
        adopt(nextSessionId)
      } catch (error) {
        safeRelease(nextRef)
        throw error
      }

      activeRef.current = nextRef
      setSessionRef(nextRef)
      setStatus('ready')
      setErrorMessage(null)
      safeRelease(prevRef)
    },
    [getUiWorkspace, retainFresh],
  )

  const handleSessionSubmitted = useCallback(
    (submittedSessionId: string): void => {
      if (handedOffIdsRef.current.has(submittedSessionId)) return
      handedOffIdsRef.current.add(submittedSessionId)
      opSeqRef.current += 1

      // Acquire DSH's mainView retain FIRST via openSession so there is zero
      // retention gap when we release our spotlight reference.
      getUiWorkspace()?.openSession(submittedSessionId)
      getLayout()?.selectPanel(null)

      const prev = activeRef.current
      activeRef.current = null
      if (mountedRef.current) {
        setSessionRef(null)
        setStatus('idle')
      }
      safeRelease(prev)
      onSubmittedRef.current?.(submittedSessionId)
    },
    [getUiWorkspace, getLayout],
  )

  return {
    sessionRef,
    sessionId: sessionRef?.sessionId,
    status,
    errorMessage,
    ensureBlankSession,
    handleWorkspaceSelected,
    handleSessionSubmitted,
    releaseSession,
  }
}
