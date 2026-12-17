# `@local/dsh-launchpad` — Verification Report & Evidence Ledger

> **Status:** `PASS — DELIVERABLE`
> **Verified At:** `2026-12-17 20:55` (Asia/Shanghai; Node `v26.13.1`, pnpm `11.28.5`, local DSH Web `0.3.0-rc.2-b95804f`, Playwright Chromium `1217`)
> **Strict Policy:** Every count, byte size, check result, contrast ratio, and screenshot below comes from real executed runs. No invented or assumed results.

---

## 1. Gate 1 — Static Typecheck, Bundle Build & Automated Tests

| Check | Command | Status | Verified Result |
|---|---|---|---|
| TypeScript Typecheck (`strict: true`) | `pnpm run typecheck` (`tsc --noEmit`) | **PASS** | `0` errors across `src/shared/*`, `src/host/*`, `src/client/*` |
| Automated Unit Tests | `pnpm run test` (`node --test tests/*.test.mjs`) | **PASS** | **58 pass / 0 fail / 0 skipped** across 8 test files (230.87 ms): `folder-ops`, `grid-layout` (incl. 250-step fuzz/property test), `persistence-and-bg`, `plugin-manager-bridge` (5 tests), `plugin-merge`, `shortcut-restore`, `store-resilience` (4 tests), `wallpaper-host` (14 host/HTTP-bridge tests) |
| esbuild Host & Client Bundles | `pnpm run build` (`node scripts/build.mjs`) | **PASS** | `dist/host.js` **24,651 B** (`24.1kb`, map 69,934 B); `dist/client.js` **513,055 B** (`501.0kb`, map 875,608 B, 18 ms) |
| Bundle Externalization Hygiene | Built output inspection | **PASS** | Client wraps `window.__ModuleLoader__.load({ id: "@local/dsh-launchpad", ... })` and externalizes React; Host externalizes `@deepseek-ai/schemastery` + Node built-ins |
| Host Repo Cleanliness (`/Users/brucechen/Desktop/deepseek-harness`) | `git -C /Users/brucechen/Desktop/deepseek-harness status --short` | **PASS** | Empty output (zero host edits) |
| `plugins/ai-reader/` isolation | Session file-operation audit | **PASS** | Not read or modified in this session |
| Runtime Directory Cleanliness | `ls -la plugins/launchpad/runtime` | **PASS** | Empty directory (zero leftover test wallpaper artifacts) |

---

## 2. Gate 2 — Root Causes, Fixes & Independent Reviews

### 2.1 P0 Blank Main Panel — Root Cause & Fix

**Observed production failure:** `slot entry crashed in 'main': Error: cannot get property "remote.pluginManager" without inject`. DSH's `SlotErrorBoundary` caught the throw inside the `main` slot and abdicated it, leaving a blank main pane while the sidebar kept working.

**Root cause:** Cordis `ReflectService.handler.get` throws when a nested service name (`remote.pluginManager`) is read without an explicit declaration in the accessing fiber's `inject` list. `useDiscoveredApps` called `ctx.get('remote')?.pluginManager` from the component fiber rendered inside `main`.

**Fix:** New [`src/client/discovery/plugin-manager-bridge.ts`](../plugins/launchpad/src/client/discovery/plugin-manager-bridge.ts) creates a child fiber with `ctx.inject(['remote', 'remote.pluginManager'], scope => scope.effect(...))`, publishes an immutable `{ pluginManager, revision }` snapshot to React, forwards `plugin-manager/changed` events as revision bumps, tolerates `$on` failure on passive clients, and publishes `undefined` + unsubscribes on teardown/dispose. `useDiscoveredApps` consumes the bridge; the source guard test forbids unscoped `remote.pluginManager` / `ctx.get('remote')` reads anywhere else under `src/client`.

### 2.2 Additional Real Defects Found & Fixed

