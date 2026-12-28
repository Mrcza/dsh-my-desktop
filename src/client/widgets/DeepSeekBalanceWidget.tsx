/**
 * Built-in DeepSeek Balance, Daily Spend & Peak/Off-Peak widget
 * (`my-desktop:deepseek-balance`).
 *
 * Adaptive Apple iPadOS liquid-glass widget supporting `2x1`, `2x2` (default),
 * `3x2`, and `4x2`:
 * - `2x1`: Compact strip with balance, today's spend, peak/off-peak pill, countdown, and refresh
 * - `2x2`: Square card with hero balance, today's spend row, and peak/off-peak status + countdown
 * - `3x2` / `4x2`: Wide dashboard adding granted/topped-up split and a 24h peak/off-peak timeline bar
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  MY_DESKTOP_PANEL_ID,
  type DeepSeekBalanceSnapshot,
  type DeepSeekPricingStatus,
  type MyDesktopWidgetMeta,
  type MyDesktopWidgetOwnerProps,
} from '../../shared/types.ts'
import {
  computeDeepSeekPricingStatus,
  formatBeijingDate,
  formatCurrencySymbol,
  formatMicrosToDecimal,
  formatPricingCountdown,
  formatPricingCountdownCompact,
  parseDecimalToMicros,
} from '../../shared/deepseek-pricing.ts'
import type { DshGlobalStandardProps, DshLocaleService, TranslateFn } from '../dsh-types.ts'
import { useMyDesktopLocale, type MyDesktopTranslateFn } from '../i18n/index.ts'
import {
  fetchDeepSeekBalance,
  notifyDeepSeekBalanceChanged,
  subscribeDeepSeekBalanceChanged,
} from './deepseek-client.ts'
import { BUILTIN_WIDGET_PLUGIN_NAME } from './widget-registry.ts'
import { computeMsUntilNextMinute } from './widget-helpers.ts'

export const DEEPSEEK_BALANCE_WIDGET_ID = 'my-desktop:deepseek-balance' as const

export interface BuiltinDeepSeekBalanceWidgetProps
  extends MyDesktopWidgetOwnerProps,
    DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly localeService?: DshLocaleService
}

const VALID_REFRESH_INTERVALS = new Set([30, 60, 300])

function resolveRefreshIntervalSec(config: MyDesktopWidgetOwnerProps['config']): number {
  const raw = Number(config?.refreshInterval)
  return VALID_REFRESH_INTERVALS.has(raw) ? raw : 60
}

function resolveLowBalanceThreshold(config: MyDesktopWidgetOwnerProps['config']): number {
  const raw = config?.lowBalanceThreshold
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) return raw
  return 10
}

function buildPreviewSnapshot(): DeepSeekBalanceSnapshot {
  return {
    ok: true,
    configured: true,
    source: 'dsh-credentials',
    isAvailable: true,
    currency: 'CNY',
    totalBalance: '128.45',
    grantedBalance: '10.00',
    toppedUpBalance: '118.45',
    balances: [
      {
        currency: 'CNY',
        totalBalance: '128.45',
        grantedBalance: '10.00',
        toppedUpBalance: '118.45',
      },
    ],
    spentToday: '3.62',
    topUpToday: '0.00',
    baselineBalance: '132.07',
    todayDate: formatBeijingDate(),
    updatedAt: new Date().toISOString(),
  }
}

function formatMoney(
  amount: string | null | undefined,
  currency: string | null | undefined,
  masked: boolean,
): string {
  const symbol = formatCurrencySymbol(currency)
  if (masked) return `${symbol}••••`
  if (!amount) return `${symbol}--`
  const micros = parseDecimalToMicros(amount)
  if (micros === null) return `${symbol}${amount}`
  return `${symbol}${formatMicrosToDecimal(micros, 2, 2)}`
}

function hasPositiveAmount(amount: string | null | undefined): boolean {
  if (!amount) return false
  const micros = parseDecimalToMicros(amount)
  return micros !== null && micros > 0n
}

function RefreshGlyph({ spinning }: { readonly spinning: boolean }): React.ReactElement {
  return (
    <svg
      className={`dsh-lp-deepseek-refresh-icon${spinning ? ' is-spinning' : ''}`}
      viewBox="0 0 16 16"
      width="13"
      height="13"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M13.2 8a5.2 5.2 0 1 1-1.45-3.6M13.2 3.1v2.7h-2.7"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function dayKindLabel(pricing: DeepSeekPricingStatus, t: MyDesktopTranslateFn): string {
  if (pricing.dayKind === 'holiday') return t('widget.deepseek.holiday')
  if (pricing.dayKind === 'weekend') return t('widget.deepseek.weekend')
  return t('widget.deepseek.workday')
}

function PricingPill({
  pricing,
  t,
  compact = false,
  countdown,
  shortLabel = false,
}: {
  readonly pricing: DeepSeekPricingStatus
  readonly t: MyDesktopTranslateFn
  readonly compact?: boolean
  readonly countdown?: string
  readonly shortLabel?: boolean
}): React.ReactElement {
  const isPeak = pricing.phase === 'peak'
  const label = isPeak
    ? t(shortLabel ? 'widget.deepseek.peakShort' : 'widget.deepseek.peak')
    : t(shortLabel ? 'widget.deepseek.offPeakShort' : 'widget.deepseek.offPeak')
  const priceTag = isPeak ? t('widget.deepseek.peakPrice') : t('widget.deepseek.halfPrice')

  return (
    <span
      className={`dsh-lp-deepseek-phase-pill ${isPeak ? 'is-peak' : 'is-off-peak'}${compact ? ' is-compact' : ''}${countdown ? ' is-strip' : ''}`}
    >
      <span className="dsh-lp-deepseek-phase-dot" aria-hidden="true" />
      <span>{label}</span>
      {countdown ? (
        <span className="dsh-lp-deepseek-phase-countdown">{countdown}</span>
      ) : (
        !compact && <span className="dsh-lp-deepseek-phase-rate">{priceTag}</span>
      )}
    </span>
  )
}

function PricingTimeline({
  pricing,
  isZh,
  t,
}: {
  readonly pricing: DeepSeekPricingStatus
  readonly isZh: boolean
  readonly t: MyDesktopTranslateFn
}): React.ReactElement {
  const pointerPct = Math.min(100, Math.max(0, (pricing.beijingMinuteOfDay / 1440) * 100))
  const isPeak = pricing.phase === 'peak'
  const countdown = formatPricingCountdown(pricing.msUntilNextTransition, isZh)
  const countdownCompact = formatPricingCountdownCompact(pricing.msUntilNextTransition, isZh)
  const nextLabel = isPeak
    ? t('widget.deepseek.nextOffPeak', { time: countdown })
    : t('widget.deepseek.nextPeak', { time: countdown })
  const nextCompactLabel = isPeak
    ? t('widget.deepseek.nextOffPeakShort', { time: countdownCompact })
    : t('widget.deepseek.nextPeakShort', { time: countdownCompact })

  return (
    <div className="dsh-lp-deepseek-timeline-wrap">
      <div className="dsh-lp-deepseek-timeline-head">
        <span className="dsh-lp-deepseek-timeline-label">
          {t('widget.deepseek.timelineLabel')} · {pricing.beijingTimeText} CST
        </span>
        <span className="dsh-lp-deepseek-countdown" title={nextLabel}>
          <span className="dsh-lp-deepseek-countdown-full">{nextLabel}</span>
          <span className="dsh-lp-deepseek-countdown-compact">{nextCompactLabel}</span>
        </span>
      </div>
      <div
        className="dsh-lp-deepseek-timeline-track"
        role="img"
        aria-label={`${t('widget.deepseek.timelineLabel')}: ${nextLabel}`}
      >
        {pricing.todayPeakWindows.map((win) => {
          const leftPct = (win.startMinute / 1440) * 100
          const widthPct = ((win.endMinute - win.startMinute) / 1440) * 100
          return (
            <span
              key={`${win.startMinute}-${win.endMinute}`}
              className="dsh-lp-deepseek-timeline-peak"
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
            />
          )
        })}
        <span
          className={`dsh-lp-deepseek-timeline-cursor ${isPeak ? 'is-peak' : 'is-off-peak'}`}
          style={{ left: `${pointerPct}%` }}
        />
      </div>
      <div className="dsh-lp-deepseek-timeline-axis" aria-hidden="true">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>24:00</span>
      </div>
    </div>
  )
}

/**
 * Create the metadata registration object for `my-desktop:deepseek-balance`.
 */
