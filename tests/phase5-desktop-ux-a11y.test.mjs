/**
 * Phase 5 regression tests:
 * 1. `projectLayoutForViewport` preserves sparse 5x3 (and any valid in-bounds) coordinates
 * 2. Pointer capture (`setPointerCapture`), `lostpointercapture`/`pointercancel`/`blur`, `buttons===0`,
 *    and pointer-pressed guard before FolderModal -> Desktop handoff
 * 3. `DesktopGrid` `isActive` skips FLIP on hidden pages and resets baseline
 * 4. Unified overlay/Escape stack (`FolderModal`, `ContextMenu`, `IconCustomizeDialog`)
 * 5. Spotlight disabled -> RecentSessions / WorkspacePulse New Chat falls back to
 *    `uiWorkspace.startSession() + layout.selectPanel(null)`
 * 6. Deleting a wallpaper library item atomically patches `background` and `wallpaperPair.light/dark`
 * 7. `ShortcutRecorder` only captures while record button is focused, cancels on `focusin`/`blur`,
 *    and lets Tab pass through when not recording
 * 8. Accessibility: no `role="listitem"` on `<button>`, `useFocusTrap` filters `tabIndex < 0`,
 *    Spotlight pill accessible name/description includes draft summary, and settings
 *    `radiogroup`/`tablist` implement Arrow/Home/End + roving tabindex
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

import {
  DEFAULT_WALLPAPER_ID,
  projectLayoutForViewport,
  reconcileDeletedWallpaperReferences,
} from '../src/shared/index.ts'
import {
  clearEscapeStack,
  dispatchEscapeKey,
  getEscapeStackSize,
  pushEscapeHandler,
  shouldIgnoreEscapeEvent,
} from '../src/client/a11y/escape-stack.ts'
import {
  isTabbableElement,
} from '../src/client/a11y/focus-trap-logic.ts'
import {
  resolveRovingSelectionIndex,
} from '../src/client/a11y/roving-selection.ts'
import {
  buildSpotlightPillAccessibility,
} from '../src/client/composer/spotlight-pill-a11y.ts'
import {
  startNewChatOrOpenSpotlight,
} from '../src/client/composer/start-new-chat.ts'
import {
  CONTEXT_MENU_TABBABLE_SELECTOR,
  resolveContextMenuKeyAction,
} from '../src/client/desktop/context-menu-nav.ts'
import {
  buildFolderChildMoveActions,
} from '../src/client/desktop/context-menu-builder.ts'

const reactStubUrl = 'my-desktop-test:react-phase5'
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react') return { shortCircuit: true, url: reactStubUrl }
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (url === reactStubUrl) {
      return {
        shortCircuit: true,
        format: 'module',
        source:
          'export function useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot() }\nexport default { useSyncExternalStore };\n',
      }
    }
    return nextLoad(url, context)
  },
})

const { createMyDesktopStore } = await import('../src/client/store/my-desktop-store.ts')

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

function makeFakeConfigForm(initialValue = {}) {
  let snapshot = {
    status: 'ready',
    writable: true,
    revision: 1,
    value: { ...initialValue },
  }
  const listeners = new Set()
  const mutateCalls = []
  return {
    mutateCalls,
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    mutate: async (ops) => {
      mutateCalls.push(ops)
      const nextValue = { ...snapshot.value }
      for (const op of ops) {
        if (op.op === 'set' && op.path.length === 1) {
          nextValue[op.path[0]] = op.value
        }
      }
      snapshot = {
        ...snapshot,
        revision: snapshot.revision + 1,
        value: nextValue,
      }
      for (const listener of listeners) listener()
      return true
    },
    set: async (key, value) => {
      snapshot = {
        ...snapshot,
        revision: snapshot.revision + 1,
        value: { ...snapshot.value, [key]: value },
      }
      for (const listener of listeners) listener()
      return true
    },
  }
}

function makeFakeCtx(form) {
  return {
    configForms: {
      get: () => form,
    },
  }
}

// ---------------------------------------------------------------------------
// 1. projectLayoutForViewport preserves 5x3 sparse coordinates
// ---------------------------------------------------------------------------
test('Phase 5.1: projectLayoutForViewport preserves 5x3 sparse layout coordinates without compacting', () => {
  const sparse5x3 = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 2, row: 1 },
          { kind: 'app', itemId: 'panel:b', col: 4, row: 2 },
          {
            kind: 'widget',
            itemId: 'widget:my-desktop:clock:1',
            widgetId: 'my-desktop:clock',
            size: '2x1',
            col: 0,
            row: 2,
          },
        ],
      },
    ],
  }

  const projected = projectLayoutForViewport(sparse5x3, 5, 3)
  assert.equal(projected.length, 1)
  assert.equal(projected[0].cols, 5)
  assert.equal(projected[0].rows, 3)

  const byId = new Map(projected[0].items.map((p) => [p.item.itemId, p]))
  assert.deepEqual(
    { col: byId.get('panel:a')?.col, row: byId.get('panel:a')?.row },
    { col: 2, row: 1 },
  )
  assert.deepEqual(
    { col: byId.get('panel:b')?.col, row: byId.get('panel:b')?.row },
    { col: 4, row: 2 },
  )
  assert.deepEqual(
    {
      col: byId.get('widget:my-desktop:clock:1')?.col,
      row: byId.get('widget:my-desktop:clock:1')?.row,
    },
    { col: 0, row: 2 },
  )
})

// ---------------------------------------------------------------------------
// 2. Pointer capture, lostpointercapture/pointercancel/blur, buttons===0, handoff guard
// ---------------------------------------------------------------------------
test('Phase 5.2: useDesktopDrag and FolderModal capture pointer, handle lostpointercapture & buttons===0, and guard handoff', () => {
  const dragSrc = readSrc('../src/client/desktop/useDesktopDrag.ts')
  const folderSrc = readSrc('../src/client/desktop/FolderModal.tsx')

  assert.match(dragSrc, /setPointerCapture/u, 'useDesktopDrag should call setPointerCapture on pointerdown')
  assert.match(dragSrc, /lostpointercapture/u, 'useDesktopDrag should listen to lostpointercapture')
  assert.match(dragSrc, /buttons\s*===\s*0/u, 'useDesktopDrag should detect buttons === 0 on pointermove')

  assert.match(folderSrc, /setPointerCapture/u, 'FolderModal should call setPointerCapture on pointerdown')
  assert.match(folderSrc, /lostpointercapture/u, 'FolderModal should listen to lostpointercapture')
  assert.match(folderSrc, /buttons\s*===\s*0/u, 'FolderModal should detect buttons === 0 on pointermove')
  assert.match(
    folderSrc,
    /pointerPressedRef/u,
    'FolderModal should verify pointer is still pressed before handoff',
  )
})

// ---------------------------------------------------------------------------
// 3. DesktopGrid isActive skips FLIP on hidden pages and resets baseline
// ---------------------------------------------------------------------------
test('Phase 5.3: DesktopGrid accepts isActive, skips FLIP & resets baseline on hidden pages, and MyDesktopView passes it', () => {
  const gridSrc = readSrc('../src/client/desktop/DesktopGrid.tsx')
  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')

  assert.match(gridSrc, /readonly\s+isActive\?\s*:\s*boolean/u, 'DesktopGridProps should declare isActive?: boolean')
  assert.match(gridSrc, /if\s*\(\s*!isActive\s*\)/u, 'DesktopGrid should skip FLIP measurement when !isActive')
  assert.match(
    viewSrc,
    /isActive=\{displayIdx === safePageIndex\}/u,
    'MyDesktopView should pass isActive={displayIdx === safePageIndex} to DesktopGrid',
  )
})

// ---------------------------------------------------------------------------
// 4. Unified overlay/Escape stack across FolderModal, ContextMenu, IconCustomizeDialog
// ---------------------------------------------------------------------------
test('Phase 5.4: unified Escape stack dispatches LIFO so Esc only closes the topmost overlay', () => {
  clearEscapeStack()
  const closed = []
  const unsubFolder = pushEscapeHandler(() => {
    closed.push('folder')
  })
  const unsubMenu = pushEscapeHandler(() => {
    closed.push('context-menu')
  })
  const unsubCustomize = pushEscapeHandler(() => {
    closed.push('icon-customize')
  })

  assert.equal(getEscapeStackSize(), 3)

  const makeEscEvent = () => ({
    key: 'Escape',
    preventDefault() {},
    stopPropagation() {},
  })

  // First Escape closes only IconCustomizeDialog
  assert.equal(dispatchEscapeKey(makeEscEvent()), true)
  assert.deepEqual(closed, ['icon-customize'])
  unsubCustomize()

  // Second Escape closes only ContextMenu
  assert.equal(dispatchEscapeKey(makeEscEvent()), true)
  assert.deepEqual(closed, ['icon-customize', 'context-menu'])
  unsubMenu()

  // Third Escape closes FolderModal
  assert.equal(dispatchEscapeKey(makeEscEvent()), true)
  assert.deepEqual(closed, ['icon-customize', 'context-menu', 'folder'])
  unsubFolder()

  assert.equal(getEscapeStackSize(), 0)
  assert.equal(dispatchEscapeKey(makeEscEvent()), false)

  // Verify wiring in all three overlay components
  const folderSrc = readSrc('../src/client/desktop/FolderModal.tsx')
  const menuSrc = readSrc('../src/client/desktop/ContextMenu.tsx')
  const customizeSrc = readSrc('../src/client/desktop/IconCustomizeDialog.tsx')
  assert.match(folderSrc, /useEscapeLayer/u)
  assert.match(menuSrc, /useEscapeLayer/u)
  assert.match(customizeSrc, /useEscapeLayer/u)
})

// ---------------------------------------------------------------------------
// 5. Spotlight off -> New Chat fallback calls startSession() + selectPanel(null)
// ---------------------------------------------------------------------------
test('Phase 5.5: New Chat fallback calls uiWorkspace.startSession() and layout.selectPanel(null) when Spotlight is disabled/unavailable', () => {
  const calls = []
  const uiWorkspace = {
    startSession: () => {
      calls.push('startSession')
    },
  }
  const layout = {
    selectPanel: (id) => {
      calls.push(`selectPanel:${String(id)}`)
    },
  }

  // When Spotlight is enabled and opener returns true, do not fallback
  const mode1 = startNewChatOrOpenSpotlight({
    showSpotlight: true,
    openSpotlight: () => {
      calls.push('openSpotlight')
      return true
    },
    startSession: uiWorkspace.startSession,
    selectPanel: layout.selectPanel,
  })
  assert.equal(mode1, 'spotlight')
  assert.deepEqual(calls, ['openSpotlight'])

  // When Spotlight is disabled in preferences, fallback to startSession + selectPanel(null)
  calls.length = 0
  const mode2 = startNewChatOrOpenSpotlight({
    showSpotlight: false,
    openSpotlight: () => {
      calls.push('openSpotlight')
      return true
    },
    startSession: uiWorkspace.startSession,
    selectPanel: layout.selectPanel,
  })
  assert.equal(mode2, 'session')
  assert.deepEqual(calls, ['startSession', 'selectPanel:null'])

  // When Spotlight is enabled but opener returns false/unavailable, fallback to startSession + selectPanel(null)
  calls.length = 0
  const mode3 = startNewChatOrOpenSpotlight({
    showSpotlight: true,
    openSpotlight: () => false,
    startSession: uiWorkspace.startSession,
    selectPanel: layout.selectPanel,
  })
  assert.equal(mode3, 'session')
  assert.deepEqual(calls, ['startSession', 'selectPanel:null'])

  const indexSrc = readSrc('../src/client/index.tsx')
  assert.match(indexSrc, /startNewChatOrOpenSpotlight/u)
  assert.match(indexSrc, /selectPanel:/u)
  const helperSrc = readSrc('../src/client/composer/start-new-chat.ts')
  assert.match(helperSrc, /selectPanel\?\.\(null\)/u)
})

// ---------------------------------------------------------------------------
// 6. Wallpaper deletion atomically patches background and wallpaperPair.light/dark
// ---------------------------------------------------------------------------
test('Phase 5.6: deleting a wallpaper atomically patches background and wallpaperPair.light/dark in store', async () => {
  const WP_1 = 'wp-111111111111'
  const WP_2 = 'wp-222222222222'
  const WP_OTHER = 'wp-333333333333'

  const form = makeFakeConfigForm({})
  const store = createMyDesktopStore(makeFakeCtx(form), { storage: null, debounceMs: 5 })

  store.updateBackground({ mode: 'image', wallpaperId: WP_1, imageVersion: 111 })
  store.setWallpaperPairEnabled(true)
  store.updatePairedBackground('light', { mode: 'image', wallpaperId: WP_1, imageVersion: 111 })
  store.updatePairedBackground('dark', { mode: 'image', wallpaperId: WP_1, imageVersion: 111 })

  // Case A: fallback to remaining first item
  store.reconcileDeletedWallpaper(WP_1, { wallpaperId: WP_2, imageVersion: 222 })
  let snap = store.getSnapshot()
  assert.equal(snap.background.wallpaperId, WP_2)
  assert.equal(snap.background.imageVersion, 222)
  assert.equal(snap.preferences.wallpaperPair.light.wallpaperId, WP_2)
  assert.equal(snap.preferences.wallpaperPair.light.imageVersion, 222)
  assert.equal(snap.preferences.wallpaperPair.dark.wallpaperId, WP_2)
  assert.equal(snap.preferences.wallpaperPair.dark.imageVersion, 222)

  // Case B: non-matching dark slot is preserved while matching active+light slots fall back to default
  store.updatePairedBackground('dark', { mode: 'image', wallpaperId: WP_OTHER, imageVersion: 333 })
  store.reconcileDeletedWallpaper(WP_2, null)
  snap = store.getSnapshot()
  assert.equal(snap.background.wallpaperId, DEFAULT_WALLPAPER_ID)
  assert.equal(snap.background.imageVersion, 0)
  assert.equal(snap.preferences.wallpaperPair.light.wallpaperId, DEFAULT_WALLPAPER_ID)
  assert.equal(snap.preferences.wallpaperPair.light.imageVersion, 0)
  assert.equal(snap.preferences.wallpaperPair.dark.wallpaperId, WP_OTHER)
  assert.equal(snap.preferences.wallpaperPair.dark.imageVersion, 333)

  // Direct pure helper check
  const patched = reconcileDeletedWallpaperReferences(
    snap.background,
    snap.preferences,
    WP_OTHER,
    null,
  )
  assert.equal(patched.preferencesChanged, true)
  assert.equal(patched.backgroundChanged, false)
  assert.equal(patched.preferences.wallpaperPair.dark.wallpaperId, DEFAULT_WALLPAPER_ID)

  store.dispose()
})

// ---------------------------------------------------------------------------
// 7. ShortcutRecorder focus-scoped capture + focusin/blur cancel + Tab passthrough
// ---------------------------------------------------------------------------
test('Phase 5.7: ShortcutRecorder captures only when record button is focused, cancels on focusin/blur, and allows Tab', () => {
  const recorderSrc = readSrc('../src/client/shortcuts/ShortcutRecorder.tsx')
  assert.match(recorderSrc, /focusin/u, 'ShortcutRecorder should listen to focusin to auto-cancel recording')
  assert.match(
    recorderSrc,
    /document\.activeElement\s*!==\s*recorderBtnRef\.current/u,
    'ShortcutRecorder should only capture keys when recorderBtnRef.current is focused',
  )
  assert.match(
    recorderSrc,
    /onBlur[\s\S]*?stopRecording/u,
    'ShortcutRecorder should cancel recording on blur',
  )
  assert.match(
    recorderSrc,
    /event\.key\s*===\s*'Tab'/u,
    'ShortcutRecorder should let Tab move focus away cleanly instead of trapping keyboard navigation',
  )
})

// ---------------------------------------------------------------------------
// 8. Accessibility: listitem roles, useFocusTrap tabIndex<0, Spotlight draft aria, roving radiogroup/tablist
// ---------------------------------------------------------------------------
test('Phase 5.8a: RecentSessionsWidget and PendingApprovalsWidget do not place role="listitem" on <button>', () => {
  const recentSrc = readSrc('../src/client/widgets/RecentSessionsWidget.tsx')
  const approvalsSrc = readSrc('../src/client/widgets/PendingApprovalsWidget.tsx')

  assert.doesNotMatch(
    recentSrc,
    /<button[^>]*role="listitem"/u,
    'RecentSessionsWidget must not set role="listitem" directly on <button>',
  )
  assert.doesNotMatch(
    approvalsSrc,
    /<button[^>]*role="listitem"/u,
    'PendingApprovalsWidget must not set role="listitem" directly on <button>',
  )
  assert.match(recentSrc, /<div[^>]*role="listitem"/u)
  assert.match(approvalsSrc, /<div[^>]*role="listitem"/u)
})

test('Phase 5.8b: useFocusTrap filters elements with tabIndex < 0', () => {
  assert.equal(isTabbableElement({ tabIndex: 0 }), true)
  assert.equal(isTabbableElement({ tabIndex: 2 }), true)
  assert.equal(isTabbableElement({ tabIndex: -1 }), false)
  assert.equal(isTabbableElement(null), false)

  const trapSrc = readSrc('../src/client/a11y/useFocusTrap.ts')
  assert.match(trapSrc, /isTabbableElement\(el\)/u)
})

test('Phase 5.8c: SpotlightChatPill accessible name/description includes unsent draft summary', () => {
  const empty = buildSpotlightPillAccessibility({
    openAriaLabel: 'Open Spotlight',
    draftPrefix: 'Draft: ',
    draftText: '   ',
    attachmentCount: 0,
  })
  assert.equal(empty.hasDraft, false)
  assert.equal(empty.ariaLabel, 'Open Spotlight')
  assert.equal(empty.ariaDescription, null)

  const withText = buildSpotlightPillAccessibility({
    openAriaLabel: 'Open Spotlight',
    draftPrefix: 'Draft: ',
    draftText: 'Refactor desktop grid layout',
    attachmentCount: 0,
  })
  assert.equal(withText.hasDraft, true)
  assert.match(withText.ariaLabel, /Open Spotlight/u)
  assert.match(withText.ariaLabel, /Draft: Refactor desktop grid layout/u)
  assert.equal(withText.ariaDescription, 'Draft: Refactor desktop grid layout')

  const withBoth = buildSpotlightPillAccessibility({
    openAriaLabel: '打开 Spotlight',
    draftPrefix: '草稿：',
    draftText: '分析日志',
    attachmentCount: 2,
  })
  assert.equal(withBoth.hasDraft, true)
  assert.match(withBoth.ariaLabel, /草稿：分析日志 \(\+2\)/u)

  const spotlightSrc = readSrc('../src/client/composer/SpotlightChatPill.tsx')
  assert.match(spotlightSrc, /buildSpotlightPillAccessibility/u)
  assert.match(spotlightSrc, /aria-describedby=\{pillA11y\.hasDraft \? pillDraftDescId : undefined\}/u)
})

test('Phase 5.8d: Settings radiogroup/tablist controls support Arrow/Home/End and roving tabIndex', () => {
  assert.equal(resolveRovingSelectionIndex({ key: 'ArrowRight', currentIndex: 0, count: 3 }), 1)
  assert.equal(resolveRovingSelectionIndex({ key: 'ArrowRight', currentIndex: 2, count: 3 }), 0)
  assert.equal(resolveRovingSelectionIndex({ key: 'ArrowLeft', currentIndex: 0, count: 3 }), 2)
  assert.equal(resolveRovingSelectionIndex({ key: 'ArrowDown', currentIndex: 1, count: 3 }), 2)
  assert.equal(resolveRovingSelectionIndex({ key: 'ArrowUp', currentIndex: 0, count: 3 }), 2)
  assert.equal(resolveRovingSelectionIndex({ key: 'Home', currentIndex: 2, count: 3 }), 0)
  assert.equal(resolveRovingSelectionIndex({ key: 'End', currentIndex: 0, count: 3 }), 2)
  assert.equal(resolveRovingSelectionIndex({ key: 'Tab', currentIndex: 1, count: 3 }), null)

  const settingsSrc = readSrc('../src/client/settings/SettingsSection.tsx')
  const wallpaperSrc = readSrc('../src/client/settings/WallpaperControls.tsx')
  const managerSrc = readSrc('../src/client/settings/DesktopManagerModal.tsx')

  assert.match(settingsSrc, /handleRovingSelectionKeyDown/u)
  assert.match(settingsSrc, /tabIndex=\{active\s*\?\s*0\s*:\s*-1\}|tabIndex=\{!isLargeMode\s*\?\s*0\s*:\s*-1\}/u)
  assert.match(wallpaperSrc, /handleRovingSelectionKeyDown/u)
  assert.match(wallpaperSrc, /tabIndex=\{active\s*\?\s*0\s*:\s*-1\}/u)
  assert.match(managerSrc, /handleRovingSelectionKeyDown/u)
})

test('Phase 4 (P2-4): Escape stack ignores Chinese IME composition (isComposing / keyCode 229) and defaultPrevented events', () => {
  clearEscapeStack()
  let closed = 0
  const unsub = pushEscapeHandler(() => {
    closed += 1
  })

  const imeComposingEvent = {
    key: 'Escape',
    isComposing: true,
    keyCode: 27,
    preventDefault() {},
    stopPropagation() {},
  }
  const ime229Event = {
    key: 'Escape',
    isComposing: false,
    keyCode: 229,
    preventDefault() {},
    stopPropagation() {},
  }
  const preventedEvent = {
    key: 'Escape',
    defaultPrevented: true,
    preventDefault() {},
    stopPropagation() {},
  }
  const normalEscEvent = {
    key: 'Escape',
    isComposing: false,
    keyCode: 27,
    defaultPrevented: false,
    preventDefault() {},
    stopPropagation() {},
  }

  assert.equal(shouldIgnoreEscapeEvent(imeComposingEvent), true)
  assert.equal(shouldIgnoreEscapeEvent(ime229Event), true)
  assert.equal(shouldIgnoreEscapeEvent(preventedEvent), true)
  assert.equal(shouldIgnoreEscapeEvent(normalEscEvent), false)

  assert.equal(dispatchEscapeKey(imeComposingEvent), false)
  assert.equal(dispatchEscapeKey(ime229Event), false)
  assert.equal(dispatchEscapeKey(preventedEvent), false)
  assert.equal(closed, 0)

  assert.equal(dispatchEscapeKey(normalEscEvent), true)
  assert.equal(closed, 1)
  unsub()

  const folderSrc = readSrc('../src/client/desktop/FolderModal.tsx')
  assert.match(folderSrc, /isComposing\s*\|\|\s*event\.keyCode\s*===\s*229/u)
})

// ---------------------------------------------------------------------------
// Phase 5 (P2-6): ContextMenu Protocol v2 keyboard reachability & Gallery radiogroup
// ---------------------------------------------------------------------------
test('Phase 5 (P2-6): ContextMenu Tab/Arrow traverses custom settings without closing and Gallery radiogroup supports roving selection', () => {
  assert.match(CONTEXT_MENU_TABBABLE_SELECTOR, /role="menuitemradio"/u)
  assert.match(CONTEXT_MENU_TABBABLE_SELECTOR, /role="switch"/u)
  assert.match(CONTEXT_MENU_TABBABLE_SELECTOR, /select:not\(:disabled\)/u)
  assert.match(CONTEXT_MENU_TABBABLE_SELECTOR, /input:not\(:disabled\)/u)

  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'Tab', shiftKey: false, isFormInput: false, count: 4, currentIndex: 0 }),
    { kind: 'focus', index: 1 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'Tab', shiftKey: false, isFormInput: true, count: 4, currentIndex: 3 }),
    { kind: 'focus', index: 0 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'Tab', shiftKey: true, isFormInput: true, count: 4, currentIndex: 0 }),
    { kind: 'focus', index: 3 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'ArrowDown', isFormInput: false, count: 4, currentIndex: 1 }),
    { kind: 'focus', index: 2 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'ArrowUp', isFormInput: false, count: 4, currentIndex: 0 }),
    { kind: 'focus', index: 3 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'Home', isFormInput: false, count: 4, currentIndex: 2 }),
    { kind: 'focus', index: 0 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'End', isFormInput: false, count: 4, currentIndex: 1 }),
    { kind: 'focus', index: 3 },
  )
  assert.deepEqual(
    resolveContextMenuKeyAction({ key: 'ArrowDown', isFormInput: true, count: 4, currentIndex: 1 }),
    { kind: 'none' },
  )

  const menuSrc = readSrc('../src/client/desktop/ContextMenu.tsx')
  assert.match(menuSrc, /resolveContextMenuKeyAction/u)
  assert.match(menuSrc, /CONTEXT_MENU_TABBABLE_SELECTOR/u)

  const gallerySrc = readSrc('../src/client/widgets/WidgetGalleryDrawer.tsx')
  assert.match(gallerySrc, /handleRovingSelectionKeyDown/u)
  assert.match(gallerySrc, /tabIndex=\{(?:active|isTabStop)\s*\?\s*0\s*:\s*-1\}/u)
})

// ---------------------------------------------------------------------------
// Phase 5 (P2-7): Short-viewport scrolling in DesktopManagerModal
// ---------------------------------------------------------------------------
test('Phase 5 (P2-7): overlays.css makes DesktopManagerModal body scrollable on short viewports', () => {
  const overlaysCss = readSrc('../src/client/styles/overlays.css')
  assert.match(
    overlaysCss,
    /\.dsh-lp-manager-body\s*\{[\s\S]*?overflow-y:\s*auto/u,
    '.dsh-lp-manager-body should allow vertical scrolling',
  )
  assert.match(overlaysCss, /@media\s*\(max-height:\s*660px\)/u)
  assert.match(overlaysCss, /@media\s*\(max-height:\s*540px\)/u)
})

// ---------------------------------------------------------------------------
// Phase 5 (P2-8): Folder touch-action pan-y & long-press cancels internal drag
// ---------------------------------------------------------------------------
test('Phase 5 (P2-8): Folder tiles default to touch-action: pan-y and long-press context menu cancels internal drag', () => {
  const overlaysCss = readSrc('../src/client/styles/overlays.css')
  const folderSrc = readSrc('../src/client/desktop/FolderModal.tsx')
  const longPressSrc = readSrc('../src/client/desktop/useTileLongPress.ts')

  assert.match(
    overlaysCss,
    /\.dsh-lp-folder-grid\s+\.dsh-lp-tile\s*\{[\s\S]*?touch-action:\s*pan-y/u,
    'Folder tiles should default to touch-action: pan-y so 9+ app folders can scroll vertically',
  )
  assert.match(
    overlaysCss,
    /\.dsh-lp-folder-grid\[data-internal-dragging='true'\]\s+\.dsh-lp-tile\s*\{[\s\S]*?touch-action:\s*none/u,
    'Active internal drag should switch touch-action to none',
  )
  assert.match(folderSrc, /data-internal-dragging=\{internalDrag \? 'true' : undefined\}/u)
  assert.match(
    folderSrc,
    /onContextMenu=\{\([^)]*\)\s*=>\s*\{[\s\S]*?stopInternalDrag\(\)[\s\S]*?onAppContextMenu/u,
    'FolderModal should call stopInternalDrag() when an app context menu opens',
  )
  assert.match(
    longPressSrc,
    /pressOriginRef\.current\s*=\s*null[\s\S]*?onLongPress/u,
    'useTileLongPress should clear pressOriginRef when long-press fires',
  )
})

// ---------------------------------------------------------------------------
// Phase 5 (P2-9): Focus restoration, keyboard pagination focus, inline confirms, folder child reorder
// ---------------------------------------------------------------------------
test('Phase 5 (P2-9): Folder child keyboard reorder actions and focus management wiring', () => {
  const form = makeFakeConfigForm({
    layoutJson: JSON.stringify({
      version: 1,
      pages: [
        {
          id: 'page-1',
          items: [
            {
              kind: 'folder',
              itemId: 'folder:f1',
              title: 'Tools',
              col: 0,
              row: 0,
              children: ['panel:a', 'panel:b', 'panel:c'],
            },
          ],
        },
      ],
    }),
  })
  const store = createMyDesktopStore(makeFakeCtx(form), { storage: null, debounceMs: 5 })
  const t = (key) => key

  const firstActions = buildFolderChildMoveActions({
    folderId: 'folder:f1',
    appId: 'panel:a',
    store,
    t,
  })
  assert.deepEqual(
    firstActions.map((a) => a.id),
    ['folder-move-later'],
  )

  const midActions = buildFolderChildMoveActions({
    folderId: 'folder:f1',
    appId: 'panel:b',
    store,
    t,
  })
  assert.deepEqual(
    midActions.map((a) => a.id),
    ['folder-move-earlier', 'folder-move-later'],
  )

  // Move 'panel:b' earlier -> ['panel:b', 'panel:a', 'panel:c']
  midActions[0].onSelect()
  let folder = store.getSnapshot().layout.pages[0].items[0]
  assert.deepEqual(folder.children, ['panel:b', 'panel:a', 'panel:c'])

  // Move 'panel:b' later -> ['panel:a', 'panel:b', 'panel:c']
  const movedActions = buildFolderChildMoveActions({
    folderId: 'folder:f1',
    appId: 'panel:b',
    store,
    t,
  })
  assert.deepEqual(
    movedActions.map((a) => a.id),
    ['folder-move-later'],
  )
  movedActions[0].onSelect()
  folder = store.getSnapshot().layout.pages[0].items[0]
  assert.deepEqual(folder.children, ['panel:a', 'panel:b', 'panel:c'])
  store.dispose()

  const folderSrc = readSrc('../src/client/desktop/FolderModal.tsx')
  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')
  const managerSrc = readSrc('../src/client/settings/DesktopManagerModal.tsx')
  const settingsSrc = readSrc('../src/client/settings/SettingsSection.tsx')

  assert.match(folderSrc, /restoreFocusRef:\s*returnFocusRef/u)
  assert.match(folderSrc, /commitTitle\(true\)/u)
  assert.match(viewSrc, /folderReturnFocusRef/u)
  assert.match(viewSrc, /layoutRecoveryCancelBtnRef/u)
  assert.match(viewSrc, /dsh-lp-page-dot\[aria-selected="true"\]/u)
  assert.match(managerSrc, /resetCancelBtnRef/u)
  assert.match(settingsSrc, /resetLayoutCancelBtnRef/u)
  assert.match(settingsSrc, /importCancelBtnRef/u)
})

// ---------------------------------------------------------------------------
// Phase 5 (P3-4): Spotlight Quick Search combobox + roving tablist
// ---------------------------------------------------------------------------
test('Phase 5 (P3-4): SpotlightChatPill uses combobox/aria-activedescendant for Quick Search and roving tablist', () => {
  const spotlightSrc = readSrc('../src/client/composer/SpotlightChatPill.tsx')
  assert.match(spotlightSrc, /role="combobox"/u)
  assert.match(spotlightSrc, /aria-autocomplete="list"/u)
  assert.match(spotlightSrc, /aria-controls=\{searchListboxId\}/u)
  assert.match(spotlightSrc, /aria-activedescendant=\{activeSearchOptionId\}/u)
  assert.match(spotlightSrc, /role="option"[\s\S]*?tabIndex=\{-1\}/u)
  assert.match(spotlightSrc, /handleRovingSelectionKeyDown/u)
})

// ---------------------------------------------------------------------------
// Phase 5 (P3-9): Forced-colors and prefers-contrast: more styling
// ---------------------------------------------------------------------------
test('Phase 5 (P3-9): tokens.css, desktop.css, and overlays.css define forced-colors and prefers-contrast rules', () => {
  const tokensCss = readSrc('../src/client/styles/tokens.css')
  const desktopCss = readSrc('../src/client/styles/desktop.css')
  const overlaysCss = readSrc('../src/client/styles/overlays.css')

  assert.match(tokensCss, /@media\s*\(prefers-contrast:\s*more\)/u)
  assert.match(tokensCss, /@media\s*\(forced-colors:\s*active\)/u)
  assert.match(desktopCss, /@media\s*\(forced-colors:\s*active\)/u)
  assert.match(overlaysCss, /@media\s*\(forced-colors:\s*active\)/u)
})
