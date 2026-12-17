/**
 * Barrel exports for Launchpad global shortcut registration and recorder UI.
 */
export {
  LAUNCHPAD_DEFAULT_SHORTCUTS,
  formatShortcutKeys,
  getLaunchpadShortcutHint,
  registerLaunchpadShortcut,
  toggleLaunchpadPanel,
} from './shortcut-controller.ts'

export {
  ShortcutRecorder,
  type ShortcutRecorderProps,
} from './ShortcutRecorder.tsx'
