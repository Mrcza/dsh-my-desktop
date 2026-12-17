# `@local/dsh-launchpad` — Technical Architecture Reference

> **Status:** `CURRENT` — verified on DSH `0.3.0-rc.4` (`0b7b58b`), 2026-12-17 late night. All module paths, bindings and behaviours below were exercised by the 92-check real-browser E2E and 117 unit tests (`VERIFICATION_REPORT.md`).

---

## 1. Module Graph & File Ownership

`@local/dsh-launchpad` is structured as a modular TypeScript package compiled by `esbuild` into two runtime bundles (`dist/host.js` for Node 26 ESM host execution and `dist/client.js` wrapped in `window.__ModuleLoader__.load` for DSH Web client injection), while keeping all core algorithms in `src/shared/` completely pure (zero DOM, zero Node `fs`).

| Layer | Directory / Files | Responsibility | Build Target |
|---|---|---|---|
| **Manifest & Build** | `package.json`, `cordis.patch.yml`, `tsconfig.json`, `scripts/build.mjs`, `icon.svg`, `locale/{zh,en}.json` | DSH `manifestVersion: 1` metadata, esbuild pipeline, plugin artwork & bundle i18n | Package root |
| **Shared Pure Core** | `src/shared/{types,grid-layout,folder-ops,plugin-merge,shortcut-restore,background,icon-palette,persistence,index}.ts` | Frozen domain contracts, 2D bin-packing/reflow, folder state machine, dual-source plugin reconciliation, bidirectional shortcut restore, background CSS math, 10-palette FNV-1a icon colors, resilient JSON persistence | Bundled into client (and tested directly under `node --test`) |
| **Host Service** | `src/host/{config-schema,wallpaper-service,index}.ts` | `@deepseek-ai/schemastery` `.volatile()` Config schema + `/api/launchpad/wallpaper` HTTP `GET`/`HEAD`/`POST`/`DELETE` service with magic-byte validation & atomic I/O | `dist/host.js` (ESM) |
| **Client — Foundation & Desktop** | `src/client/{dsh-types,i18n,sidebar,discovery,store,desktop,styles}/` | DSH service type definitions, bilingual UI strings, non-destructive sidebar CSS isolation, dual-source plugin discovery, echo-guarded dual-write store, Pointer Events drag/folder/multi-page desktop, `.dsh-lp-*` visual system | `dist/client.js` |
| **Client — Ecosystem & Native Integrations** | `src/client/{widgets,composer,shortcuts,settings}/` | Open `launchpad.widget` & `launchpadWidgets` ecosystem, 3 built-in widgets, bottom Spotlight pill + native `conversation.content` embedded hero composer, shortcut recorder/conflict/restore, settings + wallpaper controls + desktop manager | `dist/client.js` |
| **Client Entrypoint** | `src/client/index.tsx` | Cordis `apply(ctx)` wiring all slots, services, effects, built-in widgets, startup trigger, and deterministic teardown | `dist/client.js` |

---

## 2. Verified DSH Host & Client API Bindings

Every API below was verified directly against `/Users/brucechen/Desktop/deepseek-harness/packages/` and frozen in [`src/client/dsh-types.ts`](../plugins/launchpad/src/client/dsh-types.ts) and [`src/shared/types.ts`](../plugins/launchpad/src/shared/types.ts).

