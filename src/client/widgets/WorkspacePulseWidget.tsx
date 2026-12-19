/**
 * Built-in boutique Workspace Pulse dashboard widget (`my-desktop:workspace-pulse`).
 *
 * Covers `2x1`, `2x2`, `3x2`, `4x2`, and `4x3` (exercising the full large-dashboard
 * grid size!) showing active workspaces, live running session count, installed
 * plugin/app count, quick-launch workspace pills, and a New Chat CTA.
 */
import React, { useMemo, useSyncExternalStore } from 'react'
import type { MyDesktopWidgetMeta, MyDesktopWidgetOwnerProps } from '../../shared/types.ts'
import type {
  DshGlobalStandardProps,
  DshLayoutService,
  DshLocaleService,
  DshSessionListState,
  DshUiWorkspaceService,
  DshWorkspaceSnapshot,
  TranslateFn,
} from '../dsh-types.ts'
import { useMyDesktopLocale, type MyDesktopTranslateFn } from '../i18n/index.ts'
import { resolveWorkspaceDisplayTitle } from '../../shared/workspace-name.ts'
import { enterSessionWithSidebar, enterWorkspaceBlankSession } from './widget-helpers.ts'

export const WORKSPACE_PULSE_WIDGET_ID = 'my-desktop:workspace-pulse' as const

export interface BuiltinWorkspacePulseWidgetProps
  extends MyDesktopWidgetOwnerProps,
    DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly localeService?: DshLocaleService
  readonly getUiWorkspace?: () => DshUiWorkspaceService | undefined
  readonly getLayout?: () => DshLayoutService | undefined
  readonly getInstalledAppCount?: () => number
  readonly subscribeInstalledAppCount?: (listener: () => void) => () => void
  readonly onStartNewChat?: () => void
}

interface WorkspaceQuickItem {
  readonly workspaceId: string
  readonly title: string
  readonly sessionCount: number
  readonly runningCount: number
  readonly latestUpdatedAt: number
}

const EMPTY_SESSIONS: DshSessionListState = { ids: [], byId: {}, phase: 'pending' }
const EMPTY_WORKSPACES: DshWorkspaceSnapshot = {
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: 'idle',
  phase: 'pending',
}
const NOOP_SUBSCRIBE = (): (() => void) => () => {}
const ZERO_APP_COUNT = (): number => 0

function basenameOfPath(path: string): string {
  const trimmed = path.replace(/[/\\]+$/u, '')
  if (trimmed.length === 0) return path
  const parts = trimmed.split(/[/\\]/u)
  return parts[parts.length - 1] || trimmed
}

/**
 * Create the metadata registration object for `my-desktop:workspace-pulse`.
 */
export function createWorkspacePulseWidgetMeta(t: MyDesktopTranslateFn): MyDesktopWidgetMeta {
  return {
    id: WORKSPACE_PULSE_WIDGET_ID,
    pluginName: '@local/dsh-my-desktop',
    title: () => t('widget.pulse.title'),
    description: () => t('widget.pulse.description'),
    sizes: ['2x1', '2x2', '3x2', '4x2', '4x3'],
    defaultSize: '4x2',
  }
}

function useFallbackSessions<T>(selector: (state: DshSessionListState) => T): T {
  return selector(EMPTY_SESSIONS)
}

function useFallbackWorkspaces<T>(selector: (state: DshWorkspaceSnapshot) => T): T {
  return selector(EMPTY_WORKSPACES)
}

/**
 * Adaptive Workspace & App overview dashboard widget exercising up to `4x3`.
 */
