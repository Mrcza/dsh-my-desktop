/**
 * Bottom iOS Spotlight Pill + 2-in-1 Global Quick Search & Silky Native DSH
 * Composer (`SpotlightChatPill`) and its session-maybe slot occupant
 * (`MyDesktopComposerSlot`).
 *
 * Collapsed: centered 44px translucent glass pill with spark/search glyph,
 * localized placeholder, subtle shortcut hint, and live unsent-draft indicator
 * dot + truncated preview snippet when collapsed with unsent text.
 *
 * Expanded: 320ms spring-eased morph into a centered frosted glass card with
 * an ultra-lightweight segmented top switcher:
 * - **AI Chat**: mounts DSH's real `conversation.content` factory without any
 *   DOM/input interference, preserving zero-workspace picker flows, draft
 *   persistence, and smooth transition into the live conversation on send.
 * - **Quick Search**: real-time fuzzy matching across installed plugins/apps,
 *   recent sessions, and workspaces with Up/Down arrow highlight + Enter launch.
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  MY_DESKTOP_COMPOSER_SLOT,
  type DiscoveredApp,
  type GlassStylePreset,
  type IconOverridesMap,
} from '../../shared/types.ts'
import type {
  DshComposerSlotProps,
  DshInputActions,
  DshInputState,
  DshLayoutService,
  DshSessionListState,
  DshSessionsClientService,
  DshUiWorkspaceService,
  DshWorkspaceSnapshot,
  DshWorkspacesClientService,
  RenderSlotFn,
  SessionProviderComponent,
} from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { handleRovingSelectionKeyDown } from '../a11y/roving-selection.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import {
  createEscDoubleCloseGuard,
  hasOpenComposerPopover,
} from './composer-popover.ts'
import {
  buildSpotlightPillAccessibility,
} from './spotlight-pill-a11y.ts'
import {
  searchSpotlightItems,
  type SpotlightSearchItem,
} from './spotlight-search.ts'
import { useEmbeddedBlankSession } from './useEmbeddedBlankSession.ts'
import {
  createLatestLaunchController,
  enterSessionWithSidebar,
  enterWorkspaceBlankSession,
} from '../widgets/widget-helpers.ts'

export type SpotlightMode = 'chat' | 'search'

export interface SpotlightDraftInfo {
  readonly text: string
  readonly attachmentCount: number
}

/** Owner props passed through `renderSlot('my-desktop.composer', ownerProps)`. */
export interface MyDesktopComposerSlotOwnerProps extends DshComposerSlotProps {
  /** When false, keeps observing draft/submission state without rendering composer DOM. */
  readonly expanded?: boolean
  readonly onDraftInfoChange?: (info: SpotlightDraftInfo) => void
  readonly pendingPrompt?: string | null
  readonly onPendingPromptConsumed?: () => void
}

/**
 * Apply a queued Quick Prompt through DSH's public `inputActions.setDraft(text)` API.
 * Consumes `pendingPrompt` ONLY after `setDraft` succeeds without throwing.
 */
export function applyPendingPromptToInputActions(
  pendingPrompt: string | null | undefined,
  inputActions: DshInputActions | undefined,
  onConsumed?: () => void,
): boolean {
  if (!pendingPrompt || typeof inputActions?.setDraft !== 'function') {
    return false
  }
  try {
    inputActions.setDraft(pendingPrompt)
  } catch {
    return false
  }
  onConsumed?.()
  return true
}

/**
 * Extract plain draft text safely from DSH's live `InputState` (`draft: string`)
 * as well as structural variants (`draft: { text }`, `text: string`).
 */
function extractDraftText(input: DshInputState | undefined): string {
  if (input === undefined) return ''
  const rawDraft: unknown = input.draft
  if (typeof rawDraft === 'string') return rawDraft
  if (typeof rawDraft === 'object' && rawDraft !== null && 'text' in rawDraft) {
    const nested: unknown = (rawDraft as { readonly text?: unknown }).text
    if (typeof nested === 'string') return nested
  }
  return typeof input.text === 'string' ? input.text : ''
}

