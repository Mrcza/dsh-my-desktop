import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

import {
  DEFAULT_VISIBILITY_CONFIG,
  createDefaultSnapshot,
  findAppInFolders,
  findItemLocation,
  mergePluginSources,
  reconcileLayout,
  serializeSnapshotToHostConfig,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

// Lightweight deterministic React hook runtime for testing `useDiscoveredApps`
// end-to-end under native Node `--test` without DOM/jsdom overhead.
const reactStubUrl = 'my-desktop-phase2-test:react'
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
        source: `
let currentRunner = null;

function nextHook() {
  if (!currentRunner) throw new Error('Hook called outside render');
  const idx = currentRunner.cursor++;
  return { runner: currentRunner, idx };
}

function depsChanged(prev, next) {
  if (!prev || !next || prev.length !== next.length) return true;
  for (let i = 0; i < prev.length; i += 1) {
    if (!Object.is(prev[i], next[i])) return true;
  }
  return false;
}

export function useState(initial) {
  const { runner, idx } = nextHook();
  if (!(idx in runner.hooks)) {
    runner.hooks[idx] = {
      value: typeof initial === 'function' ? initial() : initial,
    };
  }
  const slot = runner.hooks[idx];
  const setState = (next) => {
    const nextVal = typeof next === 'function' ? next(slot.value) : next;
    if (!Object.is(slot.value, nextVal)) {
      slot.value = nextVal;
      runner.scheduleRerender();
    }
  };
  return [slot.value, setState];
}

export function useRef(initial) {
  const { runner, idx } = nextHook();
  if (!(idx in runner.hooks)) {
    runner.hooks[idx] = { current: initial };
  }
  return runner.hooks[idx];
}

export function useCallback(fn, deps) {
  const { runner, idx } = nextHook();
  const prev = runner.hooks[idx];
  if (!prev || depsChanged(prev.deps, deps)) {
    runner.hooks[idx] = { fn, deps };
  }
  return runner.hooks[idx].fn;
}

export function useMemo(factory, deps) {
  const { runner, idx } = nextHook();
  const prev = runner.hooks[idx];
  if (!prev || depsChanged(prev.deps, deps)) {
    runner.hooks[idx] = { value: factory(), deps };
  }
  return runner.hooks[idx].value;
}

export function useEffect(effect, deps) {
  const { runner, idx } = nextHook();
  const prev = runner.hooks[idx];
  if (!prev || depsChanged(prev.deps, deps)) {
    runner.pendingEffects.push({ idx, effect, deps, prevCleanup: prev?.cleanup });
  }
}

export function useSyncExternalStore(subscribe, getSnapshot) {
  const { runner, idx } = nextHook();
  let slot = runner.hooks[idx];
  const snap = getSnapshot();
  if (!slot) {
    slot = { subscribe, getSnapshot, snapshot: snap, unsub: null };
    runner.hooks[idx] = slot;
    runner.pendingSubscriptions.push(slot);
  } else {
    slot.getSnapshot = getSnapshot;
    slot.snapshot = snap;
    if (slot.subscribe !== subscribe) {
      slot.prevUnsub = slot.unsub;
      slot.subscribe = subscribe;
      slot.unsub = null;
      runner.pendingSubscriptions.push(slot);
    }
  }
  return snap;
}

export function __createHookRunner(hookFn) {
  const runner = {
    hooks: [],
    cursor: 0,
    pendingEffects: [],
    pendingSubscriptions: [],
    result: undefined,
    renderCount: 0,
    disposed: false,
    rerenderQueued: false,
    scheduleRerender() {
      if (runner.disposed || runner.rerenderQueued) return;
      runner.rerenderQueued = true;
      queueMicrotask(() => {
        runner.rerenderQueued = false;
        if (!runner.disposed) runner.render();
      });
    },
    render() {
      if (runner.disposed) return runner.result;
      runner.cursor = 0;
      runner.pendingEffects = [];
      runner.pendingSubscriptions = [];
      currentRunner = runner;
      try {
        runner.result = hookFn();
        runner.renderCount += 1;
      } finally {
        currentRunner = null;
      }
      for (const slot of runner.pendingSubscriptions) {
        if (typeof slot.prevUnsub === 'function') {
          slot.prevUnsub();
          slot.prevUnsub = null;
        }
        slot.unsub = slot.subscribe(() => {
          if (runner.disposed) return;
          const nextSnap = slot.getSnapshot();
          if (!Object.is(slot.snapshot, nextSnap)) {
            slot.snapshot = nextSnap;
            runner.scheduleRerender();
          }
        });
      }
      for (const item of runner.pendingEffects) {
        if (typeof item.prevCleanup === 'function') item.prevCleanup();
        const cleanup = item.effect();
        runner.hooks[item.idx] = { deps: item.deps, cleanup };
      }
      return runner.result;
    },
    unmount() {
      runner.disposed = true;
      for (const slot of runner.hooks) {
        if (slot && typeof slot.unsub === 'function') slot.unsub();
        if (slot && typeof slot.cleanup === 'function') slot.cleanup();
      }
    },
  };
  return runner;
}

export default {
  useState,
  useRef,
  useCallback,
  useMemo,
  useEffect,
  useSyncExternalStore,
  __createHookRunner,
};
`,
      }
    }
    return nextLoad(url, context)
  },
})

