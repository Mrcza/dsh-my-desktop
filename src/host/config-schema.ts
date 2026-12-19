/**
 * Volatile Host `Config` schema for `@local/dsh-my-desktop`.
 *
 * Every field is marked `.volatile()` so layout edits, background updates,
 * icon customizations, visibility changes, and displaced shortcut records
 * live-sync through DSH `configForms` without restarting the plugin.
 */
import z, { type Schema, type SchemasteryFactory } from '@deepseek-ai/schemastery'
import { CANONICAL_GRID_COLS, type MyDesktopHostConfig } from '../shared/types.ts'

/** Canonical default values for every volatile Host Config field. */
export const DEFAULT_MY_DESKTOP_HOST_CONFIG: MyDesktopHostConfig = {
  openOnStartup: false,
  maxColumns: CANONICAL_GRID_COLS,
  autoAlign: false,
  layoutJson: '',
  backgroundJson: '',
  preferencesJson: '',
  iconOverridesJson: '{}',
  visibilityJson: '{}',
  displacedShortcutsJson: '[]',
}

/**
 * Construct the MyDesktop Host `Config` schema against a supplied Schemastery
 * factory so unit tests can verify defaults and `.volatile()` flags without
 * requiring DSH's peer-singleton `@deepseek-ai/schemastery` in local `node_modules`.
 *
 * @param schemastery - `@deepseek-ai/schemastery` default factory (or faithful test stub).
 * @returns Validated volatile object schema for `MyDesktopHostConfig`.
 */
export function createMyDesktopConfigSchema(
  schemastery: SchemasteryFactory,
): Schema<MyDesktopHostConfig> {
  return schemastery.object({
    openOnStartup: schemastery
      .boolean()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.openOnStartup)
      .description('Automatically open the MyDesktop desktop on DSH startup.')
      .volatile(),
    maxColumns: schemastery
      .union([schemastery.const(5), schemastery.const(6), schemastery.const(8)] as const)
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.maxColumns)
      .description('Maximum number of desktop columns shown on wide screens (5 spacious, 6 standard, or 8 compact).')
      .volatile(),
    autoAlign: schemastery
      .boolean()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.autoAlign)
      .description('Automatically keep desktop items compacted and aligned whenever layout changes.')
      .volatile(),
    layoutJson: schemastery
      .string()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.layoutJson)
      .description('Serialized DesktopLayoutV1 JSON persisted in canonical grid coordinates.')
      .volatile(),
    backgroundJson: schemastery
      .string()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.backgroundJson)
      .description('Serialized BackgroundConfig JSON (preset, local wallpaper fit mode, scrim, blur, vignette, saturation).')
      .volatile(),
    preferencesJson: schemastery
      .string()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.preferencesJson)
      .description('Serialized versioned MyDesktopPreferencesV1 JSON (light/dark wallpaper pair, appearance & dock preferences).')
      .volatile(),
    iconOverridesJson: schemastery
      .string()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.iconOverridesJson)
      .description('Serialized per-app icon title and palette overrides JSON.')
      .volatile(),
    visibilityJson: schemastery
      .string()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.visibilityJson)
      .description('Serialized hidden app and opted-in background plugin visibility lists JSON.')
      .volatile(),
    displacedShortcutsJson: schemastery
      .string()
      .default(DEFAULT_MY_DESKTOP_HOST_CONFIG.displacedShortcutsJson)
      .description('Serialized original bindings of shortcuts displaced by MyDesktop for bidirectional restore.')
      .volatile(),
  })
}

/** Live volatile plugin configuration exported by the Host entrypoint. */
export const Config: Schema<MyDesktopHostConfig> = createMyDesktopConfigSchema(z)
