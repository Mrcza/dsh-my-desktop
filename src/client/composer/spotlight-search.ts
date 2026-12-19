/**
 * Pure fuzzy search & ranking engine for MyDesktop's Spotlight 2-in-1 Quick Search.
 *
 * Matches installed plugins/apps, recent sessions, and workspaces with:
 * - Exact / prefix / word-boundary / multi-token / ordered subsequence scoring
 * - Localized default-workspace names & custom icon title overrides
 * - Curated "Quick Jump" defaults when the search query is empty
 *
 * Kept JSX- and DOM-free so native Node `--test` can verify every matching and
 * ranking rule directly.
 */
import type { DiscoveredApp, IconOverridesMap } from '../../shared/types.ts'
import { resolveIconDisplayTitle } from '../../shared/icon-palette.ts'
import { resolveWorkspaceDisplayTitle } from '../../shared/workspace-name.ts'
import type {
  DshSessionListState,
  DshWorkspaceSnapshot,
} from '../dsh-types.ts'

export type SpotlightSearchKind = 'app' | 'session' | 'workspace'

export interface SpotlightSearchItem {
  readonly id: string
  readonly kind: SpotlightSearchKind
  readonly title: string
  readonly subtitle?: string
  readonly running?: boolean
  readonly score: number
  /** Backing payload for direct launch on Enter / click. */
  readonly app?: DiscoveredApp
  readonly sessionId?: string
  readonly workspaceId?: string
}

export interface SpotlightSearchInput {
  readonly query: string
  readonly apps: readonly DiscoveredApp[]
  readonly iconOverrides?: IconOverridesMap
  readonly sessions?: DshSessionListState
  readonly workspaces?: DshWorkspaceSnapshot
  readonly localeId?: string
  readonly untitledSessionLabel?: string
  readonly localizedDefaultWorkspaceName?: string
  readonly maxResults?: number
}

function basenameOfPath(path: string): string {
  const trimmed = path.replace(/[/\\]+$/u, '')
  if (trimmed.length === 0) return path
  const parts = trimmed.split(/[/\\]/u)
  return parts[parts.length - 1] || trimmed
}

function normalizeForMatch(value: string): string {
  return value.trim().toLowerCase()
}

/**
 * Score a single normalized query token against a normalized candidate string.
 * Returns `0` when no match exists; higher scores indicate stronger matches.
 */
export function scoreFuzzyToken(candidateRaw: string, tokenRaw: string): number {
  const candidate = normalizeForMatch(candidateRaw)
  const token = normalizeForMatch(tokenRaw)
  if (token.length === 0 || candidate.length === 0) return 0

  if (candidate === token) return 120
  if (candidate.startsWith(token)) return 100 - Math.min(18, candidate.length - token.length)

  const idx = candidate.indexOf(token)
  if (idx >= 0) {
    const prevChar = idx > 0 ? candidate[idx - 1] : ''
    const atBoundary = prevChar === ' ' || prevChar === '-' || prevChar === '_' || prevChar === '/' || prevChar === '.' || prevChar === ':'
    return (atBoundary ? 86 : 72) - Math.min(20, idx)
  }

  // Ordered subsequence fuzzy match (e.g., "dmd" -> "dsh-my-desktop").
  let ti = 0
  let consecutive = 0
  let maxConsecutive = 0
  let boundaryHits = 0
  let firstMatchIdx = -1
  for (let ci = 0; ci < candidate.length && ti < token.length; ci += 1) {
    if (candidate[ci] === token[ti]) {
      if (firstMatchIdx < 0) firstMatchIdx = ci
      const prevChar = ci > 0 ? candidate[ci - 1] : ''
      if (ci === 0 || prevChar === ' ' || prevChar === '-' || prevChar === '_' || prevChar === '/' || prevChar === '.') {
        boundaryHits += 1
      }
      consecutive += 1
      if (consecutive > maxConsecutive) maxConsecutive = consecutive
      ti += 1
    } else {
      consecutive = 0
    }
  }

  if (ti !== token.length) return 0

  const compactness = Math.max(0, 18 - Math.floor((candidate.length - token.length) / 3))
  return 34 + boundaryHits * 7 + maxConsecutive * 4 + compactness - Math.min(10, Math.max(0, firstMatchIdx))
}

/**
 * Score a multi-token query against primary and secondary text fields.
 * Every whitespace-separated token must match at least one field.
 */
export function scoreFuzzyFields(
  query: string,
  primary: string,
  secondaries: readonly (string | undefined)[] = [],
): number {
  const tokens = normalizeForMatch(query)
    .split(/\s+/u)
    .filter((token) => token.length > 0)
  if (tokens.length === 0) return 0

  let total = 0
  for (const token of tokens) {
    let best = scoreFuzzyToken(primary, token)
    for (const sec of secondaries) {
      if (!sec) continue
      const secScore = Math.round(scoreFuzzyToken(sec, token) * 0.65)
      if (secScore > best) best = secScore
    }
    if (best <= 0) return 0
    total += best
  }
  return Math.round(total / tokens.length)
}

/**
 * Search and rank installed plugins/apps, recent sessions, and workspaces
 * for Spotlight Quick Search.
 */