function extractAttachmentCount(input: DshInputState | undefined): number {
  if (input === undefined) return 0
  if ('attachmentIds' in input) {
    const ids: unknown = (input as { readonly attachmentIds?: unknown }).attachmentIds
    if (Array.isArray(ids)) return ids.length
  }
  return Array.isArray(input.attachments) ? input.attachments.length : 0
}

interface SpotlightViewsProps {
  readonly renderSlot: RenderSlotFn
  readonly useSession: DshComposerSlotProps['useSession']
}

/**
 * Local `views` slot component passed to `conversation.content`.
 *
 * While the session is still blank, delegates to `conversation.session` so DSH's
 * `DefaultConversationViews` binds `localStorage` draft persistence (while rendering
 * `null` visually). The instant a prompt is submitted, returns `null` so no chat
 * transcript flashes inside the Spotlight card during handoff.
 */
function SpotlightHeroViews({ renderSlot, useSession }: SpotlightViewsProps): React.ReactElement | null {
  const stillBlank = useSession
    ? (useSession(
        (s) => s.blank && !s.promptAttempted && s.pendingSubmissions.length === 0 && !s.running,
      ) ?? true)
    : true

  if (!stillBlank) return null
  return <>{renderSlot('conversation.session', { view: 'chat' })}</>
}

const SPOTLIGHT_FACTORY_SLOTS = { views: SpotlightHeroViews } as const

/**
 * Slot component registered into `my-desktop.composer` (`scope: 'session-maybe'`).
 * Receives real DSH `useSession`, `useInput`, and `renderFactorySlot` inside `SessionProvider`.
 */
export function MyDesktopComposerSlot({
  sessionId,
  useSession,
  useInput,
  inputActions,
  renderFactorySlot,
  onWorkspaceSelected,
  onDraftChange,
  onDraftInfoChange,
  onSessionSubmitted,
  pendingPrompt,
  onPendingPromptConsumed,
  expanded = true,
}: MyDesktopComposerSlotOwnerProps): React.ReactElement | null {
  const session = useSession ? useSession((s) => s) : undefined
  const input = useInput ? useInput((s) => s) : undefined

  const draftText = extractDraftText(input)
  const attachmentCount = extractAttachmentCount(input)

  useEffect(() => {
    onDraftChange?.(draftText)
    onDraftInfoChange?.({ text: draftText, attachmentCount })
  }, [draftText, attachmentCount, onDraftChange, onDraftInfoChange])

  useEffect(() => {
    if (!expanded || !pendingPrompt) return
    applyPendingPromptToInputActions(pendingPrompt, inputActions, onPendingPromptConsumed)
  }, [expanded, pendingPrompt, inputActions, onPendingPromptConsumed])

  const submitted =
    sessionId !== undefined &&
    session !== undefined &&
    (!session.blank ||
      session.promptAttempted ||
      session.pendingSubmissions.length > 0 ||
      session.running)

  useEffect(() => {
    if (submitted && sessionId !== undefined) {
      onSessionSubmitted?.(sessionId)
    }
  }, [submitted, sessionId, onSessionSubmitted])

  if (!expanded || !renderFactorySlot) return null

  return (
    <div className="dsh-lp-spotlight-composer-host" data-spotlight-composer="true">
      {renderFactorySlot(
        'conversation.content',
        {
          variant: 'embedded',
          phase: 'hero',
          hero: true,
          onWorkspaceSelected,
        },
        {
          slots: SPOTLIGHT_FACTORY_SLOTS,
        },
      )}
    </div>
  )
}