const reactMod = await import('react')
const {
  evaluateModulesLoaderState,
  sanitizePluginIconUrl,
  useDiscoveredApps,
} = await import('../src/client/discovery/useDiscoveredApps.ts')
const { createMyDesktopStore } = await import('../src/client/store/my-desktop-store.ts')

const flushMicrotasks = async (rounds = 4) => {
  for (let i = 0; i < rounds; i += 1) {
    await Promise.resolve()
  }
}

const waitQuietTick = async () => {
  await new Promise((resolve) => setTimeout(resolve, 15))
  await flushMicrotasks()
}

function makeMemoryStorage() {
  const data = new Map()
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null
    },
    setItem(key, value) {
      data.set(key, String(value))
    },
  }
}

/**
 * Create a discovery test harness aligned strictly with rc.4 `ClientModuleLoader`
 * (`manifest`, `entries`, `loadCache`, `activeRecords`, `importError`, `subscribeModules`).
 * Intentionally omits non-existent `loading` / `settled` fields.
 */
function makeDiscoveryEnv({
  bundles = [],
  initialModules = [],
  manifest = undefined,
  entries = undefined,
  importErrors = [],
  pluginManagerPresent = true,
  remoteAccessDenied = false,
} = {}) {
  const slotVersions = new Map([
    ['sidebar.panellist', 0],
    ['settings.section', 0],
    ['plugins.bundle.config', 0],
    ['plugins.row.config', 0],
  ])
  const slotEntries = new Map([
    ['sidebar.panellist', []],
    ['settings.section', []],
    ['plugins.bundle.config', []],
    ['plugins.row.config', []],
  ])
  const slotListeners = new Map()
  const localeListeners = new Set()
  const moduleListeners = new Set()
  const loadCache = new Map(initialModules.map((id) => [id, { loaded: true }]))
  const activeRecords = new Map()
  const importError = new Map(importErrors.map((id) => [id, new Error('import failed')]))
  let currentBundles = bundles

  const modulesService = {
    loadCache,
    activeRecords,
    ...(manifest !== undefined ? { manifest } : {}),
    ...(entries !== undefined ? { entries } : {}),
    importError,
    subscribeModules(listener) {
      moduleListeners.add(listener)
      return () => moduleListeners.delete(listener)
    },
  }

  let formSnapshot = {
    status: 'ready',
    writable: true,
    revision: 0,
    value: serializeSnapshotToHostConfig(createDefaultSnapshot()),
  }
  const formListeners = new Set()
  const form = {
    getSnapshot: () => formSnapshot,
    subscribe(listener) {
      formListeners.add(listener)
      return () => formListeners.delete(listener)
    },
    async mutate(ops) {
      const value = { ...formSnapshot.value }
      for (const op of ops) {
        if (op.op === 'set') value[op.path[0]] = op.value
      }
      formSnapshot = { ...formSnapshot, revision: formSnapshot.revision + 1, value }
      for (const l of [...formListeners]) l()
      return true
    },
    async set(field, value) {
      return form.mutate([{ op: 'set', path: [field], value }])
    },
  }

  const remoteAccess = remoteAccessDenied
    ? {
        whenAccess() {
          // Access denied: never invoke grant callback.
          return () => {}
        },
      }
    : undefined

  const ctx = {
    slots: {
      entriesOfSlot: (name) => slotEntries.get(name) ?? [],
      entries: (name) => slotEntries.get(name) ?? [],
      getVersion: (name) => slotVersions.get(name) ?? 0,
      subscribe(name, listener) {
        if (!slotListeners.has(name)) slotListeners.set(name, new Set())
        slotListeners.get(name).add(listener)
        return () => slotListeners.get(name)?.delete(listener)
      },
    },
    locale: {
      getSnapshot: () => ({ active: 'en', locales: [], revision: 0 }),
      subscribe(listener) {
        localeListeners.add(listener)
        return () => localeListeners.delete(listener)
      },
      resolveText: (text) => (typeof text === 'string' ? text : text.en ?? ''),
    },
    configForms: {
      get: (ns) => (ns === 'dsh-my-desktop' ? form : undefined),
    },
    get(name) {
      if (name === 'modules') return modulesService
      if (name === 'remoteAccess') return remoteAccess
      return undefined
    },
    on: () => () => {},
  }

  const bridgeListeners = new Set()
  let bridgeRev = 1
  const pluginManager = pluginManagerPresent
    ? {
        async listBundles() {
          return { ok: true, value: currentBundles }
        },
      }
    : undefined
  let bridgeSnap = Object.freeze({ pluginManager, revision: bridgeRev })
  const bridge = {
    getSnapshot: () => bridgeSnap,
    subscribe(listener) {
      bridgeListeners.add(listener)
      return () => bridgeListeners.delete(listener)
    },
    dispose() {
      bridgeListeners.clear()
    },
  }

  return {
    ctx,
    bridge,
    modulesService,
    addPanel(entry) {
      slotEntries.get('sidebar.panellist').push(entry)
      slotVersions.set('sidebar.panellist', (slotVersions.get('sidebar.panellist') ?? 0) + 1)
      for (const l of [...(slotListeners.get('sidebar.panellist') ?? [])]) l()
    },
    loadClientModule(moduleId) {
      loadCache.set(moduleId, { loaded: true })
      activeRecords.set(moduleId, { active: true })
      for (const l of [...moduleListeners]) l()
    },
    failClientModule(moduleId) {
      importError.set(moduleId, new Error('failed to import'))
      for (const l of [...moduleListeners]) l()
    },
    setBundles(nextBundles) {
      currentBundles = nextBundles
      bridgeRev += 1
      bridgeSnap = Object.freeze({ pluginManager, revision: bridgeRev })
      for (const l of [...bridgeListeners]) l()
    },
    getModuleSubscriberCount() {
      return moduleListeners.size
    },
  }
}

