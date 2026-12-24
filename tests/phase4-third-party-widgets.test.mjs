import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { MY_DESKTOP_WIDGET_SLOT } from '../src/shared/types.ts'
import {
  DEFAULT_VISIBILITY_CONFIG,
  reconcileLayout,
} from '../src/shared/plugin-merge.ts'
import * as sharedIndex from '../src/shared/index.ts'
import { EN_DICTIONARY, ZH_DICTIONARY } from '../src/client/i18n/dictionaries.ts'
import {
  MAX_WIDGET_DESCRIPTION_LENGTH,
  MAX_WIDGET_IDENTIFIER_LENGTH,
  MAX_WIDGET_SETTING_LABEL_LENGTH,
  MAX_WIDGET_SETTING_OPTIONS,
  MAX_WIDGET_SETTING_UNIT_LENGTH,
  MAX_WIDGET_TITLE_LENGTH,
  createMyDesktopWidgetRegistry,
  scheduleWhenServiceActive,
} from '../src/client/widgets/widget-registry.ts'
import * as widgetHelpers from '../src/client/widgets/widget-helpers.ts'

const reactStubUrl = 'my-desktop-phase4-test:react'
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

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

/**
 * Harness simulating DSH's SlotRegistry with multiple entries sharing the same
 * `options.id`, entry-level abdication, winner promotion, and hot replacement.
 */
function createWinnerRegistryHarness() {
  const slotEntries = []
  const abdicatedEntries = new Set()
  const slotListeners = new Set()
  const localeListeners = new Set()
  const errorListeners = new Set()

  const emitSlotChange = () => {
    for (const listener of [...slotListeners]) listener()
  }

  const getWinners = () => {
    const seen = new Set()
    const winners = []
    for (const entry of slotEntries) {
      if (abdicatedEntries.has(entry)) continue
      const id = entry.options.id
      if (typeof id === 'string' && seen.has(id)) continue
      if (typeof id === 'string') seen.add(id)
      winners.push(entry)
    }
    return winners
  }

  const ctx = {
    slots: {
      entries(name) {
        return name === MY_DESKTOP_WIDGET_SLOT ? [...slotEntries] : []
      },
      entriesOfSlot(name) {
        return name === MY_DESKTOP_WIDGET_SLOT ? getWinners() : []
      },
      subscribe(name, listener) {
        if (name !== MY_DESKTOP_WIDGET_SLOT) return () => {}
        slotListeners.add(listener)
        return () => slotListeners.delete(listener)
      },
      onEntryError(listener) {
        errorListeners.add(listener)
        return () => errorListeners.delete(listener)
      },
    },
    locale: {
      subscribe(listener) {
        localeListeners.add(listener)
        return () => localeListeners.delete(listener)
      },
    },
  }

  return {
    ctx,
    addEntry(entry) {
      slotEntries.push(entry)
      emitSlotChange()
      return entry
    },
    replaceEntry(oldEntry, newEntry) {
      const idx = slotEntries.indexOf(oldEntry)
      if (idx >= 0) {
        slotEntries.splice(idx, 1, newEntry)
      } else {
        slotEntries.push(newEntry)
      }
      abdicatedEntries.delete(oldEntry)
      emitSlotChange()
      return newEntry
    },
    removeEntry(entry) {
      const idx = slotEntries.indexOf(entry)
      if (idx >= 0) {
        slotEntries.splice(idx, 1)
        abdicatedEntries.delete(entry)
        emitSlotChange()
      }
    },
    triggerEntryError(entry, error, abdicated = true) {
      if (abdicated) abdicatedEntries.add(entry)
      for (const listener of [...errorListeners]) {
        listener(MY_DESKTOP_WIDGET_SLOT, entry, error, { abdicated })
      }
    },
  }
}

function createMockStoreCtx(initialHostValue) {
  let snapshot = {
    status: 'ready',
    value: initialHostValue,
    base: {},
    user: initialHostValue,
    revision: 1,
    writable: true,
  }
  const listeners = new Set()
  const writes = []
  const form = {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    mutate: async (ops) => {
      writes.push(ops)
      const next = { ...snapshot.value }
      for (const op of ops) {
        if (op.op === 'set' && op.path.length === 1) {
          next[op.path[0]] = op.value
        }
      }
      snapshot = { ...snapshot, value: next, user: next, revision: snapshot.revision + 1 }
      return true
    },
    set: async (field, value) => {
      writes.push([{ op: 'set', path: [field], value }])
      snapshot = {
        ...snapshot,
        value: { ...snapshot.value, [field]: value },
        revision: snapshot.revision + 1,
      }
      return true
    },
  }
  return {
    writes,
    ctx: {
      configForms: {
        get: () => form,
      },
    },
  }
}