| ID | Severity | Symptom | Root Cause | Fix & Verification |
|---|---|---|---|---|
| P1-1 | P1 | Long-press drag released on the source tile opened the app underneath | Click suppression expired 1500 ms after drag **start** | Suppression stays armed through `pointerup`; 1500 ms safety valve now starts at release; `FolderModal` internal drags fixed the same way. E2E `c0-long-drag-does-not-activate-source-tile` drags 1750 ms and passes. |
| P1-2 | P1 | Folder merge never armed when the target tile reflowed away | Hit-testing used previewed DOM instead of base layout | `findMergeCandidateAtPoint` uses projected base geometry, measured gaps, squircle offset, and middle-60% core; preview is suspended during candidate dwell; page changes cancel stale merge timers/candidates. E2E `c2`/`c3` pass. |
| P1-3 | P1 | Saved Class B/C icons could be pruned while bundle discovery was pending/denied/failed | `allowPruneAndPersist` used `!loadingBundles`, which is also `false` before discovery starts and after failures | `useDiscoveredApps` exposes `bundlesSettled` (true only after a successful `listBundles` response) and uses `remoteAccess.whenAccess('pluginManager/listBundles', ...)` to follow live grants; `LaunchpadDesktop` prunes only when `hydrated && bundlesSettled`. Unit tests cover non-pruning preservation + settled pruning; E2E reload (`k1`) preserves `bundle:@deepseek-ai/dsh-base`. |
| P1-4 | P1 | Widget `⋯` / right-click menu was invisible/unusable for real users | Menu rendered inside `.dsh-lp-widget-card` (`overflow:hidden` + `backdrop-filter` creates containing block/clip) | `WidgetCard` now portals the menu to `document.body` with viewport-clamped fixed coordinates and its own light/dark token scope; focus enters the menu and returns on close. E2E `e7a-widget-menu-real-pointer-hit-test` uses `elementFromPoint` + raw `page.mouse.click` (no Playwright `scrollIntoView`) and passes. |
| P1-5 | P1 | Drag/reorder/merge had no keyboard or touch alternative | Only pointer drag + right-click existed | Added `Shift+F10`/Context Menu key opening on tiles, non-drag context-menu actions (move earlier/later, previous/next page, move into folder), 500 ms touch/pen long-press menu with click suppression, and keyboard-focusable page dots. E2E `b7` verifies keyboard menu + focus. |
| P1-6 | P1 | Dialogs/drawers did not trap or restore focus; conflict dialog left focus behind | No focus management | New stacked `useFocusTrap` hook applied to FolderModal, WidgetGalleryDrawer, SettingsDrawer, DesktopManagerModal, conflict alertdialog, and Spotlight; ContextMenu and widget menu move focus into themselves. E2E `c4c`, `g3a2`, `v2b`, `v2c` verify focus entry and trigger-focus restoration. |
| P1-7 | P1 | Wallpaper removal was irreversible and DELETE errors were mislabeled as upload failures | One-click DELETE, wrong i18n key in catch | Two-step inline confirmation (`移除壁纸` → `确认移除` / `取消`), localized `removeFailed` error on non-2xx/catch. E2E `h6` verifies the first click keeps the image and confirmation deletes it. |
| P2-1 | P2 | Selecting “Local wallpaper” before upload caused 404 console noise | Probed `/api/launchpad/wallpaper` with `imageVersion=0` | Both `BackgroundLayer` and `WallpaperControls` skip image/HEAD probes until `imageVersion > 0`; tuning controls stay hidden until an image exists. |
| P2-2 | P2 | HEAD/POST/DELETE requests reported `ERR_ABORTED` in Chromium/Playwright | HEAD response body not consumed; POST/DELETE bodies not drained | HEAD handlers `await res.text()`; POST/DELETE responses drained; DELETE checks `res.ok`. E2E final: **0 failed requests**. |
| P2-3 | P2 | Wallpaper version collision across concurrent uploads/tabs | `imageVersion` from stale closure; concurrent drops allowed | Uploads guarded by `uploadingRef`; cache-busting version = `max(latestVersion + 1, Date.now())`. |
| P2-4 | P2 | Failed Host write rolled back optimistic state and never retried | `dirtyFields` cleared before `mutate`; `adoptFromHost` then overwrote local state | Failed fields are requeued, Host adoption is blocked while dirty, and the next local edit retries them together. Unit tests in `store-resilience.test.mjs`. |
| P2-5 | P2 | Undo of hide/remove widget reverted unrelated edits made during the toast window | Undo stored full previous layout | Targeted inverse restoration via `placeItemWithReflow` / folder reinsertion preserves concurrent moves/resizes. Unit tests cover widget and app undo. |
| P2-6 | P2 | Multi-pointer drag could be hijacked; merge timer could fire after page flip | No active `pointerId` check; edge flip didn't cancel merge timer | Active drag stores/validates `pointerId` on move/up/cancel; edge navigation clears merge timer/candidate and merge commit revalidates target on current page. |
| P2-7 | P2 | Temporary trailing page wasn't shown during drag | `safePageIndex` followed store's persisted-layout clamp | `safePageIndex` follows `drag.activeDrag.currentPageIndex`; E2E `d5` asserts the 3rd dot is selected while the temporary page is open. |
| P2-8 | P2 | Light-theme muted captions below WCAG AA | Used DSH tertiary token (`rgb(129,133,140)`) on light glass (~3.7:1) | `--lp-ink-tertiary` / light `--lp-ink-muted` now use the secondary token; E2E `v5` ratios 5.32–18.9:1, `v6` dark 6.74–17.45:1. |
| P2-9 | P2 | Non-active pages remained tab-focusable inside `aria-hidden` sections; page dots 7×7 | No `inert`; tiny targets | Non-active page sections get `inert`; page dots use 24×24 hit boxes with inner visual dot, `aria-controls`, roving `tabIndex`; widget `⋯` is visible on `hover: none` devices; focus-visible rings unified. |
| P2-10 | P2 | `remoteAccess.can` dead code; bridge `$on` could throw on passive clients | Host API uses `whenAccess`; no try/catch | Discovery uses `whenAccess` with refresh-on-grant/clear-on-revoke; bridge wraps `$on` in try/catch. New bridge tests cover async activation and `$on` failure. |

