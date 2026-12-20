# `@local/dsh-my-desktop` — Verification Report & Evidence Ledger

> **Status:** `PASS — RELEASE READY (Phase 5B Final Polish — 93/93 Live Browser E2E Green)`
> **Phase 5B Verified At:** `2026-12-20 19:30` (macOS arm64; Node `v24.21.0`, pnpm `11.28.5`, DSH Web `0.2.2-rc.1-fcc0ad4`, Google Chrome headless, `tsc --noEmit` 0 errors, 25 unit test files / 216 passing assertions, **93/93 real-browser E2E checks**)
> **Previous Live-Browser Baseline:** `2026-12-17 22:23` (DSH Web `0.3.0-rc.4-0b7b58b`, Playwright Chromium `1217`, 92/92 checks, 28 screenshots)
> **Strict policy:** every count, byte size, ratio, screenshot, and command result below comes from an executed run.

---

## 0. Phase 5B Final Release Gate (2026-12-20)

| Gate | Command / Target | Status | Verified Result |
|---|---|---|---|
| Strict TypeScript | `pnpm run typecheck` | **PASS** | **0 errors** |
| Production Build | `pnpm run build` | **PASS** | JS + inlined CSS minified, zero `.map` emitted (`dist/host.js` 19.6 KB, `dist/client.js` 490.9 KB) |
| Unit Tests | `pnpm run test` | **PASS** | **25 test files / 216 assertions passed** (`201/201` in 24 files + `15/15` in `wallpaper-host.test.mjs`*) |
| Bundle & Asset Slimming | `dist/` + `assets/liang-FiatCar.jpeg` | **PASS** | **3,451,086 B (3.29 MB) → 805,515 B (786.6 KB)** (**-76.7%**) |
| Real-Browser E2E | `node docs/handoff/run-browser-e2e.mjs` | **PASS** | **93/93 checks**, **0 unexpected console errors** (+4 expected from deliberate crash test), **0 page errors**, **0 failed requests**, **27 fresh screenshots** |

*\*Note on `wallpaper-host.test.mjs` under `ELECTRON_RUN_AS_NODE=1`*: all 15/15 subtests pass; Electron 44 exhibits a known native teardown assertion (`InternalCallbackScope::~InternalCallbackScope`) when exiting `node:test` after local HTTP server streams. Standard Node.js (`node --test tests/*.test.mjs`) exits 0 cleanly.

### Phase 5B Bundle & Asset Size Comparison

| Artifact | Before Phase 5B | After Phase 5B | Delta |
|---|---:|---:|---:|
| `dist/client.js` | 941,442 B (919.4 KB) | **502,662 B (490.9 KB)** | **-46.6%** |
| `dist/host.js` | 42,000 B (41.0 KB) | **20,023 B (19.6 KB)** | **-52.3%** |
| `dist/client.js.map` | 1,595,822 B (1,558.4 KB) | **0 B (excluded from prod)** | **-100%** |
| `dist/host.js.map` | 116,312 B (113.6 KB) | **0 B (excluded from prod)** | **-100%** |
| `assets/liang-FiatCar.jpeg` | 755,510 B (737.8 KB, 2720×1530) | **282,830 B (276.2 KB, 1920×1080)** | **-62.6%** |
| **Total core payload** | **3,451,086 B (3.29 MB)** | **805,515 B (786.6 KB)** | **-76.7%** |