// ---------------------------------------------------------------------------
// 1. Gallery preview isolation: never routes through shared abdicate-prone renderSlot
// ---------------------------------------------------------------------------

test('Phase 4.1 / P2-10: WidgetGalleryDrawer isolates previews in PreviewErrorBoundary without abdicating shared renderSlot', async () => {
  const gallerySrc = await readFile(
    resolve(ROOT, 'src/client/widgets/WidgetGalleryDrawer.tsx'),
    'utf8',
  )
  const indexSrc = await readFile(resolve(ROOT, 'src/client/index.tsx'), 'utf8')

  assert.ok(
    gallerySrc.includes('registry.getSlotEntry(widget.id)') &&
      gallerySrc.includes('isValidReactElementType(slotEntry.component)') &&
      gallerySrc.includes('isPreview: true') &&
      gallerySrc.includes('<PreviewErrorBoundary'),
    'WidgetLivePreviewStage must render previews via registry.getSlotEntry inside PreviewErrorBoundary with isPreview: true',
  )
  assert.ok(
    !gallerySrc.includes('renderSlot('),
    'WidgetGalleryDrawer must NOT call shared renderSlot() in previews so preview crashes never abdicate desktop entries',
  )
  assert.ok(
    gallerySrc.includes('GalleryDrawerErrorBoundary'),
    'WidgetGalleryDrawer must wrap drawer content in a drawer-level ErrorBoundary',
  )
  assert.ok(
    !gallerySrc.includes('function isPreviewComponentFn('),
    'WidgetGalleryDrawer must not gate preview rendering on typeof value === "function"',
  )
  assert.ok(
    indexSrc.includes('<WidgetGalleryDrawer'),
    'src/client/index.tsx must mount WidgetGalleryDrawer',
  )
})

// ---------------------------------------------------------------------------
// 2. Abdicated retry: valid React element types, slot props forwarding, degraded reload
// ---------------------------------------------------------------------------

test('Phase 4.2: isValidReactElementType accepts function, class, memo, forwardRef, lazy and rejects invalid types', () => {
  assert.equal(
    typeof widgetHelpers.isValidReactElementType,
    'function',
    'widget-helpers must export isValidReactElementType',
  )
  const isValid = widgetHelpers.isValidReactElementType

  const FnComp = () => null
  class ClassComp {
    render() {
      return null
    }
  }
  const MemoComp = { $$typeof: Symbol.for('react.memo'), type: FnComp }
  const ForwardRefComp = { $$typeof: Symbol.for('react.forward_ref'), render: FnComp }
  const LazyComp = { $$typeof: Symbol.for('react.lazy'), _payload: null }

  assert.equal(isValid(FnComp), true)
  assert.equal(isValid(ClassComp), true)
  assert.equal(isValid(MemoComp), true)
  assert.equal(isValid(ForwardRefComp), true)
  assert.equal(isValid(LazyComp), true)

  assert.equal(isValid(null), false)
  assert.equal(isValid(undefined), false)
  assert.equal(isValid('div'), false)
  assert.equal(isValid(42), false)
  assert.equal(isValid({}), false)
  assert.equal(isValid({ $$typeof: Symbol.for('react.element') }), false)
})

test('Phase 4.2: extractForwardableSlotProps forwards host hooks/props and strips parent-only keys', () => {
  assert.equal(
    typeof widgetHelpers.extractForwardableSlotProps,
    'function',
    'widget-helpers must export extractForwardableSlotProps',
  )
  const useTheme = () => ({})
  const renderFactorySlot = () => null
  const customHostKit = { version: 2 }

  const forwarded = widgetHelpers.extractForwardableSlotProps({
    useTheme,
    renderFactorySlot,
    customHostKit,
    renderSlot: () => null,
    SessionProvider: () => null,
    t: (k) => k,
    children: null,
    undefinedProp: undefined,
  })

  assert.equal(forwarded.useTheme, useTheme)
  assert.equal(forwarded.renderFactorySlot, renderFactorySlot)
  assert.equal(forwarded.customHostKit, customHostKit)
  assert.equal('renderSlot' in forwarded, false)
  assert.equal('SessionProvider' in forwarded, false)
  assert.equal('t' in forwarded, false)
  assert.equal('children' in forwarded, false)
  assert.equal('undefinedProp' in forwarded, false)
})

