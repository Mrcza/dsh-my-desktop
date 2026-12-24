import test from 'node:test'
import assert from 'node:assert/strict'

import {
  COMPOSER_DIALOG_SELECTOR,
  COMPOSER_POPOVER_SELECTOR,
  findVisiblePopover,
  hasOpenComposerPopover,
  hasOpenExternalDialog,
  isVisiblePopoverElement,
} from '../src/client/composer/composer-popover.ts'

function makeElement(options = {}) {
  const {
    rects = [{ width: 120, height: 40 }],
    attrs = {},
    hiddenAncestor = false,
    connected = true,
    hidden = false,
    style = { display: 'flex', visibility: 'visible' },
    dataset = {},
  } = options
  return {
    dataset,
    isConnected: connected,
    hidden,
    style,
    getClientRects() {
      return rects
    },
    getAttribute(name) {
      return Object.hasOwn(attrs, name) ? attrs[name] : null
    },
    closest(selector) {
      return hiddenAncestor && /hidden|inert/.test(selector) ? {} : null
    },
    querySelector() {
      return null
    },
  }
}

// Like a position:fixed DSH portal menu, these fakes deliberately have NO
// offsetParent property: the old `offsetParent !== null` check failed on them.
const readStyle = (element) => element.style

test('a laid-out fixed/portaled menu counts as visible without offsetParent', () => {
  const menu = makeElement()
  assert.equal(Object.hasOwn(menu, 'offsetParent'), false)
  assert.equal(isVisiblePopoverElement(menu, readStyle), true)
})

test('hidden, unlaid-out, aria-hidden and inert popovers are ignored', () => {
  assert.equal(isVisiblePopoverElement(makeElement({ rects: [] }), readStyle), false)
  assert.equal(
    isVisiblePopoverElement(makeElement({ style: { display: 'none', visibility: 'visible' } }), readStyle),
    false,
  )
  assert.equal(
    isVisiblePopoverElement(makeElement({ style: { display: 'flex', visibility: 'hidden' } }), readStyle),
    false,
  )
  assert.equal(isVisiblePopoverElement(makeElement({ hidden: true }), readStyle), false)
  assert.equal(isVisiblePopoverElement(makeElement({ attrs: { 'aria-hidden': 'true' } }), readStyle), false)
  assert.equal(isVisiblePopoverElement(makeElement({ attrs: { inert: '' } }), readStyle), false)
  assert.equal(isVisiblePopoverElement(makeElement({ hiddenAncestor: true }), readStyle), false)
  assert.equal(isVisiblePopoverElement(makeElement({ connected: false }), readStyle), false)
})

test('findVisiblePopover skips hidden menus and returns the first laid-out one', () => {
  const hiddenMenu = makeElement({ rects: [] })
  const visibleMenu = makeElement()
  assert.equal(findVisiblePopover([hiddenMenu, visibleMenu], readStyle), visibleMenu)
  assert.equal(findVisiblePopover([hiddenMenu], readStyle), null)
})

test('hasOpenComposerPopover does not throw or return true when dialogEl is null', () => {
  const emptyDoc = { querySelectorAll: () => [] }
  assert.equal(hasOpenComposerPopover(null, emptyDoc, readStyle), false)
  // Regression: `dialogEl?.querySelector(...) !== null` was `undefined !== null`.
  assert.equal(hasOpenComposerPopover(null), false)
})

test('a visible portaled menu keeps Spotlight open even when dialogEl is null', () => {
  const menu = makeElement()
  const doc = {
    querySelectorAll(selector) {
      return selector === COMPOSER_DIALOG_SELECTOR ? [] : [menu]
    },
  }
  assert.equal(hasOpenComposerPopover(null, doc, readStyle), true)
})

test('a mounted but hidden menu does not block Spotlight collapse', () => {
  const hiddenMenu = makeElement({ style: { display: 'none', visibility: 'visible' } })
  const doc = {
    querySelectorAll(selector) {
      return selector === COMPOSER_DIALOG_SELECTOR ? [] : [hiddenMenu]
    },
  }
  assert.equal(hasOpenComposerPopover(null, doc, readStyle), false)
})

test('an expanded aria-haspopup trigger inside the dialog also blocks collapse', () => {
  const dialogEl = { querySelector: () => ({}) }
  const emptyDoc = { querySelectorAll: () => [] }
  assert.equal(hasOpenComposerPopover(dialogEl, emptyDoc, readStyle), true)
  const closedDialogEl = { querySelector: () => null }
  assert.equal(hasOpenComposerPopover(closedDialogEl, emptyDoc, readStyle), false)
})

test('secondary dialogs count, but the Spotlight dialog itself is excluded', () => {
  const popupDoc = { querySelectorAll: () => [] }
  const otherDialog = makeElement()
  assert.equal(
    hasOpenComposerPopover(null, {
      querySelectorAll(selector) {
        return selector === COMPOSER_DIALOG_SELECTOR ? [otherDialog] : []
      },
    }, readStyle),
    true,
  )
  const spotlightDialog = makeElement({ dataset: { spotlightDialog: 'true' } })
  assert.equal(
    hasOpenComposerPopover(null, {
      querySelectorAll(selector) {
        return selector === COMPOSER_DIALOG_SELECTOR ? [spotlightDialog] : []
      },
    }, readStyle),
    false,
  )
  const sameDialog = makeElement()
  assert.equal(
    hasOpenComposerPopover(sameDialog, {
      querySelectorAll(selector) {
        return selector === COMPOSER_DIALOG_SELECTOR ? [sameDialog] : []
      },
    }, readStyle),
    false,
  )
  assert.equal(hasOpenComposerPopover(null, popupDoc, readStyle), false)
})

test('hasOpenExternalDialog detects visible external dialogs and ignores Spotlight or hidden dialogs', () => {
  const externalDialog = makeElement()
  const alertDialog = makeElement()
  const hiddenDialog = makeElement({ style: { display: 'none', visibility: 'visible' } })
  const unlaidOutDialog = makeElement({ rects: [] })
  const spotlightDialog = makeElement({ dataset: { spotlightDialog: 'true' } })

  const docWith = (dialogs) => ({
    querySelectorAll(selector) {
      return selector === COMPOSER_DIALOG_SELECTOR ? dialogs : []
    },
  })

  assert.equal(hasOpenExternalDialog(docWith([externalDialog]), readStyle), true)
  assert.equal(hasOpenExternalDialog(docWith([alertDialog]), readStyle), true)
  assert.equal(hasOpenExternalDialog(docWith([spotlightDialog, externalDialog]), readStyle), true)
  assert.equal(hasOpenExternalDialog(docWith([spotlightDialog]), readStyle), false)
  assert.equal(hasOpenExternalDialog(docWith([hiddenDialog, unlaidOutDialog]), readStyle), false)
  assert.equal(hasOpenExternalDialog(docWith([]), readStyle), false)
  assert.equal(hasOpenExternalDialog(undefined, readStyle), false)
})

test('popover selector covers DSH portaled menus, option lists and legacy hooks', () => {
  for (const selector of [
    '[data-menu-popup]',
    '[data-model-menu]',
    '[data-dsh-menu="true"]',
    '[data-dsh-popover="true"]',
    '[role="menu"]',
    '[role="listbox"]',
  ]) {
    assert.ok(COMPOSER_POPOVER_SELECTOR.includes(selector), `missing ${selector}`)
  }
})
