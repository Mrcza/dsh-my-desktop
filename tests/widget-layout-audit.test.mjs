/**
 * Automated Widget Layout Audit Regression Suite (`tests/widget-layout-audit.test.mjs`).
 *
 * Verifies all 37 audit items (`G-01`~`G-04`, `CLK-01`~`CLK-07`, `DS-01`~`DS-09`,
 * `WP-01`~`WP-05`, `RS-01`~`RS-06`, `PA-01`~`PA-05`, `A-01`) from
 * `docs/WIDGET_LAYOUT_AUDIT_REPORT.md`:
 *   1. Preview-to-desktop 1:1 geometry parity (`G-01`)
 *   2. Container-query (`widget-card`, `lp-widget`) & height-budget contracts (`G-02`)
 *   3. Unified `⋯` more-button clearance & zero permanent right dead space (`G-03`)
 *   4. Narrow `1x2` & compact `2x1` crash/missing fallback cards (`G-04`)
 *   5. Clock, DeepSeek Balance, Workspace Pulse, Recent Sessions, Pending Approvals,
 *      and desktop icon label (`A-01`) CSS/TSX/i18n invariants
 *   6. Real Headless Chromium/Chrome rendered DOM bounding-box, overflow, clipping,
 *      and hover-overlap verification across desktop pixel matrices when a local
 *      Chrome/Chromium binary is available.
 */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

import {
  DESKTOP_CANONICAL_GRID_METRICS,
  WIDGET_PREVIEW_NATURAL_DIMENSIONS,
  computeDesktopWidgetBox,
  computeWidgetPreviewGeometry,
} from '../src/client/widgets/widget-helpers.ts'
import {
  formatPricingCountdown,
  formatPricingCountdownCompact,
} from '../src/shared/deepseek-pricing.ts'
import { EN_DICTIONARY, ZH_DICTIONARY } from '../src/client/i18n/dictionaries.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

const read = (relPath) => readFileSync(resolve(ROOT, relPath), 'utf8')

const tokensCss = read('src/client/styles/tokens.css')
const desktopCss = read('src/client/styles/desktop.css')
const widgetsCss = read('src/client/styles/widgets.css')
const widgetCardTsx = read('src/client/widgets/WidgetCard.tsx')
const errorBoundaryTsx = read('src/client/widgets/WidgetErrorBoundary.tsx')
const galleryDrawerTsx = read('src/client/widgets/WidgetGalleryDrawer.tsx')
const clockTsx = read('src/client/widgets/ClockWidget.tsx')
const deepseekTsx = read('src/client/widgets/DeepSeekBalanceWidget.tsx')
const pulseTsx = read('src/client/widgets/WorkspacePulseWidget.tsx')
const recentTsx = read('src/client/widgets/RecentSessionsWidget.tsx')
const approvalsTsx = read('src/client/widgets/PendingApprovalsWidget.tsx')

function cssBlock(css, selectorRegex) {
  const match = css.match(new RegExp(`${selectorRegex}\\s*\\{([^}]*)\\}`, 'u'))
  return match?.[1] ?? ''
}

// ============================================================================
// 1. Global Systemic Remediation (G-01 ~ G-04, A-01)
// ============================================================================

test('G-01: WIDGET_PREVIEW_NATURAL_DIMENSIONS matches canonical 6-col desktop geometry 1:1', () => {
  const expected = {
    '1x2': { width: 68, height: 218 },
    '2x1': { width: 212, height: 84 },
    '2x2': { width: 212, height: 218 },
    '3x2': { width: 356, height: 218 },
    '4x2': { width: 500, height: 218 },
    '4x3': { width: 500, height: 352 },
  }

  for (const [size, dims] of Object.entries(expected)) {
    assert.deepEqual(
      computeDesktopWidgetBox(DESKTOP_CANONICAL_GRID_METRICS, size),
      dims,
      `computeDesktopWidgetBox(canonical, ${size}) must match audit matrix`,
    )
    assert.deepEqual(
      WIDGET_PREVIEW_NATURAL_DIMENSIONS[size],
      dims,
      `WIDGET_PREVIEW_NATURAL_DIMENSIONS[${size}] must match 6-col desktop 1:1`,
    )
    const geom = computeWidgetPreviewGeometry(size, 352, 168)
    assert.equal(geom.naturalWidth, dims.width)
    assert.equal(geom.naturalHeight, dims.height)
    assert.ok(geom.scale > 0 && geom.scale <= 1)
  }

  // Both WidgetCard and WidgetGalleryDrawer expose data-widget-cols/rows for container parity
  assert.match(widgetCardTsx, /data-widget-cols=\{cols\}/u)
  assert.match(widgetCardTsx, /data-widget-rows=\{rows\}/u)
  assert.match(galleryDrawerTsx, /data-widget-cols=\{geom\.cols\}/u)
  assert.match(galleryDrawerTsx, /data-widget-rows=\{geom\.rows\}/u)
})

test('G-02: Widget cards enable container-type: size on both widget-card and lp-widget', () => {
  const cardBlock = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-widget-card')
  assert.match(cardBlock, /container-type:\s*size;/u)
  assert.match(cardBlock, /container-name:\s*widget-card;/u)

  const innerBlock = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-widget-inner')
  assert.match(innerBlock, /container-type:\s*size;/u)
  assert.match(innerBlock, /container-name:\s*lp-widget;/u)

  // QHD/4K breathing rhythm must require both width AND height >= 230px so 2-row cards never bloat
  assert.match(
    widgetsCss,
    /@container lp-widget \(min-width:\s*230px\) and \(min-height:\s*230px\)/u,
  )
})