test('Phase 2.1: reconcileLayout preserves enabled+installed bundle in top-level slot & folder even when transiently classified as Class C', () => {
  const panels = [{ id: 'reader', label: 'Reader', order: 10, module: '@local/reader' }]
  const bundlesBeforeModules = [
    {
      name: '@local/reader',
      title: 'Reader',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasMetaTitle: true,
      hasClientModule: true,
      hasConfigUi: false,
      rowModules: ['@local/reader'],
    },
    {
      name: '@local/dsh-theme-pack',
      title: 'Theme Pack',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/dsh-theme-pack'],
    },
    {
      name: '@local/dsh-notes-ui',
      title: 'Notes UI',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/dsh-notes-ui'],
    },
    {
      name: '@local/dsh-pure-backend',
      title: 'Pure Backend',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/dsh-pure-backend'],
    },
  ]

  const savedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'bundle:@local/dsh-theme-pack', col: 4, row: 2 },
          {
            kind: 'folder',
            itemId: 'folder:work',
            title: 'Work',
            col: 1,
            row: 1,
            children: ['panel:reader', 'bundle:@local/dsh-notes-ui'],
          },
        ],
      },
    ],
  }

  const discoveredTransient = mergePluginSources(panels, bundlesBeforeModules)
  const reconciled = reconcileLayout(savedLayout, discoveredTransient, DEFAULT_VISIBILITY_CONFIG)
  assert.equal(validateLayoutInvariants(reconciled).valid, true)

  const themeLoc = findItemLocation(reconciled, 'bundle:@local/dsh-theme-pack')
  assert.ok(themeLoc, 'enabled+installed saved bundle must not be pruned before client module loads')
  assert.deepEqual({ col: themeLoc.item.col, row: themeLoc.item.row }, { col: 4, row: 2 })

  const folderLoc = findItemLocation(reconciled, 'folder:work')
  assert.ok(folderLoc && folderLoc.item.kind === 'folder', 'folder containing saved bundle must stay intact')
  assert.deepEqual(folderLoc.item.children, ['panel:reader', 'bundle:@local/dsh-notes-ui'])
  assert.deepEqual({ col: folderLoc.item.col, row: folderLoc.item.row }, { col: 1, row: 1 })

  assert.equal(findItemLocation(reconciled, 'bundle:@local/dsh-pure-backend'), null)
})

