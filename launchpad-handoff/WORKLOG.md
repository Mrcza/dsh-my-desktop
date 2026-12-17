# `@local/dsh-launchpad` — Chronological Engineering Worklog

> Complete trace of phases, verified DSH API discoveries, build milestones, QA defects found and resolved, and final sign-off evidence.

---

## Phase 0 — Project Initialization & Swarm Setup

- **Baseline Spec Reviewed:** [`/Users/brucechen/dsh-plugins/plugins/launchpad/IMPLEMENTATION_PLAN.md`](../plugins/launchpad/IMPLEMENTATION_PLAN.md)
- **Repository Baseline:**
  - Plugin workspace: `/Users/brucechen/dsh-plugins/plugins/launchpad/`
  - Handoff workspace: `/Users/brucechen/dsh-plugins/launchpad-handoff/` (initialized cleanly with structured docs)
  - Read-only DSH reference: `/Users/brucechen/Desktop/deepseek-harness/`
- **Engineering Architecture Upgrade Agreed at Kickoff:**
  - Elevated implementation from single-file JS to modular strict TypeScript + `esbuild` (matching proven `@local/dsh-ai-reader` pattern) with strict write-domain isolation across parallel specialists (`architect`, `core-logic`, `host-api`, `ui-desktop`, `ui-ecosys`, `qa-verifier`, `handoff-scribe`).
  - Added a 3rd built-in showcase widget (`launchpad:workspace-pulse`) so all 6 declared widget sizes including `4x3` are exercised out of the box.
  - Added magic-byte signature validation on wallpaper uploads, live drag reflow preview (`computeDragPreview`), and echo-guarded dual-write persistence.

---

## Phase 1 — DSH API Verification, Project Scaffolding & Frozen Types

- **Status:** `DONE` (verified by `@architect`, `@ui-ecosys`, `@ui-desktop`, `@host-api` — `pnpm install`, `pnpm run typecheck`, and Node `v26.13.1` native strip-types confirmed green)
- **Frozen Files Created:**
  - Scaffold: `package.json`, `pnpm-workspace.yaml`, `.npmrc`, `cordis.patch.yml`, `tsconfig.json`, `.gitignore`, `icon.svg`, `locale/zh.json`, `locale/en.json`, `scripts/build.mjs`, `src/ambient.d.ts`
  - Frozen Contracts: `src/shared/types.ts` (513 lines), `src/client/dsh-types.ts` (557 lines)

### DSH API Quirks Discovered Directly From Source

