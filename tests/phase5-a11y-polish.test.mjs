/**
 * Regression tests for P1-5 (overlays escape-stack, backdrop onPointerDown, createPortal),
 * P1-2/P1-3 UI (layoutRecovery disabled hints + persistent saveError retry/reload banner),
 * P2-1 UI (showPageDots, reduceMotion, labelStyle), P2-2 client (WallpaperControls abort/unmount),
 * and P2-3 (ShortcutRecorder double-click recording guard).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { prefersReducedMotion } from '../src/client/desktop/motion-state.ts'

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

test('SettingsDrawer uses useEscapeLayer, onPointerDown backdrop, and SSR-safe createPortal', () => {
  const src = readSrc('../src/client/settings/SettingsSection.tsx')
  const drawerStart = src.indexOf('export function SettingsDrawer(')
  assert.ok(drawerStart > 0, 'SettingsDrawer must exist')
  const drawerSrc = src.slice(drawerStart)

  assert.match(drawerSrc, /useEscapeLayer\(open,\s*onClose\)/u)
  assert.equal(drawerSrc.includes("addEventListener('keydown'"), false)
  assert.equal(drawerSrc.includes('querySelector(\'[data-shortcut-modal'), false)
  assert.match(drawerSrc, /if\s*\(!open\s*\|\|\s*typeof document === 'undefined'\)\s*return null/u)
  assert.match(drawerSrc, /createPortal\(/u)
  assert.match(drawerSrc, /document\.body/u)
  assert.match(
    drawerSrc,
    /onPointerDown=\{\(event\)\s*=>\s*\{\s*if\s*\(event\.target === event\.currentTarget\)\s*\{\s*onClose\(\)/u,
  )
  const backdropOpen = drawerSrc.slice(
    drawerSrc.indexOf('className="dsh-lp-drawer-backdrop"'),
    drawerSrc.indexOf('className="dsh-lp-drawer-backdrop"') + 320,
  )
  assert.equal(backdropOpen.includes('onClick='), false)
  assert.match(drawerSrc, /data-color-scheme=\{colorScheme\}/u)
  assert.match(drawerSrc, /data-glass-style=\{glassStyle\}/u)
})

test('DesktopManagerModal uses useEscapeLayer, onPointerDown backdrop, and SSR-safe createPortal', () => {
  const src = readSrc('../src/client/settings/DesktopManagerModal.tsx')

  assert.match(src, /useEscapeLayer\(open,\s*\(\)\s*=>\s*\{[\s\S]*?confirmingReset[\s\S]*?setConfirmingReset\(false\)[\s\S]*?onClose\(\)/u)
  assert.equal(src.includes("addEventListener('keydown'"), false)
  assert.match(src, /if\s*\(!open\s*\|\|\s*typeof document === 'undefined'\)\s*return null/u)
  assert.match(src, /createPortal\(/u)
  assert.match(src, /document\.body/u)
  assert.match(
    src,
    /onPointerDown=\{\(event\)\s*=>\s*\{\s*if\s*\(event\.target === event\.currentTarget\)\s*\{\s*onClose\(\)/u,
  )
  const backdropOpen = src.slice(
    src.indexOf('className="dsh-lp-modal-backdrop"'),
    src.indexOf('className="dsh-lp-modal-backdrop"') + 320,
  )
  assert.equal(backdropOpen.includes('onClick='), false)
  assert.match(src, /data-color-scheme=\{colorScheme\}/u)
  assert.match(src, /data-glass-style=\{glassStyle\}/u)
})

test('ShortcutRecorder uses useEscapeLayer for recording & conflict modal, onPointerDown backdrop, and double-click guard', () => {
  const src = readSrc('../src/client/shortcuts/ShortcutRecorder.tsx')

  assert.match(src, /startingRecordingRef\s*=\s*useRef\(false\)/u)
  assert.match(
    src,
    /if\s*\(!shortcuts\s*\|\|\s*busyRef\.current\s*\|\|\s*startingRecordingRef\.current\s*\|\|\s*recordingActiveRef\.current\)/u,
  )
  assert.match(src, /finally\s*\{\s*startingRecordingRef\.current\s*=\s*false/u)
  assert.match(src, /const composingRef = useRef\(false\)/u)
  assert.match(src, /const recordingKeyDownRef = useRef<\(\(event: KeyboardEvent\) => void\) \| null>\(null\)/u)
  assert.match(src, /useEscapeLayer\(isRecording,[\s\S]*?if \(composingRef\.current\) return true[\s\S]*?recordingKeyDownRef\.current\?\.\(event\)[\s\S]*?if \(!event\.repeat && !busyRef\.current\)/u)
  assert.match(src, /useEscapeLayer\(pendingConflict !== null,/u)
  assert.match(
    src,
    /onPointerDown=\{\(event\)\s*=>\s*\{\s*if\s*\(event\.target === event\.currentTarget\s*&&\s*!busy\)\s*\{\s*setPendingConflict\(null\)/u,
  )
  assert.equal(src.includes("document.addEventListener('keydown', onKeyDown, true)\n    return () => {\n      document.removeEventListener('keydown', onKeyDown, true)\n    }\n  }, [pendingConflict])"), false)
})

test('layoutRecovery disables maxColumns in SettingsSection and autoAlign in DesktopManagerModal with hint', () => {
  const settingsSrc = readSrc('../src/client/settings/SettingsSection.tsx')
  const managerSrc = readSrc('../src/client/settings/DesktopManagerModal.tsx')

  assert.match(settingsSrc, /readonly layoutRecovery\?:\s*LayoutRecoveryState\s*\|\s*null/u)
  assert.match(settingsSrc, /disabled=\{isLayoutRecovery\}/u)
  assert.match(settingsSrc, /settings\.layoutRecoveryHint/u)

  assert.match(managerSrc, /readonly layoutRecovery\?:\s*LayoutRecoveryState\s*\|\s*null/u)
  assert.match(managerSrc, /disabled=\{isLayoutRecovery\}/u)
  assert.match(managerSrc, /settings\.layoutRecoveryHint/u)
})

test('MyDesktopView renders persistent saveError banner, checks resetLayout boolean, and wires layoutRecovery', () => {
  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')

  assert.match(viewSrc, /data-banner="save-error"/u)
  assert.match(viewSrc, /state\.saveError\s*&&\s*state\.saveConflict\s*===\s*null/u)
  assert.match(viewSrc, /store\.retrySave\(\)/u)
  assert.match(viewSrc, /store\.reloadFromHost\(\)/u)
  assert.match(viewSrc, /banner\.saveError\.text/u)
  assert.match(viewSrc, /banner\.saveError\.retry/u)
  assert.match(viewSrc, /banner\.saveError\.reload/u)

  assert.match(viewSrc, /if\s*\(state\.layoutRecovery !== null\)\s*\{\s*store\.confirmResetLayoutRecovery\(discoveredApps\)/u)
  assert.match(viewSrc, /const didReset = store\.resetLayout\(discoveredApps\)/u)
  assert.match(viewSrc, /if\s*\(didReset\)/u)
  assert.match(viewSrc, /layoutRecovery:\s*state\.layoutRecovery/u)
})

test('WallpaperControls guards unmount and in-flight upload/library fetches with AbortController and captures baseVersion', () => {
  const src = readSrc('../src/client/settings/WallpaperControls.tsx')

  assert.match(src, /const mountedRef = useRef\(true\)/u)
  assert.match(src, /const uploadAbortRef = useRef<AbortController \| null>\(null\)/u)
  assert.match(src, /const libraryAbortRef = useRef<AbortController \| null>\(null\)/u)
  assert.match(src, /mountedRef\.current = false[\s\S]*?uploadAbortRef\.current\?\.abort\(\)[\s\S]*?libraryAbortRef\.current\?\.abort\(\)/u)
  assert.match(src, /const targetPairEnabled = pairEnabled/u)
  assert.match(src, /const targetScheme = editingScheme/u)
  assert.match(src, /const baseVersion = activeBgRef\.current\.imageVersion/u)
  assert.match(src, /signal:\s*controller\.signal/u)
  assert.match(src, /if\s*\(!mountedRef\.current\s*\|\|\s*controller\.signal\.aborted\)\s*return/u)
})

test('prefersReducedMotion honors explicit true override, DOM data-reduce-motion, and stays backward-compatible', () => {
  assert.equal(prefersReducedMotion(true), true)
  assert.equal(prefersReducedMotion(false), false)
  assert.equal(prefersReducedMotion(), false)

  const prevDocument = globalThis.document
  const queried = []
  try {
    globalThis.document = {
      querySelector(selector) {
        queried.push(selector)
        return selector === '.dsh-lp-root[data-reduce-motion="true"]' ? {} : null
      },
    }
    assert.equal(prefersReducedMotion(), true)
    assert.equal(prefersReducedMotion(false), false)
    assert.equal(prefersReducedMotion(true), true)
    assert.ok(queried.includes('.dsh-lp-root[data-reduce-motion="true"]'))
  } finally {
    if (prevDocument === undefined) {
      delete globalThis.document
    } else {
      globalThis.document = prevDocument
    }
  }
})

test('desktop.css mirrors reduced-motion rules for data-reduce-motion="true"', () => {
  const css = readSrc('../src/client/styles/desktop.css')
  assert.match(css, /\.dsh-lp-root\[data-reduce-motion='true'\]/u)
  assert.match(css, /animation:\s*none\s*!important/u)
  assert.match(css, /transition-duration:\s*0\.01ms\s*!important/u)
  assert.match(css, /\.dsh-lp-segmented-btn:disabled/u)
  assert.match(css, /\.dsh-lp-switch:disabled/u)
})
