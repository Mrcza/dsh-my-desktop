/**
 * iPadOS-style Frosted Glass Folder expansion modal.
 *
 * Capabilities:
 * - Centered large inline-editable folder title positioned outside, directly above
 *   the translucent frosted container (classic iPadOS composition)
 * - Spring expand/collapse anchored via `transform-origin` to the clicked folder tile center
 * - Smooth 3×3 responsive app grid with FLIP spring reflow during internal reorder
 * - 180ms spring drop-settle ghost on internal release
 * - Seamless drag-outside handoff (>300ms outside modal bounds closes modal immediately and
 *   transfers measured ghost geometry & pointer offset into `useDesktopDrag`)
 * - Jiggle Edit Mode support (circular `-` hide badge, click-to-launch suppressed)
 */
import type React from 'react'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type {
  DiscoveredApp,
  FolderDesktopItem,
  GlassStylePreset,
  IconOverridesMap,
  IconStylePreset,
} from '../../shared/types.ts'
import type { IconGlassTone } from '../../shared/background.ts'
import { buildIconTintStyleVars, resolveIconDisplayTitle } from '../../shared/icon-palette.ts'
import type { TintedIconFilterVars } from './TintedIconFilterDefs.tsx'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { useEscapeLayer } from '../a11y/useEscapeLayer.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { AppIconTile, AppIconVisual } from './AppIconTile.tsx'
import { createBrowserClickSuppression, type ClickSuppression } from './click-suppression.ts'
import {
  parseFolderChildIndex,
  resolveFolderChildren,
  resolveReorderTargetIndex,
} from './folder-child-index.ts'
import {
  FLIP_EASING,
  FLIP_REFLOW_DURATION_MS,
  FOLDER_CLOSE_DURATION_MS,
  GHOST_SETTLE_DURATION_MS,
  buildJiggleCssVars,
  computeFlipDeltas,
  computeFolderTransformOrigin,
  computeJiggleMotionProfile,
  prefersReducedMotion,
  type Point2D,
} from './motion-state.ts'
import type { StartExtractedAppDragArgs } from './useDesktopDrag.ts'

const DRAG_THRESHOLD_PX = 6
const DRAG_OUTSIDE_HANDOFF_MS = 300

export interface FolderModalProps {
  readonly folder: FolderDesktopItem | null
  readonly folderPageIndex: number
  readonly originPoint?: Point2D | null
  readonly autoFocusRename?: boolean
  readonly returnFocusRef?: React.RefObject<HTMLElement | null>
  readonly editMode?: boolean
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly overrides?: IconOverridesMap
  readonly colorScheme: 'light' | 'dark'
  readonly glassStyle?: GlassStylePreset
  readonly iconStyle?: IconStylePreset
  readonly iconTintHue?: number
  readonly iconGlassTone?: IconGlassTone
  readonly tintFilterVars?: TintedIconFilterVars
  readonly liquidRefract?: boolean
  readonly t: MyDesktopTranslateFn
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly onClose: () => void
  readonly onRename: (folderId: string, nextTitle: string) => void
  readonly onReorderChildren: (folderId: string, fromIndex: number, toIndex: number) => void
  readonly onActivateApp: (app: DiscoveredApp) => void
  readonly onQuickHideApp?: (app: DiscoveredApp) => void
  readonly onAppContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    app: DiscoveredApp,
    folderId: string,
  ) => void
  readonly onHandoffToDesktopDrag: (args: StartExtractedAppDragArgs) => void
}

interface InternalDragState {
  readonly pointerId: number
  readonly appId: string
  readonly currentIndex: number
  readonly offsetX: number
  readonly offsetY: number
  readonly ghostWidth: number
  readonly ghostHeight: number
  readonly leaving: boolean
}

interface InternalSettleState {
  readonly appId: string
  readonly ghostWidth: number
  readonly ghostHeight: number
  readonly fromX: number
  readonly fromY: number
  readonly toX: number
  readonly toY: number
  readonly settling: boolean
}

/**
 * Portaled spring-animated iPadOS frosted folder modal.
 */