export interface SpotlightChatPillProps {
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  /** Controlled expanded state (optional; falls back to internal state when omitted). */
  readonly expanded?: boolean
  readonly onExpandedChange?: (expanded: boolean) => void
  /** Requested initial tab when opening Spotlight (`'chat'` or `'search'`). */
  readonly initialMode?: SpotlightMode
  readonly isDesktopActive?: boolean
  readonly getSessions: () => DshSessionsClientService | undefined
  readonly getWorkspaces: () => DshWorkspacesClientService | undefined
  readonly getUiWorkspace: () => DshUiWorkspaceService | undefined
  readonly getLayout: () => DshLayoutService | undefined
  readonly renderSlot?: RenderSlotFn
  readonly SessionProvider?: SessionProviderComponent
  /** Discovered apps for Quick Search fuzzy matching. */
  readonly discoveredApps?: readonly DiscoveredApp[]
  /** Icon overrides so Quick Search matches user-customized display names. */
  readonly iconOverrides?: IconOverridesMap
  /** Launch callback when selecting an app from Quick Search. */
  readonly onActivateApp?: (app: DiscoveredApp) => void
  /** Active locale ID for localized workspace names in Quick Search. */
  readonly localeId?: string
  /** Optional prompt text queued by Quick Prompts widget to pre-fill into composer. */
  readonly pendingPrompt?: string | null
  readonly onPendingPromptConsumed?: () => void
  /** Optional keycap hint displayed at the right edge of the collapsed pill. */
  readonly shortcutHint?: string
  readonly t: MyDesktopTranslateFn
}

function truncatePreview(text: string, maxLength = 42): string {
  const singleLine = text.replace(/\s+/gu, ' ').trim()
  if (singleLine.length <= maxLength) return singleLine
  return `${singleLine.slice(0, maxLength - 1)}…`
}