test('Phase 2.2: useDiscoveredApps subscribes to ctx.modules.subscribeModules, reclassifies on late module load, and preserves layout + folder', async () => {
  const env = makeDiscoveryEnv({
    bundles: [
      {
        name: '@local/dsh-reader',
        official: false,
        availability: 'profile',
        enabled: true,
        installed: true,
        meta: { title: 'Reader' },
        rows: [{ rowId: 'r1', moduleName: '@local/dsh-reader' }],
        overrides: [],
      },
      {
        name: '@local/dsh-theme-pack',
        official: false,
        availability: 'profile',
        enabled: true,
        installed: true,
        meta: { title: 'Theme Pack' },
        rows: [{ rowId: 'r2', moduleName: '@local/dsh-theme-pack' }],
        overrides: [],
      },
      {
        name: '@local/dsh-notes-ui',
        official: false,
        availability: 'profile',
        enabled: true,
        installed: true,
        meta: { title: 'Notes UI' },
        rows: [{ rowId: 'r3', moduleName: '@local/dsh-notes-ui' }],
        overrides: [],
      },
    ],
    initialModules: ['@local/dsh-reader'],
    manifest: [
      { id: '@local/dsh-reader' },
      { id: '@local/dsh-theme-pack' },
      { id: '@local/dsh-notes-ui' },
    ],
  })
  env.addPanel({
    component: () => null,
    options: { id: 'reader', label: 'Reader', order: 10 },
    module: '@local/dsh-reader',
  })

  const store = createMyDesktopStore(env.ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
  const savedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'bundle:@local/dsh-theme-pack', col: 5, row: 3 },
          {
            kind: 'folder',
            itemId: 'folder:daily',
            title: 'Daily',
            col: 2,
            row: 1,
            children: ['panel:reader', 'bundle:@local/dsh-notes-ui'],
          },
        ],
      },
    ],
  }
  store.setLayout(savedLayout)

  const runner = reactMod.__createHookRunner(() => useDiscoveredApps(env.ctx, env.bridge))
  runner.render()
  await flushMicrotasks()

  assert.ok(
    env.getModuleSubscriberCount() >= 1,
    'useDiscoveredApps must subscribe to ctx.modules.subscribeModules',
  )

  assert.equal(runner.result.bundlesSettled, true)
  assert.equal(runner.result.bundlesStatus, 'ready')
  assert.equal(runner.result.modulesSettled, false)
  store.reconcileWithApps(runner.result.apps, {
    allowPruneAndPersist:
      store.getSnapshot().hydrated &&
      runner.result.bundlesStatus === 'ready' &&
      runner.result.modulesSettled,
  })

  assert.ok(findItemLocation(store.getSnapshot().layout, 'bundle:@local/dsh-theme-pack'))
  assert.ok(findAppInFolders(store.getSnapshot().layout, 'bundle:@local/dsh-notes-ui'))

  const rendersBefore = runner.renderCount
  env.loadClientModule('@local/dsh-theme-pack/client')
  env.loadClientModule('@local/dsh-notes-ui')
  await flushMicrotasks()
  await waitQuietTick()

  assert.ok(
    runner.renderCount > rendersBefore,
    'subscribeModules notification must trigger hook re-computation',
  )
  assert.equal(runner.result.modulesSettled, true)

  const byId = new Map(runner.result.apps.map((app) => [app.itemId, app]))
  assert.equal(byId.get('bundle:@local/dsh-theme-pack')?.category, 'B')
  assert.equal(byId.get('bundle:@local/dsh-theme-pack')?.defaultVisible, true)
  assert.equal(byId.get('bundle:@local/dsh-notes-ui')?.category, 'B')
  assert.equal(byId.get('bundle:@local/dsh-notes-ui')?.defaultVisible, true)

  store.reconcileWithApps(runner.result.apps, {
    allowPruneAndPersist:
      store.getSnapshot().hydrated &&
      runner.result.bundlesStatus === 'ready' &&
      runner.result.modulesSettled,
  })
  const themeLoc = findItemLocation(store.getSnapshot().layout, 'bundle:@local/dsh-theme-pack')
  assert.deepEqual({ col: themeLoc?.item.col, row: themeLoc?.item.row }, { col: 5, row: 3 })
  const folderLoc = findItemLocation(store.getSnapshot().layout, 'folder:daily')
  assert.ok(folderLoc && folderLoc.item.kind === 'folder')
  assert.deepEqual(folderLoc.item.children, ['panel:reader', 'bundle:@local/dsh-notes-ui'])
  assert.deepEqual({ col: folderLoc.item.col, row: folderLoc.item.row }, { col: 2, row: 1 })

  runner.unmount()
  assert.equal(env.getModuleSubscriberCount(), 0, 'unmount must dispose subscribeModules listener')
  store.dispose()
})

