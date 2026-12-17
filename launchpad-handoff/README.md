# `@local/dsh-launchpad` — Agent Handoff Start-Here Guide

> **Status:** `PASS — DELIVERABLE` — final closing round (2026-12-17 late night, DSH `0.3.0-rc.4` / `0b7b58b`). Typecheck 0 errors · **117/117** unit tests · real DSH Web + Chromium E2E **92/92** checks · 0 unexpected console errors (4 expected from the deliberate widget-crash test) · 0 page errors · 0 failed requests · 28 stable-state screenshots · independent review findings fixed with regressions.
> **Git baseline:** `510635f` (initial baseline, 117 files — only `plugins/launchpad` + `launchpad-handoff`); fixes `da94d32` → `21aa75c` → `b6fbb5b` → `7d89d26` → `bc37bc3` → `0cfc74d` (E2E evidence). Working tree clean for the project scope.
> **Plugin Package:** `@local/dsh-launchpad` (`/Users/brucechen/dsh-plugins/plugins/launchpad/`)
> **Target Host:** DeepSeek Harness (`^0.3.0-rc.1`, `dsh.manifestVersion: 1`) — verified on `0.3.0-rc.4` (`0b7b58b`)
> **Host Repo Constraint:** `/Users/brucechen/Desktop/deepseek-harness/` is **strictly read-only** — zero host modifications.
> **Current web profile:** installed (link) — see `VERIFICATION_REPORT.md` §7; refresh `http://127.0.0.1:3090` (restart DSH Web only if the entry does not appear).

---

## 1. What This Project Is

`@local/dsh-launchpad` upgrades DeepSeek Harness (DSH) plugin navigation into an **iPadOS-style multi-page application desktop** delivered as a pure third-party plugin. Disabling or uninstalling the plugin cleanly restores the stock DSH sidebar and state with zero residual styles, listeners, or sessions.

Core capabilities:
1. **Non-destructive sidebar simplification** — preserves DSH branding, new session, workspace/session list, and settings while keeping only **桌面 / Launchpad** in the plugin rail.
2. **iPadOS multi-page 2D desktop** — squircle app icons, responsive 5/4/3-column grid (preserving canonical 5-col coordinates), pointer-event drag with live reflow preview, 350ms hover folder merge, frosted folder modal, inline rename, drag-out extraction, single-icon auto-dissolve, edge-drag cross-page movement, and per-icon customization.
3. **Open widget protocol** — zero-coupling `launchpad.widget` child slot + optional `launchpadWidgets` Cordis service supporting 6 grid sizes (`1x2`, `2x1`, `2x2`, `3x2`, `4x2`, `4x3`), per-widget React ErrorBoundary isolation, widget gallery drawer, and 3 built-in showcase widgets (`launchpad:clock`, `launchpad:recent-sessions`, `launchpad:workspace-pulse`).
4. **Bottom iOS Spotlight chat pill** — centered translucent pill morphing into DSH's native `conversation.content` embedded hero composer with unsent draft preservation and automatic handoff into the live session on submit.
5. **Custom shortcut with bidirectional conflict restoration** — `launchpad.open` shortcut registration, fixed-key blocking, editable-conflict confirmation modal, displaced-binding recording, and one-click restore defaults for both Launchpad and displaced commands.
6. **Local wallpaper & presets** — host HTTP API (`/api/launchpad/wallpaper`) with magic-byte validation, 25 MiB cap, atomic storage, 5 Windows fit modes (`fill`, `fit`, `stretch`, `tile`, `center`), edge color, scrim opacity, blur with edge-bleed compensation, and 3 built-in background presets (`minimal`, `glow`, `dotgrid`).

---

## 2. Handoff Document Map

Read in this order if you are a new agent picking up the project:

| File | Purpose |
|---|---|
| [`README.md`](./README.md) | **You are here.** 1-minute overview, directory map, commands, and onboarding checklist. |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | Module graph, verified DSH Host/Client APIs with exact DSH source paths, schemas, state machines, open widget protocol, composer lifecycle, and CSS isolation. |
| [`DECISIONS.md`](./DECISIONS.md) | ADR-style engineering decisions, trade-offs, and enhancements beyond `IMPLEMENTATION_PLAN.md`. |
| [`WORKLOG.md`](./WORKLOG.md) | Chronological phase-by-phase build log, DSH API quirks discovered in source, and QA bug-fix history. |
| [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md) | Ground-truth ledger of executed static checks, 117 unit tests, rc.4 real-browser E2E (92 checks), DOM/contrast audits, 28 screenshots, limitations, and web-profile install/rollback. |
| [`INDEPENDENT_REVIEW.md`](./INDEPENDENT_REVIEW.md) | Independent read-only review from 2026-12-17 evening. Findings and their resolution are tracked in `VERIFICATION_REPORT.md` §2 and `WORKLOG.md` Session 3. |
| [`NEXT_STEPS.md`](./NEXT_STEPS.md) | How to add widgets, extend gestures/settings, DSH version upgrade watchlist, and publishing checklist. |
| [`../plugins/launchpad/IMPLEMENTATION_PLAN.md`](../plugins/launchpad/IMPLEMENTATION_PLAN.md) | Original baseline specification. |
| [`../plugins/launchpad/README.md`](../plugins/launchpad/README.md) | Bilingual (ZH/EN) end-user & third-party widget SDK documentation (populated once implementation freezes). |

