/**
 * Barrel exports for Launchpad's bottom iOS Spotlight Pill and native embedded
 * DSH composer lifecycle.
 */
export {
  LAUNCHPAD_SPOTLIGHT_RETAIN_SOURCE,
  useEmbeddedBlankSession,
  type EmbeddedBlankSessionStatus,
  type UseEmbeddedBlankSessionOptions,
  type UseEmbeddedBlankSessionResult,
} from './useEmbeddedBlankSession.ts'

export {
  LaunchpadComposerSlot,
  SpotlightChatPill,
  type LaunchpadComposerSlotOwnerProps,
  type SpotlightChatPillProps,
  type SpotlightDraftInfo,
} from './SpotlightChatPill.tsx'