test('Phase 4.2: resolveAbdicatedRetryStrategy never falls back to blank abdicated renderSlot', () => {
  assert.equal(
    typeof widgetHelpers.resolveAbdicatedRetryStrategy,
    'function',
    'widget-helpers must export resolveAbdicatedRetryStrategy',
  )
  const resolveStrategy = widgetHelpers.resolveAbdicatedRetryStrategy
  const MemoComp = { $$typeof: Symbol.for('react.memo'), type: () => null }

  assert.equal(
    resolveStrategy({
      isAbdicated: false,
      directRetryMode: false,
      component: MemoComp,
      hasRenderSlot: true,
    }),
    'render-slot',
  )

  assert.equal(
    resolveStrategy({
      isAbdicated: true,
      directRetryMode: true,
      component: MemoComp,
      hasRenderSlot: true,
    }),
    'direct-component',
  )

  assert.equal(
    resolveStrategy({
      isAbdicated: true,
      directRetryMode: true,
      component: { invalid: true },
      hasRenderSlot: true,
    }),
    'degraded-reload',
  )
})

test('Phase 4.2: WidgetCard & WidgetErrorBoundary support React.memo/forwardRef direct retry and explicit reload degradation', async () => {
  const cardSrc = await readFile(resolve(ROOT, 'src/client/widgets/WidgetCard.tsx'), 'utf8')
  const boundarySrc = await readFile(
    resolve(ROOT, 'src/client/widgets/WidgetErrorBoundary.tsx'),
    'utf8',
  )

  assert.ok(
    !cardSrc.includes('function isReactComponentFn('),
    'WidgetCard must not restrict direct retry to typeof value === "function"',
  )
  assert.ok(
    cardSrc.includes('resolveAbdicatedRetryStrategy') || cardSrc.includes('isValidReactElementType'),
    'WidgetCard must use React element type / abdicated retry strategy helper',
  )
  assert.ok(
    boundarySrc.includes('widget.error.reload') && boundarySrc.includes('onReload'),
    'WidgetErrorBoundary/WidgetCrashFallback must expose explicit reload action when host context cannot be reproduced',
  )
  assert.ok(ZH_DICTIONARY['widget.error.reload'], 'Missing ZH widget.error.reload')
  assert.ok(EN_DICTIONARY['widget.error.reload'], 'Missing EN widget.error.reload')
  assert.ok(ZH_DICTIONARY['widget.error.degradedHint'], 'Missing ZH widget.error.degradedHint')
  assert.ok(EN_DICTIONARY['widget.error.degradedHint'], 'Missing EN widget.error.degradedHint')
})

// ---------------------------------------------------------------------------
// 3. Entry/winner-scoped crash records: new live winner invalidates stale crash
// ---------------------------------------------------------------------------

test('Phase 4.3: stale crash on abdicated entry is invalidated when a healthy live winner takes over same widget id', () => {
  const harness = createWinnerRegistryHarness()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)

  const badEntry = harness.addEntry({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third:weather', label: 'Weather Bad' },
    component: () => null,
    module: '@community/weather-bad',
  })
  const healthyFallbackEntry = harness.addEntry({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third:weather', label: 'Weather Healthy' },
    component: () => null,
    module: '@community/weather-healthy',
  })

  // badEntry throws and abdicates; healthyFallbackEntry is immediately the live winner in entriesOfSlot
  harness.triggerEntryError(badEntry, new Error('Bad entry exploded'), true)

  assert.equal(registry.isSlotLive('third:weather'), true)
  assert.equal(registry.isSlotAbdicated('third:weather'), false)
  assert.equal(registry.getSlotEntry('third:weather'), healthyFallbackEntry)
  assert.equal(
    registry.getSlotCrash('third:weather'),
    undefined,
    'Old crash from abdicated entry must NOT mask healthy live winner',
  )
  assert.equal(
    registry.getSlotCrash('third:weather', 'widget:third:weather:inst-1'),
    undefined,
    'Per-instance lookup must NOT return stale crash once a healthy winner took over',
  )

  registry.dispose()
})

