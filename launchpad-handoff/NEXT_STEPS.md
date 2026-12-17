# `@local/dsh-launchpad` — Continuation Guide & Future Roadmap

> Actionable playbook for any future engineer or agent extending `@local/dsh-launchpad`, integrating third-party widgets, or upgrading for future DeepSeek Harness releases.
> **Re-verify after any change:** `cd /Users/brucechen/dsh-plugins/plugins/launchpad && pnpm run typecheck && pnpm run test && pnpm run build`, then `node /Users/brucechen/dsh-plugins/launchpad-handoff/run-browser-e2e.mjs` (real isolated DSH Web + Chromium on port 3299, **92 checks**, waits document animations + 450 ms before each screenshot, writes fresh screenshots and `screenshots/e2e-results.json`; requires 0 unexpected console / page / failed requests — the 4 deliberate widget-crash console errors are expected and matched explicitly). Current baseline: DSH `0.3.0-rc.4` (`0b7b58b`), 117 unit tests.

---

## 1. How to Add a New Built-in or Third-Party Widget

### Third-Party Plugin (Zero Coupling)
Any external DSH plugin can expose Launchpad widgets without depending on `@local/dsh-launchpad` in `package.json`:
1. Inject into the `'launchpad.widget'` slot via `ctx.slots.inject('launchpad.widget', ...)`.
2. Optionally call `ctx.get('launchpadWidgets')?.registerMeta(...)` to declare supported `sizes` (subset of `'1x2' | '2x1' | '2x2' | '3x2' | '4x2' | '4x3'`), `defaultSize`, localized `title`/`description`, `pluginName`, and `panelId`.
3. Register the widget component on `'launchpad.widget'` accepting `LaunchpadWidgetOwnerProps` (`{ size, cols, rows, colorScheme, openApp }`).
4. Return a combined disposer tearing down both the slot registration and metadata registration.

*(Copy-pasteable, verified code examples live in [`../plugins/launchpad/README.md`](../plugins/launchpad/README.md).)*

### Adding a New Built-in Widget Inside Launchpad
1. Create a widget component under `src/client/widgets/<Name>Widget.tsx` adapting gracefully across its declared `sizes` and honoring `colorScheme` + `document.hidden`/panel-active pause for timers.
2. Export it from `src/client/widgets/index.ts`.
3. Register its metadata and slot entry inside `src/client/index.tsx` alongside `launchpad:clock`, `launchpad:recent-sessions`, and `launchpad:workspace-pulse`.
4. Add localization strings to `src/client/i18n/dictionaries.ts` (both `zh` and `en`).
5. Run `pnpm run typecheck && pnpm run build && pnpm run test`.

---

## 2. How to Extend Desktop Gestures, Background Presets, or Settings

- **New background preset:** Add the preset ID to `BackgroundConfig['preset']` in `src/shared/types.ts`, update parsing/defaults in `src/shared/background.ts`, add CSS rules in `src/client/styles/launchpad.css`, add preview card in `src/client/settings/WallpaperControls.tsx`, and add unit tests in `tests/persistence-and-bg.test.mjs`.
- **New icon palette swatch:** Append to the palette registry in `src/shared/icon-palette.ts` (keep existing IDs stable so saved `iconOverridesJson` never break).
- **New desktop setting:** Add a `.volatile()` field to `Config` in `src/host/config-schema.ts`, extend snapshot parsing in `src/shared/persistence.ts` and `src/client/store/launchpad-store.ts`, and render the control in `src/client/settings/SettingsSection.tsx`.
- **New desktop gesture / interaction:** Keep geometry and collision rules pure inside `src/shared/grid-layout.ts` or `src/shared/folder-ops.ts` with `node --test` coverage first, then wire pointer/keyboard bindings inside `src/client/desktop/`.

---

## 3. DeepSeek Harness Version Upgrade Watchlist

When upgrading DSH beyond `^0.3.0-rc.1` (last verified on `0.3.0-rc.4`, `0b7b58b`), inspect these exact integration seams first (DSH source paths are recorded in `ARCHITECTURE.md`):

