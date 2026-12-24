import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_VISIBILITY_CONFIG,
  classifyPluginSource,
  getVisibleApps,
  isAppVisible,
  mergePluginSources,
  pruneMissingWidgets,
  reconcileLayout,
  resetLayoutToDefault,
  toBundleItemId,
  toPanelItemId,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

const SAMPLE_PANELS = [
  { id: 'my-desktop', label: 'MyDesktop', order: -100, module: 'dsh-my-desktop' },
  { id: 'plugins', label: 'Plugins', order: 10, module: '@deepseek-ai/dsh-client-ui-plugin-manager' },
  { id: 'disk-monitor', label: 'Disk Monitor', order: 20 },
  { id: 'reader', label: 'Reader', order: 30, module: '@acme/reader-ui' },
]

const SAMPLE_BUNDLES = [
  {
    name: 'dsh-my-desktop',
    title: 'MyDesktop',
    enabled: true,
    hasClientModule: true,
    hasConfigUi: true,
    rowModules: ['dsh-my-desktop'],
  },
  {
    name: '@deepseek-ai/dsh-client-ui-plugin-manager',
    title: 'Plugin Manager',
    description: 'Manage bundles',
    iconUrl: 'data:image/svg+xml;base64,PM',
    enabled: true,
    hasClientModule: true,
    hasConfigUi: false,
    rowModules: ['@deepseek-ai/dsh-client-ui-plugin-manager'],
  },
  {
    name: '@local/dsh-disk-monitor',
    title: 'Disk Monitor Bundle',
    iconUrl: 'data:image/svg+xml;base64,DM',
    enabled: true,
    hasClientModule: true,
    hasConfigUi: true,
    rowModules: ['@local/dsh-disk-monitor'],
  },
  {
    name: '@acme/reader-bundle',
    title: 'Reader Suite',
    iconUrl: 'data:image/svg+xml;base64,RD',
    enabled: true,
    hasClientModule: true,
    hasConfigUi: true,
    settingsSectionId: 'reader-settings',
    rowModules: ['@acme/reader-host', '@acme/reader-ui'],
  },
  {
    name: '@local/dsh-theme-pack',
    title: 'Theme Pack',
    iconUrl: 'data:image/svg+xml;base64,TP',
    enabled: true,
    hasClientModule: true,
    hasConfigUi: true,
    settingsSectionId: 'theme-pack',
    rowModules: ['@local/dsh-theme-pack'],
  },
  {
    name: '@local/dsh-mcp-bridge',
    title: 'MCP Bridge',
    enabled: true,
    hasClientModule: false,
    hasConfigUi: false,
    rowModules: ['@local/dsh-mcp-bridge'],
  },
  {
    name: '@local/dsh-disabled-tool',
    title: 'Disabled Tool',
    enabled: false,
    hasClientModule: true,
    hasConfigUi: true,
    rowModules: ['@local/dsh-disabled-tool'],
  },
]

test('mergePluginSources classifies A/B/C accurately, excludes my-desktop, keeps disabled bundles last, and deduplicates panels', () => {
  const merged = mergePluginSources(SAMPLE_PANELS, SAMPLE_BUNDLES)

  // MyDesktop excluded, matched bundles NOT duplicated, disabled bundle kept at the very end!
  const ids = merged.map((app) => app.itemId)
  assert.deepEqual(ids, [
    toPanelItemId('plugins'),
    toPanelItemId('disk-monitor'),
    toPanelItemId('reader'),
    toBundleItemId('@local/dsh-theme-pack'),
    toBundleItemId('@local/dsh-mcp-bridge'),
    toBundleItemId('@local/dsh-disabled-tool'),
  ])

  const byId = new Map(merged.map((app) => [app.itemId, app]))

  // Class A enriched with bundle packageName, iconUrl, description, settingsSectionId
  // Official Class A sidebar panels (e.g. `panel:plugins`) are visible by default.
  const pluginsApp = byId.get('panel:plugins')
  assert.equal(pluginsApp.category, 'A')
  assert.equal(pluginsApp.source, 'system')
  assert.equal(pluginsApp.enabled, true)
  assert.equal(pluginsApp.defaultVisible, true)
  assert.equal(pluginsApp.packageName, '@deepseek-ai/dsh-client-ui-plugin-manager')
  assert.equal(pluginsApp.iconUrl, 'data:image/svg+xml;base64,PM')

  // Slug fallback enrichment when panel.module was absent
  const diskApp = byId.get('panel:disk-monitor')
  assert.equal(diskApp.category, 'A')
  assert.equal(diskApp.source, 'marketplace')
  assert.equal(diskApp.enabled, true)
  assert.equal(diskApp.defaultVisible, true)
  assert.equal(diskApp.packageName, '@local/dsh-disk-monitor')
  assert.equal(diskApp.iconUrl, 'data:image/svg+xml;base64,DM')

  // rowModules match enriches reader Class A and prevents duplicate bundle entry
  const readerApp = byId.get('panel:reader')
  assert.equal(readerApp.category, 'A')
  assert.equal(readerApp.source, 'marketplace')
  assert.equal(readerApp.enabled, true)
  assert.equal(readerApp.defaultVisible, true)
  assert.equal(readerApp.packageName, '@acme/reader-bundle')
  assert.equal(readerApp.settingsSectionId, 'reader-settings')

  // Class B: client/config UI bundle not in Class A
  const themeApp = byId.get('bundle:@local/dsh-theme-pack')
  assert.equal(themeApp.category, 'B')
  assert.equal(themeApp.enabled, true)
  assert.equal(themeApp.defaultVisible, true)

  // Class C: pure backend bundle hidden by default
  const mcpApp = byId.get('bundle:@local/dsh-mcp-bridge')
  assert.equal(mcpApp.category, 'C')
  assert.equal(mcpApp.enabled, true)
  assert.equal(mcpApp.defaultVisible, false)

  // Disabled bundle: placed last, enabled: false, defaultVisible: false, never shown on desktop
  const disabledApp = byId.get('bundle:@local/dsh-disabled-tool')
  assert.equal(disabledApp.enabled, false)
  assert.equal(disabledApp.defaultVisible, false)
  assert.equal(
    isAppVisible(disabledApp, { hiddenIds: [], shownBackgroundIds: [disabledApp.itemId] }),
    false,
  )
})

