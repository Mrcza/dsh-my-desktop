/**
 * Desktop UI, drag engine, folder modal, context menu, and background layer exports.
 */
export {
  LaunchpadDesktop,
  type LaunchpadDesktopProps,
  type RenderWidgetItemArgs,
} from './LaunchpadDesktop.tsx'
export {
  DesktopGrid,
  type DesktopGridProps,
} from './DesktopGrid.tsx'
export {
  useDesktopDrag,
  type ActiveDesktopDrag,
  type ArmedMergeTarget,
  type StartExtractedAppDragArgs,
  type UseDesktopDragOptions,
  type UseDesktopDragResult,
} from './useDesktopDrag.ts'
export {
  AppIconTile,
  AppIconVisual,
  buildAppMonogram,
  type AppIconTileProps,
  type AppIconVisualProps,
} from './AppIconTile.tsx'
export {
  FolderTile,
  type FolderTileProps,
} from './FolderTile.tsx'
export {
  FolderModal,
  type FolderModalProps,
} from './FolderModal.tsx'
export {
  ContextMenu,
  type ContextMenuActionItem,
  type ContextMenuProps,
  type ContextMenuState,
} from './ContextMenu.tsx'
export {
  IconCustomizeDialog,
  type IconCustomizeDialogProps,
} from './IconCustomizeDialog.tsx'
export {
  BackgroundLayer,
  type BackgroundLayerProps,
  type WallpaperLoadState,
} from './BackgroundLayer.tsx'