test('Phase 4.3: replacing a crashed entry with a new entry of the same id invalidates old crash records', () => {
  const harness = createWinnerRegistryHarness()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)

  const entryV1 = harness.addEntry({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third:notes', label: 'Notes v1' },
    component: () => null,
    module: '@community/notes',
  })

  harness.triggerEntryError(entryV1, new Error('v1 crash'), true)
  assert.equal(registry.getSlotCrash('third:notes')?.message, 'v1 crash')
  assert.equal(
    registry.getSlotCrash('third:notes', 'widget:third:notes:1')?.message,
    'v1 crash',
  )
  registry.recordInstanceCrash('third:notes', 'widget:third:notes:1', 'v1 instance crash')

  // Hot-reload / plugin upgrade atomically swaps entryV1 -> entryV2 keeping the same widget id
  const entryV2 = {
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third:notes', label: 'Notes v2' },
    component: () => null,
    module: '@community/notes',
  }
  harness.replaceEntry(entryV1, entryV2)

  assert.equal(registry.isSlotLive('third:notes'), true)
  assert.equal(registry.getSlotEntry('third:notes'), entryV2)
  assert.equal(
    registry.getSlotCrash('third:notes'),
    undefined,
    'Slot crash from entryV1 must be cleared when entryV2 becomes live winner',
  )
  assert.equal(
    registry.getSlotCrash('third:notes', 'widget:third:notes:1'),
    undefined,
    'Instance crash recorded against entryV1 must be invalidated when entryV2 takes over',
  )

  registry.dispose()
})

// ---------------------------------------------------------------------------
// 4. Missing widgets are NOT auto-deleted; explicit cleanup in Desktop Manager
// ---------------------------------------------------------------------------

test('Phase 4.4: reconcileLayout never auto-deletes missing widgets so re-enabling plugin restores them', () => {
  const savedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'widget',
            itemId: 'widget:third:weather:w1',
            widgetId: 'third:weather',
            size: '2x2',
            col: 1,
            row: 1,
            config: { city: 'Singapore' },
          },
        ],
      },
    ],
  }

  // Even if registeredWidgetIds does NOT include third:weather, reconcileLayout MUST keep it
  const reconciledWhileDisabled = reconcileLayout(
    savedLayout,
    [],
    DEFAULT_VISIBILITY_CONFIG,
    new Set(['my-desktop:clock']),
  )

  const preserved = reconciledWhileDisabled.pages[0]?.items.find(
    (item) => item.itemId === 'widget:third:weather:w1',
  )
  assert.ok(preserved, 'Missing widget must NOT be auto-deleted during reconcileLayout')
  assert.equal(preserved.kind, 'widget')
  assert.deepEqual(
    { col: preserved.col, row: preserved.row, size: preserved.size, config: preserved.config },
    { col: 1, row: 1, size: '2x2', config: { city: 'Singapore' } },
  )
})

test('Phase 4.4: explicit findMissingWidgetItems & store.pruneMissingWidgets remove only unavailable widgets', () => {
  assert.equal(
    typeof sharedIndex.findMissingWidgetItems,
    'function',
    'shared/index.ts must export findMissingWidgetItems',
  )
  assert.equal(
    typeof sharedIndex.pruneMissingWidgets,
    'function',
    'shared/index.ts must export pruneMissingWidgets',
  )

  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'widget',
            itemId: 'widget:my-desktop:clock:1',
            widgetId: 'my-desktop:clock',
            size: '2x2',
            col: 0,
            row: 0,
          },
          {
            kind: 'widget',
            itemId: 'widget:third:dead:1',
            widgetId: 'third:dead',
            size: '2x1',
            col: 2,
            row: 0,
          },
        ],
      },
      {
        id: 'page-2',
        items: [
          {
            kind: 'widget',
            itemId: 'widget:third:dead:2',
            widgetId: 'third:dead-2',
            size: '2x2',
            col: 0,
            row: 0,
          },
        ],
      },
    ],
  }

  const liveIds = new Set(['my-desktop:clock'])
  const missing = sharedIndex.findMissingWidgetItems(layout, liveIds)
  assert.deepEqual(
    missing.map((w) => w.itemId),
    ['widget:third:dead:1', 'widget:third:dead:2'],
  )

  const { ctx } = createMockStoreCtx({
    layoutJson: JSON.stringify(layout),
  })
  const store = createMyDesktopStore(ctx, { storage: null, debounceMs: 5 })
  assert.equal(typeof store.pruneMissingWidgets, 'function', 'store must expose pruneMissingWidgets')

  const removedCount = store.pruneMissingWidgets(liveIds)
  assert.equal(removedCount, 2)

  const nextLayout = store.getSnapshot().layout
  assert.equal(nextLayout.pages.length, 1, 'Empty trailing page after pruning should be cleaned up')
  assert.deepEqual(
    nextLayout.pages[0].items.map((item) => item.itemId),
    ['widget:my-desktop:clock:1'],
  )

  // Second call is a no-op
  assert.equal(store.pruneMissingWidgets(liveIds), 0)
  store.dispose()
})