| # | Area | Finding / Quirk | DSH Source Reference | Resolution in Launchpad |
|---|---|---|---|---|
| 1 | `SessionProvider` injection | `ui-renderer` ONLY passes `SessionProvider` into a `main` slot component if its `children` declares at least one child slot with `scope !== 'root'`. | `packages/client/ui-renderer/src/client/scoped-slots.tsx:655-661` | `main` (`key: 'launchpad'`) declares BOTH `'launchpad.widget': { kind: 'list', scope: 'root' }` AND `'launchpad.composer': { kind: 'single', scope: 'session-maybe' }`. |
| 2 | `SessionProvider` unbound workspace & adoption | `SessionProvider` renders `empty?.()` when `session={undefined}`; calling `openWorkspace` would close Launchpad. | `packages/client/ui-renderer/src/client/scoped-slots.tsx`, `packages/client/ui-workspace/src/client/navigation.ts` | Spotlight renders `<SessionProvider session={ref} empty={() => renderSlot('launchpad.composer', ...)}>` and uses `ctx.uiWorkspace.connectWorkspace(wsId)` + retains new ref + calls `adopt(nextId)` while holding both refs + releases old ref. |
| 3 | `ShortcutEdit` discriminator & clear op | `ShortcutEdit` uses `type` (NOT `kind` as drafted in `IMPLEMENTATION_PLAN.md`): `{ type: 'set'; id; binding: ShortcutBinding \| null } \| { type: 'reset'; id } \| { type: 'reset-all' }`. Clearing is `{ type: 'set', id, binding: null }`. | `packages/client/shortcuts/src/configuration.ts` | `ShortcutEditOp` in `src/shared/types.ts` and `shortcut-restore.ts` use `type: 'set' \| 'reset' \| 'reset-all'` and clear via `binding: null`. |
| 4 | `desktop:linux` shortcut boot validation | `ShortcutRegistry.register()` validates all 6 profiles at boot; `desktop:linux` marks `primary+KeyH` (even with `shift`) as `reserved` and **throws** on startup. | `packages/client/shortcuts/src/registry.ts` | Default `launchpad.open` bindings: `desktop:macos`/`desktop:windows`: `KeyH + ['primary','shift']`; `desktop:linux`: `KeyH + ['alt','shift']`; `web:macos`/`web:windows`: `KeyH + ['primary','alt']` (omit `web:linux`). |
| 5 | Filtered list slot rendering & service provide | `renderSlot('launchpad.widget', ownerProps, { only: widgetId, fallback })` is natively supported; Cordis service registration uses `ctx.reflect.provide('launchpadWidgets', registry)`. | `packages/client/ui-renderer/src/client/scoped-slots.tsx:1552`, `packages/client/ui-layout/src/client/index.ts:204` | Used directly for per-widget rendering and `launchpadWidgets` service exposure. |
| 6 | Sidebar `PanelMoreMenu` DOM wrapper & unpin button | `PanelMoreMenu` renders `<Menu>` whose root element is a `<span>` (`.moreAnchor`), not a `<div>` or direct `<button>`, so `IMPLEMENTATION_PLAN.md`'s draft selector would miss the More button. `PanelRow` also renders a sibling `<button className={css.panelUnpin}>` when `wide && canUnpin`. | `packages/client/ui-sidebar/src/client/SidebarRoot.tsx`, `Menu.tsx`, `Tooltip.tsx` | Scope CSS to `[data-slot="sidebar"] nav:has([data-launchpad-entry="true"]) > :not(:has([data-launchpad-entry="true"]))` and hide the unpin button on Launchpad's own row. |
| 7 | `listBundles({})` result wrapper & `StoredEntry.module` | `ctx.remote.pluginManager.listBundles({})` returns `{ ok: true; value: readonly DshBundleInfo[] } \| { ok: false; error }`; `StoredEntry` carries `module?: string`; `meta.icon` is a base64 `data:image/...` URL; `ctx.locale.resolveText(text)` resolves localized strings. | `packages/client/ui-slots/src/client/index.ts:916`, `packages/client/ui-plugin-manager/src/client/` | Used for exact Class A/B deduplication, bundle icon/package attribution, and localized title resolution. |
| 8 | DSH global `corner-shape: superellipse(1.5)` | DSH applies `corner-shape: superellipse(1.5)` globally via `corner-shape.css`, which subtly squares pills and circles unless overridden. | DSH `corner-shape.css` | Launchpad sets `corner-shape: superellipse(2)` on iPadOS app/folder squircles and `corner-shape: round` on circular/pill controls (page dots, Spotlight pill, round buttons). |
| 9 | `connection.fetch.register` body buffering & streaming | `http-bridge.ts` defaults `maxRequestBodyBytes` to 300 MiB (configurable); `requestBody: 'streaming'` avoids buffering arbitrary uploads in host memory and lets the route enforce its own 25 MiB ceiling cleanly. | DSH `http-bridge.ts` | `/api/launchpad/wallpaper` uses `requestBody: 'streaming'` and enforces 25 MiB streamingly, returning JSON `413 { ok: false, error: 'file_too_large', maxBytes }`. |
| 10 | `ConnectionFetchMethod` TS union vs runtime `DELETE` | TypeScript union `ConnectionFetchMethod` in `rpc.ts` omits `'DELETE'`, whereas runtime `rpc-host.ts` (`new Set(route.methods)`), `host/webserver`, and Electron `forwardWebRequest` all dispatch `'DELETE'` verbatim. | DSH `rpc.ts`, `rpc-host.ts`, `host/webserver` | `HostFetchRoute` declares `methods: ['GET', 'HEAD', 'POST', 'DELETE']` matching runtime dispatch. |
| 11 | Client boot flag `immediately: false` | Setting `dsh.client.immediately: false` is safe under script isolation and loads Launchpad in the main app batch alongside `ui-sidebar` and `ui-layout` (contrast with `IMPLEMENTATION_PLAN.md` draft `immediately: true`). | DSH client loader & `packages/client/web/src/platform.ts` | `package.json` uses `"immediately": false` with explicit 14-package `dsh.client.inject` list. |
| 12 | Cordis `ReflectService` Proxy & `SlotErrorBoundary` abdication | Direct property reads on undeclared optional Cordis services throw via `ReflectService` Proxy; DSH's inner `SlotErrorBoundary` catches throws inside `renderSlot` and abdicates the entry via `ctx.slots.onEntryError`. | `packages/client/ui-renderer/src/client/registry.ts` & Cordis `ReflectService` | All optional services (`shortcuts`, `sessions`, `workspaces`, `uiWorkspace`, `remote`, `pluginNavigation`, `launchpadWidgets`) are read exclusively via `ctx.get(...)`; widget error recovery handles BOTH `WidgetErrorBoundary` AND `ctx.slots.onEntryError`. |