### 2.3 Independent Review Outcomes

- **Code quality/security reviewer** (read-only subagent): confirmed bridge injection/snapshot/teardown semantics and Host wallpaper security (magic bytes, 25 MiB streaming cap, atomic writes, path traversal guards) are sound; reported 12 findings. P1 discovery pruning, P2 drag suppression/pointerId/merge race/temp-page visibility/remoteAccess/store failure/undo/upload version/non-active page inertness and P3 bridge `$on` were fixed and covered as above. Remaining documented compatibility note: DSH's public `ConnectionFetchMethod` TS union omits `DELETE` although runtime dispatch supports it (see `NEXT_STEPS.md` upgrade watchlist item 8).
- **UI/UX expert reviewer** (read-only subagent): identified widget menu clipping (P0), missing focus management, irreversible wallpaper deletion, missing keyboard/touch organization path, small touch targets, focus-visible inconsistencies, and pre-upload wallpaper tuning state. All were addressed in §2.2 except hardware-specific iPadOS Safari long-press behavior, which remains unverified on physical touch hardware and is called out under limitations. The reviewer had no image-input capability; its visual findings were based on OCR, DOM/CSS reproduction in Chromium, and source inspection, which we cross-checked with live-browser DOM audits in `v-visual-layout-audit`.

---

## 3. Gate 3 — Real DSH Web Browser E2E Matrix

**Command:** `node /Users/brucechen/dsh-plugins/launchpad-handoff/run-browser-e2e.mjs`
**Environment:** isolated temp `DSH_HOME`, `dsh plugin --profile web add /Users/brucechen/dsh-plugins/plugins/launchpad`, DSH CLI Web on port 3299 with `pin-browse-picker.overlay.yml`, Playwright Chromium 1217, 1440×900 (responsive down to 640×820).
**Latest result (`/tmp/lp-e2e-v11.log`):** **71/71 checks passed · 0 console errors · 0 page errors · 0 failed requests · exit 0**.
**Report:** [`screenshots/e2e-results.json`](./screenshots/e2e-results.json)

| Group | Checks | Result |
|---|---|---|
| `a` sidebar simplification, collapsed rail, main-pane mount, Class A/B discovery, grid bounds | a1–a6 | PASS |
| `b` app activation (Class A/B), context menu items/viewport/keyboard, Shift+F10 keyboard menu | b1–b7 | PASS |
| `c0` 1750 ms long drag released on source tile does not activate it | c0 | PASS |
| `c` pointer drag reorder, 350 ms folder merge, folder modal bounds/focus, rename, internal reorder, drag-out auto-dissolve | c1–c7, c4b, c4c | PASS |
| `e` widget gallery viewport, clock chosen size, all 3 widgets, content/size, grid overlap, real-pointer widget menu hit test, resize span, remove+undo | e1–e8, e7a | PASS |
| `d` edge-drag cross-page move, page dots, keyboard arrows, drag back, temp trailing page created/selected/pruned | d1–d5 | PASS |
| `f` Spotlight morph to native composer, draft entry, Esc collapse + preview, draft persistence, clear | f1–f5 | PASS |
| `g` settings drawer shortcut, reserved fixed key blocked, conflict modal viewport/focus, editable conflict confirm, rebound shortcut toggles, bidirectional restore | g1–g5, g3a, g3a2 | PASS |
| `h` wallpaper upload, 5 fit modes, edge color, scrim+blur live, reload persistence, two-step remove fallback | h1–h6 | PASS |
| `i` responsive 5/4/3 columns, 4/3-col projection no-overlap on both pages, light/dark theme propagation | i1, i1b, i2–i4 | PASS |
| `v` widget content overflow, settings drawer viewport + focus enter/restore, manager modal viewport, clock 1×2/2×1/2×2 adaptive fit, light/dark WCAG AA contrast | v1–v6 | PASS |
| `k` layout persistence across reload | k1 | PASS |
| `j` CLI uninstall → restart → sidebar restored, zero styles/entries/roots | j1–j2 | PASS |