1. **Sidebar DOM structure (`ui-sidebar` / `SidebarRoot.tsx`)** — Verify `[data-slot="sidebar"]`, `<nav>`, `PanelRow`, and `PanelMoreMenu` markup so `src/client/sidebar/sidebar-style.ts` still hides only non-Launchpad plugin entries and the More button in expanded, collapsed rail, and drawer layouts.
2. **Embedded Hero Composer (`ui-conversation` / `conversation.content`)** — Verify `variant`, `phase`, `hero`, `onWorkspaceSelected`, `slots.views`, and `SessionProvider` / `sessions.retain` signatures.
3. **Shortcut Engine (`shortcuts` / `ui-shortcuts`)** — Verify `ctx.shortcuts.{register,catalog,fixedCatalog,describeBinding,recording,edit,config}` revision semantics and platform binding format.
4. **Plugin Manager Remote RPC (`ui-plugin-manager` / `remote-access`)** — Nested remote namespaces require an explicit child fiber `ctx.inject(['remote', 'remote.pluginManager'], ...)`; never read `ctx.get('remote')?.pluginManager` from a component fiber. Verify `listBundles()` result wrapper, `remoteAccess.whenAccess('pluginManager/listBundles', ...)` dynamic grants, `plugin-manager/changed` payloads, and `ctx.get('pluginNavigation')?.openBundle(...)`. Layout pruning stays gated on `bundlesSettled` so failed/pending/denied discovery never deletes saved Class B/C entries.
5. **Host HTTP Fetch Bridge (`connection.fetch.register`)** — Verify route registration options and buffered/streaming body size limits for 25 MiB uploads.
6. **Client Module Loader & `PLATFORM_MODULES`** — Verify `window.__ModuleLoader__.load` envelope and externalized `@deepseek-ai/*` client package names in `scripts/build.mjs` and `package.json` `dsh.client.inject`.
7. **Frame Clearance CSS Variables** — Verify `--dsh-frame-top-clearance` and `--dsh-frame-leading-clearance` in Desktop (Electron) and Web shells.
8. **Fetch route method contract (`ConnectionFetchMethod`)** — The plugin's `/api/launchpad/wallpaper` registers `GET`/`HEAD`/`POST`/`DELETE`. Current DSH runtime dispatches `DELETE`, but its public TS union omits `DELETE`; if a future release validates methods strictly, migrate deletion to a `POST` action (e.g. `POST /api/launchpad/wallpaper/delete`) or adopt the host's officially supported method set.
9. **HEAD responses on the HTTP bridge** — Chromium exposes an empty `ReadableStream` for `HEAD` responses; clients must consume it (`await res.text()`/`arrayBuffer()`). Calling `res.body.cancel()` or dropping the response makes Playwright/Chromium report `net::ERR_ABORTED`; `WallpaperControls` and the E2E runner follow the consume pattern.
10. **Remote access reactivity** — `useDiscoveredApps` uses `ctx.get('remoteAccess')?.whenAccess(...)` when available and falls back to direct RPC when absent. Keep this path when upgrading `@deepseek-ai/dsh-api-remote-access`; the old `remoteAccess.can(...)` method no longer exists.
11. **Plugin Manager destination (rc.4)** — `pluginNavigation.openBundle('@deepseek-ai/dsh-base')` opens the Plugins panel list; no `[data-plugin-detail]` resolves for this built-in bundle because it is not in the manager's `listedByName`. E2E `b2` therefore asserts `[data-plugin-panel]` + `[data-plugin-bar]` + header title + installed copy, and accepts a detail view if a future host resolves one. Revisit the copy assertion if plugin-manager wording changes again.
12. **SlotErrorBoundary abdication (rc.4)** — a crashed widget slot entry is abdicated for its registration lifetime (`entriesOfSlot` stays empty). Launchpad Retry re-renders `slotEntry.component` directly inside its own `WidgetErrorBoundary`; a reload re-registers the entry. Do not assume an abdicated entry returns to `entriesOfSlot`.
13. **E2E reloads and async probes** — before `page.reload()` call `prepareReload()` (`waitForLoadState('networkidle')` + calm window): reloading while `POST /api/credentials/describe` is in flight records a `net::ERR_ABORTED` failed request. The runner now fails on any failed request. Only the 4 injected clock-crash console errors (matched by `E2E_INJECTED_CLOCK_CRASH` / the Launchpad boundary log) are classified expected.
14. **Stable screenshots** — `shot()` waits `document.fonts.ready`, running document animations (bounded 600 ms) then 450 ms. Never judge glass transparency immediately after `waitFor(visible)`: ambient transitions run 220–260 ms.

---

## 4. Publishing & Distribution Checklist

If promoting `@local/dsh-launchpad` from local link install to a published npm package:
- [ ] Rename scope/package name in `package.json` and `cordis.patch.yml`, and set `"private": false` (or publish to chosen registry).
- [ ] Verify `package.json` `"files"` includes `dist/`, `cordis.patch.yml`, `locale/*.json`, `icon.svg`, `README.md` and excludes `runtime/`, `node_modules/`, and local test artifacts.
- [ ] Confirm `engines.dsh` matches the tested DSH release range.
- [ ] Run clean install + `pnpm run typecheck && pnpm run build && pnpm run test` + fresh DSH profile smoke install (`dsh plugin add`) and disable/uninstall restoration check.
- [ ] Confirm `README.md` contains up-to-date screenshots/GIFs (if publishing externally) and accurate install commands.
