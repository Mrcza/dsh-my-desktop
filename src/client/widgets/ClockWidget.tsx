/**
 * Built-in boutique iOS/iPadOS Clock & Date widget (`my-desktop:clock`).
 *
 * Supports `1x2`, `2x1`, and `2x2` adaptive layouts in two visual styles:
 * - `digital`: crisp tabular numerals, localized weekday/date, and greeting
 * - `analog`: Apple Classic Analog Clock dial (60 precision ticks, SF numerals,
 *   continuous hour/minute hands, vermilion second hand with counterweight,
 *   adaptive light porcelain / dark obsidian dial)
 *
 * Visibility-aware timer pauses whenever MyDesktop is inactive or hidden, and
 * uses a minute-aligned `setTimeout` (instead of 1s polling) in `1x2` / `2x1`
 * digital layouts that do not display seconds.
 */
import React, { useEffect, useId, useMemo, useState } from 'react'
import {
  MY_DESKTOP_PANEL_ID,
  type MyDesktopWidgetMeta,
  type MyDesktopWidgetOwnerProps,
} from '../../shared/types.ts'
import type { DshGlobalStandardProps, DshLocaleService, TranslateFn } from '../dsh-types.ts'
import { useMyDesktopLocale, type MyDesktopTranslateFn } from '../i18n/index.ts'
import { BUILTIN_WIDGET_PLUGIN_NAME } from './widget-registry.ts'
import {
  computeAnalogHandAngles,
  computeMsUntilNextMinute,
  resolveClockLayoutVariant,
  resolveClockStyle,
  shouldClockTickEverySecond,
} from './widget-helpers.ts'

export const CLOCK_WIDGET_ID = 'my-desktop:clock' as const

export interface BuiltinClockWidgetProps extends MyDesktopWidgetOwnerProps, DshGlobalStandardProps {
  readonly t?: TranslateFn
  readonly localeService?: DshLocaleService
}

type GreetingPeriod = 'morning' | 'afternoon' | 'evening' | 'night'

function resolveGreetingPeriod(hour: number): GreetingPeriod {
  if (hour >= 5 && hour < 12) return 'morning'
  if (hour >= 12 && hour < 18) return 'afternoon'
  if (hour >= 18 && hour < 23) return 'evening'
  return 'night'
}

function greetingLabel(period: GreetingPeriod, t: MyDesktopTranslateFn): string {
  switch (period) {
    case 'morning':
      return t('widget.clock.greetingMorning')
    case 'afternoon':
      return t('widget.clock.greetingAfternoon')
    case 'evening':
      return t('widget.clock.greetingEvening')
    case 'night':
      return t('widget.clock.greetingNight')
  }
}

