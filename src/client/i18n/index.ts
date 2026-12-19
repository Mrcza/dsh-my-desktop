/**
 * Bilingual locale helpers shared across all `@local/dsh-my-desktop` client UI
 * subsystems (desktop, widgets, spotlight composer, shortcuts, settings).
 */
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import type { DshLocaleService, TranslateFn } from '../dsh-types.ts'
import {
  EN_DICTIONARY,
  ZH_DICTIONARY,
  type MyDesktopLocaleKey,
} from './dictionaries.ts'

export {
  EN_DICTIONARY,
  MY_DESKTOP_DICTIONARIES,
  ZH_DICTIONARY,
  type MyDesktopLocaleKey,
} from './dictionaries.ts'

/** Typed MyDesktop translation function accepting any registered locale key. */
export type MyDesktopTranslateFn = (
  key: MyDesktopLocaleKey,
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
export function createFallbackTranslate(localeId?: string): MyDesktopTranslateFn {
  const dict: Record<string, string> = isChineseLocale(localeId) ? ZH_DICTIONARY : EN_DICTIONARY
  return (key, params) => {
    const raw = dict[key] ?? EN_DICTIONARY[key] ?? key
    return interpolateTemplate(raw, params)
  }
}

/**
 * Wrap an optional DSH slot `t` function so missing keys or absent `t` always
 * resolve cleanly against MyDesktop's built-in dictionaries.
 */
export function createMyDesktopTranslator(
  slotT: TranslateFn | undefined,
  localeId?: string,
): MyDesktopTranslateFn {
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
const NOOP_LOCALE_UNSUBSCRIBE = (): void => {}
const getServerLocale = (): string => 'en'

export function useMyDesktopLocale(
  localeService: DshLocaleService | undefined,
  slotT?: TranslateFn,
): { readonly localeId: string; readonly isZh: boolean; readonly t: MyDesktopTranslateFn } {
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      localeService ? localeService.subscribe(onStoreChange) : NOOP_LOCALE_UNSUBSCRIBE,
    [localeService],
  )
  const getSnapshot = useCallback(
    () =>
      localeService?.getSnapshot().active ??
      (typeof navigator !== 'undefined' ? navigator.language : 'en'),
    [localeService],
  )
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerLocale)
  const isZh = isChineseLocale(snapshot)
  const t = useMemo(
    () => createMyDesktopTranslator(slotT, snapshot),
    [slotT, snapshot],
  )
  return { localeId: snapshot, isZh, t }
}
