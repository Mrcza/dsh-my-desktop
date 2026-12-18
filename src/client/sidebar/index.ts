/**
 * Sidebar simplification exports for `@local/dsh-launchpad`.
 */
export {
  LAUNCHPAD_SIDEBAR_ENTRY_ATTR,
  SIDEBAR_SIMPLIFY_CSS,
  SIDEBAR_STYLE_MARKER,
  installSidebarSimplificationStyle,
} from './sidebar-style.ts'
export {
  LaunchpadSidebarIcon,
  type LaunchpadSidebarIconProps,
} from './LaunchpadSidebarIcon.tsx'
export {
  findLaunchpadSidebarButton,
  installSidebarAutoCollapseOnLaunchpadClick,
  isSidebarCollapsed,
  isSidebarDrawer,
  type SidebarAutoCollapseOptions,
} from './sidebar-auto-collapse.ts'
export {
  LEADING_HOME_BUTTON_ATTR,
  LEADING_HOME_BUTTON_CSS,
  LEADING_HOME_STYLE_MARKER,
  SHELL_LEADING_SELECTOR,
  installLeadingHomeButton,
  installLeadingHomeButtonStyle,
  type LeadingHomeButtonOptions,
  type LeadingHomeShortcutsSource,
} from './leading-home-button.ts'
