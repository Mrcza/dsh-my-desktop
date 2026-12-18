/**
 * Single desktop page 2D CSS Grid rendered from a viewport-bounded
 * `ProjectedLayoutPage` (or `projectPageForColumns` fallback) so responsive
 * narrow/short layouts never overwrite canonical 5×4 coordinates.
 */
import type React from 'react'
import { useMemo } from 'react'
import type {
  DesktopItem,
  DesktopPage,
  DiscoveredApp,
  FolderDesktopItem,
  IconOverridesMap,
  ProjectedLayoutPage,
  WidgetDesktopItem,
  WidgetSize,
} from '../../shared/types.ts'
import { projectPageForColumns } from '../../shared/grid-layout.ts'
import type { RenderFactorySlotFn } from '../dsh-types.ts'
import type { MyDesktopTranslateFn } from '../i18n/index.ts'
import { AppIconTile } from './AppIconTile.tsx'
import { FolderTile } from './FolderTile.tsx'
import type { ActiveDesktopDrag } from './useDesktopDrag.ts'

export interface RenderWidgetItemArgs {
  readonly item: WidgetDesktopItem
  readonly colSpan: number
  readonly rowSpan: number
  readonly colorScheme: 'light' | 'dark'
  readonly isDragging: boolean
  readonly onResizeWidget: (itemId: string, newSize: WidgetSize) => void
  readonly onRemoveWidget: (itemId: string, displayName: string) => void
}

export interface DesktopGridProps {
  readonly page: DesktopPage
  /** Pre-projected viewport-bounded slice from `projectLayoutForViewport`. */
  readonly projectedPage?: ProjectedLayoutPage
  readonly pageIndex: number
  readonly cols: number
  readonly rows: number
  readonly colorScheme: 'light' | 'dark'
  readonly appsById: ReadonlyMap<string, DiscoveredApp>
  readonly overrides: IconOverridesMap
  readonly activeDrag: ActiveDesktopDrag | null
  readonly t: MyDesktopTranslateFn
  readonly renderFactorySlot?: RenderFactorySlotFn
  readonly renderWidgetItem?: (args: RenderWidgetItemArgs) => React.ReactNode
  readonly setGridElementRef: (pageIndex: number, el: HTMLDivElement | null) => void
  readonly onActivateApp: (app: DiscoveredApp) => void
  readonly onOpenFolder: (folder: FolderDesktopItem) => void
  readonly onAppContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    app: DiscoveredApp,
  ) => void
  readonly onFolderContextMenu: (
    point: { readonly clientX: number; readonly clientY: number },
    folder: FolderDesktopItem,
  ) => void
  readonly onItemPointerDown: (
    event: React.PointerEvent<HTMLElement>,
    item: DesktopItem,
    pageIndex: number,
  ) => void
  readonly onResizeWidget: (itemId: string, newSize: WidgetSize) => void
  readonly onRemoveWidget: (itemId: string, displayName: string) => void
}

/**
 * Render one page's losslessly projected 2D grid of apps, folders, and widgets.
 */
export function DesktopGrid({
  page,
  projectedPage,
  pageIndex,
  cols,
  rows,
  colorScheme,
  appsById,
  overrides,
  activeDrag,
  t,
  renderFactorySlot,
  renderWidgetItem,
  setGridElementRef,
  onActivateApp,
  onOpenFolder,
  onAppContextMenu,
  onFolderContextMenu,
  onItemPointerDown,
  onResizeWidget,
  onRemoveWidget,
}: DesktopGridProps): React.ReactElement {
  const projected = useMemo(
    () => projectedPage ?? projectPageForColumns(page, cols, rows),
    [projectedPage, page, cols, rows],
  )
  const compact = cols <= 3

  const gridStyle = {
    '--dsh-lp-cols': projected.cols,
    '--dsh-lp-rows': projectedPage ? projected.rows : Math.max(rows, projected.rows),
  } as React.CSSProperties

  return (
    <div
      ref={(el) => {
        setGridElementRef(pageIndex, el)
      }}
      className="dsh-lp-grid"
      data-lp-page-index={pageIndex}
      style={gridStyle}
    >
      {projected.items.map((placed) => {
        const { item, col, row, colSpan, rowSpan } = placed
        const isDraggedOrigin = activeDrag?.item.itemId === item.itemId
        const isMergeTarget =
          activeDrag?.armedMerge?.targetId === item.itemId &&
          activeDrag.currentPageIndex === pageIndex

        const cellStyle: React.CSSProperties = {
          gridColumn: `${col + 1} / span ${colSpan}`,
          gridRow: `${row + 1} / span ${rowSpan}`,
        }

        if (item.kind === 'app') {
          const app = appsById.get(item.itemId)
          if (!app) return null
          return (
            <div
              key={item.itemId}
              className="dsh-lp-grid-cell"
              data-drag-origin={isDraggedOrigin ? 'true' : undefined}
              style={cellStyle}
            >
              {isDraggedOrigin && <div className="dsh-lp-placeholder-outline" aria-hidden="true" />}
              <AppIconTile
                app={app}
                overrides={overrides}
                renderFactorySlot={renderFactorySlot}
                compact={compact}
                isMergeTarget={isMergeTarget}
                mergeHintLabel={isMergeTarget ? t('folder.mergePreview') : undefined}
                onActivate={onActivateApp}
                onContextMenu={onAppContextMenu}
                onPointerDown={(event) => {
                  onItemPointerDown(event, item, pageIndex)
                }}
              />
            </div>
          )
        }

        if (item.kind === 'folder') {
          return (
            <div
              key={item.itemId}
              className="dsh-lp-grid-cell"
              data-drag-origin={isDraggedOrigin ? 'true' : undefined}
              style={cellStyle}
            >
              {isDraggedOrigin && <div className="dsh-lp-placeholder-outline" aria-hidden="true" />}
              <FolderTile
                folder={item}
                appsById={appsById}
                overrides={overrides}
                renderFactorySlot={renderFactorySlot}
                isMergeTarget={isMergeTarget}
                mergeHintLabel={isMergeTarget ? t('folder.appendPreview') : undefined}
                itemCountAria={t('folder.itemCount', { count: item.children.length })}
                onOpen={onOpenFolder}
                onContextMenu={onFolderContextMenu}
                onPointerDown={(event) => {
                  onItemPointerDown(event, item, pageIndex)
                }}
              />
            </div>
          )
        }

        // Widget item
        return (
          <div
            key={item.itemId}
            className="dsh-lp-grid-cell dsh-lp-grid-cell-widget"
            data-drag-origin={isDraggedOrigin ? 'true' : undefined}
            data-lp-item-id={item.itemId}
            data-lp-item-kind="widget"
            style={cellStyle}
            onPointerDown={(event) => {
              onItemPointerDown(event, item, pageIndex)
            }}
          >
            {isDraggedOrigin && <div className="dsh-lp-placeholder-outline" aria-hidden="true" />}
            {renderWidgetItem ? (
              renderWidgetItem({
                item,
                colSpan,
                rowSpan,
                colorScheme,
                isDragging: isDraggedOrigin,
                onResizeWidget,
                onRemoveWidget,
              })
            ) : (
              <div className="dsh-lp-widget-surface" style={{ padding: 14 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{item.widgetId}</div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