test('mergePluginSources gracefully degrades to Class A only when bundle source is unavailable', () => {
  const merged = mergePluginSources(SAMPLE_PANELS, [])
  assert.deepEqual(
    merged.map((a) => a.itemId),
    ['panel:plugins', 'panel:disk-monitor', 'panel:reader'],
  )
  assert.equal(merged.every((a) => a.category === 'A'), true)
  const byId = new Map(merged.map((a) => [a.itemId, a]))
  assert.equal(byId.get('panel:plugins')?.defaultVisible, true)
  assert.equal(byId.get('panel:reader')?.defaultVisible, true)
})

test('visibility rules show Class A/B apps by default, hide Class C apps by default, and respect overrides', () => {
  const merged = mergePluginSources(SAMPLE_PANELS, SAMPLE_BUNDLES)
  const defaultVis = getVisibleApps(merged, DEFAULT_VISIBILITY_CONFIG)
  assert.deepEqual(
    defaultVis.map((a) => a.itemId),
    [
      'panel:plugins',
      'panel:disk-monitor',
      'panel:reader',
      'bundle:@local/dsh-theme-pack',
    ],
  )

  const customVisibility = {
    hiddenIds: ['panel:plugins', 'panel:reader'],
    shownBackgroundIds: ['bundle:@local/dsh-mcp-bridge'],
  }
  const customVis = getVisibleApps(merged, customVisibility)
  assert.deepEqual(
    customVis.map((a) => a.itemId),
    [
      'panel:disk-monitor',
      'bundle:@local/dsh-theme-pack',
      'bundle:@local/dsh-mcp-bridge',
    ],
  )

  const plugins = merged.find((a) => a.itemId === 'panel:plugins')
  const mcp = merged.find((a) => a.itemId === 'bundle:@local/dsh-mcp-bridge')
  assert.equal(isAppVisible(plugins, DEFAULT_VISIBILITY_CONFIG), true)
  assert.equal(isAppVisible(plugins, customVisibility), false)
  assert.equal(isAppVisible(mcp, DEFAULT_VISIBILITY_CONFIG), false)
  assert.equal(isAppVisible(mcp, customVisibility), true)
})

