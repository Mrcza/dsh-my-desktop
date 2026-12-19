/**
 * Reactive controller for MyDesktop's 3 hot-toggleable DSH host DOM/style
 * enhancements (`simplifySidebar`, `autoCollapseSidebar`, `showLeadingHomeButton`).
 *
 * Subscribes to `preferences.hostIntegration` changes and immediately mounts or
 * hot-unloads each enhancement's `<style>`, event listener, and DOM button
 * without requiring a page reload — preventing conflicts with third-party
 * sidebar plugins like `dsh-better-sidebar`.
 */
import type { HostIntegrationPreferences } from '../../shared/types.ts'
import { installSidebarSimplificationStyle } from './sidebar-style.ts'
import {
  installSidebarAutoCollapseOnMyDesktopClick,
  type SidebarAutoCollapseOptions,
} from './sidebar-auto-collapse.ts'
import {
  installLeadingHomeButton,
  type LeadingHomeButtonOptions,
} from './leading-home-button.ts'

export interface HostEnhancementsControllerOptions {
  readonly getHostIntegration: () => HostIntegrationPreferences
  readonly subscribe: (listener: () => void) => () => void
  readonly doc?: Document
  readonly autoCollapseOptions: SidebarAutoCollapseOptions
  readonly leadingButtonOptions: LeadingHomeButtonOptions
  readonly installSimplifyStyle?: (doc?: Document) => () => void
  readonly installAutoCollapse?: (options: SidebarAutoCollapseOptions) => () => void
  readonly installLeadingButton?: (options: LeadingHomeButtonOptions) => () => void
}

/**
 * Install the reactive host-enhancements controller.
 * Returns an idempotent disposer that unsubscribes and tears down all active enhancements.
 */
export function installHostEnhancementsController(
  options: HostEnhancementsControllerOptions,
): () => void {
  const mountSimplify = options.installSimplifyStyle ?? installSidebarSimplificationStyle
  const mountAutoCollapse =
    options.installAutoCollapse ?? installSidebarAutoCollapseOnMyDesktopClick
  const mountLeadingButton = options.installLeadingButton ?? installLeadingHomeButton

  let disposeSimplify: (() => void) | null = null
  let disposeAutoCollapse: (() => void) | null = null
  let disposeLeadingButton: (() => void) | null = null
  let disposed = false

  const sync = (): void => {
    if (disposed) return
    const flags = options.getHostIntegration()

    if (flags.simplifySidebar) {
      if (!disposeSimplify) {
        disposeSimplify = mountSimplify(options.doc)
      }
    } else if (disposeSimplify) {
      const cleanup = disposeSimplify
      disposeSimplify = null
      cleanup()
    }

    if (flags.autoCollapseSidebar) {
      if (!disposeAutoCollapse) {
        disposeAutoCollapse = mountAutoCollapse(options.autoCollapseOptions)
      }
    } else if (disposeAutoCollapse) {
      const cleanup = disposeAutoCollapse
      disposeAutoCollapse = null
      cleanup()
    }

    if (flags.showLeadingHomeButton) {
      if (!disposeLeadingButton) {
        disposeLeadingButton = mountLeadingButton(options.leadingButtonOptions)
      }
    } else if (disposeLeadingButton) {
      const cleanup = disposeLeadingButton
      disposeLeadingButton = null
      cleanup()
    }
  }

  sync()
  const unsubscribe = options.subscribe(sync)

  return () => {
    if (disposed) return
    disposed = true
    unsubscribe()
    if (disposeSimplify) {
      const cleanup = disposeSimplify
      disposeSimplify = null
      cleanup()
    }
    if (disposeAutoCollapse) {
      const cleanup = disposeAutoCollapse
      disposeAutoCollapse = null
      cleanup()
    }
    if (disposeLeadingButton) {
      const cleanup = disposeLeadingButton
      disposeLeadingButton = null
      cleanup()
    }
  }
}
