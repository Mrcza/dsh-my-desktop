/**
 * Barrel exports for MyDesktop's Open Widget Ecosystem, 4 built-in boutique
 * widgets (`my-desktop:clock`, `my-desktop:recent-sessions`,
 * `my-desktop:workspace-pulse`, `my-desktop:pending-approvals`), and scoped
 * ecosystem stylesheet.
 */
import React from 'react'
import { MY_DESKTOP_LOCALE_NS, MY_DESKTOP_WIDGET_SLOT } from '../../shared/types.ts'
import type { DshClientContext } from '../dsh-types.ts'
import { createMyDesktopTranslator } from '../i18n/index.ts'
import {
  CLOCK_WIDGET_ID,
  ClockWidget,
  createClockWidgetMeta,
  type BuiltinClockWidgetProps,
} from './ClockWidget.tsx'
import {
  PENDING_APPROVALS_WIDGET_ID,
  PendingApprovalsWidget,
  createPendingApprovalsWidgetMeta,
  type BuiltinPendingApprovalsWidgetProps,
} from './PendingApprovalsWidget.tsx'
import {
  RECENT_SESSIONS_WIDGET_ID,
  RecentSessionsWidget,
  createRecentSessionsWidgetMeta,
  type BuiltinRecentSessionsWidgetProps,
} from './RecentSessionsWidget.tsx'
import {
  WORKSPACE_PULSE_WIDGET_ID,
  WorkspacePulseWidget,
  createWorkspacePulseWidgetMeta,
  type BuiltinWorkspacePulseWidgetProps,
} from './WorkspacePulseWidget.tsx'
import { MY_DESKTOP_STYLE_MODULES } from '../styles/index.ts'
import type { MyDesktopWidgetRegistryHandle } from './widget-registry.ts'

/** @deprecated Modular styles are now composed centrally in `src/client/styles/index.ts`. */
export const ECOSYS_CSS: string = MY_DESKTOP_STYLE_MODULES.widgets

export {
  MAX_WIDGET_SETTINGS_FIELDS,
  MAX_WIDGET_TEXT_LENGTH,
  createMyDesktopWidgetRegistry,
  resolveWidgetConfig,
  sanitizeWidgetSettings,
  type MyDesktopWidgetRegistryHandle,
  type WidgetSlotCrashRecord,
} from './widget-registry.ts'

export {
  WidgetCrashFallback,
  WidgetErrorBoundary,
  type WidgetErrorBoundaryProps,
} from './WidgetErrorBoundary.tsx'

export { WidgetCard, type WidgetCardProps } from './WidgetCard.tsx'

export {
  WidgetGalleryDrawer,
  type WidgetGalleryDrawerProps,
} from './WidgetGalleryDrawer.tsx'

export {
  CLOCK_WIDGET_ID,
  ClockWidget,
  createClockWidgetMeta,
  type BuiltinClockWidgetProps,
} from './ClockWidget.tsx'

export {
  RECENT_SESSIONS_WIDGET_ID,
  RecentSessionsWidget,
  createRecentSessionsWidgetMeta,
  type BuiltinRecentSessionsWidgetProps,
} from './RecentSessionsWidget.tsx'

export {
  WORKSPACE_PULSE_WIDGET_ID,
  WorkspacePulseWidget,
  createWorkspacePulseWidgetMeta,
  type BuiltinWorkspacePulseWidgetProps,
} from './WorkspacePulseWidget.tsx'

export {
  PENDING_APPROVALS_WIDGET_ID,
  PendingApprovalsWidget,
  createPendingApprovalsWidgetMeta,
  type BuiltinPendingApprovalsWidgetProps,
} from './PendingApprovalsWidget.tsx'

export {
  WIDGET_PREVIEW_NATURAL_DIMENSIONS,
  computeAnalogHandAngles,
  computeMsUntilNextMinute,
  computeWidgetPreviewGeometry,
  enterSessionWithSidebar,
  enterWorkspaceBlankSession,
  expandSidebarIfCollapsed,
  formatRelativeSessionTime,
  isHostSidebarCollapsed,
  isPreviewWidgetInstance,
  resolveClockLayoutVariant,
  resolveClockStyle,
  selectPendingApprovalSessions,
  shouldClockTickEverySecond,
  type AnalogClockAngles,
  type ClockLayoutVariant,
  type EnterSessionWithSidebarOptions,
  type EnterWorkspaceBlankSessionOptions,
  type PendingApprovalRow,
  type PendingApprovalSelection,
  type SelectPendingApprovalSessionsOptions,
  type WidgetPreviewGeometry,
} from './widget-helpers.ts'

