/**
 * Pure DeepSeek API peak/off-peak pricing schedule (Beijing Time UTC+8),
 * exact BigInt micro-unit decimal arithmetic (`10^6` scale), and display helpers.
 *
 * Zero DOM or Node built-in dependencies so every layer (`shared`, `host`,
 * `client`, `tests`) can import directly under strict TypeScript and Node strip-types.
 */
import type {
  DeepSeekDayKind,
  DeepSeekPeakWindow,
  DeepSeekPricingPhase,
  DeepSeekPricingStatus,
} from './types.ts'

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000
const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
const MICRO_SCALE = 1_000_000n

/** Official DeepSeek workday peak windows in Beijing Time (Mon–Fri, excluding holidays): 09:00–12:00 and 14:00–18:00. */
export const DEEPSEEK_WORKDAY_PEAK_WINDOWS: readonly DeepSeekPeakWindow[] = [
  { startMinute: 9 * 60, endMinute: 12 * 60 },
  { startMinute: 14 * 60, endMinute: 18 * 60 },
]

/** Years covered by the built-in Chinese statutory holiday table. */
export const HOLIDAY_TABLE_YEARS: ReadonlySet<number> = new Set([2026, 2027])

function addDateRange(target: Set<string>, year: number, month: number, startDay: number, endDay: number): void {
  const mm = String(month).padStart(2, '0')
  for (let day = startDay; day <= endDay; day += 1) {
    target.add(`${year}-${mm}-${String(day).padStart(2, '0')}`)
  }
}

function buildChinaStatutoryHolidays(): ReadonlySet<string> {
  const set = new Set<string>()
  // 2026 (State Council circular: 国办发明电〔2025〕7号)
  addDateRange(set, 2026, 1, 1, 3)   // 元旦
  addDateRange(set, 2026, 2, 15, 23) // 春节
  addDateRange(set, 2026, 4, 4, 6)   // 清明节
  addDateRange(set, 2026, 5, 1, 5)   // 劳动节
  addDateRange(set, 2026, 6, 19, 21) // 端午节
  addDateRange(set, 2026, 9, 25, 27) // 中秋节
  addDateRange(set, 2026, 10, 1, 7)  // 国庆节

  // 2027 (State Council circular + statutory mid-autumn/national day dates)
  addDateRange(set, 2027, 1, 1, 3)   // 元旦
  addDateRange(set, 2027, 2, 5, 13)  // 春节
  addDateRange(set, 2027, 4, 3, 5)   // 清明节
  addDateRange(set, 2027, 5, 1, 5)   // 劳动节
  addDateRange(set, 2027, 6, 9, 9)   // 端午节
  addDateRange(set, 2027, 9, 15, 15) // 中秋节
  addDateRange(set, 2027, 10, 1, 7)  // 国庆节
  return set
}

/** Built-in Chinese statutory holidays (YYYY-MM-DD in Beijing Time). */
export const CHINA_STATUTORY_HOLIDAYS: ReadonlySet<string> = buildChinaStatutoryHolidays()

