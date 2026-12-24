/**
 * Dynamic top titlebar clearance resolver for portaled side drawers
 * (`SettingsDrawer` and `WidgetGalleryDrawer`).
 *
 * In the Windows Electron build of DeepSeek Harness, native window controls
 * (minimize / maximize / close) sit in the top-right titlebar while drawers
 * portal into `document.body`. Measuring the host frame clearance keeps both
 * the backdrop and floating glass sheet cleanly beneath the host titlebar so
 * plugin controls never visually merge with DSH's own window chrome.
 */
import type { CSSProperties } from 'react'

export const DEFAULT_WINDOWS_TITLEBAR_CLEARANCE_PX = 40
export const MAX_MEASURED_TOP_CLEARANCE_PX = 96

export interface DrawerClearanceRectLike {
  readonly top?: number
  readonly height?: number
}

export interface DrawerClearanceElementLike {
  getAttribute?(name: string): string | null
  getBoundingClientRect?(): DrawerClearanceRectLike
}

export interface DrawerClearanceStyleLike {
  getPropertyValue(name: string): string
}

export interface DrawerClearanceDocumentLike {
  readonly documentElement?: DrawerClearanceElementLike | null
  querySelector?(selector: string): DrawerClearanceElementLike | null
}

export interface WindowControlsOverlayLike {
  readonly visible?: boolean
  getTitlebarAreaRect?(): DrawerClearanceRectLike
  addEventListener?(type: string, listener: () => void): void
  removeEventListener?(type: string, listener: () => void): void
}

export interface DrawerClearanceWindowLike {
  getComputedStyle?(element: DrawerClearanceElementLike): DrawerClearanceStyleLike
  readonly navigator?: {
    readonly windowControlsOverlay?: WindowControlsOverlayLike
  }
}

/**
 * Parse a trimmed finite pixel CSS value (e.g. `'36px'`, `'38.5px'`).
 * Returns `0` for empty, negative, invalid, or non-`px` strings.
 */
export function parseCssPx(raw: string | null | undefined): number {
  if (typeof raw !== 'string') return 0
  const trimmed = raw.trim()
  if (trimmed.length === 0) return 0
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))px$/iu.exec(trimmed)
  if (!match) return 0
  const value = Number(match[1])
  if (!Number.isFinite(value) || value <= 0) return 0
  return value
}

function isValidMeasuredClearance(value: number | undefined): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= MAX_MEASURED_TOP_CLEARANCE_PX
  )
}

function readFrameTopClearanceVar(
  element: DrawerClearanceElementLike | null | undefined,
  win: DrawerClearanceWindowLike | null | undefined,
): number {
  if (!element || typeof win?.getComputedStyle !== 'function') return 0
  const raw = win.getComputedStyle(element).getPropertyValue('--dsh-frame-top-clearance')
  const parsed = parseCssPx(raw)
  return isValidMeasuredClearance(parsed) ? parsed : 0
}

/**
 * Resolve the pixel offset from the top of the viewport where floating side
 * drawers and their backdrop should begin.
 */
export function resolveDrawerTopClearance(
  doc?: DrawerClearanceDocumentLike | null,
  win?: DrawerClearanceWindowLike | null,
): number {
  if (!doc) return 0

  const docEl = doc.documentElement ?? null
  const windowsTitlebarEl = doc.querySelector?.('[data-windows-titlebar]') ?? null
  const rootEl = doc.querySelector?.('.dsh-lp-root') ?? null

  const isWindowsChrome =
    docEl?.getAttribute?.('data-platform') === 'win32' ||
    (windowsTitlebarEl !== null &&
      windowsTitlebarEl.getAttribute?.('data-windows-titlebar') !== 'false')

  const candidates: number[] = []

  const rootVar = readFrameTopClearanceVar(rootEl, win)
  if (isValidMeasuredClearance(rootVar)) candidates.push(rootVar)

  const titlebarVar = readFrameTopClearanceVar(windowsTitlebarEl, win)
  if (isValidMeasuredClearance(titlebarVar)) candidates.push(titlebarVar)

  const docVar = readFrameTopClearanceVar(docEl, win)
  if (isValidMeasuredClearance(docVar)) candidates.push(docVar)

  const rootTop = rootEl?.getBoundingClientRect?.().top
  if (typeof rootTop === 'number' && Number.isFinite(rootTop)) {
    const roundedTop = Math.round(rootTop)
    if (isValidMeasuredClearance(roundedTop)) candidates.push(roundedTop)
  }

  const wco = win?.navigator?.windowControlsOverlay
  if (wco?.visible === true && typeof wco.getTitlebarAreaRect === 'function') {
    const rectHeight = wco.getTitlebarAreaRect().height
    if (typeof rectHeight === 'number' && Number.isFinite(rectHeight)) {
      const roundedHeight = Math.round(rectHeight)
      if (isValidMeasuredClearance(roundedHeight)) candidates.push(roundedHeight)
    }
  }

  const measured = candidates.length > 0 ? Math.max(...candidates) : 0
  if (measured > 0) return measured
  return isWindowsChrome ? DEFAULT_WINDOWS_TITLEBAR_CLEARANCE_PX : 0
}

/**
 * Build the inline CSS custom property style for `.dsh-lp-drawer-backdrop`.
 */
export function buildDrawerBackdropStyle(topClearancePx: number): CSSProperties | undefined {
  if (!Number.isFinite(topClearancePx) || topClearancePx <= 0) return undefined
  return {
    '--lp-drawer-top-clearance': `${Math.round(topClearancePx)}px`,
  } as CSSProperties
}