export function searchSpotlightItems({
  query,
  apps,
  iconOverrides = {},
  sessions,
  workspaces,
  localeId,
  untitledSessionLabel = 'Untitled session',
  localizedDefaultWorkspaceName,
  maxResults = 12,
}: SpotlightSearchInput): readonly SpotlightSearchItem[] {
  const trimmedQuery = query.trim()
  const archivedSet = new Set(workspaces?.archivedSessionIds ?? [])
  const wsItems = workspaces?.items ?? []

  // Map sessionId -> workspace title for crisp session subtitles.
  const wsTitleById = new Map<string, string>()
  const wsTitleBySessionId = new Map<string, string>()
  for (const ws of wsItems) {
    const title = resolveWorkspaceDisplayTitle(
      ws.title,
      basenameOfPath(ws.path),
      localeId,
      localizedDefaultWorkspaceName,
    )
    wsTitleById.set(ws.workspaceId, title)
    for (const sid of ws.sessionIds) {
      wsTitleBySessionId.set(sid, title)
    }
  }

  // Empty query: show curated "Quick Jump" mix (workspaces, recent sessions, apps).
  if (trimmedQuery.length === 0) {
    const results: SpotlightSearchItem[] = []

    // Top 3 recent workspaces
    const sortedWorkspaces = [...wsItems].sort((a, b) => {
      const aTime = Date.parse(a.updatedAt || a.createdAt) || 0
      const bTime = Date.parse(b.updatedAt || b.createdAt) || 0
      return bTime - aTime
    })
    for (const ws of sortedWorkspaces.slice(0, 3)) {
      const title = wsTitleById.get(ws.workspaceId) ?? ws.title
      results.push({
        id: `workspace:${ws.workspaceId}`,
        kind: 'workspace',
        title,
        subtitle: ws.path,
        score: 90,
        workspaceId: ws.workspaceId,
      })
    }

    // Top 4 recent non-blank sessions
    const sessionSummaries = (sessions?.ids ?? [])
      .filter((id) => !archivedSet.has(id))
      .map((id) => sessions?.byId[id])
      .filter(
        (s): s is NonNullable<typeof s> =>
          s !== undefined && !s.blank && s.parentId === undefined,
      )
      .sort((a, b) => {
        if (a.running !== b.running) return a.running ? -1 : 1
        return b.updatedAt - a.updatedAt
      })

    for (const session of sessionSummaries.slice(0, 4)) {
      const title = session.title?.trim() || session.displayTitle?.trim() || untitledSessionLabel
      const subtitle = wsTitleBySessionId.get(session.id) ?? session.cwd
      results.push({
        id: `session:${session.id}`,
        kind: 'session',
        title,
        ...(subtitle ? { subtitle } : {}),
        running: session.running,
        score: session.running ? 95 : 80,
        sessionId: session.id,
      })
    }

    // Top 5 enabled apps
    const enabledApps = apps
      .filter((app) => app.enabled)
      .sort((a, b) => {
        if (a.defaultVisible !== b.defaultVisible) return a.defaultVisible ? -1 : 1
        return a.order - b.order
      })

    for (const app of enabledApps.slice(0, 5)) {
      const title = resolveIconDisplayTitle(app.itemId, app.title, iconOverrides)
      const subtitle = app.description || app.packageName
      results.push({
        id: app.itemId.startsWith('app:') ? app.itemId : `app:${app.itemId}`,
        kind: 'app',
        title,
        ...(subtitle ? { subtitle } : {}),
        score: 70,
        app,
      })
    }

    return results.slice(0, maxResults)
  }

  const scored: SpotlightSearchItem[] = []

  // 1. Installed plugins / apps
  for (const app of apps) {
    if (!app.enabled) continue
    const title = resolveIconDisplayTitle(app.itemId, app.title, iconOverrides)
    const baseScore = scoreFuzzyFields(trimmedQuery, title, [
      app.title !== title ? app.title : undefined,
      app.packageName,
      app.panelId,
      app.description,
    ])
    if (baseScore > 0) {
      const boost = app.defaultVisible ? 6 : 0
      const subtitle = app.description || app.packageName
      scored.push({
        id: app.itemId.startsWith('app:') ? app.itemId : `app:${app.itemId}`,
        kind: 'app',
        title,
        ...(subtitle ? { subtitle } : {}),
        score: baseScore + boost,
        app,
      })
    }
  }

  // 2. Workspaces
  for (const ws of wsItems) {
    const title = wsTitleById.get(ws.workspaceId) ?? ws.title
    const baseScore = scoreFuzzyFields(trimmedQuery, title, [ws.title, ws.path, basenameOfPath(ws.path)])
    if (baseScore > 0) {
      scored.push({
        id: `workspace:${ws.workspaceId}`,
        kind: 'workspace',
        title,
        subtitle: ws.path,
        score: baseScore + 4,
        workspaceId: ws.workspaceId,
      })
    }
  }

  // 3. Recent sessions
  for (const id of sessions?.ids ?? []) {
    if (archivedSet.has(id)) continue
    const summary = sessions?.byId[id]
    if (summary === undefined || summary.blank || summary.parentId !== undefined) continue
    const title = summary.title?.trim() || summary.displayTitle?.trim() || untitledSessionLabel
    const wsTitle = wsTitleBySessionId.get(summary.id)
    const baseScore = scoreFuzzyFields(trimmedQuery, title, [wsTitle, summary.cwd])
    if (baseScore > 0) {
      const subtitle = wsTitle ?? summary.cwd
      scored.push({
        id: `session:${summary.id}`,
        kind: 'session',
        title,
        ...(subtitle ? { subtitle } : {}),
        running: summary.running,
        score: baseScore + (summary.running ? 5 : 0),
        sessionId: summary.id,
      })
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (a.kind !== b.kind) {
      const order: Record<SpotlightSearchKind, number> = { app: 0, workspace: 1, session: 2 }
      return order[a.kind] - order[b.kind]
    }
    return a.title.localeCompare(b.title)
  })

  return scored.slice(0, maxResults)
}