test('Phase 2.3: reconcileLayout prunes entries ONLY when disabled, missing, or explicitly hidden', () => {
  const panels = [{ id: 'reader', label: 'Reader', order: 10, module: '@local/reader' }]
  const bundles = [
    {
      name: '@local/reader',
      title: 'Reader',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasClientModule: true,
      hasConfigUi: false,
      rowModules: ['@local/reader'],
    },
    {
      name: '@local/disabled-app',
      title: 'Disabled App',
      enabled: false,
      installed: true,
      official: false,
      availability: 'profile',
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/disabled-app'],
    },
    {
      name: '@local/missing-app',
      title: 'Missing App',
      enabled: true,
      installed: true,
      official: false,
      availability: 'missing',
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/missing-app'],
    },
    {
      name: '@local/hidden-app',
      title: 'Hidden App',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/hidden-app'],
    },
    {
      name: '@local/enabled-pending-app',
      title: 'Enabled Pending App',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/enabled-pending-app'],
    },
  ]

  const savedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'bundle:@local/disabled-app', col: 0, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/missing-app', col: 1, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/hidden-app', col: 2, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/enabled-pending-app', col: 3, row: 0 },
          {
            kind: 'folder',
            itemId: 'folder:mixed',
            title: 'Mixed',
            col: 4,
            row: 0,
            children: ['panel:reader', 'bundle:@local/disabled-app'],
          },
        ],
      },
    ],
  }

  const discovered = mergePluginSources(panels, bundles)
  const reconciled = reconcileLayout(savedLayout, discovered, {
    hiddenIds: ['bundle:@local/hidden-app'],
    shownBackgroundIds: [],
  })

  assert.equal(findItemLocation(reconciled, 'bundle:@local/disabled-app'), null)
  assert.equal(findItemLocation(reconciled, 'bundle:@local/missing-app'), null)
  assert.equal(findItemLocation(reconciled, 'bundle:@local/hidden-app'), null)

  assert.equal(findItemLocation(reconciled, 'folder:mixed'), null)
  const readerLoc = findItemLocation(reconciled, 'panel:reader')
  assert.deepEqual({ col: readerLoc?.item.col, row: readerLoc?.item.row }, { col: 4, row: 0 })

  const pendingLoc = findItemLocation(reconciled, 'bundle:@local/enabled-pending-app')
  assert.deepEqual({ col: pendingLoc?.item.col, row: pendingLoc?.item.row }, { col: 3, row: 0 })
})

test('Phase 2.4 (P1-2): rc.4 manifest/loadCache/importError contract keeps modulesSettled false until delayed panel materializes and quiet tick finishes', async () => {
  const env = makeDiscoveryEnv({
    bundles: [
      {
        name: '@local/dsh-late-panel',
        official: false,
        availability: 'profile',
        enabled: true,
        installed: true,
        meta: { title: 'Late Panel' },
        rows: [{ rowId: 'r1', moduleName: '@local/dsh-late-panel' }],
        overrides: [],
      },
    ],
    initialModules: [],
    manifest: [
      { id: '@local/dsh-late-panel' },
      { id: '@local/dsh-broken-plugin' },
    ],
  })

  const store = createMyDesktopStore(env.ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'folder',
            itemId: 'folder:kept',
            title: 'Kept',
            col: 4,
            row: 2,
            children: ['panel:late-panel', 'panel:other'],
          },
        ],
      },
    ],
  })

  const runner = reactMod.__createHookRunner(() => useDiscoveredApps(env.ctx, env.bridge))
  runner.render()
  await flushMicrotasks()

  // listBundles succeeded, but manifest entries have not materialized yet.
  assert.equal(runner.result.bundlesStatus, 'ready')
  assert.equal(runner.result.bundlesSettled, true)
  assert.equal(runner.result.modulesSettled, false)

  // Reconcile must NOT prune `panel:late-panel` or dissolve `folder:kept`.
  store.reconcileWithApps(runner.result.apps, {
    allowPruneAndPersist:
      store.getSnapshot().hydrated &&
      runner.result.bundlesStatus === 'ready' &&
      runner.result.modulesSettled,
  })
  assert.ok(findAppInFolders(store.getSnapshot().layout, 'panel:late-panel'))
  assert.ok(findItemLocation(store.getSnapshot().layout, 'folder:kept'))

  // Delayed panel registers and loads; broken plugin settles via importError.
  env.addPanel({
    component: () => null,
    options: { id: 'late-panel', label: 'Late Panel', order: 20 },
    module: '@local/dsh-late-panel',
  })
  env.addPanel({
    component: () => null,
    options: { id: 'other', label: 'Other', order: 30 },
  })
  env.loadClientModule('@local/dsh-late-panel')
  await flushMicrotasks()
  // Still waiting for `@local/dsh-broken-plugin`
  assert.equal(runner.result.modulesSettled, false)

  env.failClientModule('@local/dsh-broken-plugin')
  await flushMicrotasks()
  // Immediately after last entry settles, quiet tick has NOT elapsed yet.
  assert.equal(runner.result.modulesSettled, false)

  await waitQuietTick()
  assert.equal(runner.result.modulesSettled, true)

  store.reconcileWithApps(runner.result.apps, {
    allowPruneAndPersist:
      store.getSnapshot().hydrated &&
      runner.result.bundlesStatus === 'ready' &&
      runner.result.modulesSettled,
  })
  const folderLoc = findItemLocation(store.getSnapshot().layout, 'folder:kept')
  assert.ok(folderLoc && folderLoc.item.kind === 'folder')
  assert.deepEqual({ col: folderLoc.item.col, row: folderLoc.item.row }, { col: 4, row: 2 })
  assert.deepEqual(folderLoc.item.children, ['panel:late-panel', 'panel:other'])

  runner.unmount()
  store.dispose()
})