export function createDeepSeekBalanceWidgetMeta(t: MyDesktopTranslateFn): MyDesktopWidgetMeta {
  return {
    id: DEEPSEEK_BALANCE_WIDGET_ID,
    pluginName: BUILTIN_WIDGET_PLUGIN_NAME,
    title: () => t('widget.deepseek.title'),
    description: () => t('widget.deepseek.description'),
    sizes: ['2x1', '2x2', '3x2', '4x2'],
    defaultSize: '2x2',
    settings: [
      {
        key: 'refreshInterval',
        type: 'segmented',
        label: () => t('widget.deepseek.refreshInterval'),
        defaultValue: '60',
        options: [
          { value: '30', label: () => t('widget.deepseek.interval30s') },
          { value: '60', label: () => t('widget.deepseek.interval60s') },
          { value: '300', label: () => t('widget.deepseek.interval300s') },
        ],
      },
      {
        key: 'lowBalanceThreshold',
        type: 'number',
        label: () => t('widget.deepseek.lowBalanceThreshold'),
        defaultValue: 10,
        min: 0,
        max: 10000,
        step: 5,
      },
      {
        key: 'maskAmounts',
        type: 'toggle',
        label: () => t('widget.deepseek.maskAmounts'),
        defaultValue: false,
      },
    ],
  }
}

