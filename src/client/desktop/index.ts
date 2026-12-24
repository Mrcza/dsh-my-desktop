/**
 * Desktop UI, drag engine, folder modal, context menu, and background layer exports.
 */
export {
  MyDesktopView,
  type MyDesktopViewProps,
  type RenderWidgetItemArgs,
} from './MyDesktopView.tsx'
export {
  DesktopGrid,
  type DesktopGridProps,
} from './DesktopGrid.tsx'
export {
  useDesktopDrag,
  type ActiveDesktopDrag,
  type ArmedMergeTarget,
  type SettlingDesktopGhost,
  type StartExtractedAppDragArgs,
  type UseDesktopDragOptions,
  type UseDesktopDragResult,
} from './useDesktopDrag.ts'
export {
  BLANK_LONG_PRESS_MOVE_TOLERANCE_PX,
  BLANK_LONG_PRESS_MS,
  FLIP_EASING,
  FLIP_REFLOW_DURATION_MS,
  FOLDER_CLOSE_DURATION_MS,
  GHOST_SETTLE_DURATION_MS,
  computeFlipDeltas,
  computeFolderTransformOrigin,
  isBlankDesktopTarget,
  prefersReducedMotion,
  resolveWidgetGhostSummary,
  shouldActivateAppInMode,
  type FlipDelta,
  type Point2D,
  type RectLike,
  type WidgetGhostSummary,
} from './motion-state.ts'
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
export {
  PresetBackdrop,
  type PresetBackdropProps,
} from './PresetBackdrop.tsx'
export {
  wallpaperSlideshowBus,
  useWallpaperSlideshow,
  useWallpaperSlideshowStatus,
  type SlideshowRuntimeSnapshot,
  type UseWallpaperSlideshowArgs,
  type UseWallpaperSlideshowResult,
} from './wallpaper-slideshow.ts'
export {
  DragGhost,
  type DragGhostProps,
} from './DragGhost.tsx'
export {
  buildAppContextMenuItems,
  buildFolderContextMenuItems,
  buildKeyboardMoveActions,
  findIconTileOpener,
  sortItemsByVisualOrder,
} from './context-menu-builder.ts'
export {
  useTileLongPress,
  type TileLongPressPoint,
  type UseTileLongPressOptions,
  type UseTileLongPressResult,
} from './useTileLongPress.ts'