test('Phase 2.5 (P1-2): evaluateModulesLoaderState fails safe when loader lacks manifest and entries', () => {
  const absent = evaluateModulesLoaderState(undefined)
  assert.equal(absent.canProveSettled, false)
  assert.equal(absent.allSettled, false)

  const unprovable = evaluateModulesLoaderState({
    loadCache: new Map([['@local/a', {}]]),
    activeRecords: new Map(),
    importError: new Map(),
  })
  assert.equal(unprovable.canProveSettled, false)
  assert.equal(unprovable.allSettled, false)

  const provablePending = evaluateModulesLoaderState({
    manifest: [{ id: '@local/a' }, { id: '@local/b' }],
    loadCache: new Map([['@local/a/client', {}]]),
    importError: new Map(),
  })
  assert.equal(provablePending.canProveSettled, true)
  assert.equal(provablePending.allSettled, false)
  assert.equal(provablePending.pendingCount, 1)

  const provableDone = evaluateModulesLoaderState({
    manifest: [{ id: '@local/a' }, { id: '@local/b', enabled: false }, { id: '@local/c' }],
    loadCache: new Map([['@local/a/client', {}]]),
    importError: new Map([['@local/c', new Error('boom')]]),
  })
  assert.equal(provableDone.canProveSettled, true)
  assert.equal(provableDone.allSettled, true)
  assert.equal(provableDone.pendingCount, 0)
})

test('Phase 2.6 (P3-3): Plugin Manager absent or access denied enters stable non-pruning terminal state that persists additions without deleting saved items', async () => {
  for (const scenario of [
    { name: 'unavailable', pluginManagerPresent: false, remoteAccessDenied: false },
    { name: 'denied', pluginManagerPresent: true, remoteAccessDenied: true },
  ]) {
    const env = makeDiscoveryEnv({
      pluginManagerPresent: scenario.pluginManagerPresent,
      remoteAccessDenied: scenario.remoteAccessDenied,
      manifest: [],
    })
    env.addPanel({
      component: () => null,
      options: { id: 'plugins', label: 'Plugins', order: 10 },
    })

    const store = createMyDesktopStore(env.ctx, { storage: makeMemoryStorage(), debounceMs: 5 })
    store.setLayout({
      version: 1,
      pages: [
        {
          id: 'page-1',
          items: [{ kind: 'app', itemId: 'bundle:@local/saved-bundle', col: 3, row: 2 }],
        },
      ],
    })

    const runner = reactMod.__createHookRunner(() => useDiscoveredApps(env.ctx, env.bridge))
    runner.render()
    await flushMicrotasks()

    assert.equal(runner.result.bundlesStatus, scenario.name)
    assert.equal(runner.result.bundlesSettled, true)
    assert.equal(runner.result.modulesSettled, false)

    store.reconcileWithApps(runner.result.apps, {
      allowPruneAndPersist:
        store.getSnapshot().hydrated &&
        runner.result.bundlesStatus === 'ready' &&
        runner.result.modulesSettled,
      allowPersistAdditions:
        store.getSnapshot().hydrated &&
        (runner.result.bundlesStatus === 'unavailable' ||
          runner.result.bundlesStatus === 'denied'),
    })

    // Existing saved bundle MUST NOT be pruned.
    assert.ok(findItemLocation(store.getSnapshot().layout, 'bundle:@local/saved-bundle'))
    // Newly discovered Class A app MUST be appended.
    assert.ok(findItemLocation(store.getSnapshot().layout, 'panel:plugins'))

    runner.unmount()
    store.dispose()
  }
})

