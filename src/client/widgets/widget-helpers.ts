/**
 * Pure, JSX-free helpers for Phase 4A widget preview geometry, Clock dial
 * styles/timers/hand angles, and Recent Sessions relative-time formatting.
 *
 * Kept free of React/JSX so native Node `--test` can import and verify every
 * calculation directly without transpilation.
 */
import {
  WIDGET_SIZE_SPANS,
  type ClockStyle,
  type WidgetConfigMap,
  type WidgetSize,
} from '../../shared/types.ts'
import { resolveWorkspaceDisplayTitle } from '../../shared/workspace-name.ts'
import type {
  DshLayoutService,
  DshSessionListState,
  DshSessionPendingInteraction,
  DshSessionStatusSnapshot,
  DshUiWorkspaceService,
  DshWorkspaceSnapshot,
} from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'

export type ClockLayoutVariant = '1x2' | '2x1' | '2x2'

export interface WidgetPreviewGeometry {
  readonly cols: number
  readonly rows: number
  readonly naturalWidth: number
  readonly naturalHeight: number
  readonly scale: number
  readonly scaledWidth: number
  readonly scaledHeight: number
}

export interface AnalogClockAngles {
  /** Continuous hour hand rotation in degrees (`0..360`). */
  readonly hourDeg: number
  /** Continuous minute hand rotation in degrees (`0..360`). */
  readonly minuteDeg: number
  /** Second hand rotation in degrees (`0..360`). */
  readonly secondDeg: number
}

/**
 * Canonical desktop-scale pixel footprints for each standard widget size,
 * closely matching the 5/6-column iPadOS grid proportions in `tokens.css`
 * while preserving crisp typography in compact strips (`1x2` / `2x1`).
 */
export const WIDGET_PREVIEW_NATURAL_DIMENSIONS: Readonly<
  Record<WidgetSize, { readonly width: number; readonly height: number }>
> = {
  '1x2': { width: 114, height: 218 },
  '2x1': { width: 244, height: 102 },
  '2x2': { width: 218, height: 218 },
  '3x2': { width: 356, height: 218 },
  '4x2': { width: 500, height: 218 },
  '4x3': { width: 500, height: 352 },
}

/**
 * Compute proportional scaling geometry to fit a live widget preview cleanly
 * inside the Widget Gallery stage without clipping or upscaling past 1:1.
 */
export function computeWidgetPreviewGeometry(
  size: WidgetSize,
  maxWidth: number = 368,
  maxHeight: number = 176,
): WidgetPreviewGeometry {
  const span = WIDGET_SIZE_SPANS[size]
  const natural = WIDGET_PREVIEW_NATURAL_DIMENSIONS[size]
  const safeMaxW = Math.max(64, Number.isFinite(maxWidth) ? maxWidth : 368)
  const safeMaxH = Math.max(64, Number.isFinite(maxHeight) ? maxHeight : 176)
  const scale = Math.min(1, safeMaxW / natural.width, safeMaxH / natural.height)
  return {
    cols: span.cols,
    rows: span.rows,
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    scale,
    scaledWidth: Math.round(natural.width * scale),
    scaledHeight: Math.round(natural.height * scale),
  }
}

/** Resolve the active Clock widget dial style from per-instance `config`. */
export function resolveClockStyle(config: WidgetConfigMap | undefined): ClockStyle {
  return config?.clockStyle === 'analog' ? 'analog' : 'digital'
}

/** Resolve the effective Clock layout variant (`1x2`, `2x1`, or `2x2`). */
export function resolveClockLayoutVariant(
  size: WidgetSize,
  cols: number,
  rows: number,
): ClockLayoutVariant {
  if (cols === 1 && rows >= 2) return '1x2'
  if (rows === 1) return '2x1'
  if (size === '1x2') return '1x2'
  if (size === '2x1') return '2x1'
  return '2x2'
}

/**
 * Determine whether the Clock widget displays live seconds and therefore needs
 * a 1-second interval. Compact digital modes (`1x2` / `2x1`) omit seconds and
 * use a minute-aligned `setTimeout` instead to avoid idle re-renders.
 */
export function shouldClockTickEverySecond(
  style: ClockStyle,
  layoutVariant: ClockLayoutVariant,
): boolean {
  if (style === 'analog') return true
  return layoutVariant === '2x2'
}

/**
 * Compute milliseconds remaining until the next exact minute boundary,
 * clamped to `[50, 60000]` for safe `setTimeout` scheduling.
 */
export function computeMsUntilNextMinute(date: Date): number {
  const elapsedInMinuteMs = date.getSeconds() * 1000 + date.getMilliseconds()
  const remaining = 60_000 - elapsedInMinuteMs
  if (!Number.isFinite(remaining)) return 60_000
  return Math.max(50, Math.min(60_000, remaining))
}

/**
 * Compute smooth continuous hand rotation angles (in degrees, 0° = 12 o'clock)
 * for the Apple classic Analog Clock SVG dial.
 */
