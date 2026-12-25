/**
 * Pure guards and MutationObserver helpers for the top-bar DSH window-drag
 * region (`.dsh-lp-window-drag-region`).
 *
 * On Windows Electron, `-webkit-app-region: drag` bypasses CSS `z-index` and
 * portaled backdrops, so a draggable strip must only be enabled when:
 * 1. MyDesktop is the active central panel;
 * 2. no desktop overlay or item drag is active; and
 * 3. no external modal dialog/alertdialog/aria-modal is visible outside
 *    MyDesktop's root.
 */
import {
  isVisiblePopoverElement,
  type PopoverComputedStyle,
  type PopoverElementLike,
  type PopoverStyleReader,
} from '../composer/composer-popover.ts'

export const EXTERNAL_WINDOW_DRAG_BLOCKER_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open]'

export const EXTERNAL_OVERLAY_MUTATION_ATTRIBUTES: readonly string[] = [
  'hidden',
  'aria-hidden',
  'aria-modal',
  'inert',
  'open',
  'role',
  'style',
  'class',
  'data-state',
]

export interface WindowDragGuardState {
  readonly isDesktopActive: boolean
  readonly overlayActive: boolean
  readonly itemDragActive: boolean
  readonly externalOverlayOpen: boolean
}

/** Structural element contract satisfied by `HTMLElement` and test fakes. */
export interface WindowDragElementLike extends PopoverElementLike {}

/** Structural root container contract satisfied by `HTMLElement` and test fakes. */
export interface WindowDragRootLike {
  contains(node: unknown): boolean
}

/** Structural `Document` contract satisfied by browser `document` and test fakes. */
export interface WindowDragDocumentLike {
  readonly body?: unknown
  readonly documentElement?: unknown
  querySelectorAll(selector: string): ArrayLike<WindowDragElementLike>
}

export interface WindowDragMutationRecordLike {
  readonly target: unknown
}

export interface WindowDragMutationObserverLike {
  observe(
    target: unknown,
    options: {
      readonly childList: boolean
      readonly subtree: boolean
      readonly attributes: boolean
      readonly attributeFilter: string[]
    },
  ): void
  disconnect(): void
}

export type WindowDragObserverCtor = new (
  callback: (records: readonly WindowDragMutationRecordLike[]) => void,
) => WindowDragMutationObserverLike

export interface ObserveExternalOverlayOptions {
  readonly doc?: WindowDragDocumentLike | null
  readonly rootEl?: WindowDragRootLike | null
  readonly onChange: (open: boolean) => void
  readonly ObserverCtor?: WindowDragObserverCtor
  readonly scheduleFrame?: (callback: () => void) => () => void
  readonly readStyle?: PopoverStyleReader<WindowDragElementLike>
}

function readBrowserStyle(element: WindowDragElementLike): PopoverComputedStyle | null {
  if (typeof getComputedStyle !== 'function') return null
  try {
    const style = getComputedStyle(element as unknown as Element)
    return { display: style.display, visibility: style.visibility }
  } catch {
    return null
  }
}

function defaultScheduleFrame(callback: () => void): () => void {
  if (typeof requestAnimationFrame === 'function' && typeof cancelAnimationFrame === 'function') {
    const id = requestAnimationFrame(callback)
    return () => {
      cancelAnimationFrame(id)
    }
  }
  const timer = setTimeout(callback, 0)
  return () => {
    clearTimeout(timer)
  }
}

/**
 * Determine whether the header window-drag strip should be active right now.
 */
export function shouldEnableHeaderWindowDrag(state: WindowDragGuardState): boolean {
  return (
    state.isDesktopActive &&
    !state.overlayActive &&
    !state.itemDragActive &&
    !state.externalOverlayOpen
  )
}

/**
 * Detect whether any visible external modal/dialog exists outside MyDesktop's
 * root and collapsed Spotlight dialog.
 */
export function hasBlockingExternalOverlay(
  doc?: WindowDragDocumentLike | null,
  rootEl?: WindowDragRootLike | null,
  readStyle: PopoverStyleReader<WindowDragElementLike> = readBrowserStyle,
): boolean {
  if (!doc) return false
  const candidates = doc.querySelectorAll(EXTERNAL_WINDOW_DRAG_BLOCKER_SELECTOR)
  for (let i = 0; i < candidates.length; i += 1) {
    const node = candidates[i]
    if (!node) continue
    if (node.getAttribute('data-spotlight-dialog') === 'true') continue
    if (rootEl && rootEl.contains(node)) continue
    if (node.closest('[aria-hidden="true"]') !== null) continue
    if (isVisiblePopoverElement(node, readStyle)) return true
  }
  return false
}

/**
 * Observe external DOM mutations and report transitions in blocking overlay
 * visibility. Mutations whose targets all live inside `rootEl` are ignored so
 * desktop animations and clock ticks never trigger scans.
 */
export function observeExternalOverlayState({
  doc = typeof document === 'undefined' ? null : (document as unknown as WindowDragDocumentLike),
  rootEl = null,
  onChange,
  ObserverCtor =
    typeof MutationObserver === 'function'
      ? (MutationObserver as unknown as WindowDragObserverCtor)
      : undefined,
  scheduleFrame = defaultScheduleFrame,
  readStyle = readBrowserStyle,
}: ObserveExternalOverlayOptions): () => void {
  let lastOpen = hasBlockingExternalOverlay(doc, rootEl, readStyle)
  onChange(lastOpen)

  if (!doc || !ObserverCtor) {
    return () => {}
  }

  const observeTarget = doc.body ?? doc.documentElement
  if (!observeTarget) {
    return () => {}
  }

  let disposed = false
  let cancelPending: (() => void) | null = null

  const evaluate = (): void => {
    cancelPending = null
    if (disposed) return
    const nextOpen = hasBlockingExternalOverlay(doc, rootEl, readStyle)
    if (nextOpen !== lastOpen) {
      lastOpen = nextOpen
      onChange(nextOpen)
    }
  }

  const observer = new ObserverCtor((records) => {
    if (disposed) return
    const hasExternalRecord =
      rootEl === null || records.some((record) => !rootEl.contains(record.target))
    if (!hasExternalRecord) return
    if (cancelPending !== null) return
    cancelPending = scheduleFrame(evaluate)
  })

  observer.observe(observeTarget, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [...EXTERNAL_OVERLAY_MUTATION_ATTRIBUTES],
  })

  return () => {
    disposed = true
    cancelPending?.()
    cancelPending = null
    observer.disconnect()
  }
}
