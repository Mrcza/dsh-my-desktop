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

export interface DesktopWidgetGridMetrics {
  readonly iconSize: number
  readonly cellWidth: number
  readonly cellHeight: number
  readonly colGap: number
  readonly rowGap: number
  readonly widgetPadTop: number
  readonly widgetPadBottom: number
}

/**
 * Canonical 6-column standard-icon desktop grid metrics from `tokens.css`.
 * Used as the single source of truth for gallery preview natural dimensions
 * so previews match actual desktop widget proportions 1:1.
 */
export const DESKTOP_CANONICAL_GRID_METRICS: DesktopWidgetGridMetrics = {
  iconSize: 68,
  cellWidth: 100,
  cellHeight: 112,
  colGap: 44,
  rowGap: 22,
  widgetPadTop: 6,
  widgetPadBottom: 22,
}

/**
 * Compute exact rendered desktop pixel dimensions for a widget card given
 * grid metrics and a standard `WidgetSize`, matching `.dsh-lp-grid-cell-widget`.
 */
export function computeDesktopWidgetBox(
  metrics: DesktopWidgetGridMetrics,
  size: WidgetSize,
): { readonly width: number; readonly height: number } {
  const span = WIDGET_SIZE_SPANS[size]
  const cellInsetX = (metrics.cellWidth - metrics.iconSize) / 2
  const width = Math.round(
    span.cols * metrics.cellWidth + (span.cols - 1) * metrics.colGap - 2 * cellInsetX,
  )
  const height = Math.round(
    span.rows * metrics.cellHeight +
      (span.rows - 1) * metrics.rowGap -
      metrics.widgetPadTop -
      metrics.widgetPadBottom,
  )
  return { width, height }
}

/**
 * Canonical desktop-scale pixel footprints for each standard widget size,
 * locked 1:1 with the 6-column default iPadOS grid geometry in `tokens.css`
 * (`68x218`, `212x84`, `212x218`, `356x218`, `500x218`, `500x352`) so Widget
 * Gallery previews evaluate identical container queries and aspect ratios as
 * real desktop placement.
 */
export const WIDGET_PREVIEW_NATURAL_DIMENSIONS: Readonly<
  Record<WidgetSize, { readonly width: number; readonly height: number }>
> = {
  '1x2': computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, '1x2'),
  '2x1': computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, '2x1'),
  '2x2': computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, '2x2'),
  '3x2': computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, '3x2'),
  '4x2': computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, '4x2'),
  '4x3': computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, '4x3'),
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

export type WidgetDataDisplayState = 'loading' | 'error' | 'empty' | 'ready'

export interface ResolveWidgetDataStateInput {
  readonly sessionsState?: Pick<DshSessionListState, 'phase' | 'state' | 'error'>
  readonly workspacesState?: Pick<DshWorkspaceSnapshot, 'phase' | 'state'> & {
    readonly error?: unknown
  }
  readonly hasItems: boolean
}

/**
 * Resolve the display state (`loading` / `error` / `empty` / `ready`) for
 * session- and workspace-backed widgets so loading and error states never
 * masquerade as an empty state.
 */
export function resolveWidgetDataState({
  sessionsState,
  workspacesState,
  hasItems,
}: ResolveWidgetDataStateInput): WidgetDataDisplayState {
  if (hasItems) return 'ready'
  const hasError =
    sessionsState?.phase === 'error' ||
    sessionsState?.state === 'error' ||
    (sessionsState?.error !== undefined && sessionsState.error !== null) ||
    workspacesState?.phase === 'error' ||
    workspacesState?.state === 'error' ||
    (workspacesState?.error !== undefined && workspacesState.error !== null)
  if (hasError) return 'error'

  const isLoading =
    sessionsState?.phase === 'pending' ||
    sessionsState?.state === 'loading' ||
    workspacesState?.phase === 'pending' ||
    workspacesState?.state === 'loading'
  if (isLoading) return 'loading'

  return 'empty'
}

export interface LatestLaunchHandle {
  readonly token: number
  readonly signal: AbortSignal
  isCurrent(): boolean
}

export interface LatestLaunchController {
  begin(): LatestLaunchHandle
  cancel(): void
  isCurrent(token: number): boolean
}

/**
 * Monotonic token + AbortSignal controller that prevents out-of-order async
 * workspace quick-launch completions from stealing navigation from a newer click
 * or firing after component unmount.
 */
export function createLatestLaunchController(): LatestLaunchController {
  let currentToken = 0
  let activeAbort: AbortController | null = null

  return {
    begin(): LatestLaunchHandle {
      currentToken += 1
      const token = currentToken
      if (activeAbort !== null) {
        activeAbort.abort()
      }
      const nextAbort = new AbortController()
      activeAbort = nextAbort
      return {
        token,
        signal: nextAbort.signal,
        isCurrent: () => token === currentToken && !nextAbort.signal.aborted,
      }
    },
    cancel(): void {
      currentToken += 1
      if (activeAbort !== null) {
        activeAbort.abort()
        activeAbort = null
      }
    },
    isCurrent(token: number): boolean {
      return token === currentToken
    },
  }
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
  readonly signal?: AbortSignal
  readonly isCurrent?: () => boolean
  readonly onError?: (error: unknown) => void
}

/**
 * Enter a specific workspace's blank conversation from a MyDesktop widget,
 * exit MyDesktop to the main conversation view, and expand the left sidebar
 * if it is currently collapsed.
 *
 * Honors `signal` / `isCurrent` so superseded or unmounted launches never
 * hijack navigation, and invokes `onError` when launch fails.
 */
