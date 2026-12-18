/**
 * Barrel exports for MyDesktop's bottom iOS Spotlight Pill and native embedded
 * DSH composer lifecycle.
 */
export {
  MY_DESKTOP_SPOTLIGHT_RETAIN_SOURCE,
  useEmbeddedBlankSession,
  type EmbeddedBlankSessionStatus,
  type UseEmbeddedBlankSessionOptions,
  type UseEmbeddedBlankSessionResult,
} from './useEmbeddedBlankSession.ts'

export {
  MyDesktopComposerSlot,
  SpotlightChatPill,
  type MyDesktopComposerSlotOwnerProps,
  type SpotlightChatPillProps,
  type SpotlightDraftInfo,
} from './SpotlightChatPill.tsx'