test('reconcileLayout preserves exact coordinates, auto-dissolves depleted folders, and appends new apps to last page', () => {
  const merged = mergePluginSources(SAMPLE_PANELS, SAMPLE_BUNDLES)

  const savedLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:plugins', col: 4, row: 3 },
          {
            kind: 'folder',
            itemId: 'folder:f1',
            title: 'Utilities',
            col: 2,
            row: 1,
            children: ['panel:disk-monitor', 'panel:removed-plugin'],
          },
          {
            kind: 'widget',
            itemId: 'widget:my-desktop:clock:1',
            widgetId: 'my-desktop:clock',
            size: '2x2',
            col: 0,
            row: 0,
          },
        ],
      },
    ],
  }

  const optInPluginsVis = {
    hiddenIds: [],
    shownBackgroundIds: ['panel:plugins'],
  }
  const reconciled = reconcileLayout(savedLayout, merged, optInPluginsVis)
  assert.equal(validateLayoutInvariants(reconciled).valid, true)

  const items = reconciled.pages[0].items
  // Existing app keeps exact (4,3) coordinate — zero drift!
  const plugins = items.find((i) => i.itemId === 'panel:plugins')
  assert.deepEqual({ col: plugins.col, row: plugins.row }, { col: 4, row: 3 })

  // Existing widget kept untouched when registeredWidgetIds omitted
  const clock = items.find((i) => i.itemId === 'widget:my-desktop:clock:1')
  assert.deepEqual({ col: clock.col, row: clock.row, size: clock.size }, { col: 0, row: 0, size: '2x2' })

  // Folder had removed-plugin pruned -> 1 child left -> auto-dissolved at exact (2,1)!
  assert.equal(items.some((i) => i.itemId === 'folder:f1'), false)
  const disk = items.find((i) => i.itemId === 'panel:disk-monitor')
  assert.deepEqual({ col: disk.col, row: disk.row }, { col: 2, row: 1 })

  // Newly discovered apps ('panel:reader', 'bundle:@local/dsh-theme-pack') appended to first free slots (2,0) & (3,0)
  const reader = items.find((i) => i.itemId === 'panel:reader')
  const theme = items.find((i) => i.itemId === 'bundle:@local/dsh-theme-pack')
  assert.deepEqual({ col: reader.col, row: reader.row }, { col: 2, row: 0 })
  assert.deepEqual({ col: theme.col, row: theme.row }, { col: 3, row: 0 })

  // Missing widgets are preserved across reconcileLayout (for fallback + re-enable restore)
  // and only removed via explicit pruneMissingWidgets().
  const preservedWidgets = reconcileLayout(savedLayout, merged, optInPluginsVis, new Set(['other:widget']))
  assert.equal(preservedWidgets.pages[0].items.some((i) => i.kind === 'widget'), true)
  const prunedWidgets = pruneMissingWidgets(preservedWidgets, new Set(['other:widget']))
  assert.equal(prunedWidgets.removedCount, 1)
  assert.equal(prunedWidgets.layout.pages[0].items.some((i) => i.kind === 'widget'), false)
})

test('reconcileLayout appends newly visible apps to a new page when last page is full, and resetLayoutToDefault packs cleanly', () => {
  const manyPanels = Array.from({ length: 27 }, (_, i) => ({
    id: `app-${String(i).padStart(2, '0')}`,
    label: `App ${i}`,
    order: i,
    module: `@local/app-${i}`,
  }))
  const apps = mergePluginSources(manyPanels, [])
  const fresh = resetLayoutToDefault(apps)

  assert.equal(validateLayoutInvariants(fresh).valid, true)
  assert.equal(fresh.pages.length, 2)
  assert.equal(fresh.pages[0].items.length, 24)
  assert.equal(fresh.pages[1].items.length, 3)

  // Add one more app onto page-1-full + page-2-has-3 -> lands on page-2 at (3,0)
  const moreApps = mergePluginSources(
    [...manyPanels, { id: 'app-99', label: 'App 99', order: 99, module: '@local/app-99' }],
    [],
  )
  const reconciled = reconcileLayout(fresh, moreApps)
  assert.equal(validateLayoutInvariants(reconciled).valid, true)
  assert.equal(reconciled.pages.length, 2)
  const added = reconciled.pages[1].items.find((i) => i.itemId === 'panel:app-99')
  assert.deepEqual({ col: added.col, row: added.row }, { col: 3, row: 0 })
})

test('classifyPluginSource and mergePluginSources separate system vs marketplace (including local) plugins', () => {
  assert.equal(
    classifyPluginSource({ name: '@deepseek-ai/dsh-core', official: true, availability: 'installation' }),
    'system',
  )
  assert.equal(
    classifyPluginSource({ name: '@deepseek-ai/dsh-market-ext', official: true, availability: 'profile' }),
    'marketplace',
  )
  assert.equal(
    classifyPluginSource({ name: '@local/my-tool', official: false, availability: 'profile' }),
    'marketplace',
  )
  assert.equal(classifyPluginSource(undefined, '@deepseek-ai/dsh-client-ui-skills'), 'system')
  assert.equal(classifyPluginSource(undefined, '@local/dsh-disk-monitor'), 'marketplace')
  assert.equal(classifyPluginSource(undefined, undefined), 'marketplace')

  const merged = mergePluginSources(SAMPLE_PANELS, SAMPLE_BUNDLES)
  const byId = new Map(merged.map((app) => [app.itemId, app]))
  assert.equal(byId.get('panel:plugins')?.source, 'system')
  assert.equal(byId.get('panel:disk-monitor')?.source, 'marketplace')
  assert.equal(byId.get('panel:reader')?.source, 'marketplace')
  assert.equal(byId.get('bundle:@local/dsh-theme-pack')?.source, 'marketplace')
  assert.equal(byId.get('bundle:@local/dsh-mcp-bridge')?.source, 'marketplace')
})

