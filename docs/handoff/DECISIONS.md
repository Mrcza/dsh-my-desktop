# `@local/dsh-my-desktop` — Architecture Decision Records (ADRs)

> Captures key design decisions, alternatives considered, trade-offs, and intentional enhancements beyond `IMPLEMENTATION_PLAN.md`.
> *(Each ADR will be updated with exact verified file paths and empirical trade-offs once implementation & QA conclude.)*

---

## ADR-001: Modular Strict TypeScript + `esbuild` Pipeline (vs. Zero-Build Single-File JS)

- **Context:** `IMPLEMENTATION_PLAN.md` §2.1 suggested starting with zero-build `index.js` + `client.js` (like `seasonal-touches` / `disk-monitor`), while explicitly noting that larger codebases may split under `src/` and bundle via `esbuild`/`tsdown`.
- **Decision:** Adopt modular `strict: true` TypeScript under `src/{shared,host,client}/` bundled via `scripts/build.mjs` (`esbuild`) into ESM host output and `window.__ModuleLoader__.load` CJS client output (following the proven `@local/dsh-ai-reader` pattern), while running pure unit tests directly under Node 26 `node --test`.
- **Why:**
  - MyDesktop combines 7 substantial subsystems (2D reflow engine, pointer drag/folder state machine, dual-source discovery, widget protocol, embedded native composer, shortcut conflict/restore, and host wallpaper API). Keeping this in one untyped JS file invites subtle regressions and contract drift.
  - Strict compile-time checking against verified `dsh-types.ts` catches API mismatches before live browser runs.
  - Externalizing DSH `PLATFORM_MODULES` (React, ReactDOM, Cordis, DSH client packages) keeps `dist/client.js` lean and prevents duplicate React instances.
- **Trade-offs:** Requires running `pnpm run build` after source edits (documented clearly in `README.md`).

---

## ADR-002: Three Built-in Showcase Widgets (Adding `my-desktop:workspace-pulse` to Cover `4x3`)

