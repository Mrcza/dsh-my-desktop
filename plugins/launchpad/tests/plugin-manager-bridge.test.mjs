import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createPluginManagerBridge } from '../src/client/discovery/plugin-manager-bridge.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BRIDGE_REL = 'src/client/discovery/plugin-manager-bridge.ts'

/**
 * Minimal Cordis-like context whose nested `remote.pluginManager` getter throws
 * unless the child fiber was created by `inject(['remote', 'remote.pluginManager'])`.
 * This reproduces the exact production guard that caused the blank main pane.
 */
function makeFakeCordis({
  remotePresent = true,
  pluginManager = undefined,
  throwOnSubscribe = false,
  deferInject = false,
} = {}) {
  const handlers = new Map()
  const injectCalls = []
  const cleanups = []
  let offCalls = 0

  const makeRemote = (allowed) => ({
    $on(event, handler) {
      if (throwOnSubscribe) {
        throw new Error('forwarded events require interactions=answer')
      }
      if (!handlers.has(event)) handlers.set(event, new Set())
      handlers.get(event).add(handler)
      return () => {
        handlers.get(event)?.delete(handler)
        offCalls += 1
      }
    },
    get pluginManager() {
      if (!allowed) {
        throw new Error('cannot get property "remote.pluginManager" without inject')
      }
      return pluginManager
    },
  })

  const rootRemote = remotePresent ? makeRemote(false) : undefined
  const ctx = {
    get(name) {
      return name === 'remote' ? rootRemote : undefined
    },
    inject(deps, callback) {
      injectCalls.push([...deps])
      if (!remotePresent) return
      const invoke = () => {
        const allowed = deps.includes('remote') && deps.includes('remote.pluginManager')
        const childRemote = makeRemote(allowed)
        const scope = {
          get(name) {
            return name === 'remote' ? childRemote : undefined
          },
          effect(fn) {
            const cleanup = fn()
            cleanups.push(cleanup)
            return () => {
              if (typeof cleanup === 'function') cleanup()
            }
          },
        }
        callback(scope)
      }
      if (deferInject) queueMicrotask(invoke)
      else invoke()
    },
  }

  return {
    ctx,
    injectCalls,
    emitChanged(payload) {
      for (const handler of [...(handlers.get('plugin-manager/changed') ?? [])]) {
        handler(payload)
      }
    },
    teardown() {
      while (cleanups.length > 0) {
        const cleanup = cleanups.pop()
        if (typeof cleanup === 'function') cleanup()
      }
    },
    get offCalls() {
      return offCalls
    },
  }
}

function listSourceFiles(dir) {
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...listSourceFiles(full))
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
}

test('bridge never reads remote.pluginManager without inject and is absent-safe', () => {
  const strict = makeFakeCordis({
    remotePresent: true,
    pluginManager: { listBundles: async () => ({ ok: true, value: [] }) },
  })
  assert.throws(
    () => strict.ctx.get('remote').pluginManager,
    /cannot get property "remote\.pluginManager" without inject/,
  )
  assert.doesNotThrow(() => createPluginManagerBridge(strict.ctx))
  assert.deepEqual(strict.injectCalls, [['remote', 'remote.pluginManager']])

  const absent = makeFakeCordis({ remotePresent: false })
  const absentBridge = createPluginManagerBridge(absent.ctx)
  assert.deepEqual(absentBridge.getSnapshot(), { pluginManager: undefined, revision: 0 })
  assert.deepEqual(absent.injectCalls, [['remote', 'remote.pluginManager']])
  assert.equal(Object.isFrozen(absentBridge.getSnapshot()), true)
  absentBridge.dispose()

  const partial = makeFakeCordis({ remotePresent: true, pluginManager: undefined })
  const partialBridge = createPluginManagerBridge(partial.ctx)
  assert.equal(partialBridge.getSnapshot().pluginManager, undefined)
  assert.equal(partialBridge.getSnapshot().revision, 1)
  partialBridge.dispose()
})

