/**
 * Pure accessible name/description helper for the collapsed Spotlight pill.
 *
 * Ensures screen readers announce unsent draft text or attachment counts
 * instead of hiding them behind a static `aria-label`.
 */

export interface SpotlightPillAccessibilityParams {
  readonly openAriaLabel: string
  readonly draftPrefix: string
  readonly draftText: string
  readonly attachmentCount: number
  readonly maxPreviewLength?: number
}

export interface SpotlightPillAccessibility {
  readonly hasDraft: boolean
  readonly draftSummary: string | null
  readonly ariaLabel: string
  readonly ariaDescription: string | null
}

function truncateDraftPreview(text: string, maxLength: number): string {
  const singleLine = text.replace(/\s+/gu, ' ').trim()
  if (singleLine.length <= maxLength) return singleLine
  return `${singleLine.slice(0, Math.max(1, maxLength - 1))}…`
}

export function buildSpotlightPillAccessibility(
  params: SpotlightPillAccessibilityParams,
): SpotlightPillAccessibility {
  const {
    openAriaLabel,
    draftPrefix,
    draftText,
    attachmentCount,
    maxPreviewLength = 42,
  } = params
  const trimmed = draftText.trim()
  const safeAttachments = Number.isFinite(attachmentCount) && attachmentCount > 0
    ? Math.floor(attachmentCount)
    : 0

  if (trimmed.length === 0 && safeAttachments === 0) {
    return {
      hasDraft: false,
      draftSummary: null,
      ariaLabel: openAriaLabel,
      ariaDescription: null,
    }
  }

  let draftSummary: string
  if (trimmed.length > 0 && safeAttachments > 0) {
    draftSummary = `${draftPrefix}${truncateDraftPreview(trimmed, maxPreviewLength)} (+${safeAttachments})`
  } else if (trimmed.length > 0) {
    draftSummary = `${draftPrefix}${truncateDraftPreview(trimmed, maxPreviewLength)}`
  } else {
    draftSummary = `${draftPrefix}[${safeAttachments}]`
  }

  return {
    hasDraft: true,
    draftSummary,
    ariaLabel: `${openAriaLabel} — ${draftSummary}`,
    ariaDescription: draftSummary,
  }
}
