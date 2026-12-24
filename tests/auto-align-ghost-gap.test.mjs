/**
 * Regression tests for the autoAlign ghost-gap bug:
 * 1. `reconcileLayout(..., { preserveUnresolvedPanels: true })` prunes stale
 *    `bundle:*`, disabled, and hidden items while preserving unresolved `panel:*`.
 * 2. `store.reconcileWithApps(..., { allowPruneBundles: true })` compacts out
 *    ghost `bundle:*` slots immediately when `autoAlign` is enabled.
 * 3. `buildVisualLayout` removes unrenderable items from visual projection and
 *    compacts cleanly when `autoAlign` is enabled (zero gaps).
 * 4. `mergePreservedUnresolvedItems` keeps unresolved `panel:*` items across
 *    drag commits (top-level and inside folders).
 * 5. Static wiring checks across `MyDesktopView`, `DesktopGrid`, and `index.tsx`.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

import {
  buildVisualLayout,
  findAppInFolders,
  findItemLocation,
  mergePreservedUnresolvedItems,
  reconcileLayout,
} from '../src/shared/index.ts'

const reactStubUrl = 'my-desktop-test:react'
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

function makeMemoryStorage() {
  const data = new Map()
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
  }
}

function makeStoreHarness({ debounceMs = 5, initial = {} } = {}) {
  let hostSnap = {
    status: 'ready',
    writable: true,
    revision: 1,
    value: {
      openOnStartup: false,
      maxColumns: 8,
      autoAlign: false,
      layoutJson: JSON.stringify({ version: 1, pages: [{ id: 'page-1', items: [] }] }),
      backgroundJson: '',
      preferencesJson: '',
      iconOverridesJson: '',
      visibilityJson: '',
      displacedShortcutsJson: '',
      ...initial,
    },
  }
  const listeners = new Set()
  const mutateCalls = []
  const form = {
    getSnapshot: () => hostSnap,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    mutate: async (ops) => {
      mutateCalls.push(ops)
      const nextValue = { ...hostSnap.value }
      for (const op of ops) {
        if (op.op === 'set' && op.path.length === 1) {
          nextValue[op.path[0]] = op.value
        }
      }
      hostSnap = {
        ...hostSnap,
        revision: hostSnap.revision + 1,
        value: nextValue,
      }
      for (const listener of [...listeners]) listener()
      return true
    },
    set: async (key, value) => {
      return form.mutate([{ op: 'set', path: [key], value }])
    },
  }
  const ctx = {
    configForms: {
      get: () => form,
    },
  }
  const store = createMyDesktopStore(ctx, { storage: makeMemoryStorage(), debounceMs })
  return { store, mutateCalls }
}

function makeApp(itemId, overrides = {}) {
  const isPanel = itemId.startsWith('panel:')
  return {
    itemId,
    category: isPanel ? 'A' : 'B',
    source: 'marketplace',
    enabled: true,
    title: itemId,
    ...(isPanel ? { panelId: itemId.slice('panel:'.length) } : { packageName: itemId.slice('bundle:'.length) }),
    defaultVisible: true,
    order: 10,
    ...overrides,
  }
}

test('reconcileLayout with preserveUnresolvedPanels prunes stale bundles, disabled apps, and hidden items while keeping unresolved panels', () => {
  const savedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:alive', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:hidden', col: 1, row: 0 },
          { kind: 'app', itemId: 'panel:delayed', col: 2, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/ghost', col: 3, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/disabled', col: 4, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/superseded', col: 5, row: 0 },
          {
            kind: 'folder',
            itemId: 'folder:mixed',
            title: 'Mixed',
            col: 6,
            row: 0,
            children: ['panel:delayed-in-folder', 'bundle:@local/ghost-in-folder', 'panel:alive-2'],
          },
        ],
      },
    ],
  }

  const discovered = [
    makeApp('panel:alive'),
    makeApp('panel:alive-2'),
    makeApp('panel:hidden'),
    makeApp('bundle:@local/disabled', { enabled: false, defaultVisible: false }),
  ]

  const reconciled = reconcileLayout(
    savedLayout,
    discovered,
    { hiddenIds: ['panel:hidden'], shownBackgroundIds: [] },
    undefined,
    8,
    5,
    { preserveUnresolvedPanels: true },
  )

  assert.ok(findItemLocation(reconciled, 'panel:alive'))
  assert.ok(findItemLocation(reconciled, 'panel:delayed'))
  assert.equal(findItemLocation(reconciled, 'panel:hidden'), null)
  assert.equal(findItemLocation(reconciled, 'bundle:@local/ghost'), null)
  assert.equal(findItemLocation(reconciled, 'bundle:@local/disabled'), null)
  assert.equal(findItemLocation(reconciled, 'bundle:@local/superseded'), null)

  const folder = findItemLocation(reconciled, 'folder:mixed')?.item
  assert.ok(folder && folder.kind === 'folder')
  assert.deepEqual(folder.children, ['panel:delayed-in-folder', 'panel:alive-2'])
})

test('store.reconcileWithApps with allowPruneBundles prunes ghost bundle and auto-aligns 8x5 grid immediately', async () => {
  const { store, mutateCalls } = makeStoreHarness({
    initial: {
      maxColumns: 8,
      autoAlign: true,
    },
  })

  const apps = [
    makeApp('panel:a'),
    makeApp('panel:b'),
    makeApp('panel:c'),
  ]

  store.setLayout({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'bundle:@local/ghost', col: 1, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 2, row: 0 },
          { kind: 'app', itemId: 'panel:delayed', col: 3, row: 0 },
          { kind: 'app', itemId: 'panel:c', col: 4, row: 0 },
        ],
      },
    ],
  })

  store.reconcileWithApps(apps, {
    allowPruneAndPersist: false,
    allowPruneBundles: true,
  })

  const items = store.getSnapshot().layout.pages[0]?.items ?? []
  assert.deepEqual(
    items.map((item) => [item.itemId, item.col, item.row]),
    [
      ['panel:a', 0, 0],
      ['panel:b', 1, 0],
      ['panel:delayed', 2, 0],
      ['panel:c', 3, 0],
    ],
  )
  assert.equal(findItemLocation(store.getSnapshot().layout, 'bundle:@local/ghost'), null)
  assert.ok(findItemLocation(store.getSnapshot().layout, 'panel:delayed'))

  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.ok(mutateCalls.some((ops) => ops.some((op) => op.path[0] === 'layoutJson')))
  store.dispose()
})

test('buildVisualLayout eliminates ghost-app gaps in 8x5 autoAlign desktop (3 widgets + 17 visible apps + 1 ghost)', () => {
  const visibleApps = Array.from({ length: 17 }, (_, i) => `panel:app-${i + 1}`)
  const renderable = new Set(visibleApps)

  // Reproduce screenshot geometry: 3 widgets spanning row 0..1, 8 apps on row 2,
  // 5 apps on row 3, 1 ghost at (5,3), 2 apps on (6,3)..(7,3), and 2 apps on row 4.
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'widget', itemId: 'widget:approvals', widgetId: 'my-desktop:approvals', size: '2x2', col: 0, row: 0 },
          { kind: 'widget', itemId: 'widget:clock', widgetId: 'my-desktop:clock', size: '2x2', col: 2, row: 0 },
          { kind: 'widget', itemId: 'widget:pulse', widgetId: 'my-desktop:pulse', size: '4x2', col: 4, row: 0 },
          ...visibleApps.slice(0, 8).map((id, i) => ({ kind: 'app', itemId: id, col: i, row: 2 })),
          ...visibleApps.slice(8, 13).map((id, i) => ({ kind: 'app', itemId: id, col: i, row: 3 })),
          { kind: 'app', itemId: 'panel:ghost', col: 5, row: 3 },
          { kind: 'app', itemId: visibleApps[13], col: 6, row: 3 },
          { kind: 'app', itemId: visibleApps[14], col: 7, row: 3 },
          { kind: 'app', itemId: visibleApps[15], col: 0, row: 4 },
          { kind: 'app', itemId: visibleApps[16], col: 1, row: 4 },
        ],
      },
    ],
  }

  const aligned = buildVisualLayout(layout, renderable, { autoAlign: true, cols: 8, rows: 5 })
  const apps = aligned.pages[0].items.filter((item) => item.kind === 'app')
  assert.equal(apps.length, 17)
  // Row 3 must be completely contiguous (cols 0..7) and row 4 has only 1 trailing app at (0,4).
  assert.deepEqual(
    apps.map((item) => [item.col, item.row]),
    [
      [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2],
      [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3],
      [0, 4],
    ],
  )

  // When autoAlign is false, intentional user gaps stay intact while the ghost is omitted.
  const sparse = buildVisualLayout(layout, renderable, { autoAlign: false, cols: 8, rows: 5 })
  assert.equal(findItemLocation(sparse, 'panel:ghost'), null)
  const app14 = findItemLocation(sparse, visibleApps[13])?.item
  assert.deepEqual({ col: app14?.col, row: app14?.row }, { col: 6, row: 3 })
})

test('buildVisualLayout keeps folders with >= 1 renderable child and hides empty folders', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'folder', itemId: 'folder:partial', title: 'Partial', col: 0, row: 0, children: ['panel:a', 'panel:unresolved'] },
          { kind: 'folder', itemId: 'folder:empty', title: 'Empty', col: 1, row: 0, children: ['panel:unresolved-2'] },
        ],
      },
    ],
  }
  const visual = buildVisualLayout(layout, new Set(['panel:a']), { autoAlign: true, cols: 8, rows: 5 })
  const partial = findItemLocation(visual, 'folder:partial')?.item
  assert.ok(partial && partial.kind === 'folder')
  // Full children array preserved so FolderModal/FolderTile stay aligned with store indices.
  assert.deepEqual(partial.children, ['panel:a', 'panel:unresolved'])
  assert.equal(findItemLocation(visual, 'folder:empty'), null)
})

test('mergePreservedUnresolvedItems restores unresolved top-level and folder-child items across drag commits', () => {
  const persisted = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:delayed-top', col: 1, row: 0 },
          {
            kind: 'folder',
            itemId: 'folder:work',
            title: 'Work',
            col: 2,
            row: 0,
            children: ['panel:b', 'panel:delayed-child'],
          },
          {
            kind: 'folder',
            itemId: 'folder:hidden-all',
            title: 'Hidden',
            col: 3,
            row: 0,
            children: ['panel:delayed-orphan'],
          },
        ],
      },
    ],
  }
  const committedVisual = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          {
            kind: 'folder',
            itemId: 'folder:work',
            title: 'Work',
            col: 1,
            row: 0,
            children: ['panel:b'],
          },
        ],
      },
    ],
  }

  const merged = mergePreservedUnresolvedItems(
    committedVisual,
    persisted,
    new Set(['panel:a', 'panel:b']),
    8,
    5,
  )

  assert.ok(findItemLocation(merged, 'panel:delayed-top'))
  assert.ok(findItemLocation(merged, 'panel:delayed-orphan'))
  assert.equal(findAppInFolders(merged, 'panel:delayed-child')?.folderId, 'folder:work')
})

test('MyDesktopView, DesktopGrid, and index.tsx wire ghost-safe alignment and live app counts', () => {
  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')
  assert.match(viewSrc, /allowPruneBundles:\s*state\.hydrated && bundlesStatus === 'ready'/u)
  assert.match(viewSrc, /buildVisualLayout\(/u)
  assert.match(viewSrc, /mergePreservedUnresolvedItems\(/u)
  assert.match(viewSrc, /onRenderableAppIdsChange\(/u)

  const gridSrc = readSrc('../src/client/desktop/DesktopGrid.tsx')
  assert.match(gridSrc, /if\s*\(!app\s*\|\|\s*!app\.enabled\)\s*return null/u)

  const indexSrc = readSrc('../src/client/index.tsx')
  assert.match(indexSrc, /onRenderableAppIdsChange=\{handleRenderableAppIdsChange\}/u)
  assert.match(indexSrc, /liveRenderableAppIds === null \|\| liveRenderableAppIds\.has\(/u)
})
