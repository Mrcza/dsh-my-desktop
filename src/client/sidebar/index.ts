/**
 * Sidebar simplification exports for `dsh-my-desktop`.
 */
export {
  MY_DESKTOP_SIDEBAR_ENTRY_ATTR,
  SIDEBAR_SIMPLIFY_CSS,
  SIDEBAR_STYLE_MARKER,
  installSidebarSimplificationStyle,
} from './sidebar-style.ts'
export {
  MyDesktopSidebarIcon,
  type MyDesktopSidebarIconProps,
} from './MyDesktopSidebarIcon.tsx'
export {
  findMyDesktopSidebarButton,
  installSidebarAutoCollapseOnMyDesktopClick,
  isSidebarCollapsed,
  isSidebarDrawer,
  type SidebarAutoCollapseOptions,
} from './sidebar-auto-collapse.ts'
export {
  findTopLeftNewSessionButton,
  installSidebarExpandOnNewSessionClick,
  type SidebarExpandOnNewSessionOptions,
} from './sidebar-expand-on-new-session.ts'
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
export {
  installHostEnhancementsController,
  type HostEnhancementsControllerOptions,
} from './host-enhancements-controller.ts'
