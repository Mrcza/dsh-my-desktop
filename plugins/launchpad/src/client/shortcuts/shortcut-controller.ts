/**
 * Launchpad global shortcut registration & panel toggle controller.
 *
 * Registers `launchpad.open` with DSH's native `ctx.shortcuts` service using
 * verified conflict-free defaults across all DSH profiles (avoiding DSH's
 * reserved `desktop:linux` `primary+KeyH` check and unsupported `web:linux`
 * combos) and cleanly toggles between Launchpad and the active workspace.
 */
import { LAUNCHPAD_DEFAULT_SHORTCUTS } from '../../shared/shortcut-restore.ts'
import {
  LAUNCHPAD_PANEL_ID,
  LAUNCHPAD_SHORTCUT_ID,
  type ShortcutPlatform,
} from '../../shared/types.ts'
import type { DshClientContext, DshLayoutService, DshShortcutsService } from '../dsh-types.ts'
import type { LaunchpadTranslateFn } from '../i18n/index.ts'

export { LAUNCHPAD_DEFAULT_SHORTCUTS } from '../../shared/shortcut-restore.ts'

/**
 * Toggle between the Launchpad desktop panel and the active Conversation workspace.
 * @param layout - DSH layout service.
 */
export function toggleLaunchpadPanel(layout: DshLayoutService | undefined): void {
  if (!layout) return
  const active = layout.panelInfo.getSnapshot().activePanelId
  if (active === LAUNCHPAD_PANEL_ID) {
    layout.selectPanel(null)
  } else {
    layout.selectPanel(LAUNCHPAD_PANEL_ID)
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
 * Read the currently active display string for `launchpad.open`, or `undefined` if unbound.
 */
export function getLaunchpadShortcutHint(
  shortcuts: DshShortcutsService | undefined,
): string | undefined {
  if (!shortcuts) return undefined
  const entry = shortcuts.catalog.getSnapshot().find((row) => row.id === LAUNCHPAD_SHORTCUT_ID)
  if (!entry || entry.keys.length === 0) return undefined
  return formatShortcutKeys(entry.keys, shortcuts.platform)
}

/**
 * Register the `launchpad.open` command with `ctx.shortcuts`.
 * Returns an idempotent disposer that unregisters cleanly on plugin unload.
 */
export function registerLaunchpadShortcut(
  ctx: DshClientContext,
  t: LaunchpadTranslateFn,
): () => void {
  const shortcuts = ctx.get('shortcuts')
  if (!shortcuts) return () => {}

  try {
    return shortcuts.register({
      id: LAUNCHPAD_SHORTCUT_ID,
      label: () => t('shortcut.commandLabel'),
      aliases: ['launchpad', 'desktop', 'home', '桌面', '应用桌面'],
      defaults: LAUNCHPAD_DEFAULT_SHORTCUTS,
      regions: ['page', 'editable'],
      modals: ['sidebar'],
      resolve: ({ modal }) => {
        if (modal !== null && modal !== 'sidebar') {
          return { status: 'pass' }
        }
        return {
          status: 'handled',
          run: () => {
            toggleLaunchpadPanel(ctx.get('layout') ?? ctx.layout)
          },
        }
      },
    })
  } catch (error) {
    console.warn('[dsh-launchpad] failed to register launchpad.open shortcut:', error)
    return () => {}
  }
}