| Capability | DSH API / Slot / Service | Verified DSH Source Path | Notes / Verified Quirks |
|---|---|---|---|
| Manifest & Client Loader | `dsh.manifestVersion: 1`, `exports["."]` -> `./dist/host.js`, `exports["./client"]` -> `./dist/client.js`, `immediately: false`, `window.__ModuleLoader__.load` | `packages/client/web/src/platform.ts` | 14 `dsh.client.inject` packages; `PLATFORM_MODULES` (React, ReactDOM, Cordis, Zod, TanStack Virtual, `dsh-client-store`, `ui-slots`, `ui-primitives`, `ui-dockkit` + `/client` aliases) kept external in `scripts/build.mjs`. |
| Host volatile config | `@deepseek-ai/schemastery` (`Config` + `.volatile()`) | DSH host config schema | Optional peer dependency; all 6 fields `.volatile()` for zero-restart live sync. |
| Host HTTP route | `ctx.inject(['connection'], c => c.effect(() => c.connection.fetch.register(...)))` | `http-bridge.ts`, `rpc.ts`, `rpc-host.ts`, `host/webserver` | Uses `requestBody: 'streaming'` (host default `maxRequestBodyBytes` = 300 MiB) to enforce 25 MiB cap streamingly; `DELETE` works at runtime despite omission in DSH `ConnectionFetchMethod` union (upgrade watchlist item). HEAD responses must be fully consumed by clients (`res.text()`) — cancelling the response body makes Chromium report `ERR_ABORTED`. |
| Browser config sync | `ctx.configForms.get<LaunchpadHostConfig>('dsh-launchpad')` | `@deepseek-ai/dsh-client-ui-settings` | Returns `DshConfigFormHandle` (`getSnapshot`, `subscribe`, `set`, `unset`, `mutate`). |
| Sidebar entry & DOM | `ctx.slots.inject('sidebar.panellist', ...)` (`id: 'launchpad', order: -100`) | `packages/client/ui-sidebar/src/client/SidebarRoot.tsx`, `Menu.tsx`, `Tooltip.tsx` | `PanelMoreMenu` wraps its trigger in `<span className={css.moreAnchor}>`; `PanelRow` renders sibling `.panelUnpin`. |
| Main panel + child slots | `ctx.slots.inject('main', ...)` (`key: 'launchpad'`) | `packages/client/ui-renderer/src/client/scoped-slots.tsx:655-661,1552` | Declares BOTH `'launchpad.widget': { kind: 'list', scope: 'root' }` and `'launchpad.composer': { kind: 'single', scope: 'session-maybe' }` so `ui-renderer` injects `SessionProvider`. Supports `renderSlot('launchpad.widget', ownerProps, { only: widgetId, fallback })`. |
| Slot error handling | `ctx.slots.onEntryError(listener)` | `packages/client/ui-renderer/src/client/registry.ts` | DSH's inner `SlotErrorBoundary` catches widget throws and abdicates entries; Launchpad handles both `WidgetErrorBoundary` and `onEntryError`. |
| Panel navigation | `ctx.layout.selectPanel('launchpad' \| id \| null)` | `packages/client/ui-layout/src/client/service.ts` | Also provides `panelInfo` observable (`usePanelInfo`) and `toggleSidebar()`. |
| Sidebar icon reuse | `renderFactorySlot('sidebar.panel.icon', { id, size, active: false })` | `@deepseek-ai/dsh-client-ui-sidebar` | Renders original panel monochrome icon over Launchpad's squircle gradient. |
| Slot & bundle discovery | `ctx.slots.entriesOfSlot('sidebar.panellist')`, `PluginManagerBridge` (`ctx.inject(['remote', 'remote.pluginManager'], ...)`), `remoteAccess.whenAccess('pluginManager/listBundles', ...)` | `packages/client/ui-slots/src/client/index.ts:916`, `packages/client/ui-plugin-manager/src/client/`, `packages/api/remote-access/src/client/mount.ts`, `vendor/cordis/src/reflect.ts` | Nested `remote.pluginManager` reads MUST be declared on a child fiber inject list; unscoped `ctx.get('remote')?.pluginManager` throws `cannot get property "remote.pluginManager" without inject` inside `main` and blanks the panel. The bridge mirrors snapshots/revisions to React, tears down listeners, and tolerates passive clients where `remote.$on` throws. Layout pruning is gated on `bundlesSettled` (a successful `listBundles` response), never on `loadingBundles === false`. |
| Plugin details navigation | `ctx.get('pluginNavigation')?.openBundle(packageName)` | `packages/client/ui-plugin-manager/src/client/index.ts` | Always read via `ctx.get(...)` (Cordis `ReflectService` Proxy throws on undeclared direct reads). |
| Embedded composer & sessions | `SessionProvider` + `renderFactorySlot('conversation.content', ...)` + `ctx.get('sessions')?.retain(...)` + `ctx.get('uiWorkspace')?.connectWorkspace(...)` | `packages/client/ui-renderer/src/client/scoped-slots.tsx`, `packages/api/session-controller/src/client/contract/sessions.ts`, `packages/client/ui-workspace/src/client/navigation.ts` | Uses `connectWorkspace(wsId)` (stays in Launchpad), retains next ref before `adopt(nextId)` and releases old ref; `<SessionProvider session={ref} empty={...}>` handles zero-workspace state. |
| Shortcuts | `ctx.get('shortcuts')` (`register`, `catalog`, `fixedCatalog`, `describeBinding`, `recording`, `edit`, `config`) | `packages/client/shortcuts/src/client/types.ts`, `configuration.ts`, `registry.ts` | `ShortcutEditOp` uses `type: 'set' \| 'reset' \| 'reset-all'` (clear via `binding: null`); `desktop:linux` reserves `primary+KeyH`, so Linux default is `Alt+Shift+H`. |
| Locale & Theme | `ctx.locale.{register,bind,getSnapshot,subscribe,resolveText}`, `useTheme(s => s.active.colorScheme)` | `packages/client/locale/src/client/index.ts`, `@deepseek-ai/dsh-client-ui-theme`, DSH `corner-shape.css` | DSH sets global `corner-shape: superellipse(1.5)`; Launchpad overrides with `superellipse(2)` for squircles and `round` for pills/dots. |
| Widget service provide | `ctx.reflect.provide('launchpadWidgets', registry)` | `packages/client/ui-layout/src/client/index.ts:204` | Returns disposer for clean teardown; consumers read optionally via `ctx.get('launchpadWidgets')`. |

