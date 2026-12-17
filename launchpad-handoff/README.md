# `@local/dsh-launchpad` — Agent Handoff Start-Here Guide

> **Status:** `PASS — DELIVERABLE` (Typecheck 0 errors; 58/58 unit tests; real DSH Web + Chromium E2E 71/71 checks with 0 console/page errors and 0 failed requests; independent code and UI/UX reviews completed and substantive findings fixed)
> **Plugin Package:** `@local/dsh-launchpad` (`/Users/brucechen/dsh-plugins/plugins/launchpad/`)
> **Target Host:** DeepSeek Harness (`^0.3.0-rc.1`, `dsh.manifestVersion: 1`)
> **Host Repo Constraint:** `/Users/brucechen/Desktop/deepseek-harness/` is **strictly read-only** — zero host modifications.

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
| [`VERIFICATION_REPORT.md`](./VERIFICATION_REPORT.md) | Ground-truth ledger of executed static checks, 58 unit tests, real-browser E2E (71 checks), DOM/contrast audits, screenshots, and review follow-ups. |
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

*(Exact file inventory and verified entry points will be locked here once Phase 2 & QA complete.)*

---

## 4. Exact Verified Commands

Run inside `/Users/brucechen/dsh-plugins/plugins/launchpad/`:

```bash
# Build dist/host.js + dist/client.js, typecheck (strict), and run all 58 unit tests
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

Run automated real-browser Playwright E2E + screenshot capture against an isolated DSH Web instance (currently 71 checks; 0 console/page errors; 0 failed requests):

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
