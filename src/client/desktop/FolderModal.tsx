/**
 * Frosted glass Folder expansion modal (`backdrop-filter: blur(28px) saturate(180%)`).
 *
 * Capabilities:
 * - Click-to-edit inline folder title (Enter / blur saves, Esc cancels edit)
 * - 3×3 responsive app grid (scrollable when > 9 apps)
 * - Internal Pointer Events drag-and-drop reorder
 * - Seamless drag-outside handoff (>300ms outside modal bounds closes modal and
 *   transfers control directly into `useDesktopDrag`'s live desktop drag)
 * - Context menu on child apps including "Move out of folder"
 */
import type React from 'react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type {
  DiscoveredApp,
  FolderDesktopItem,
  IconOverridesMap,
} from '../../shared/types.ts'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import type { LaunchpadTranslateFn } from '../i18n/index.ts'
import { useFocusTrap } from '../a11y/useFocusTrap.ts'
import { AppIconTile, AppIconVisual } from './AppIconTile.tsx'
import { createBrowserClickSuppression, type ClickSuppression } from './click-suppression.ts'
import {
  parseFolderChildIndex,
  resolveFolderChildren,
  resolveReorderTargetIndex,
} from './folder-child-index.ts'
import type { StartExtractedAppDragArgs } from './useDesktopDrag.ts'

const DRAG_THRESHOLD_PX = 6
const DRAG_OUTSIDE_HANDOFF_MS = 300

export interface FolderModalProps {
  readonly folder: FolderDesktopItem | null
  readonly folderPageIndex: number
  readonly autoFocusRename?: boolean
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly overrides?: IconOverridesMap
  readonly colorScheme: 'light' | 'dark'
  readonly t: LaunchpadTranslateFn
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly onClose: () => void
  readonly onRename: (folderId: string, nextTitle: string) => void
  readonly onReorderChildren: (folderId: string, fromIndex: number, toIndex: number) => void
  readonly onActivateApp: (app: DiscoveredApp) => void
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
  readonly leaving: boolean
}

/**
 * Portaled spring-animated frosted folder modal.
 */