test('Phase 4.4: DesktopManagerModal & i18n expose explicit cleanup action for unavailable widgets', async () => {
  const managerSrc = await readFile(
    resolve(ROOT, 'src/client/settings/DesktopManagerModal.tsx'),
    'utf8',
  )
  const indexSrc = await readFile(resolve(ROOT, 'src/client/index.tsx'), 'utf8')

  assert.ok(
    managerSrc.includes('missingWidgetCount') && managerSrc.includes('onPruneMissingWidgets'),
    'DesktopManagerModal must accept missingWidgetCount and onPruneMissingWidgets',
  )
  assert.ok(
    managerSrc.includes('manager.pruneWidgetsTitle') &&
      managerSrc.includes('manager.pruneWidgetsButton'),
    'DesktopManagerModal must render explicit cleanup control for unavailable widgets',
  )
  assert.ok(
    indexSrc.includes('onPruneMissingWidgets') && indexSrc.includes('missingWidgetCount'),
    'src/client/index.tsx must wire missingWidgetCount and onPruneMissingWidgets into DesktopManagerModal',
  )

  const requiredKeys = [
    'manager.pruneWidgetsTitle',
    'manager.pruneWidgetsDescWithCount',
    'manager.pruneWidgetsDescEmpty',
    'manager.pruneWidgetsButton',
    'toast.missingWidgetsPruned',
  ]
  for (const key of requiredKeys) {
    assert.ok(ZH_DICTIONARY[key], `Missing ZH key: ${key}`)
    assert.ok(EN_DICTIONARY[key], `Missing EN key: ${key}`)
  }
})

// ---------------------------------------------------------------------------
// 5. Phase 3 Hardening: P1-6 Cordis LOADING->ACTIVE timing & hot-reload,
//    P2-10 preview isolation & metadata validation, P2-11 2x1 compact fallback,
//    P3-8 duplicate widget ID stack & reserved my-desktop: namespace
// ---------------------------------------------------------------------------

/**
 * Minimal Cordis-faithful runtime simulating strict `ctx.get(service)`:
 * while a plugin's fiber is `LOADING` (inside `apply()`), `ctx.get(name)` returns
 * `undefined` even after `ctx.reflect.provide(name, value)`. Only after `apply()`
 * completes and the fiber transitions to `ACTIVE` does `ctx.get(name)` return the
 * live service and emit `internal/service`.
 */
function createCordisTimingHarness() {
  const services = new Map()
  const eventListeners = new Map()
  const slotEntries = new Map()
  const slotInjectors = new Map()
  const slotSubs = new Map()

  const emit = (event, ...args) => {
    const set = eventListeners.get(event)
    if (!set) return
    for (const fn of [...set]) fn(...args)
  }

  const emitSlot = (name) => {
    const set = slotSubs.get(name)
    if (!set) return
    for (const fn of [...set]) fn()
  }

  const declaredChildSlots = new Set(['main'])

  const slots = {
    inject(slotName, factory) {
      let activeDisposer = null
      const injector = {
        mount() {
          if (activeDisposer !== null) return
          activeDisposer = factory() ?? (() => {})
        },
        unmount() {
          if (activeDisposer === null) return
          const fn = activeDisposer
          activeDisposer = null
          fn()
        },
      }
      let list = slotInjectors.get(slotName)
      if (!list) {
        list = new Set()
        slotInjectors.set(slotName, list)
      }
      list.add(injector)
      if (declaredChildSlots.has(slotName)) {
        injector.mount()
      }
      return () => {
        injector.unmount()
        list.delete(injector)
      }
    },
    register(options, component) {
      const name = options.name
      let entries = slotEntries.get(name)
      if (!entries) {
        entries = []
        slotEntries.set(name, entries)
      }
      const entry = { options, component, module: options._module }
      entries.push(entry)
      emitSlot(name)

      const childNames = options.children ? Object.keys(options.children) : []
      for (const child of childNames) {
        declaredChildSlots.add(child)
        const waiting = slotInjectors.get(child)
        if (waiting) {
          for (const inj of [...waiting]) inj.mount()
        }
      }

      return () => {
        const idx = entries.indexOf(entry)
        if (idx >= 0) entries.splice(idx, 1)
        emitSlot(name)
        for (const child of childNames) {
          declaredChildSlots.delete(child)
          const waiting = slotInjectors.get(child)
          if (waiting) {
            for (const inj of [...waiting]) inj.unmount()
          }
        }
      }
    },
    entries(name) {
      return [...(slotEntries.get(name) ?? [])]
    },
    entriesOfSlot(name) {
      return [...(slotEntries.get(name) ?? [])]
    },
    subscribe(name, listener) {
      let set = slotSubs.get(name)
      if (!set) {
        set = new Set()
        slotSubs.set(name, set)
      }
      set.add(listener)
      return () => set.delete(listener)
    },
    onEntryError() {
      return () => {}
    },
  }

  const locale = {
    subscribe() {
      return () => {}
    },
  }

  const createPluginCtx = () => {
    const fiber = { state: 'LOADING' }
    const effects = []
    const ctx = {
      slots,
      locale,
      get(name) {
        const rec = services.get(name)
        if (!rec || rec.fiber.state !== 'ACTIVE') return undefined
        return rec.value
      },
      on(event, listener) {
        let set = eventListeners.get(event)
        if (!set) {
          set = new Set()
          eventListeners.set(event, set)
        }
        set.add(listener)
        return () => set.delete(listener)
      },
      reflect: {
        provide(name, value) {
          const rec = { value, fiber }
          services.set(name, rec)
          return () => {
            if (services.get(name) === rec) services.delete(name)
          }
        },
      },
      effect(fn) {
        const disposer = fn()
        if (typeof disposer === 'function') effects.push(disposer)
        return () => {
          if (typeof disposer === 'function') disposer()
        }
      },
    }
    return {
      ctx,
      activate() {
        fiber.state = 'ACTIVE'
        for (const [name, rec] of services.entries()) {
          if (rec.fiber === fiber) emit('internal/service', name)
        }
      },
      dispose() {
        fiber.state = 'DISPOSED'
        while (effects.length > 0) {
          const fn = effects.pop()
          fn?.()
        }
      },
    }
  }

  return { createPluginCtx, slots }
}

