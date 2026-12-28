/**
 * Built-in boutique Recent Sessions widget (`my-desktop:recent-sessions`).
 *
 * Reads DSH's `useSessions` and `useWorkspaces` hooks, filters out archived,
 * blank, and subagent rows, localizes `default-workspace` via
 * `resolveWorkspaceDisplayTitle`, refreshes relative timestamps on a 60-second
 * visibility-aware timer, and jumps straight into the selected chat.
 */
import React, { useEffect, useMemo, useState } from 'react'
import {
  MY_DESKTOP_PANEL_ID,
  type MyDesktopWidgetMeta,
  type MyDesktopWidgetOwnerProps,
} from '../../shared/types.ts'
import { resolveWorkspaceDisplayTitle } from '../../shared/workspace-name.ts'
import type {
  DshGlobalStandardProps,
  DshLayoutService,
  DshLocaleService,
  DshSessionListState,
  DshSessionSummary,
  DshUiWorkspaceService,
  DshWorkspaceSnapshot,
  TranslateFn,
} from '../dsh-types.ts'
import { useMyDesktopLocale, type MyDesktopTranslateFn } from '../i18n/index.ts'
import { BUILTIN_WIDGET_PLUGIN_NAME } from './widget-registry.ts'
import {
  enterSessionWithSidebar,
  formatRelativeSessionTime,
  resolveWidgetDataState,
} from './widget-helpers.ts'

export const RECENT_SESSIONS_WIDGET_ID = 'my-desktop:recent-sessions' as const

const RELATIVE_TIME_REFRESH_MS = 60_000

export interface BuiltinRecentSessionsWidgetProps
  extends MyDesktopWidgetOwnerProps,
    DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly localeService?: DshLocaleService
  readonly getUiWorkspace?: () => DshUiWorkspaceService | undefined
  readonly getLayout?: () => DshLayoutService | undefined
  readonly onStartNewChat?: () => void
  readonly onRetry?: () => void
}

interface RecentSessionRow {
  readonly id: string
  readonly title: string
  readonly workspaceLabel: string | undefined
  readonly updatedAt: number
  readonly running: boolean
}

const EMPTY_SESSIONS: DshSessionListState = { ids: [], byId: {}, phase: 'pending' }
const EMPTY_WORKSPACES: DshWorkspaceSnapshot = {
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: 'idle',
  phase: 'pending',
}
const FALLBACK_PANEL_INFO = { activePanelId: MY_DESKTOP_PANEL_ID } as const

function basenameOfPath(path: string | undefined): string | undefined {
  if (!path) return undefined
  const trimmed = path.replace(/[/\\]+$/u, '')
  if (trimmed.length === 0) return path
  const parts = trimmed.split(/[/\\]/u)
  const last = parts[parts.length - 1]
  return last && last.length > 0 ? last : trimmed
}

function maxItemsForSpan(cols: number, rows: number): number {
  if (rows <= 1) return 1
  if (cols >= 3) return 6
  return 3
}

/**
 * Create the metadata registration object for `my-desktop:recent-sessions`.
 */
export function createRecentSessionsWidgetMeta(t: MyDesktopTranslateFn): MyDesktopWidgetMeta {
  return {
    id: RECENT_SESSIONS_WIDGET_ID,
    pluginName: BUILTIN_WIDGET_PLUGIN_NAME,
    title: () => t('widget.recent.title'),
    description: () => t('widget.recent.description'),
    sizes: ['2x1', '2x2', '3x2', '4x2'],
    defaultSize: '2x2',
  }
}

function useFallbackSessions<T>(selector: (state: DshSessionListState) => T): T {
  return selector(EMPTY_SESSIONS)
}

function useFallbackWorkspaces<T>(selector: (state: DshWorkspaceSnapshot) => T): T {
  return selector(EMPTY_WORKSPACES)
}

function useFallbackPanelInfo<T>(
  selector: (info: { readonly activePanelId: string | null }) => T,
): T {
  return selector(FALLBACK_PANEL_INFO)
}

/**
 * Adaptive Recent Sessions launcher widget backed by DSH's live Session & Workspace stores.
 */
