# Changelog

All notable changes to `dsh-my-desktop` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.3] - 2026-12-31

### Added
- **Smooth Window-Resize Reflow & GPU Shrink-Preview**: Added debounced resize settle (`130ms`) with zero per-frame React re-renders during window border drags, pure GPU `transform: scale()` shrink-preview (`RESIZE_PREVIEW_MIN_SCALE = 0.25`) while resizing smaller, and a single `320ms` Apple iPadOS spring center-anchored `translate3d` FLIP reflow across `cols`/`rows` and proportional size changes in Classic, Big Screen Free, and Big Screen Split modes (plus smooth FLIP on Settings density change) and `220ms` fade+lift transitions for cross-page entering items (`src/client/desktop/motion-state.ts`, `DesktopGrid.tsx`, `SplitDesktopStage.tsx`, `MyDesktopView.tsx`).
- **Automated Resize & Spotlight Regression Suites**: Added `tests/resize-reflow-motion.test.mjs` covering resize motion constants, fit-scale math, center FLIP deltas, entering-item detection, and CSS/component contracts, and expanded `tests/phase4b-spotlight-widgets.test.mjs` for DSH `0.4.1+` session snapshots.

### Fixed
- **Resize Top Clipping & Pre-Transform Occlusion**: Moved resize preview scaling synchronously inside `ResizeObserver` (eliminating 1-frame rAF lag), lifted pre-transform `overflow: hidden` on inner carousel/page/zone wrappers during active resize (with `visibility: hidden` on inactive slides and `height: auto` on Split zones), zeroed frozen horizontal padding while resizing, and scoped `transform: scale()` / `will-change: transform` behind `[data-resizing-scaled='true']` to preserve Backdrop Roots.
- **DSH `0.4.1-alpha.1` Spotlight Composer Crash**: Added `isSessionSubmittedSnapshot` in `src/client/composer/blank-session-logic.ts` and made `DshSessionSnapshot`'s `pendingSubmissions`, `promptAttempted`, `awaitingFirstTurn`, and `openState` fields optional so `SpotlightChatPill` (`MyDesktopComposerSlot` and `SpotlightHeroViews`) no longer crashes with `TypeError: Cannot read properties of undefined (reading 'length')` when `session.pendingSubmissions` is absent on DSH `0.4.1+`.

## [1.1.2] - 2026-12-29

### Added
- **Pure Colorless Crystal Liquid Glass Icons (`Clear Glass`)**: Upgraded the `tinted` icon style (`透明玻璃` / `Clear Glass`) to iOS 26-inspired pure colorless crystal optics using SVG Snell's Law curved-bevel displacement maps, RGB chromatic dispersion, 4-layer crystal refraction (`src/shared/liquid-glass-optics.ts`, `src/client/desktop/TintedIconFilterDefs.tsx`), and OKLCH luminance-preserving palette utilities (`src/shared/icon-palette.ts`).
- **Adaptive `iconGlassTone` & Atmosphere Refinement**: Added wallpaper/preset luminance-driven `iconGlassTone` resolution (`computePresetBaseLuminance`, `resolveIconGlassTone` in `src/shared/background.ts`) and upgraded the `glow` WebGL shader world to Prism Sanctuary (`琉璃穹光` / `PRISM_SANCTUARY_FRAGMENT_SRC`).
- **Automated Liquid Glass & Dark Unification Suites**: Added `tests/tinted-liquid-glass.test.mjs` and `tests/widget-dark-glass-unification.test.mjs` verifying refraction optics, displacement PNG encoding, SVG filter hygiene, CSS balance/specificity, and accessibility media queries.

### Changed
- **Unified Dark Brushed Metal & Pure-CSS Clear Glass Surfaces**: Extended shared dark brushed-metal tokens (`src/client/styles/tokens.css`) and a pure-CSS 4-layer Clear Glass visual stack (zero SVG refraction on widgets) across all 5 built-in widgets, `WidgetCard`, `FolderModal`, `WidgetGalleryDrawer`, widget `DragGhost`, and edit-mode remove badges while keeping Classic Color (`default`) unchanged.
- **Global Style Propagation & Analog Dial**: Propagated `iconStyle` and `iconGlassTone` through `DesktopGrid`, `SplitDesktopStage`, `WidgetCard`, `WidgetGalleryDrawer`, and `MyDesktopView`, and added a dark-mode SVG dial gradient (`useId`-scoped) to `ClockWidget`.