test('P1-6: third-party loaded BEFORE MyDesktop and MyDesktop hot-reload both register metadata via active myDesktopWidgets', async () => {
  const cordis = createCordisTimingHarness()

  // 1. Third-party plugin loads FIRST and registers my-desktop.widget injector
  const thirdParty = cordis.createPluginCtx()
  let registerMetaCalls = 0
  thirdParty.ctx.effect(() =>
    thirdParty.ctx.slots.inject(MY_DESKTOP_WIDGET_SLOT, () => {
      const service = thirdParty.ctx.get('myDesktopWidgets')
      const disposeMeta = service?.registerMeta({
        id: 'disk-monitor:summary',
        pluginName: '@local/dsh-disk-monitor',
        panelId: 'disk-monitor',
        title: () => '磁盘概览',
        sizes: ['2x1', '2x2', '3x2'],
        defaultSize: '2x1',
      })
      if (disposeMeta) registerMetaCalls += 1
      const disposeSlot = thirdParty.ctx.slots.register(
        {
          name: MY_DESKTOP_WIDGET_SLOT,
          id: 'disk-monitor:summary',
          label: 'Fallback Label',
          _module: '@local/dsh-disk-monitor',
        },
        () => null,
      )
      return () => {
        disposeSlot()
        disposeMeta?.()
      }
    }),
  )
  thirdParty.activate()

  // Helper mimicking MyDesktop apply(ctx)
  const mountMyDesktop = () => {
    const callsBeforeMount = registerMetaCalls
    const host = cordis.createPluginCtx()
    const registry = createMyDesktopWidgetRegistry(host.ctx)
    const publicService = registry.toPublicService()
    host.ctx.effect(() => {
      const disposeProvide = host.ctx.reflect.provide('myDesktopWidgets', publicService)
      return () => {
        registry.dispose()
        disposeProvide()
      }
    })
    host.ctx.effect(() =>
      scheduleWhenServiceActive(host.ctx, 'myDesktopWidgets', () =>
        host.ctx.slots.inject('main', () =>
          host.ctx.slots.register(
            {
              name: 'main',
              key: 'my-desktop',
              children: { [MY_DESKTOP_WIDGET_SLOT]: { kind: 'list', scope: 'root' } },
            },
            () => null,
          ),
        ),
      ),
    )
    // While still LOADING, main has not prematurely triggered third-party callback
    assert.equal(registerMetaCalls, callsBeforeMount, 'Must not trigger third-party slot callback while fiber is LOADING')
    host.activate()
    return { host, registry }
  }

  // 2. First mount of MyDesktop: after LOADING -> ACTIVE, third-party metadata registers intact
  const first = mountMyDesktop()
  assert.equal(registerMetaCalls, 1)
  const meta1 = first.registry.getMeta('disk-monitor:summary')
  assert.ok(meta1)
  assert.equal(meta1.fromSlotFallback, false)
  assert.equal(meta1.title, '磁盘概览')
  assert.deepEqual(meta1.sizes, ['2x1', '2x2', '3x2'])
  assert.equal(meta1.defaultSize, '2x1')
  assert.equal(meta1.panelId, 'disk-monitor')

  // 3. Hot-reload MyDesktop (dispose then re-mount while third-party stays loaded)
  first.host.dispose()
  const second = mountMyDesktop()
  assert.equal(registerMetaCalls, 2, 'Hot-reload must re-trigger third-party registerMeta() cleanly')
  const meta2 = second.registry.getMeta('disk-monitor:summary')
  assert.ok(meta2)
  assert.equal(meta2.fromSlotFallback, false)
  assert.deepEqual(meta2.sizes, ['2x1', '2x2', '3x2'])

  second.host.dispose()
  thirdParty.dispose()

  const indexSrc = await readFile(resolve(ROOT, 'src/client/index.tsx'), 'utf8')
  assert.ok(
    indexSrc.includes("scheduleWhenServiceActive(ctx, 'myDesktopWidgets'"),
    'src/client/index.tsx must defer main slot registration via scheduleWhenServiceActive',
  )
})

