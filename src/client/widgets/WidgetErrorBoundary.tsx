/**
 * Per-widget-instance React ErrorBoundary isolating third-party or runtime
 * widget crashes so a faulty widget NEVER crashes the MyDesktop desktop.
 */
import React from 'react'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'

export interface WidgetErrorBoundaryProps {
  readonly widgetTitle: string
  readonly widgetId: string
  readonly resetKey: number
  /** Compact single-row layout for short 1-row cards (e.g. `2x1`) so actions never clip. */
  readonly compact?: boolean
  /** Narrow single-column vertical layout for `1x2` cards (`58-80px` wide). */
  readonly narrow?: boolean
  /** Error reported externally (for example when DSH's inner SlotErrorBoundary abdicates an entry). */
  readonly externalError?: string | null
  /** Optional explanation shown when direct retry cannot reproduce host-private context. */
  readonly degradedHint?: string | null
  readonly onRetry: () => void
  readonly onReload?: () => void
  readonly onRemove: () => void
  readonly onError?: (error: unknown) => void
  readonly t: MyDesktopTranslateFn
  readonly children: React.ReactNode
}

interface WidgetErrorBoundaryState {
  readonly hasError: boolean
  readonly errorMessage: string | null
}

/**
 * Standalone frosted fallback card shown when a widget throws or its slot entry abdicates.
 * Exported so `WidgetCard` can reuse the exact same error presentation for slot abdication
 * and explicit reload degradation.
 */
export function WidgetCrashFallback({
  widgetTitle,
  errorMessage,
  degradedHint,
  compact = false,
  narrow = false,
  onRetry,
  onReload,
  onRemove,
  t,
}: {
  readonly widgetTitle: string
  readonly errorMessage: string | null
  readonly degradedHint?: string | null
  readonly compact?: boolean
  readonly narrow?: boolean
  readonly onRetry?: () => void
  readonly onReload?: () => void
  readonly onRemove: () => void
  readonly t: MyDesktopTranslateFn
}): React.ReactElement {
  // In compact 1-row strips (`2x1`) or narrow 1-column cards (`1x2`), cap actions to at most
  // 2 buttons (prefer Retry over Reload when both are present) so buttons stay legible without clipping.
  const showReloadButton = Boolean(onReload) && ((!compact && !narrow) || !onRetry)
  const fallbackClassName = [
    'dsh-lp-widget-fallback',
    compact ? 'is-compact' : '',
    narrow ? 'is-narrow' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={fallbackClassName}
      role="alert"
      data-my-desktop-widget-error="true"
      data-compact={compact ? 'true' : undefined}
      data-narrow={narrow ? 'true' : undefined}
    >
      {!compact && (
        <div className="dsh-lp-widget-fallback-icon" aria-hidden="true">
          <svg
            viewBox="0 0 20 20"
            width={narrow ? '15' : '18'}
            height={narrow ? '15' : '18'}
            fill="none"
          >
            <path
              d="M10 2.75L17.6 16a1 1 0 0 1-.86 1.5H3.26A1 1 0 0 1 2.4 16L10 2.75Z"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M10 7.5v4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="10" cy="14" r="0.9" fill="currentColor" />
          </svg>
        </div>
      )}
      <div className="dsh-lp-widget-fallback-copy" title={errorMessage ?? widgetTitle}>
        <div className="dsh-lp-widget-fallback-title">{t('widget.error.title')}</div>
        <div className="dsh-lp-widget-fallback-sub" title={errorMessage ?? widgetTitle}>
          {degradedHint ?? widgetTitle}
        </div>
      </div>
      <div className="dsh-lp-widget-fallback-actions" data-no-drag="true">
        {onRetry && (
          <button
            type="button"
            className="dsh-lp-pill-btn dsh-lp-pill-btn--subtle"
            onClick={onRetry}
          >
            {t('widget.error.retry')}
          </button>
        )}
        {showReloadButton && onReload && (
          <button
            type="button"
            className="dsh-lp-pill-btn dsh-lp-pill-btn--primary"
            onClick={onReload}
          >
            {t('widget.error.reload')}
          </button>
        )}
        <button
          type="button"
          className="dsh-lp-pill-btn dsh-lp-pill-btn--danger"
          onClick={onRemove}
        >
          {t('widget.error.remove')}
        </button>
      </div>
    </div>
  )
}

/**
 * Isolated per-widget React ErrorBoundary with deterministic Retry, Reload, and Remove actions.
 */
export class WidgetErrorBoundary extends React.Component<
  WidgetErrorBoundaryProps,
  WidgetErrorBoundaryState
> {
  constructor(props: WidgetErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, errorMessage: null }
  }

  static getDerivedStateFromError(error: unknown): WidgetErrorBoundaryState {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : typeof error === 'string' && error.trim().length > 0
          ? error
          : 'Widget render failed'
    return { hasError: true, errorMessage: message }
  }

  override componentDidCatch(error: unknown): void {
    console.error(`[dsh-my-desktop] widget "${this.props.widgetId}" crashed:`, error)
    this.props.onError?.(error)
  }

  override componentDidUpdate(prevProps: WidgetErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: null })
    }
  }

  private readonly handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: null })
    this.props.onRetry()
  }

  override render(): React.ReactNode {
    const activeError = this.state.hasError
      ? this.state.errorMessage
      : (this.props.externalError ?? null)

    if (this.state.hasError || activeError !== null) {
      return (
        <WidgetCrashFallback
          widgetTitle={this.props.widgetTitle}
          errorMessage={activeError}
          degradedHint={this.props.degradedHint}
          compact={this.props.compact}
          narrow={this.props.narrow}
          onRetry={this.handleRetry}
          onReload={this.props.onReload}
          onRemove={this.props.onRemove}
          t={this.props.t}
        />
      )
    }

    return this.props.children
  }
}