export interface BeijingClockParts {
  readonly year: number
  readonly month: number
  readonly day: number
  /** 0 = Sunday, 1 = Monday, ..., 6 = Saturday. */
  readonly weekday: number
  readonly hour: number
  readonly minute: number
  readonly second: number
  readonly minuteOfDay: number
  readonly dateKey: string
  readonly timeText: string
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

function toTimestampMs(now?: Date | number): number {
  if (now === undefined) return Date.now()
  return now instanceof Date ? now.getTime() : now
}

/**
 * Convert a UTC epoch timestamp into Beijing Time (`UTC+8`) calendar parts,
 * completely independent of the host OS timezone.
 */
export function getBeijingClockParts(nowMs: number): BeijingClockParts {
  const shifted = new Date(nowMs + BEIJING_OFFSET_MS)
  const year = shifted.getUTCFullYear()
  const month = shifted.getUTCMonth() + 1
  const day = shifted.getUTCDate()
  const weekday = shifted.getUTCDay()
  const hour = shifted.getUTCHours()
  const minute = shifted.getUTCMinutes()
  const second = shifted.getUTCSeconds()
  const minuteOfDay = hour * 60 + minute
  return {
    year,
    month,
    day,
    weekday,
    hour,
    minute,
    second,
    minuteOfDay,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    timeText: `${pad2(hour)}:${pad2(minute)}`,
  }
}

/** Format a timestamp as `YYYY-MM-DD` in Beijing Time (`UTC+8`). */
export function formatBeijingDate(now?: Date | number): string {
  return getBeijingClockParts(toTimestampMs(now)).dateKey
}

/** Convert a Beijing Time calendar date and minute-of-day (`0..1440+`) back to UTC epoch ms. */
export function beijingDateMinuteToUtcMs(
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
): number {
  return Date.UTC(year, month - 1, day, 0, 0, 0, 0) + minuteOfDay * MINUTE_MS - BEIJING_OFFSET_MS
}

function classifyBeijingDay(dateKey: string, weekday: number): DeepSeekDayKind {
  if (CHINA_STATUTORY_HOLIDAYS.has(dateKey)) {
    return 'holiday'
  }
  // Weekends are always off-peak under DeepSeek policy, even on makeup workdays.
  if (weekday === 0 || weekday === 6) {
    return 'weekend'
  }
  return 'workday'
}

/**
 * Compute DeepSeek's live peak/off-peak pricing status and exact next phase
 * transition timestamp for the supplied instant.
 */
export function computeDeepSeekPricingStatus(now?: Date | number): DeepSeekPricingStatus {
  const nowMs = toTimestampMs(now)
  const parts = getBeijingClockParts(nowMs)
  const dayKind = classifyBeijingDay(parts.dateKey, parts.weekday)
  const isHolidayTableCovered = HOLIDAY_TABLE_YEARS.has(parts.year)
  const todayPeakWindows: readonly DeepSeekPeakWindow[] =
    dayKind === 'workday' ? DEEPSEEK_WORKDAY_PEAK_WINDOWS : []

  let phase: DeepSeekPricingPhase = 'off-peak'
  let nextPhase: DeepSeekPricingPhase = 'peak'
  let nextTransitionAtMs = 0

  for (const window of todayPeakWindows) {
    if (parts.minuteOfDay >= window.startMinute && parts.minuteOfDay < window.endMinute) {
      phase = 'peak'
      nextPhase = 'off-peak'
      nextTransitionAtMs = beijingDateMinuteToUtcMs(
        parts.year,
        parts.month,
        parts.day,
        window.endMinute,
      )
      break
    }
  }

  if (phase === 'off-peak') {
    const nextWindowToday = todayPeakWindows.find((w) => w.startMinute > parts.minuteOfDay)
    if (nextWindowToday) {
      nextTransitionAtMs = beijingDateMinuteToUtcMs(
        parts.year,
        parts.month,
        parts.day,
        nextWindowToday.startMinute,
      )
    } else {
      // Scan forward day-by-day up to 31 days for the next workday 09:00 CST.
      const baseMidnightUtc = beijingDateMinuteToUtcMs(parts.year, parts.month, parts.day, 0)
      for (let offset = 1; offset <= 31; offset += 1) {
        const probeMs = baseMidnightUtc + offset * DAY_MS
        const probe = getBeijingClockParts(probeMs)
        if (classifyBeijingDay(probe.dateKey, probe.weekday) === 'workday') {
          nextTransitionAtMs = beijingDateMinuteToUtcMs(
            probe.year,
            probe.month,
            probe.day,
            DEEPSEEK_WORKDAY_PEAK_WINDOWS[0]!.startMinute,
          )
          break
        }
      }
      if (nextTransitionAtMs === 0) {
        nextTransitionAtMs = baseMidnightUtc + DAY_MS + DEEPSEEK_WORKDAY_PEAK_WINDOWS[0]!.startMinute * MINUTE_MS
      }
    }
  }

  return {
    phase,
    dayKind,
    multiplier: phase === 'peak' ? 1 : 0.5,
    beijingDate: parts.dateKey,
    beijingMinuteOfDay: parts.minuteOfDay,
    beijingTimeText: parts.timeText,
    isHolidayTableCovered,
    nextPhase,
    nextTransitionAtMs,
    msUntilNextTransition: Math.max(0, nextTransitionAtMs - nowMs),
    todayPeakWindows,
  }
}

/**
 * Format a duration until the next peak/off-peak switch in concise bilingual copy.
 */
export function formatPricingCountdown(ms: number, isZh: boolean): string {
  const safeMs = Math.max(0, ms)
  if (safeMs >= DAY_MS) {
    const totalHours = Math.floor(safeMs / HOUR_MS)
    const days = Math.floor(totalHours / 24)
    const hours = totalHours % 24
    return isZh ? `${days}天 ${hours}小时` : `${days}d ${hours}h`
  }
  if (safeMs >= HOUR_MS) {
    const totalMinutes = Math.floor(safeMs / MINUTE_MS)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return isZh ? `${hours}小时 ${minutes}分` : `${hours}h ${minutes}m`
  }
  if (safeMs >= MINUTE_MS) {
    const minutes = Math.ceil(safeMs / MINUTE_MS)
    return isZh ? `${minutes}分` : `${minutes}m`
  }
  const seconds = Math.max(1, Math.ceil(safeMs / 1000))
  return isZh ? `${seconds}秒` : `${seconds}s`
}

/**
 * Format an ultra-compact duration (no spaces, drops trailing zero units)
 * for narrow `2x1` strips and compact `2x2` footers.
 */
export function formatPricingCountdownCompact(ms: number, isZh: boolean): string {
  const safeMs = Math.max(0, ms)
  if (safeMs >= DAY_MS) {
    const totalHours = Math.floor(safeMs / HOUR_MS)
    const days = Math.floor(totalHours / 24)
    const hours = totalHours % 24
    if (hours === 0) return isZh ? `${days}天` : `${days}d`
    return isZh ? `${days}天${hours}时` : `${days}d${hours}h`
  }
  if (safeMs >= HOUR_MS) {
    const totalMinutes = Math.floor(safeMs / MINUTE_MS)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    if (minutes === 0) return isZh ? `${hours}时` : `${hours}h`
    return isZh ? `${hours}时${minutes}分` : `${hours}h${minutes}m`
  }
  if (safeMs >= MINUTE_MS) {
    const minutes = Math.ceil(safeMs / MINUTE_MS)
    return isZh ? `${minutes}分` : `${minutes}m`
  }
  const seconds = Math.max(1, Math.ceil(safeMs / 1000))
  return isZh ? `${seconds}秒` : `${seconds}s`
}

/**
 * Parse a decimal currency string into exact signed BigInt micro-units (`10^6`).
 * Accepts optional sign, integer digits, and fractional digits (extra precision
 * beyond 6 digits is rounded half-away-from-zero). Returns `null` on invalid input.
 */
export function parseDecimalToMicros(raw: string): bigint | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/u.exec(trimmed)
  if (!match) return null

