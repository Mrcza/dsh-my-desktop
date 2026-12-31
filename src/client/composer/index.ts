/**
 * Barrel exports for MyDesktop's bottom iOS Spotlight Pill, 2-in-1 Global
 * Quick Search, and native embedded DSH composer lifecycle.
 */
export {
  MY_DESKTOP_SPOTLIGHT_RETAIN_SOURCE,
  useEmbeddedBlankSession,
  type EmbeddedBlankSessionStatus,
  type UseEmbeddedBlankSessionOptions,
  type UseEmbeddedBlankSessionResult,
} from './useEmbeddedBlankSession.ts'

export {
  MAX_HANDED_OFF_SESSION_IDS,
  isSessionSubmittedSnapshot,
  isWorkspaceSnapshotPending,
  recordHandedOffSessionId,
  resolveBlankSessionError,
  subscribeUntilWorkspacesHydrated,
  type BlankSessionErrorCode,
} from './blank-session-logic.ts'

export {
  searchSpotlightItems,
  scoreFuzzyFields,
  scoreFuzzyToken,
  type SpotlightSearchInput,
  type SpotlightSearchItem,
  type SpotlightSearchKind,
} from './spotlight-search.ts'

export {
  MyDesktopComposerSlot,
  SpotlightChatPill,
  type MyDesktopComposerSlotOwnerProps,
  type SpotlightChatPillProps,
  type SpotlightDraftInfo,
  type SpotlightMode,
} from './SpotlightChatPill.tsx'