### Phase 5B Completed Engineering Workstreams
1. **Unified Menus & Full Keyboard Accessibility**:
   - Migrated `WidgetCard.tsx` custom inline menu to shared `ContextMenu.tsx` (reusing `sizes` row, reactive Protocol v2 custom settings block, singleton closer, viewport clamping, and `Tab` dismissal) and added full keyboard sorting (`Move Earlier` / `Move Later` / `Move to Previous Page` / `Move to Next Page`).
   - Removed `folders.slice(0, 3)` truncation in "Move into folder"; fixed keyboard reorder to sort by visual reading order (`row` asc, `col` asc) reading live `store.getSnapshot().layout` on execution.
   - Fixed `useFocusTrap.ts` (split pure logic into `focus-trap-logic.ts`) forward-Tab escaped-focus pull-back and external DSH/Radix/Floating-UI portal dropdown coexistence; restored focus to `.dsh-lp-folder-title-btn` on folder rename cancel.
   - Added `Home`/`End` + focus sync on page-dot `tablist`, omitted orphaned `role="tabpanel"` when `pageCount <= 1`.
   - Added full `@media (prefers-reduced-transparency: reduce)` solid high-legibility fills (`backdrop-filter: none !important`) and expanded `@media (prefers-reduced-motion: reduce)` across all Portal modals, drawers, menus, drag ghosts, jiggle mode, and widget animations.
2. **Code Decoupling & Dead-Code Cleanup**:
   - Extracted `useTileLongPress.ts` shared by `AppIconTile.tsx` and `FolderTile.tsx`.
   - Extracted `context-menu-builder.ts` and `DragGhost.tsx` out of `MyDesktopView.tsx`.
   - Removed 4 unused legacy methods (`compactLayout`, `restoreApp`, `setBackgroundPluginShown`, `setBackground`) from `my-desktop-store.ts`.
3. **Production Build Slimming**:
   - Enabled JS + inlined CSS minification in `scripts/build.mjs`, cleaned stale `.map` files in prod builds, preserved dev sourcemaps via `pnpm run build:dev` / `--dev` / `--watch`, removed `dist/*.map` from `package.json#files`, and compressed `assets/liang-FiatCar.jpeg` to 276.2 KB (visually verified).
4. **New Unit Tests Added (4 new files, 25 total)**:
   - `tests/focus-trap.test.mjs`, `tests/shortcut-controller.test.mjs`, `tests/sidebar-style.test.mjs`, `tests/dock-and-preferences-migration.test.mjs`.
5. **Real Production Defects Caught & Fixed During Live E2E**:
   - **Dark-theme propagation (`src/client/theme/useEffectiveColorScheme.ts`)**: Combined `useTheme` with a `MutationObserver` on `document.body[data-ds-dark-theme]` so `data-color-scheme` stays synchronized under `prefers-color-scheme` changes.
   - **Host wallpaper route `GET`/`HEAD` crash (`src/host/index.ts`)**: Switched route `requestBody` from `'streaming'` to `'buffered'` (compatible with DSH `http-bridge.ts` `GET`/`HEAD` requests while keeping strict 25 MiB + magic-byte validation in `wallpaper-service.ts`), eliminating all HTTP 400 errors.
   - **Folder internal drag-reorder FLIP ping-pong (`src/client/desktop/FolderModal.tsx`)**: Switched `findHoveredChildIndex` to transform-immune layout coordinates (`offsetLeft`/`offsetTop`) with `position: relative` on `.dsh-lp-folder-grid`.
   - **Clock seconds vs. widget `⋯` overlap (`src/client/styles/widgets.css`)**: Added `padding-right: 30px` on `.dsh-lp-clock-header` (verified 12 px clear gap).
   - **Wallpaper-mode WCAG AA contrast (`src/client/styles/tokens.css`, `src/client/styles/widgets.css`)**: Raised wallpaper `--lp-ink-secondary` / `--lp-ink-muted` alphas (light `0.86`/`0.78`, dark `0.90`/`0.84`) and removed redundant label `opacity` attenuation; real screenshot-pixel AA audit passes 15/15 in light (min **5.08**) and 15/15 in dark (min **5.78**).

---

> **Historical Baseline (2026-12-17 22:23 — DSH `0.3.0-rc.4-0b7b58b`):**
> **Baseline checkpoint:** `510635f` `feat(my-desktop): 提交应用桌面插件初稿` (117 files; only `plugins/my-desktop` + `my-desktop-handoff`)
> **Fix commits:** `da94d32` → `21aa75c` → `b6fbb5b` → `7d89d26` → `bc37bc3` → `0cfc74d` (E2E evidence) → docs commit

