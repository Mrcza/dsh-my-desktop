/**
 * Barrel exports for MyDesktop global shortcut registration and recorder UI.
 */
export {
  MY_DESKTOP_DEFAULT_SHORTCUTS,
  formatShortcutKeys,
  getMyDesktopShortcutHint,
  registerMyDesktopShortcut,
  toggleMyDesktopPanel,
} from './shortcut-controller.ts'

export {
  ShortcutRecorder,
  type ShortcutRecorderProps,
} from './ShortcutRecorder.tsx'
