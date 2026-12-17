/**
 * Volatile Host `Config` schema for `@local/dsh-launchpad`.
 *
 * Every field is marked `.volatile()` so layout edits, background updates,
 * icon customizations, visibility changes, and displaced shortcut records
 * live-sync through DSH `configForms` without restarting the plugin.
 */
import z, { type Schema, type SchemasteryFactory } from '@deepseek-ai/schemastery'
import type { LaunchpadHostConfig } from '../shared/types.ts'

/** Canonical default values for every volatile Host Config field. */
export const DEFAULT_LAUNCHPAD_HOST_CONFIG: LaunchpadHostConfig = {
  openOnStartup: false,
  layoutJson: '',
  backgroundJson: '',
  iconOverridesJson: '{}',
  visibilityJson: '{}',
  displacedShortcutsJson: '[]',
}

/**
 * Construct the Launchpad Host `Config` schema against a supplied Schemastery
 * factory so unit tests can verify defaults and `.volatile()` flags without
 * requiring DSH's peer-singleton `@deepseek-ai/schemastery` in local `node_modules`.
 *
 * @param schemastery - `@deepseek-ai/schemastery` default factory (or faithful test stub).
 * @returns Validated volatile object schema for `LaunchpadHostConfig`.
 */
export function createLaunchpadConfigSchema(
  schemastery: SchemasteryFactory,
): Schema<LaunchpadHostConfig> {
  return schemastery.object({
    openOnStartup: schemastery
      .boolean()
      .default(DEFAULT_LAUNCHPAD_HOST_CONFIG.openOnStartup)
      .description('Automatically open the Launchpad desktop on DSH startup.')
      .volatile(),
    layoutJson: schemastery
      .string()
      .default(DEFAULT_LAUNCHPAD_HOST_CONFIG.layoutJson)
      .description('Serialized DesktopLayoutV1 JSON persisted in canonical 5x4 coordinates.')
      .volatile(),
    backgroundJson: schemastery
      .string()
      .default(DEFAULT_LAUNCHPAD_HOST_CONFIG.backgroundJson)
      .description('Serialized BackgroundConfig JSON (preset, local wallpaper fit mode, scrim, blur).')
      .volatile(),
    iconOverridesJson: schemastery
      .string()
      .default(DEFAULT_LAUNCHPAD_HOST_CONFIG.iconOverridesJson)
      .description('Serialized per-app icon title and palette overrides JSON.')
      .volatile(),
    visibilityJson: schemastery
      .string()
      .default(DEFAULT_LAUNCHPAD_HOST_CONFIG.visibilityJson)
      .description('Serialized hidden app and opted-in background plugin visibility lists JSON.')
      .volatile(),
    displacedShortcutsJson: schemastery
      .string()
      .default(DEFAULT_LAUNCHPAD_HOST_CONFIG.displacedShortcutsJson)
      .description('Serialized original bindings of shortcuts displaced by Launchpad for bidirectional restore.')
      .volatile(),
  })
}

/** Live volatile plugin configuration exported by the Host entrypoint. */
export const Config: Schema<LaunchpadHostConfig> = createLaunchpadConfigSchema(z)
