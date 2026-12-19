/**
 * iPadOS-style frosted Folder tile showing a live 2×2 miniature grid of up to
 * four child app icons, with merge-target halo feedback when dragging an app
 * over its 60% center zone.
 */
import type React from 'react'
import { memo, useEffect, useRef } from 'react'
import type {
  DesktopItem,
  DiscoveredApp,
  FolderDesktopItem,
  IconOverridesMap,
} from '../../shared/types.ts'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import { AppIconVisual } from './AppIconTile.tsx'
import type { Point2D } from './motion-state.ts'

export interface FolderTileProps {
  readonly folder: FolderDesktopItem
  readonly pageIndex?: number
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly overrides?: IconOverridesMap
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly isMergeTarget?: boolean
  readonly mergeHintLabel?: string
  readonly itemCountAria?: string
  readonly onOpen: (folder: FolderDesktopItem, originPoint?: Point2D) => void
  readonly onContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    folder: FolderDesktopItem,
  ) => void
  readonly onPointerDown?: (event: React.PointerEvent<HTMLElement>) => void
  readonly onItemPointerDown?: (
    event: React.PointerEvent<HTMLElement>,
    item: DesktopItem,
    pageIndex: number,
  ) => void
}

/**
 * Interactive desktop folder tile with live 2×2 preview grid.
 */
function FolderTileInner({
  folder,
  pageIndex,
  appsById,
  overrides,
  renderFactorySlot,
  isMergeTarget = false,
  mergeHintLabel,
  itemCountAria,
  onOpen,
  onContextMenu,
  onPointerDown,
  onItemPointerDown,
}: FolderTileProps): React.ReactElement {
  const longPressTimerRef = useRef<number | null>(null)
  const longPressResetTimerRef = useRef<number | null>(null)
  const longPressFiredRef = useRef(false)
  const pressOriginRef = useRef<{ x: number; y: number; pointerId: number } | null>(null)
  const clearLongPress = (): void => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    pressOriginRef.current = null
  }
  const clearLongPressReset = (): void => {
    if (longPressResetTimerRef.current !== null) {
      window.clearTimeout(longPressResetTimerRef.current)
      longPressResetTimerRef.current = null
    }
  }
  useEffect(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current)
        longPressTimerRef.current = null
      }
      if (longPressResetTimerRef.current !== null) {
        window.clearTimeout(longPressResetTimerRef.current)
        longPressResetTimerRef.current = null
      }
    },
    [],
  )
  const previewApps = folder.children
    .map((childId) => appsById.get(childId))
    .filter((app): app is DiscoveredApp => app !== undefined)
    .slice(0, 4)

  const ariaLabel = itemCountAria ? `${folder.title}, ${itemCountAria}` : folder.title

  return (
    <button
      type="button"
      className="dsh-lp-tile"
      data-lp-drop-target="true"
      data-lp-item-id={folder.itemId}
      data-lp-item-kind="folder"
      data-merge-target={isMergeTarget ? 'true' : undefined}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (longPressFiredRef.current) {
          longPressFiredRef.current = false
          clearLongPressReset()
          return
        }
        const squircle =
          event.currentTarget.querySelector<HTMLElement>('[data-lp-squircle="true"]') ??
          event.currentTarget
        const rect = squircle.getBoundingClientRect()
        const originPoint: Point2D | undefined =
          rect.width > 0 && rect.height > 0
            ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
            : undefined
        onOpen(folder, originPoint)
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        event.stopPropagation()
        onContextMenu({ clientX: event.clientX, clientY: event.clientY }, folder)
      }}
      onKeyDown={(event) => {
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
          event.preventDefault()
          event.stopPropagation()
          const rect = event.currentTarget.getBoundingClientRect()
          onContextMenu(
            { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
            folder,
          )
        }
      }}
      onPointerDown={(event) => {
        clearLongPressReset()
        longPressFiredRef.current = false
        onPointerDown?.(event)
        if (pageIndex !== undefined) {
          onItemPointerDown?.(event, folder, pageIndex)
        }
        if (event.pointerType === 'mouse') return
        clearLongPress()
        const rect = event.currentTarget.getBoundingClientRect()
        pressOriginRef.current = {
          x: event.clientX,
          y: event.clientY,
          pointerId: event.pointerId,
        }
        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null
          if (!pressOriginRef.current) return
          longPressFiredRef.current = true
          onContextMenu(
            { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 },
            folder,
          )
        }, 500)
      }}
      onPointerMove={(event) => {
        const origin = pressOriginRef.current
        if (!origin || origin.pointerId !== event.pointerId) return
        if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 6) {
          clearLongPress()
        }
      }}
      onPointerUp={() => {
        if (longPressTimerRef.current !== null) {
          window.clearTimeout(longPressTimerRef.current)
          longPressTimerRef.current = null
        }
        pressOriginRef.current = null
        if (longPressFiredRef.current) {
          clearLongPressReset()
          longPressResetTimerRef.current = window.setTimeout(() => {
            longPressResetTimerRef.current = null
            longPressFiredRef.current = false
          }, 0)
        }
      }}
      onPointerCancel={() => {
        clearLongPress()
        clearLongPressReset()
        longPressFiredRef.current = false
      }}
    >
      <span className="dsh-lp-squircle-wrap">
        {isMergeTarget && (
          <>
            <span className="dsh-lp-merge-ring" aria-hidden="true" />
            {mergeHintLabel && (
              <span className="dsh-lp-merge-badge" aria-hidden="true">
                {mergeHintLabel}
              </span>
            )}
          </>
        )}
        <span
          className="dsh-lp-folder-squircle"
          data-lp-squircle="true"
          aria-hidden="true"
        >
          {previewApps.map((childApp) => (
            <AppIconVisual
              key={childApp.itemId}
              app={childApp}
              overrides={overrides}
              renderFactorySlot={renderFactorySlot}
              variant="mini"
            />
          ))}
        </span>
      </span>
      <span className="dsh-lp-tile-label">{folder.title}</span>
      <span className="dsh-lp-tile-hover-tip" aria-hidden="true">
        {folder.title}
      </span>
    </button>
  )
}

export const FolderTile = memo(FolderTileInner)