---

## 3. Directory Map (Verified)

```text
/Users/brucechen/dsh-plugins/
├── launchpad-handoff/                # This handoff & engineering trace folder
│   ├── README.md
│   ├── ARCHITECTURE.md
│   ├── WORKLOG.md
│   ├── DECISIONS.md
│   ├── VERIFICATION_REPORT.md
│   ├── INDEPENDENT_REVIEW.md
│   ├── NEXT_SESSION_PROMPT.md       # historical task sheet for this closing session
│   ├── run-browser-e2e.mjs          # isolated 92-check Playwright E2E (port 3299)
│   ├── screenshots/                 # 28 fresh PNG + e2e-results.json
│   └── NEXT_STEPS.md
└── plugins/launchpad/                # @local/dsh-launchpad package
    ├── IMPLEMENTATION_PLAN.md        # Original spec
    ├── README.md                     # Bilingual user + third-party widget guide
    ├── package.json                  # DSH manifestVersion: 1, exports, scripts
    ├── cordis.patch.yml              # Bundle mount patch (id: dsh-launchpad)
    ├── tsconfig.json                 # Strict TypeScript config
    ├── icon.svg                      # Plugin squircle vector icon
    ├── locale/{zh,en}.json           # Plugin manager localized metadata
    ├── scripts/build.mjs             # esbuild host (ESM) + client (ModuleLoader CJS)
    ├── src/
    │   ├── shared/                   # Pure zero-DOM/zero-fs engines + frozen types
    │   ├── host/                     # Config schema + /api/launchpad/wallpaper service
    │   └── client/                   # Sidebar, discovery, store, desktop, widgets, composer, shortcuts, settings
    ├── dist/                         # Built output (host.js, client.js)
    ├── runtime/                      # Git-ignored runtime wallpaper storage
    └── tests/                        # node --test automated suites
```

**Verified inventory:** `src/` ~21.5k lines (TS/TSX/CSS), `tests/` 14 `node --test` files (117 tests), `dist/` rebuilt (host.js 24,651 B · client.js 535,307 B), `runtime/` git-ignored and empty after E2E. Additional final-round modules: `shared/workspace-name.ts`, `client/shortcuts/shortcut-transaction.ts`, `client/composer/composer-popover.ts`, `client/desktop/click-suppression.ts`, `client/desktop/folder-child-index.ts`.

---

## 4. Exact Verified Commands

Run inside `/Users/brucechen/dsh-plugins/plugins/launchpad/`:

```bash
# Build dist/host.js + dist/client.js, typecheck (strict), and run all 117 unit tests
pnpm run build && pnpm run typecheck && pnpm run test
```

Install / uninstall against a live DSH Web profile (run from `/Users/brucechen/Desktop/deepseek-harness/`):

```bash
# Install local plugin
node --import tsx/esm apps/cli/src/bin.ts plugin --profile web add /Users/brucechen/dsh-plugins/plugins/launchpad

# Launch DSH Web server
node --import tsx/esm apps/cli/src/bin.ts --profile web --patch apps/web/tests/pin-browse-picker.overlay.yml --port 3199 --no-open

# Remove plugin cleanly
node --import tsx/esm apps/cli/src/bin.ts plugin --profile web remove @local/dsh-launchpad
```

Run automated real-browser Playwright E2E + screenshot capture against an isolated DSH Web instance on port 3299 (currently 92 checks; 0 unexpected console/page errors, 4 expected crash-test console errors, 0 failed requests; `shot()` waits document animations + 450 ms before capture):

```bash
node /Users/brucechen/dsh-plugins/launchpad-handoff/run-browser-e2e.mjs
```

---

## 5. New-Agent Quick-Start Checklist

1. Check [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md) to confirm the last verified build/test baseline.
2. Check [`ARCHITECTURE.md`](./ARCHITECTURE.md) before modifying any DSH API binding, Cordis slot, or sidebar CSS rule.
3. Never edit `/Users/brucechen/Desktop/deepseek-harness/` — inspect it read-only to verify host APIs.
4. Run `pnpm run typecheck && pnpm run build && pnpm run test` inside `/Users/brucechen/dsh-plugins/plugins/launchpad/` before and after any code change.
5. Check [`NEXT_STEPS.md`](./NEXT_STEPS.md) for DSH upgrade watchlist items and widget extension patterns.
6. The live web profile is link-installed; the 3090 process was not restarted by the closing session (refresh the page; restart DSH Web only if the desktop entry does not appear).