---

## 3. Data Schemas & Storage Locations

### 3.1 Storage Map & Host Wallpaper HTTP API ([`src/host/wallpaper-service.ts`](../plugins/launchpad/src/host/wallpaper-service.ts))

| Store | Path / Key | Authority | Contents |
|---|---|---|---|
| Host Config | DSH profile `cordis.yml` plugin entry (`dsh-launchpad`, constant `LAUNCHPAD_NAMESPACE`) | **Authoritative** | `openOnStartup`, `layoutJson`, `backgroundJson`, `iconOverridesJson`, `visibilityJson`, `displacedShortcutsJson` (all `.volatile()` via `src/host/config-schema.ts`) |
| Browser Warm Cache | `localStorage['dsh.launchpad.cache.v1']` (`LAUNCHPAD_CACHE_KEY`) | Read-ahead cache | `LaunchpadWarmCacheV1` (`{ version: 1, savedAt, snapshot }`); synchronous first-paint snapshot overwritten by Host Config on arrival |
| Wallpaper Binary & Meta | `<pluginRoot>/runtime/wallpaper.<ext>` + `<pluginRoot>/runtime/wallpaper.meta.json` | **Authoritative** | Uploaded local wallpaper bytes + `WallpaperMeta` (`{ filename, mime, size, updatedAt, sha256 }`, max `WALLPAPER_MAX_BYTES = 25 MiB`; git-ignored; `resolvePluginRootFromModuleUrl` handles both `dist/host.js` and `src/host/*.ts`) |

**`/api/launchpad/wallpaper` Route Contract (`requestBody: 'streaming'`):**
- `GET` / `HEAD`: Validates `wallpaper.meta.json` (`/^wallpaper\.(png|jpg|webp|gif|avif)$/` + `lstat` non-symlink check), supports `ETag` + `If-None-Match` (`304`), emits `Cache-Control: public, max-age=31536000, immutable` when `?v=` is present (`no-cache` otherwise), `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: sandbox; default-src 'none'`. Returns `404 { ok: false, error: 'not_found' }` if missing or removed on disk.
- `POST`: Accepts raw `image/*` binary or `multipart/form-data` (`file` field or first `Blob` fallback); enforces streaming 25 MiB cap (`413 { ok: false, error: 'file_too_large', maxBytes }`); validates binary magic bytes for PNG, JPEG, WebP (`RIFF....WEBP`), GIF (`GIF87a`/`GIF89a`), and AVIF (ISO BMFF `ftyp` `avif`/`avis`/`mif1`/`msf1`/`miaf`); serializes writes via an internal mutex; writes temp files + atomic `rename`; cleans up stale `wallpaper.<oldExt>` files; returns `200 { ok: true, filename, mime, size, updatedAt, sha256 }`.
- `DELETE`: Drains small body for HTTP keep-alive hygiene, removes all `wallpaper.*` + `wallpaper.meta.json` + temp artifacts idempotently, returns `200 { ok: true }`.