function PeriodGlyph({ period }: { readonly period: GreetingPeriod }): React.ReactElement {
  if (period === 'night') {
    return (
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
        <path
          d="M12.6 9.8A5.2 5.2 0 0 1 6.2 3.4a5.4 5.4 0 1 0 6.4 6.4Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    )
  }
  if (period === 'evening') {
    return (
      <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
        <path
          d="M3 11.5h10M4.5 9a3.5 3.5 0 0 1 7 0M8 3.2v1.6M4.2 5.2l1.1 1.1M11.8 5.2l-1.1 1.1"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="2.8" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 2.2v1.4M8 12.4v1.4M2.2 8h1.4M12.4 8h1.4M3.9 3.9l1 1M11.1 11.1l1 1M12.1 3.9l-1 1M4.9 11.1l-1 1"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  )
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

const DIAL_TICKS = Array.from({ length: 60 }, (_, index) => {
  const isHour = index % 5 === 0
  const angleRad = ((index * 6 - 90) * Math.PI) / 180
  const outerR = 72
  const innerR = isHour ? 64 : 68.2
  return {
    index,
    isHour,
    x1: 80 + Math.cos(angleRad) * innerR,
    y1: 80 + Math.sin(angleRad) * innerR,
    x2: 80 + Math.cos(angleRad) * outerR,
    y2: 80 + Math.sin(angleRad) * outerR,
  }
})

const DIAL_NUMERALS_FULL = Array.from({ length: 12 }, (_, idx) => {
  const num = idx === 0 ? 12 : idx
  const angleRad = ((idx * 30 - 90) * Math.PI) / 180
  const r = 52.5
  return {
    num,
    x: 80 + Math.cos(angleRad) * r,
    y: 80 + Math.sin(angleRad) * r,
  }
})

const DIAL_NUMERALS_CARDINAL = DIAL_NUMERALS_FULL.filter((entry) => entry.num % 3 === 0)

/**
 * Apple Classic Analog Clock dial with precision ticks, SF numerals, and
 * continuous hour/minute/second hands.
 */
function AnalogClockFace({
  now,
  compact = false,
  ariaLabel,
}: {
  readonly now: Date
  readonly compact?: boolean
  readonly ariaLabel: string
}): React.ReactElement {
  const { hourDeg, minuteDeg, secondDeg } = computeAnalogHandAngles(now)
  const numerals = compact ? DIAL_NUMERALS_CARDINAL : DIAL_NUMERALS_FULL
  const rawId = useId()
  const darkDialGradId = `dsh-lp-analog-dark-${rawId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default'}`

  return (
    <svg
      className={`dsh-lp-analog-svg${compact ? ' is-compact' : ''}`}
      viewBox="0 0 160 160"
      role="img"
      aria-label={ariaLabel}
      style={{ '--lp-analog-dial-fill-dark': `url(#${darkDialGradId})` } as React.CSSProperties}
    >
      <defs>
        <linearGradient id={darkDialGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1d212a" />
          <stop offset="100%" stopColor="#14171e" />
        </linearGradient>
      </defs>
      {/* Dial surface */}
      <circle cx="80" cy="80" r="76" className="dsh-lp-analog-dial-bg" />
      <circle cx="80" cy="80" r="75.5" className="dsh-lp-analog-dial-ring" />

      {/* Precision ticks (hour ticks only on compact dials for crisp legibility) */}
      <g className="dsh-lp-analog-ticks" aria-hidden="true">
        {(compact ? DIAL_TICKS.filter((tick) => tick.isHour) : DIAL_TICKS).map((tick) => (
          <line
            key={tick.index}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            className={tick.isHour ? 'dsh-lp-analog-tick is-hour' : 'dsh-lp-analog-tick'}
          />
        ))}
      </g>

      {/* Apple SF numerals */}
      <g className="dsh-lp-analog-numerals" aria-hidden="true">
        {numerals.map((item) => (
          <text
            key={item.num}
            x={item.x}
            y={item.y}
            textAnchor="middle"
            dominantBaseline="central"
            className="dsh-lp-analog-numeral"
          >
            {item.num}
          </text>
        ))}
      </g>

      {/* Hour hand */}
      <g transform={`rotate(${hourDeg} 80 80)`} className="dsh-lp-analog-hand-group">
        <line x1="80" y1="86" x2="80" y2="44" className="dsh-lp-analog-hand is-hour" />
      </g>

      {/* Minute hand */}
      <g transform={`rotate(${minuteDeg} 80 80)`} className="dsh-lp-analog-hand-group">
        <line x1="80" y1="88" x2="80" y2="26" className="dsh-lp-analog-hand is-minute" />
      </g>

      {/* Classic vermilion/orange second hand with counterweight */}
      <g transform={`rotate(${secondDeg} 80 80)`} className="dsh-lp-analog-hand-group">
        <line x1="80" y1="96" x2="80" y2="21" className="dsh-lp-analog-hand is-second" />
        <circle cx="80" cy="95" r="2.2" className="dsh-lp-analog-second-tail" />
      </g>

      {/* Center pinion cap */}
      <circle cx="80" cy="80" r="4.2" className="dsh-lp-analog-pinion-outer" />
      <circle cx="80" cy="80" r="2.1" className="dsh-lp-analog-pinion-inner" />
    </svg>
  )
}

/**
 * Create the metadata registration object for `my-desktop:clock`.
 */
export function createClockWidgetMeta(t: MyDesktopTranslateFn): MyDesktopWidgetMeta {
  return {
    id: CLOCK_WIDGET_ID,
    pluginName: BUILTIN_WIDGET_PLUGIN_NAME,
    title: () => t('widget.clock.title'),
    description: () => t('widget.clock.description'),
    sizes: ['1x2', '2x1', '2x2'],
    defaultSize: '2x2',
    settings: [
      {
        key: 'clockStyle',
        type: 'segmented',
        label: () => t('widget.clock.styleLabel'),
        defaultValue: 'digital',
        options: [
          { value: 'digital', label: () => t('widget.clock.styleDigital') },
          { value: 'analog', label: () => t('widget.clock.styleAnalog') },
        ],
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
 * Adaptive iPadOS live clock widget with Digital / Analog styles and smart timers.
 */
export function ClockWidget({
  size,
  cols,
  rows,
  colorScheme,
  isPreview = false,
  config,
  usePanelInfo,
  t: slotT,
  localeService,
}: BuiltinClockWidgetProps): React.ReactElement {
  const { localeId, isZh, t } = useMyDesktopLocale(localeService, slotT)
  const usePanelInfoHook = usePanelInfo ?? useFallbackPanelInfo
  const isDesktopActive = usePanelInfoHook((info) => info.activePanelId === MY_DESKTOP_PANEL_ID)

  const clockStyle = resolveClockStyle(config)
  const layoutVariant = resolveClockLayoutVariant(size, cols, rows)
  const tickEverySecond = shouldClockTickEverySecond(clockStyle, layoutVariant)

  const [now, setNow] = useState<Date>(() => new Date())
  const [docVisible, setDocVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : !document.hidden,
  )

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const onVisibility = (): void => {
      const visible = !document.hidden
      setDocVisible(visible)
      if (visible) {
        setNow(new Date())
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const timerActive = !isPreview && isDesktopActive && docVisible

  useEffect(() => {
    if (!timerActive) return undefined
    const current = new Date()
    setNow(current)

    if (tickEverySecond) {
      const intervalId = window.setInterval(() => {
        setNow(new Date())
      }, 1000)
      return () => {
        window.clearInterval(intervalId)
      }
    }

    // Minute-aligned timer for 1x2 / 2x1 digital modes (no seconds displayed).
    let timeoutId: number | null = null
    const scheduleNextMinute = (reference: Date): void => {
      const delay = computeMsUntilNextMinute(reference)
      timeoutId = window.setTimeout(() => {
        const next = new Date()
        setNow(next)
        scheduleNextMinute(next)
      }, delay)
    }
    scheduleNextMinute(current)
    return () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [timerActive, tickEverySecond])

  const hours = pad2(now.getHours())
  const minutes = pad2(now.getMinutes())
  const seconds = pad2(now.getSeconds())
  const period = resolveGreetingPeriod(now.getHours())
  const greeting = greetingLabel(period, t)
  const dayProgress = ((now.getHours() * 60 + now.getMinutes()) / 1440) * 100

  const { weekdayText, weekdayShort, dateText, dateMedium, dateShort } = useMemo(() => {
    const tag = isZh ? 'zh-CN' : localeId || 'en-US'
    const numericDate = `${now.getMonth() + 1}/${now.getDate()}`
    try {
      const longWeekday = new Intl.DateTimeFormat(tag, { weekday: 'long' }).format(now)
      const shortWeekday = new Intl.DateTimeFormat(tag, { weekday: 'short' }).format(now)
      const longDate = new Intl.DateTimeFormat(tag, { month: 'long', day: 'numeric' }).format(now)
      const medDate = new Intl.DateTimeFormat(tag, { month: 'short', day: 'numeric' }).format(now)
      return {
        weekdayText: longWeekday,
        weekdayShort: shortWeekday,
        dateText: longDate,
        dateMedium: medDate,
        dateShort: numericDate,
      }
    } catch {
      const fallbackWeekday = now.toDateString().slice(0, 3)
      return {
        weekdayText: fallbackWeekday,
        weekdayShort: fallbackWeekday,
        dateText: numericDate,
        dateMedium: numericDate,
        dateShort: numericDate,
      }
    }
  }, [now.getFullYear(), now.getMonth(), now.getDate(), isZh, localeId])

  const fullDateTooltip = `${dateText} · ${weekdayText}`

  if (clockStyle === 'analog') {
    const timeAria = `${hours}:${minutes}:${seconds}`

    if (layoutVariant === '1x2') {
      return (
        <div
          className={`dsh-lp-clock dsh-lp-clock--analog dsh-lp-clock--analog-1x2 is-${period}`}
          data-color-scheme={colorScheme}
          data-clock-style="analog"
        >
          <div className="dsh-lp-clock-badge dsh-lp-more-fade" title={greeting}>
            <PeriodGlyph period={period} />
          </div>
          <div className="dsh-lp-analog-frame is-compact">
            <AnalogClockFace now={now} compact ariaLabel={timeAria} />
          </div>
          <div className="dsh-lp-clock-stack-date" title={fullDateTooltip}>
            <div className="dsh-lp-clock-weekday">{weekdayShort}</div>
            <div className="dsh-lp-clock-date">{dateShort}</div>
          </div>
        </div>
      )
    }

    if (layoutVariant === '2x1') {
      return (
        <div
          className={`dsh-lp-clock dsh-lp-clock--analog dsh-lp-clock--analog-2x1 is-${period}`}
          data-color-scheme={colorScheme}
          data-clock-style="analog"
        >
          <div className="dsh-lp-analog-frame is-strip">
            <AnalogClockFace now={now} compact ariaLabel={timeAria} />
          </div>
          <div className="dsh-lp-clock-right">
            <div className="dsh-lp-clock-greeting-row dsh-lp-more-safe" title={greeting}>
              <PeriodGlyph period={period} />
              <span className="dsh-lp-clock-greeting-text">{greeting}</span>
            </div>
            <div className="dsh-lp-clock-date-line" title={fullDateTooltip}>
              <span className="dsh-lp-clock-date-full">
                <span className="dsh-lp-clock-date">{dateText}</span>
                <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
                <span className="dsh-lp-clock-weekday">{weekdayText}</span>
              </span>
              <span className="dsh-lp-clock-date-mid">
                <span className="dsh-lp-clock-date">{dateMedium}</span>
                <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
                <span className="dsh-lp-clock-weekday">{weekdayShort}</span>
              </span>
              <span className="dsh-lp-clock-date-short">
                <span className="dsh-lp-clock-date">{dateShort}</span>
                <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
                <span className="dsh-lp-clock-weekday">{weekdayShort}</span>
              </span>
            </div>
          </div>
        </div>
      )
    }

    return (
      <div
        className={`dsh-lp-clock dsh-lp-clock--analog dsh-lp-clock--analog-2x2 is-${period}`}
        data-color-scheme={colorScheme}
        data-clock-style="analog"
      >
        <div className="dsh-lp-analog-frame is-hero">
          <AnalogClockFace now={now} ariaLabel={timeAria} />
        </div>
      </div>
    )
  }

  if (layoutVariant === '1x2') {
    return (
      <div
        className={`dsh-lp-clock dsh-lp-clock--1x2 is-${period}`}
        data-color-scheme={colorScheme}
        data-clock-style="digital"
      >
        <div className="dsh-lp-clock-badge dsh-lp-more-fade" title={greeting}>
          <PeriodGlyph period={period} />
        </div>
        <div className="dsh-lp-clock-stack-time" aria-label={`${hours}:${minutes}`}>
          <span className="dsh-lp-clock-hour">{hours}</span>
          <span className="dsh-lp-clock-minute">{minutes}</span>
        </div>
        <div className="dsh-lp-clock-stack-date" title={fullDateTooltip}>
          <div className="dsh-lp-clock-weekday">{weekdayShort}</div>
          <div className="dsh-lp-clock-date">{dateShort}</div>
        </div>
      </div>
    )
  }

  if (layoutVariant === '2x1') {
    return (
      <div
        className={`dsh-lp-clock dsh-lp-clock--2x1 is-${period}`}
        data-color-scheme={colorScheme}
        data-clock-style="digital"
      >
        <div className="dsh-lp-clock-left">
          <div className="dsh-lp-clock-time-row" aria-label={`${hours}:${minutes}`}>
            <span>{hours}</span>
            <span className="dsh-lp-clock-colon" aria-hidden="true">:</span>
            <span>{minutes}</span>
          </div>
        </div>
        <div className="dsh-lp-clock-right">
          <div className="dsh-lp-clock-greeting-row dsh-lp-more-safe" title={greeting}>
            <PeriodGlyph period={period} />
            <span className="dsh-lp-clock-greeting-text">{greeting}</span>
          </div>
          <div className="dsh-lp-clock-date-line" title={fullDateTooltip}>
            <span className="dsh-lp-clock-date-full">
              <span className="dsh-lp-clock-date">{dateText}</span>
              <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
              <span className="dsh-lp-clock-weekday">{weekdayText}</span>
            </span>
            <span className="dsh-lp-clock-date-mid">
              <span className="dsh-lp-clock-date">{dateMedium}</span>
              <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
              <span className="dsh-lp-clock-weekday">{weekdayShort}</span>
            </span>
            <span className="dsh-lp-clock-date-short">
              <span className="dsh-lp-clock-date">{dateShort}</span>
              <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
              <span className="dsh-lp-clock-weekday">{weekdayShort}</span>
            </span>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`dsh-lp-clock dsh-lp-clock--2x2 is-${period}`}
      data-color-scheme={colorScheme}
      data-clock-style="digital"
    >
      <div className="dsh-lp-clock-header">
        <span className="dsh-lp-clock-greeting">
          <PeriodGlyph period={period} />
          <span>{greeting}</span>
        </span>
        <span className="dsh-lp-clock-seconds dsh-lp-more-fade" aria-hidden="true">:{seconds}</span>
      </div>
      <div className="dsh-lp-clock-hero" aria-label={`${hours}:${minutes}`}>
        <span>{hours}</span>
        <span className="dsh-lp-clock-colon" aria-hidden="true">:</span>
        <span>{minutes}</span>
      </div>
      <div className="dsh-lp-clock-footer">
        <div className="dsh-lp-clock-date-line">
          <span className="dsh-lp-clock-date">{dateText}</span>
          <span className="dsh-lp-clock-dot" aria-hidden="true">·</span>
          <span className="dsh-lp-clock-weekday">{weekdayText}</span>
        </div>
        <div className="dsh-lp-clock-progress" aria-hidden="true">
          <div
            className="dsh-lp-clock-progress-fill"
            style={{ width: `${Math.min(100, Math.max(2, dayProgress))}%` }}
          />
        </div>
      </div>
    </div>
  )
}