### 3.1 Visual / DOM Audit Evidence

- `v1-widget-cards-no-content-overflow`: Recent Sessions (2×2), Workspace Pulse (4×2), Clock (2×2) all `overflowX=0`, `overflowY=0`, `insideCell=true`.
- `v4-clock-adaptive-sizes-fit`: `1x2` (text length 16), `2x1` (20), `2x2` (28); all expected variant classes, `overflowX=0`, `overflowY=0`.
- `v2` settings drawer: `x=999, y=0, w=441, h=900` inside 1440×900; focus enters drawer and restores to `桌面设置` trigger on Escape.
- `v3` desktop manager modal: `x=459, y=272, w=522, h=356` inside viewport.
- `c4b` folder modal: `x=543.7, y=349.4, w=352.6, h=215`; `g3a` conflict modal: `x=1030, y=370.7, w=380, h=173.85`; `e2` gallery: `x=999, y=0, w=441, h=900`; `b4` context menu: `x=468, y=231, w=201, h=188.4`; `f1` Spotlight sheet `714.7×288.9` — all within viewport.
- `i1b` responsive projections at 900 px (4 cols) and 640 px (3 cols): both pages `overlaps=0`, `outsideCount=0`.
- `v5` light-theme contrast ratios: tile label 18.9, widget title 18.9, pulse KPI label 5.32, recent empty text 5.8, toolbar button 5.8.
- `v6` dark-theme contrast ratios: tile label 17.45, widget title 16.27, pulse KPI label 6.74, recent empty text 7.97, toolbar button 10.83.
- `e7a` real-pointer widget menu hit test: `elementFromPoint` center hits a span inside `.dsh-lp-widget-menu` (`insideMenu=true`); raw mouse click changes size from `2x1` to `2x2` (`gridRow` span 1→2).

---

## 4. Gate 4 — Screenshot Evidence

Fresh PNGs in [`screenshots/`](./screenshots/) (25 files, generated by the final run):

`01-launchpad-light-5col.png`, `01b-sidebar-collapsed.png`, `02-launchpad-dark-5col.png`, `03-launchpad-responsive-4col.png`, `04-launchpad-responsive-3col.png`, `05-spotlight-expanded.png`, `06-widget-gallery-drawer.png`, `07-settings-drawer.png`, `08-context-menu.png`, `09-folder-merge-armed.png`, `10-folder-modal.png`, `11-desktop-after-folder-dissolve.png`, `12-desktop-with-widgets.png`, `12b-desktop-with-widgets-page1.png`, `13-widget-menu-open.png`, `13-widget-menu-resize.png`, `14-page-2.png`, `15-shortcut-conflict-confirm.png`, `16-shortcut-restored.png`, `17-settings-wallpaper.png`, `18-settings-wallpaper-tuning.png`, `19-launchpad-with-wallpaper.png`, `20-launchpad-wallpaper-after-reload.png`, `21-launchpad-final-light.png`, `22-restored-sidebar-after-uninstall.png`.

OCR spot-check (`tesseract -l chi_sim+eng --psm 11`) confirmed visible labels across launchpad light/dark, widget gallery, settings, folder modal, widget cards, shortcut conflict, wallpaper settings, wallpaper desktop, and restored native sidebar.

---

## 5. Honest Limitations / Residual Notes

1. **Headless Chromium only:** E2E runs on macOS Chromium 1217 headless at 1440×900 / responsive viewports. Physical iPadOS Safari touch long-press behavior was not hardware-tested; the implemented 500 ms long-press uses standard Pointer Events and is covered by code review, while mouse/keyboard paths are covered by E2E.
2. **Image review:** The UX reviewer and this text-only agent cannot view PNG pixels directly; visual verification relies on OCR, live DOM geometry/contrast measurements, and real-browser interaction assertions. All screenshots are genuine captures from the live DSH Web instance.
3. **Host method union:** `/api/launchpad/wallpaper` uses `DELETE`; DSH runtime accepts it (live E2E `h6` passes) but the public TS union omits `DELETE`. Documented as upgrade watchlist item 8 rather than changing the working route contract.
4. **Unit-test seams:** React hooks/drag pointer loops are primarily verified via real-browser E2E; pure domain logic, bridge semantics, store failure/undo behavior, Host wallpaper HTTP security, and source guards are covered by 58 unit tests.

---

## 6. Reproduce Everything

```sh
cd /Users/brucechen/dsh-plugins/plugins/launchpad
pnpm run typecheck && pnpm run test && pnpm run build
node /Users/brucechen/dsh-plugins/launchpad-handoff/run-browser-e2e.mjs
```

Exit 0 requires all 71 browser checks to pass with zero console errors, zero page errors, and zero failed requests.