test('G-03: Unified ⋯ more-button clearance removes permanent dead space across all built-in widgets', () => {
  // Tokens define unified clearance values
  assert.match(tokensCss, /--lp-more-clearance:\s*26px;/u)
  assert.match(tokensCss, /--lp-more-clearance-compact:\s*22px;/u)

  // Adaptive ⋯ geometry for 1x2 (top-center pill), 2x1 (compact top-right pill), and tight 2x2
  assert.match(widgetsCss, /\.dsh-lp-widget-card\[data-widget-size='1x2'\] \.dsh-lp-widget-more-btn/u)
  assert.match(widgetsCss, /\.dsh-lp-widget-card\[data-widget-size='2x1'\] \.dsh-lp-widget-more-btn/u)
  assert.match(widgetsCss, /\.dsh-lp-more-safe\s*\{/u)
  assert.match(widgetsCss, /\.dsh-lp-more-fade\s*\{/u)

  // Zero permanent large padding-right dead-space at rest across Clock, DeepSeek, and Pulse
  const clockHeader = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-clock-header')
  assert.doesNotMatch(clockHeader, /padding-right:\s*(?:2\d|3\d|4\d)px/u)

  const dsHead = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek-head')
  assert.doesNotMatch(dsHead, /padding-right:\s*(?:2\d|3\d|4\d)px/u)

  const ds2x1 = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek--2x1')
  assert.doesNotMatch(ds2x1, /padding:\s*\d+px\s+(?:3\d|4\d)px/u)

  const pulse2x1 = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-pulse--2x1')
  assert.doesNotMatch(pulse2x1, /padding:\s*\d+px\s+(?:3\d|4\d)px/u)
})

test('G-04: Crash and missing fallbacks handle 1x2 narrow and 2x1 compact without wrap or overflow', () => {
  assert.match(widgetCardTsx, /const isNarrowFallback = cols <= 1 \|\| item\.size === '1x2'/u)
  assert.match(widgetCardTsx, /narrow=\{isNarrowFallback\}/u)
  assert.match(errorBoundaryTsx, /narrow\?: boolean/u)
  assert.match(errorBoundaryTsx, /is-narrow/u)
  // Compact & narrow cap action buttons to at most 2
  assert.match(errorBoundaryTsx, /\(\(!compact && !narrow\) \|\| !onRetry\)/u)

  // 2x1 fallback title must NOT cancel white-space: nowrap with text-wrap: unset
  const compactTitleBlock = cssBlock(
    widgetsCss,
    '\\.dsh-lp-widget-fallback\\.is-compact \\.dsh-lp-widget-fallback-title,\\s*\\.dsh-lp-widget-card\\[data-widget-size=\'2x1\'\\] \\.dsh-lp-widget-fallback-title',
  )
  assert.match(compactTitleBlock, /white-space:\s*nowrap;/u)
  assert.doesNotMatch(compactTitleBlock, /text-wrap:\s*unset;/u)

  // 1x2 narrow fallback rules + shared compact data-error truncation exist
  assert.match(widgetsCss, /\.dsh-lp-widget-fallback\.is-narrow\b/u)
  assert.match(widgetsCss, /@container lp-widget \(max-width:\s*110px\)/u)
  assert.match(
    widgetsCss,
    /\.dsh-lp-widget-data-error\.is-compact \.dsh-lp-widget-data-error-text\s*\{[^}]*text-overflow:\s*ellipsis;/u,
  )
})

test('A-01: Desktop app icon label uses balanced wrapping to avoid single-char orphan lines', () => {
  const labelBlock = cssBlock(desktopCss, '(?:^|\\n)\\.dsh-lp-tile-label')
  assert.match(labelBlock, /text-wrap:\s*balance;/u)
  assert.match(labelBlock, /overflow-wrap:\s*break-word;/u)
})

// ============================================================================
// 2. Clock Widget (CLK-01 ~ CLK-07)
// ============================================================================

test('CLK-01 ~ CLK-07: Clock widget responsive sizing, dial height clamp, and unified hover clearance', () => {
  // CLK-01: 1x2 digital scales digits via container query units & uses compact weekdayShort/dateShort
  assert.match(widgetsCss, /clamp\([^)]*cqi[^)]*\)/u)
  assert.match(clockTsx, /weekdayShort/u)
  assert.match(clockTsx, /dateShort/u)

  // CLK-02: 1x2 digital & analog fade top period badge via .dsh-lp-more-fade
  assert.match(clockTsx, /dsh-lp-clock-badge dsh-lp-more-fade/u)

  // CLK-03: 1x2 analog uses compact crisp dial (hour-only ticks & cardinal numerals)
  assert.match(clockTsx, /DIAL_NUMERALS_CARDINAL/u)
  assert.match(clockTsx, /compact \? DIAL_TICKS\.filter\(\(tick\) => tick\.isHour\) : DIAL_TICKS/u)

  // CLK-04: 2x1 analog dial scales dynamically against container height (cqh)
  const stripDial = cssBlock(widgetsCss, '\\.dsh-lp-analog-frame\\.is-strip')
  assert.match(stripDial, /cqh/u)

  // CLK-05 & CLK-06: Both 2x1 digital & analog use .dsh-lp-more-safe on greeting row (no hover padding-right: 42px crush)
  assert.match(clockTsx, /dsh-lp-clock-greeting-row dsh-lp-more-safe/u)
  assert.doesNotMatch(widgetsCss, /padding-right:\s*42px;/u)
  assert.doesNotMatch(widgetsCss, /\[data-compact='true'\]\s+\.dsh-lp-clock--2x1/u)

  // CLK-07: 2x2 digital fades seconds via .dsh-lp-more-fade without permanent header right padding
  assert.match(clockTsx, /dsh-lp-clock-seconds dsh-lp-more-fade/u)
})

// ============================================================================
// 3. DeepSeek Balance Widget (DS-01 ~ DS-09)
// ============================================================================

