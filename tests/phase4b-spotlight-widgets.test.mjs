import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import {
  scoreFuzzyToken,
  scoreFuzzyFields,
  searchSpotlightItems,
} from '../src/client/composer/spotlight-search.ts'
import {
  MAX_HANDED_OFF_SESSION_IDS,
  isSessionSubmittedSnapshot,
  isWorkspaceSnapshotPending,
  subscribeUntilWorkspacesHydrated,
  recordHandedOffSessionId,
  resolveBlankSessionError,
} from '../src/client/composer/blank-session-logic.ts'
import { createEscDoubleCloseGuard } from '../src/client/composer/composer-popover.ts'
import {
  createLatestLaunchController,
  isPreviewWidgetInstance,
  resolveWidgetDataState,
  selectPendingApprovalSessions,
} from '../src/client/widgets/widget-helpers.ts'
import {
  parseWidgetNumberDraft,
  scheduleWhenServiceActive,
} from '../src/client/widgets/widget-registry.ts'
import { EN_DICTIONARY, ZH_DICTIONARY } from '../src/client/i18n/dictionaries.ts'

function createTestTranslate(dict) {
  return (key, params) => {
    const raw = dict[key] ?? key
    if (!params) return raw
    return raw.replace(/\{(\w+)\}/g, (match, name) =>
      params[name] === undefined ? match : String(params[name]),
    )
  }
}

// ---------------------------------------------------------------------------
// 1. Spotlight 2-in-1 Quick Search Fuzzy Matching & Ranking
// ---------------------------------------------------------------------------

test('scoreFuzzyToken ranks exact > prefix > word boundary > subsequence and rejects non-matches', () => {
  const exact = scoreFuzzyToken('MyDesktop', 'mydesktop')
  const prefix = scoreFuzzyToken('MyDesktop Pro', 'mydesktop')
  const boundary = scoreFuzzyToken('dsh-my-desktop', 'desktop')
  const subseq = scoreFuzzyToken('dsh-my-desktop', 'dmd')
  const miss = scoreFuzzyToken('dsh-my-desktop', 'xyz')

  assert.ok(exact > prefix, `expected exact (${exact}) > prefix (${prefix})`)
  assert.ok(prefix > boundary, `expected prefix (${prefix}) > boundary (${boundary})`)
  assert.ok(boundary > subseq, `expected boundary (${boundary}) > subseq (${subseq})`)
  assert.ok(subseq > 0, 'subsequence match should score > 0')
  assert.equal(miss, 0)
})

test('scoreFuzzyFields requires all tokens to match across primary and secondary fields', () => {
  assert.ok(scoreFuzzyFields('my desk', 'MyDesktop', ['dsh-my-desktop']) > 0)
  assert.ok(scoreFuzzyFields('git diff', 'Diff Viewer', ['git plugin']) > 0)
  assert.equal(scoreFuzzyFields('git nonexistent', 'Diff Viewer', ['git plugin']), 0)
})

test('searchSpotlightItems matches apps (with iconOverrides), workspaces, and non-blank sessions', () => {
  const apps = [
    {
      itemId: 'app:git',
      title: 'Git Panel',
      category: 'A',
      enabled: true,
      defaultVisible: true,
      order: 1,
      panelId: 'git',
      packageName: '@dsh/git',
      description: 'Inspect git diffs and commits',
    },
    {
      itemId: 'app:disabled',
      title: 'Disabled Tool',
      category: 'B',
      enabled: false,
      defaultVisible: false,
      order: 2,
      packageName: '@dsh/disabled',
    },
  ]

  const workspaces = {
    phase: 'ready',
    items: [
      {
        workspaceId: 'ws-default',
        title: 'default-workspace',
        path: '/Users/dev/default-workspace',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-05T00:00:00Z',
        sessionIds: ['s-1'],
      },
      {
        workspaceId: 'ws-desk',
        title: 'dsh-my-desktop',
        path: '/Users/dev/dsh-my-desktop',
        createdAt: '2026-01-02T00:00:00Z',
        updatedAt: '2026-01-06T00:00:00Z',
        sessionIds: ['s-2'],
      },
    ],
    archivedSessionIds: ['s-archived'],
  }

  const sessions = {
    ids: ['s-blank', 's-archived', 's-sub', 's-1', 's-2'],
    byId: {
      's-blank': { id: 's-blank', title: 'Blank Draft', blank: true, running: false, updatedAt: 500 },
      's-archived': { id: 's-archived', title: 'Archived Desktop Task', blank: false, running: false, updatedAt: 400 },
      's-sub': { id: 's-sub', title: 'Subagent Desktop', parentId: 's-2', blank: false, running: false, updatedAt: 450 },
      's-1': { id: 's-1', title: 'Refactor Git Commit Hook', blank: false, running: false, updatedAt: 300 },
      's-2': { id: 's-2', title: 'Polish Desktop Spotlight', blank: false, running: true, updatedAt: 350 },
    },
  }

  // Empty query returns curated Quick Jump mix excluding blank/archived/sub-sessions and disabled apps
  const quickJump = searchSpotlightItems({
    query: '',
    apps,
    iconOverrides: { 'app:git': { customTitle: '版本仓库' } },
    sessions,
    workspaces,
    localeId: 'zh-CN',
  })
  assert.ok(quickJump.some((item) => item.id === 'workspace:ws-desk'))
  assert.ok(quickJump.some((item) => item.id === 'session:s-2' && item.running === true))
  assert.ok(quickJump.some((item) => item.id === 'app:git' && item.title === '版本仓库'))
  assert.ok(!quickJump.some((item) => item.id === 'app:disabled'))
  assert.ok(!quickJump.some((item) => item.id === 'session:s-blank'))
  assert.ok(!quickJump.some((item) => item.id === 'session:s-archived'))
  assert.ok(!quickJump.some((item) => item.id === 'session:s-sub'))

  // Custom override title match
  const overrideHits = searchSpotlightItems({
    query: '版本仓库',
    apps,
    iconOverrides: { 'app:git': { customTitle: '版本仓库' } },
    sessions,
    workspaces,
    localeId: 'zh-CN',
  })
  assert.equal(overrideHits[0]?.id, 'app:git')

  // Cross-entity query ("desktop") matches both workspace and running session
  const desktopHits = searchSpotlightItems({
    query: 'desktop',
    apps,
    sessions,
    workspaces,
    localeId: 'zh-CN',
  })
  assert.ok(desktopHits.some((item) => item.id === 'workspace:ws-desk'))
  assert.ok(desktopHits.some((item) => item.id === 'session:s-2'))
  assert.ok(!desktopHits.some((item) => item.id === 'session:s-archived'))
})