### 3.2 Frozen Domain Constants & Schemas ([`src/shared/types.ts`](../plugins/launchpad/src/shared/types.ts))

- **Identifiers:** `LAUNCHPAD_NAMESPACE = 'dsh-launchpad'`, `LAUNCHPAD_PANEL_ID = 'launchpad'`, `LAUNCHPAD_LOCALE_NS = 'launchpad'`, `LAUNCHPAD_WIDGET_SLOT = 'launchpad.widget'`, `LAUNCHPAD_COMPOSER_SLOT = 'launchpad.composer'`, `LAUNCHPAD_SHORTCUT_ID = 'launchpad.open'`, `LAUNCHPAD_CACHE_KEY = 'dsh.launchpad.cache.v1'`, `WALLPAPER_API_PATH = '/api/launchpad/wallpaper'`.
- **Grid Constants:** `CANONICAL_GRID_COLS = 5`, `CANONICAL_GRID_ROWS = 4`, `GRID_BREAKPOINTS = { wideMinWidth: 1040, mediumMinWidth: 760 }`, `WIDGET_SIZES = ['1x2', '2x1', '2x2', '3x2', '4x2', '4x3']`.
- **Layout Model (`DesktopLayoutV1`):** `{ version: 1, pages: readonly DesktopPage[] }`, where `DesktopItem` is discriminated by `kind`:
  - `AppDesktopItem`: `{ kind: 'app', itemId: 'panel:<id>' | 'bundle:<pkg>', col, row }`
  - `FolderDesktopItem`: `{ kind: 'folder', itemId: 'folder:<uuid>', title, col, row, children: readonly string[] }`
  - `WidgetDesktopItem`: `{ kind: 'widget', itemId: 'widget:<widgetId>:<instanceUuid>', widgetId, size: WidgetSize, col, row }`
- **Background (`BackgroundConfig`):** `{ mode: 'preset' | 'image', preset: 'minimal' | 'glow' | 'dotgrid', imageFit: 'fill' | 'fit' | 'stretch' | 'tile' | 'center', imageBgColor, imageVersion, scrimOpacity, blurPx }`.
- **Overrides & Visibility:** `IconOverridesMap = Record<string, { customTitle?, paletteId? }>`, `VisibilityConfig = { hiddenIds, shownBackgroundIds }`.
- **Shortcuts (`DisplacedShortcutRecord`):** `{ commandId, wasModified, previousBinding: NormalizedBinding | null }`; `ShortcutEditOp` = `{ type: 'set', id, binding: ShortcutBinding | null } | { type: 'reset', id } | { type: 'reset-all' }`.
- **Widgets:** `LaunchpadWidgetMeta`, `ResolvedLaunchpadWidget`, `LaunchpadWidgetOwnerProps`, `LaunchpadWidgetsService`.

---

## 4. Core State Machines ([`src/shared/`](../plugins/launchpad/src/shared/index.ts))

All 7 domain modules are 100% pure (zero DOM, zero Node `fs`), strictly typed (`zero any`, `zero as unknown`), and re-exported from `src/shared/index.ts`.

### 4.1 2D Grid Layout, Live Reflow & Responsive Projection ([`src/shared/grid-layout.ts`](../plugins/launchpad/src/shared/grid-layout.ts))
- Key exports: `getGridDimensions`, `getGridColumns`, `getItemSpan`, `buildOccupancyMatrix`, `canPlaceAt`, `itemsOverlap`, `hasPageCollisions`, `findFirstFreeSlot`, `findItemLocation`, `placeItemWithReflow`, `computeDragPreview`, `projectPageForColumns`, `moveItemAcrossPages`, `resizeWidget`, `pruneEmptyTrailingPages`, `validateLayoutInvariants`.
- Canonical coordinates: **5 columns × 4 rows** (20 cells/page).
- Responsive breakpoints via `ResizeObserver`: `>= 1040px` → 5 cols; `760..1039px` → 4 cols; `< 760px` → 3 cols (always 4 rows).
- Narrow viewports use lossless projection (`projectPageForColumns`) clamping widget width to `Math.min(rawW, cols)` without mutating persisted canonical 5-col coordinates.
- Collision resolution shifts displaced items forward in reading order and overflows onto subsequent pages (creating a new page if required) with an invariant-verified zero-overlap guarantee (`validateLayoutInvariants`).