function SearchKindGlyph({
  kind,
  running,
}: {
  readonly kind: SpotlightSearchItem['kind']
  readonly running?: boolean
}): React.ReactElement {
  if (kind === 'app') {
    return (
      <span className="dsh-lp-spotlight-result-icon is-app" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
          <rect x="2.25" y="2.25" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.35" />
          <rect x="9" y="2.25" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.35" />
          <rect x="2.25" y="9" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.35" />
          <rect x="9" y="9" width="4.75" height="4.75" rx="1.4" stroke="currentColor" strokeWidth="1.35" />
        </svg>
      </span>
    )
  }
  if (kind === 'workspace') {
    return (
      <span className="dsh-lp-spotlight-result-icon is-workspace" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
          <path
            d="M2.25 4.75A1.5 1.5 0 0 1 3.75 3.25h2.7l1.3 1.5h4.5a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-8.5a1.5 1.5 0 0 1-1.5-1.5v-6.5Z"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className={`dsh-lp-spotlight-result-icon is-session${running ? ' is-running' : ''}`} aria-hidden="true">
      <span className={`dsh-lp-spotlight-session-dot${running ? ' is-running' : ''}`} />
    </span>
  )
}

/**
 * Bottom iOS Spotlight Pill that morphs cleanly into a 2-in-1 AI Chat + Global Quick Search sheet.
 */
export function SpotlightChatPill({
  colorScheme,
  glassStyle = 'balanced',
  expanded: controlledExpanded,
  onExpandedChange,
  initialMode = 'chat',
  isDesktopActive = true,
  getSessions,
  getWorkspaces,
  getUiWorkspace,
  getLayout,
  renderSlot,
  SessionProvider,
  discoveredApps = [],
  iconOverrides = {},
  onActivateApp,
  localeId,
  pendingPrompt,
  onPendingPromptConsumed,
  shortcutHint = '/',
  t,
}: SpotlightChatPillProps): React.ReactElement {
  const [internalExpanded, setInternalExpanded] = useState(false)
  const expanded = controlledExpanded ?? internalExpanded
  const [mode, setMode] = useState<SpotlightMode>(initialMode)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeResultIndex, setActiveResultIndex] = useState(0)
  const [draftInfo, setDraftInfo] = useState<SpotlightDraftInfo>({ text: '', attachmentCount: 0 })
  const [wasEverOpened, setWasEverOpened] = useState(false)
  const [liveSessions, setLiveSessions] = useState<DshSessionListState | undefined>(() =>
    getSessions()?.list.getSnapshot(),
  )
  const [liveWorkspaces, setLiveWorkspaces] = useState<DshWorkspaceSnapshot | undefined>(() =>
    getWorkspaces()?.list.getSnapshot(),
  )

  const dialogRef = useRef<HTMLDivElement | null>(null)
  useFocusTrap(expanded, dialogRef, { skipInitialFocus: true, skipRestoreFocus: true })
  const pillRef = useRef<HTMLButtonElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const resultRefs = useRef<Map<number, HTMLButtonElement | null>>(new Map())
  const composingRef = useRef(false)
  const lastCompositionEndRef = useRef(0)
  const escGuardRef = useRef(createEscDoubleCloseGuard())
  const workspaceLaunchControllerRef = useRef(createLatestLaunchController())
  const prevExpandedRef = useRef(false)

  useEffect(() => {
    const controller = workspaceLaunchControllerRef.current
    return () => {
      controller.cancel()
    }
  }, [])

  const setExpanded = useCallback(
    (next: boolean): void => {
      if (controlledExpanded === undefined) {
        setInternalExpanded(next)
      }
      onExpandedChange?.(next)
    },
    [controlledExpanded, onExpandedChange],
  )

  const handleSubmittedCallback = useCallback((): void => {
    setDraftInfo({ text: '', attachmentCount: 0 })
    setExpanded(false)
  }, [setExpanded])

  const {
    sessionRef,
    status,
    errorMessage,
    ensureBlankSession,
    handleWorkspaceSelected,
    handleSessionSubmitted,
  } = useEmbeddedBlankSession({
    getSessions,
    getWorkspaces,
    getUiWorkspace,
    getLayout,
    onSubmitted: handleSubmittedCallback,
    t,
  })

  // Sync mode when Spotlight transitions from closed -> open.
  useEffect(() => {
    const wasOpen = prevExpandedRef.current
    prevExpandedRef.current = expanded
    if (expanded && !wasOpen) {
      setMode(pendingPrompt ? 'chat' : initialMode)
      setSearchQuery('')
      setActiveResultIndex(0)
      escGuardRef.current.reset()
    }
  }, [expanded, initialMode, pendingPrompt])

  // Switch to chat mode automatically if a Quick Prompt arrives while already open.
  useEffect(() => {
    if (expanded && pendingPrompt) {
      setMode('chat')
    }
  }, [expanded, pendingPrompt])

  // Lazily resolve/retain the blank session whenever Spotlight expands.
  useEffect(() => {
    if (!expanded) return
    setWasEverOpened(true)
    void ensureBlankSession()
  }, [expanded, ensureBlankSession])

  // Keep live sessions & workspaces snapshots fresh while Spotlight is expanded.
  useEffect(() => {
    if (!expanded) return undefined
    const sessionsSvc = getSessions()
    const workspacesSvc = getWorkspaces()
    setLiveSessions(sessionsSvc?.list.getSnapshot())
    setLiveWorkspaces(workspacesSvc?.list.getSnapshot())
    const unsubSessions = sessionsSvc?.list.subscribe(() => {
      setLiveSessions(sessionsSvc.list.getSnapshot())
    })
    const unsubWorkspaces = workspacesSvc?.list.subscribe(() => {
      setLiveWorkspaces(workspacesSvc.list.getSnapshot())
    })
    return () => {
      unsubSessions?.()
      unsubWorkspaces?.()
    }
  }, [expanded, getSessions, getWorkspaces])

  // Collapse cleanly if the user navigates away from MyDesktop via sidebar/shortcut.
  useEffect(() => {
    if (!isDesktopActive && expanded) {
      setExpanded(false)
    }
  }, [isDesktopActive, expanded, setExpanded])

  // Track IME composition and prevent same-keypress Esc double-close across capture -> bubble.
  useEffect(() => {
    if (!expanded || typeof document === 'undefined') return undefined

    const escGuard = escGuardRef.current
    const onCompStart = (): void => {
      composingRef.current = true
    }
    const onCompEnd = (): void => {
      composingRef.current = false
      lastCompositionEndRef.current = Date.now()
    }
    const onBlur = (): void => {
      composingRef.current = false
    }
    const onKeyDownCapture = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      escGuard.recordCapture(event, hasOpenComposerPopover(dialogRef.current))
    }
    const onKeyDownBubble = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (event.defaultPrevented) return
      if (event.isComposing || event.keyCode === 229 || composingRef.current) return
      if (Date.now() - lastCompositionEndRef.current < 40) return
      if (escGuard.shouldIgnoreBubble(event, hasOpenComposerPopover(dialogRef.current))) return
      event.preventDefault()
      setExpanded(false)
      pillRef.current?.focus({ preventScroll: true })
    }

    document.addEventListener('compositionstart', onCompStart, true)
    document.addEventListener('compositionend', onCompEnd, true)
    window.addEventListener('blur', onBlur)
    document.addEventListener('keydown', onKeyDownCapture, true)
    // Bubble phase so DSH's own popovers/command menus handle Esc first.
    document.addEventListener('keydown', onKeyDownBubble, false)
    return () => {
      composingRef.current = false
      escGuard.reset()
      document.removeEventListener('compositionstart', onCompStart, true)
      document.removeEventListener('compositionend', onCompEnd, true)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('keydown', onKeyDownCapture, true)
      document.removeEventListener('keydown', onKeyDownBubble, false)
    }
  }, [expanded, setExpanded])

  // Focus the active surface (composer editor in chat mode, search input in search mode).
  useEffect(() => {
    if (!expanded) return undefined
    const timer = window.setTimeout(() => {
      if (mode === 'search') {
        const inputEl = searchInputRef.current
        if (inputEl && document.activeElement !== inputEl) {
          inputEl.focus({ preventScroll: true })
        }
        return
      }
      const container = dialogRef.current
      if (!container) return
      const editable = container.querySelector<HTMLElement>(
        '[data-spotlight-composer="true"] [contenteditable="true"], [data-spotlight-composer="true"] textarea, [data-spotlight-composer="true"] input[type="text"]',
      )
      if (editable && document.activeElement !== editable) {
        editable.focus({ preventScroll: true })
      }
    }, 90)
    return () => {
      window.clearTimeout(timer)
    }
  }, [expanded, mode, sessionRef])



  const searchResults = useMemo(
    () =>
      searchSpotlightItems({
        query: searchQuery,
        apps: discoveredApps,
        iconOverrides,
        sessions: liveSessions,
        workspaces: liveWorkspaces,
        localeId,
        untitledSessionLabel: t('widget.recent.untitled'),
        maxResults: 12,
      }),
    [searchQuery, discoveredApps, iconOverrides, liveSessions, liveWorkspaces, localeId, t],
  )

  useEffect(() => {
    setActiveResultIndex(0)
  }, [searchQuery])

  useEffect(() => {
    if (activeResultIndex >= searchResults.length && searchResults.length > 0) {
      setActiveResultIndex(searchResults.length - 1)
    }
  }, [activeResultIndex, searchResults.length])

  useEffect(() => {
    if (!expanded || mode !== 'search') return
    const activeEl = resultRefs.current.get(activeResultIndex)
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [expanded, mode, activeResultIndex])

  const handleOpenPill = useCallback((): void => {
    setExpanded(true)
  }, [setExpanded])

  const handleCollapse = useCallback((): void => {
    setExpanded(false)
    pillRef.current?.focus({ preventScroll: true })
  }, [setExpanded])

  const handleLaunchSearchResult = useCallback(
    (item: SpotlightSearchItem): void => {
      setExpanded(false)
      if (item.kind === 'app' && item.app) {
        onActivateApp?.(item.app)
        return
      }
      if (item.kind === 'session' && item.sessionId) {
        enterSessionWithSidebar({
          sessionId: item.sessionId,
          uiWorkspace: getUiWorkspace(),
          getLayout,
        })
        return
      }
      if (item.kind === 'workspace' && item.workspaceId) {
        const launch = workspaceLaunchControllerRef.current.begin()
        void enterWorkspaceBlankSession({
          workspaceId: item.workspaceId,
          uiWorkspace: getUiWorkspace(),
          getLayout,
          signal: launch.signal,
          isCurrent: launch.isCurrent,
        })
      }
    },
    [setExpanded, onActivateApp, getUiWorkspace, getLayout],
  )

  const handleSearchInputKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>): void => {
      if (event.nativeEvent.isComposing || event.keyCode === 229 || composingRef.current) return
      if (event.key === 'ArrowDown') {
        if (searchResults.length === 0) return
        event.preventDefault()
        setActiveResultIndex((prev) => (prev + 1) % searchResults.length)
        return
      }
      if (event.key === 'ArrowUp') {
        if (searchResults.length === 0) return
        event.preventDefault()
        setActiveResultIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length)
        return
      }
      if (event.key === 'Enter') {
        const target = searchResults[activeResultIndex]
        if (!target) return
        event.preventDefault()
        handleLaunchSearchResult(target)
        return
      }
      if (event.key === 'Escape' && searchQuery.length > 0) {
        event.preventDefault()
        event.stopPropagation()
        setSearchQuery('')
      }
    },
    [searchResults, activeResultIndex, handleLaunchSearchResult, searchQuery],
  )

  const handleDraftInfoChange = useCallback((info: SpotlightDraftInfo): void => {
    setDraftInfo((prev) =>
      prev.text === info.text && prev.attachmentCount === info.attachmentCount ? prev : info,
    )
  }, [])

  const pillDraftDescId = useId()
  const searchListboxId = useId()
  const activeSearchOptionId =
    searchResults.length > 0 && activeResultIndex >= 0 && activeResultIndex < searchResults.length
      ? `${searchListboxId}-opt-${activeResultIndex}`
      : undefined
  const trimmedDraft = draftInfo.text.trim()
  const hasDraft = trimmedDraft.length > 0 || draftInfo.attachmentCount > 0

  const pillPreviewLabel = useMemo((): string => {
    if (trimmedDraft.length > 0) {
      return `${t('spotlight.draftPrefix')}${truncatePreview(trimmedDraft)}`
    }
    if (draftInfo.attachmentCount > 0) {
      return `${t('spotlight.draftPrefix')}[${draftInfo.attachmentCount}]`
    }
    return t('spotlight.placeholder')
  }, [trimmedDraft, draftInfo.attachmentCount, t])

  const pillA11y = useMemo(
    () =>
      buildSpotlightPillAccessibility({
        openAriaLabel: t('spotlight.openAria'),
        draftPrefix: t('spotlight.draftPrefix'),
        draftText: draftInfo.text,
        attachmentCount: draftInfo.attachmentCount,
      }),
    [t, draftInfo.text, draftInfo.attachmentCount],
  )

  const canMountComposer = Boolean(SessionProvider && renderSlot)
  const composerExpanded = expanded && mode === 'chat'
  const shouldKeepSessionTreeMounted =
    canMountComposer && (expanded || (wasEverOpened && sessionRef !== null))

  const composerOwnerProps = useMemo<Record<string, unknown>>(
    () => ({
      onWorkspaceSelected: handleWorkspaceSelected,
      onDraftInfoChange: handleDraftInfoChange,
      onSessionSubmitted: handleSessionSubmitted,
      pendingPrompt: composerExpanded ? pendingPrompt : null,
      onPendingPromptConsumed,
      expanded: composerExpanded,
    }),
    [
      handleWorkspaceSelected,
      handleDraftInfoChange,
      handleSessionSubmitted,
      pendingPrompt,
      onPendingPromptConsumed,
      composerExpanded,
    ],
  )

  const renderComposerTree = (): React.ReactNode => {
    if (!shouldKeepSessionTreeMounted || !SessionProvider || !renderSlot) return null
    const slotNode = renderSlot(MY_DESKTOP_COMPOSER_SLOT, composerOwnerProps)
    return (
      <SessionProvider
        session={sessionRef ?? undefined}
        empty={() => renderSlot(MY_DESKTOP_COMPOSER_SLOT, composerOwnerProps)}
      >
        {slotNode}
      </SessionProvider>
    )
  }

  const kindLabel = (kind: SpotlightSearchItem['kind']): string => {
    if (kind === 'app') return t('spotlight.search.kind.app')
    if (kind === 'workspace') return t('spotlight.search.kind.workspace')
    return t('spotlight.search.kind.session')
  }

  return (
    <>
      <div
        className={`dsh-lp-spotlight-dock${expanded ? ' is-expanded' : ''}`}
        data-color-scheme={colorScheme}
        data-glass-style={glassStyle}
      >
        <button
          ref={pillRef}
          type="button"
          className={`dsh-lp-spotlight-pill${hasDraft ? ' has-draft' : ''}`}
          aria-label={pillA11y.ariaLabel}
          aria-describedby={pillA11y.hasDraft ? pillDraftDescId : undefined}
          aria-expanded={expanded}
          aria-haspopup="dialog"
          onClick={handleOpenPill}
        >
          <span className="dsh-lp-spotlight-pill-leading" aria-hidden="true">
            {hasDraft ? (
              <span className="dsh-lp-spotlight-draft-dot" />
            ) : (
              <svg viewBox="0 0 18 18" width="15" height="15" fill="none">
                <path
                  d="M9 2.25L10.65 6.85L15.25 8.5L10.65 10.15L9 14.75L7.35 10.15L2.75 8.5L7.35 6.85L9 2.25Z"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </span>

          <span
            id={pillA11y.hasDraft ? pillDraftDescId : undefined}
            className="dsh-lp-spotlight-pill-text"
          >
            {pillPreviewLabel}
          </span>

          {draftInfo.attachmentCount > 0 && (
            <span className="dsh-lp-spotlight-attach-badge" aria-hidden="true">
              +{draftInfo.attachmentCount}
            </span>
          )}

          {shortcutHint && (
            <kbd className="dsh-lp-spotlight-kbd" aria-hidden="true">
              {shortcutHint}
            </kbd>
          )}
        </button>
      </div>

      {/* Expanded Spotlight Overlay */}
      {(() => {
        const overlay = (
          <div
            className={`dsh-lp-spotlight-backdrop${expanded ? ' is-open' : ''}`}
            data-color-scheme={colorScheme}
            data-glass-style={glassStyle}
            aria-hidden={!expanded}
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) {
                if (hasOpenComposerPopover(dialogRef.current)) return
                handleCollapse()
              }
            }}
          >
            <div
              ref={dialogRef}
              className={`dsh-lp-spotlight-sheet${expanded ? ' is-open' : ''}`}
              role="dialog"
              aria-modal={expanded}
              aria-label={t('spotlight.openAria')}
              data-spotlight-dialog="true"
              data-spotlight-mode={mode}
            >
              {/* Sleek top segmented bar: AI Chat <-> Quick Search + Close */}
              <div className="dsh-lp-spotlight-topbar">
                <div
                  className="dsh-lp-spotlight-tabs"
                  role="tablist"
                  aria-label={t('spotlight.openAria')}
                  onKeyDown={(event) => {
                    handleRovingSelectionKeyDown(event, {
                      currentIndex: mode === 'chat' ? 0 : 1,
                      count: 2,
                      itemSelector: '[role="tab"]',
                      onSelectIndex: (nextIndex) => {
                        setMode(nextIndex === 0 ? 'chat' : 'search')
                      },
                    })
                  }}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'chat'}
                    tabIndex={mode === 'chat' ? 0 : -1}
                    className={`dsh-lp-spotlight-tab${mode === 'chat' ? ' is-active' : ''}`}
                    onClick={() => {
                      setMode('chat')
                    }}
                  >
                    <svg viewBox="0 0 16 16" width="12.5" height="12.5" fill="none" aria-hidden="true">
                      <path
                        d="M8 2L9.45 6.05L13.5 7.5L9.45 8.95L8 13L6.55 8.95L2.5 7.5L6.55 6.05L8 2Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span>{t('spotlight.mode.chat')}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'search'}
                    tabIndex={mode === 'search' ? 0 : -1}
                    className={`dsh-lp-spotlight-tab${mode === 'search' ? ' is-active' : ''}`}
                    onClick={() => {
                      setMode('search')
                    }}
                  >
                    <svg viewBox="0 0 16 16" width="12.5" height="12.5" fill="none" aria-hidden="true">
                      <circle cx="7.2" cy="7.2" r="4.5" stroke="currentColor" strokeWidth="1.45" />
                      <path d="M10.6 10.6L13.6 13.6" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
                    </svg>
                    <span>{t('spotlight.mode.search')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="dsh-lp-icon-close-btn dsh-lp-spotlight-close-btn"
                  aria-label={t('spotlight.closeAria')}
                  title={`${t('spotlight.closeAria')} (${t('spotlight.escHint')})`}
                  onClick={handleCollapse}
                >
                  <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
                    <path
                      d="M4 4l8 8M12 4l-8 8"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>

              <div className="dsh-lp-spotlight-sheet-body">
                {mode === 'search' && expanded && (
                  <div className="dsh-lp-spotlight-search">
                    <div className="dsh-lp-spotlight-search-bar">
                      <svg
                        className="dsh-lp-spotlight-search-glyph"
                        viewBox="0 0 18 18"
                        width="16"
                        height="16"
                        fill="none"
                        aria-hidden="true"
                      >
                        <circle cx="8" cy="8" r="5.2" stroke="currentColor" strokeWidth="1.5" />
                        <path
                          d="M12 12l3.4 3.4"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                      <input
                        ref={searchInputRef}
                        type="text"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={searchResults.length > 0}
                        aria-controls={searchListboxId}
                        aria-activedescendant={activeSearchOptionId}
                        className="dsh-lp-spotlight-search-input"
                        value={searchQuery}
                        onChange={(event) => {
                          setSearchQuery(event.target.value)
                        }}
                        onKeyDown={handleSearchInputKeyDown}
                        placeholder={t('spotlight.search.placeholder')}
                        aria-label={t('spotlight.search.placeholder')}
                        autoComplete="off"
                        spellCheck={false}
                      />
                      {searchQuery.length > 0 && (
                        <button
                          type="button"
                          className="dsh-lp-spotlight-search-clear"
                          aria-label={t('spotlight.search.clearAria')}
                          onClick={() => {
                            setSearchQuery('')
                            searchInputRef.current?.focus({ preventScroll: true })
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>

                    <div className="dsh-lp-spotlight-search-meta">
                      <span>
                        {searchQuery.trim().length === 0
                          ? t('spotlight.search.quickJump')
                          : t('spotlight.search.resultsCount', { count: searchResults.length })}
                      </span>
                      <span className="dsh-lp-spotlight-search-hint">
                        {t('spotlight.search.navHint')}
                      </span>
                    </div>

                    {searchResults.length === 0 ? (
                      <div className="dsh-lp-spotlight-search-empty">
                        {t('spotlight.search.empty')}
                      </div>
                    ) : (
                      <div
                        id={searchListboxId}
                        className="dsh-lp-spotlight-results"
                        role="listbox"
                        data-spotlight-search-results="true"
                        aria-label={t('spotlight.mode.search')}
                      >
                        {searchResults.map((item, idx) => {
                          const active = idx === activeResultIndex
                          return (
                            <button
                              key={item.id}
                              id={`${searchListboxId}-opt-${idx}`}
                              ref={(el) => {
                                resultRefs.current.set(idx, el)
                              }}
                              type="button"
                              role="option"
                              tabIndex={-1}
                              aria-selected={active}
                              className={`dsh-lp-spotlight-result-row${active ? ' is-active' : ''}`}
                              onMouseEnter={() => {
                                setActiveResultIndex(idx)
                              }}
                              onClick={() => {
                                handleLaunchSearchResult(item)
                              }}
                            >
                              <SearchKindGlyph kind={item.kind} running={item.running} />
                              <span className="dsh-lp-spotlight-result-main">
                                <span className="dsh-lp-spotlight-result-title">{item.title}</span>
                                {item.subtitle && (
                                  <span className="dsh-lp-spotlight-result-sub">
                                    {item.subtitle}
                                  </span>
                                )}
                              </span>
                              <span className="dsh-lp-spotlight-result-kind">
                                {kindLabel(item.kind)}
                              </span>
                              {active && (
                                <kbd className="dsh-lp-spotlight-result-enter" aria-hidden="true">
                                  ↵
                                </kbd>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}

                {composerExpanded && status === 'loading' && sessionRef === null && (
                  <div className="dsh-lp-spotlight-status">{t('spotlight.loading')}</div>
                )}
                {composerExpanded && status === 'error' && errorMessage && (
                  <div className="dsh-lp-spotlight-status is-error" role="alert">
                    {errorMessage}
                  </div>
                )}
                {canMountComposer ? (
                  renderComposerTree()
                ) : (
                  composerExpanded && (
                    <div className="dsh-lp-spotlight-status">{t('spotlight.noWorkspaceHint')}</div>
                  )
                )}
              </div>
            </div>
          </div>
        )
        return typeof document !== 'undefined' ? createPortal(overlay, document.body) : overlay
      })()}
    </>
  )
}
