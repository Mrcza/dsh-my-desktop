import test from 'node:test'
import assert from 'node:assert/strict'

import { installHostEnhancementsController } from '../src/client/sidebar/host-enhancements-controller.ts'

function createMockHostFlagsStore(initial) {
  let current = { ...initial }
  const listeners = new Set()
  return {
    getHostIntegration: () => current,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set(patch) {
      current = { ...current, ...patch }
      for (const listener of [...listeners]) {
        listener()
      }
    },
    listenerCount: () => listeners.size,
  }
}

test('installHostEnhancementsController hot-mounts and hot-unloads each host enhancement independently', () => {
  const store = createMockHostFlagsStore({
    simplifySidebar: true,
    autoCollapseSidebar: true,
    showLeadingHomeButton: true,
  })

  const state = {
    simplifyMounted: 0,
    simplifyDisposed: 0,
    autoCollapseMounted: 0,
    autoCollapseDisposed: 0,
    leadingMounted: 0,
    leadingDisposed: 0,
  }

  const dispose = installHostEnhancementsController({
    getHostIntegration: store.getHostIntegration,
    subscribe: store.subscribe,
    autoCollapseOptions: {
      getLayout: () => undefined,
    },
    leadingButtonOptions: {
      getLayout: () => undefined,
      getLabel: () => 'MyDesktop',
    },
    installSimplifyStyle: () => {
      state.simplifyMounted += 1
      return () => {
        state.simplifyDisposed += 1
      }
    },
    installAutoCollapse: () => {
      state.autoCollapseMounted += 1
      return () => {
        state.autoCollapseDisposed += 1
      }
    },
    installLeadingButton: () => {
      state.leadingMounted += 1
      return () => {
        state.leadingDisposed += 1
      }
    },
  })

  // Initial mount: all 3 enabled
  assert.deepEqual(state, {
    simplifyMounted: 1,
    simplifyDisposed: 0,
    autoCollapseMounted: 1,
    autoCollapseDisposed: 0,
    leadingMounted: 1,
    leadingDisposed: 0,
  })
  assert.equal(store.listenerCount(), 1)

  // Toggle simplifySidebar OFF -> only simplify disposes
  store.set({ simplifySidebar: false })
  assert.equal(state.simplifyDisposed, 1)
  assert.equal(state.autoCollapseDisposed, 0)
  assert.equal(state.leadingDisposed, 0)

  // Toggle autoCollapseSidebar OFF -> only autoCollapse disposes
  store.set({ autoCollapseSidebar: false })
  assert.equal(state.simplifyDisposed, 1)
  assert.equal(state.autoCollapseDisposed, 1)
  assert.equal(state.leadingDisposed, 0)

  // Toggle showLeadingHomeButton OFF -> only leading disposes
  store.set({ showLeadingHomeButton: false })
  assert.equal(state.simplifyDisposed, 1)
  assert.equal(state.autoCollapseDisposed, 1)
  assert.equal(state.leadingDisposed, 1)

  // Re-enabling each mounts immediately without affecting the others
  store.set({ simplifySidebar: true })
  assert.equal(state.simplifyMounted, 2)
  assert.equal(state.autoCollapseMounted, 1)
  assert.equal(state.leadingMounted, 1)

  store.set({ autoCollapseSidebar: true, showLeadingHomeButton: true })
  assert.equal(state.autoCollapseMounted, 2)
  assert.equal(state.leadingMounted, 2)

  // No-op update while already enabled does not remount
  store.set({ simplifySidebar: true })
  assert.equal(state.simplifyMounted, 2)
  assert.equal(state.simplifyDisposed, 1)

  // Final dispose tears down all active enhancements and unsubscribes idempotently
  dispose()
  assert.equal(store.listenerCount(), 0)
  assert.equal(state.simplifyDisposed, 2)
  assert.equal(state.autoCollapseDisposed, 2)
  assert.equal(state.leadingDisposed, 2)

  // Calling dispose() again and mutating store afterwards is a safe no-op
  dispose()
  store.set({ simplifySidebar: false })
  store.set({ simplifySidebar: true })
  assert.equal(state.simplifyMounted, 2)
  assert.equal(state.simplifyDisposed, 2)
})