export interface RegisterBuiltinWidgetsOptions {
  readonly getInstalledAppCount?: () => number
  readonly subscribeInstalledAppCount?: (listener: () => void) => () => void
  readonly onStartNewChat?: () => void
}

/**
 * Register all 4 built-in MyDesktop widgets (`my-desktop:clock`,
 * `my-desktop:recent-sessions`, `my-desktop:workspace-pulse`,
 * `my-desktop:pending-approvals`) covering all 6 standard sizes
 * (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`).
 *
 * Returns a single idempotent disposer that removes both metadata and slot entries.
 */
export function registerBuiltinWidgets(
  ctx: DshClientContext,
  registry: MyDesktopWidgetRegistryHandle,
  options: RegisterBuiltinWidgetsOptions = {},
): () => void {
  const slotT = ctx.locale.bind(MY_DESKTOP_LOCALE_NS)
  const liveT = (
    key: Parameters<ReturnType<typeof createMyDesktopTranslator>>[0],
    params?: Record<string, string | number>,
  ): string => createMyDesktopTranslator(slotT, ctx.locale.getSnapshot().active)(key, params)
  const getUiWorkspace = () => ctx.get('uiWorkspace')
  const getLayout = () => ctx.get('layout') ?? ctx.layout

  const BoundClockWidget = (props: BuiltinClockWidgetProps): React.ReactElement =>
    React.createElement(ClockWidget, { ...props, localeService: ctx.locale })

  const BoundRecentSessionsWidget = (props: BuiltinRecentSessionsWidgetProps): React.ReactElement =>
    React.createElement(RecentSessionsWidget, {
      ...props,
      localeService: ctx.locale,
      getUiWorkspace,
      getLayout,
      ...(options.onStartNewChat ? { onStartNewChat: options.onStartNewChat } : {}),
    })

  const BoundWorkspacePulseWidget = (props: BuiltinWorkspacePulseWidgetProps): React.ReactElement =>
    React.createElement(WorkspacePulseWidget, {
      ...props,
      localeService: ctx.locale,
      getUiWorkspace,
      getLayout,
      ...(options.getInstalledAppCount ? { getInstalledAppCount: options.getInstalledAppCount } : {}),
      ...(options.subscribeInstalledAppCount
        ? { subscribeInstalledAppCount: options.subscribeInstalledAppCount }
        : {}),
      ...(options.onStartNewChat ? { onStartNewChat: options.onStartNewChat } : {}),
    })

  const BoundPendingApprovalsWidget = (
    props: BuiltinPendingApprovalsWidgetProps,
  ): React.ReactElement =>
    React.createElement(PendingApprovalsWidget, {
      ...props,
      localeService: ctx.locale,
      getUiWorkspace,
      getLayout,
    })

  const disposeSlotInject = ctx.slots.inject(MY_DESKTOP_WIDGET_SLOT, () => {
    const disposeClockMeta = registry.registerMeta(createClockWidgetMeta(liveT))
    const disposeClockSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: CLOCK_WIDGET_ID,
        order: 10,
        label: () => liveT('widget.clock.title'),
        locale: MY_DESKTOP_LOCALE_NS,
      },
      BoundClockWidget,
    )

    const disposeRecentMeta = registry.registerMeta(createRecentSessionsWidgetMeta(liveT))
    const disposeRecentSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: RECENT_SESSIONS_WIDGET_ID,
        order: 20,
        label: () => liveT('widget.recent.title'),
        locale: MY_DESKTOP_LOCALE_NS,
      },
      BoundRecentSessionsWidget,
    )

    const disposePulseMeta = registry.registerMeta(createWorkspacePulseWidgetMeta(liveT))
    const disposePulseSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: WORKSPACE_PULSE_WIDGET_ID,
        order: 30,
        label: () => liveT('widget.pulse.title'),
        locale: MY_DESKTOP_LOCALE_NS,
      },
      BoundWorkspacePulseWidget,
    )

    const disposeApprovalsMeta = registry.registerMeta(createPendingApprovalsWidgetMeta(liveT))
    const disposeApprovalsSlot = ctx.slots.register(
      {
        name: MY_DESKTOP_WIDGET_SLOT,
        id: PENDING_APPROVALS_WIDGET_ID,
        order: 40,
        label: () => liveT('widget.approvals.title'),
        locale: MY_DESKTOP_LOCALE_NS,
      },
      BoundPendingApprovalsWidget,
    )

    return () => {
      disposeApprovalsSlot()
      disposeApprovalsMeta()
      disposePulseSlot()
      disposePulseMeta()
      disposeRecentSlot()
      disposeRecentMeta()
      disposeClockSlot()
      disposeClockMeta()
    }
  })

  return () => {
    disposeSlotInject()
  }
}