test('Phase 2.7 (P0-1): evaluateModulesLoaderState handles cyclic, self-referential, deep, and throwing rc.4 loader shapes without crashing', async () => {
  // 1. Exact rc.4 shape: loader.entries.modules = loader (alternating entries <-> modules cycle)
  const cyclicLoader = {
    loadCache: new Map([['@local/a', {}]]),
    activeRecords: new Map(),
    importError: new Map(),
    entries: undefined,
  }
  cyclicLoader.entries = {
    '@local/a': { id: '@local/a' },
    modules: cyclicLoader,
  }
  const cyclicLoaderState = evaluateModulesLoaderState(cyclicLoader)
  assert.equal(cyclicLoaderState.canProveSettled, true)
  assert.equal(cyclicLoaderState.allSettled, true)
  assert.equal(cyclicLoaderState.expectedCount, 1)
  assert.equal(cyclicLoaderState.pendingCount, 0)

  // 2. manifest.entries.modules = manifest
  const cyclicManifest = { entries: undefined }
  cyclicManifest.entries = {
    '@local/b': { id: '@local/b' },
    modules: cyclicManifest,
  }
  const cyclicManifestState = evaluateModulesLoaderState({
    manifest: cyclicManifest,
    loadCache: new Map([['@local/b', {}]]),
    importError: new Map(),
  })
  assert.equal(cyclicManifestState.canProveSettled, true)
  assert.equal(cyclicManifestState.allSettled, true)
  assert.equal(cyclicManifestState.expectedCount, 1)

  // 3. Direct self-referential manifest / entries objects
  const selfRef = { '@local/c': { id: '@local/c' } }
  selfRef.entries = selfRef
  selfRef.modules = selfRef
  const selfRefState = evaluateModulesLoaderState({
    manifest: selfRef,
    entries: selfRef,
    loadCache: new Map([['@local/c', {}]]),
    importError: new Map(),
  })
  assert.equal(selfRefState.canProveSettled, true)
  assert.equal(selfRefState.allSettled, true)
  assert.equal(selfRefState.expectedCount, 1)

  // 4. Mutual 2-node cycle with no entries
  const nodeA = {}
  const nodeB = { modules: nodeA }
  nodeA.entries = nodeB
  assert.doesNotThrow(() => {
    evaluateModulesLoaderState({
      manifest: nodeA,
      loadCache: new Map(),
      importError: new Map(),
    })
  })

  // 5. Wrapper nesting deeper than max depth terminates cleanly
  let deep = [{ id: '@local/too-deep' }]
  for (let i = 0; i < 10; i += 1) {
    deep = { entries: deep }
  }
  assert.doesNotThrow(() => {
    const deepState = evaluateModulesLoaderState({
      manifest: deep,
      loadCache: new Map(),
      importError: new Map(),
    })
    assert.equal(deepState.expectedCount, 0)
  })

  // 6. Malformed throwing getter degrades safely to unprovable instead of crashing render
  const throwingLoader = {
    get manifest() {
      throw new TypeError('unexpected host loader shape')
    },
  }
  const throwingState = evaluateModulesLoaderState(throwingLoader)
  assert.equal(throwingState.canProveSettled, false)
  assert.equal(throwingState.allSettled, false)

  // 7. Valid manifest/entries wrappers still settle properly
  const wrappedEntriesState = evaluateModulesLoaderState({
    manifest: { entries: [{ id: '@local/one' }, { id: '@local/two' }] },
    entries: { modules: [{ id: '@local/three' }] },
    loadCache: new Map([['@local/one', {}], ['@local/two/client', {}]]),
    importError: new Map([['@local/three', new Error('failed')]]),
  })
  assert.equal(wrappedEntriesState.canProveSettled, true)
  assert.equal(wrappedEntriesState.allSettled, true)
  assert.equal(wrappedEntriesState.expectedCount, 3)

  // 8. Manifest with cyclic/empty `entries` alongside real `modules` traverses both
  const mixedManifest = {
    entries: undefined,
    modules: [{ id: '@local/real' }],
  }
  mixedManifest.entries = { modules: mixedManifest }
  const mixedState = evaluateModulesLoaderState({
    manifest: mixedManifest,
    loadCache: new Map(),
    importError: new Map(),
  })
  assert.equal(mixedState.canProveSettled, true)
  assert.equal(mixedState.allSettled, false)
  assert.equal(mixedState.expectedCount, 1)
  assert.equal(mixedState.pendingCount, 1)

  const emptyEntriesWithModulesState = evaluateModulesLoaderState({
    manifest: { entries: {}, modules: [{ id: '@local/from-modules' }] },
    loadCache: new Map([['@local/from-modules', {}]]),
    importError: new Map(),
  })
  assert.equal(emptyEntriesWithModulesState.canProveSettled, true)
  assert.equal(emptyEntriesWithModulesState.allSettled, true)
  assert.equal(emptyEntriesWithModulesState.expectedCount, 1)

  // 9. `manifest: null` or non-object `entries` method fail safe instead of claiming settled
  const nullManifestState = evaluateModulesLoaderState({
    manifest: null,
    loadCache: new Map(),
    importError: new Map(),
  })
  assert.equal(nullManifestState.canProveSettled, false)
  assert.equal(nullManifestState.allSettled, false)

  const fnEntriesState = evaluateModulesLoaderState({
    entries: () => [],
    loadCache: new Map(),
    importError: new Map(),
  })
  assert.equal(fnEntriesState.canProveSettled, false)
  assert.equal(fnEntriesState.allSettled, false)

  // 10. useDiscoveredApps renders without throwing when ctx.get('modules') is cyclic
  const env = makeDiscoveryEnv({ manifest: cyclicManifest, entries: cyclicLoader.entries })
  cyclicLoader.entries.modules = env.modulesService
  const runner = reactMod.__createHookRunner(() => useDiscoveredApps(env.ctx, env.bridge))
  assert.doesNotThrow(() => runner.render())
  await flushMicrotasks()
  runner.unmount()
})