test('mergePluginSources filters out uninstalled, missing, and internal untitled system bundles to match native Plugin Manager', () => {
  const merged = mergePluginSources([], [
    {
      name: '@deepseek-ai/dsh-uninstalled-optional',
      title: 'Optional Feature',
      enabled: false,
      installed: false,
      official: true,
      availability: 'installation',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: true,
      rowModules: ['@deepseek-ai/dsh-uninstalled-optional'],
    },
    {
      name: '@deepseek-ai/dsh-client-internal-plumbing',
      title: 'Client Internal Plumbing',
      enabled: true,
      installed: true,
      official: true,
      availability: 'installation',
      hasMetaTitle: false,
      hasClientModule: true,
      hasConfigUi: false,
      rowModules: ['@deepseek-ai/dsh-client-internal-plumbing'],
    },
    {
      name: '@deepseek-ai/dsh-empty-rows',
      title: 'Empty Rows',
      enabled: true,
      installed: true,
      official: true,
      availability: 'installation',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: [],
    },
    {
      name: '@local/missing-plugin',
      title: 'Missing Plugin',
      enabled: false,
      installed: true,
      official: false,
      availability: 'missing',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: false,
      rowModules: ['@local/missing-plugin'],
    },
    {
      name: '@deepseek-ai/dsh-mcp-client',
      title: 'MCP Client',
      enabled: true,
      installed: true,
      official: true,
      availability: 'installation',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: true,
      rowModules: ['@deepseek-ai/dsh-mcp-client'],
    },
    {
      name: '@deepseek-ai/dsh-disabled-official',
      title: 'Disabled Official',
      enabled: false,
      installed: true,
      official: true,
      availability: 'installation',
      hasMetaTitle: true,
      hasClientModule: false,
      hasConfigUi: true,
      rowModules: ['@deepseek-ai/dsh-disabled-official'],
    },
    {
      name: '@local/untitled-local-plugin',
      title: 'Untitled Local Plugin',
      enabled: true,
      installed: true,
      official: false,
      availability: 'profile',
      hasMetaTitle: false,
      hasClientModule: true,
      hasConfigUi: false,
      rowModules: ['@local/untitled-local-plugin'],
    },
  ])

  assert.deepEqual(
    merged.map((app) => app.itemId),
    [
      'bundle:@deepseek-ai/dsh-mcp-client',
      'bundle:@local/untitled-local-plugin',
      'bundle:@deepseek-ai/dsh-disabled-official',
    ],
  )
})

test('mergePluginSources keeps official system bundles with hasConfigUi or settingsSectionId even without meta title', () => {
  const merged = mergePluginSources([], [
    {
      name: '@deepseek-ai/dsh-config-only',
      title: '',
      enabled: true,
      installed: true,
      official: true,
      availability: 'installation',
      hasMetaTitle: false,
      hasClientModule: false,
      hasConfigUi: true,
      rowModules: ['@deepseek-ai/dsh-config-only'],
    },
    {
      name: '@deepseek-ai/dsh-settings-only',
      title: '',
      enabled: true,
      installed: true,
      official: true,
      availability: 'installation',
      hasMetaTitle: false,
      hasClientModule: false,
      hasConfigUi: false,
      settingsSectionId: 'official-settings',
      rowModules: ['@deepseek-ai/dsh-settings-only'],
    },
  ])
  assert.deepEqual(
    merged.map((app) => app.itemId),
    ['bundle:@deepseek-ai/dsh-config-only', 'bundle:@deepseek-ai/dsh-settings-only'],
  )
})

test('mergePluginSources excludes both dsh-my-desktop and legacy @local/dsh-my-desktop', () => {
  const merged = mergePluginSources([], [
    {
      name: 'dsh-my-desktop',
      title: 'MyDesktop',
      enabled: true,
      hasClientModule: true,
      hasConfigUi: true,
      rowModules: ['dsh-my-desktop'],
    },
    {
      name: '@local/dsh-my-desktop',
      title: 'Legacy MyDesktop',
      enabled: true,
      hasClientModule: true,
      hasConfigUi: true,
      rowModules: ['@local/dsh-my-desktop'],
    },
  ])
  assert.deepEqual(merged, [])
})