test('publishes the provided plugin manager and bumps immutable revisions on change events', () => {
  const pluginManager = { listBundles: async () => ({ ok: true, value: [] }) }
  const fake = makeFakeCordis({ remotePresent: true, pluginManager })
  const bridge = createPluginManagerBridge(fake.ctx)

  const initial = bridge.getSnapshot()
  assert.equal(initial.pluginManager, pluginManager)
  assert.equal(initial.revision, 1)
  assert.equal(Object.isFrozen(initial), true)

  const revisions = []
  const unsubscribe = bridge.subscribe(() => {
    revisions.push(bridge.getSnapshot().revision)
  })

  fake.emitChanged({ any: 'payload' })
  const afterEvent = bridge.getSnapshot()
  assert.notEqual(afterEvent, initial)
  assert.equal(afterEvent.pluginManager, pluginManager)
  assert.equal(afterEvent.revision, 2)
  assert.deepEqual(revisions, [2])
  assert.equal(Object.isFrozen(afterEvent), true)

  const originalError = console.error
  const logged = []
  console.error = (...args) => {
    logged.push(args)
  }
  try {
    const disposeBad = bridge.subscribe(() => {
      throw new Error('listener boom')
    })
    let healthyCalls = 0
    const disposeHealthy = bridge.subscribe(() => {
      healthyCalls += 1
    })
    fake.emitChanged()
    assert.equal(healthyCalls, 1)
    assert.equal(logged.length, 1)
    disposeBad()
    disposeHealthy()
  } finally {
    console.error = originalError
  }
  assert.equal(bridge.getSnapshot().revision, 3)

  unsubscribe()
  bridge.dispose()
})

test('scope teardown publishes undefined, removes change subscription, and dispose stops notifications', () => {
  const pluginManager = { listBundles: async () => ({ ok: true, value: [] }) }
  const fake = makeFakeCordis({ remotePresent: true, pluginManager })
  const bridge = createPluginManagerBridge(fake.ctx)
  const seen = []
  const unsubscribe = bridge.subscribe(() => {
    seen.push(bridge.getSnapshot())
  })
  const before = bridge.getSnapshot().revision

  fake.teardown()
  assert.equal(fake.offCalls, 1)
  const afterTeardown = bridge.getSnapshot()
  assert.equal(afterTeardown.pluginManager, undefined)
  assert.equal(afterTeardown.revision, before + 1)
  assert.equal(seen.at(-1).pluginManager, undefined)
  const seenCount = seen.length

  fake.emitChanged()
  assert.equal(bridge.getSnapshot().revision, afterTeardown.revision)
  assert.equal(seen.length, seenCount)

  bridge.dispose()
  assert.deepEqual(bridge.getSnapshot(), { pluginManager: undefined, revision: 0 })
  let calledAfterDispose = 0
  const offAfterDispose = bridge.subscribe(() => {
    calledAfterDispose += 1
  })
  fake.emitChanged()
  assert.equal(calledAfterDispose, 0)
  offAfterDispose()
  unsubscribe()
})

test('dispose before scope teardown is safe and keeps the empty snapshot', () => {
  const fake = makeFakeCordis({
    remotePresent: true,
    pluginManager: { listBundles: async () => ({ ok: true, value: [] }) },
  })
  const bridge = createPluginManagerBridge(fake.ctx)
  bridge.dispose()
  assert.deepEqual(bridge.getSnapshot(), { pluginManager: undefined, revision: 0 })
  fake.teardown()
  assert.deepEqual(bridge.getSnapshot(), { pluginManager: undefined, revision: 0 })
})

test('bridge tolerates forwarded-event subscription failure and asynchronous inject activation', async () => {
  const pluginManager = { listBundles: async () => ({ ok: true, value: [] }) }

  const originalWarn = console.warn
  console.warn = () => {}
  try {
    const throwing = makeFakeCordis({
      remotePresent: true,
      pluginManager,
      throwOnSubscribe: true,
    })
    const bridge = createPluginManagerBridge(throwing.ctx)
    assert.equal(bridge.getSnapshot().pluginManager, pluginManager)
    assert.equal(bridge.getSnapshot().revision, 1)
    bridge.dispose()
  } finally {
    console.warn = originalWarn
  }

  const deferred = makeFakeCordis({
    remotePresent: true,
    pluginManager,
    deferInject: true,
  })
  const bridge = createPluginManagerBridge(deferred.ctx)
  assert.deepEqual(bridge.getSnapshot(), { pluginManager: undefined, revision: 0 })
  await Promise.resolve()
  assert.equal(bridge.getSnapshot().pluginManager, pluginManager)
  assert.equal(bridge.getSnapshot().revision, 1)
  bridge.dispose()
})

test('client source guard: no unscoped remote.pluginManager access outside the injected bridge', () => {
  const files = listSourceFiles(path.join(ROOT, 'src/client'))
  assert.ok(files.length > 20)
  for (const file of files) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/')
    if (rel === BRIDGE_REL) continue
    const code = stripComments(fs.readFileSync(file, 'utf8'))
    assert.equal(
      /\bremote\??\.pluginManager\b/.test(code),
      false,
      `${rel} reads remote.pluginManager directly; use pluginManagerBridge instead`,
    )
    assert.equal(
      /\bctx\.get\(['"]remote['"]\)/.test(code),
      false,
      `${rel} reads ctx.get('remote'); nested remote services require a child inject fiber`,
    )
  }
})