test('Phase 2.8 (P2-3): sanitizePluginIconUrl enforces protocol whitelist and useDiscoveredApps strips unsafe bundle.meta.icon URLs', async () => {
  const validUrls = [
    'data:image/png;base64,iVBORw0KGgo=',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    'data:image/svg+xml;charset=utf-8;base64,PHN2Zz48L3N2Zz4=',
    'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
    'data:image/webp;base64,UklGRh4AAABXRUJQ',
    'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
    'data:image/avif;base64,AAAAIGZ0eXBhdmlm',
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"></svg>',
    'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" font="sans-serif" data-iconname="demo" aria-controls="panel"></svg>',
    'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3C%2Fsvg%3E',
    '/assets/icon.png',
    '/plugins/demo/icon.svg?v=1',
  ]
  for (const url of validUrls) {
    assert.equal(sanitizePluginIconUrl(url), url, `expected valid iconUrl to pass: ${url}`)
  }

  const invalidUrls = [
    'https://evil.test/x.png',
    'http://evil.test/x.png',
    '//evil.test/x.png',
    '/\\evil.test/x.png',
    'javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'data:image/svg+xml,<svg onload=alert(1)></svg>',
    'data:image/svg+xml,<svg/onload=alert(1)></svg>',
    'data:image/svg+xml,%3Cscript%3Ealert(1)%3C/script%3E',
    'data:image/svg+xml,<svg><foreignObject></foreignObject></svg>',
    'data:image/png;base64,',
    'data:image/x-icon;base64,AAAA',
    'file:///etc/passwd',
    'blob:https://example.com/1234',
    ' /assets/icon.png',
    '/assets/icon.png\n',
    '/assets/my icon.png',
    'data:image/svg+xml,%E0%A4%A',
    '',
    null,
    undefined,
    42,
  ]
  for (const url of invalidUrls) {
    assert.equal(sanitizePluginIconUrl(url), undefined, `expected invalid iconUrl to be rejected: ${String(url)}`)
  }

  const safeDataUrl = 'data:image/png;base64,iVBORw0KGgo='
  const env = makeDiscoveryEnv({
    bundles: [
      {
        name: '@local/evil-icon',
        official: false,
        availability: 'profile',
        enabled: true,
        installed: true,
        meta: { title: 'Evil Icon', icon: 'https://evil.test/x.png' },
        rows: [{ rowId: 'r1', moduleName: '@local/evil-icon' }],
        overrides: [],
      },
      {
        name: '@local/safe-icon',
        official: false,
        availability: 'profile',
        enabled: true,
        installed: true,
        meta: { title: 'Safe Icon', icon: safeDataUrl },
        rows: [{ rowId: 'r2', moduleName: '@local/safe-icon' }],
        overrides: [],
      },
    ],
    initialModules: ['@local/evil-icon', '@local/safe-icon'],
    manifest: [{ id: '@local/evil-icon' }, { id: '@local/safe-icon' }],
  })
  const runner = reactMod.__createHookRunner(() => useDiscoveredApps(env.ctx, env.bridge))
  runner.render()
  await flushMicrotasks()
  const byId = new Map(runner.result.apps.map((app) => [app.itemId, app]))
  assert.equal(byId.get('bundle:@local/evil-icon')?.iconUrl, undefined)
  assert.equal(byId.get('bundle:@local/safe-icon')?.iconUrl, safeDataUrl)
  runner.unmount()
})