export function computeAnalogHandAngles(date: Date): AnalogClockAngles {
  const hours = date.getHours() % 12
  const minutes = date.getMinutes()
  const seconds = date.getSeconds()
  return {
    hourDeg: hours * 30 + minutes * 0.5 + seconds / 120,
    minuteDeg: minutes * 6 + seconds * 0.1,
    secondDeg: seconds * 6,
  }
}

/**
 * Format a localized relative timestamp ("Just now", "3m ago", "2h ago", "1d ago")
 * against an explicit `nowMs` reference clock so 60-second refresh ticks stay pure.
 */
export function formatRelativeSessionTime(
  updatedAt: number,
  nowMs: number,
  t: MyDesktopTranslateFn,
): string {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return ''
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAt) / 1000))
  if (diffSec < 60) return t('widget.recent.justNow')
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return t('widget.recent.minutesAgo', { n: diffMin })
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return t('widget.recent.hoursAgo', { n: diffHr })
  const diffDay = Math.floor(diffHr / 24)
  return t('widget.recent.daysAgo', { n: diffDay })
}

function defaultScheduleFrame(callback: () => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(callback)
    return () => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id)
    }
  }
  const timer = setTimeout(callback, 0)
  return () => {
    clearTimeout(timer)
  }
}

/**
 * Check whether DSH's `AppFrame` currently reports the left sidebar as collapsed.
 */
export function isHostSidebarCollapsed(
  doc: Pick<Document, 'querySelector'> | undefined = typeof document === 'undefined'
    ? undefined
    : document,
): boolean {
  if (!doc) return false
  const host = doc.querySelector('[data-sidebar-collapsed]')
  if (host === null) return false
  return host.getAttribute('data-sidebar-collapsed') !== 'false'
}

/**
 * Expand DSH's left sidebar on the next frame if it is currently collapsed.
 * Deferring by 1 frame lets React commit `selectPanel(null)` first (important
 * in narrow/drawer mode where `selectPanel` closes the drawer before we toggle).
 */
export function expandSidebarIfCollapsed(
  getLayout: (() => Pick<DshLayoutService, 'toggleSidebar'> | undefined) | undefined,
  doc: Pick<Document, 'querySelector'> | undefined = typeof document === 'undefined'
    ? undefined
    : document,
  scheduleFrame: (callback: () => void) => () => void = defaultScheduleFrame,
): void {
  if (!getLayout) return
  scheduleFrame(() => {
    if (!isHostSidebarCollapsed(doc)) return
    getLayout()?.toggleSidebar()
  })
}

export interface EnterWorkspaceBlankSessionOptions {
  readonly workspaceId: string
  readonly uiWorkspace?: Pick<
    DshUiWorkspaceService,
    'connectWorkspace' | 'openWorkspace' | 'openSession' | 'startSession'
  >
  readonly getLayout?: () => Pick<DshLayoutService, 'selectPanel' | 'toggleSidebar'> | undefined
  readonly doc?: Pick<Document, 'querySelector'>
  readonly scheduleFrame?: (callback: () => void) => () => void
}

/**
 * Enter a specific workspace's blank conversation from a MyDesktop widget,
 * exit MyDesktop to the main conversation view, and expand the left sidebar
 * if it is currently collapsed.
 */
export async function enterWorkspaceBlankSession({
  workspaceId,
  uiWorkspace,
  getLayout,
  doc = typeof document === 'undefined' ? undefined : document,
  scheduleFrame = defaultScheduleFrame,
}: EnterWorkspaceBlankSessionOptions): Promise<void> {
  if (!uiWorkspace) return

  const leaveDesktopAndExpandSidebar = (): void => {
    getLayout?.()?.selectPanel(null)
    expandSidebarIfCollapsed(getLayout, doc, scheduleFrame)
  }

  // Prefer `connectWorkspace` + `openSession` so clicking a workspace ALWAYS
  // enters that workspace's blank conversation (reusing or creating one)
  // rather than reopening an older non-blank session.
  if (typeof uiWorkspace.connectWorkspace === 'function') {
    try {
      const blankSessionId = await uiWorkspace.connectWorkspace(workspaceId)
      if (blankSessionId) {
        uiWorkspace.openSession(blankSessionId)
      }
      leaveDesktopAndExpandSidebar()
      return
    } catch {
      // Fall through to legacy workspace-open methods if connectWorkspace fails.
    }
  }

  if (typeof uiWorkspace.openWorkspace === 'function') {
    try {
      let left = false
      await uiWorkspace.openWorkspace(workspaceId, () => {
        if (left) return
        left = true
        leaveDesktopAndExpandSidebar()
      })
      if (!left) {
        left = true
        leaveDesktopAndExpandSidebar()
      }
      return
    } catch {
      return
    }
  }

  uiWorkspace.startSession(workspaceId)
  leaveDesktopAndExpandSidebar()
}

export interface EnterSessionWithSidebarOptions {
  readonly sessionId: string
  readonly uiWorkspace?: Pick<DshUiWorkspaceService, 'openSession'>
  readonly getLayout?: () => Pick<DshLayoutService, 'selectPanel' | 'toggleSidebar'> | undefined
  readonly doc?: Pick<Document, 'querySelector'>
  readonly scheduleFrame?: (callback: () => void) => () => void
}

