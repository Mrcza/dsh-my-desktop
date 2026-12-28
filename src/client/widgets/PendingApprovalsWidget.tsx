/**
 * Built-in boutique Pending Approvals widget (`my-desktop:pending-approvals`).
 *
 * Reads DSH's live `useSessionStatus`, `useSessions`, and `useWorkspaces` hooks,
 * surfaces sessions awaiting user approval (`pendingInteraction.kind === 'approval'`)
 * with clear session titles and amber attention badges, and jumps directly into
 * the selected conversation on click.
 */
import React, { useMemo } from 'react'
import type { MyDesktopWidgetMeta, MyDesktopWidgetOwnerProps } from '../../shared/types.ts'
import type {
  DshGlobalStandardProps,
  DshLayoutService,
  DshLocaleService,
  DshSessionListState,
  DshSessionStatusSnapshot,
  DshUiWorkspaceService,
  DshWorkspaceSnapshot,
  TranslateFn,
} from '../dsh-types.ts'
import { useMyDesktopLocale, type MyDesktopTranslateFn } from '../i18n/index.ts'
import { BUILTIN_WIDGET_PLUGIN_NAME } from './widget-registry.ts'
import {
  enterSessionWithSidebar,
  isPreviewWidgetInstance,
  resolveWidgetDataState,
  selectPendingApprovalSessions,
  type PendingApprovalRow,
} from './widget-helpers.ts'

export const PENDING_APPROVALS_WIDGET_ID = 'my-desktop:pending-approvals' as const

export interface BuiltinPendingApprovalsWidgetProps
  extends MyDesktopWidgetOwnerProps,
    DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly localeService?: DshLocaleService
  readonly getUiWorkspace?: () => DshUiWorkspaceService | undefined
  readonly getLayout?: () => DshLayoutService | undefined
  readonly onRetry?: () => void
}

const EMPTY_SESSIONS: DshSessionListState = { ids: [], byId: {}, phase: 'pending' }
const EMPTY_SESSION_STATUS: DshSessionStatusSnapshot = new Map()
const EMPTY_WORKSPACES: DshWorkspaceSnapshot = {
  items: [],
  archivedSessionIds: [],
  pinnedSessionIds: [],
  state: 'idle',
  phase: 'pending',
}

function useFallbackSessions<T>(selector: (state: DshSessionListState) => T): T {
  return selector(EMPTY_SESSIONS)
}

function useFallbackSessionStatus<T>(selector: (state: DshSessionStatusSnapshot) => T): T {
  return selector(EMPTY_SESSION_STATUS)
}

function useFallbackWorkspaces<T>(selector: (state: DshWorkspaceSnapshot) => T): T {
  return selector(EMPTY_WORKSPACES)
}

function maxItemsForSpan(cols: number, rows: number): number {
  if (rows <= 1) return 1
  if (cols >= 3) return 6
  return 3
}

/**
 * Create metadata registration for `my-desktop:pending-approvals`.
 */
export function createPendingApprovalsWidgetMeta(t: MyDesktopTranslateFn): MyDesktopWidgetMeta {
  return {
    id: PENDING_APPROVALS_WIDGET_ID,
    pluginName: BUILTIN_WIDGET_PLUGIN_NAME,
    title: () => t('widget.approvals.title'),
    description: () => t('widget.approvals.description'),
    sizes: ['2x1', '2x2', '3x2', '4x2'],
    defaultSize: '2x2',
  }
}

/**
 * Adaptive Pending Approvals widget displaying sessions awaiting user approval
 * with session titles, amber attention badges, and one-click session jump.
 */
