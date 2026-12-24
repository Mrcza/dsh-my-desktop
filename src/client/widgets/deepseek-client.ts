/**
 * Browser-side helper for `/api/my-desktop/deepseek-balance` and lightweight
 * pub/sub notifying mounted `DeepSeekBalanceWidget` instances whenever the
 * user updates, clears, tests, or resets their key/daily ledger in Settings.
 */
import {
  DEEPSEEK_BALANCE_API_PATH,
  type DeepSeekBalanceSnapshot,
} from '../../shared/types.ts'

export type DeepSeekActionKind = 'reset-today'

export interface DeepSeekActionResponse {
  readonly ok: boolean
  readonly snapshot?: DeepSeekBalanceSnapshot
  readonly error?: string
}

type BalanceListener = (snapshot?: DeepSeekBalanceSnapshot) => void

const listeners = new Set<BalanceListener>()

/** Notify all mounted DeepSeek widgets that daily spend state changed. */
export function notifyDeepSeekBalanceChanged(snapshot?: DeepSeekBalanceSnapshot): void {
  for (const listener of [...listeners]) {
    try {
      listener(snapshot)
    } catch {
      // Never allow a single subscriber failure to break callers.
    }
  }
}

/** Subscribe to instant DeepSeek balance updates emitted across widget cards. */
export function subscribeDeepSeekBalanceChanged(listener: BalanceListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Fetch the current DeepSeek balance snapshot (or local status-only record) from the Host proxy. */
export async function fetchDeepSeekBalance(options: {
  readonly force?: boolean
  readonly statusOnly?: boolean
  readonly signal?: AbortSignal
} = {}): Promise<DeepSeekBalanceSnapshot> {
  const params = new URLSearchParams()
  if (options.statusOnly) params.set('status', '1')
  else if (options.force) params.set('force', '1')
  const query = params.toString()
  const url = query.length > 0 ? `${DEEPSEEK_BALANCE_API_PATH}?${query}` : DEEPSEEK_BALANCE_API_PATH

  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: options.signal,
  })
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`)
  }
  return (await res.json()) as DeepSeekBalanceSnapshot
}

/** Invoke a safe Host ledger action (currently only `reset-today`). */
export async function postDeepSeekAction(
  action: DeepSeekActionKind,
  signal?: AbortSignal,
): Promise<DeepSeekActionResponse> {
  const url = `${DEEPSEEK_BALANCE_API_PATH}?action=${encodeURIComponent(action)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    signal,
  })
  const payload = (await res.json().catch(() => null)) as DeepSeekActionResponse | null
  if (!res.ok || !payload) {
    return {
      ok: false,
      error: payload?.error ?? `HTTP ${res.status}`,
    }
  }
  return payload
}
