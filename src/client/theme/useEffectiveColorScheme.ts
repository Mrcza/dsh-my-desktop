import { useEffect, useState } from 'react'
import type { DshClientContext, DshGlobalStandardProps } from '../dsh-types.ts'

function readBodyDarkTheme(): boolean | null {
  if (typeof document === 'undefined' || !document.body) return null
  return document.body.hasAttribute('data-ds-dark-theme')
}

/**
 * Resolve the effective light/dark color scheme across DSH versions.
 *
 * Combines DSH's reactive `useTheme` hook with a lightweight `MutationObserver`
 * on `document.body[data-ds-dark-theme]` so OS `prefers-color-scheme` changes
 * propagate reliably even on DSH builds where `useTheme` does not re-render
 * when the host toggles `data-ds-dark-theme` directly.
 */
export function useEffectiveColorScheme(
  ctx: Pick<DshClientContext, 'theme'>,
  useTheme?: DshGlobalStandardProps['useTheme'],
): 'light' | 'dark' {
  const themeColorScheme = useTheme?.((snap) => snap.active.colorScheme)
  const [bodyDark, setBodyDark] = useState<boolean | null>(() => readBodyDarkTheme())

  useEffect(() => {
    if (typeof document === 'undefined' || !document.body) return undefined
    const sync = (): void => {
      const next = document.body.hasAttribute('data-ds-dark-theme')
      setBodyDark((prev) => (prev === next ? prev : next))
    }
    sync()
    if (typeof MutationObserver === 'undefined') return undefined
    const observer = new MutationObserver(sync)
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['data-ds-dark-theme'],
    })
    return () => {
      observer.disconnect()
    }
  }, [])

  if (bodyDark === true) return 'dark'
  if (bodyDark === false) {
    return themeColorScheme === 'dark' ? 'dark' : 'light'
  }
  return themeColorScheme ?? ctx.theme?.getTheme().active.colorScheme ?? 'light'
}