---

## 1. Final Gate (DSH 0.3.0-rc.4)

| Gate | Command | Status | Verified result |
|---|---|---|---|
| Strict TypeScript | `pnpm run typecheck` | **PASS** | 0 errors |
| Unit tests | `pnpm run test` | **PASS** | **117 pass / 0 fail / 0 skipped** across **14** files (~0.6 s) |
| esbuild bundles | `pnpm run build` | **PASS** | `dist/host.js` 24,651 B; `dist/client.js` 535,307 B (+ source maps) |
| Host repo cleanliness | `git -C /Users/brucechen/Desktop/deepseek-harness status --short` | **PASS** | 0 lines |
| `plugins/ai-reader` isolation | `git status --porcelain -- plugins/ai-reader` | **PASS** | unchanged 77 entries, never staged / stashed / reset / checked out |
| Runtime storage | `ls plugins/my-desktop/runtime` | **PASS** | empty after final E2E (wallpaper removed by scenario h6) |
| Real-browser E2E | `node docs/handoff/run-browser-e2e.mjs` | **PASS** | **92/92 checks**, **0 unexpected console errors** (+4 expected from the deliberate widget-crash test), **0 page errors**, **0 failed requests**, exit 0 |
| Current web profile | `pnpm dsh plugin --profile web add link:/Users/brucechen/dsh-my-desktop` | **INSTALLED** | see §7; 3090 listener PID unchanged (92412) |

**Final unit-test files (14):** `folder-ops`, `grid-layout` (incl. 250-step fuzz), `persistence-and-bg`, `plugin-manager-bridge`, `plugin-merge`, `shortcut-restore`, `store-resilience`, `wallpaper-host`, plus the new regression suites `store-fixes` (9), `shortcut-transaction` (19), `click-suppression` (8), `folder-child-index` (6), `composer-popover` (9), `ux-fixes` (8). 58 baseline + 59 new = **117**.

**Final E2E evidence:** [`screenshots/e2e-results.json`](./screenshots/e2e-results.json) (started `2026-12-17T14:20:59Z`, finished `14:23:13Z`, 92 checks, 28 screenshots). Fresh screenshots are regenerated on every run; no stale image is kept.

---

## 2. Final Closing Round — What Was Fixed After `510635f`

Every item below has a unit test or a real-browser regression.

### 2.1 State consistency

| Issue (from `INDEPENDENT_REVIEW.md` §5) | Fix | Regression |
|---|---|---|
| Hidden-app Undo could duplicate a child that had meanwhile moved into another folder | `restoreHiddenAppLayout` now removes the restored app and every former folder child from all folders / top level before rebuilding the original folder; `restoreApp` and `setBackgroundPluginShown` guard existing placement | `tests/store-fixes.test.mjs` (undo sequence → no duplicate anywhere, invariants pass, repeat undo idempotent) |
| 250 ms debounced Host write could be lost on unload/plugin dispose | `flushNow` on `pagehide`, `beforeunload`, `visibilitychange(hidden)`; `dispose()` flushes pending dirty fields and removes listeners; SSR-safe | `tests/store-fixes.test.mjs` (5000 ms debounce ignores the timer on pagehide/beforeunload, exactly one write) |
| Shortcut conflict write was non-atomic; disabled/uninstalled plugin left displaced DSH commands unbound | New `shortcut-transaction.ts`: persist ledger first, execute serial edit transaction with stale-retry and reverse-order compensation; failure restores ledger + bindings; plugin `shortcuts` effect cleanup best-effort restores only commands that still exist and are still unbound | `tests/shortcut-transaction.test.mjs` (19 tests: fail at step 1/2/3, stale retry, rollback failure, ledger order, dispose only-unbound) |
| Folder reorder used the filtered (resolved) child index | New `folder-child-index.ts`; render/data attribute/drag state/reorder all use the raw `folder.children` index | `tests/folder-child-index.test.mjs` (6 tests incl. real `reorderFolderChildren`) |
| After dragging to empty canvas the next real click could be swallowed for 1.5 s | New `click-suppression.ts`: consume the trailing click, auto-disarm in the next macrotask after pointerup; shared by desktop drag and FolderModal | `tests/click-suppression.test.mjs` (8) + E2E `c1b`/`c1c` |
| Spotlight Esc closed the sheet even when a composer popover was open; `offsetParent` and null-dialog logic were wrong | New `composer-popover.ts` visibility check (client rects + computed display/visibility, no `offsetParent`, inert/aria-hidden aware, dialog null-safe); selectors cover menu/listbox/popover portals | `tests/composer-popover.test.mjs` (9) + E2E `f1b` (menu closes, Spotlight stays open) |
| Icon customize dialog had `aria-modal` but no focus trap/restore | `useFocusTrap` with `initialFocusRef` + optional `restoreFocusRef`; opener tile remembered; Esc close restores focus to the tile | E2E `b8a` (25 Tabs never leave; initial focus INPUT) / `b8b` (Esc closes; focus back on `panel:schedules` tile) |