test('DS-01 ~ DS-09: DeepSeek compact countdowns, i18n keys, container queries, and zero clipping', () => {
  // Compact countdown helper outputs concise strings while preserving full formatPricingCountdown
  assert.equal(formatPricingCountdown(2 * 3600_000 + 22 * 60_000, true), '2小时 22分')
  assert.equal(formatPricingCountdownCompact(2 * 3600_000 + 22 * 60_000, true), '2时22分')
  assert.equal(formatPricingCountdownCompact(2 * 3600_000 + 22 * 60_000, false), '2h22m')
  assert.equal(formatPricingCountdownCompact(26 * 3600_000, true), '1天2时')
  assert.equal(formatPricingCountdownCompact(26 * 3600_000, false), '1d2h')
  assert.equal(formatPricingCountdownCompact(45_000, false), '45s')

  // Required zh/en compact i18n keys exist and stay paired
  const dsKeys = [
    'widget.deepseek.spentShort',
    'widget.deepseek.noKeyShort',
    'widget.deepseek.invalidKeyShort',
    'widget.deepseek.loadErrorShort',
    'widget.deepseek.peakShort',
    'widget.deepseek.offPeakShort',
    'widget.deepseek.nextOffPeakShort',
    'widget.deepseek.nextPeakShort',
  ]
  for (const key of dsKeys) {
    assert.ok(ZH_DICTIONARY[key], `Missing ZH key: ${key}`)
    assert.ok(EN_DICTIONARY[key], `Missing EN key: ${key}`)
  }

  // DS-01 & DS-02: 2x1 2-row strip with .dsh-lp-more-safe on top row and inline retry button
  assert.match(deepseekTsx, /dsh-lp-deepseek-strip-top dsh-lp-more-safe/u)
  assert.match(deepseekTsx, /dsh-lp-deepseek-strip-retry/u)
  const errInline = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek-error-inline')
  assert.match(errInline, /white-space:\s*nowrap;/u)
  assert.match(errInline, /text-overflow:\s*ellipsis;/u)

  // DS-03: Countdown has min-width: 0 + ellipsis
  const countdownBlock = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek-countdown')
  assert.match(countdownBlock, /min-width:\s*0;/u)
  assert.match(countdownBlock, /overflow:\s*hidden;/u)
  assert.match(countdownBlock, /text-overflow:\s*ellipsis;/u)

  // DS-04: Header uses .dsh-lp-more-safe
  assert.match(deepseekTsx, /dsh-lp-deepseek-head dsh-lp-more-safe/u)

  // DS-05: Setup copy uses text-wrap: balance
  const setupDesc = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek-setup-desc')
  assert.match(setupDesc, /text-wrap:\s*balance;/u)

  // DS-06, DS-07, DS-08, DS-09: Responsive hero balance clamp & spend-row gap
  const heroVal = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek-hero-val')
  assert.match(heroVal, /clamp\([^)]*cqi[^)]*\)/u)
  const spendRow = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-deepseek-spend-row')
  assert.match(spendRow, /gap:\s*\d+px;/u)
})

// ============================================================================
// 4. Workspace Pulse (WP-01 ~ WP-05), Recent Sessions (RS-01 ~ RS-06),
//    Pending Approvals (PA-01 ~ PA-05)
// ============================================================================