export function FolderModal({
  folder,
  folderPageIndex,
  originPoint = null,
  autoFocusRename = false,
  returnFocusRef,
  editMode = false,
  appsById,
  overrides,
  colorScheme,
  glassStyle = 'balanced',
  iconStyle = 'default',
  iconTintHue = 216,
  iconGlassTone,
  tintFilterVars,
  liquidRefract,
  t,
  renderFactorySlot,
  onClose,
  onRename,
  onReorderChildren,
  onActivateApp,
  onQuickHideApp,
  onAppContextMenu,
  onHandoffToDesktopDrag,
}: FolderModalProps): React.ReactElement | null {
  const titleId = useId()
  const shellRef = useRef<HTMLDivElement | null>(null)
  const modalCardRef = useRef<HTMLDivElement | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const titleInputRef = useRef<HTMLInputElement | null>(null)
  const titleButtonRef = useRef<HTMLButtonElement | null>(null)
  const ghostRef = useRef<HTMLDivElement | null>(null)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [closing, setClosing] = useState(false)
  const [transformOrigin, setTransformOrigin] = useState('50% 50%')
  const [internalDrag, setInternalDrag] = useState<InternalDragState | null>(null)
  const [settlingGhost, setSettlingGhost] = useState<InternalSettleState | null>(null)

  const folderRef = useRef(folder)
  folderRef.current = folder
  const dragRef = useRef<InternalDragState | null>(null)
  const pendingRef = useRef<{
    pointerId: number
    appId: string
    index: number
    startX: number
    startY: number
    offsetX: number
    offsetY: number
    ghostWidth: number
    ghostHeight: number
  } | null>(null)
  const outsideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settleRafRef = useRef<number | null>(null)
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const clickSuppressionRef = useRef<ClickSuppression | null>(null)
  const clickSuppression =
    clickSuppressionRef.current ?? (clickSuppressionRef.current = createBrowserClickSuppression())
  const windowCleanupRef = useRef<(() => void) | null>(null)
  const pointerPressedRef = useRef(false)
  const gestureGenerationRef = useRef(0)
  const capturedPointerRef = useRef<{
    readonly el: Element
    readonly pointerId: number
    readonly generation: number
  } | null>(null)
  const rafRef = useRef<number | null>(null)

  // FLIP refs for 3×3 child grid reorder
  const childNodesRef = useRef<Map<string, HTMLDivElement>>(new Map())
  const prevChildRectsRef = useRef<Map<string, { readonly left: number; readonly top: number }>>(
    new Map(),
  )
  const flipTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const flipRafRef = useRef<number | null>(null)

  useFocusTrap(folder !== null && !closing, shellRef, {
    restoreFocusRef: returnFocusRef,
  })

  const folderId = folder?.itemId ?? null
  const folderTitle = folder?.title ?? ''
  const childrenSignature = folder ? folder.children.join('|') : ''

  const clearSettle = useCallback((): void => {
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
    if (settleRafRef.current !== null) {
      cancelAnimationFrame(settleRafRef.current)
      settleRafRef.current = null
    }
    setSettlingGhost(null)
  }, [])

  const clearCloseTimer = useCallback((): void => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const requestClose = useCallback(
    (immediate = false): void => {
      if (!folderRef.current) return
      clearCloseTimer()
      clearSettle()
      if (immediate || prefersReducedMotion()) {
        setClosing(false)
        onClose()
        return
      }
      setClosing(true)
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null
        setClosing(false)
        onClose()
      }, FOLDER_CLOSE_DURATION_MS)
    },
    [clearCloseTimer, clearSettle, onClose],
  )

  useEffect(() => {
    clearCloseTimer()
    setClosing(false)
    prevChildRectsRef.current = new Map()
    if (!folderId) {
      setEditingTitle(false)
      setTransformOrigin('50% 50%')
      return
    }
    setTitleDraft(folderTitle)
    setEditingTitle(autoFocusRename)
  }, [folderId, folderTitle, autoFocusRename, clearCloseTimer])

  // Compute transform-origin relative to the centered folder shell so open & close
  // spring-scale directly from/to the clicked folder tile.
  useLayoutEffect(() => {
    if (!folderId) return
    const shellEl = shellRef.current
    if (!shellEl) return
    const rect = shellEl.getBoundingClientRect()
    setTransformOrigin(computeFolderTransformOrigin(originPoint, rect))
  }, [folderId, originPoint])

  // Lightweight FLIP spring reflow for the 3×3 folder child grid.
  useLayoutEffect(() => {
    if (!folderId) {
      prevChildRectsRef.current = new Map()
      return
    }
    const nextRects = new Map<string, { readonly left: number; readonly top: number }>()
    for (const [id, el] of childNodesRef.current) {
      if (!el.isConnected) continue
      const rect = el.getBoundingClientRect()
      nextRects.set(id, { left: rect.left, top: rect.top })
    }

    if (prevChildRectsRef.current.size > 0 && !prefersReducedMotion()) {
      const excludeIds = new Set<string>()
      if (internalDrag?.appId) excludeIds.add(internalDrag.appId)
      if (settlingGhost?.appId) excludeIds.add(settlingGhost.appId)

      const deltas = computeFlipDeltas(prevChildRectsRef.current, nextRects, excludeIds)
      if (deltas.size > 0) {
        const animatedNodes: Array<{ readonly id: string; readonly el: HTMLDivElement }> = []
        for (const [id, { dx, dy }] of deltas) {
          const el = childNodesRef.current.get(id)
          if (!el || !el.isConnected) continue
          const existingTimer = flipTimersRef.current.get(id)
          if (existingTimer !== undefined) {
            clearTimeout(existingTimer)
            flipTimersRef.current.delete(id)
          }
          el.style.transition = 'none'
          el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
          animatedNodes.push({ id, el })
        }

        if (animatedNodes.length > 0) {
          void gridRef.current?.offsetHeight
          if (flipRafRef.current !== null) cancelAnimationFrame(flipRafRef.current)
          flipRafRef.current = requestAnimationFrame(() => {
            flipRafRef.current = null
            for (const { id, el } of animatedNodes) {
              if (!el.isConnected) continue
              el.style.transition = `transform ${FLIP_REFLOW_DURATION_MS}ms ${FLIP_EASING}`
              el.style.transform = ''
              const timer = setTimeout(() => {
                flipTimersRef.current.delete(id)
                if (el.isConnected) {
                  el.style.transition = ''
                }
              }, FLIP_REFLOW_DURATION_MS + 40)
              flipTimersRef.current.set(id, timer)
            }
          })
        }
      }
    }

    prevChildRectsRef.current = nextRects
  }, [folderId, childrenSignature, internalDrag?.appId, settlingGhost?.appId])

  useEffect(() => {
    if (!editingTitle) return
    const timer = setTimeout(() => {
      titleInputRef.current?.focus()
      titleInputRef.current?.select()
    }, 20)
    return () => {
      clearTimeout(timer)
    }
  }, [editingTitle])

  const clearDragTimers = useCallback((): void => {
    if (outsideTimerRef.current !== null) {
      clearTimeout(outsideTimerRef.current)
      outsideTimerRef.current = null
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const releaseCapturedPointer = useCallback((): void => {
    const captured = capturedPointerRef.current
    capturedPointerRef.current = null
    if (!captured) return
    try {
      if (captured.el.hasPointerCapture?.(captured.pointerId)) {
        captured.el.releasePointerCapture?.(captured.pointerId)
      }
    } catch {
      // Ignore release errors when the element is detached or capture was lost.
    }
  }, [])

  const stopInternalDrag = useCallback((): void => {
    gestureGenerationRef.current += 1
    clearDragTimers()
    pointerPressedRef.current = false
    windowCleanupRef.current?.()
    windowCleanupRef.current = null
    releaseCapturedPointer()
    pendingRef.current = null
    dragRef.current = null
    setInternalDrag(null)
  }, [clearDragTimers, releaseCapturedPointer])

  useEffect(() => {
    return () => {
      stopInternalDrag()
      clearSettle()
      clearCloseTimer()
      clickSuppression.reset()
      if (flipRafRef.current !== null) {
        cancelAnimationFrame(flipRafRef.current)
        flipRafRef.current = null
      }
      for (const timer of flipTimersRef.current.values()) {
        clearTimeout(timer)
      }
      flipTimersRef.current.clear()
    }
  }, [stopInternalDrag, clearSettle, clearCloseTimer, clickSuppression])

  useEscapeLayer(folder !== null, () => {
    const currentFolder = folderRef.current
    if (!currentFolder) return false
    if (dragRef.current) {
      stopInternalDrag()
      return true
    }
    if (editingTitle) {
      setTitleDraft(currentFolder.title)
      setEditingTitle(false)
      window.requestAnimationFrame(() => {
        titleButtonRef.current?.focus({ preventScroll: true })
      })
      return true
    }
    requestClose()
    return true
  })

  const commitTitle = (restoreFocusToButton = false): void => {
    if (!folder) return
    const trimmed = titleDraft.trim()
    if (trimmed.length > 0 && trimmed !== folder.title) {
      onRename(folder.itemId, trimmed)
    } else {
      setTitleDraft(folder.title)
    }
    setEditingTitle(false)
    if (restoreFocusToButton) {
      window.requestAnimationFrame(() => {
        titleButtonRef.current?.focus({ preventScroll: true })
      })
    }
  }

  const updateGhostPosition = useCallback((clientX: number, clientY: number): void => {
    lastPointerRef.current = { x: clientX, y: clientY }
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      const el = ghostRef.current
      const cur = dragRef.current
      if (!el || !cur) return
      const x = lastPointerRef.current.x - cur.offsetX
      const y = lastPointerRef.current.y - cur.offsetY
      el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.06)`
    })
  }, [])

  const findHoveredChildIndex = useCallback((clientX: number, clientY: number): number | null => {
    const grid = gridRef.current
    if (!grid) return null
    const gridRect = grid.getBoundingClientRect()
    const relX = clientX - gridRect.left
    const relY = clientY - gridRect.top
    const cells = grid.querySelectorAll<HTMLElement>('[data-lp-folder-child-index]')
    for (const cell of cells) {
      // Use layout geometry (offsetLeft/offsetTop) when positioned relative to `grid`
      // so active FLIP translate3d() animations do not cause swap ping-pong under the pointer.
      const useLayoutCoords = cell.offsetParent === grid && cell.offsetWidth > 0 && cell.offsetHeight > 0
      const hit = useLayoutCoords
        ? relX >= cell.offsetLeft &&
          relX <= cell.offsetLeft + cell.offsetWidth &&
          relY >= cell.offsetTop &&
          relY <= cell.offsetTop + cell.offsetHeight
        : (() => {
            const rect = cell.getBoundingClientRect()
            return (
              clientX >= rect.left &&
              clientX <= rect.right &&
              clientY >= rect.top &&
              clientY <= rect.bottom
            )
          })()
      if (hit) {
        const parsed = parseFolderChildIndex(cell.getAttribute('data-lp-folder-child-index'))
        if (parsed !== null) return parsed
      }
    }
    return null
  }, [])

  const handleChildPointerDown = (
    event: React.PointerEvent<HTMLElement>,
    appId: string,
    rawIndex: number,
  ): void => {
    if (event.button !== 0 || editingTitle || closing || !folder) return
    if (dragRef.current || pendingRef.current) return
    clearSettle()
    pointerPressedRef.current = true
    const generation = (gestureGenerationRef.current += 1)
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId)
      capturedPointerRef.current = {
        el: event.currentTarget,
        pointerId: event.pointerId,
        generation,
      }
    } catch {
      capturedPointerRef.current = null
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const ghostWidth = Math.max(72, Math.round(rect.width))
    const ghostHeight = Math.max(72, Math.round(rect.height))
    pendingRef.current = {
      pointerId: event.pointerId,
      appId,
      index: rawIndex,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      ghostWidth,
      ghostHeight,
    }
    clickSuppression.reset()

    const onEnd = (endEvent: Event): void => {
      if (generation !== gestureGenerationRef.current) return
      const pointerId =
        'pointerId' in endEvent ? (endEvent as PointerEvent).pointerId : undefined
      const active = dragRef.current
      const pending = pendingRef.current
      if (pointerId !== undefined) {
        if (active && pointerId !== active.pointerId) return
        if (!active && pending && pointerId !== pending.pointerId) return
      }
      pointerPressedRef.current = false
      const wasDragging = active !== null
      const fromX = active ? lastPointerRef.current.x - active.offsetX : 0
      const fromY = active ? lastPointerRef.current.y - active.offsetY : 0

      stopInternalDrag()

      if (wasDragging && (endEvent.type === 'pointerup' || endEvent.type === 'pointermove')) {
        clickSuppression.expireAfterPointerUp()
        if (active && !prefersReducedMotion()) {
          clearSettle()
          setSettlingGhost({
            appId: active.appId,
            ghostWidth: active.ghostWidth,
            ghostHeight: active.ghostHeight,
            fromX,
            fromY,
            toX: fromX,
            toY: fromY,
            settling: false,
          })
          settleRafRef.current = requestAnimationFrame(() => {
            settleRafRef.current = null
            const tile = gridRef.current?.querySelector<HTMLElement>(
              `[data-lp-item-id="${CSS.escape(active.appId)}"]`,
            )
            const targetRect = tile?.getBoundingClientRect()
            if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
              setSettlingGhost(null)
              return
            }
            setSettlingGhost((prev) =>
              prev && prev.appId === active.appId
                ? {
                    ...prev,
                    toX: targetRect.left,
                    toY: targetRect.top,
                    settling: true,
                  }
                : prev,
            )
            settleTimerRef.current = setTimeout(() => {
              settleTimerRef.current = null
              setSettlingGhost(null)
            }, GHOST_SETTLE_DURATION_MS + 20)
          })
        }
      } else if (endEvent.type !== 'pointerup' && endEvent.type !== 'pointermove') {
        clickSuppression.reset()
      }
    }

    const onMove = (moveEvent: PointerEvent): void => {
      const owner = dragRef.current?.pointerId ?? pendingRef.current?.pointerId
      if (owner !== undefined && moveEvent.pointerId === owner && moveEvent.buttons === 0) {
        onEnd(moveEvent)
        return
      }
      const pending = pendingRef.current
      if (pending && moveEvent.pointerId === pending.pointerId && !dragRef.current) {
        const dist = Math.hypot(
          moveEvent.clientX - pending.startX,
          moveEvent.clientY - pending.startY,
        )
        if (dist < DRAG_THRESHOLD_PX) return

        const started: InternalDragState = {
          pointerId: pending.pointerId,
          appId: pending.appId,
          currentIndex: pending.index,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          ghostWidth: pending.ghostWidth,
          ghostHeight: pending.ghostHeight,
          leaving: false,
        }
        pendingRef.current = null
        dragRef.current = started
        setInternalDrag(started)
        clickSuppression.arm()
        updateGhostPosition(moveEvent.clientX, moveEvent.clientY)
        return
      }

      const active = dragRef.current
      if (!active) return
      if (moveEvent.pointerId !== active.pointerId) return
      updateGhostPosition(moveEvent.clientX, moveEvent.clientY)

      // Check whether pointer exited the frosted folder card bounding box.
      const cardRect = modalCardRef.current?.getBoundingClientRect()
      const isOutside =
        cardRect !== undefined &&
        (moveEvent.clientX < cardRect.left ||
          moveEvent.clientX > cardRect.right ||
          moveEvent.clientY < cardRect.top ||
          moveEvent.clientY > cardRect.bottom)

      if (isOutside) {
        if (!active.leaving) {
          const updated: InternalDragState = { ...active, leaving: true }
          dragRef.current = updated
          setInternalDrag(updated)
        }
        if (outsideTimerRef.current === null) {
          outsideTimerRef.current = setTimeout(() => {
            outsideTimerRef.current = null
            const liveDrag = dragRef.current
            const liveFolder = folderRef.current
            if (!liveDrag || !liveFolder || !pointerPressedRef.current) {
              stopInternalDrag()
              return
            }
            const pointer = lastPointerRef.current
            stopInternalDrag()
            clickSuppression.reset()
            requestClose(true)
            onHandoffToDesktopDrag({
              pointerId: liveDrag.pointerId,
              appId: liveDrag.appId,
              sourceFolderId: liveFolder.itemId,
              originPageIndex: folderPageIndex,
              clientX: pointer.x,
              clientY: pointer.y,
              offsetX: liveDrag.offsetX,
              offsetY: liveDrag.offsetY,
              ghostWidth: liveDrag.ghostWidth,
              ghostHeight: liveDrag.ghostHeight,
            })
          }, DRAG_OUTSIDE_HANDOFF_MS)
        }
        return
      }

      // Pointer returned inside modal: cancel outside handoff timer.
      if (outsideTimerRef.current !== null) {
        clearTimeout(outsideTimerRef.current)
        outsideTimerRef.current = null
      }
      if (active.leaving) {
        const backInside: InternalDragState = { ...active, leaving: false }
        dragRef.current = backInside
        setInternalDrag(backInside)
      }

      // Live internal reorder across 3×3 folder cells.
      const hoveredIndex = findHoveredChildIndex(moveEvent.clientX, moveEvent.clientY)
      const liveFolder = folderRef.current
      if (!liveFolder) return
      const targetIndex = resolveReorderTargetIndex(
        hoveredIndex,
        active.currentIndex,
        liveFolder.children.length,
      )
      if (targetIndex !== null) {
        onReorderChildren(liveFolder.itemId, active.currentIndex, targetIndex)
        const moved: InternalDragState = { ...active, currentIndex: targetIndex }
        dragRef.current = moved
        setInternalDrag(moved)
      }
    }

    const onLostPointerCapture = (event: Event): void => {
      if (generation !== gestureGenerationRef.current) return
      const captured = capturedPointerRef.current
      if (!captured || captured.generation !== generation) return
      if (event.target !== captured.el) return
      const pointerEvent = 'pointerId' in event ? (event as PointerEvent) : null
      const pointerId = pointerEvent?.pointerId
      if (pointerId !== undefined && pointerId !== captured.pointerId) return
      capturedPointerRef.current = null
      const buttonsStillPressed = pointerEvent !== null && (pointerEvent.buttons & 1) !== 0
      if (dragRef.current !== null || buttonsStillPressed) return
      onEnd(event)
    }

    windowCleanupRef.current?.()
    const cleanup = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      window.removeEventListener('lostpointercapture', onLostPointerCapture, true)
      window.removeEventListener('blur', onEnd)
    }
    windowCleanupRef.current = cleanup
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    window.addEventListener('lostpointercapture', onLostPointerCapture, true)
    window.addEventListener('blur', onEnd)
  }

  const tintVars = useMemo(() => buildIconTintStyleVars(iconTintHue), [iconTintHue])

  if (!folder || typeof document === 'undefined') return null

  const childApps = resolveFolderChildren(folder.children, appsById)
  const ghostAppId = internalDrag?.appId ?? settlingGhost?.appId ?? null
  const ghostApp = ghostAppId ? appsById.get(ghostAppId) : undefined
  const ghostDisplayTitle = ghostApp
    ? resolveIconDisplayTitle(ghostApp.itemId, ghostApp.title, overrides)
    : ''

  const registerChildRef = (appId: string) => (el: HTMLDivElement | null): void => {
    if (el) childNodesRef.current.set(appId, el)
    else childNodesRef.current.delete(appId)
  }

  const resolvedIconGlassTone: IconGlassTone = iconGlassTone ?? colorScheme
  const liquidRefractAttr = iconStyle === 'tinted' && liquidRefract ? 'svg' : undefined
  const portalStyle = {
    ...tintVars,
    ...(tintFilterVars ?? {}),
  } as React.CSSProperties

  return createPortal(
    <div
      className="dsh-lp-modal-backdrop is-folder"
      data-color-scheme={colorScheme}
      data-glass-style={glassStyle}
      data-icon-style={iconStyle}
      data-icon-glass-tone={resolvedIconGlassTone}
      data-liquid-refract={liquidRefractAttr}
      data-closing={closing ? 'true' : undefined}
      style={portalStyle}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          if (editingTitle) commitTitle()
          requestClose()
        }
      }}
    >
      <div
        ref={shellRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="dsh-lp-folder-shell"
        data-color-scheme={colorScheme}
        data-closing={closing ? 'true' : undefined}
        style={{ transformOrigin }}
      >
        {/* Classic iPadOS centered editable folder title directly above the frosted card */}
        <div className="dsh-lp-folder-title-area">
          {editingTitle ? (
            <input
              ref={titleInputRef}
              id={titleId}
              type="text"
              className="dsh-lp-folder-title-input"
              aria-label={t('folder.renameAria')}
              maxLength={80}
              value={titleDraft}
              onChange={(event) => {
                setTitleDraft(event.target.value)
              }}
              onBlur={() => {
                commitTitle(false)
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || event.keyCode === 229) return
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitTitle(true)
                }
              }}
            />
          ) : (
            <button
              ref={titleButtonRef}
              id={titleId}
              type="button"
              className="dsh-lp-folder-title-btn"
              title={t('folder.renameHint')}
              onClick={() => {
                setTitleDraft(folder.title)
                setEditingTitle(true)
              }}
            >
              {folder.title}
            </button>
          )}
        </div>

        {/* Translucent rounded 3×3 liquid glass container */}
        <div
          ref={modalCardRef}
          className="dsh-lp-folder-modal"
          data-color-scheme={colorScheme}
          data-drag-leaving={internalDrag?.leaving ? 'true' : undefined}
        >
          <button
            type="button"
            className="dsh-lp-folder-close"
            aria-label={t('folder.close')}
            title={t('folder.close')}
            onClick={() => {
              requestClose()
            }}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <div
            ref={gridRef}
            className="dsh-lp-folder-grid"
            style={{ position: 'relative' }}
            data-edit-mode={editMode ? 'true' : undefined}
            data-internal-dragging={internalDrag ? 'true' : undefined}
          >
            {childApps.map(({ app, rawIndex }) => {
              const isBeingDragged = internalDrag?.appId === app.itemId
              const isSettling = settlingGhost?.appId === app.itemId
              const displayTitle = resolveIconDisplayTitle(app.itemId, app.title, overrides)
              return (
                <div
                  key={app.itemId}
                  ref={registerChildRef(app.itemId)}
                  className="dsh-lp-folder-cell"
                  data-lp-folder-child-index={rawIndex}
                  data-drag-origin={isBeingDragged ? 'true' : undefined}
                  data-drag-settling={isSettling ? 'true' : undefined}
                  data-edit-mode={editMode ? 'true' : undefined}
                  style={
                    editMode
                      ? (buildJiggleCssVars(
                          computeJiggleMotionProfile(app.itemId, 'app', 1, 1),
                        ) as React.CSSProperties)
                      : undefined
                  }
                >
                  <AppIconTile
                    app={app}
                    overrides={overrides}
                    renderFactorySlot={renderFactorySlot}
                    editMode={editMode}
                    removeAriaLabel={t('desktop.editMode.hideAppAria', { name: displayTitle })}
                    onActivate={(clicked) => {
                      if (clickSuppression.consume()) return
                      requestClose(true)
                      onActivateApp(clicked)
                    }}
                    onQuickRemove={onQuickHideApp}
                    onContextMenu={(point, target) => {
                      stopInternalDrag()
                      onAppContextMenu(point, target, folder.itemId)
                    }}
                    onPointerDown={(event) => {
                      handleChildPointerDown(event, app.itemId, rawIndex)
                    }}
                  />
                </div>
              )
            })}
          </div>
        </div>

        <p className="dsh-lp-folder-hint">{t('folder.dragOutHint')}</p>
      </div>

      {internalDrag && ghostApp && (
        <div
          ref={ghostRef}
          className="dsh-lp-drag-ghost"
          data-color-scheme={colorScheme}
          data-glass-style={glassStyle}
          data-icon-style={iconStyle}
          data-icon-glass-tone={resolvedIconGlassTone}
          data-liquid-refract={liquidRefractAttr}
          style={
            {
              ...portalStyle,
              transform: `translate3d(${lastPointerRef.current.x - internalDrag.offsetX}px, ${lastPointerRef.current.y - internalDrag.offsetY}px, 0) scale(1.06)`,
            } as React.CSSProperties
          }
        >
          <div className="dsh-lp-tile" style={{ width: internalDrag.ghostWidth }}>
            <AppIconVisual
              app={ghostApp}
              overrides={overrides}
              renderFactorySlot={renderFactorySlot}
              variant="full"
            />
            <span className="dsh-lp-tile-label">{ghostDisplayTitle}</span>
          </div>
        </div>
      )}

      {!internalDrag && settlingGhost && ghostApp && (
        <div
          className="dsh-lp-drag-ghost is-settling"
          data-color-scheme={colorScheme}
          data-glass-style={glassStyle}
          data-icon-style={iconStyle}
          data-icon-glass-tone={resolvedIconGlassTone}
          data-liquid-refract={liquidRefractAttr}
          style={
            {
              ...portalStyle,
              transform: settlingGhost.settling
                ? `translate3d(${settlingGhost.toX}px, ${settlingGhost.toY}px, 0) scale(1)`
                : `translate3d(${settlingGhost.fromX}px, ${settlingGhost.fromY}px, 0) scale(1.06)`,
              transition: settlingGhost.settling
                ? `transform ${GHOST_SETTLE_DURATION_MS}ms ${FLIP_EASING}, filter ${GHOST_SETTLE_DURATION_MS}ms ease`
                : 'none',
            } as React.CSSProperties
          }
        >
          <div className="dsh-lp-tile" style={{ width: settlingGhost.ghostWidth }}>
            <AppIconVisual
              app={ghostApp}
              overrides={overrides}
              renderFactorySlot={renderFactorySlot}
              variant="full"
            />
            <span className="dsh-lp-tile-label">{ghostDisplayTitle}</span>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
