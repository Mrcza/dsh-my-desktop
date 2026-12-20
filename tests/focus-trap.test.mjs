import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EXTERNAL_PORTAL_SELECTOR,
  isFocusInsideExternalPortal,
  resolveFocusTrapTabAction,
} from '../src/client/a11y/focus-trap-logic.ts'

function makeFakeElement(name, { portalMatch = false } = {}) {
  return {
    name,
    closest(selector) {
      assert.equal(selector, EXTERNAL_PORTAL_SELECTOR)
      return portalMatch ? { matched: true } : null
    },
  }
}

function makeFakeContainer(members) {
  const set = new Set(members)
  const container = {
    contains(node) {
      return node === container || set.has(node)
    },
  }
  return container
}

test('forward Tab wraps from last focusable to first focusable', () => {
  const first = makeFakeElement('first')
  const middle = makeFakeElement('middle')
  const last = makeFakeElement('last')
  const container = makeFakeContainer([first, middle, last])

  const onMiddle = resolveFocusTrapTabAction({
    shiftKey: false,
    activeEl: middle,
    container,
    focusables: [first, middle, last],
  })
  assert.deepEqual(onMiddle, { kind: 'ignore' })

  const onLast = resolveFocusTrapTabAction({
    shiftKey: false,
    activeEl: last,
    container,
    focusables: [first, middle, last],
  })
  assert.deepEqual(onLast, { kind: 'focus-target', target: first })
})

test('forward Tab pulls escaped focus back into the first focusable element', () => {
  const first = makeFakeElement('first')
  const last = makeFakeElement('last')
  const outside = makeFakeElement('outside-body')
  const container = makeFakeContainer([first, last])

  const escaped = resolveFocusTrapTabAction({
    shiftKey: false,
    activeEl: outside,
    container,
    focusables: [first, last],
  })
  assert.deepEqual(escaped, { kind: 'focus-target', target: first })

  const nullActive = resolveFocusTrapTabAction({
    shiftKey: false,
    activeEl: null,
    container,
    focusables: [first, last],
  })
  assert.deepEqual(nullActive, { kind: 'focus-target', target: first })
})

test('Shift+Tab wraps from first, container, or escaped focus to last focusable', () => {
  const first = makeFakeElement('first')
  const last = makeFakeElement('last')
  const outside = makeFakeElement('outside')
  const container = makeFakeContainer([first, last])

  assert.deepEqual(
    resolveFocusTrapTabAction({
      shiftKey: true,
      activeEl: first,
      container,
      focusables: [first, last],
    }),
    { kind: 'focus-target', target: last },
  )
  assert.deepEqual(
    resolveFocusTrapTabAction({
      shiftKey: true,
      activeEl: container,
      container,
      focusables: [first, last],
    }),
    { kind: 'focus-target', target: last },
  )
  assert.deepEqual(
    resolveFocusTrapTabAction({
      shiftKey: true,
      activeEl: outside,
      container,
      focusables: [first, last],
    }),
    { kind: 'focus-target', target: last },
  )
  assert.deepEqual(
    resolveFocusTrapTabAction({
      shiftKey: true,
      activeEl: last,
      container,
      focusables: [first, last],
    }),
    { kind: 'ignore' },
  )
})

test('external DSH/Radix portal dropdowns are never hijacked by Tab or Shift+Tab', () => {
  const first = makeFakeElement('first')
  const last = makeFakeElement('last')
  const portalOption = makeFakeElement('radix-listbox-option', { portalMatch: true })
  const container = makeFakeContainer([first, last])

  assert.equal(isFocusInsideExternalPortal(portalOption, container), true)
  assert.equal(isFocusInsideExternalPortal(first, container), false)

  assert.deepEqual(
    resolveFocusTrapTabAction({
      shiftKey: false,
      activeEl: portalOption,
      container,
      focusables: [first, last],
    }),
    { kind: 'ignore' },
  )
  assert.deepEqual(
    resolveFocusTrapTabAction({
      shiftKey: true,
      activeEl: portalOption,
      container,
      focusables: [first, last],
    }),
    { kind: 'ignore' },
  )
})

test('empty focusables list focuses the container itself', () => {
  const container = makeFakeContainer([])
  const action = resolveFocusTrapTabAction({
    shiftKey: false,
    activeEl: null,
    container,
    focusables: [],
  })
  assert.deepEqual(action, { kind: 'focus-container' })
})