test('WP-01 ~ WP-05: Workspace Pulse non-wrapping pills, symmetric 2x1, inline launchError, and 4x3 grid cap', () => {
  // WP-01 & WP-03: Pills default to single-row flex-wrap: nowrap (never slices row 2 in 2x2/3x2/4x2)
  const pillsBlock = cssBlock(widgetsCss, '(?:^|\\n)\\.dsh-lp-pulse-pills')
  assert.match(pillsBlock, /flex-wrap:\s*nowrap;/u)
  assert.match(pillsBlock, /overflow:\s*hidden;/u)

  // WP-03: launchError replaces pills slot instead of stacking vertically on top of them
  assert.match(pulseTsx, /\{launchError \?\s*\(/u)

  // WP-02: Symmetric 2x1 padding (no 48px right dead space) + icon-capable strip CTA
  assert.match(pulseTsx, /dsh-lp-pulse-strip-cta/u)
  assert.match(pulseTsx, /dsh-lp-pulse-head-cta/u)

  // WP-04: 3x2 4-col KPI cell compact tier preserves horizontal padding in short-height queries
  assert.match(widgetsCss, /@container lp-widget \(min-width:\s*280px\) and \(max-width:\s*358px\)/u)

  // WP-05: 4x3 dashboard caps workspace pills in strict 3-col grid
  assert.match(
    widgetsCss,
    /\.dsh-lp-pulse--dashboard \.dsh-lp-pulse-pills\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/u,
  )
})

test('RS-01 ~ RS-06 & PA-01 ~ PA-05: Height-budgeted item limits, 2-col 3x2 grid, and compact badges', () => {
  // RS-01, RS-03, RS-04, RS-05: 2x1 -> 1 row, 2x2 -> 3 rows, 3x2/4x2 -> 2-col 6 rows
  assert.match(recentTsx, /if \(rows <= 1\) return 1/u)
  assert.match(recentTsx, /if \(cols >= 3\) return 6/u)
  assert.match(recentTsx, /const isTwoColumn = cols >= 3 && rows >= 2/u)
  // RS-01: 2x1 skeleton renders 1 bar (not 2)
  assert.match(recentTsx, /\{!isCompact && <div className="dsh-lp-skeleton-bar" \/>\}/u)
  // RS-02: 2x1 empty title uses nowrap + ellipsis
  const rsEmptyTitle = cssBlock(
    widgetsCss,
    '\\.dsh-lp-recent\\.is-compact \\.dsh-lp-recent-empty-title',
  )
  assert.match(rsEmptyTitle, /white-space:\s*nowrap;/u)
  assert.match(rsEmptyTitle, /text-overflow:\s*ellipsis;/u)

  // PA-01, PA-02, PA-03, PA-04: 2x1 -> 1 row, 2x2 -> 3 rows, 3x2/4x2 -> 2-col 6 rows
  assert.match(approvalsTsx, /if \(rows <= 1\) return 1/u)
  assert.match(approvalsTsx, /if \(cols >= 3\) return 6/u)
  assert.match(approvalsTsx, /const isTwoColumn = cols >= 3 && rows >= 2/u)
  // PA-01 & PA-02: Separate icon/label spans for compact badge + short count badge
  assert.match(approvalsTsx, /dsh-lp-approval-badge-label/u)
  assert.match(approvalsTsx, /dsh-lp-approvals-count-short/u)
  // PA-05: 2x1 empty title uses nowrap + ellipsis
  const paEmptyTitle = cssBlock(
    widgetsCss,
    '\\.dsh-lp-approvals\\.is-compact \\.dsh-lp-approvals-empty-title',
  )
  assert.match(paEmptyTitle, /white-space:\s*nowrap;/u)
  assert.match(paEmptyTitle, /text-overflow:\s*ellipsis;/u)
})

// ============================================================================
// 5. Real Headless Chromium/Chrome DOM Bounding-Box, Overflow & Hover Audit
// ============================================================================

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean)

const LOCAL_CHROME = CHROME_CANDIDATES.find((p) => existsSync(p))

const MINI_REACT_SHIM = `
export const Fragment = Symbol.for('react.fragment');
const SVG_NS = 'http://www.w3.org/2000/svg';
const SVG_TAGS = new Set(['svg','g','path','circle','rect','line','polygon','polyline','ellipse','text','tspan','defs','clipPath','linearGradient','radialGradient','stop','use','symbol','mask']);
export function createElement(type, props, ...children) {
  const flat = [];
  const push = (c) => { if (c === null || c === undefined || typeof c === 'boolean') return; if (Array.isArray(c)) { for (const x of c) push(x); return; } flat.push(c); };
  push(children);
  const nextProps = props ? { ...props } : {};
  if (flat.length === 1) nextProps.children = flat[0]; else if (flat.length > 1) nextProps.children = flat;
  return { $$typeof: Symbol.for('react.element'), type, props: nextProps };
}
export const jsx = (type, props) => ({ $$typeof: Symbol.for('react.element'), type, props: props || {} });
export const jsxs = jsx;
export const jsxDEV = jsx;
export const memo = (comp) => ({ $$typeof: Symbol.for('react.memo'), type: comp });
export const forwardRef = (render) => ({ $$typeof: Symbol.for('react.forward_ref'), render });
export class Component { constructor(p) { this.props = p; this.state = {}; } setState(u) { this.state = { ...this.state, ...(typeof u === 'function' ? u(this.state, this.props) : u) }; } render() { return null; } }
let activeRoot = null, activeState = null, hookIdx = 0;
export function useState(init) {
  const idx = hookIdx++, st = activeState, rt = activeRoot;
  if (!(idx in st.hooks)) st.hooks[idx] = typeof init === 'function' ? init() : init;
  return [st.hooks[idx], (v) => { const n = typeof v === 'function' ? v(st.hooks[idx]) : v; if (!Object.is(n, st.hooks[idx])) { st.hooks[idx] = n; rt?.scheduleRender(); } }];
}
export function useRef(init) { const idx = hookIdx++, st = activeState; if (!(idx in st.hooks)) st.hooks[idx] = { current: init }; return st.hooks[idx]; }
export const useMemo = (fn) => fn();
export const useCallback = (fn) => fn;
export const useId = () => 'id-' + (hookIdx++);
export const useSyncExternalStore = (_s, getSnap) => getSnap();
export function useEffect(fn, deps) {
  const idx = hookIdx++, st = activeState, prev = st.effects[idx];
  const changed = !prev || !deps || !prev.deps || deps.length !== prev.deps.length || deps.some((d, i) => !Object.is(d, prev.deps[i]));
  if (changed && activeRoot) activeRoot.pendingEffects.push(() => { if (prev?.cleanup) try { prev.cleanup(); } catch {} st.effects[idx] = { deps, cleanup: fn() }; });
}
export const useLayoutEffect = useEffect;
export const createContext = (d) => ({ _currentValue: d, Provider: ({ children }) => children });
export const useContext = (c) => c._currentValue;
function applyProps(el, props, isSvg) {
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'children' || k === 'key' || k === 'ref' || v === undefined || v === null) continue;
    if (k.startsWith('on') && typeof v === 'function') { el.addEventListener(k.slice(2).toLowerCase(), v); continue; }
    if (k === 'className') { if (isSvg) el.setAttribute('class', String(v)); else el.className = String(v); continue; }
    if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sv === undefined || sv === null) continue;
        if (sk.startsWith('--')) el.style.setProperty(sk, String(sv));
        else el.style[sk] = typeof sv === 'number' && !['opacity','zIndex','fontWeight','lineHeight','flex','flexGrow','flexShrink','order'].includes(sk) ? sv + 'px' : String(sv);
      }
      continue;
    }
    if (k === 'disabled') { if (v) el.setAttribute('disabled', ''); continue; }
    if (typeof v === 'boolean') { if (k.startsWith('aria-') || k.startsWith('data-')) el.setAttribute(k, String(v)); else if (v) el.setAttribute(k, ''); continue; }
    const attr = isSvg ? (k === 'viewBox' || k === 'preserveAspectRatio' ? k : k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())) : (k === 'tabIndex' ? 'tabindex' : k === 'htmlFor' ? 'for' : k);
    el.setAttribute(attr, String(v));
  }
}
function renderNode(vnode, parentIsSvg, path, root) {
  if (vnode === null || vnode === undefined || typeof vnode === 'boolean') return document.createTextNode('');
  if (typeof vnode === 'string' || typeof vnode === 'number') return document.createTextNode(String(vnode));
  if (Array.isArray(vnode)) { const f = document.createDocumentFragment(); for (let i = 0; i < vnode.length; i++) f.appendChild(renderNode(vnode[i], parentIsSvg, path + '.' + i, root)); return f; }
  const { type, props } = vnode;
  if (type === Fragment) { const f = document.createDocumentFragment(); if (props?.children !== undefined) f.appendChild(renderNode(props.children, parentIsSvg, path + '.f', root)); return f; }
  if (type && typeof type === 'object' && type.$$typeof === Symbol.for('react.memo')) return renderNode({ type: type.type, props }, parentIsSvg, path, root);
  if (typeof type === 'function') {
    const key = path + ':' + (type.name || 'fn');
    let st = root.states.get(key);
    if (!st) { st = { hooks: [], effects: [] }; root.states.set(key, st); }
    const pr = activeRoot, ps = activeState, pi = hookIdx;
    activeRoot = root; activeState = st; hookIdx = 0;
    const out = type(props || {});
    activeRoot = pr; activeState = ps; hookIdx = pi;
    return renderNode(out, parentIsSvg, path + '.r', root);
  }
  if (typeof type === 'string') {
    const isSvg = parentIsSvg || type === 'svg' || SVG_TAGS.has(type);
    const el = isSvg ? document.createElementNS(SVG_NS, type) : document.createElement(type);
    applyProps(el, props, isSvg);
    if (props?.children !== undefined) el.appendChild(renderNode(props.children, isSvg, path + '.' + type, root));
    return el;
  }
  return document.createTextNode('');
}
export function mountStateful(vnode, container) {
  let scheduled = false;
  const root = {
    states: new Map(), pendingEffects: [],
    renderNow() {
      scheduled = false; root.pendingEffects = [];
      container.replaceChildren(renderNode(vnode, false, '0', root));
      for (const eff of root.pendingEffects.splice(0)) eff();
    },
    scheduleRender() { if (!scheduled) { scheduled = true; Promise.resolve().then(() => root.renderNow()); } },
  };
  root.renderNow();
  return root;
}
export default { Fragment, createElement, memo, forwardRef, Component, useState, useRef, useMemo, useCallback, useEffect, useLayoutEffect, useId, useSyncExternalStore, createContext, useContext };
`

async function runChromeDomAudit() {
  const entry = `
import React, { mountStateful } from 'react';
import { ClockWidget } from './src/client/widgets/ClockWidget.tsx';
import { DeepSeekBalanceWidget } from './src/client/widgets/DeepSeekBalanceWidget.tsx';
import { WorkspacePulseWidget } from './src/client/widgets/WorkspacePulseWidget.tsx';
import { RecentSessionsWidget } from './src/client/widgets/RecentSessionsWidget.tsx';
import { PendingApprovalsWidget } from './src/client/widgets/PendingApprovalsWidget.tsx';
import { WidgetCrashFallback } from './src/client/widgets/WidgetErrorBoundary.tsx';
import { EN_DICTIONARY, ZH_DICTIONARY } from './src/client/i18n/dictionaries.ts';

const NOW = Date.UTC(2026, 11, 28, 1, 38, 45);
const RealDate = Date;
class MockDate extends RealDate {
  constructor(...args) { if (args.length === 0) super(NOW); else super(...args); }
  static now() { return NOW; }
}
window.Date = MockDate;
window.setInterval = () => 0;
window.setTimeout = () => 0;

function makeLocale(lang) {
  const dict = lang === 'zh' ? ZH_DICTIONARY : EN_DICTIONARY;
  return {
    getSnapshot: () => ({ active: lang === 'zh' ? 'zh-CN' : 'en-US', locales: [], revision: 1 }),
    subscribe: () => () => {},
    bind: () => (k, p) => { let r = dict[k] ?? k; if (p) for (const [a, b] of Object.entries(p)) r = r.replaceAll('{' + a + '}', String(b)); return r; },
  };
}
function makeT(lang) {
  const dict = lang === 'zh' ? ZH_DICTIONARY : EN_DICTIONARY;
  return (k, p) => { let r = dict[k] ?? k; if (p) for (const [a, b] of Object.entries(p)) r = r.replaceAll('{' + a + '}', String(b)); return r; };
}

const MODES = {
  'compact':       { '1x2': [58,184], '2x1': [176,70], '2x2': [176,184], '3x2': [294,184], '4x2': [412,184], '4x3': [412,298] },
  'compact-large': { '1x2': [68,172], '2x1': [186,70], '2x2': [186,172], '3x2': [304,172], '4x2': [422,172], '4x3': [422,274] },
  '8col':          { '1x2': [64,200], '2x1': [194,76], '2x2': [194,200], '3x2': [324,200], '4x2': [454,200], '4x3': [454,324] },
  '6col':          { '1x2': [68,218], '2x1': [212,84], '2x2': [212,218], '3x2': [356,218], '4x2': [500,218], '4x3': [500,352] },
  '1440':          { '1x2': [66,212], '2x1': [204,84], '2x2': [204,212], '3x2': [342,212], '4x2': [480,212], '4x3': [480,340] },
  '2560':          { '1x2': [76,248], '2x1': [238,96], '2x2': [238,248], '3x2': [400,248], '4x2': [562,248], '4x3': [562,400] },
};
const SPANS = { '1x2': [1,2], '2x1': [2,1], '2x2': [2,2], '3x2': [3,2], '4x2': [4,2], '4x3': [4,3] };

const WS = {
  phase: 'ready', state: 'ready', archivedSessionIds: [], pinnedSessionIds: [],
  items: [
    { workspaceId: 'w1', title: 'dsh-my-desktop', path: '/a/dsh-my-desktop', sessionIds: ['s1','s2'], updatedAt: '2026-12-28T01:55:00Z', createdAt: '2026-12-01T00:00:00Z' },
    { workspaceId: 'w2', title: '生活助手开发', path: '/a/life', sessionIds: ['s3','s4'], updatedAt: '2026-12-28T01:50:00Z', createdAt: '2026-12-01T00:00:00Z' },
    { workspaceId: 'w3', title: 'DeepSeek Core', path: '/a/core', sessionIds: ['s5'], updatedAt: '2026-12-28T01:45:00Z', createdAt: '2026-12-01T00:00:00Z' },
    { workspaceId: 'w4', title: '移动端基础设施重构项目', path: '/a/mob', sessionIds: ['s6'], updatedAt: '2026-12-28T01:40:00Z', createdAt: '2026-12-01T00:00:00Z' },
    { workspaceId: 'w5', title: 'Telemetry', path: '/a/tel', sessionIds: [], updatedAt: '2026-12-28T01:35:00Z', createdAt: '2026-12-01T00:00:00Z' },
    { workspaceId: 'w6', title: '数据管线与调度中心', path: '/a/pipe', sessionIds: [], updatedAt: '2026-12-28T01:30:00Z', createdAt: '2026-12-01T00:00:00Z' },
  ],
};
const SESS = {
  phase: 'ready', state: 'ready', ids: ['s1','s2','s3','s4','s5','s6'],
  byId: {
    s1: { id: 's1', title: '修复所有内置小组件在不同网格密度下的裁切与遮挡问题', running: true, updatedAt: NOW - 120_000, cwd: '/a/dsh-my-desktop' },
    s2: { id: 's2', title: 'Refactor adaptive split-zone drag engine and touch tests', running: true, updatedAt: NOW - 600_000, cwd: '/a/dsh-my-desktop' },
    s3: { id: 's3', title: '审核数据库迁移脚本与回滚预案', running: false, updatedAt: NOW - 1800_000, cwd: '/a/life' },
    s4: { id: 's4', title: 'Configure production CI/CD secrets and deployment', running: false, updatedAt: NOW - 3600_000, cwd: '/a/life' },
    s5: { id: 's5', title: '排查 Mac 端毛玻璃渲染性能波动', running: false, updatedAt: NOW - 7200_000, cwd: '/a/core' },
    s6: { id: 's6', title: 'Audit third-party widget sandbox permissions', running: false, updatedAt: NOW - 14400_000, cwd: '/a/mob' },
  },
};
const STATUS = new Map(['s1','s2','s3','s4','s5','s6'].map((id) => [id, { pendingInteraction: { kind: 'approval', toolName: 'bash' } }]));
const HOOKS = { useSessions: (s) => s(SESS), useWorkspaces: (s) => s(WS), useSessionStatus: (s) => s(STATUS) };
const EMPTY_HOOKS = {
  useSessions: (s) => s({ phase: 'ready', state: 'ready', ids: [], byId: {} }),
  useWorkspaces: (s) => s({ phase: 'ready', state: 'ready', items: [], archivedSessionIds: [], pinnedSessionIds: [] }),
  useSessionStatus: (s) => s(new Map()),
};
const ERR_HOOKS = {
  useSessions: (s) => s({ phase: 'error', state: 'error', error: new Error('fail'), ids: [], byId: {} }),
  useWorkspaces: (s) => s({ phase: 'error', state: 'error', error: new Error('fail'), items: [], archivedSessionIds: [], pinnedSessionIds: [] }),
  useSessionStatus: (s) => s(new Map()),
};

let dsScenario = 'high';
const DS_SNAPS = {
  high: { ok: true, configured: true, source: 'dsh-credentials', isAvailable: true, currency: 'CNY', totalBalance: '12345.67', grantedBalance: '10.00', toppedUpBalance: '12335.67', balances: [{ currency: 'CNY', totalBalance: '12345.67', grantedBalance: '10.00', toppedUpBalance: '12335.67' }], spentToday: '24.85', topUpToday: '50.00', baselineBalance: '12320.52', todayDate: '2026-12-28' },
  noKey: { ok: false, configured: false, source: 'none', errorCode: 'no_key', currency: null, totalBalance: null, grantedBalance: null, toppedUpBalance: null, balances: [], spentToday: null, topUpToday: null, baselineBalance: null, todayDate: '2026-12-28' },
};
window.fetch = async () => new Response(JSON.stringify(DS_SNAPS[dsScenario]), { status: 200, headers: { 'Content-Type': 'application/json' } });

const CASES = [];
const mount = document.getElementById('mount');
function add(id, kind, size, mode, lang, child) {
  const [w, h] = MODES[mode][size];
  const [cols, rows] = SPANS[size];
  CASES.push({ id, kind, size, mode, lang, w, h });
  const wrap = document.createElement('div');
  wrap.className = 'dsh-lp-root';
  wrap.style.cssText = 'position:relative;width:' + w + 'px;height:' + h + 'px;display:inline-block;margin:4px;vertical-align:top;';
  mount.appendChild(wrap);
  const vnode = React.createElement('div', { id, className: 'dsh-lp-widget-card', 'data-widget-size': size, 'data-widget-cols': cols, 'data-widget-rows': rows, 'data-color-scheme': 'light' },
    React.createElement('button', { type: 'button', className: 'dsh-lp-widget-more-btn', 'aria-label': 'More' },
      React.createElement('svg', { viewBox: '0 0 16 16', width: 14, height: 14, fill: 'currentColor' },
        React.createElement('circle', { cx: '3.2', cy: '8', r: '1.35' }),
        React.createElement('circle', { cx: '8', cy: '8', r: '1.35' }),
        React.createElement('circle', { cx: '12.8', cy: '8', r: '1.35' }),
      )
    ),
    React.createElement('div', { className: 'dsh-lp-widget-inner' }, child)
  );
  mountStateful(vnode, wrap);
}

async function setup() {
  for (const mode of ['compact', 'compact-large', '8col', '6col', '1440', '2560']) {
    for (const lang of ['zh', 'en']) {
      const loc = makeLocale(lang);
      const t = makeT(lang);
      for (const size of ['1x2', '2x1', '2x2']) {
        const [cols, rows] = SPANS[size];
        for (const st of ['digital', 'analog']) {
          add('clk-' + size + '-' + st + '-' + mode + '-' + lang, 'clock', size, mode, lang,
            React.createElement(ClockWidget, { itemId: 'c', size, cols, rows, colorScheme: 'light', isPreview: true, config: { clockStyle: st }, localeService: loc }));
        }
      }
      for (const size of ['2x1', '2x2', '3x2', '4x2']) {
        const [cols, rows] = SPANS[size];
        for (const sc of ['high', 'noKey']) {
          dsScenario = sc;
          add('ds-' + size + '-' + sc + '-' + mode + '-' + lang, 'deepseek', size, mode, lang,
            React.createElement(DeepSeekBalanceWidget, { itemId: 'd', size, cols, rows, colorScheme: 'light', isPreview: false, config: {}, localeService: loc }));
          await new Promise((r) => Promise.resolve().then(() => Promise.resolve().then(() => Promise.resolve().then(r))));
        }
      }
      for (const size of ['2x1', '2x2', '3x2', '4x2', '4x3']) {
        const [cols, rows] = SPANS[size];
        add('wp-' + size + '-' + mode + '-' + lang, 'pulse', size, mode, lang,
          React.createElement(WorkspacePulseWidget, { itemId: 'p', size, cols, rows, colorScheme: 'light', ...HOOKS, getInstalledAppCount: () => 24, localeService: loc }));
      }
      for (const size of ['2x1', '2x2', '3x2', '4x2']) {
        const [cols, rows] = SPANS[size];
        add('rs-' + size + '-' + mode + '-' + lang, 'recent', size, mode, lang,
          React.createElement(RecentSessionsWidget, { itemId: 'r', size, cols, rows, colorScheme: 'light', ...HOOKS, localeService: loc }));
        add('pa-' + size + '-' + mode + '-' + lang, 'approvals', size, mode, lang,
          React.createElement(PendingApprovalsWidget, { itemId: 'a', size, cols, rows, colorScheme: 'light', ...HOOKS, localeService: loc }));
      }
      // Critical edge states: 2x1 empty/error & crash fallbacks
      add('rs-2x1-empty-' + mode + '-' + lang, 'recent', '2x1', mode, lang,
        React.createElement(RecentSessionsWidget, { itemId: 're', size: '2x1', cols: 2, rows: 1, colorScheme: 'light', ...EMPTY_HOOKS, localeService: loc }));
      add('rs-2x1-err-' + mode + '-' + lang, 'recent', '2x1', mode, lang,
        React.createElement(RecentSessionsWidget, { itemId: 'rx', size: '2x1', cols: 2, rows: 1, colorScheme: 'light', ...ERR_HOOKS, onRetry: () => {}, localeService: loc }));
      add('pa-2x1-empty-' + mode + '-' + lang, 'approvals', '2x1', mode, lang,
        React.createElement(PendingApprovalsWidget, { itemId: 'ae', size: '2x1', cols: 2, rows: 1, colorScheme: 'light', ...EMPTY_HOOKS, localeService: loc }));
      add('pa-2x1-err-' + mode + '-' + lang, 'approvals', '2x1', mode, lang,
        React.createElement(PendingApprovalsWidget, { itemId: 'ax', size: '2x1', cols: 2, rows: 1, colorScheme: 'light', ...ERR_HOOKS, onRetry: () => {}, localeService: loc }));
      add('fb-1x2-' + mode + '-' + lang, 'fallback', '1x2', mode, lang,
        React.createElement(WidgetCrashFallback, { widgetTitle: 'Clock', errorMessage: 'err', narrow: true, onReload: () => {}, onRemove: () => {}, t }));
      add('fb-2x1-' + mode + '-' + lang, 'fallback', '2x1', mode, lang,
        React.createElement(WidgetCrashFallback, { widgetTitle: 'DeepSeek Balance', errorMessage: 'err', compact: true, onReload: () => {}, onRemove: () => {}, t }));
    }
  }
  window.__CASES__ = CASES;
  window.__READY__ = true;
}
setup();
`

  const shimPlugin = {
    name: 'mini-react-shim',
    setup(build) {
      build.onResolve({ filter: /^(react|react\/jsx-runtime|react\/jsx-dev-runtime|react-dom)$/ }, (args) => ({
        path: args.path,
        namespace: 'mini-react',
      }))
      build.onLoad({ filter: /.*/, namespace: 'mini-react' }, (args) =>
        args.path === 'react-dom'
          ? { contents: 'export const createPortal = (c) => c; export default { createPortal };', loader: 'js' }
          : { contents: MINI_REACT_SHIM, loader: 'js' },
      )
    },
  }

  const bundle = await esbuild.build({
    stdin: { contents: entry, resolveDir: ROOT, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: ['chrome130'],
    jsx: 'automatic',
    plugins: [shimPlugin],
  })

  const userDataDir = mkdtempSync(join(tmpdir(), 'dsh-layout-audit-'))
  const chrome = spawn(
    LOCAL_CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-extensions',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )

  let wsUrl = null
  const stderr = []
  await new Promise((res, rej) => {
    const timer = setTimeout(() => rej(new Error(`Chrome startup timeout:\n${stderr.join('')}`)), 15_000)
    chrome.stderr.on('data', (buf) => {
      const s = buf.toString('utf8')
      stderr.push(s)
      const m = s.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (m) {
        wsUrl = m[1]
        clearTimeout(timer)
        res()
      }
    })
    chrome.once('exit', (code) => {
      if (!wsUrl) {
        clearTimeout(timer)
        rej(new Error(`Chrome exited (${code}):\n${stderr.join('')}`))
      }
    })
  })

  const ws = new WebSocket(wsUrl)
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true })
    ws.addEventListener('error', rej, { once: true })
  })

  let nextId = 1
  const pending = new Map()
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(String(ev.data))
    if (msg.id !== undefined) {
      const p = pending.get(msg.id)
      if (p) {
        pending.delete(msg.id)
        if (msg.error) p.reject(new Error(msg.error.message))
        else p.resolve(msg.result)
      }
    }
  })

  const sendRaw = (method, params = {}, sessionId) =>
    new Promise((res, rej) => {
      const id = nextId++
      pending.set(id, { resolve: res, reject: rej })
      ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }))
    })

  try {
    const { targetId } = await sendRaw('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await sendRaw('Target.attachToTarget', { targetId, flatten: true })
    const send = (m, p = {}) => sendRaw(m, p, sessionId)

    await send('Page.enable')
    await send('DOM.enable')
    await send('CSS.enable')
    await send('Runtime.enable')
    const { frameTree } = await send('Page.getFrameTree')
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:8px;font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;}${tokensCss}\n${desktopCss}\n${widgetsCss}*,*::before,*::after{transition-duration:0ms!important;animation-duration:0ms!important;}</style></head><body><div id="mount"></div><script>${bundle.outputFiles[0].text}</script></body></html>`
    await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html })

    const evaluate = async (expression) => {
      const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (res.exceptionDetails) {
        throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text)
      }
      return res.result?.value
    }

    await evaluate(`new Promise((r) => { const f = () => window.__READY__ ? r(true) : requestAnimationFrame(f); f(); })`)

    const restAudit = await evaluate(`(() => {
      const failures = [];
      for (const c of window.__CASES__) {
        const card = document.getElementById(c.id);
        const cr = card.getBoundingClientRect();
        const body = card.querySelector('.dsh-lp-widget-inner > *');
        const ovY = Math.round(body.scrollHeight - body.clientHeight);
        const ovX = Math.round(body.scrollWidth - body.clientWidth);
        const innerBottom = cr.bottom - 1, innerRight = cr.right - 1, innerTop = cr.top + 1, innerLeft = cr.left + 1;

        const clipped = [];
        const sel = '.dsh-lp-analog-frame, .dsh-lp-deepseek-timeline-axis, .dsh-lp-deepseek-square-footer, .dsh-lp-pulse-ws-pill, .dsh-lp-pulse-activity-row, .dsh-lp-pulse-strip-cta, .dsh-lp-recent-row, .dsh-lp-approval-row, .dsh-lp-widget-data-error, .dsh-lp-pill-btn';
        for (const el of body.querySelectorAll(sel)) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          if (r.bottom > innerBottom + 1.5) clipped.push({ cls: el.className, side: 'bottom', by: Math.round(r.bottom - innerBottom) });
          if (r.top < innerTop - 1.5) clipped.push({ cls: el.className, side: 'top', by: Math.round(innerTop - r.top) });
          if (r.right > innerRight + 1.5) clipped.push({ cls: el.className, side: 'right', by: Math.round(r.right - innerRight) });
          if (r.left < innerLeft - 1.5) clipped.push({ cls: el.className, side: 'left', by: Math.round(innerLeft - r.left) });
        }

        if (ovY > 1 || ovX > 1 || clipped.length > 0) {
          failures.push({ id: c.id, ovY, ovX, clipped });
        }
      }
      return { total: window.__CASES__.length, failures };
    })()`)

    // Hover overlap audit across representative compact & 6col cards for all 5 widgets + fallbacks
    const hoverIds = [
      'clk-1x2-digital-compact-zh', 'clk-1x2-analog-compact-en',
      'clk-2x1-digital-compact-en', 'clk-2x1-analog-compact-zh', 'clk-2x1-analog-6col-en',
      'clk-2x2-digital-6col-zh',
      'ds-2x1-high-compact-en', 'ds-2x2-high-6col-zh', 'ds-3x2-high-compact-en',
      'wp-2x1-compact-en', 'wp-2x2-compact-zh', 'wp-4x2-6col-zh',
      'rs-2x1-compact-zh', 'rs-2x2-compact-en',
      'pa-2x1-compact-en', 'pa-2x2-compact-en',
      'fb-1x2-compact-zh', 'fb-2x1-compact-en', 'fb-2x1-6col-en',
    ]
    const hoverFailures = []
    await send('DOM.getDocument', { depth: 0 })
    for (const id of hoverIds) {
      const ev = await send('Runtime.evaluate', { expression: `document.getElementById(${JSON.stringify(id)})`, returnByValue: false })
      const { nodeId } = await send('DOM.requestNode', { objectId: ev.result.objectId })
      await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['hover'] })
      const overlaps = await evaluate(`(() => {
        const card = document.getElementById(${JSON.stringify(id)});
        const more = card.querySelector('.dsh-lp-widget-more-btn');
        const mb = getComputedStyle(more, '::before');
        const mr = more.getBoundingClientRect();
        const top = parseFloat(mb.top) || 0, w = parseFloat(mb.width) || 24, h = parseFloat(mb.height) || 24;
        const left = (mb.right !== 'auto' && mb.left === 'auto') ? (mr.right - parseFloat(mb.right) - w) : (mr.left + (mr.width - w) / 2);
        const pill = { left, top: mr.top + top, right: left + w, bottom: mr.top + top + h };
        const hits = [];
        const targets = card.querySelectorAll('.dsh-lp-clock-badge, .dsh-lp-analog-frame, .dsh-lp-clock-greeting-text, .dsh-lp-clock-seconds, .dsh-lp-deepseek-icon-btn, .dsh-lp-deepseek-strip-balance, .dsh-lp-deepseek-phase-pill, .dsh-lp-widget-head-title, .dsh-lp-pulse-head-cta, .dsh-lp-pulse-strip-cta, .dsh-lp-recent-head-cta, .dsh-lp-approvals-count, .dsh-lp-widget-fallback-icon, .dsh-lp-widget-fallback-title, .dsh-lp-pill-btn');
        for (const el of targets) {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const ox = Math.min(pill.right, r.right) - Math.max(pill.left, r.left);
          const oy = Math.min(pill.bottom, r.bottom) - Math.max(pill.top, r.top);
          if (ox > 1.5 && oy > 1.5) hits.push({ cls: el.className, ox: Math.round(ox), oy: Math.round(oy) });
        }
        return hits;
      })()`)
      await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
      if (overlaps.length > 0) hoverFailures.push({ id, overlaps })
    }

    return { restAudit, hoverChecked: hoverIds.length, hoverFailures }
  } finally {
    try { ws.close() } catch {}
    try { chrome.kill('SIGKILL') } catch {}
    rmSync(userDataDir, { recursive: true, force: true })
  }
}

test(
  'Headless Chrome DOM bounding-box audit: zero overflow, zero clipping, zero hover overlap across all 5 widgets & fallbacks',
  { skip: !LOCAL_CHROME ? 'No local Chrome/Chromium binary found' : false },
  async () => {
    const { restAudit, hoverChecked, hoverFailures } = await runChromeDomAudit()
    assert.ok(restAudit.total >= 300, `Expected >= 300 rendered widget cases, got ${restAudit.total}`)
    assert.deepEqual(
      restAudit.failures,
      [],
      `DOM overflow/clipping failures detected:\n${JSON.stringify(restAudit.failures, null, 2)}`,
    )
    assert.ok(hoverChecked >= 18)
    assert.deepEqual(
      hoverFailures,
      [],
      `Hover ⋯ overlap failures detected:\n${JSON.stringify(hoverFailures, null, 2)}`,
    )
  },
)