### 4.2 Pointer Drag & Folder State Machine ([`src/shared/folder-ops.ts`](../plugins/launchpad/src/shared/folder-ops.ts), `src/client/desktop/useDesktopDrag.ts`)
- Key exports: `findAppInFolders`, `canMergeIntoTarget`, `dissolveSingleChildFolders`, `mergeAppsIntoFolder`, `addAppToFolder`, `renameFolder`, `reorderFolderChildren`, `extractAppFromFolder`.
- Pointer Events with 6px drag threshold (no jiggle mode required), GPU `translate3d` fixed ghost (`scale(1.06)`), live reflow preview (`computeDragPreview`).
- **60% center-zone + 350ms hover timer** on `app → app` (creates folder at target coords with `[target, dragged]`) or `app → folder` (appends child). `canMergeIntoTarget` strictly rejects folders and widgets entering folders.
- Edge-drag **48px** left/right hotzones with **400ms** dwell flip pages (creating temporary blank page past last page, auto-pruned if empty on drop).
- Folder modal drag-out (>300ms outside modal bounds) seamlessly hands off to live desktop drag; folders reduced to `<= 1` child auto-dissolve in place (`dissolveSingleChildFolders`).

### 4.3 Dual-Source App Discovery & Layout Reconciliation ([`src/shared/plugin-merge.ts`](../plugins/launchpad/src/shared/plugin-merge.ts))
- Key exports: `DEFAULT_VISIBILITY_CONFIG`, `toPanelItemId`, `toBundleItemId`, `mergePluginSources`, `isAppVisible`, `getVisibleApps`, `reconcileLayout`, `resetLayoutToDefault`.
- **Class A**: `sidebar.panellist` entries (excluding `launchpad`), ID `panel:<panelId>`, default visible, left-click `selectPanel(panelId)`.
- **Class B**: Enabled bundles with settings/config UI or client entry not already represented in Class A, ID `bundle:<packageName>`, default visible, left-click `openBundle(packageName)`.
- **Class C**: Pure backend/tool bundles, default hidden, opt-in via Desktop Manager (`visibility.shownBackgroundIds`).
- `reconcileLayout` removes uninstalled/disabled/hidden items (dissolving single-child folders), preserves all existing positions/folders verbatim, and appends new visible apps to the first free `1x1` slot on the last page.

### 4.4 Bidirectional Shortcut Conflict & Restore ([`src/shared/shortcut-restore.ts`](../plugins/launchpad/src/shared/shortcut-restore.ts))
- Key exports: `LAUNCHPAD_DEFAULT_SHORTCUTS`, `areBindingsEqual`, `classifyShortcutCandidate`, `recordDisplacedShortcuts`, `planShortcutOverwrite`, `planRestoreDefaults`.
- `classifyShortcutCandidate` classifies candidates into `invalid` / `fixed` / `editable-conflict` / `clear`.
- `recordDisplacedShortcuts` records earliest original binding per displaced command into `displacedShortcutsJson` (`{ commandId, wasModified, previousBinding }`), preserving the original across multiple consecutive rebinds.
- `planShortcutOverwrite` and `planRestoreDefaults` emit exact `ShortcutEditOp` sequences (`type: 'set'` with `binding: null` to clear, `type: 'reset'` for default-bound displaced commands, `type: 'set'` for user-customized displaced commands, skipping commands the user manually rebound in the meantime).

