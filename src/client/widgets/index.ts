/**
 * Barrel exports for MyDesktop's Open Widget Ecosystem, built-in boutique
 * widgets (`my-desktop:clock`, `my-desktop:recent-sessions`,
 * `my-desktop:workspace-pulse`), and scoped ecosystem stylesheet.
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
  createMyDesktopWidgetRegistry,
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
  WIDGET_PREVIEW_NATURAL_DIMENSIONS,
  computeAnalogHandAngles,
  computeMsUntilNextMinute,
  computeWidgetPreviewGeometry,
  formatRelativeSessionTime,
  resolveClockLayoutVariant,
  resolveClockStyle,
  shouldClockTickEverySecond,
  type AnalogClockAngles,
  type ClockLayoutVariant,
  type WidgetPreviewGeometry,
} from './widget-helpers.ts'

export interface RegisterBuiltinWidgetsOptions {
  readonly getInstalledAppCount?: () => number
  readonly subscribeInstalledAppCount?: (listener: () => void) => () => void
  readonly onStartNewChat?: () => void
}

/**
 * Register all 3 built-in MyDesktop widgets (`my-desktop:clock`,
 * `my-desktop:recent-sessions`, `my-desktop:workspace-pulse`) covering all 6
 * standard sizes (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`).
 *
 * Returns a single idempotent disposer that removes both metadata and slot entries.
 */
export function registerBuiltinWidgets(
  ctx: DshClientContext,
  registry: MyDesktopWidgetRegistryHandle,
  options: RegisterBuiltinWidgetsOptions = {},
): () => void {
  const slotT = ctx.locale.bind(MY_DESKTOP_LOCALE_NS)
  const liveT = (key: Parameters<ReturnType<typeof createMyDesktopTranslator>>[0], params?: Record<string, string | number>): string =>
    createMyDesktopTranslator(slotT, ctx.locale.getSnapshot().active)(key, params)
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

    return () => {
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
