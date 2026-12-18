/**
 * MyDesktop global shortcut registration & panel toggle controller.
 *
 * Registers `my-desktop.open` with DSH's native `ctx.shortcuts` service using
 * verified conflict-free defaults across all DSH profiles (avoiding DSH's
 * reserved `desktop:linux` `primary+KeyH` check and unsupported `web:linux`
 * combos) and cleanly toggles between MyDesktop and the active workspace.
 */
import { MY_DESKTOP_DEFAULT_SHORTCUTS } from '../../shared/shortcut-restore.ts'
import {
  MY_DESKTOP_PANEL_ID,
  MY_DESKTOP_SHORTCUT_ID,
  type ShortcutPlatform,
} from '../../shared/types.ts'
import type { DshClientContext, DshLayoutService, DshShortcutsService } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'

export { MY_DESKTOP_DEFAULT_SHORTCUTS } from '../../shared/shortcut-restore.ts'

/**
 * Toggle between the MyDesktop desktop panel and the active Conversation workspace.
 * @param layout - DSH layout service.
 */
export function toggleMyDesktopPanel(layout: DshLayoutService | undefined): void {
  if (!layout) return
  const active = layout.panelInfo.getSnapshot().activePanelId
  if (active === MY_DESKTOP_PANEL_ID) {
    layout.selectPanel(null)
  } else {
    layout.selectPanel(MY_DESKTOP_PANEL_ID)
  }
}

/**
 * Format keycap tokens from `DshShortcutCatalogEntry.keys` into a compact readable string.
 */
export function formatShortcutKeys(
  keys: readonly string[],
  platform: ShortcutPlatform = 'macos',
): string {
  if (keys.length === 0) return ''
  if (platform === 'macos') {
    return keys.join('')
  }
  return keys.join(' ').replace(/\s*\+\s*/gu, '+')
}

/**
 * Read the currently active display string for `my-desktop.open`, or `undefined` if unbound.
 */
export function getMyDesktopShortcutHint(
  shortcuts: DshShortcutsService | undefined,
): string | undefined {
  if (!shortcuts) return undefined
  const entry = shortcuts.catalog.getSnapshot().find((row) => row.id === MY_DESKTOP_SHORTCUT_ID)
  if (!entry || entry.keys.length === 0) return undefined
  return formatShortcutKeys(entry.keys, shortcuts.platform)
}

/**
 * Register the `my-desktop.open` command with `ctx.shortcuts`.
 * Returns an idempotent disposer that unregisters cleanly on plugin unload.
 */
export function registerMyDesktopShortcut(
  ctx: DshClientContext,
  t: MyDesktopTranslateFn,
): () => void {
  const shortcuts = ctx.get('shortcuts')
  if (!shortcuts) return () => {}

  try {
    return shortcuts.register({
      id: MY_DESKTOP_SHORTCUT_ID,
      label: () => t('shortcut.commandLabel'),
      aliases: ['mydesktop', 'my-desktop', 'desktop', 'home', '桌面', '应用桌面'],
      defaults: MY_DESKTOP_DEFAULT_SHORTCUTS,
      regions: ['page', 'editable'],
      modals: ['sidebar'],
      resolve: ({ modal }) => {
        if (modal !== null && modal !== 'sidebar') {
          return { status: 'pass' }
        }
        return {
          status: 'handled',
          run: () => {
            toggleMyDesktopPanel(ctx.get('layout') ?? ctx.layout)
          },
        }
      },
    })
  } catch (error) {
    console.warn('[dsh-my-desktop] failed to register my-desktop.open shortcut:', error)
    return () => {}
  }
}
