/**
 * Pure helper coordinating "New Chat" triggers from desktop widgets.
 *
 * Opens the bottom Spotlight composer only when Spotlight is enabled in user
 * preferences and its mounted opener confirms expansion; otherwise falls back
 * directly to DSH's native session creation and closes the desktop panel.
 */

export interface StartNewChatDeps {
  readonly showSpotlight: boolean
  readonly openSpotlight?: (() => boolean) | null
  readonly startSession?: (() => void) | null
  readonly selectPanel?: ((panelId: string | null) => void) | null
}

/**
 * Trigger Spotlight chat if enabled and available; otherwise start a native DSH
 * session and leave the MyDesktop panel (`selectPanel(null)`).
 */
export function startNewChatOrOpenSpotlight(deps: StartNewChatDeps): 'spotlight' | 'session' {
  if (deps.showSpotlight && deps.openSpotlight?.() === true) {
    return 'spotlight'
  }
  deps.startSession?.()
  deps.selectPanel?.(null)
  return 'session'
}