export async function enterWorkspaceBlankSession({
  workspaceId,
  uiWorkspace,
  getLayout,
  doc = typeof document === 'undefined' ? undefined : document,
  scheduleFrame = defaultScheduleFrame,
  signal,
  isCurrent,
  onError,
}: EnterWorkspaceBlankSessionOptions): Promise<boolean> {
  const shouldProceed = (): boolean => !signal?.aborted && (isCurrent ? isCurrent() : true)

  if (!uiWorkspace) {
    if (shouldProceed()) {
      onError?.(new Error('Workspace service unavailable'))
    }
    return false
  }
  if (!shouldProceed()) return false

  const leaveDesktopAndExpandSidebar = (): void => {
    if (!shouldProceed()) return
    getLayout?.()?.selectPanel(null)
    expandSidebarIfCollapsed(getLayout, doc, scheduleFrame)
  }

  let lastError: unknown

  // Prefer `connectWorkspace` + `openSession` so clicking a workspace ALWAYS
  // enters that workspace's blank conversation (reusing or creating one)
  // rather than reopening an older non-blank session.
  if (typeof uiWorkspace.connectWorkspace === 'function') {
    try {
      const blankSessionId = await uiWorkspace.connectWorkspace(workspaceId)
      if (!shouldProceed()) return false
      if (blankSessionId) {
        uiWorkspace.openSession(blankSessionId)
      }
      leaveDesktopAndExpandSidebar()
      return true
    } catch (error: unknown) {
      lastError = error
      if (!shouldProceed()) return false
      // Fall through to legacy workspace-open methods if connectWorkspace fails.
    }
  }

  if (typeof uiWorkspace.openWorkspace === 'function') {
    try {
      let left = false
      await uiWorkspace.openWorkspace(workspaceId, () => {
        if (left || !shouldProceed()) return
        left = true
        leaveDesktopAndExpandSidebar()
      })
      if (!shouldProceed()) return false
      if (!left) {
        left = true
        leaveDesktopAndExpandSidebar()
      }
      return true
    } catch (error: unknown) {
      lastError = error
      if (!shouldProceed()) return false
      onError?.(lastError)
      return false
    }
  }

  if (typeof uiWorkspace.startSession === 'function') {
    try {
      uiWorkspace.startSession(workspaceId)
      if (!shouldProceed()) return false
      leaveDesktopAndExpandSidebar()
      return true
    } catch (error: unknown) {
      lastError = error
    }
  }

  if (shouldProceed()) {
    onError?.(lastError ?? new Error('Failed to open workspace'))
  }
  return false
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

const VALID_REACT_COMPONENT_SYMBOLS: ReadonlySet<symbol> = new Set([
  Symbol.for('react.memo'),
  Symbol.for('react.forward_ref'),
  Symbol.for('react.lazy'),
  Symbol.for('react.provider'),
  Symbol.for('react.context'),
  Symbol.for('react.consumer'),
])

/**
 * Returns true when `value` is a valid React component type that can be passed
 * to `React.createElement` (function/class components as well as exotic
 * wrappers like `React.memo`, `React.forwardRef`, and `React.lazy`).
 */
export function isValidReactElementType(value: unknown): boolean {
  if (typeof value === 'function') return true
  if (typeof value === 'object' && value !== null) {
    const marker = (value as { readonly $$typeof?: unknown }).$$typeof
    return typeof marker === 'symbol' && VALID_REACT_COMPONENT_SYMBOLS.has(marker)
  }
  return false
}

const NON_FORWARDABLE_SLOT_PROP_KEYS: ReadonlySet<string> = new Set([
  't',
  'renderSlot',
  'SessionProvider',
  'children',
  'key',
  'ref',
])

/**
 * Extract host-injected slot props that are safe to forward when directly
 * retrying an abdicated widget entry, preserving both known standard hooks and
 * any additional host-provided props while stripping parent-only keys.
 */
export function extractForwardableSlotProps(
  slotProps: Readonly<Record<string, unknown>> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!slotProps) return out
  for (const [key, value] of Object.entries(slotProps)) {
    if (NON_FORWARDABLE_SLOT_PROP_KEYS.has(key)) continue
    if (value === undefined) continue
    out[key] = value
  }
  return out
}

export type AbdicatedRetryStrategy = 'render-slot' | 'direct-component' | 'degraded-reload' | 'missing'

export interface ResolveAbdicatedRetryStrategyInput {
  readonly isAbdicated: boolean
  readonly directRetryMode: boolean
  readonly component: unknown
  readonly hasRenderSlot: boolean
}

/**
 * Decide how `WidgetCard` should render a widget body so retrying an abdicated
 * entry supports `React.memo`/`forwardRef` components and degrades explicitly
 * with a reload affordance instead of falling back to a blank abdicated slot.
 */
export function resolveAbdicatedRetryStrategy({
  isAbdicated,
  directRetryMode,
  component,
  hasRenderSlot,
}: ResolveAbdicatedRetryStrategyInput): AbdicatedRetryStrategy {
  if (directRetryMode) {
    if (isValidReactElementType(component)) return 'direct-component'
    return isAbdicated ? 'degraded-reload' : hasRenderSlot ? 'render-slot' : 'missing'
  }
  if (hasRenderSlot) return 'render-slot'
  if (isValidReactElementType(component)) return 'direct-component'
  return isAbdicated ? 'degraded-reload' : 'missing'
}
