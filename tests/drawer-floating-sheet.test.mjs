/**
 * Unit & regression tests for floating rounded side drawers with host titlebar
 * clearance and distinct "Done" pill close controls.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import {
  DEFAULT_WINDOWS_TITLEBAR_CLEARANCE_PX,
  buildDrawerBackdropStyle,
  parseCssPx,
  resolveDrawerTopClearance,
} from '../src/client/a11y/drawer-clearance.ts'

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

function makeFakeEnv({
  platform = null,
  hasWindowsTitlebar = false,
  windowsTitlebarAttr = '',
  rootTop = 0,
  rootVar = '',
  titlebarVar = '',
  docVar = '',
  wcoVisible = false,
  wcoHeight = 0,
} = {}) {
  const rootEl = {
    getBoundingClientRect: () => ({ top: rootTop }),
  }
  const titlebarEl = hasWindowsTitlebar
    ? {
        getAttribute: (name) => (name === 'data-windows-titlebar' ? windowsTitlebarAttr : null),
      }
    : null
  const docEl = {
    getAttribute: (name) => (name === 'data-platform' ? platform : null),
  }

  const doc = {
    documentElement: docEl,
    querySelector: (selector) => {
      if (selector === '.dsh-lp-root') return rootEl
      if (selector === '[data-windows-titlebar]') return titlebarEl
      return null
    },
  }

  const win = {
    getComputedStyle: (el) => ({
      getPropertyValue: (name) => {
        if (name !== '--dsh-frame-top-clearance') return ''
        if (el === rootEl) return rootVar
        if (el === titlebarEl) return titlebarVar
        if (el === docEl) return docVar
        return ''
      },
    }),
    navigator: wcoVisible
      ? {
          windowControlsOverlay: {
            visible: true,
            getTitlebarAreaRect: () => ({ height: wcoHeight }),
          },
        }
      : undefined,
  }

  return { doc, win }
}

test('parseCssPx parses valid positive px strings and rejects invalid values', () => {
  assert.equal(parseCssPx('36px'), 36)
  assert.equal(parseCssPx(' 38.5px '), 38.5)
  assert.equal(parseCssPx('0px'), 0)
  assert.equal(parseCssPx(''), 0)
  assert.equal(parseCssPx('auto'), 0)
  assert.equal(parseCssPx('-10px'), 0)
  assert.equal(parseCssPx('2rem'), 0)
  assert.equal(parseCssPx(null), 0)
  assert.equal(parseCssPx(undefined), 0)
})

test('resolveDrawerTopClearance measures rect.top, CSS variable, and windowControlsOverlay cleanly', () => {
  {
    const { doc, win } = makeFakeEnv({ rootTop: 36 })
    assert.equal(resolveDrawerTopClearance(doc, win), 36)
  }

  {
    const { doc, win } = makeFakeEnv({ hasWindowsTitlebar: true, titlebarVar: '38px' })
    assert.equal(resolveDrawerTopClearance(doc, win), 38)
  }

  {
    const { doc, win } = makeFakeEnv({ rootVar: '42px' })
    assert.equal(resolveDrawerTopClearance(doc, win), 42)
  }

  {
    const { doc, win } = makeFakeEnv({ docVar: '32px' })
    assert.equal(resolveDrawerTopClearance(doc, win), 32)
  }

  {
    const { doc, win } = makeFakeEnv({ wcoVisible: true, wcoHeight: 34 })
    assert.equal(resolveDrawerTopClearance(doc, win), 34)
  }

  // Takes Math.max without double-counting matching measurements.
  {
    const { doc, win } = makeFakeEnv({
      hasWindowsTitlebar: true,
      rootTop: 36,
      titlebarVar: '36px',
      wcoVisible: true,
      wcoHeight: 34,
    })
    assert.equal(resolveDrawerTopClearance(doc, win), 36)
  }
})

test('resolveDrawerTopClearance applies Windows fallback only on Windows chrome and ignores out-of-range values', () => {
  {
    const { doc, win } = makeFakeEnv({ platform: 'win32' })
    assert.equal(resolveDrawerTopClearance(doc, win), DEFAULT_WINDOWS_TITLEBAR_CLEARANCE_PX)
  }

  {
    const { doc, win } = makeFakeEnv({ hasWindowsTitlebar: true, windowsTitlebarAttr: '' })
    assert.equal(resolveDrawerTopClearance(doc, win), DEFAULT_WINDOWS_TITLEBAR_CLEARANCE_PX)
  }

  {
    const { doc, win } = makeFakeEnv({ hasWindowsTitlebar: true, windowsTitlebarAttr: 'false' })
    assert.equal(resolveDrawerTopClearance(doc, win), 0)
  }

  {
    const { doc, win } = makeFakeEnv({ platform: 'darwin' })
    assert.equal(resolveDrawerTopClearance(doc, win), 0)
  }

  {
    const { doc, win } = makeFakeEnv({ platform: null })
    assert.equal(resolveDrawerTopClearance(doc, win), 0)
  }

  // Out-of-range values (> 96 or < 0) are ignored.
  {
    const { doc, win } = makeFakeEnv({ rootTop: 140 })
    assert.equal(resolveDrawerTopClearance(doc, win), 0)
  }

  {
    const { doc, win } = makeFakeEnv({ rootTop: -12 })
    assert.equal(resolveDrawerTopClearance(doc, win), 0)
  }
})

test('buildDrawerBackdropStyle formats positive clearance and returns undefined otherwise', () => {
  assert.deepEqual(buildDrawerBackdropStyle(36), {
    '--lp-drawer-top-clearance': '36px',
  })
  assert.deepEqual(buildDrawerBackdropStyle(36.6), {
    '--lp-drawer-top-clearance': '37px',
  })
  assert.equal(buildDrawerBackdropStyle(0), undefined)
  assert.equal(buildDrawerBackdropStyle(-8), undefined)
  assert.equal(buildDrawerBackdropStyle(Number.NaN), undefined)
})

test('overlays.css styles side drawers as floating rounded glass sheets below Windows titlebar', () => {
  const overlaysCss = readSrc('../src/client/styles/overlays.css')

  const backdropRule = overlaysCss.match(/\.dsh-lp-drawer-backdrop\s*\{([^}]*)\}/u)?.[1] ?? ''
  assert.match(backdropRule, /--lp-drawer-top-offset:\s*var\(--lp-drawer-top-clearance,\s*var\(--dsh-frame-top-clearance,\s*0px\)\);/u)
  assert.match(backdropRule, /top:\s*var\(--lp-drawer-top-offset\);/u)
  assert.match(backdropRule, /padding:\s*var\(--lp-drawer-inset\);/u)

  assert.match(overlaysCss, /html\[data-platform='win32'\]\s+\.dsh-lp-drawer-backdrop/u)
  assert.match(overlaysCss, /html:has\(\[data-windows-titlebar\]\)\s+\.dsh-lp-drawer-backdrop/u)

  const drawerRule = overlaysCss.match(/\.dsh-lp-drawer\s*\{([^}]*)\}/u)?.[1] ?? ''
  assert.match(drawerRule, /border-radius:\s*var\(--lp-widget-radius\);/u)
  assert.match(drawerRule, /border:\s*1px solid var\(--lp-glass-border-strong\);/u)
  assert.match(drawerRule, /overflow:\s*hidden;/u)
  assert.match(overlaysCss, /\.dsh-lp-drawer-done-btn\s*\{/u)
})

test('SettingsSection, WidgetGalleryDrawer, and DesktopManagerModal use Done pill instead of X button', () => {
  const settingsSrc = readSrc('../src/client/settings/SettingsSection.tsx')
  assert.match(settingsSrc, /useDrawerTopClearance\(open\)/u)
  assert.match(settingsSrc, /buildDrawerBackdropStyle\(topClearance\)/u)
  assert.match(settingsSrc, /style=\{backdropStyle\}/u)
  assert.match(settingsSrc, /dsh-lp-drawer-done-btn/u)
  assert.equal(settingsSrc.includes('dsh-lp-icon-close-btn'), false)

  const gallerySrc = readSrc('../src/client/widgets/WidgetGalleryDrawer.tsx')
  assert.match(gallerySrc, /useDrawerTopClearance\(open\)/u)
  assert.match(gallerySrc, /buildDrawerBackdropStyle\(topClearance\)/u)
  assert.match(gallerySrc, /style=\{backdropStyle\}/u)
  assert.match(gallerySrc, /dsh-lp-drawer-done-btn/u)
  assert.equal(gallerySrc.includes('dsh-lp-icon-close-btn'), false)

  const managerSrc = readSrc('../src/client/settings/DesktopManagerModal.tsx')
  assert.match(managerSrc, /dsh-lp-drawer-done-btn/u)
  assert.match(managerSrc, /t\('desktop\.toolbar\.done'\)/u)
  assert.equal(managerSrc.includes('dsh-lp-icon-close-btn'), false)
})