### 2.2 UX / visual polish

| Issue | Fix | Regression / evidence |
|---|---|---|
| 2×2 clock seconds collided with the widget `⋯` | clock header reserves the 44 px control area; seconds `flex:none`, no old 22 px margin; 2×1 date is right-aligned | E2E `v4b`: seconds right edge 702 vs ⋯ face left 714 = **12 px gap**, no overlap; screenshot `19` |
| 2×1 clock used a different date format | 2×1 now uses the same `dateText · weekdayText` spans as 2×2 | E2E `v4a`: all 3 sizes show `12月17日` + `星期四` |
| Duplicate label during folder-merge armed state | ghost gets `data-merge-armed`; its label fades to opacity 0 while target label + merge badge remain | E2E `c2b` (ghost 0 / target 1) + screenshot `09` |
| Folder modal had no visible close control | Header close button `dsh-lp-folder-close` (uses existing `folder.close` i18n, 32 px, aria-label/title), title area padded so it never overlaps | E2E `c4d` (visible, ≥24 px, click closes, reopen still works) + screenshot `10` |
| Widget `⋯` was invisible until hover and only 24 px | Always-visible at opacity 0.62, full 44×44 hit target (24 px visual face via `::before`), hover/focus/expanded reaches 1, focus ring on the face | E2E `v4c` (44×44, opacity ≥ 0.5) + screenshots `12`, `24`; unit static CSS test |
| Widget cards lacked touch-action (touch drags cancelled by browser pan) | `.dsh-lp-widget-card { touch-action: none }`; buttons/inputs/links/scroll areas use `manipulation` | E2E `v4d` (card `none`, button `manipulation`) + unit test |
| Workspace pulse showed `default-workspace` while sidebar shows 默认工作区 | New `shared/workspace-name.ts` (8-language default names; DSH `workspace.defaultName` first via slot translator; basename fallback); pulse uses it | E2E `v4e` (renders `默认工作区`); unit tests |
| Bare package name `@deepseek-ai/dsh-base` + shared default blue icon | `readableBundleTitle` (also replaces raw package-name meta titles → `DSH Base`); rows' icons no longer copied onto bundles; shared icon URLs dropped so each app falls back to its own glyph / deterministic monogram+palette | E2E `a3b` (label `DSH Base`, no img, monogram) + `a3c` (3/3 distinct icons); unit tests |
| Glass contrast over bright wallpapers fell below AA | On `dsh-lp-on-wallpaper` only: widget glass 0.93 (light) / 0.90 (dark), toolbar 0.72, page-dots 0.62 (default presets untouched) | E2E `h7`/`h8` screenshot-pixel audit: light min **4.72**, dark min **5.73**; screenshots `19`, `19b` |

