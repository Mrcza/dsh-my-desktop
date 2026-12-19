/**
 * Pure, JSX-free helpers for Phase 4A widget preview geometry, Clock dial
 * styles/timers/hand angles, and Recent Sessions relative-time formatting.
 *
 * Kept free of React/JSX so native Node `--test` can import and verify every
 * calculation directly without transpilation.
 */
import {
  WIDGET_SIZE_SPANS,
  type ClockStyle,
  type WidgetConfigMap,
  type WidgetSize,
} from '../../shared/types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'

export type ClockLayoutVariant = '1x2' | '2x1' | '2x2'

export interface WidgetPreviewGeometry {
  readonly cols: number
  readonly rows: number
  readonly naturalWidth: number
  readonly naturalHeight: number
  readonly scale: number
  readonly scaledWidth: number
  readonly scaledHeight: number
}

export interface AnalogClockAngles {
  /** Continuous hour hand rotation in degrees (`0..360`). */
  readonly hourDeg: number
  /** Continuous minute hand rotation in degrees (`0..360`). */
  readonly minuteDeg: number
  /** Second hand rotation in degrees (`0..360`). */
  readonly secondDeg: number
}

/**
 * Canonical desktop-scale pixel footprints for each standard widget size,
 * closely matching the 5/6-column iPadOS grid proportions in `tokens.css`
 * while preserving crisp typography in compact strips (`1x2` / `2x1`).
 */
export const WIDGET_PREVIEW_NATURAL_DIMENSIONS: Readonly<
  Record<WidgetSize, { readonly width: number; readonly height: number }>
> = {
  '1x2': { width: 114, height: 218 },
  '2x1': { width: 244, height: 102 },
  '2x2': { width: 218, height: 218 },
  '3x2': { width: 356, height: 218 },
  '4x2': { width: 500, height: 218 },
  '4x3': { width: 500, height: 352 },
}

/**
 * Compute proportional scaling geometry to fit a live widget preview cleanly
 * inside the Widget Gallery stage without clipping or upscaling past 1:1.
 */
export function computeWidgetPreviewGeometry(
  size: WidgetSize,
  maxWidth: number = 368,
  maxHeight: number = 176,
): WidgetPreviewGeometry {
  const span = WIDGET_SIZE_SPANS[size]
  const natural = WIDGET_PREVIEW_NATURAL_DIMENSIONS[size]
  const safeMaxW = Math.max(64, Number.isFinite(maxWidth) ? maxWidth : 368)
  const safeMaxH = Math.max(64, Number.isFinite(maxHeight) ? maxHeight : 176)
  const scale = Math.min(1, safeMaxW / natural.width, safeMaxH / natural.height)
  return {
    cols: span.cols,
    rows: span.rows,
    naturalWidth: natural.width,
    naturalHeight: natural.height,
    scale,
    scaledWidth: Math.round(natural.width * scale),
    scaledHeight: Math.round(natural.height * scale),
  }
}

/** Resolve the active Clock widget dial style from per-instance `config`. */
export function resolveClockStyle(config: WidgetConfigMap | undefined): ClockStyle {
  return config?.clockStyle === 'analog' ? 'analog' : 'digital'
}

/** Resolve the effective Clock layout variant (`1x2`, `2x1`, or `2x2`). */
export function resolveClockLayoutVariant(
  size: WidgetSize,
  cols: number,
  rows: number,
): ClockLayoutVariant {
  if (cols === 1 && rows >= 2) return '1x2'
  if (rows === 1) return '2x1'
  if (size === '1x2') return '1x2'
  if (size === '2x1') return '2x1'
  return '2x2'
}

/**
 * Determine whether the Clock widget displays live seconds and therefore needs
 * a 1-second interval. Compact digital modes (`1x2` / `2x1`) omit seconds and
 * use a minute-aligned `setTimeout` instead to avoid idle re-renders.
 */
export function shouldClockTickEverySecond(
  style: ClockStyle,
  layoutVariant: ClockLayoutVariant,
): boolean {
  if (style === 'analog') return true
  return layoutVariant === '2x2'
}

/**
 * Compute milliseconds remaining until the next exact minute boundary,
 * clamped to `[50, 60000]` for safe `setTimeout` scheduling.
 */
export function computeMsUntilNextMinute(date: Date): number {
  const elapsedInMinuteMs = date.getSeconds() * 1000 + date.getMilliseconds()
  const remaining = 60_000 - elapsedInMinuteMs
  if (!Number.isFinite(remaining)) return 60_000
  return Math.max(50, Math.min(60_000, remaining))
}

/**
 * Compute smooth continuous hand rotation angles (in degrees, 0° = 12 o'clock)
 * for the Apple classic Analog Clock SVG dial.
 */
export function computeAnalogHandAngles(date: Date): AnalogClockAngles {
  const hours = date.getHours() % 12
  const minutes = date.getMinutes()
  const seconds = date.getSeconds()
  return {
    hourDeg: hours * 30 + minutes * 0.5 + seconds / 120,
    minuteDeg: minutes * 6 + seconds * 0.1,
    secondDeg: seconds * 6,
  }
}

/**
 * Format a localized relative timestamp ("Just now", "3m ago", "2h ago", "1d ago")
 * against an explicit `nowMs` reference clock so 60-second refresh ticks stay pure.
 */
export function formatRelativeSessionTime(
  updatedAt: number,
  nowMs: number,
  t: MyDesktopTranslateFn,
): string {
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return ''
  const diffSec = Math.max(0, Math.floor((nowMs - updatedAt) / 1000))
  if (diffSec < 60) return t('widget.recent.justNow')
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return t('widget.recent.minutesAgo', { n: diffMin })
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return t('widget.recent.hoursAgo', { n: diffHr })
  const diffDay = Math.floor(diffHr / 24)
  return t('widget.recent.daysAgo', { n: diffDay })
}
