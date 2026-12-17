/**
 * Bilingual locale helpers shared across all `@local/dsh-launchpad` client UI
 * subsystems (desktop, widgets, spotlight composer, shortcuts, settings).
 */
import { useMemo, useSyncExternalStore } from 'react'
import type { DshLocaleService, TranslateFn } from '../dsh-types.ts'
import {
  EN_DICTIONARY,
  ZH_DICTIONARY,
  type LaunchpadLocaleKey,
} from './dictionaries.ts'

export {
  EN_DICTIONARY,
  LAUNCHPAD_DICTIONARIES,
  ZH_DICTIONARY,
  type LaunchpadLocaleKey,
} from './dictionaries.ts'

/** Typed Launchpad translation function accepting any registered locale key. */
export type LaunchpadTranslateFn = (
  key: LaunchpadLocaleKey,
  params?: Record<string, string | number>,
) => string

/** Interpolate `{name}` placeholders in a localized template string. */
export function interpolateTemplate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name]
    return value === undefined ? match : String(value)
  })
}

/** Resolve whether a locale id should prefer Chinese copy. */
export function isChineseLocale(localeId: string | undefined): boolean {
  return typeof localeId === 'string' && localeId.toLowerCase().startsWith('zh')
}

/**
 * Create a local fallback translator when DSH's slot `t` prop is unavailable
 * (e.g., standalone drawers, portals, or unit tests).
 */
export function createFallbackTranslate(localeId?: string): LaunchpadTranslateFn {
  const dict: Record<string, string> = isChineseLocale(localeId) ? ZH_DICTIONARY : EN_DICTIONARY
  return (key, params) => {
    const raw = dict[key] ?? EN_DICTIONARY[key] ?? key
    return interpolateTemplate(raw, params)
  }
}

/**
 * Wrap an optional DSH slot `t` function so missing keys or absent `t` always
 * resolve cleanly against Launchpad's built-in dictionaries.
 */
export function createLaunchpadTranslator(
  slotT: TranslateFn | undefined,
  localeId?: string,
): LaunchpadTranslateFn {
  const fallback = createFallbackTranslate(localeId)
  if (!slotT) return fallback
  return (key, params) => {
    const resolved = slotT(key, params)
    if (!resolved || resolved === key) {
      return fallback(key, params)
    }
    return resolved
  }
}

/**
 * React hook subscribing to `ctx.locale` and returning `{ localeId, isZh, t }`.
 * Re-renders whenever the user switches DSH language in Settings.
 */
export function useLaunchpadLocale(
  localeService: DshLocaleService | undefined,
  slotT?: TranslateFn,
): { readonly localeId: string; readonly isZh: boolean; readonly t: LaunchpadTranslateFn } {
  const snapshot = useSyncExternalStore(
    (onStoreChange) => (localeService ? localeService.subscribe(onStoreChange) : () => {}),
    () => localeService?.getSnapshot().active ?? (typeof navigator !== 'undefined' ? navigator.language : 'en'),
    () => 'en',
  )
  const isZh = isChineseLocale(snapshot)
  const t = useMemo(
    () => createLaunchpadTranslator(slotT, snapshot),
    [slotT, snapshot],
  )
  return { localeId: snapshot, isZh, t }
}