// ---------------------------------------------------------------------------
// 2. Delayed Workspace Hydration Recovery, Bounded Handoff Set & i18n Errors
// ---------------------------------------------------------------------------

test('isWorkspaceSnapshotPending & subscribeUntilWorkspacesHydrated recover after pending -> ready', () => {
  let snapshot = { phase: 'pending', items: [] }
  const listeners = new Set()
  const mockWorkspaces = {
    list: {
      getSnapshot: () => snapshot,
      subscribe: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    },
  }

  assert.equal(isWorkspaceSnapshotPending(snapshot), true)
  assert.equal(isWorkspaceSnapshotPending({ state: 'loading', items: [] }), true)
  assert.equal(isWorkspaceSnapshotPending({ phase: 'ready', items: [] }), false)

  const hydratedSnapshots = []
  const dispose = subscribeUntilWorkspacesHydrated(mockWorkspaces, (snap) => {
    hydratedSnapshots.push(snap)
  })
  assert.equal(hydratedSnapshots.length, 0)
  assert.equal(listeners.size, 1)

  // Still pending -> no callback yet
  for (const l of [...listeners]) l()
  assert.equal(hydratedSnapshots.length, 0)

  // Hydration settles with loaded workspace -> fires once and auto-unsubscribes
  snapshot = {
    phase: 'ready',
    items: [{ workspaceId: 'ws-1', title: 'main', path: '/tmp/main', sessionIds: [] }],
  }
  for (const l of [...listeners]) l()
  assert.equal(hydratedSnapshots.length, 1)
  assert.equal(hydratedSnapshots[0].items[0].workspaceId, 'ws-1')
  assert.equal(listeners.size, 0)

  dispose()
})

test('recordHandedOffSessionId enforces FIFO capacity bound and refreshes recency', () => {
  assert.equal(MAX_HANDED_OFF_SESSION_IDS, 128)
  const set = new Set()
  for (let i = 1; i <= 5; i += 1) {
    recordHandedOffSessionId(set, `s-${i}`, 3)
  }
  assert.equal(set.size, 3)
  assert.deepEqual([...set], ['s-3', 's-4', 's-5'])

  // Re-recording an existing id moves it to newest without growing size
  recordHandedOffSessionId(set, 's-3', 3)
  assert.deepEqual([...set], ['s-4', 's-5', 's-3'])
})

test('resolveBlankSessionError produces localized zh & en strings with zero hardcoded English fallback', () => {
  const zhT = createTestTranslate(ZH_DICTIONARY)
  const enT = createTestTranslate(EN_DICTIONARY)

  const zhUnavailable = resolveBlankSessionError('sessionsUnavailable', zhT)
  const enUnavailable = resolveBlankSessionError('sessionsUnavailable', enT)
  assert.ok(zhUnavailable.includes('会话服务'))
  assert.ok(enUnavailable.includes('Session service'))

  const zhInvalid = resolveBlankSessionError('invalidSessionRef', zhT, { id: 'sess-42' })
  const enInvalid = resolveBlankSessionError('invalidSessionRef', enT, { id: 'sess-42' })
  assert.ok(zhInvalid.includes('sess-42') && zhInvalid.includes('目标会话'))
  assert.ok(enInvalid.includes('sess-42') && enInvalid.includes('attach to session'))

  const zhUiUnavailable = resolveBlankSessionError('uiWorkspaceUnavailable', zhT)
  const enUiUnavailable = resolveBlankSessionError('uiWorkspaceUnavailable', enT)
  assert.ok(zhUiUnavailable.includes('工作区服务'))
  assert.ok(enUiUnavailable.includes('Workspace service'))

  // Source invariant: useEmbeddedBlankSession.ts must not contain hardcoded English error literals
  const hookSource = readFileSync(
    new URL('../src/client/composer/useEmbeddedBlankSession.ts', import.meta.url),
    'utf8',
  )
  assert.ok(!hookSource.includes('DSH sessions service is unavailable'))
  assert.ok(!hookSource.includes('DSH uiWorkspace service is unavailable'))
})