/**
 * Open an existing conversation session, exit MyDesktop to the main
 * conversation view, and expand the left sidebar if it is currently collapsed.
 */
export function enterSessionWithSidebar({
  sessionId,
  uiWorkspace,
  getLayout,
  doc = typeof document === 'undefined' ? undefined : document,
  scheduleFrame = defaultScheduleFrame,
}: EnterSessionWithSidebarOptions): void {
  if (!uiWorkspace) return
  uiWorkspace.openSession(sessionId)
  getLayout?.()?.selectPanel(null)
  expandSidebarIfCollapsed(getLayout, doc, scheduleFrame)
}

/**
 * Returns true when `itemId` belongs to the Widget Gallery live preview stage
 * (`preview:<widgetId>`).
 */
export function isPreviewWidgetInstance(itemId: string | undefined): boolean {
  return typeof itemId === 'string' && itemId.startsWith('preview:')
}

export interface PendingApprovalRow {
  readonly id: string
  readonly title: string
  readonly workspaceLabel: string | undefined
  readonly updatedAt: number
  readonly toolName: string | undefined
}

export interface PendingApprovalSelection {
  readonly totalCount: number
  readonly items: readonly PendingApprovalRow[]
}

export interface SelectPendingApprovalSessionsOptions {
  readonly sessionsState: DshSessionListState
  readonly sessionStatus: DshSessionStatusSnapshot
  readonly workspacesState: DshWorkspaceSnapshot
  readonly localeId: string
  readonly untitledLabel: string
  readonly localizedDefaultWorkspaceName?: string
  readonly limit: number
}

function basenameOfPath(path: string | undefined): string | undefined {
  if (!path) return undefined
  const trimmed = path.replace(/[/\\]+$/u, '')
  if (trimmed.length === 0) return path
  const parts = trimmed.split(/[/\\]/u)
  const last = parts[parts.length - 1]
  return last && last.length > 0 ? last : trimmed
}

/**
 * Returns true when a session's pending interaction requires user approval:
 * - standard tool approvals (`kind === 'approval'`)
 * - plan review approvals (`kind === 'plan-review'`)
 * - question-channel approval prompts such as CUA application access
 *   (`kind === 'question'` with `questions[].intent.kind === 'approval'`)
 */
export function isApprovalPendingInteraction(
  pending: DshSessionPendingInteraction | undefined,
): boolean {
  if (!pending) return false
  if (pending.kind === 'approval' || pending.kind === 'plan-review') return true
  if (pending.kind === 'question' && Array.isArray(pending.questions)) {
    return pending.questions.some((q) => q?.intent?.kind === 'approval')
  }
  return false
}

/**
 * Project all non-archived sessions currently waiting for user approval
 * sorted by most recent activity.
 */
export function selectPendingApprovalSessions({
  sessionsState,
  sessionStatus,
  workspacesState,
  localeId,
  untitledLabel,
  localizedDefaultWorkspaceName,
  limit,
}: SelectPendingApprovalSessionsOptions): PendingApprovalSelection {
  if (!sessionStatus || typeof sessionStatus.entries !== 'function') {
    return { totalCount: 0, items: [] }
  }

  const archivedSet = new Set(workspacesState?.archivedSessionIds ?? [])
  const workspaceBySessionId = new Map<string, string>()
  for (const ws of workspacesState?.items ?? []) {
    const fallbackName = basenameOfPath(ws.path) ?? ws.path
    const label = resolveWorkspaceDisplayTitle(
      ws.title,
      fallbackName,
      localeId,
      localizedDefaultWorkspaceName,
    )
    for (const sid of ws.sessionIds ?? []) {
      workspaceBySessionId.set(sid, label)
    }
  }

  const byId = sessionsState?.byId ?? {}
  const rows: PendingApprovalRow[] = []
  for (const [sessionId, status] of sessionStatus.entries()) {
    const pending = status?.pendingInteraction
    if (!isApprovalPendingInteraction(pending)) continue
    if (archivedSet.has(sessionId)) continue

    const summary = byId[sessionId]
    const cwdBase = basenameOfPath(summary?.cwd)
    const fallbackWorkspaceLabel = cwdBase
      ? resolveWorkspaceDisplayTitle(undefined, cwdBase, localeId, localizedDefaultWorkspaceName)
      : undefined

    rows.push({
      id: sessionId,
      title: summary?.title?.trim() || summary?.displayTitle?.trim() || untitledLabel,
      workspaceLabel: workspaceBySessionId.get(sessionId) ?? fallbackWorkspaceLabel,
      updatedAt: summary?.updatedAt ?? 0,
      toolName: typeof pending?.toolName === 'string' && pending.toolName.trim().length > 0
        ? pending.toolName.trim()
        : undefined,
    })
  }

  rows.sort((a, b) => {
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt
    return a.id.localeCompare(b.id)
  })

  const safeLimit = Math.max(1, limit)
  return {
    totalCount: rows.length,
    items: rows.slice(0, safeLimit),
  }
}