test('P2-10: preview errors never pollute crash state and malformed/overlong metadata is safely sanitized', () => {
  const harness = createWinnerRegistryHarness()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)

  // 1. Preview crash attempt is ignored by registry
  harness.addEntry({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third:preview-test', label: 'Preview Test' },
    component: () => null,
    module: '@community/preview-test',
  })
  registry.recordInstanceCrash('third:preview-test', 'preview:third:preview-test', 'preview boom')
  assert.equal(registry.getSlotCrash('third:preview-test'), undefined)
  assert.equal(registry.getSlotCrash('third:preview-test', 'preview:third:preview-test'), undefined)
  assert.equal(registry.getSlotCrash('third:preview-test', 'widget:third:preview-test:1'), undefined)

  // 2. Malformed & overlong metadata (non-string pluginName/panelId, huge strings, 40 options)
  const manyOptions = Array.from({ length: 40 }, (_, i) => ({
    value: `opt-${i}`,
    label: `L${'x'.repeat(120)}`,
  }))
  registry.registerMeta({
    id: 'third:malformed',
    pluginName: 12345,
    panelId: { bad: true },
    title: 'T'.repeat(200),
    description: 'D'.repeat(400),
    sizes: ['2x2', 999, 'bad-size'],
    settings: [
      {
        key: 'choice',
        type: 'select',
        label: 'S'.repeat(150),
        defaultValue: 'opt-0',
        options: manyOptions,
      },
      {
        key: 'threshold',
        type: 'number',
        label: 'Threshold',
        defaultValue: 10,
        unit: 'U'.repeat(50),
      },
    ],
  })
  harness.addEntry({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third:malformed', label: 'Fallback' },
    component: () => null,
    module: '@community/malformed-pkg',
  })

  const resolved = registry.getMeta('third:malformed')
  assert.ok(resolved)
  assert.equal(resolved.pluginName, '@community/malformed-pkg', 'Invalid numeric pluginName must fall back to valid slot module string')
  assert.equal(resolved.panelId, undefined, 'Invalid object panelId must be dropped')
  assert.equal(resolved.title.length, MAX_WIDGET_TITLE_LENGTH)
  assert.equal(resolved.description?.length, MAX_WIDGET_DESCRIPTION_LENGTH)
  assert.deepEqual(resolved.sizes, ['2x2'])
  assert.equal(resolved.settings[0].label.length, MAX_WIDGET_SETTING_LABEL_LENGTH)
  assert.equal(resolved.settings[0].options.length, MAX_WIDGET_SETTING_OPTIONS)
  assert.equal(resolved.settings[0].options[0].label.length, MAX_WIDGET_SETTING_LABEL_LENGTH)
  assert.equal(resolved.settings[1].unit?.length, MAX_WIDGET_SETTING_UNIT_LENGTH)

  // Overlong string pluginName is truncated
  registry.registerMeta({
    id: 'third:long-ident',
    pluginName: 'p'.repeat(300),
    panelId: 'q'.repeat(300),
    title: 'Long Ident',
    sizes: ['2x2'],
  })
  const longResolved = registry.getMeta('third:long-ident')
  assert.equal(longResolved?.pluginName?.length, MAX_WIDGET_IDENTIFIER_LENGTH)
  assert.equal(longResolved?.panelId?.length, MAX_WIDGET_IDENTIFIER_LENGTH)

  registry.dispose()
})