test('isSessionSubmittedSnapshot handles DSH 0.4.1+ snapshots missing pendingSubmissions without crashing', () => {
  assert.equal(isSessionSubmittedSnapshot(undefined), false)
  // DSH 0.4.1-alpha.1 blank snapshot without pendingSubmissions / promptAttempted / awaitingFirstTurn
  assert.equal(
    isSessionSubmittedSnapshot({ sessionId: 's-1', blank: true, running: false }),
    false,
  )
  // DSH 0.3.x blank snapshot with empty pendingSubmissions array
  assert.equal(
    isSessionSubmittedSnapshot({
      sessionId: 's-1',
      blank: true,
      running: false,
      openState: 'open',
      promptAttempted: false,
      awaitingFirstTurn: false,
      pendingSubmissions: [],
    }),
    false,
  )
  // Submitted triggers
  assert.equal(isSessionSubmittedSnapshot({ sessionId: 's-1', blank: false, running: false }), true)
  assert.equal(
    isSessionSubmittedSnapshot({ sessionId: 's-1', blank: true, running: false, promptAttempted: true }),
    true,
  )
  assert.equal(
    isSessionSubmittedSnapshot({ sessionId: 's-1', blank: true, running: false, awaitingFirstTurn: true }),
    true,
  )
  assert.equal(isSessionSubmittedSnapshot({ sessionId: 's-1', blank: true, running: true }), true)
  assert.equal(
    isSessionSubmittedSnapshot({
      sessionId: 's-1',
      blank: true,
      running: false,
      pendingSubmissions: [{ requestId: 'r-1', text: 'hi' }],
    }),
    true,
  )

  const spotlightSrc = readFileSync(
    new URL('../src/client/composer/SpotlightChatPill.tsx', import.meta.url),
    'utf8',
  )
  assert.doesNotMatch(spotlightSrc, /\.pendingSubmissions\.length\b/)
  assert.match(spotlightSrc, /isSessionSubmittedSnapshot\(/)
})

// ---------------------------------------------------------------------------
// 3. Esc Capture-Phase Double-Close Guard & Backdrop Popover Guard
// ---------------------------------------------------------------------------

test('createEscDoubleCloseGuard blocks same-event bubble when popover was open during capture', () => {
  const guard = createEscDoubleCloseGuard()
  const escEvent1 = { key: 'Escape' }
  const escEvent2 = { key: 'Escape' }

  // Capture sees popover open -> bubble sees popover already closed by DSH -> MUST ignore!
  guard.recordCapture(escEvent1, true)
  assert.equal(guard.shouldIgnoreBubble(escEvent1, false), true)

  // Next Esc press: capture sees no popover, bubble sees no popover -> allow closing Spotlight
  guard.recordCapture(escEvent2, false)
  assert.equal(guard.shouldIgnoreBubble(escEvent2, false), false)

  // Source invariant: SpotlightChatPill checks hasOpenComposerPopover before backdrop collapse
  const spotlightSource = readFileSync(
    new URL('../src/client/composer/SpotlightChatPill.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(spotlightSource.includes('if (hasOpenComposerPopover(dialogRef.current)) return'))
  assert.ok(spotlightSource.includes('createEscDoubleCloseGuard'))
  // Source invariant: opening workspaces & sessions from Spotlight, WorkspacePulse, and RecentSessions uses shared sidebar-expanding helpers
  assert.ok(spotlightSource.includes('enterWorkspaceBlankSession('))
  assert.ok(spotlightSource.includes('enterSessionWithSidebar('))
  const pulseSource = readFileSync(
    new URL('../src/client/widgets/WorkspacePulseWidget.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(pulseSource.includes('enterWorkspaceBlankSession('))
  assert.ok(pulseSource.includes('enterSessionWithSidebar('))
  const recentSource = readFileSync(
    new URL('../src/client/widgets/RecentSessionsWidget.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(recentSource.includes('enterSessionWithSidebar('))
})

test('enterWorkspaceBlankSession & enterSessionWithSidebar open target, exit MyDesktop, and expand collapsed sidebar', async () => {
  const {
    enterSessionWithSidebar,
    enterWorkspaceBlankSession,
    isHostSidebarCollapsed,
  } = await import('../src/client/widgets/widget-helpers.ts')

  const createMockDoc = (collapsed) => {
    let isCollapsed = collapsed
    const frame = {
      getAttribute: (name) => (name === 'data-sidebar-collapsed' && isCollapsed ? 'true' : null),
    }
    return {
      setCollapsed(next) {
        isCollapsed = next
      },
      querySelector(selector) {
        if (selector === '[data-sidebar-collapsed]') {
          return isCollapsed ? frame : null
        }
        return null
      },
    }
  }

  // Case 1: connectWorkspace returns blank session -> openSession -> selectPanel(null) -> toggleSidebar (when collapsed)
  const calls = []
  const queued = []
  const doc = createMockDoc(true)
  assert.equal(isHostSidebarCollapsed(doc), true)

  await enterWorkspaceBlankSession({
    workspaceId: 'ws-alpha',
    uiWorkspace: {
      connectWorkspace: async (wsId) => {
        calls.push(['connectWorkspace', wsId])
        return 'sess-blank-alpha'
      },
      openWorkspace: async (wsId) => {
        calls.push(['openWorkspace', wsId])
      },
      openSession: (sid) => {
        calls.push(['openSession', sid])
      },
      startSession: (wsId) => {
        calls.push(['startSession', wsId])
      },
    },
    getLayout: () => ({
      selectPanel: (panelId) => {
        calls.push(['selectPanel', panelId])
      },
      toggleSidebar: () => {
        calls.push(['toggleSidebar'])
        doc.setCollapsed(false)
      },
    }),
    doc,
    scheduleFrame: (cb) => {
      queued.push(cb)
      return () => {}
    },
  })

  assert.deepEqual(calls, [
    ['connectWorkspace', 'ws-alpha'],
    ['openSession', 'sess-blank-alpha'],
    ['selectPanel', null],
  ])
  assert.equal(queued.length, 1)
  queued.shift()()
  assert.deepEqual(calls[3], ['toggleSidebar'])
  assert.equal(isHostSidebarCollapsed(doc), false)

  // Case 2: sidebar already expanded -> does NOT toggle (would collapse it)
  const callsExpanded = []
  const queuedExpanded = []
  const expandedDoc = createMockDoc(false)
  await enterWorkspaceBlankSession({
    workspaceId: 'ws-beta',
    uiWorkspace: {
      connectWorkspace: async () => 'sess-blank-beta',
      openWorkspace: async () => {},
      openSession: (sid) => callsExpanded.push(['openSession', sid]),
      startSession: () => {},
    },
    getLayout: () => ({
      selectPanel: (panelId) => callsExpanded.push(['selectPanel', panelId]),
      toggleSidebar: () => callsExpanded.push(['toggleSidebar']),
    }),
    doc: expandedDoc,
    scheduleFrame: (cb) => {
      queuedExpanded.push(cb)
      return () => {}
    },
  })
  queuedExpanded.shift()()
  assert.deepEqual(callsExpanded, [
    ['openSession', 'sess-blank-beta'],
    ['selectPanel', null],
  ])

  // Case 3: fallback to openWorkspace when connectWorkspace is absent, guarding single sidebar expand
  const fallbackCalls = []
  const queuedFallback = []
  const fallbackDoc = createMockDoc(true)
  await enterWorkspaceBlankSession({
    workspaceId: 'ws-gamma',
    uiWorkspace: {
      openWorkspace: async (wsId, beforeOpen) => {
        fallbackCalls.push(['openWorkspace', wsId])
        beforeOpen?.('sess-gamma')
      },
      openSession: () => {},
      startSession: () => {},
    },
    getLayout: () => ({
      selectPanel: (panelId) => fallbackCalls.push(['selectPanel', panelId]),
      toggleSidebar: () => fallbackCalls.push(['toggleSidebar']),
    }),
    doc: fallbackDoc,
    scheduleFrame: (cb) => {
      queuedFallback.push(cb)
      return () => {}
    },
  })
  assert.equal(queuedFallback.length, 1)
  queuedFallback.shift()()
  assert.deepEqual(fallbackCalls, [
    ['openWorkspace', 'ws-gamma'],
    ['selectPanel', null],
    ['toggleSidebar'],
  ])

  // Case 4: enterSessionWithSidebar opens session, exits MyDesktop, and expands collapsed sidebar (no-op if expanded)
  const sessionCalls = []
  const queuedSession = []
  const sessionDoc = createMockDoc(true)
  enterSessionWithSidebar({
    sessionId: 'sess-existing-1',
    uiWorkspace: {
      openSession: (sid) => sessionCalls.push(['openSession', sid]),
    },
    getLayout: () => ({
      selectPanel: (panelId) => sessionCalls.push(['selectPanel', panelId]),
      toggleSidebar: () => {
        sessionCalls.push(['toggleSidebar'])
        sessionDoc.setCollapsed(false)
      },
    }),
    doc: sessionDoc,
    scheduleFrame: (cb) => {
      queuedSession.push(cb)
      return () => {}
    },
  })
  queuedSession.shift()()
  assert.deepEqual(sessionCalls, [
    ['openSession', 'sess-existing-1'],
    ['selectPanel', null],
    ['toggleSidebar'],
  ])

  enterSessionWithSidebar({
    sessionId: 'sess-existing-2',
    uiWorkspace: {
      openSession: (sid) => sessionCalls.push(['openSession', sid]),
    },
    getLayout: () => ({
      selectPanel: (panelId) => sessionCalls.push(['selectPanel', panelId]),
      toggleSidebar: () => sessionCalls.push(['toggleSidebar']),
    }),
    doc: sessionDoc,
    scheduleFrame: (cb) => {
      queuedSession.push(cb)
      return () => {}
    },
  })
  queuedSession.shift()()
  assert.deepEqual(sessionCalls.slice(3), [
    ['openSession', 'sess-existing-2'],
    ['selectPanel', null],
  ])
})

// ---------------------------------------------------------------------------
// 4. Pending Approvals Widget Projection, Preview Isolation & Built-in Registry Invariants
// ---------------------------------------------------------------------------

test('selectPendingApprovalSessions filters approval-only non-archived sessions and sorts by recency', () => {
  const sessionsState = {
    ids: ['s-approval-old', 's-approval-new', 's-question', 's-archived', 's-idle'],
    phase: 'ready',
    byId: {
      's-approval-old': {
        id: 's-approval-old',
        title: '清理构建缓存',
        displayTitle: '清理构建缓存',
        cwd: '/Users/dev/deepseek-harness',
        running: true,
        blank: false,
        updatedAt: 1000,
        retainedBy: {},
      },
      's-approval-new': {
        id: 's-approval-new',
        title: '部署生产配置',
        displayTitle: '部署生产配置',
        cwd: '/Users/dev/dsh-my-desktop',
        running: true,
        blank: false,
        updatedAt: 3000,
        retainedBy: {},
      },
      's-question': {
        id: 's-question',
        title: '需求澄清问答',
        displayTitle: '需求澄清问答',
        running: true,
        blank: false,
        updatedAt: 4000,
        retainedBy: {},
      },
      's-archived': {
        id: 's-archived',
        title: '已归档审批',
        displayTitle: '已归档审批',
        running: false,
        blank: false,
        updatedAt: 5000,
        retainedBy: {},
      },
      's-idle': {
        id: 's-idle',
        title: '普通运行会话',
        displayTitle: '普通运行会话',
        running: true,
        blank: false,
        updatedAt: 6000,
        retainedBy: {},
      },
    },
  }

  const workspacesState = {
    phase: 'ready',
    state: 'idle',
    pinnedSessionIds: [],
    archivedSessionIds: ['s-archived'],
    items: [
      {
        workspaceId: 'ws-1',
        title: 'default-workspace',
        path: '/Users/dev/default-workspace',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        sessionIds: ['s-approval-new'],
      },
    ],
  }

  const sessionStatus = new Map([
    [
      's-approval-old',
      {
        running: true,
        completionUnread: false,
        pendingInteraction: {
          key: 'approval:1',
          kind: 'approval',
          sessionId: 's-approval-old',
          toolName: 'bash',
        },
      },
    ],
    [
      's-approval-new',
      {
        running: true,
        completionUnread: false,
        pendingInteraction: {
          key: 'approval:2',
          kind: 'approval',
          sessionId: 's-approval-new',
          toolName: 'write_file',
        },
      },
    ],
    [
      's-question',
      {
        running: true,
        completionUnread: false,
        pendingInteraction: {
          key: 'question:1',
          kind: 'question',
          sessionId: 's-question',
        },
      },
    ],
    [
      's-cua-approval',
      {
        running: true,
        completionUnread: false,
        pendingInteraction: {
          key: 'question:cua-1',
          kind: 'question',
          sessionId: 's-cua-approval',
          questions: [{ id: 'cua-app-access', intent: { kind: 'approval' } }],
        },
      },
    ],
    [
      's-plan-review',
      {
        running: true,
        completionUnread: false,
        pendingInteraction: {
          key: 'plan:1',
          kind: 'plan-review',
          sessionId: 's-plan-review',
        },
      },
    ],
    [
      's-archived',
      {
        running: false,
        completionUnread: false,
        pendingInteraction: {
          key: 'approval:3',
          kind: 'approval',
          sessionId: 's-archived',
        },
      },
    ],
    [
      's-idle',
      {
        running: true,
        completionUnread: false,
        pendingInteraction: undefined,
      },
    ],
  ])

  const extendedSessionsState = {
    ...sessionsState,
    ids: [...sessionsState.ids, 's-cua-approval', 's-plan-review'],
    byId: {
      ...sessionsState.byId,
      's-cua-approval': {
        id: 's-cua-approval',
        title: '自动操作 Chrome 浏览器',
        displayTitle: '自动操作 Chrome 浏览器',
        cwd: '/Users/dev/deepseek-harness',
        running: true,
        blank: false,
        updatedAt: 3500,
        retainedBy: {},
      },
      's-plan-review': {
        id: 's-plan-review',
        title: '重构方案审批',
        displayTitle: '重构方案审批',
        cwd: '/Users/dev/dsh-my-desktop',
        running: true,
        blank: false,
        updatedAt: 2000,
        retainedBy: {},
      },
    },
  }

  const result = selectPendingApprovalSessions({
    sessionsState: extendedSessionsState,
    sessionStatus,
    workspacesState,
    localeId: 'zh-CN',
    untitledLabel: '未命名对话',
    limit: 4,
  })

  assert.equal(result.totalCount, 4)
  assert.deepEqual(
    result.items.map((item) => item.id),
    ['s-cua-approval', 's-approval-new', 's-plan-review', 's-approval-old'],
  )
  assert.equal(result.items[0].title, '自动操作 Chrome 浏览器')
  assert.equal(result.items[1].title, '部署生产配置')
  assert.equal(result.items[1].workspaceLabel, '默认工作区')
  assert.equal(result.items[1].toolName, 'write_file')
  assert.equal(result.items[2].title, '重构方案审批')
  assert.equal(result.items[3].title, '清理构建缓存')
  assert.equal(result.items[3].workspaceLabel, 'deepseek-harness')

  // Limit slices displayed items while preserving totalCount
  const limited = selectPendingApprovalSessions({
    sessionsState: extendedSessionsState,
    sessionStatus,
    workspacesState,
    localeId: 'zh-CN',
    untitledLabel: '未命名对话',
    limit: 1,
  })
  assert.equal(limited.totalCount, 4)
  assert.equal(limited.items.length, 1)
  assert.equal(limited.items[0].id, 's-cua-approval')
})

test('PendingApprovalsWidget invariants: preview detection, session jump, and quick-prompts/desk-note removal', () => {
  assert.equal(isPreviewWidgetInstance('preview:my-desktop:pending-approvals'), true)
  assert.equal(isPreviewWidgetInstance('widget:my-desktop:pending-approvals:1'), false)

  const widgetsIndexSrc = readFileSync(
    new URL('../src/client/widgets/index.ts', import.meta.url),
    'utf8',
  )
  assert.ok(widgetsIndexSrc.includes('PENDING_APPROVALS_WIDGET_ID'))
  assert.ok(!widgetsIndexSrc.includes('QUICK_PROMPTS_WIDGET_ID'))
  assert.ok(!widgetsIndexSrc.includes('DESK_NOTE_WIDGET_ID'))

  const approvalsSrc = readFileSync(
    new URL('../src/client/widgets/PendingApprovalsWidget.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(approvalsSrc.includes('enterSessionWithSidebar('))
  assert.ok(approvalsSrc.includes('useSessionStatus'))
  assert.ok(approvalsSrc.includes("widget.approvals.badge"))
})

// ---------------------------------------------------------------------------
// 5. Phase 4 regressions: P2-5, P3-5, P3-6, P3-7
// ---------------------------------------------------------------------------

test('Phase 4 (P2-5): Spotlight Quick Prompt uses public inputActions.setDraft and removes DOM execCommand/timeout hack', () => {
  const spotlightSrc = readFileSync(
    new URL('../src/client/composer/SpotlightChatPill.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(spotlightSrc.includes('applyPendingPromptToInputActions'))
  assert.ok(spotlightSrc.includes('inputActions.setDraft'))
  assert.ok(!spotlightSrc.includes('execCommand'))
  assert.ok(!spotlightSrc.includes('prefillComposerEditable'))
})

test('Phase 4 (P3-5): parseWidgetNumberDraft preserves intermediate out-of-range drafts and clamps on commit', () => {
  // Typing "6" on the way to "65" with min=10, max=95 must NOT be treated as in-range
  const intermediate = parseWidgetNumberDraft('6', { min: 10, max: 95 })
  assert.deepEqual(intermediate, { valid: true, inRange: false, value: 6, clamped: 10 })

  // Typing "65" is valid and in-range -> safe to commit immediately
  const validInRange = parseWidgetNumberDraft('65', { min: 10, max: 95 })
  assert.deepEqual(validInRange, { valid: true, inRange: true, value: 65, clamped: 65 })

  // Out-of-bounds high value clamps on blur/Enter
  const tooHigh = parseWidgetNumberDraft('120', { min: 10, max: 95 })
  assert.deepEqual(tooHigh, { valid: true, inRange: false, value: 120, clamped: 95 })

  // Empty or non-numeric draft is invalid so blur/Enter reverts to current value
  assert.deepEqual(parseWidgetNumberDraft('', { min: 10, max: 95 }), { valid: false, inRange: false })
  assert.deepEqual(parseWidgetNumberDraft('-', { min: 10, max: 95 }), { valid: false, inRange: false })
})

test('Phase 4 (P3-6): resolveWidgetDataState distinguishes loading, error, empty, and ready states', () => {
  assert.equal(
    resolveWidgetDataState({ sessionsState: { phase: 'pending' }, workspacesState: { phase: 'ready' }, hasItems: false }),
    'loading',
  )
  assert.equal(
    resolveWidgetDataState({ sessionsState: { phase: 'ready' }, workspacesState: { state: 'loading' }, hasItems: false }),
    'loading',
  )
  assert.equal(
    resolveWidgetDataState({ sessionsState: { phase: 'error' }, workspacesState: { phase: 'ready' }, hasItems: false }),
    'error',
  )
  assert.equal(
    resolveWidgetDataState({ sessionsState: { phase: 'ready' }, workspacesState: { state: 'error' }, hasItems: false }),
    'error',
  )
  assert.equal(
    resolveWidgetDataState({ sessionsState: { phase: 'ready' }, workspacesState: { phase: 'ready', state: 'idle' }, hasItems: false }),
    'empty',
  )
  assert.equal(
    resolveWidgetDataState({ sessionsState: { phase: 'pending' }, workspacesState: { state: 'error' }, hasItems: true }),
    'ready',
  )
})

test('Phase 4 (P3-7): createLatestLaunchController & enterWorkspaceBlankSession ignore stale async completion and report errors', async () => {
  const { enterWorkspaceBlankSession } = await import('../src/client/widgets/widget-helpers.ts')
  const controller = createLatestLaunchController()
  const opened = []
  const errors = []

  let resolveFirst
  let resolveSecond
  const firstGate = new Promise((r) => { resolveFirst = r })
  const secondGate = new Promise((r) => { resolveSecond = r })

  const uiWorkspace = {
    connectWorkspace: async (wsId) => {
      if (wsId === 'ws-slow') {
        await firstGate
        return 'sess-slow'
      }
      await secondGate
      return 'sess-fast'
    },
    openSession: (sid) => opened.push(sid),
    startSession: () => {},
  }
  const getLayout = () => ({
    selectPanel: (id) => opened.push(`panel:${String(id)}`),
    toggleSidebar: () => {},
  })

  const launch1 = controller.begin()
  const p1 = enterWorkspaceBlankSession({
    workspaceId: 'ws-slow',
    uiWorkspace,
    getLayout,
    signal: launch1.signal,
    isCurrent: launch1.isCurrent,
    onError: (e) => errors.push(e),
  })

  // User immediately clicks a second workspace before the first resolves
  const launch2 = controller.begin()
  const p2 = enterWorkspaceBlankSession({
    workspaceId: 'ws-fast',
    uiWorkspace,
    getLayout,
    signal: launch2.signal,
    isCurrent: launch2.isCurrent,
    onError: (e) => errors.push(e),
  })

  assert.equal(launch1.signal.aborted, true)
  assert.equal(launch1.isCurrent(), false)
  assert.equal(launch2.isCurrent(), true)

  // Second resolves first, then slow first resolves later -> slow launch MUST NOT steal navigation
  resolveSecond()
  assert.equal(await p2, true)
  resolveFirst()
  assert.equal(await p1, false)
  assert.deepEqual(opened, ['sess-fast', 'panel:null'])
  assert.equal(errors.length, 0)

  // Failure case invokes onError and returns false
  const launch3 = controller.begin()
  const failed = await enterWorkspaceBlankSession({
    workspaceId: 'ws-broken',
    uiWorkspace: {
      connectWorkspace: async () => { throw new Error('connect failed') },
      openWorkspace: async () => { throw new Error('open failed') },
      openSession: () => {},
    },
    getLayout,
    signal: launch3.signal,
    isCurrent: launch3.isCurrent,
    onError: (e) => errors.push(e),
  })
  assert.equal(failed, false)
  assert.equal(errors.length, 1)
})

// ---------------------------------------------------------------------------
// 6. P1-4, P1-5, P1-6, P1-2, P2-3 regressions
// ---------------------------------------------------------------------------

test('P1-6: scheduleWhenServiceActive wakes on internal/status, async macrotask, and cleans up on dispose', async () => {
  // Case 1: wakes on internal/status alone (no internal/service, no ready)
  let serviceValue = undefined
  const listeners = new Map()
  const addListener = (event, fn) => {
    let bucket = listeners.get(event)
    if (!bucket) {
      bucket = new Set()
      listeners.set(event, bucket)
    }
    bucket.add(fn)
    return () => bucket.delete(fn)
  }
  const emit = (event) => {
    for (const fn of [...(listeners.get(event) ?? [])]) fn()
  }

  let started = 0
  let cleaned = 0
  const dispose1 = scheduleWhenServiceActive(
    {
      get: (name) => (name === 'myDesktopWidgets' ? serviceValue : undefined),
      on: addListener,
    },
    'myDesktopWidgets',
    () => {
      started += 1
      return () => {
        cleaned += 1
      }
    },
  )

  assert.equal(started, 0)
  assert.equal(listeners.get('internal/status')?.size ?? 0, 1)
  serviceValue = { ok: true }
  emit('internal/status')
  assert.equal(started, 1)
  assert.equal(listeners.get('internal/status')?.size ?? 0, 0)
  assert.equal(listeners.get('internal/service')?.size ?? 0, 0)
  assert.equal(listeners.get('ready')?.size ?? 0, 0)
  dispose1()
  assert.equal(cleaned, 1)

  // Case 2: wakes on async macrotask when no event fires
  let macroService = undefined
  let macroStarted = 0
  let macroCleaned = 0
  const dispose2 = scheduleWhenServiceActive(
    {
      get: (name) => (name === 'myDesktopWidgets' ? macroService : undefined),
      on: addListener,
    },
    'myDesktopWidgets',
    () => {
      macroStarted += 1
      return () => {
        macroCleaned += 1
      }
    },
  )

  queueMicrotask(() => {
    // Still unavailable during microtask; becomes available before setTimeout(0)
    macroService = { ok: true }
  })

  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(macroStarted, 1)
  dispose2()
  assert.equal(macroCleaned, 1)

  // Case 3: dispose before activation clears listeners and never starts
  const disposeListeners = new Map()
  let neverStarted = 0
  const dispose3 = scheduleWhenServiceActive(
    {
      get: () => undefined,
      on: (event, fn) => {
        let bucket = disposeListeners.get(event)
        if (!bucket) {
          bucket = new Set()
          disposeListeners.set(event, bucket)
        }
        bucket.add(fn)
        return () => bucket.delete(fn)
      },
    },
    'myDesktopWidgets',
    () => {
      neverStarted += 1
    },
  )
  dispose3()
  assert.equal(disposeListeners.get('internal/status')?.size ?? 0, 0)
  await new Promise((resolve) => setTimeout(resolve, 15))
  assert.equal(neverStarted, 0)
})

test('P1-4: built-in widgets guard preview polling, drop placebo retry, and handle pulse loading/error', () => {
  const recentSrc = readFileSync(
    new URL('../src/client/widgets/RecentSessionsWidget.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(!recentSrc.includes('setRetryTick'), 'RecentSessionsWidget must not use placebo setRetryTick')
  assert.ok(recentSrc.includes('isPreview = false'), 'RecentSessionsWidget must destructure isPreview')
  assert.ok(
    recentSrc.includes('if (isPreview || typeof document === \'undefined\') return undefined'),
    'RecentSessionsWidget must skip visibilitychange listener in preview mode',
  )
  assert.ok(
    recentSrc.includes('const timerActive = !isPreview && isDesktopActive && docVisible'),
    'RecentSessionsWidget must pause 60s timer in preview mode',
  )
  assert.ok(
    recentSrc.includes('onRetry !== undefined'),
    'RecentSessionsWidget must only render Retry button when real onRetry prop is supplied',
  )

  const approvalsSrc = readFileSync(
    new URL('../src/client/widgets/PendingApprovalsWidget.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(!approvalsSrc.includes('setRetryTick'), 'PendingApprovalsWidget must not use placebo setRetryTick')
  assert.ok(
    approvalsSrc.includes('onRetry !== undefined'),
    'PendingApprovalsWidget must only render Retry button when real onRetry prop is supplied',
  )

  const pulseSrc = readFileSync(
    new URL('../src/client/widgets/WorkspacePulseWidget.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(pulseSrc.includes('resolveWidgetDataState'), 'WorkspacePulseWidget must use resolveWidgetDataState')
  assert.ok(pulseSrc.includes('data-widget-state={dataState}'), 'WorkspacePulseWidget must expose data-widget-state')
  assert.ok(pulseSrc.includes("dataState === 'loading'"), 'WorkspacePulseWidget must render loading state')
  assert.ok(pulseSrc.includes("dataState === 'error'"), 'WorkspacePulseWidget must render error state')
  assert.ok(pulseSrc.includes('role="alert"'), 'WorkspacePulseWidget error state must use role="alert"')
})

test('P1-5, P1-2, P2-3: WidgetGalleryDrawer Escape stack & img safety, index.tsx ctx.effect wrapping & layoutRecovery', () => {
  const gallerySrc = readFileSync(
    new URL('../src/client/widgets/WidgetGalleryDrawer.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(gallerySrc.includes('useEscapeLayer(open, onClose)'), 'WidgetGalleryDrawer must use useEscapeLayer')
  assert.ok(
    !gallerySrc.includes("document.addEventListener('keydown'"),
    'WidgetGalleryDrawer must not attach raw keydown Escape listener',
  )
  assert.ok(
    gallerySrc.includes('referrerPolicy="no-referrer"'),
    'WidgetGalleryDrawer must set referrerPolicy="no-referrer" on plugin icons',
  )
  assert.ok(gallerySrc.includes('sanitizePluginIconUrl('), 'WidgetGalleryDrawer must guard group.iconUrl via sanitizePluginIconUrl')

  const indexSrc = readFileSync(
    new URL('../src/client/index.tsx', import.meta.url),
    'utf8',
  )
  const indexCodeOnly = indexSrc.replace(/\/\/.*$/gm, '')
  const injectMatches = [...indexCodeOnly.matchAll(/ctx\.slots\.inject\(/g)]
  assert.equal(injectMatches.length, 5, 'Expected 5 ctx.slots.inject calls in src/client/index.tsx')
  for (const match of injectMatches) {
    const start = Math.max(0, (match.index ?? 0) - 180)
    const preceding = indexCodeOnly.slice(start, match.index ?? 0)
    assert.ok(
      preceding.includes('ctx.effect('),
      `ctx.slots.inject at offset ${match.index} must be wrapped in ctx.effect(...)`,
    )
  }

  assert.ok(
    indexSrc.includes('layoutRecovery={state.layoutRecovery}'),
    'src/client/index.tsx must pass layoutRecovery to settings & manager UI',
  )
  assert.ok(
    indexSrc.includes('store.confirmResetLayoutRecovery(discoveredApps)'),
    'src/client/index.tsx must call confirmResetLayoutRecovery when layoutRecovery is active',
  )
  assert.ok(
    indexSrc.includes('const didReset = store.resetLayout(discoveredApps)'),
    'src/client/index.tsx must check resetLayout return value before toasting',
  )
})