### 4.5 Background CSS, Icon Palette & Resilient Persistence
- [`src/shared/background.ts`](../plugins/launchpad/src/shared/background.ts): `DEFAULT_BACKGROUND_CONFIG`, `sanitizeBackgroundConfig` (clamps scrim `0..0.6`, blur `0..16`), `buildWallpaperUrl`, `buildWallpaperLayerStyle` (all 5 Windows fit modes + `WALLPAPER_BLUR_SCALE` compensation), `buildScrimLayerStyle`, `shouldUseLightForegroundOverImage`.
- [`src/shared/icon-palette.ts`](../plugins/launchpad/src/shared/icon-palette.ts): `ICON_PALETTE` (10 multi-stop gradients: `indigo`, `amber`, `emerald`, `coral`, `ocean-teal`, `violet`, `rose`, `graphite`, `warm-gold`, `turquoise`), `fnv1aHash`, `resolveIconPalette`, `resolveIconDisplayTitle`.
- [`src/shared/persistence.ts`](../plugins/launchpad/src/shared/persistence.ts): resilient JSON parse/serialize helpers for every config field and `LaunchpadWarmCacheV1` (`parseHostConfig`, `serializeSnapshotToHostConfig`, `parseWarmCacheJson`, `serializeWarmCache`); corrupt or partial JSON degrades gracefully without throwing.

---

## 5. Open Widget Protocol (`launchpad.widget` & `launchpadWidgets`)

Implemented in [`src/client/widgets/`](../plugins/launchpad/src/client/widgets/index.ts):

- **Zero-coupling dual layer:**
  - `main` (`key: 'launchpad'`) declares `'launchpad.widget': { kind: 'list', scope: 'root' }`.
  - `src/client/index.tsx` exposes `createLaunchpadWidgetRegistry(ctx)` via `ctx.reflect.provide('launchpadWidgets', registry)`.
  - Third-party plugins inject into `'launchpad.widget'` and optionally call `ctx.get('launchpadWidgets')?.registerMeta(...)`.
- **Fallback discovery:** Any plugin registering solely in `'launchpad.widget'` without calling `registerMeta` is discovered automatically via its slot `label` with default `sizes: ['2x2']` (`fromSlotFallback: true`).
- **Dual Crash Isolation (`WidgetErrorBoundary` + `ctx.slots.onEntryError`):**
  - Because DSH's inner `SlotErrorBoundary` catches throws inside `renderSlot('launchpad.widget', ownerProps, { only: widgetId })` and abdicates the slot entry, `createLaunchpadWidgetRegistry` subscribes to `ctx.slots.onEntryError` alongside Launchpad's per-card React `WidgetErrorBoundary`.
  - Crashing widgets always render `WidgetCrashFallback` with working post-abdication **Retry** and **Remove** actions without impacting the rest of the desktop.
- **Built-in Showcase Widgets (`registerBuiltinWidgets`):**
  1. `launchpad:clock` (`1x2`, `2x1`, `2x2`) — live clock/date/weekday/greeting; pauses `setInterval` when `activePanelId !== 'launchpad'` or `document.hidden === true`.
  2. `launchpad:recent-sessions` (`2x1`, `2x2`, `3x2`, `4x2`) — live `useSessions`/`useWorkspaces` feed filtering archived/blank/subagent rows; clicks call `uiWorkspace.openSession(id)` + `layout.selectPanel(null)`.
  3. `launchpad:workspace-pulse` (`2x1`, `2x2`, `3x2`, `4x2`, `4x3`) — active workspace KPIs, live running indicator, installed app count, workspace quick-launch pills, and New Chat CTA (exercises the full `4x3` layout size).

---

## 6. Embedded Composer Lifecycle ([`src/client/composer/`](../plugins/launchpad/src/client/composer/index.ts))