### Fixed
- **Dark Hover, Dragged Folder Glyphs & Accessibility Parity**: Refined dark icon/folder hover shadows and dragged folder mini-glyph styling, and ensured full `prefers-reduced-transparency`, `prefers-contrast: more`, and `forced-colors: active` parity with `[data-glass-style]` specificity matching across dark and Clear Glass widgets, folders, and overlays.

## [1.1.1] - 2026-12-28

### Fixed
- **Built-in Widget Layout & Container Remediation (37-Item Audit)**: Aligned gallery preview dimensions (`WIDGET_PREVIEW_NATURAL_DIMENSIONS`) 1:1 with canonical 6-column desktop geometry (`DESKTOP_CANONICAL_GRID_METRICS` / `computeDesktopWidgetBox`), enabled `container-type: size` (`widget-card` / `lp-widget`) across all 11 desktop density/big-screen/large-icon modes, unified hover `⋯` clearance (`.dsh-lp-more-safe` / `.dsh-lp-more-fade`) with zero permanent right-side dead space, and fixed `1×2`/`2×1` crash & error fallback layouts.
- **Clock & DeepSeek Balance Responsive Fit**: Fixed `1×2` digital/analog scaling and compact date formatting, `2×1` height-clamped analog dial (zero top/bottom clipping at 70px), symmetric 2-row `2×1` DeepSeek strip with compact countdowns (`formatPricingCountdownCompact`), flush-right headers, `3×2` header & split-KPI stacking, `172px`-safe 24-hour timeline, and `cqi`-clamped hero balances.
- **Workspace Pulse, Recent Sessions & Pending Approvals Height Budgets**: Switched workspace pills to non-wrapping single-row (or strict 3×2 grid on `4×3`) with inline-replaced `launchError`, adjusted `2×1` / `2×2` / `3×2` / `4×2` list row caps and container-height compaction (with 2-column grids on `3×2`), compacted narrow approval badges and count pills, and balanced desktop icon label wrapping (`text-wrap: balance` on `.dsh-lp-tile-label`).

### Changed
- **Showcase Documentation Screenshots**: Refreshed all 4 `1440×900` showcase images in `docs/images/` using the 3 curated bundled wallpapers (`liang-wufeng.jpg`, `whale-chan.jpg`, `liang-FiatCar.jpeg`) and the built-in WebGL `caustics` liquid desktop style.

### Added
- **Automated Widget Layout Audit Suite**: Added `tests/widget-layout-audit.test.mjs` verifying preview parity, container-query budgets, hover clearance invariants, and live headless-browser DOM geometry across desktop modes.

## [1.1.0] - 2026-12-27

### Added
- **Big Screen Mode (`大屏模式`) Adaptive Layout Engine**: Added proportional multi-ratio desktop sizing (`src/shared/adaptive-layout.ts`) across 4:3, 16:10, 16:9 FHD/QHD/4K, and 21:9/32:9 ultrawide displays with lossless non-destructive `DesktopLayoutV1.adaptive` overlays (preserving Classic `5×3` / `6×4` / `8×5` layouts 100% intact).
- **Big Screen Free & Split-Zone Layouts (`SplitDesktopStage.tsx`)**: Added single-canvas mixed Free mode and dual-zone Split mode with optically centered luminous center divider, independent liquid-glass page-dot pills, reversible zone order (`widgets-left` / `widgets-right`), edit-mode zone captions anchored above Row 0, sleek empty-zone CTA cards, and automatic narrow-window liquid-glass tab switcher fallback.
- **Independent Zone Paging & Drag Containment**: Added `createSplitWheelRouter` with `160ms` trackpad inertia stream pinning and zero cross-zone spillover, touch horizontal swipe (`useCarouselMotion`), strict zone drag bounds with origin-page cancel restore (`resolveRestoredOriginPageIndex`), and `FolderModal` drag-out handoff into the Apps zone.
- **Settings Layout Mode Selector & Responsive Widgets**: Added a 3-card iOS visual schematic layout mode selector (`大屏自由` → `大屏分区` → `经典居中`) with live dimension readouts, `@container lp-widget` responsive scaling for built-in widgets, and scaled portaled `DragGhost` parity.

### Changed
- **Liquid Caustics First & Default Atmosphere Preset**: Moved Liquid Caustics (`caustics` / 液态焦散) to first in `STUDIO_ATMOSPHERE_PRESETS` and set it as the fresh-install default background preset (`DEFAULT_BACKGROUND_CONFIG.preset = 'caustics'`).
- **Big Screen Free First & Default Layout Mode**: Ordered Desktop Layout Mode options as Big Screen Free → Big Screen Split → Classic Grid and set Big Screen Free (`{ mode: 'big-screen', arrangement: 'free', splitZoneOrder: 'widgets-left' }`) as the fresh-install default while preserving explicitly saved Classic preferences.