- **Context:** `IMPLEMENTATION_PLAN.md` §4.4 defined 6 widget sizes (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`) but only specified 2 built-in widgets (`my-desktop:clock` up to `2x2` and `my-desktop:recent-sessions` up to `4x2`), leaving `4x3` unexercised out of the box.
- **Decision:** Ship a 3rd built-in boutique widget, `my-desktop:workspace-pulse`, supporting `['2x1', '2x2', '3x2', '4x2', '4x3']`, displaying active workspaces, running session count, installed plugin count, workspace quick-launch pills, and a quick New Chat trigger.
- **Why:** Guarantees all 6 protocol sizes are verifiable in unit tests and real-browser QA immediately, and provides a realistic dashboard reference implementation for third-party plugin authors building large widgets.

---

## ADR-003: Magic-Byte Wallpaper Validation & Atomic Host Persistence

- **Context:** Relying solely on HTTP `Content-Type` headers on `POST /api/my-desktop/wallpaper` allows spoofed MIME types (e.g., SVG/HTML XSS payloads labeled `image/png`) or corrupt/truncated files to be persisted and served back.
- **Decision:** Enforce binary magic-byte inspection for all 5 allowed formats (`PNG`, `JPEG`, `WebP`, `GIF87a/89a`, `AVIF` ISO BMFF `ftyp`), enforce a hard 25 MiB ceiling (HTTP `413`), write via unique temp file + atomic `rename`, persist SHA-256 + metadata in `wallpaper.meta.json`, validate `basename(filename) === filename` on `GET`, set `X-Content-Type-Options: nosniff`, and clean up stale `wallpaper.<oldExt>` files on replacement.
- **Host Body-Limit Check:** Verified directly in DSH `http-bridge.ts`: host `maxRequestBodyBytes` defaults to 300 MiB (configurable). MyDesktop registers `/api/my-desktop/wallpaper` with `requestBody: 'streaming'` so uploads are bounded streamingly at 25 MiB (returning JSON `413 { ok: false, error: 'file_too_large', maxBytes }`) without buffering arbitrarily large payloads in memory. Also verified that `DELETE` is dispatched verbatim at runtime by `rpc-host.ts`, `host/webserver`, and Electron `forwardWebRequest` despite being omitted from DSH's `ConnectionFetchMethod` TypeScript union.

---

## ADR-004: Pure Functional Live Drag Reflow Preview (`computeDragPreview`)

- **Context:** Only reflowing items after `pointerup` feels stiff compared to native iPadOS MyDesktop, whereas mutating persisted state mid-drag risks corrupting saved layouts on `Escape`/`pointercancel` or triggering premature config writes.
- **Decision:** Expose a pure `computeDragPreview(layout, dragItem, targetPageIndex, targetCol, targetRow)` function in `src/shared/grid-layout.ts` that calculates transient visual coordinates during drag without mutating the store; only commit on confirmed drop.
- **Why:** Delivers smooth real-time iPadOS reflow feedback while guaranteeing zero side effects on drag cancellation.

---

## ADR-005: Echo-Guarded Dual-Write Persistence Store

- **Context:** MyDesktop uses `localStorage['dsh.my-desktop.cache.v1']` for zero-flash first paint and 250ms debounced writes to Host Config (`ctx.configForms.get('dsh-my-desktop')`) as the durable authority. Without an echo guard, a delayed Host Config subscription callback from an earlier write can overwrite in-progress local edits or snap a freshly dragged icon back; likewise, reconciling apps before bundle discovery completes could mistakenly prune Class B apps.
- **Decision:** Track `pendingWrites` + `dirtyFields` in [`src/client/store/my-desktop-store.ts`](../../src/client/store/my-desktop-store.ts), batch dirty fields atomically via `form.mutate(ops)` (with `form.set` fallback), and gate destructive app pruning/persistence behind `allowPruneAndPersist` until Host Config and bundle discovery settle.
- **Bonus Design Detail:** All `--lp-*` CSS variables in `src/client/styles/my-desktop.css` are mirrored onto portaled roots (`.dsh-lp-modal-backdrop`, `.dsh-lp-drawer-backdrop`, `.dsh-lp-context-menu`, `.dsh-lp-drag-ghost`, `.dsh-lp-portal-scope`) so modals, drawers, context menus, and drag ghosts inherit identical Light/Dark tokens even when portaled to `document.body`.

---

## ADR-006: Non-Destructive Sidebar CSS `:has()` Hardening

- **Context:** Replacing DSH's `sidebar` slot would break `ui-sidebar`'s owned `sidebar.workspaces` and `sidebar.settings` child slots. Hiding sibling entries via CSS `:has([data-my-desktop-entry="true"])` keeps all official sidebar internals intact and reverses 100% on `ctx.effect()` disposal.
- **Decision:** Inspect DSH's exact `SidebarRoot.tsx` DOM structure (`PanelRow`, `PanelMoreMenu` wrapper, expanded/collapsed rail/drawer states) and scope selectors tightly to `[data-slot="sidebar"] nav` so both non-my-desktop panel rows and the "More" menu button/wrapper are hidden without ever affecting brand/collapse, new session, workspaces, or settings.
- **Verified DOM Details (`SidebarRoot.tsx`, `Menu.tsx`, `Tooltip.tsx`):** `PanelMoreMenu` wraps its trigger inside `<Menu>` whose root is a `<span>` (`.moreAnchor`), not a `<div>` or direct `<button>`, meaning the draft selector in `IMPLEMENTATION_PLAN.md` would fail to hide the More button. In addition, `PanelRow` renders a sibling `<button className={css.panelUnpin}>` when `wide && canUnpin`. Scoping to `[data-slot="sidebar"] nav:has([data-my-desktop-entry="true"]) > :not(:has([data-my-desktop-entry="true"]))` cleanly hides every non-MyDesktop row and the `<span>` More anchor across expanded, collapsed rail, and drawer modes (and safely becomes a no-op if MyDesktop isn't mounted), while an extra rule hides the unpin button on MyDesktop's own row.

---

## ADR-007: Summary of Deviations & Enhancements Beyond `IMPLEMENTATION_PLAN.md`

| Topic | Original `IMPLEMENTATION_PLAN.md` | Implemented Design | Rationale |
|---|---|---|---|
| Source & Build | Single-file JS (`index.js`, `client.js`) optional bundle | Modular strict TS (`src/`, `erasableSyntaxOnly: true`) + esbuild (`dist/host.js`, `dist/client.js`) | Maintainability, type safety against DSH APIs, native Node 26 strip-types direct unit testing |
| Client Boot & Inject | `immediately: true`, 8 client injects | `immediately: false`, 14 verified client injects (adding `ui-session`, `ui-plugin-manager`, `ui-renderer`, `api-remotes`, controllers) | Safe under DSH script isolation; guarantees all hooks/remotes/services are injected cleanly |
| Built-in Widgets | 2 built-in widgets (`clock`, `recent-sessions`) | 3 built-in widgets (+ `workspace-pulse`) | Exercises `4x3` size and gives third-party authors a full dashboard reference |
| Main Child Slots | Only `'my-desktop.widget'` (`scope: 'root'`) | BOTH `'my-desktop.widget'` (`root`) AND `'my-desktop.composer'` (`session-maybe`) | Required by DSH `ui-renderer` (`scoped-slots.tsx:655-661`) to inject `SessionProvider` |
| Wallpaper Transport & Validation | `requestBody: 'buffered'`, MIME allowlist + 25 MB limit | `requestBody: 'streaming'`, MIME allowlist + magic-byte signature verification + SHA-256 + `nosniff` + `HEAD` | Avoids unbounded memory buffering, prevents spoofed MIME/SVG XSS, supports conditional/HEAD checks |
| Shortcut API & Linux Default | `kind: 'clear'\|'set'\|'reset'`, `desktop:linux` = `Ctrl+Shift+H` | `type: 'set'\|'reset'\|'reset-all'` (clear = `binding: null`), `desktop:linux` = `Alt+Shift+H` | Matches DSH `configuration.ts`; avoids `ShortcutRegistry.register()` throwing on reserved Linux `primary+KeyH` |
| Sidebar CSS Selector | `nav > div:not(...)` + `nav > button[aria-haspopup="menu"]` | `nav:has([data-my-desktop-entry="true"]) > :not(:has([data-my-desktop-entry="true"]))` + hide `.panelUnpin` | `PanelMoreMenu` renders a `<span>` root (`.moreAnchor`); prevents More button & unpin leaks |
| CSS Corner Shape | Unspecified | Explicit `corner-shape: superellipse(2)` on squircles and `corner-shape: round` on circles/pills | Counteracts DSH's global `corner-shape: superellipse(1.5)` |
| Drag UX | Reflow on drop / edge zone | Pure `computeDragPreview` live reflow + in-desktop Toast/Undo banner | Boutique iPadOS tactile polish and safe recovery from accidental hide/remove |
| Persistence Sync | Warm cache + 250ms debounce | Warm cache + 250ms debounce + echo guard | Prevents drag snap-back races during debounced Host Config writes |