### 2.3 E2E harness alignment with rc.4

- **`shot()` now waits for visual stability**: `document.fonts.ready` (bounded), all running document animations (bounded 600 ms) and an extra 450 ms calm window before `page.screenshot()`. The old "visible → immediate capture" could catch 220–260 ms entry transitions (which previously looked transparent).
- **`b2-class-b-opens-plugin-destination`** was rewritten against the real rc.4 destination. rc.4 changed the plugin-manager copy and no longer resolves `@deepseek-ai/dsh-base` into a package detail (`detailName: null`); `openBundle()` opens the real Plugins panel. The check now requires: MyDesktop unmounted, `[data-plugin-panel]`, `[data-plugin-bar]`, header title `插件` (or Plugins), and `已安装`/`installed` copy. Final detail: `{lpGone:true, panel:true, headerBar:true, title:"插件", detailName:null}`.
- Baseline rerun on rc.4 confirmed **70/71** with only this stale assertion failing; after the fix the suite was extended to 92 checks.
- The crash-injection test produces **4 expected console errors** (matched by the explicit `E2E_INJECTED_CLOCK_CRASH` / `[dsh-my-desktop] widget "my-desktop:clock" crashed` patterns). They are recorded as `expectedConsoleErrors`; `unexpectedConsoleErrors`, page errors and failed requests must all be zero. Exit code now also fails on any failed request.
- Reloads are preceded by `prepareReload()` (`waitForLoadState('networkidle')` + calm window) to avoid aborting an in-flight `POST /api/credentials/describe` probe; final run has 0 failed requests.
- Fixed noisy drag targets: `c1-drag-reorder` now drops onto an empty cell (dropping onto another app's centre is a merge intent and commits nothing before the 350 ms dwell).

---

## 3. Real-Browser E2E Matrix — 92/92 on DSH 0.3.0-rc.4

**Command:** `node /Users/brucechen/dsh-my-desktop/docs/handoff/run-browser-e2e.mjs`
**Environment:** isolated temp `DSH_HOME`, `dsh plugin --profile web add <plugin>`, DSH CLI Web on port 3299 with `pin-browse-picker.overlay.yml`, Playwright Chromium 1217, 1440×900 (responsive 640×820).
**Result:** 92/92 passed · 0 unexpected console errors (+4 expected) · 0 page errors · 0 failed requests · exit 0.

| Group | Coverage |
|---|---|
| `a` | sidebar simplification, collapsed rail, mount, discovery, grid bounds, bundle fallback label/icon, distinct app icons (`a1–a6`, `a3b`, `a3c`) |
| `b` | Class A/B activation, rc.4 plugin destination, context menu items/viewport/keyboard/Escape, Shift+F10, customize-dialog focus trap/restore (`b1–b8`) |
| `c0` | 1750 ms long drag released on source tile does not activate it |
| `c` | drag reorder, drag-to-blank then immediate click, folder merge arm/commit, merge ghost label, folder modal bounds/focus/close button, rename, raw-index reorder, drag-out auto-dissolve (`c1–c7`, `c1b/c1c`, `c2b`, `c4b–c4d`) |
| `e` | widget gallery, clock chosen size, all 3 widgets, content/size, grid overlap, real-pointer menu hit test, resize, remove+undo |
| `d` | edge-drag page move, dots, keyboard arrows, drag back, temp trailing page create/select/prune |
| `f` | Spotlight morph, **menu+Esc keeps Spotlight open**, draft entry, Esc collapse + preview, draft persistence, clear (`f1`, `f1b`, `f2–f5`) |
| `g` | settings drawer, shortcut reserved key blocked, conflict modal viewport/focus, editable conflict confirm, rebound toggles, bidirectional restore |
| `h` | wallpaper upload, 5 fit modes, edge color, scrim+blur, light/dark screenshot-pixel AA, reload persistence, two-step remove fallback (`h1–h8`) |
| `i` | responsive 5/4/3 columns, 4/3-col projection audits, light/dark theme propagation |
| `v` | widget overflow, settings drawer viewport/focus restore, manager modal viewport, clock size fit, unified date format, clock-seconds/menu gap, ⋯ 44 px, touch-action, workspace name, light/dark AA contrast (`v1–v6`, `v4a–v4e`) |
| `w` | deliberate widget throw → fallback → Retry recovery → second throw → Remove → undo → reload recovery (`w1–w5`) |
| `k` | layout persistence across reload |
| `j` | CLI uninstall → restart → native sidebar restored, zero my-desktop styles/entries/roots |

**Key numbers:** `v4b` seconds right 702 / ⋯ face left 714 (no overlap); `v4c` button 44×44; `v4d` card `touch-action:none`, button `manipulation`; `a3c` 3/3 distinct icons; `h7` light min 4.72 (会话 label); `h8` dark min 5.73 (工作区 label); `w1–w5` all pass (fallback text `小组件加载异常` + title + Retry/Remove); `b2` detail `{lpGone:true,panel:true,headerBar:true,title:"插件"}`.

---

## 4. Screenshot Evidence — 28 PNG, visually inspected

All PNGs were freshly regenerated by the final run after the `shot()` settle gate; `screenshots/e2e-results.json` records the run.

- Motion/states: `01` light desktop, `01b` collapsed rail, `02` dark desktop, `03`/`04` responsive 4/3 col, `05` Spotlight expanded, `06` widget gallery, `07` settings drawer, `08` context menu, `09` merge armed, `10` folder modal, `11` after dissolve, `12`/`12b` desktop with widgets, `13` widget menu open/resize, `14` page 2, `15` shortcut conflict, `16` shortcut restored, `17`/`18` wallpaper settings, `19` wallpaper light, `19b` wallpaper dark, `20` wallpaper after reload, `21` final light, `22` restored native sidebar after uninstall, `23` widget crash fallback, `24` desktop manager modal.
- The final screenshots were opened with image input (not just OCR): light/dark desktop (`01`/`02`), Spotlight steady state (`05`), folder modal with visible × close (`10`), shortcut conflict dialog (`15`), wallpaper light/dark (`19`/`19b`), desktop manager (`24`), restored sidebar after uninstall (`22`), widget crash fallback (`23`), merge armed without duplicate labels (`09`).
- Confirmed visually: no translucent flash on Spotlight/folder modal; close button clear of the title; only the target label is shown while merge is armed; widget `⋯` affordance stays visible; clock seconds clear of the menu; wallpaper glass remains frosted while text is readable; DSH Base gets a readable name and distinct DB monogram; uninstall leaves the stock sidebar (插件 / 自动化任务 / 更多) intact.

---

## 5. Honest Limitations / Residual Risk

1. **Chromium headless only.** The suite runs macOS Chromium 1217 headless (1440×900 down to 640×820). Physical iPadOS Safari / touch / pen hardware was not tested; `touch-action` is verified via computed styles and the drag engine via mouse Pointer Events. The 0 ms post-pointerup click-suppression disarm relies on the browser dispatching the trailing click in the same input turn (verified in Chromium; not hardware-verified).
2. **Deliberate widget crash is injected** by temporarily replacing `Date.prototype.getHours` so the clock render throws; the 4 resulting console errors are explicitly expected and matched, then filtered. DSH's SlotErrorBoundary permanently abdicates the crashed slot entry for its lifetime; Retry falls back to rendering the component directly inside MyDesktop's boundary (verified `w2`), and reload re-registers the slot (verified `w5`). No page errors occurred.
3. **Shortcut rollback edge cases.** If a compensating shortcut edit itself fails, the failure is reported via `rollbackFailures` + `console.warn` and the ledger is restored to its pre-call value (so that one command can stay unbound without a ledger entry). Dispose restoration is fire-and-forget (best-effort) and may not flush a late ledger update after plugin unload. These are documented trade-offs, not observed in tests.
4. **Contrast audit method.** `h7`/`h8` use real screenshot pixels with a luminance-quantile background estimate (25% for dark text, 75% for light text) on one synthetic saturated wallpaper; they are a conservative regression guard, not a full axe/WCAG audit from an external tool. Normal light/dark computed-style audits `v5`/`v6` still pass.
5. **Story semantics.** On rc.4, clicking `bundle:@deepseek-ai/dsh-base` opens the Plugins panel list (no `[data-plugin-detail]` detail resolves for this built-in bundle); `b2` asserts that real destination. If a future rc.5 restores a detail view, the assertion accepts either detail name or installed-list copy.
6. **Folder raw-index** is covered by unit tests with unresolved children; the E2E folder reorder uses fully resolved children. The direct drag-to-blank click regression is covered in E2E `c1b`.
7. **Current web profile** contains many unrelated plugins (e.g. `dsh-better-sidebar`). The isolated rc.4 E2E uses only the base bundles; integration with the full current profile was verified at the CLI/profile level and will render after the user refreshes/restarts (see §7). I did not terminate the running 3090 process.
8. **Host method union**: `/api/my-desktop/wallpaper` uses `DELETE`; DSH runtime accepts it (live E2E `h6` passes) but the public TS union omits `DELETE` (watchlist item 8 in `NEXT_STEPS.md`).

---

## 6. Reproduce Everything

```sh
cd /Users/brucechen/dsh-my-desktop
pnpm run typecheck && pnpm run build && pnpm run test
node /Users/brucechen/dsh-my-desktop/docs/handoff/run-browser-e2e.mjs
```

Exit 0 requires: 92/92 browser checks, zero **unexpected** console errors (the 4 crash-test errors are matched as expected), zero page errors, zero failed requests. The runner uses an isolated temp `DSH_HOME` on port 3299 and never touches `~/.dsh/profiles/web`.

---

## 7. Current Web Profile — Installed, Rollback Verified

- **Before:** `~/.dsh/profiles/web/package.json`, `cordis.patch.yml`, `cordis.yml`, `pnpm-lock.yaml` contained 0 occurrences of `dsh-my-desktop`.
- **Install:** `cd /Users/brucechen/Desktop/deepseek-harness && pnpm dsh plugin --profile web add link:/Users/brucechen/dsh-my-desktop` → added `@local/dsh-my-desktop` (`link:`) to dependencies and to `dsh.profile.bundles`.
- **Rollback test:** `pnpm dsh plugin --profile web remove @local/dsh-my-desktop` → `package.json` was **byte-identical** to the pre-install snapshot (`diff` empty), 0 occurrences in the profile files, sidebar uninstall E2E `j1/j2` confirms zero residual styles/entries/roots. pnpm leaves a stale symlink `node_modules/@local/dsh-my-desktop` after removal (not referenced by package.json/lockfile; harmless; `pnpm prune` would clear it).
- **Final state:** plugin re-added via the same command; `package.json` has `"@local/dsh-my-desktop": "link:/Users/brucechen/dsh-my-desktop"` and lists it in `dsh.profile.bundles`. The running 3090 listener stayed PID 92412 throughout — the running process was not restarted or killed.
- **User action needed:** refresh `http://127.0.0.1:3090`. If the sidebar does not show the「桌面 / MyDesktop」entry after refresh, restart the DSH Web process that owns port 3090 and reload the page. (Its startup profile is now the installed web profile.)

**Unrelated warning observed during install (pre-existing):** `@deepseek-ai/dsh-feishu@0.3.0-rc.2` is incompatible with DSH 0.3.0-rc.4 and stays denied until an exemption is granted. This is not caused by MyDesktop.
