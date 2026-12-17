import test from 'node:test'
import assert from 'node:assert/strict'

import {
  CLICK_SUPPRESS_FALLBACK_MS,
  createClickSuppression,
} from '../src/client/desktop/click-suppression.ts'

function createFakeClock() {
  let now = 0
  let nextId = 1
  const timers = new Map()
  return {
    timers: {
      setTimeout(handler, delayMs) {
        const id = nextId
        nextId += 1
        timers.set(id, { handler, due: now + delayMs })
        return id
      },
      clearTimeout(id) {
        timers.delete(id)
      },
    },
    tick(ms) {
      const target = now + ms
      for (;;) {
        const next = [...timers.entries()]
          .filter(([, entry]) => entry.due <= target)
          .sort((a, b) => a[1].due - b[1].due)[0]
        if (next === undefined) break
        timers.delete(next[0])
        now = next[1].due
        next[1].handler()
      }
      now = target
    },
    pending() {
      return timers.size
    },
  }
}

test('trailing click in the pointerup turn is consumed and the next click passes', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers)
  suppression.arm()
  suppression.expireAfterPointerUp()
  // The browser dispatches click after pointerup, before the queued macrotask.
  assert.equal(suppression.consume(), true)
  assert.equal(suppression.isArmed(), false)
  assert.equal(clock.pending(), 0)
  clock.tick(0)
  assert.equal(suppression.consume(), false)
})

test('drop on empty canvas: no trailing click, suppression auto-clears in the next macrotask', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers)
  suppression.arm()
  suppression.expireAfterPointerUp()
  assert.equal(suppression.isArmed(), true)
  clock.tick(0)
  assert.equal(suppression.isArmed(), false)
  // The very next genuine click is never swallowed by stale state.
  assert.equal(suppression.consume(), false)
})

test('a long hover keeps suppression armed until pointerup schedules its expiry', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers)
  suppression.arm()
  clock.tick(10_000)
  assert.equal(suppression.isArmed(), true)
  assert.equal(clock.pending(), 0)
  suppression.expireAfterPointerUp()
  assert.equal(clock.pending(), 1)
  assert.equal(suppression.consume(), true)
})

test('pointerup without an armed drag schedules nothing', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers)
  suppression.expireAfterPointerUp()
  assert.equal(clock.pending(), 0)
  assert.equal(suppression.consume(), false)
})

test('reset (fresh pointerdown / cancel / unmount) cancels pending expiry and disarms', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers)
  suppression.arm()
  suppression.expireAfterPointerUp()
  suppression.reset()
  assert.equal(clock.pending(), 0)
  assert.equal(suppression.isArmed(), false)
  clock.tick(0)
  assert.equal(suppression.consume(), false)
})

test('re-arming cancels a stale expiry timer before the next pointerup', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers)
  suppression.arm()
  suppression.expireAfterPointerUp()
  suppression.arm()
  assert.equal(clock.pending(), 0)
  clock.tick(50)
  assert.equal(suppression.isArmed(), true)
  suppression.expireAfterPointerUp()
  assert.equal(suppression.consume(), true)
  clock.tick(0)
  assert.equal(clock.pending(), 0)
})

test('custom fallback delay is honoured', () => {
  const clock = createFakeClock()
  const suppression = createClickSuppression(clock.timers, 40)
  suppression.arm()
  suppression.expireAfterPointerUp()
  clock.tick(39)
  assert.equal(suppression.isArmed(), true)
  clock.tick(1)
  assert.equal(suppression.isArmed(), false)
})

test('default fallback is a 0ms macrotask so it lands after the trailing click', () => {
  assert.equal(CLICK_SUPPRESS_FALLBACK_MS, 0)
})