---

## Phase 2 — Parallel Subsystem Implementation

- **Pure Core Engine (`src/shared/` + `tests/`):** `DONE`
  - Delivered 8 pure TypeScript modules (`grid-layout.ts`, `folder-ops.ts`, `plugin-merge.ts`, `shortcut-restore.ts`, `background.ts`, `icon-palette.ts`, `persistence.ts`, barrel `index.ts`) and 5 test suites (`grid-layout.test.mjs`, `folder-ops.test.mjs`, `plugin-merge.test.mjs`, `shortcut-restore.test.mjs`, `persistence-and-bg.test.mjs`).
  - Zero DOM / Node `fs` dependencies, zero `any`, zero `as unknown`.
  - Verified by `@core-logic`: `pnpm run test` -> 48 pass / 0 fail (34 core tests incl. 250-step deterministic fuzz/property test verifying zero overlaps, exact item conservation, and lossless 4-col/3-col projection + 14 host tests); `pnpm run typecheck` -> 0 errors in `src/shared/*`.
- **Host Service & Wallpaper HTTP API (`src/host/` + `tests/wallpaper-host.test.mjs`):** `DONE`
  - Delivered `src/host/config-schema.ts` (`Config`, `createLaunchpadConfigSchema`, `DEFAULT_LAUNCHPAD_HOST_CONFIG`), `src/host/wallpaper-service.ts` (`createWallpaperService`, `detectImageMime`, `MIME_TO_EXTENSION`, `resolveDefaultRuntimeDir`, `resolvePluginRootFromModuleUrl`), `src/host/index.ts` (`name = 'dsh-launchpad'`, `Config`, `apply(ctx)`), and `tests/wallpaper-host.test.mjs`.
  - Security hardening beyond baseline spec: O(1)-bounded magic-byte validation for PNG/JPEG/WebP/GIF/AVIF, streaming 25 MiB cap (+ 256 KiB multipart envelope headroom), serialized write mutex, atomic temp-file + rename, stale extension cleanup, `lstat` symlink & filename-regex path-traversal immunity, `ETag`/`If-None-Match` (`304`), `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, and keep-alive-safe DELETE body drain.
  - Verified by `@host-api`: `node --test tests/wallpaper-host.test.mjs` -> 14 pass / 0 fail; `tsc --noEmit` -> 0 errors in `src/host/*`.
- **Desktop UI, Sidebar, Discovery, Store & CSS (`src/client/{i18n,sidebar,discovery,store,desktop,styles}/`):** `DONE`
  - Delivered 20 files across `i18n/`, `sidebar/`, `discovery/`, `store/`, `desktop/`, and `styles/`.
  - Key craftsmanship highlights: `useDiscoveredApps` reactive subscription to `sidebar.panellist`, `settings.section`, `plugins.bundle.config`, `plugins.row.config`, `locale`, `plugin-manager/changed`, `connection/reset`, and `modules.loadCache`; `createLaunchpadStore` with `pendingWrites` + `dirtyFields` echo guard and 250ms debounced atomic `form.mutate(...)` writes + Undo Toast actions; `useDesktopDrag` with rAF GPU `translate3d` ghost, live `computeDragPreview` reflow, 60% center-zone 350ms folder merge halo, 48px edge-drag 400ms page flip, and seamless `FolderModal` drag-out handoff; `.dsh-lp-*` scoped light/dark glassmorphism with `--lp-*` CSS variables mirrored on portaled roots and explicit `corner-shape: superellipse(2)` / `round`.
  - Verified by `@ui-desktop`: `pnpm run typecheck` -> 0 errors, 0 `any`/`as unknown`.
- **Widgets, Spotlight Composer, Shortcuts & Settings (`src/client/{widgets,composer,shortcuts,settings}/`):** `DONE`
  - Delivered 4 subsystems:
    1. `widgets/`: `createLaunchpadWidgetRegistry` (auto-discovers raw `launchpad.widget` slots + tracks `ctx.slots.onEntryError` abdications), `registerBuiltinWidgets` (`launchpad:clock`, `launchpad:recent-sessions`, `launchpad:workspace-pulse` covering all 6 sizes), `WidgetCard`, `WidgetErrorBoundary` (dual React + slot-abdication Retry/Remove), `WidgetGalleryDrawer`, and `ECOSYS_CSS`.
    2. `composer/`: `LaunchpadComposerSlot` (`launchpad.composer` `session-maybe` slot with `SpotlightHeroViews`), `SpotlightChatPill` (44px collapsed glass pill with live draft dot/snippet, 320ms spring morph, IME & popover-aware `Esc` collapse), `useEmbeddedBlankSession` (zero-workspace safety, `connectWorkspace` + dual-retain `adopt(nextId)`, zero-leak unmount release).
    3. `shortcuts/`: `registerLaunchpadShortcut` + `getLaunchpadShortcutHint` (`launchpad.open` toggle with verified conflict-free profile defaults) + `ShortcutRecorder` (guaranteed `recording(false)` cleanup, `ui-shortcuts/Editor.tsx`-aligned key capture, fixed-key blocking, editable conflict confirmation, sequential `edit(op, freshRev)`, bidirectional Restore Defaults with Toast).
    4. `settings/`: `SettingsSection` (`page` + `drawer` modes), `WallpaperControls` (3 presets, local upload with client MIME + 25 MiB pre-validation, DELETE, 404 detection, 5 Windows fit modes, edge color swatches+picker, scrim & blur sliders), `DesktopManagerModal` (restore hidden apps, toggle Class C plugins, two-step layout reset confirmation).
  - Verified by `@ui-ecosys`: `pnpm run typecheck` -> 0 errors, `pnpm run test` -> 48/48 pass, esbuild dry-run bundle -> 0 warnings, 0 `any`/`as unknown`.

---

## Phase 3 — Client Entrypoint Assembly & Initial Integration Build

- **Status:** `DONE` (`src/client/index.tsx` assembled and verified against live DSH bundle loader contract)
- **Verified Outputs:**
  - `pnpm run build` -> `dist/host.js` (24.1kb), `dist/client.js` (463.7kb)
  - `pnpm run typecheck` -> `0` errors
  - `pnpm run test` -> **48 pass / 0 fail** (4 suites, 203.12ms)
  - Bundle hygiene confirmed: `dist/client.js` wraps `window.__ModuleLoader__.load({ id: "@local/dsh-launchpad", ... })` and externalizes `react`, `react-dom`, `react/jsx-runtime`; `dist/host.js` externalizes `@deepseek-ai/schemastery` and Node built-ins.

---

## Phase 4 — Independent QA Review, Live DSH Web Verification & Bug-Fix Log

- **Status:** `DONE (Sandbox-Verified) · Local Chromium Screenshot Script Delivered`
- **Cordis Lifecycle Runtime Verification:** Loaded compiled `dist/client.js` with React 19; verified all 8 slots, 2 `<style data-dsh-launchpad="...">` tags, `launchpadWidgets` service, and `launchpad.open` shortcut mount cleanly and tear down to **0 styles, 0 slots, 0 services** on LIFO `dispose()`.
- **Live DSH Web Server Verification:** Installed `@local/dsh-launchpad` into isolated `DSH_HOME`, booted `apps/cli/src/bin.ts --profile web --patch apps/web/tests/pin-browse-picker.overlay.yml --port 3199 --no-open`, verified 10/10 HTTP-bridge checks (`/`, `GET`/`POST`/`HEAD`/`DELETE` `/api/launchpad/wallpaper`, `ETag`/`304`, `415` SVG XSS rejection, atomic PNG->JPEG replacement), then verified clean `dsh plugin remove`.
- **Sandbox Blocker:** macOS Seatbelt sandbox blocks Chromium Mach IPC / ProcessSingleton (`exit 21` / `SIGSEGV`). Delivered 1-command local runner [`./run-browser-e2e.mjs`](./run-browser-e2e.mjs) for real-browser screenshot capture.

### Bugs Caught During QA & Resolutions

| ID | Severity | Symptom / Repro | Root Cause | Owning Module & Fix | Verification |
|---|---|---|---|---|---|
| QA-01 | Polish (P2) | Bottom Spotlight dock had doubled top/horizontal padding | Both `LaunchpadDesktop.tsx:880` and `SpotlightChatPill.tsx:380` rendered `.dsh-lp-spotlight-dock` | Renamed outer container in `src/client/desktop/LaunchpadDesktop.tsx` to `.dsh-lp-spotlight-slot` and added matching flex-centering rule in `src/client/styles/launchpad.css` | Rebuilt `dist/client.js`, verified selector presence, 0 typecheck errors, 48/48 tests pass |
| QA-02 | Polish (P2) | Settings-slot toast dismiss button rendered unstyled native browser chrome and lacked `--lp-*` theme tokens | `LaunchpadSettingsBridge` (`src/client/index.tsx:535-545`) rendered `.dsh-lp-settings-slot-host`, `.dsh-lp-toast.is-danger`/`.is-success`, and `.dsh-lp-toast-dismiss` without matching CSS rules | Added `.dsh-lp-settings-slot-host` to light & dark token scopes, added `.is-danger`/`.is-success`, `.dsh-lp-toast-text`, and boutique circular `.dsh-lp-toast-dismiss` rules in `src/client/styles/launchpad.css` | Rebuilt `dist/client.js`, verified selectors present, 0 typecheck errors, 48/48 tests pass |

---

## Phase 5 — Final Sign-Off & Handoff Freeze

- **Status:** `DONE` (Handoff docs updated with ground-truth execution outputs; `/Users/brucechen/Desktop/deepseek-harness/` verified clean; `plugins/ai-reader/` untouched; temp directories cleaned; `run-browser-e2e.mjs` ready for final local screenshot run.)

---

## Session 2 — 2026-12-17 Evening — Real-Browser E2E, P0 Blank-Pane Fix & UX/A11y Hardening

- **Final Status (historical, DSH rc.2 baseline):** `PASS — DELIVERABLE` at the time; superseded by Session 3 (DSH 0.3.0-rc.4, 117 unit tests, 92 E2E checks) and by the current `VERIFICATION_REPORT.md`.
- **Evidence:** [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md), [`screenshots/e2e-results.json`](./screenshots/e2e-results.json), `/tmp/lp-e2e-v11.log`, `/tmp/lp-tests-final2.log`.

### 2.1 P0 Blank Main Pane (root cause verified in real browser)

Console error was `cannot get property "remote.pluginManager" without inject` thrown inside `main`; DSH's `SlotErrorBoundary` abdicated the main slot. Root cause: `useDiscoveredApps` read `ctx.get('remote')?.pluginManager` on the component fiber, while Cordis requires nested remote services to be declared in the accessing fiber's `inject` list.

Fix: new `src/client/discovery/plugin-manager-bridge.ts` runs `ctx.inject(['remote', 'remote.pluginManager'], scope => scope.effect(...))`, publishes an immutable `{ pluginManager, revision }` snapshot to React via `useSyncExternalStore`, forwards `plugin-manager/changed` as revision bumps, tolerates `$on` failure on passive clients, and tears down cleanly. `tests/plugin-manager-bridge.test.mjs` includes a fake Cordis guard that throws unless both `remote` and `remote.pluginManager` are injected, async activation, `$on` failure, teardown/dispose semantics, and a source guard forbidding unscoped `remote.pluginManager` / `ctx.get('remote')` reads elsewhere in `src/client`.

### 2.2 Real Interaction Bugs Fixed

1. **Long-press drag click-through:** click suppression timer started at drag start and expired after 1500 ms; long drags released on a tile activated it. Now suppression stays armed through `pointerup` and the safety timer starts at release; `FolderModal` internal drags fixed likewise. E2E `c0` holds a drag 1750 ms and confirms the source app is not activated.
2. **Folder merge target reflow:** hit-testing used the previewed DOM, so live reflow moved the target away before the 350 ms dwell. Hit-testing now uses projected base geometry, measured grid gaps, squircle offset, and middle-60% core; preview suspends during candidate dwell; page flips clear merge timers/candidates and commit revalidates the target page.
3. **Multi-pointer drag:** active drag now stores and validates `pointerId` on move/up/cancel and ignores second pointer presses while pending/active.
4. **Temporary trailing page visibility:** `safePageIndex` now follows `drag.activeDrag.currentPageIndex` so the temporary page slides into view while dragging; E2E `d5` asserts the third page dot is selected during the drag.

### 2.3 Discovery, Persistence & Wallpaper Robustness

1. **Discovery prune safety (P1):** pruning is now gated on `bundlesSettled` — true only after a successful `listBundles` response. Pending, denied, failed, or unavailable discovery preserves saved Class B/C entries. Discovery uses the host's real `remoteAccess.whenAccess('pluginManager/listBundles', ...)` API (the old `remoteAccess.can` check was dead code) and refreshes on grant / clears on revoke. Unit tests cover non-pruning vs settled pruning; E2E reload preserves the `bundle:@deepseek-ai/dsh-base` tile.
2. **Store write failure:** failed `mutate` no longer causes `adoptFromHost` to roll back optimistic local edits; failed fields are requeued and retried with the next edit. `tests/store-resilience.test.mjs` verifies optimistic state survives a rejected write and failed fields are included in the next successful batch.
3. **Undo concurrency:** hide-app and remove-widget Undo now perform targeted inverse restoration (reinsert app/folder/widget with `placeItemWithReflow`, reinsert child into an existing folder) instead of restoring a full stale layout snapshot; concurrent moves/resizes are preserved (unit tests).
4. **Wallpaper network noise:** `BackgroundLayer` and `WallpaperControls` no longer probe `/api/launchpad/wallpaper` when `imageVersion === 0`; tuning controls stay hidden until an upload exists. HEAD responses are consumed with `res.text()` (cancelling or dropping the body made Chromium report `ERR_ABORTED`); POST/DELETE bodies are drained; DELETE checks `res.ok` and surfaces localized `removeFailed`.
5. **Wallpaper removal safety:** two-step inline confirmation (`移除壁纸` → `确认移除` / `取消`); E2E `h6` verifies first click preserves the image and confirmation deletes it.
6. **Upload version race:** uploads are serialized by `uploadingRef`; cache-busting `imageVersion` uses `max(latestVersion + 1, Date.now())` so concurrent tabs/uploads cannot collide on immutable `?v=` URLs.

### 2.4 UI/UX & Accessibility Hardening

1. **Widget menu clipping (P0 found by UX reviewer):** menu was rendered inside `.dsh-lp-widget-card` (`overflow:hidden` + `backdrop-filter` created a fixed containing block), so real users could not see/click it even though Playwright's `scrollIntoView` masked the bug. Menu is now portaled to `document.body` with its own light/dark token scope, viewport clamping, focus entry/restore, and unified `:focus-visible` rings. E2E `e7a` uses `elementFromPoint` + raw mouse click (no Playwright scroll) and passes.
2. **Focus management:** new stacked `useFocusTrap` hook (`src/client/a11y/useFocusTrap.ts`) applied to FolderModal, WidgetGalleryDrawer, SettingsDrawer, DesktopManagerModal, shortcut conflict alertdialog, and Spotlight. ContextMenu and widget menu move focus into themselves; E2E verifies focus entry (`c4c`, `g3a2`, `v2b`) and trigger-focus restoration (`v2c`).
3. **Keyboard/touch organization:** tiles open context menus with `Shift+F10`/Context Menu key and 500 ms touch/pen long-press (click suppressed after long-press). Context menu now includes non-drag actions: move earlier/later, move to previous/next page, move into folder. E2E `b7` verifies keyboard menu + focus. Page dots are 24×24 hit targets with inner visual dots, `aria-controls`, and roving `tabIndex`.
4. **Non-active pages:** sections receive `inert` when not selected so Tab cannot enter hidden pages; widget `⋯` is always visible on `hover: none` devices; toolbar `aria-label` and widget menu `aria-label` are localized.
5. **WCAG AA contrast:** light muted/tertiary text switched from DSH tertiary to secondary tokens; E2E `v5` light ratios 5.32–18.9:1 and `v6` dark 6.74–17.45:1.

### 2.5 E2E Harness Repairs & Final Matrix

- Fixed stale animation measurement for the widget gallery drawer (wait 450 ms after visible).
- Added post-add page-0 return because Workspace Pulse (4×2) legitimately opens page 1.
- Rewrote multipage checks: cross-page clock move, dot/keyboard navigation, drag back, temp trailing page creation with selected 3rd dot, drag back and trailing-page prune.
- Fixed shortcut recorder expectations (reserved key stops recording; click 修改快捷键 again before editable conflict).
- Wallpaper persistence probe only runs in image mode and consumes the HEAD response.
- Added visual/a11y audit scenario `v`: widget overflow, drawer/modal viewport bounds, clock 1×2/2×1/2×2 adaptive fit, light/dark contrast; added responsive 4/3-col projection audits on both pages; added real-pointer widget menu hit test; added long-drag click-suppression regression; added focus and keyboard-menu checks.
- Final run (historical rc.2 baseline): all checks passed with zero console/page errors and zero failed requests; superseded by Session 3's 92-check rc.4 run.

### 2.6 Review Follow-Up Notes

- Code auditor's 12 findings were triaged; P1/P2/P3 fixes are listed above. One documented compatibility note remains: DSH's public `ConnectionFetchMethod` union omits `DELETE` though runtime dispatch supports it; recorded as `NEXT_STEPS.md` upgrade watchlist item 8.
- UX reviewer's must-fix items were addressed (widget menu portal, focus traps, wallpaper removal confirmation, keyboard/touch menu paths, touch targets, focus rings, pre-upload tuning state). Physical iPadOS Safari touch behavior remains unverified on hardware; documented in `VERIFICATION_REPORT.md` limitations.
- Historical Session 2 note: host repo stayed clean (`git status --short` empty); `plugins/ai-reader/` was not read or modified; `plugins/launchpad/runtime/` ended empty.

---

## Session 3 — 2026-12-17 Late Night — rc.4 Alignment, Independent-Review Closeout & Final Delivery

- **Final Status:** `PASS — DELIVERABLE` — DSH **0.3.0-rc.4** (`0b7b58b`); typecheck 0 errors; **117/117** unit tests (14 files); real DSH Web + Chromium E2E **92/92**; 0 unexpected console errors (+4 expected from the deliberate widget-crash test); 0 page errors; 0 failed requests; 28 stable-state screenshots (read with image input).
- **Evidence:** current [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md), [`screenshots/e2e-results.json`](./screenshots/e2e-results.json), `/tmp/lp-e2e-run6.log` (final), `/tmp/lp-e2e-run1.log` (rc.4 baseline 70/71).
- **Commits:** baseline `510635f` → `da94d32` (state consistency) → `21aa75c` (interaction/a11y) → `b6fbb5b` (UX/rc.4) → `7d89d26` (dist) → `bc37bc3` (glass margin) → `0cfc74d` (E2E evidence) → docs commit. Path-limited `git add --` only; `plugins/ai-reader` (77 entries) untouched; host repo clean.

### 3.1 Baseline protection
- The earlier 21:53 checkpoint `510635f` was confirmed to contain 117 files, all under `plugins/launchpad` + `launchpad-handoff` (0 ai-reader paths), with a clean working tree for that scope. No re-commit of the baseline was needed; every subsequent change was committed by area (never `git add -A`).

### 3.2 rc.4 baseline alignment
- Re-ran baseline on rc.4: typecheck 0, build OK, 58/58, E2E **70/71** — only `b2-class-b-opens-plugin-destination` failed because it still looked for the rc.2 sentence.
- Actual rc.4 behavior: clicking `bundle:@deepseek-ai/dsh-base` opens the Plugins panel (`[data-plugin-panel]`, `[data-plugin-bar]`, header title 插件, 已安装 list) but no `[data-plugin-detail]` resolves. Rewrote b2 to assert that real destination; final `{lpGone:true,panel:true,headerBar:true,title:"插件",detailName:null}`.
- `shot()` now waits `document.fonts.ready`, running document animations (bounded 600 ms) and 450 ms before capture (old visible→immediate captured 220–260 ms entries as transparent). 28 PNGs were regenerated and key states read via `read_image`.
- Added checks: `a3b/a3c`, `b8a/b8b`, `c1b/c1c`, `c2b`, `c4d`, `f1b`, `h7/h8`, `v4a–v4e`, `w1–w5`. Added `prepareReload()` so reloads do not abort an in-flight `/api/credentials/describe`; exit now fails on failed requests too. The 4 injected crash console errors are recorded as expected and filtered explicitly.

### 3.3 State consistency fixes (from `INDEPENDENT_REVIEW.md` §5)
- Hidden-app Undo de-duplicates across all folders/top level; `restoreApp`/`setBackgroundPluginShown` guard duplicate insertion.
- Debounced writes flush on `pagehide`, `beforeunload`, `visibilitychange(hidden)` and `dispose()` (SSR-safe).
- Shortcut conflict overwrite is ledger-first + rollback-able transaction (stale retry, reverse-order compensation); plugin cleanup best-effort restores still-unbound displaced commands; only user-changed bindings are never overwritten.
- Folder modal reorder uses raw `folder.children` index.
- Shared drag-click suppression: consume the trailing click, auto-disarm next macrotask after pointerup (desktop + folder modal) — drag-to-blank no longer eats the next click.
- Composer popover detection switched to `getClientRects`/computed-style visibility (no `offsetParent`, null-dialog safe, inert/aria-hidden aware).
- `IconCustomizeDialog` now traps Tab, focuses the name input, and restores focus to the invoking tile.

### 3.4 UX polish (from `INDEPENDENT_REVIEW.md` §4)
- 2×2 clock seconds reserved gap (E2E `v4b`: seconds right 702 vs ⋯ face left 714 → 12 px; button 44×44); 2×1 date format unified (`v4a` → 12月17日 · 星期四).
- Merge-armed ghost label hidden (`c2b` ghost 0 / target 1); folder modal close button (`c4d`); widget `⋯` always visible at opacity 0.62 + 44×44 hit target (`v4c`); widget card `touch-action:none` + controls `manipulation` (`v4d`).
- Workspace name localized (`v4e` → 默认工作区); `readableBundleTitle` + raw package-name meta-title replacement → `DSH Base`; row icons no longer copied onto bundles; shared icons dropped → distinct glyphs/monograms (`a3b/a3c` 3/3 distinct).
- Wallpaper-only glass densifying: widget 0.93 light / 0.90 dark, toolbar 0.72, page dots 0.62 (default preset 0.72 untouched). Screenshot-pixel audit `h7` light min **4.72**, `h8` dark min **5.73**.
- Added `24-desktop-manager-modal.png`.

### 3.5 Tests & final validation
- Unit tests 58 → **117** (+59): `store-fixes` 9, `shortcut-transaction` 19, `click-suppression` 8, `folder-child-index` 6, `composer-popover` 9, `ux-fixes` 8.
- `pnpm run typecheck && pnpm run build && pnpm run test` → exit 0 (117/117). `node run-browser-e2e.mjs` final run6 → **92/92**, 0 unexpected console / 0 page / 0 failed requests, exit 0; 28 screenshots.
- Limitations refreshed in `VERIFICATION_REPORT.md` §5 (headless Chromium only, injected crash expectation, rollback/dispose edge cases, contrast method, rc.4 destination semantics).

### 3.6 Current web profile install / rollback
- Installed via `cd /Users/brucechen/Desktop/deepseek-harness && pnpm dsh plugin --profile web add link:/Users/brucechen/dsh-plugins/plugins/launchpad`: profile `package.json` dependencies and `dsh.profile.bundles` now include `@local/dsh-launchpad`. The running 3090 listener stayed PID 92412 — never killed or restarted.
- Rollback test: `pnpm dsh plugin --profile web remove @local/dsh-launchpad` → profile `package.json` byte-identical to the pre-install snapshot, 0 occurrences in package/lock/patch/config; isolated E2E `j1/j2` confirms the stock sidebar is restored with zero styles/entries/roots. pnpm leaves a harmless stale `node_modules/@local/dsh-launchpad` symlink (not referenced by package.json/lock). Re-added for the final state.
- **User action:** refresh `http://127.0.0.1:3090`; if the 桌面 / Launchpad entry does not appear, restart the DSH Web process that owns port 3090 and reload.
- Unrelated pre-existing warning during install: `@deepseek-ai/dsh-feishu@0.3.0-rc.2` is incompatible with rc.4 and stays denied until an exemption is granted; not caused by Launchpad.

### 3.7 Historical note
- Session 2 and earlier rc.2 numbers are retained below/above only as history and are superseded by this session and the current `VERIFICATION_REPORT.md`.