export function FolderModal({
  folder,
  folderPageIndex,
  autoFocusRename = false,
  appsById,
  overrides,
  colorScheme,
  t,
  renderFactorySlot,
  onClose,
  onRename,
  onReorderChildren,
  onActivateApp,
  onAppContextMenu,
  onHandoffToDesktopDrag,
}: FolderModalProps): React.ReactElement | null {
  const titleId = useId()
  const modalCardRef = useRef<HTMLDivElement | null>(null)
  const gridRef = useRef<HTMLDivElement | null>(null)
  const titleInputRef = useRef<HTMLInputElement | null>(null)
  const ghostRef = useRef<HTMLDivElement | null>(null)

  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [internalDrag, setInternalDrag] = useState<InternalDragState | null>(null)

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
  } | null>(null)
  const outsideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const clickSuppressionRef = useRef<ClickSuppression | null>(null)
  const clickSuppression =
    clickSuppressionRef.current ?? (clickSuppressionRef.current = createBrowserClickSuppression())
  const windowCleanupRef = useRef<(() => void) | null>(null)
  const rafRef = useRef<number | null>(null)
  useFocusTrap(folder !== null, modalCardRef)

  const folderId = folder?.itemId ?? null
  const folderTitle = folder?.title ?? ''

  useEffect(() => {
    if (!folderId) {
      setEditingTitle(false)
      return
    }
    setTitleDraft(folderTitle)
    if (autoFocusRename) {
      setEditingTitle(true)
    } else {
      setEditingTitle(false)
    }
  }, [folderId, folderTitle, autoFocusRename])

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

  const stopInternalDrag = useCallback((): void => {
    clearDragTimers()
    windowCleanupRef.current?.()
    windowCleanupRef.current = null
    pendingRef.current = null
    dragRef.current = null
    setInternalDrag(null)
  }, [clearDragTimers])

  useEffect(() => {
    return () => {
      stopInternalDrag()
      clickSuppression.reset()
    }
  }, [stopInternalDrag, clickSuppression])

  useEffect(() => {
    if (!folder) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (dragRef.current) {
        event.preventDefault()
        event.stopPropagation()
        stopInternalDrag()
        return
      }
      if (editingTitle) {
        event.preventDefault()
        event.stopPropagation()
        setTitleDraft(folder.title)
        setEditingTitle(false)
        return
      }
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [folder, editingTitle, onClose, stopInternalDrag])

  const commitTitle = (): void => {
    if (!folder) return
    const trimmed = titleDraft.trim()
    if (trimmed.length > 0 && trimmed !== folder.title) {
      onRename(folder.itemId, trimmed)
    } else {
      setTitleDraft(folder.title)
    }
    setEditingTitle(false)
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
    const cells = grid.querySelectorAll<HTMLElement>('[data-lp-folder-child-index]')
    for (const cell of cells) {
      const rect = cell.getBoundingClientRect()
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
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
    if (event.button !== 0 || editingTitle || !folder) return
    if (dragRef.current || pendingRef.current) return
    const rect = event.currentTarget.getBoundingClientRect()
    pendingRef.current = {
      pointerId: event.pointerId,
      appId,
      index: rawIndex,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
    }
    // Fresh press starts a new interaction; never inherit a stale suppression.
    clickSuppression.reset()

    const onMove = (moveEvent: PointerEvent): void => {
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

      // Check whether pointer exited the modal card bounding box.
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
            if (!liveDrag || !liveFolder) return
            const pointer = lastPointerRef.current
            stopInternalDrag()
            clickSuppression.reset()
            onClose()
            onHandoffToDesktopDrag({
              pointerId: liveDrag.pointerId,
              appId: liveDrag.appId,
              sourceFolderId: liveFolder.itemId,
              originPageIndex: folderPageIndex,
              clientX: pointer.x,
              clientY: pointer.y,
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

    const onEnd = (event: Event): void => {
      const pointerId = 'pointerId' in event ? (event as PointerEvent).pointerId : undefined
      const active = dragRef.current
      const pending = pendingRef.current
      if (pointerId !== undefined) {
        if (active && pointerId !== active.pointerId) return
        if (!active && pending && pointerId !== pending.pointerId) return
      }
      const wasDragging = active !== null
      stopInternalDrag()
      if (wasDragging && event.type === 'pointerup') {
        clickSuppression.expireAfterPointerUp()
      } else if (event.type !== 'pointerup') {
        clickSuppression.reset()
      }
    }

    windowCleanupRef.current?.()
    const cleanup = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      window.removeEventListener('blur', onEnd)
    }
    windowCleanupRef.current = cleanup
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    window.addEventListener('blur', onEnd)
  }

  if (!folder || typeof document === 'undefined') return null

  // Resolved children keep their original `folder.children` index; unresolved
  // ids are hidden from the grid but still occupy their raw slot.
  const childApps = resolveFolderChildren(folder.children, appsById)

  const draggedApp = internalDrag ? appsById.get(internalDrag.appId) : undefined

  return createPortal(
    <div
      className="dsh-lp-modal-backdrop is-folder"
      data-color-scheme={colorScheme}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          if (editingTitle) commitTitle()
          onClose()
        }
      }}
    >
      <div
        ref={modalCardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="dsh-lp-folder-modal"
        data-color-scheme={colorScheme}
        data-drag-leaving={internalDrag?.leaving ? 'true' : undefined}
      >
        <div className="dsh-lp-folder-header">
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
              onBlur={commitTitle}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitTitle()
                }
              }}
            />
          ) : (
            <button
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
          <button
            type="button"
            className="dsh-lp-folder-close"
            aria-label={t('folder.close')}
            title={t('folder.close')}
            onClick={onClose}
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <div ref={gridRef} className="dsh-lp-folder-grid">
          {childApps.map(({ app, rawIndex }) => {
            const isBeingDragged = internalDrag?.appId === app.itemId
            return (
              <div
                key={app.itemId}
                data-lp-folder-child-index={rawIndex}
                style={{
                  opacity: isBeingDragged ? 0.25 : 1,
                  transform: isBeingDragged ? 'scale(0.94)' : undefined,
                  transition: 'opacity 140ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <AppIconTile
                  app={app}
                  overrides={overrides}
                  renderFactorySlot={renderFactorySlot}
                  onActivate={(clicked) => {
                    // Consume the single trailing click of the drag just ended.
                    if (clickSuppression.consume()) return
                    onClose()
                    onActivateApp(clicked)
                  }}
                  onContextMenu={(event, target) => {
                    onAppContextMenu(event, target, folder.itemId)
                  }}
                  onPointerDown={(event) => {
                    handleChildPointerDown(event, app.itemId, rawIndex)
                  }}
                />
              </div>
            )
          })}
        </div>

        <p className="dsh-lp-folder-hint">{t('folder.dragOutHint')}</p>
      </div>

      {internalDrag && draggedApp && (
        <div
          ref={ghostRef}
          className="dsh-lp-drag-ghost"
          data-color-scheme={colorScheme}
          style={{
            transform: `translate3d(${lastPointerRef.current.x - internalDrag.offsetX}px, ${lastPointerRef.current.y - internalDrag.offsetY}px, 0) scale(1.06)`,
          }}
        >
          <AppIconVisual
            app={draggedApp}
            overrides={overrides}
            renderFactorySlot={renderFactorySlot}
            variant="full"
          />
        </div>
      )}
    </div>,
    document.body,
  )
}