export function RecentSessionsWidget({
  cols,
  rows,
  colorScheme,
  isPreview = false,
  useSessions,
  useWorkspaces,
  usePanelInfo,
  t: slotT,
  localeService,
  getUiWorkspace,
  getLayout,
  onStartNewChat,
  onRetry,
}: BuiltinRecentSessionsWidgetProps): React.ReactElement {
  const { t, localeId } = useMyDesktopLocale(localeService, slotT)
  const useSessionsHook = useSessions ?? useFallbackSessions
  const useWorkspacesHook = useWorkspaces ?? useFallbackWorkspaces
  const usePanelInfoHook = usePanelInfo ?? useFallbackPanelInfo
  const sessionsState = useSessionsHook((s) => s)
  const workspacesState = useWorkspacesHook((s) => s)
  const isDesktopActive = usePanelInfoHook((info) => info.activePanelId === MY_DESKTOP_PANEL_ID)

  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const [docVisible, setDocVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  )

  useEffect(() => {
    if (isPreview || typeof document === 'undefined') return undefined
    const onVisibility = (): void => {
      const visible = !document.hidden
      setDocVisible(visible)
      if (visible) {
        setNowMs(Date.now())
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [isPreview])

  const timerActive = !isPreview && isDesktopActive && docVisible

  useEffect(() => {
    if (!timerActive) return undefined
    setNowMs(Date.now())
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, RELATIVE_TIME_REFRESH_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [timerActive])

  const localizedDefaultWorkspaceName = useMemo((): string | undefined => {
    if (!slotT) return undefined
    try {
      const value = slotT('workspace.defaultName')
      return value && value !== 'workspace.defaultName' ? value : undefined
    } catch (_err: unknown) {
      return undefined
    }
  }, [slotT, localeId])

  const limit = maxItemsForSpan(cols, rows)
  const isCompact = rows <= 1
  const isTwoColumn = cols >= 3 && rows >= 2

  const { recentRows, totalActiveCount } = useMemo<{
    readonly recentRows: readonly RecentSessionRow[]
    readonly totalActiveCount: number
  }>(() => {
    const archivedSet = new Set(workspacesState.archivedSessionIds)
    const workspaceBySessionId = new Map<string, string>()
    for (const ws of workspacesState.items) {
      const fallbackName = basenameOfPath(ws.path) ?? ws.path
      const label = resolveWorkspaceDisplayTitle(
        ws.title,
        fallbackName,
        localeId,
        localizedDefaultWorkspaceName,
      )
      for (const sid of ws.sessionIds) {
        workspaceBySessionId.set(sid, label)
      }
    }

    const candidates: DshSessionSummary[] = []
    for (const id of sessionsState.ids) {
      if (archivedSet.has(id)) continue
      const summary = sessionsState.byId[id]
      if (summary === undefined) continue
      if (summary.blank) continue
      if (summary.parentId !== undefined) continue
      candidates.push(summary)
    }

    candidates.sort((a, b) => b.updatedAt - a.updatedAt)

    return {
      totalActiveCount: candidates.length,
      recentRows: candidates.slice(0, limit).map((summary) => {
        const cwdBase = basenameOfPath(summary.cwd)
        const fallbackWorkspaceLabel = cwdBase
          ? resolveWorkspaceDisplayTitle(undefined, cwdBase, localeId, localizedDefaultWorkspaceName)
          : undefined
        return {
          id: summary.id,
          title: summary.title?.trim() || summary.displayTitle?.trim() || t('widget.recent.untitled'),
          workspaceLabel: workspaceBySessionId.get(summary.id) ?? fallbackWorkspaceLabel,
          updatedAt: summary.updatedAt,
          running: summary.running,
        }
      }),
    }
  }, [sessionsState, workspacesState, limit, t, localeId, localizedDefaultWorkspaceName])

  const handleOpenSession = (sessionId: string): void => {
    enterSessionWithSidebar({
      sessionId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout,
    })
  }

  const handleStartChat = (): void => {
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

  const dataState = resolveWidgetDataState({
    sessionsState,
    workspacesState,
    hasItems: recentRows.length > 0,
  })

  return (
    <div
      className={`dsh-lp-recent${isCompact ? ' is-compact' : ''}${isTwoColumn ? ' is-wide' : ''}`}
      data-color-scheme={colorScheme}
      data-widget-state={dataState}
    >
      <div className="dsh-lp-widget-head">
        <div className="dsh-lp-widget-head-left">
          <span className="dsh-lp-widget-head-dot dsh-lp-widget-head-dot--indigo" aria-hidden="true" />
          <span className="dsh-lp-widget-head-title">{t('widget.recent.title')}</span>
        </div>
        {isCompact && totalActiveCount > 1 && (
          <span className="dsh-lp-recent-count" aria-label={String(totalActiveCount)}>
            +{totalActiveCount - 1}
          </span>
        )}
        {!isCompact && recentRows.length > 0 && (
          <button
            type="button"
            className="dsh-lp-widget-mini-action dsh-lp-recent-head-cta"
            data-no-drag="true"
            aria-label={t('widget.pulse.newChat')}
            title={t('widget.pulse.newChat')}
            onClick={handleStartChat}
          >
            <svg className="dsh-lp-mini-cta-icon" viewBox="0 0 14 14" width="11" height="11" fill="none" aria-hidden="true">
              <path d="M7 2.5v9M2.5 7h9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
            <span className="dsh-lp-mini-cta-label">{t('widget.pulse.newChat')}</span>
          </button>
        )}
      </div>

      {dataState === 'loading' ? (
        <div className="dsh-lp-recent-skeleton" aria-busy="true" aria-hidden="true">
          <div className="dsh-lp-skeleton-bar" />
          {!isCompact && <div className="dsh-lp-skeleton-bar" />}
          {!isCompact && <div className="dsh-lp-skeleton-bar" />}
        </div>
      ) : dataState === 'error' ? (
        <div className={`dsh-lp-widget-data-error${isCompact ? ' is-compact' : ''}`} role="alert">
          <span className="dsh-lp-widget-data-error-text">{t('widget.loadError')}</span>
          {onRetry !== undefined && (
            <button
              type="button"
              className="dsh-lp-pill-btn dsh-lp-pill-btn--xs"
              data-no-drag="true"
              onClick={onRetry}
            >
              {t('widget.retry')}
            </button>
          )}
        </div>
      ) : dataState === 'empty' ? (
        <div className="dsh-lp-recent-empty">
          <span className="dsh-lp-recent-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
              <path
                d="M4.25 6.5A2.75 2.75 0 0 1 7 3.75h6A2.75 2.75 0 0 1 15.75 6.5v4.5A2.75 2.75 0 0 1 13 13.75H8.6l-2.95 2.35a.5.5 0 0 1-.8-.4v-2.1A2.75 2.75 0 0 1 4.25 11V6.5Z"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinejoin="round"
              />
              <path
                d="M7.5 8.5h5M7.5 10.75h3.2"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div className="dsh-lp-recent-empty-copy">
            <div className="dsh-lp-recent-empty-title" title={t('widget.recent.empty')}>
              {t('widget.recent.empty')}
            </div>
            {!isCompact && (
              <div className="dsh-lp-recent-empty-desc">{t('widget.recent.description')}</div>
            )}
          </div>
          <button
            type="button"
            className="dsh-lp-recent-empty-cta"
            data-no-drag="true"
            aria-label={isCompact ? t('widget.recent.startChat') : undefined}
            title={isCompact ? t('widget.recent.startChat') : undefined}
            onClick={handleStartChat}
          >
            {isCompact ? t('widget.pulse.newChat') : t('widget.recent.startChat')}
          </button>
        </div>
      ) : (
        <div className={`dsh-lp-recent-list${isTwoColumn ? ' is-two-col' : ''}`} role="list">
          {recentRows.map((row) => {
            const rel = formatRelativeSessionTime(row.updatedAt, nowMs, t)
            return (
              <div key={row.id} role="listitem" style={{ display: 'contents' }}>
                <button
                  type="button"
                  className="dsh-lp-recent-row"
                  data-no-drag="true"
                  onClick={() => {
                    handleOpenSession(row.id)
                  }}
                >
                  <span
                    className={`dsh-lp-recent-status${row.running ? ' is-running' : ''}`}
                    aria-label={row.running ? t('widget.recent.running') : undefined}
                  />
                  <span className="dsh-lp-recent-main">
                    <span className="dsh-lp-recent-title">{row.title}</span>
                    {!isCompact && row.workspaceLabel && (
                      <span className="dsh-lp-recent-ws">{row.workspaceLabel}</span>
                    )}
                  </span>
                  {rel && <span className="dsh-lp-recent-time">{rel}</span>}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