export function PendingApprovalsWidget({
  itemId,
  cols,
  rows,
  colorScheme,
  useSessions,
  useSessionStatus,
  useWorkspaces,
  t: slotT,
  localeService,
  getUiWorkspace,
  getLayout,
  onRetry,
}: BuiltinPendingApprovalsWidgetProps): React.ReactElement {
  const { t, localeId } = useMyDesktopLocale(localeService, slotT)
  const isPreview = isPreviewWidgetInstance(itemId)

  const useSessionsHook = useSessions ?? useFallbackSessions
  const useWorkspacesHook = useWorkspaces ?? useFallbackWorkspaces
  const useSessionStatusHook = useSessionStatus ?? useFallbackSessionStatus

  const sessionsState = useSessionsHook((s) => s)
  const workspacesState = useWorkspacesHook((s) => s)
  const sessionStatus = useSessionStatusHook((s) => s)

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

  const liveSelection = useMemo(
    () =>
      selectPendingApprovalSessions({
        sessionsState,
        sessionStatus,
        workspacesState,
        localeId,
        untitledLabel: t('widget.recent.untitled'),
        ...(localizedDefaultWorkspaceName ? { localizedDefaultWorkspaceName } : {}),
        limit,
      }),
    [sessionsState, sessionStatus, workspacesState, localeId, t, localizedDefaultWorkspaceName, limit],
  )

  const previewRows = useMemo<readonly PendingApprovalRow[]>(() => {
    if (!isPreview) return []
    const sample: readonly PendingApprovalRow[] = [
      {
        id: 'preview-approval-1',
        title: t('widget.approvals.previewTitle1'),
        workspaceLabel: 'dsh-my-desktop',
        updatedAt: 3,
        toolName: undefined,
      },
      {
        id: 'preview-approval-2',
        title: t('widget.approvals.previewTitle2'),
        workspaceLabel: 'deepseek-harness',
        updatedAt: 2,
        toolName: undefined,
      },
      {
        id: 'preview-approval-3',
        title: t('widget.approvals.previewTitle3'),
        workspaceLabel: 'backend-api',
        updatedAt: 1,
        toolName: undefined,
      },
    ]
    return sample.slice(0, limit)
  }, [isPreview, t, limit])

  const showPreviewSamples = isPreview && liveSelection.totalCount === 0
  const displayedRows = showPreviewSamples ? previewRows : liveSelection.items
  const displayedCount = showPreviewSamples ? previewRows.length : liveSelection.totalCount
  const hasPending = displayedCount > 0
  const dataState = isPreview
    ? (displayedRows.length > 0 ? 'ready' : 'empty')
    : resolveWidgetDataState({
        sessionsState,
        workspacesState,
        hasItems: displayedRows.length > 0,
      })

  const handleOpenSession = (sessionId: string): void => {
    if (isPreview) return
    enterSessionWithSidebar({
      sessionId,
      uiWorkspace: getUiWorkspace?.(),
      getLayout,
    })
  }

  return (
    <div
      className={`dsh-lp-approvals${isCompact ? ' is-compact' : ''}${isTwoColumn ? ' is-wide' : ''}${hasPending ? ' has-pending' : ''}`}
      data-color-scheme={colorScheme}
      data-widget-state={dataState}
    >
      <div className="dsh-lp-widget-head dsh-lp-approvals-header">
        <div className="dsh-lp-widget-head-left">
          <span
            className={`dsh-lp-widget-head-dot ${hasPending ? 'dsh-lp-widget-head-dot--approval-live' : 'dsh-lp-widget-head-dot--amber'}`}
            aria-hidden="true"
          />
          <span className="dsh-lp-widget-head-title">{t('widget.approvals.title')}</span>
        </div>
        {hasPending && (
          <span className="dsh-lp-approvals-count">
            {isCompact ? (
              String(displayedCount)
            ) : (
              <>
                <span className="dsh-lp-approvals-count-full">
                  {t('widget.approvals.countBadge', { count: displayedCount })}
                </span>
                <span className="dsh-lp-approvals-count-short" aria-hidden="true">
                  {displayedCount}
                </span>
              </>
            )}
          </span>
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
        <div className="dsh-lp-approvals-empty">
          <span className="dsh-lp-approvals-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
              <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.45" />
              <path
                d="M7 10.2l2.05 2.05L13.4 7.9"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <div className="dsh-lp-approvals-empty-copy">
            <div className="dsh-lp-approvals-empty-title" title={t('widget.approvals.emptyTitle')}>
              {t('widget.approvals.emptyTitle')}
            </div>
            {!isCompact && (
              <div className="dsh-lp-approvals-empty-desc">{t('widget.approvals.emptyDesc')}</div>
            )}
          </div>
        </div>
      ) : (
        <div className={`dsh-lp-approvals-list${isTwoColumn ? ' is-two-col' : ''}`} role="list">
          {displayedRows.map((row) => (
            <div key={row.id} role="listitem" style={{ display: 'contents' }}>
              <button
                type="button"
                className="dsh-lp-approval-row"
                data-no-drag="true"
                aria-label={t('widget.approvals.openAria', { title: row.title })}
                onClick={() => {
                  handleOpenSession(row.id)
                }}
              >
                <span className="dsh-lp-approval-indicator" aria-hidden="true" />
                <span className="dsh-lp-approval-main">
                  <span className="dsh-lp-approval-title">{row.title}</span>
                  {!isCompact && row.workspaceLabel && (
                    <span className="dsh-lp-approval-sub">{row.workspaceLabel}</span>
                  )}
                </span>
                <span className="dsh-lp-approval-badge">
                  <svg
                    className="dsh-lp-approval-badge-icon"
                    viewBox="0 0 14 14"
                    width="11"
                    height="11"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="7" cy="7" r="5.6" stroke="currentColor" strokeWidth="1.35" />
                    <path
                      d="M7 4.2v3.1"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                    <circle cx="7" cy="9.7" r="0.75" fill="currentColor" />
                  </svg>
                  <span className="dsh-lp-approval-badge-label">{t('widget.approvals.badge')}</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