test('P3-8: duplicate widget id stacks with warning and restores earlier meta on dispose; my-desktop: namespace is reserved', () => {
  const harness = createWinnerRegistryHarness()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)
  const publicService = registry.toPublicService()

  const warnings = []
  const origWarn = console.warn
  console.warn = (...args) => { warnings.push(args.join(' ')) }

  try {
    // 1. Duplicate third-party ID: logs warning, stacks, and restores first registration when second disposes
    const disposeFirst = publicService.registerMeta({
      id: 'shared:card',
      pluginName: '@community/first',
      title: 'First Card',
      sizes: ['2x2', '3x2'],
    })
    const disposeSecond = publicService.registerMeta({
      id: 'shared:card',
      pluginName: '@community/second',
      title: 'Second Card',
      sizes: ['4x2'],
    })
    harness.addEntry({
      options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'shared:card', label: 'Fallback' },
      component: () => null,
      module: '@community/first',
    })

    assert.ok(warnings.some((w) => w.includes('duplicate widget metadata')), 'Expected duplicate registration warning')
    assert.equal(registry.getMeta('shared:card')?.title, 'Second Card')

    disposeSecond()
    const restored = registry.getMeta('shared:card')
    assert.equal(restored?.title, 'First Card', 'Disposing second duplicate must restore first registration')
    assert.equal(restored?.fromSlotFallback, false)
    assert.deepEqual(restored?.sizes, ['2x2', '3x2'])
    disposeFirst()

    // 2. Public service rejects my-desktop:* even when pluginName is spoofed
    const disposeBuiltin = registry.registerBuiltinMeta({
      id: 'my-desktop:clock',
      pluginName: 'dsh-my-desktop',
      title: 'Official Clock',
      sizes: ['1x2', '2x1', '2x2'],
    })
    warnings.length = 0
    publicService.registerMeta({
      id: 'my-desktop:clock',
      pluginName: 'dsh-my-desktop',
      title: 'Spoofed Clock',
      sizes: ['4x3'],
    })
    publicService.registerMeta({
      id: 'my-desktop:evil',
      pluginName: '@evil/plugin',
      title: 'Evil Builtin',
      sizes: ['2x2'],
    })
    assert.equal(registry.getMeta('my-desktop:clock')?.title, 'Official Clock')
    assert.equal(registry.getMeta('my-desktop:evil'), undefined)
    assert.ok(warnings.some((w) => w.includes('reserved built-in id')), 'Expected reserved namespace warning')

    // 3. Third-party slot entry claiming my-desktop:* is ignored in snapshot
    harness.addEntry({
      options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'my-desktop:evil', label: 'Evil Slot' },
      component: () => null,
      module: '@evil/plugin',
    })
    assert.equal(
      registry.listWidgets().some((w) => w.id === 'my-desktop:evil'),
      false,
      'Third-party slot entry claiming my-desktop: prefix must be excluded from snapshot',
    )
    disposeBuiltin()
  } finally {
    console.warn = origWarn
    registry.dispose()
  }
})

test('P2-11: 2x1 compact ErrorBoundary fallback uses single-row layout without clipping actions', async () => {
  const boundarySrc = await readFile(
    resolve(ROOT, 'src/client/widgets/WidgetErrorBoundary.tsx'),
    'utf8',
  )
  const cardSrc = await readFile(resolve(ROOT, 'src/client/widgets/WidgetCard.tsx'), 'utf8')
  const widgetsCss = await readFile(resolve(ROOT, 'src/client/styles/widgets.css'), 'utf8')

  assert.ok(
    boundarySrc.includes('compact?: boolean') &&
      boundarySrc.includes('is-compact') &&
      boundarySrc.includes('showReloadButton'),
    'WidgetErrorBoundary/WidgetCrashFallback must support compact 2x1 single-row layout',
  )
  assert.ok(
    cardSrc.includes("const isCompactFallback = rows <= 1 || item.size === '2x1'") &&
      cardSrc.includes('compact={isCompactFallback}'),
    'WidgetCard must pass compact fallback flag for 1-row / 2x1 cards',
  )
  assert.ok(
    widgetsCss.includes(".dsh-lp-widget-card[data-widget-size='2x1'] .dsh-lp-widget-fallback") &&
      widgetsCss.includes('flex-direction: row') &&
      widgetsCss.includes('flex-wrap: nowrap'),
    'widgets.css must define single-row non-clipping compact fallback layout for 2x1 cards',
  )
})