## [1.0.3] - 2026-12-27

### Added
- **Mouse Wheel & Trackpad Desktop Paging**: Added full-desktop non-passive wheel and trackpad gesture pagination (`src/client/desktop/wheel-paging.ts`) supporting horizontal swipes and vertical mouse wheels across pixel, line, and page scroll modes, with dominant-axis accumulation, trackpad momentum inertia locking (preventing accidental double-flips while cleanly unlocking on pauses, reversals, or deliberate re-acceleration), and `±18px` spring edge-bounce feedback at the first/last page (automatically silenced when Reduce Motion is enabled).

### Fixed
- **Browser/Electron Gesture & Scrollable Widget Conflicts**: Added `overscroll-behavior-x: none` and conditional `event.preventDefault()` on `.dsh-lp-root` to stop accidental browser/Electron back-forward swipe navigation, while automatically yielding wheel events to scrollable widget regions (`[data-lp-widget-scroll="true"]` or overflowing containers), editable controls, pinch-zoom gestures (`ctrlKey`/`metaKey`), active drags, overlays, and external dialogs.

## [1.0.2] - 2026-12-25

### Added
- **Sidebar Auto-Expand on New Session**: Automatically expands the collapsed left sidebar when clicking the top-left New Session button across both macOS collapsed/narrow drawer (`[data-shell-leading]`) and Windows/Linux 56px icon rail (`[data-slot="sidebar"]`) layouts.

### Fixed
- **Electron Top-Bar Window Dragging**: Added a guarded top-bar window drag strip (`.dsh-lp-window-drag-region`) with `shouldEnableHeaderWindowDrag` and `useExternalOverlayGuard` so desktop windows can be dragged from the header while automatically disabling `-webkit-app-region: drag` whenever Spotlight, folders, drawers, item drags, or external modal dialogs are active.

## [1.0.1] - 2026-12-24

### Added
- **DeepSeek Balance Widget (`my-desktop:deepseek-balance`)**: Added the 5th built-in widget supporting `2×1`, `2×2`, `3×2`, and `4×2` sizes with live balance, daily spend tracking (Beijing Time `UTC+8`), peak/off-peak pricing status and countdown, and optional 24-hour timeline bar.
- **Host DeepSeek Balance Service (`/api/my-desktop/deepseek-balance`)**: Added a read-only Host proxy that resolves credentials strictly without persisting or exposing API keys (`ctx.credentials` → `deepseekAccount` → environment variable), caches responses safely, and persists daily spend deltas in `$DSH_HOME/data/dsh-my-desktop/deepseek-usage.json`.
- **Wallpaper Studio v2/v3 Atmospheric Engine**: Upgraded built-in presets to 4 hybrid WebGL/Canvas 2D interactive worlds (`glow`, `dotgrid`, `horizon`, `caustics`) with palette/color customization, motion speed controls, and wallpaper slideshow playback.
- **Curated Built-in Wallpapers**: Added two new bundled wallpapers (`assets/whale-chan.jpg` and `assets/liang-wufeng.jpg`) alongside the default `assets/liang-FiatCar.jpeg`.

### Fixed
- **Desktop Click-Drag & Popover Conflicts**: Prevented accidental blank-desktop drag interactions from conflicting with open popovers, Spotlight chat overlays, and interactive surfaces.
- **Floating Drawer Top Clearance (Windows Electron)**: Added dynamic top titlebar clearance measurement for `SettingsDrawer` and `WidgetGalleryDrawer` so plugin drawers sit cleanly beneath native host window controls.
- **Plugin Count & Auto-Align Ghost Gaps**: Fixed ghost-app gap elimination and live visible app count calculation on auto-aligned grids.
- **Windows Test Portability**: Updated Host wallpaper test suites to handle Windows paths, `file://` URLs, read-only/EISDIR cache verification, and unprivileged symlink fallbacks; updated route registration assertions for the new DeepSeek Balance route.

## [1.0.0] - 2026-12-24

### Added
- Initial public release of `dsh-my-desktop` with non-destructive sidebar simplification, iPadOS-style multi-page desktop grid & folders, Widget Protocol v2 with 4 built-in widgets (`clock`, `recent-sessions`, `workspace-pulse`, `pending-approvals`), Spotlight chat pill, custom shortcuts with bidirectional restore, and local wallpaper persistence via `/api/my-desktop/wallpaper`.