1. **Non-root child slot requirement:** `main` (`key: 'launchpad'`) declares `'launchpad.composer': { kind: 'single', scope: 'session-maybe' }` so DSH's `ui-renderer` injects `SessionProvider` into Launchpad.
2. **Lazy blank-session retention (`useEmbeddedBlankSession`):**
   - Picks the most recently active workspace using DSH's own ranking (`pickRecentWorkspaceId`).
   - Retains the blank session via `sessions.retain(sessionId, { source: 'launchpad-spotlight', connection: true, facets: { conversation: true } })`.
   - **Zero-workspace safety:** Resolves cleanly to `sessionRef = null` and renders `<SessionProvider session={undefined} empty={() => renderSlot('launchpad.composer', ...)}>` so DSH's native workspace selector appears without crashing.
   - **Draft-preserving workspace switch (`handleWorkspaceSelected`):** Calls `ctx.uiWorkspace.connectWorkspace(wsId)` (NOT `openWorkspace`, which would navigate away from Launchpad!), retains the new blank session ref BEFORE invoking `adopt(nextId)`, and releases the previous ref AFTER so drafts migrate cleanly with zero leaks.
3. **Hero composer slot (`LaunchpadComposerSlot`):**
   - Renders `renderFactorySlot('conversation.content', { variant: 'embedded', phase: 'hero', hero: true, onWorkspaceSelected }, { slots: { views: SpotlightHeroViews } })`.
   - `SpotlightHeroViews` keeps DSH's native draft persistence active while blank and returns `null` immediately on submit to avoid a transcript flash.
   - Tracks live unsent draft text (`InputState.draft` + `attachmentIds`) so collapsing to the 44px Spotlight pill displays a live draft indicator dot and truncated snippet.
4. **Submit & Collapse Guarantees:**
   - On submission (`blank` -> `false`, `pendingSubmissions`, or `promptAttempted`), smoothly collapses the overlay, calls `uiWorkspace.openSession(submittedSessionId)` + `layout.selectPanel(null)`, and releases the retained spotlight reference.
   - `Esc` collapse is gated against active IME composition and open popovers/menus inside the composer; unmount deterministically releases any active `DshSessionReference`.

---

## 6.5 Dual-Write Reactive Store ([`src/client/store/launchpad-store.ts`](../plugins/launchpad/src/client/store/launchpad-store.ts))

- **Zero-flash warm start:** Synchronously hydrates from `localStorage['dsh.launchpad.cache.v1']` (`parseWarmCacheJson`) on construction.
- **Echo-guarded authoritative sync:** Subscribes to `ctx.configForms.get<LaunchpadHostConfig>('dsh-launchpad')` while tracking `pendingWrites` and `dirtyFields` so delayed Host echoes from in-flight 250ms debounced writes never snap freshly dragged icons back.
- **Atomic batched mutations:** Coalesces rapid local edits over `250ms` and persists dirty fields atomically via `form.mutate(ops)` (falling back to `form.set(...)`).
- **Pre-hydration reconciliation safety:** `reconcileWithApps(apps, { allowPruneAndPersist })` avoids pruning or overwriting saved positions until both Host Config and bundle discovery have settled.

---

## 7. Non-Destructive Sidebar CSS Isolation ([`src/client/sidebar/sidebar-style.ts`](../plugins/launchpad/src/client/sidebar/sidebar-style.ts))

