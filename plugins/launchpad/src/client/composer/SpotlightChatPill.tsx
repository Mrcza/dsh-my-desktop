/**
 * Bottom iOS Spotlight Pill + Silky Native DSH Composer (`SpotlightChatPill`)
 * and its session-maybe slot occupant (`LaunchpadComposerSlot`).
 *
 * Collapsed: centered 44px translucent glass pill with search/chat glyph,
 * localized placeholder, subtle shortcut hint, and live unsent-draft indicator
 * dot + truncated preview snippet when collapsed with unsent text.
 *
 * Expanded: 320ms spring-eased morph into a centered frosted glass card mounting
 * DSH's real `conversation.content` factory (`variant: 'embedded'`, `phase: 'hero'`,
 * `hero: true`) inside `SessionProvider`, preserving zero-workspace picker flows,
 * draft persistence, and smooth transition into the live conversation on send.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LAUNCHPAD_COMPOSER_SLOT } from '../../shared/types.ts'
import type {
  DshComposerSlotProps,
  DshInputState,
  DshLayoutService,
  DshSessionsClientService,
  DshUiWorkspaceService,
  DshWorkspacesClientService,
  RenderSlotFn,
  SessionProviderComponent,
} from '../dsh-types.ts'
import type { LaunchpadTranslateFn } from '../i18n/index.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { useEmbeddedBlankSession } from './useEmbeddedBlankSession.ts'

export interface SpotlightDraftInfo {
  readonly text: string
  readonly attachmentCount: number
}

/** Owner props passed through `renderSlot('launchpad.composer', ownerProps)`. */
export interface LaunchpadComposerSlotOwnerProps extends DshComposerSlotProps {
  /** When false, keeps observing draft/submission state without rendering composer DOM. */
  readonly expanded?: boolean
  readonly onDraftInfoChange?: (info: SpotlightDraftInfo) => void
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
 * Slot component registered into `launchpad.composer` (`scope: 'session-maybe'`).
 * Receives real DSH `useSession`, `useInput`, and `renderFactorySlot` inside `SessionProvider`.
 */
export function LaunchpadComposerSlot({
  sessionId,
  useSession,
  useInput,
  renderFactorySlot,
  onWorkspaceSelected,
  onDraftChange,
  onDraftInfoChange,
  onSessionSubmitted,
  expanded = true,
}: LaunchpadComposerSlotOwnerProps): React.ReactElement | null {
  const session = useSession ? useSession((s) => s) : undefined
  const input = useInput ? useInput((s) => s) : undefined

  const draftText = extractDraftText(input)
  const attachmentCount = extractAttachmentCount(input)

  useEffect(() => {
    onDraftChange?.(draftText)
    onDraftInfoChange?.({ text: draftText, attachmentCount })
  }, [draftText, attachmentCount, onDraftChange, onDraftInfoChange])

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
  /** Controlled expanded state (optional; falls back to internal state when omitted). */
  readonly expanded?: boolean
  readonly onExpandedChange?: (expanded: boolean) => void
  readonly isDesktopActive?: boolean
  readonly getSessions: () => DshSessionsClientService | undefined
  readonly getWorkspaces: () => DshWorkspacesClientService | undefined
  readonly getUiWorkspace: () => DshUiWorkspaceService | undefined
  readonly getLayout: () => DshLayoutService | undefined
  readonly renderSlot?: RenderSlotFn
  readonly SessionProvider?: SessionProviderComponent
  /** Optional keycap hint displayed at the right edge of the collapsed pill. */
  readonly shortcutHint?: string
  readonly t: LaunchpadTranslateFn
}

/**
 * Check whether any DSH popover, menu, listbox, or secondary modal is open
 * so `Esc` closes that popover first instead of collapsing Spotlight.
 */
function hasOpenComposerPopover(dialogEl: HTMLElement | null): boolean {
  if (typeof document === 'undefined') return false
  if (dialogEl?.querySelector('[aria-expanded="true"][aria-haspopup]') !== null) {
    return true
  }
  const floatingPopups = document.querySelectorAll(
    '[role="menu"], [role="listbox"], [data-dsh-menu="true"], [data-dsh-popover="true"]',
  )
  for (const node of floatingPopups) {
    if (node instanceof HTMLElement && node.offsetParent !== null) {
      return true
    }
  }
  const extraDialogs = document.querySelectorAll('[role="dialog"], [role="alertdialog"]')
  for (const node of extraDialogs) {
    if (node === dialogEl) continue
    if (node instanceof HTMLElement && node.dataset.spotlightDialog !== 'true' && node.offsetParent !== null) {
      return true
    }
  }
  return false
}

function truncatePreview(text: string, maxLength = 42): string {
  const singleLine = text.replace(/\s+/gu, ' ').trim()
  if (singleLine.length <= maxLength) return singleLine
  return `${singleLine.slice(0, maxLength - 1)}…`
}

/**
 * Bottom iOS Spotlight Pill that morphs cleanly into DSH's native Hero composer.
 */
export function SpotlightChatPill({
  colorScheme,
  expanded: controlledExpanded,
  onExpandedChange,
  isDesktopActive = true,
  getSessions,
  getWorkspaces,
  getUiWorkspace,
  getLayout,
  renderSlot,
  SessionProvider,
  shortcutHint,
  t,
}: SpotlightChatPillProps): React.ReactElement {
  const [internalExpanded, setInternalExpanded] = useState(false)
  const expanded = controlledExpanded ?? internalExpanded
  const [draftInfo, setDraftInfo] = useState<SpotlightDraftInfo>({ text: '', attachmentCount: 0 })
  const [wasEverOpened, setWasEverOpened] = useState(false)

  const dialogRef = useRef<HTMLDivElement | null>(null)
  useFocusTrap(expanded, dialogRef, { skipInitialFocus: true, skipRestoreFocus: true })
  const pillRef = useRef<HTMLButtonElement | null>(null)
  const composingRef = useRef(false)
  const lastCompositionEndRef = useRef(0)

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
  })

  // Lazily resolve/retain the blank session whenever Spotlight expands.
  useEffect(() => {
    if (!expanded) return
    setWasEverOpened(true)
    void ensureBlankSession()
  }, [expanded, ensureBlankSession])

  // Collapse cleanly if the user navigates away from Launchpad via sidebar/shortcut.
  useEffect(() => {
    if (!isDesktopActive && expanded) {
      setExpanded(false)
    }
  }, [isDesktopActive, expanded, setExpanded])

  // Track IME composition globally while expanded so Esc during composition never closes Spotlight.
  useEffect(() => {
    if (!expanded || typeof document === 'undefined') return undefined

    const onCompStart = (): void => {
      composingRef.current = true
    }
    const onCompEnd = (): void => {
      composingRef.current = false
      lastCompositionEndRef.current = Date.now()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (event.defaultPrevented) return
      if (event.isComposing || event.keyCode === 229 || composingRef.current) return
      if (Date.now() - lastCompositionEndRef.current < 40) return
      if (hasOpenComposerPopover(dialogRef.current)) return
      event.preventDefault()
      setExpanded(false)
      pillRef.current?.focus({ preventScroll: true })
    }

    document.addEventListener('compositionstart', onCompStart, true)
    document.addEventListener('compositionend', onCompEnd, true)
    // Bubble phase so DSH's own popovers/command menus handle Esc first.
    document.addEventListener('keydown', onKeyDown, false)
    return () => {
      document.removeEventListener('compositionstart', onCompStart, true)
      document.removeEventListener('compositionend', onCompEnd, true)
      document.removeEventListener('keydown', onKeyDown, false)
    }
  }, [expanded, setExpanded])

  // Focus the composer editor gently after expanding.
  useEffect(() => {
    if (!expanded) return undefined
    const timer = window.setTimeout(() => {
      const container = dialogRef.current
      if (!container) return
      const editable = container.querySelector<HTMLElement>(
        '[contenteditable="true"], textarea, input[type="text"]',
      )
      if (editable && document.activeElement !== editable) {
        editable.focus({ preventScroll: true })
      }
    }, 90)
    return () => {
      window.clearTimeout(timer)
    }
  }, [expanded, sessionRef])

  const handleOpenPill = useCallback((): void => {
    setExpanded(true)
  }, [setExpanded])

  const handleCollapse = useCallback((): void => {
    setExpanded(false)
    pillRef.current?.focus({ preventScroll: true })
  }, [setExpanded])

  const handleDraftInfoChange = useCallback((info: SpotlightDraftInfo): void => {
    setDraftInfo((prev) =>
      prev.text === info.text && prev.attachmentCount === info.attachmentCount ? prev : info,
    )
  }, [])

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

  const canMountComposer = Boolean(SessionProvider && renderSlot)
  const shouldKeepSessionTreeMounted = canMountComposer && (expanded || (wasEverOpened && sessionRef !== null))

  const composerOwnerProps = useMemo<Record<string, unknown>>(
    () => ({
      onWorkspaceSelected: handleWorkspaceSelected,
      onDraftInfoChange: handleDraftInfoChange,
      onSessionSubmitted: handleSessionSubmitted,
      expanded,
    }),
    [handleWorkspaceSelected, handleDraftInfoChange, handleSessionSubmitted, expanded],
  )

  const renderComposerTree = (): React.ReactNode => {
    if (!shouldKeepSessionTreeMounted || !SessionProvider || !renderSlot) return null
    const slotNode = renderSlot(LAUNCHPAD_COMPOSER_SLOT, composerOwnerProps)
    return (
      <SessionProvider
        session={sessionRef ?? undefined}
        empty={() => renderSlot(LAUNCHPAD_COMPOSER_SLOT, composerOwnerProps)}
      >
        {slotNode}
      </SessionProvider>
    )
  }

  return (
    <>
      <div
        className={`dsh-lp-spotlight-dock${expanded ? ' is-expanded' : ''}`}
        data-color-scheme={colorScheme}
      >
        <button
          ref={pillRef}
          type="button"
          className={`dsh-lp-spotlight-pill${hasDraft ? ' has-draft' : ''}`}
          aria-label={t('spotlight.openAria')}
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

          <span className="dsh-lp-spotlight-pill-text">{pillPreviewLabel}</span>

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

      {/* Expanded Spotlight Overlay (keeps one stable SessionProvider tree when mounted) */}
      <div
        className={`dsh-lp-spotlight-backdrop${expanded ? ' is-open' : ''}`}
        data-color-scheme={colorScheme}
        aria-hidden={!expanded}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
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
        >
          <div className="dsh-lp-spotlight-sheet-bar">
            <div className="dsh-lp-spotlight-sheet-badge">
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
                <path
                  d="M8 1.8L9.5 6L13.7 7.5L9.5 9L8 13.2L6.5 9L2.3 7.5L6.5 6L8 1.8Z"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
              <span>{t('spotlight.placeholder')}</span>
            </div>
            <div className="dsh-lp-spotlight-sheet-controls">
              <span className="dsh-lp-spotlight-esc-hint">{t('spotlight.escHint')}</span>
              <button
                type="button"
                className="dsh-lp-icon-close-btn"
                aria-label={t('spotlight.closeAria')}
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
          </div>

          <div className="dsh-lp-spotlight-sheet-body">
            {expanded && status === 'loading' && sessionRef === null && (
              <div className="dsh-lp-spotlight-status">{t('spotlight.loading')}</div>
            )}
            {expanded && status === 'error' && errorMessage && (
              <div className="dsh-lp-spotlight-status is-error" role="alert">
                {errorMessage}
              </div>
            )}
            {canMountComposer ? (
              renderComposerTree()
            ) : (
              expanded && (
                <div className="dsh-lp-spotlight-status">{t('spotlight.noWorkspaceHint')}</div>
              )
            )}
          </div>
        </div>
      </div>
    </>
  )
}