export function WorkspacePulseWidget({
  cols,
  rows,
  colorScheme,
  useSessions,
  useWorkspaces,
  t: slotT,
  localeService,
  getUiWorkspace,
  getLayout,
  getInstalledAppCount,
  subscribeInstalledAppCount,
  onStartNewChat,
}: BuiltinWorkspacePulseWidgetProps): React.ReactElement {
  const { t, localeId } = useMyDesktopLocale(localeService, slotT)
  const useSessionsHook = useSessions ?? useFallbackSessions
  const useWorkspacesHook = useWorkspaces ?? useFallbackWorkspaces
  const sessionsState = useSessionsHook((s) => s)
  const workspacesState = useWorkspacesHook((s) => s)
  const installedAppCount = useSyncExternalStore(
    subscribeInstalledAppCount ?? NOOP_SUBSCRIBE,
    getInstalledAppCount ?? ZERO_APP_COUNT,
    getInstalledAppCount ?? ZERO_APP_COUNT,
  )
  // DSH's common locale namespace owns `workspace.defaultName`; slotT falls
  // back to it automatically. Keep the widget's own locale table as fallback
  // for hosts/tests that do not provide the common namespace.
  const localizedDefaultWorkspaceName = useMemo((): string | undefined => {
    if (!slotT) return undefined
    try {
      const value = slotT('workspace.defaultName')
      return value && value !== 'workspace.defaultName' ? value : undefined
    } catch (_err: unknown) {
      return undefined
    }
  }, [slotT, localeId])

  const metrics = useMemo(() => {
    const archivedSet = new Set(workspacesState.archivedSessionIds)
    let activeSessions = 0
    let runningSessions = 0
    const liveActivity: {
      readonly id: string
      readonly title: string
      readonly running: boolean
      readonly updatedAt: number
    }[] = []

    for (const id of sessionsState.ids) {
      if (archivedSet.has(id)) continue
      const summary = sessionsState.byId[id]
      if (summary === undefined || summary.blank || summary.parentId !== undefined) continue
      activeSessions += 1
      if (summary.running) runningSessions += 1
      liveActivity.push({
        id: summary.id,
        title: summary.title?.trim() || summary.displayTitle?.trim() || t('widget.recent.untitled'),
        running: summary.running,
        updatedAt: summary.updatedAt,
      })
    }

    liveActivity.sort((a, b) => {
      if (a.running !== b.running) return a.running ? -1 : 1
      return b.updatedAt - a.updatedAt
    })

    const workspaceItems: WorkspaceQuickItem[] = workspacesState.items.map((ws) => {
      let count = 0
      let running = 0
      let latest = Date.parse(ws.updatedAt || ws.createdAt) || 0
      for (const sid of ws.sessionIds) {
        if (archivedSet.has(sid)) continue
        const summary = sessionsState.byId[sid]
        if (summary === undefined || summary.blank) continue
        count += 1
        if (summary.running) running += 1
        if (summary.updatedAt > latest) latest = summary.updatedAt
      }
      return {
        workspaceId: ws.workspaceId,
        title: resolveWorkspaceDisplayTitle(
          ws.title,
          basenameOfPath(ws.path),
          localeId,
          localizedDefaultWorkspaceName,
        ),
        sessionCount: count,
        runningCount: running,
        latestUpdatedAt: latest,
      }
    })

    workspaceItems.sort((a, b) => b.latestUpdatedAt - a.latestUpdatedAt)

    return {
      workspaceCount: workspacesState.items.length,
      activeSessions,
      runningSessions,
      workspaceItems,
      liveActivity: liveActivity.slice(0, 4),
    }
  }, [sessionsState, workspacesState, t, localeId, localizedDefaultWorkspaceName])

  const handleOpenWorkspace = (workspaceId: string): void => {
    void enterWorkspaceBlankSession({
      workspaceId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout,
    })
  }

  const handleOpenSession = (sessionId: string): void => {
    enterSessionWithSidebar({
      sessionId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout,
    })
  }

  const handleNewChat = (): void => {
    if (onStartNewChat) {
      onStartNewChat()
      return
    }
    const uiWorkspace = getUiWorkspace?.()
    if (uiWorkspace) {
      uiWorkspace.startSession()
      getLayout?.()?.selectPanel(null)
    }
  }

  const isCompactStrip = rows <= 1
  const isSquare = cols <= 2 && rows >= 2
  const isLargeDashboard = cols >= 4 && rows >= 3
  const maxWorkspaces = isLargeDashboard ? 6 : cols >= 3 ? 4 : 2

  if (isCompactStrip) {
    return (
      <div className="dsh-lp-pulse dsh-lp-pulse--2x1" data-color-scheme={colorScheme}>
        <div className="dsh-lp-pulse-strip-metrics">
          <div className="dsh-lp-pulse-mini-kpi">
            <span className="dsh-lp-pulse-kpi-val">{metrics.workspaceCount}</span>
            <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.workspaces')}</span>
          </div>
          <div className="dsh-lp-pulse-mini-kpi">
            <span className={`dsh-lp-pulse-kpi-val${metrics.runningSessions > 0 ? ' is-live' : ''}`}>
              {metrics.runningSessions}
            </span>
            <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.running')}</span>
          </div>
          <div className="dsh-lp-pulse-mini-kpi">
            <span className="dsh-lp-pulse-kpi-val">{installedAppCount}</span>
            <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.apps')}</span>
          </div>
        </div>
        <button
          type="button"
          className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
          data-no-drag="true"
          onClick={handleNewChat}
        >
          {t('widget.pulse.newChat')}
        </button>
      </div>
    )
  }

  return (
    <div
      className={`dsh-lp-pulse${isSquare ? ' dsh-lp-pulse--square' : ''}${isLargeDashboard ? ' dsh-lp-pulse--dashboard' : ''}`}
      data-color-scheme={colorScheme}
    >
      <div className="dsh-lp-widget-head">
        <div className="dsh-lp-widget-head-left">
          <span
            className={`dsh-lp-widget-head-dot${metrics.runningSessions > 0 ? ' dsh-lp-widget-head-dot--live' : ' dsh-lp-widget-head-dot--teal'}`}
            aria-hidden="true"
          />
          <span className="dsh-lp-widget-head-title">{t('widget.pulse.title')}</span>
        </div>
        <button
          type="button"
          className="dsh-lp-pill-btn dsh-lp-pill-btn--primary dsh-lp-pill-btn--xs"
          data-no-drag="true"
          onClick={handleNewChat}
        >
          {t('widget.pulse.newChat')}
        </button>
      </div>

      <div className={`dsh-lp-pulse-kpis${isSquare ? ' is-2col' : ' is-4col'}`}>
        <div className="dsh-lp-pulse-kpi">
          <span className="dsh-lp-pulse-kpi-val">{metrics.workspaceCount}</span>
          <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.workspaces')}</span>
        </div>
        <div className="dsh-lp-pulse-kpi">
          <span className={`dsh-lp-pulse-kpi-val${metrics.runningSessions > 0 ? ' is-live' : ''}`}>
            {metrics.runningSessions > 0 && <span className="dsh-lp-pulse-live-dot" aria-hidden="true" />}
            {metrics.runningSessions}
          </span>
          <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.running')}</span>
        </div>
        {!isSquare && (
          <div className="dsh-lp-pulse-kpi">
            <span className="dsh-lp-pulse-kpi-val">{metrics.activeSessions}</span>
            <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.sessions')}</span>
          </div>
        )}
        {!isSquare && (
          <div className="dsh-lp-pulse-kpi">
            <span className="dsh-lp-pulse-kpi-val">{installedAppCount}</span>
            <span className="dsh-lp-pulse-kpi-lbl">{t('widget.pulse.apps')}</span>
          </div>
        )}
      </div>

      <div className="dsh-lp-pulse-section">
        <div className="dsh-lp-pulse-section-label">{t('widget.pulse.quickLaunch')}</div>
        {metrics.workspaceItems.length === 0 ? (
          <div className="dsh-lp-pulse-empty">{t('widget.pulse.noWorkspaces')}</div>
        ) : (
          <div className="dsh-lp-pulse-pills">
            {metrics.workspaceItems.slice(0, maxWorkspaces).map((ws) => (
              <button
                key={ws.workspaceId}
                type="button"
                className="dsh-lp-pulse-ws-pill"
                data-no-drag="true"
                onClick={() => {
                  handleOpenWorkspace(ws.workspaceId)
                }}
                title={ws.title}
              >
                <span className={`dsh-lp-pulse-ws-dot${ws.runningCount > 0 ? ' is-running' : ''}`} aria-hidden="true" />
                <span className="dsh-lp-pulse-ws-name">{ws.title}</span>
                <span className="dsh-lp-pulse-ws-count">{ws.sessionCount}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {isLargeDashboard && metrics.liveActivity.length > 0 && (
        <div className="dsh-lp-pulse-section dsh-lp-pulse-activity">
          <div className="dsh-lp-pulse-section-label">{t('widget.recent.title')}</div>
          <div className="dsh-lp-pulse-activity-grid">
            {metrics.liveActivity.map((item) => (
              <button
                key={item.id}
                type="button"
                className="dsh-lp-pulse-activity-row"
                data-no-drag="true"
                onClick={() => {
                  handleOpenSession(item.id)
                }}
              >
                <span className={`dsh-lp-recent-status${item.running ? ' is-running' : ''}`} aria-hidden="true" />
                <span className="dsh-lp-pulse-activity-title">{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