**Invariant:** Launchpad NEVER replaces the `sidebar` slot (which would break `ui-sidebar`'s owned `sidebar.workspaces` and `sidebar.settings` child slots).

### Verified DSH Sidebar DOM (`SidebarRoot.tsx`, `Menu.tsx`, `Tooltip.tsx`)
- `SidebarRoot` renders `<nav className={css.panelList}>` inside `[data-slot="sidebar"]` (and `[data-sidebar-scrollport]` for scroll containers).
- Each `PanelRow` is a direct `<div className={css.panelEntry}>` child of `<nav>`, holding `<button className={css.panelRow}>` (which mounts `LaunchpadSidebarIcon` bearing `<span data-launchpad-entry="true">`) plus an optional sibling `<button className={css.panelUnpin}>` when expanded.
- `PanelMoreMenu` renders `<Menu>` whose root element is a direct `<span>` (`.moreAnchor`) child of `<nav>`, wrapping `<button aria-haspopup="menu">`.

### Injected Rules (`<style data-dsh-launchpad="sidebar">`)
Installed by `installSidebarSimplificationStyle(doc)` inside `ctx.effect(...)` so plugin disable/uninstall deletes the `<style>` node immediately:

```css
/* Hide all non-Launchpad panel rows and the <span> More menu anchor across expanded, rail, and drawer modes */
[data-slot="sidebar"] nav:has([data-launchpad-entry="true"]) > :not(:has([data-launchpad-entry="true"])),
[data-sidebar-scrollport] nav:has([data-launchpad-entry="true"]) > :not(:has([data-launchpad-entry="true"])) {
  display: none !important;
}

/* Hide the hover unpin button on Launchpad's own row so it cannot be unpinned into the hidden More menu */
[data-slot="sidebar"] nav:has([data-launchpad-entry="true"]) > :has([data-launchpad-entry="true"]) > button:not(:has([data-launchpad-entry="true"])),
[data-sidebar-scrollport] nav:has([data-launchpad-entry="true"]) > :has([data-launchpad-entry="true"]) > button:not(:has([data-launchpad-entry="true"])) {
  display: none !important;
}
```

Scoping via `nav:has([data-launchpad-entry="true"])` ensures:
1. Non-panel `<nav>` elements, `sidebar.workspaces`, `sidebar.settings`, `newSessionRow`, and `logoRow` are never matched.
2. If Launchpad's sidebar entry is not yet mounted, the rule is a safe no-op.
3. Disposing the `ctx.effect()` removes the `<style>` element and restores 100% of native sidebar entries immediately.


---

## 8. Final Closing Round (2026-12-17 late night, DSH 0.3.0-rc.4)

**New pure/small modules added while closing the independent review findings:**

| Module | Purpose |
|---|---|
| `src/client/shortcuts/shortcut-transaction.ts` | Ledger-first shortcut overwrite transaction with reverse-order rollback, stale-retry threading, Restore Defaults transaction, and best-effort dispose restoration (only commands still unbound). |
| `src/client/composer/composer-popover.ts` | Composer popover/menu/dialog visibility check built on `getClientRects()` + computed style (no `offsetParent`; null-dialog safe; inert/aria-hidden aware). |
| `src/client/desktop/click-suppression.ts` | Shared drag-click suppression state machine: consume the trailing click; auto-disarm in the next macrotask after pointerup so a drag onto blank canvas never eats the next click. |
| `src/client/desktop/folder-child-index.ts` | Raw `folder.children` index resolution for the folder modal (unresolved children no longer shift reorder indices). |
| `src/shared/workspace-name.ts` | 8-language default workspace display name + DSH-`workspace.defaultName`-aware resolution used by Workspace Pulse. |

**Behaviour notes (final):**

- Store flushes pending dirty fields on `pagehide`, `beforeunload`, `visibilitychange(hidden)` and on `dispose()`; `restoreHiddenAppLayout` de-duplicates restored apps/folder children across top level and every folder.
- On-wallpaper glass is densified only under `.dsh-lp-on-wallpaper`: widget card `--lp-glass-bg` 0.93 light / 0.90 dark; toolbar 0.72; page-dots 0.62. Default preset glass stays 0.72.
- Widget `⋯` is always visible at opacity 0.62 with a 44×44 hit target (24 px visual face via `::before`); widget card is `touch-action:none` while buttons/inputs/links/scroll areas use `manipulation`.
- `openBundle('@deepseek-ai/dsh-base')` on rc.4 opens the Plugins panel list — no package detail resolves for this built-in bundle; E2E `b2` asserts `[data-plugin-panel]` + `[data-plugin-bar]` + title 插件 + installed copy, with detail optional.
- Spotlight Esc: with a composer popover open the first Esc closes the popover and keeps Spotlight expanded; the next Esc collapses it.
- Widget crash recovery: DSH's `SlotErrorBoundary` abdicates the crashed slot entry for its registration lifetime; Retry re-renders `slotEntry.component` directly inside Launchpad's `WidgetErrorBoundary`; removing/undoing the instance or reloading re-registers the slot entry (E2E `w1–w5`, 4 expected console errors).
- `shot()` in `run-browser-e2e.mjs` waits `document.fonts.ready`, running document animations (bounded) and 450 ms before capture; all 28 PNGs are stable-state captures.
- Sidebar / slot bindings are unchanged from §7; no DSH host file was modified.
