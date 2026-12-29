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
  SplitDesktopStage,
  type SplitDesktopStageHandle,
  type SplitDesktopStageProps,
} from './SplitDesktopStage.tsx'
export {
  SWIPE_HORIZONTAL_RATIO,
  SWIPE_MIN_DISTANCE_PX,
  resolveTouchSwipeOutcome,
  useCarouselMotion,
  type ResolveTouchSwipeInput,
  type SwipeGestureOutcome,
  type UseCarouselMotionOptions,
  type UseCarouselMotionResult,
} from './useCarouselMotion.ts'
export {
  STRICT_ZONE_OUTSIDE_TOLERANCE_PX,
  evaluateZoneDragBounds,
  useDesktopDrag,
  type ActiveDesktopDrag,
  type ArmedMergeTarget,
  type SettlingDesktopGhost,
  type StartExtractedAppDragArgs,
  type UseDesktopDragOptions,
  type UseDesktopDragResult,
  type ZoneDragBoundsInput,
  type ZoneDragBoundsResult,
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
  LiquidGlassPreviewFilterDefs,
  TintedIconFilterDefs,
  useLiquidGlassPreviewFilterIds,
  useTintedIconFilterIds,
  type LiquidGlassPreviewFilterDefsProps,
  type LiquidGlassPreviewFilterIds,
  type TintedIconFilterDefsProps,
  type TintedIconFilterIds,
  type TintedIconFilterVars,
} from './TintedIconFilterDefs.tsx'
export {
  buildAppContextMenuItems,
  buildFolderContextMenuItems,
  buildKeyboardMoveActions,
  findIconTileOpener,
  sortItemsByVisualOrder,
  type ActiveCanvasContext,
  type ActiveCanvasKey,
} from './context-menu-builder.ts'
export {
  useTileLongPress,
  type TileLongPressPoint,
  type UseTileLongPressOptions,
  type UseTileLongPressResult,
} from './useTileLongPress.ts'
export {
  WHEEL_EDGE_BOUNCE_HOLD_MS,
  WHEEL_EDGE_BOUNCE_PX,
  WHEEL_GESTURE_IDLE_MS,
  WHEEL_LINE_HEIGHT_PX,
  WHEEL_MIN_COOLDOWN_MS,
  WHEEL_PAGE_HEIGHT_PX,
  WHEEL_REARM_ACCELERATION_RATIO,
  WHEEL_REARM_MIN_DELTA_PX,
  WHEEL_REARM_MIN_MS,
  WHEEL_REVERSE_GRACE_MS,
  WHEEL_REVERSE_THRESHOLD_PX,
  WHEEL_TRIGGER_THRESHOLD_PX,
  createSplitWheelRouter,
  createWheelPagingController,
  normalizeWheelDeltas,
  resolveDominantWheelAxis,
  resolveWheelZoneTarget,
  shouldYieldWheelToTarget,
  type NormalizedWheelDeltas,
  type SplitWheelHandleInput,
  type SplitWheelHandleResult,
  type SplitWheelRouter,
  type SplitWheelZone,
  type SplitWheelZoneElementLike,
  type SplitWheelZoneElements,
  type SplitWheelZoneRectLike,
  type WheelAxis,
  type WheelDeltaInput,
  type WheelDirection,
  type WheelPagingController,
  type WheelPagingInput,
  type WheelPagingOutcome,
  type WheelTargetComputedStyle,
  type WheelTargetElementLike,
  type WheelTargetStyleReader,
} from './wheel-paging.ts'