const FALLBACK_PANEL_INFO = { activePanelId: MY_DESKTOP_PANEL_ID } as const

function useFallbackPanelInfo<T>(
  selector: (info: { readonly activePanelId: string | null }) => T,
): T {
  return selector(FALLBACK_PANEL_INFO)
}

/**
 * Adaptive DeepSeek balance, daily spend & peak/off-peak widget.
 */
export function DeepSeekBalanceWidget({
  cols,
  rows,
  colorScheme,
  isPreview = false,
  config,
  usePanelInfo,
  t: slotT,
  localeService,
}: BuiltinDeepSeekBalanceWidgetProps): React.ReactElement {
  const { isZh, t } = useMyDesktopLocale(localeService, slotT)
  const usePanelInfoHook = usePanelInfo ?? useFallbackPanelInfo
  const isDesktopActive = usePanelInfoHook((info) => info.activePanelId === MY_DESKTOP_PANEL_ID)

  const refreshIntervalSec = resolveRefreshIntervalSec(config)
  const lowBalanceThreshold = resolveLowBalanceThreshold(config)
  const maskAmounts = config?.maskAmounts === true

  const [snapshot, setSnapshot] = useState<DeepSeekBalanceSnapshot | null>(() =>
    isPreview ? buildPreviewSnapshot() : null,
  )
  const [loading, setLoading] = useState<boolean>(!isPreview)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [fetchError, setFetchError] = useState<boolean>(false)
  const [pricingNowMs, setPricingNowMs] = useState<number>(() => Date.now())
  const [docVisible, setDocVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  )

  const lastFetchAtRef = useRef<number>(0)
  const abortRef = useRef<AbortController | null>(null)
  const mountedRef = useRef<boolean>(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [])

  useEffect(() => {
    if (isPreview || typeof document === 'undefined') return undefined
    const onVisibility = (): void => {
      const visible = !document.hidden
      setDocVisible(visible)
      if (visible) {
        setPricingNowMs(Date.now())
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [isPreview])

  const loadBalance = useCallback(
    async (force: boolean): Promise<void> => {
      if (isPreview) return
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      if (force) setRefreshing(true)
      try {
        const next = await fetchDeepSeekBalance({ force, signal: controller.signal })
        if (!mountedRef.current || controller.signal.aborted) return
        setSnapshot(next)
        setFetchError(false)
        lastFetchAtRef.current = Date.now()
        if (force) {
          notifyDeepSeekBalanceChanged(next)
        }
      } catch {
        if (!mountedRef.current || controller.signal.aborted) return
        setFetchError(true)
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
        if (mountedRef.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [isPreview],
  )

  // Listen for instant updates from Settings or sibling widget cards.
  useEffect(() => {
    if (isPreview) return undefined
    return subscribeDeepSeekBalanceChanged((incoming) => {
      if (!mountedRef.current) return
      if (incoming) {
        setSnapshot(incoming)
        setFetchError(false)
        setLoading(false)
        lastFetchAtRef.current = Date.now()
      } else {
        void loadBalance(true)
      }
    })
  }, [isPreview, loadBalance])

  const active = !isPreview && isDesktopActive && docVisible

  // Visibility-aware balance polling timer.
  useEffect(() => {
    if (!active) return undefined
    const ageMs = Date.now() - lastFetchAtRef.current
    if (lastFetchAtRef.current === 0 || ageMs >= refreshIntervalSec * 1000) {
      void loadBalance(false)
    }
    const timerId = window.setInterval(() => {
      void loadBalance(false)
    }, refreshIntervalSec * 1000)
    return () => {
      window.clearInterval(timerId)
    }
  }, [active, refreshIntervalSec, loadBalance])

  const pricing = useMemo(
    () => computeDeepSeekPricingStatus(pricingNowMs),
    [pricingNowMs],
  )

  // Local peak/off-peak countdown timer (1s when <60s left, minute-aligned otherwise).
  const tickEverySecond = pricing.msUntilNextTransition <= 60_000
  useEffect(() => {
    if (!active) return undefined
    if (tickEverySecond) {
      const id = window.setInterval(() => {
        setPricingNowMs(Date.now())
      }, 1000)
      return () => {
        window.clearInterval(id)
      }
    }
    let timeoutId: number | null = null
    const schedule = (): void => {
      const delay = computeMsUntilNextMinute(new Date())
      timeoutId = window.setTimeout(() => {
        setPricingNowMs(Date.now())
        schedule()
      }, delay)
    }
    schedule()
    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId)
    }
  }, [active, tickEverySecond])

  const handleManualRefresh = useCallback((): void => {
    if (isPreview || refreshing) return
    void loadBalance(true)
  }, [isPreview, refreshing, loadBalance])

  const totalMicros = snapshot?.totalBalance ? parseDecimalToMicros(snapshot.totalBalance) : null
  const isLowBalance =
    !maskAmounts &&
    lowBalanceThreshold > 0 &&
    totalMicros !== null &&
    totalMicros < BigInt(Math.round(lowBalanceThreshold * 1_000_000))

  const isCompactStrip = rows <= 1
  const isWide = cols >= 3 && rows >= 2
  const isPeak = pricing.phase === 'peak'
  const countdown = formatPricingCountdown(pricing.msUntilNextTransition, isZh)
  const countdownCompact = formatPricingCountdownCompact(pricing.msUntilNextTransition, isZh)
  const nextShortLabel = isPeak
    ? t('widget.deepseek.nextOffPeak', { time: countdown })
    : t('widget.deepseek.nextPeak', { time: countdown })
  const nextCompactLabel = isPeak
    ? t('widget.deepseek.nextOffPeakShort', { time: countdownCompact })
    : t('widget.deepseek.nextPeakShort', { time: countdownCompact })

  const unconfigured =
    snapshot !== null && (!snapshot.configured || snapshot.errorCode === 'no_key')
  const invalidKey = snapshot?.errorCode === 'invalid_key'
  const showSetupCta = !isPreview && (unconfigured || invalidKey)
  const showHardError =
    !isPreview &&
    !loading &&
    !unconfigured &&
    !invalidKey &&
    (fetchError || snapshot?.totalBalance === null)

  const balanceText = formatMoney(snapshot?.totalBalance, snapshot?.currency, maskAmounts)
  const spentText = formatMoney(snapshot?.spentToday, snapshot?.currency, maskAmounts)
  const grantedText = formatMoney(snapshot?.grantedBalance, snapshot?.currency, maskAmounts)
  const toppedUpText = formatMoney(snapshot?.toppedUpBalance, snapshot?.currency, maskAmounts)
  const showTopUpBadge = !maskAmounts && hasPositiveAmount(snapshot?.topUpToday)
  const topUpText = formatMoney(snapshot?.topUpToday, snapshot?.currency, maskAmounts)

  if (isCompactStrip) {
    const stripStatusFull = showSetupCta
      ? invalidKey
        ? t('widget.deepseek.invalidKey')
        : t('widget.deepseek.noKeyTitle')
      : t('widget.deepseek.loadError')
    const stripStatusShort = showSetupCta
      ? invalidKey
        ? t('widget.deepseek.invalidKeyShort')
        : t('widget.deepseek.noKeyShort')
      : t('widget.deepseek.loadErrorShort')
    const hasStripIssue = showSetupCta || showHardError

    return (
      <div
        className={`dsh-lp-deepseek dsh-lp-deepseek--2x1${isLowBalance ? ' is-low-balance' : ''}`}
        data-color-scheme={colorScheme}
        data-pricing-phase={pricing.phase}
      >
        <div className="dsh-lp-deepseek-strip-top dsh-lp-more-safe">
          <div className="dsh-lp-deepseek-strip-main">
            {hasStripIssue ? (
              <span className="dsh-lp-deepseek-error-inline" title={stripStatusFull}>
                {stripStatusShort}
              </span>
            ) : loading && !snapshot ? (
              <div className="dsh-lp-skeleton-bar" style={{ width: 92, height: 18 }} />
            ) : (
              <div className={`dsh-lp-deepseek-strip-balance${isLowBalance ? ' is-low' : ''}`}>
                {balanceText}
              </div>
            )}
          </div>
          {!isPreview &&
            (hasStripIssue ? (
              <button
                type="button"
                className="dsh-lp-pill-btn dsh-lp-pill-btn--xs dsh-lp-deepseek-strip-retry"
                data-no-drag="true"
                disabled={refreshing}
                onClick={handleManualRefresh}
              >
                {t('widget.deepseek.retry')}
              </button>
            ) : (
              <button
                type="button"
                className="dsh-lp-deepseek-icon-btn is-strip"
                data-no-drag="true"
                disabled={refreshing}
                aria-label={t('widget.deepseek.refreshAria')}
                title={t('widget.deepseek.refreshAria')}
                onClick={handleManualRefresh}
              >
                <RefreshGlyph spinning={refreshing} />
              </button>
            ))}
        </div>
        <div className="dsh-lp-deepseek-strip-bottom">
          {hasStripIssue || (loading && !snapshot) ? (
            <>
              <PricingPill pricing={pricing} t={t} compact shortLabel />
              <span className="dsh-lp-deepseek-countdown" title={nextShortLabel}>
                {nextCompactLabel}
              </span>
            </>
          ) : (
            <>
              <span
                className="dsh-lp-deepseek-strip-meta"
                title={`${t('widget.deepseek.spentToday')} ${spentText}`}
              >
                {t('widget.deepseek.spentShort')} {spentText}
              </span>
              <PricingPill
                pricing={pricing}
                t={t}
                compact
                shortLabel
                countdown={countdownCompact}
              />
            </>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`dsh-lp-deepseek${isWide ? ' dsh-lp-deepseek--wide' : ' dsh-lp-deepseek--square'}${isLowBalance ? ' is-low-balance' : ''}`}
      data-color-scheme={colorScheme}
      data-pricing-phase={pricing.phase}
    >
      <div className="dsh-lp-deepseek-head dsh-lp-more-safe">
        <div className="dsh-lp-widget-head-left">
          <span
            className={`dsh-lp-widget-head-dot ${isPeak ? 'dsh-lp-deepseek-dot--peak' : 'dsh-lp-deepseek-dot--off-peak'}`}
            aria-hidden="true"
          />
          <span className="dsh-lp-widget-head-title">{t('widget.deepseek.title')}</span>
        </div>
        <div className="dsh-lp-deepseek-head-right">
          {isWide && (
            <>
              <span className="dsh-lp-deepseek-day-tag">{dayKindLabel(pricing, t)}</span>
              <PricingPill pricing={pricing} t={t} />
            </>
          )}
          {!isPreview && (
            <button
              type="button"
              className="dsh-lp-deepseek-icon-btn"
              data-no-drag="true"
              disabled={refreshing}
              aria-label={t('widget.deepseek.refreshAria')}
              title={t('widget.deepseek.refreshAria')}
              onClick={handleManualRefresh}
            >
              <RefreshGlyph spinning={refreshing} />
            </button>
          )}
        </div>
      </div>

      {showSetupCta ? (
        <div className="dsh-lp-deepseek-setup">
          <div className="dsh-lp-deepseek-setup-title">
            {invalidKey ? t('widget.deepseek.invalidKey') : t('widget.deepseek.noKeyTitle')}
          </div>
          <div className="dsh-lp-deepseek-setup-desc">{t('widget.deepseek.noKeyDesc')}</div>
          <button
            type="button"
            className="dsh-lp-pill-btn dsh-lp-pill-btn--xs"
            data-no-drag="true"
            disabled={refreshing}
            onClick={handleManualRefresh}
          >
            {t('widget.deepseek.retry')}
          </button>
        </div>
      ) : loading && !snapshot ? (
        <div className="dsh-lp-recent-skeleton" aria-busy="true" aria-hidden="true">
          <div className="dsh-lp-skeleton-bar" />
          <div className="dsh-lp-skeleton-bar" />
        </div>
      ) : showHardError ? (
        <div className="dsh-lp-widget-data-error" role="alert">
          <span className="dsh-lp-widget-data-error-text">{t('widget.deepseek.loadError')}</span>
          <button
            type="button"
            className="dsh-lp-pill-btn dsh-lp-pill-btn--xs"
            data-no-drag="true"
            onClick={handleManualRefresh}
          >
            {t('widget.deepseek.retry')}
          </button>
        </div>
      ) : isWide ? (
        <div className="dsh-lp-deepseek-wide-kpis">
          <div className="dsh-lp-deepseek-kpi-box">
            <div className="dsh-lp-deepseek-kpi-label-row">
              <span className="dsh-lp-deepseek-kpi-label">{t('widget.deepseek.balance')}</span>
              {isLowBalance && (
                <span className="dsh-lp-deepseek-low-badge">{t('widget.deepseek.lowBalanceTag')}</span>
              )}
            </div>
            <div className={`dsh-lp-deepseek-hero-val${isLowBalance ? ' is-low' : ''}`}>
              {balanceText}
            </div>
            <div className="dsh-lp-deepseek-split-row">
              <span className="dsh-lp-deepseek-split-item">
                {t('widget.deepseek.granted')} {grantedText}
              </span>
              <span className="dsh-lp-deepseek-split-dot" aria-hidden="true">·</span>
              <span className="dsh-lp-deepseek-split-item">
                {t('widget.deepseek.toppedUp')} {toppedUpText}
              </span>
            </div>
          </div>

          <div className="dsh-lp-deepseek-kpi-box">
            <div className="dsh-lp-deepseek-kpi-label-row">
              <span className="dsh-lp-deepseek-kpi-label">{t('widget.deepseek.spentToday')}</span>
              {showTopUpBadge && (
                <span
                  className="dsh-lp-deepseek-topup-badge"
                  title={t('widget.deepseek.topUpBadge', { amount: topUpText })}
                >
                  <span className="dsh-lp-deepseek-topup-full">
                    {t('widget.deepseek.topUpBadge', { amount: topUpText })}
                  </span>
                  <span className="dsh-lp-deepseek-topup-short">+{topUpText}</span>
                </span>
              )}
            </div>
            <div className="dsh-lp-deepseek-hero-val is-spend">{spentText}</div>
            <div className="dsh-lp-deepseek-split-row">
              <span className="dsh-lp-deepseek-split-item">{snapshot?.todayDate}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="dsh-lp-deepseek-square-body">
          <div className="dsh-lp-deepseek-balance-block">
            <div className="dsh-lp-deepseek-kpi-label-row">
              <span className="dsh-lp-deepseek-kpi-label">{t('widget.deepseek.balance')}</span>
              {isLowBalance && (
                <span className="dsh-lp-deepseek-low-badge">{t('widget.deepseek.lowBalanceTag')}</span>
              )}
            </div>
            <div className={`dsh-lp-deepseek-hero-val${isLowBalance ? ' is-low' : ''}`}>
              {balanceText}
            </div>
          </div>
          <div className="dsh-lp-deepseek-spend-row">
            <span className="dsh-lp-deepseek-spend-label">{t('widget.deepseek.spentToday')}</span>
            <span className="dsh-lp-deepseek-spend-val">{spentText}</span>
          </div>
        </div>
      )}

      {isWide ? (
        <PricingTimeline pricing={pricing} isZh={isZh} t={t} />
      ) : (
        <div className="dsh-lp-deepseek-square-footer">
          <PricingPill pricing={pricing} t={t} compact />
          <span className="dsh-lp-deepseek-countdown" title={nextShortLabel}>
            <span className="dsh-lp-deepseek-countdown-full">{nextShortLabel}</span>
            <span className="dsh-lp-deepseek-countdown-compact">{nextCompactLabel}</span>
          </span>
        </div>
      )}
    </div>
  )
}