  const negative = match[1] === '-'
  const intPart = match[2]!
  const fracPart = match[3] ?? ''

  const paddedFrac = fracPart.length >= 6 ? fracPart.slice(0, 6) : fracPart.padEnd(6, '0')
  let micros = BigInt(intPart) * MICRO_SCALE + BigInt(paddedFrac)

  if (fracPart.length > 6) {
    const nextDigit = fracPart.charCodeAt(6) - 48
    if (nextDigit >= 5) {
      micros += 1n
    }
  }

  return negative ? -micros : micros
}

/**
 * Format signed BigInt micro-units (`10^6`) back into a plain decimal string
 * with bounded trailing zeros (`minDecimals .. maxDecimals`).
 */
export function formatMicrosToDecimal(
  micros: bigint,
  minDecimals: number = 2,
  maxDecimals: number = 4,
): string {
  const safeMin = Math.max(0, Math.min(6, Math.floor(minDecimals)))
  const safeMax = Math.max(safeMin, Math.min(6, Math.floor(maxDecimals)))

  const negative = micros < 0n
  let abs = negative ? -micros : micros

  // Round to safeMax decimal places when safeMax < 6
  if (safeMax < 6) {
    const dropScale = 10n ** BigInt(6 - safeMax)
    const half = dropScale / 2n
    abs = ((abs + half) / dropScale) * dropScale
  }

  const intPart = abs / MICRO_SCALE
  const fracRaw = String(abs % MICRO_SCALE).padStart(6, '0')
  let frac = fracRaw.slice(0, safeMax)
  while (frac.length > safeMin && frac.endsWith('0')) {
    frac = frac.slice(0, -1)
  }

  const sign = negative && (intPart > 0n || frac.length > 0 && !/^0+$/u.test(frac)) ? '-' : ''
  return frac.length > 0 ? `${sign}${intPart}.${frac}` : `${sign}${intPart}`
}

/** Format a compact currency symbol or prefix for display. */
export function formatCurrencySymbol(currency: string | null | undefined): string {
  if (!currency) return '¥'
  const upper = currency.trim().toUpperCase()
  if (upper === 'CNY' || upper === 'RMB') return '¥'
  if (upper === 'USD') return '$'
  if (upper === 'EUR') return '€'
  return `${upper} `
}
