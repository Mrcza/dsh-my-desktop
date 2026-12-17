import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_VISIBILITY_CONFIG,
  getVisibleApps,
  isAppVisible,
  mergePluginSources,
  reconcileLayout,
  resetLayoutToDefault,
  toBundleItemId,
  toPanelItemId,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

const SAMPLE_PANELS = [
  { id: 'launchpad', label: 'Launchpad', order: -100, module: '@local/dsh-launchpad' },
  { id: 'plugins', label: 'Plugins', order: 10, module: '@deepseek-ai/dsh-client-ui-plugin-manager' },
  { id: 'disk-monitor', label: 'Disk Monitor', order: 20 },
  { id: 'reader', label: 'Reader', order: 30, module: '@acme/reader-ui' },
]

const SAMPLE_BUNDLES = [
  {
    name: '@local/dsh-launchpad',
    title: 'Launchpad',
    enabled: true,
    hasClientModule: true,
    hasConfigUi: true,
    rowModules: ['@local/dsh-launchpad'],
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

test('mergePluginSources classifies A/B/C accurately, excludes launchpad & disabled bundles, and deduplicates panels', () => {
  const merged = mergePluginSources(SAMPLE_PANELS, SAMPLE_BUNDLES)

  // Launchpad excluded, disabled bundle excluded, matched bundles NOT duplicated!
  const ids = merged.map((app) => app.itemId)
  assert.deepEqual(ids, [
    toPanelItemId('plugins'),
    toPanelItemId('disk-monitor'),
    toPanelItemId('reader'),
    toBundleItemId('@local/dsh-theme-pack'),
    toBundleItemId('@local/dsh-mcp-bridge'),
  ])

  const byId = new Map(merged.map((app) => [app.itemId, app]))

  // Class A enriched with bundle packageName, iconUrl, description, settingsSectionId
  const pluginsApp = byId.get('panel:plugins')
  assert.equal(pluginsApp.category, 'A')
  assert.equal(pluginsApp.defaultVisible, true)
  assert.equal(pluginsApp.packageName, '@deepseek-ai/dsh-client-ui-plugin-manager')
  assert.equal(pluginsApp.iconUrl, 'data:image/svg+xml;base64,PM')

  // Slug fallback enrichment when panel.module was absent
  const diskApp = byId.get('panel:disk-monitor')
  assert.equal(diskApp.category, 'A')
  assert.equal(diskApp.packageName, '@local/dsh-disk-monitor')
  assert.equal(diskApp.iconUrl, 'data:image/svg+xml;base64,DM')

  // rowModules match enriches reader Class A and prevents duplicate bundle entry
  const readerApp = byId.get('panel:reader')
  assert.equal(readerApp.category, 'A')
  assert.equal(readerApp.packageName, '@acme/reader-bundle')
  assert.equal(readerApp.settingsSectionId, 'reader-settings')

  // Class B: client/config UI bundle not in Class A
  const themeApp = byId.get('bundle:@local/dsh-theme-pack')
  assert.equal(themeApp.category, 'B')
  assert.equal(themeApp.defaultVisible, true)

  // Class C: pure backend bundle hidden by default
  const mcpApp = byId.get('bundle:@local/dsh-mcp-bridge')
  assert.equal(mcpApp.category, 'C')
  assert.equal(mcpApp.defaultVisible, false)
})

test('mergePluginSources gracefully degrades to Class A only when bundle source is unavailable', () => {
  const merged = mergePluginSources(SAMPLE_PANELS, [])
  assert.deepEqual(
    merged.map((a) => a.itemId),
    ['panel:plugins', 'panel:disk-monitor', 'panel:reader'],
  )
  assert.equal(merged.every((a) => a.category === 'A' && a.defaultVisible), true)
})

test('visibility rules hide opted-out A/B apps and reveal opted-in C apps', () => {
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
    hiddenIds: ['panel:reader'],
    shownBackgroundIds: ['bundle:@local/dsh-mcp-bridge'],
  }
  const customVis = getVisibleApps(merged, customVisibility)
  assert.deepEqual(
    customVis.map((a) => a.itemId),
    [
      'panel:plugins',
      'panel:disk-monitor',
      'bundle:@local/dsh-theme-pack',
      'bundle:@local/dsh-mcp-bridge',
    ],
  )

  const mcp = merged.find((a) => a.itemId === 'bundle:@local/dsh-mcp-bridge')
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
            itemId: 'widget:launchpad:clock:1',
            widgetId: 'launchpad:clock',
            size: '2x2',
            col: 0,
            row: 0,
          },
        ],
      },
    ],
  }

  const reconciled = reconcileLayout(savedLayout, merged, DEFAULT_VISIBILITY_CONFIG)
  assert.equal(validateLayoutInvariants(reconciled).valid, true)

  const items = reconciled.pages[0].items
  // Existing app keeps exact (4,3) coordinate — zero drift!
  const plugins = items.find((i) => i.itemId === 'panel:plugins')
  assert.deepEqual({ col: plugins.col, row: plugins.row }, { col: 4, row: 3 })

  // Existing widget kept untouched when registeredWidgetIds omitted
  const clock = items.find((i) => i.itemId === 'widget:launchpad:clock:1')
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

  // Optional registeredWidgetIds prunes unregistered widgets when explicitly supplied
  const prunedWidgets = reconcileLayout(savedLayout, merged, DEFAULT_VISIBILITY_CONFIG, new Set(['other:widget']))
  assert.equal(prunedWidgets.pages[0].items.some((i) => i.kind === 'widget'), false)
})

test('reconcileLayout appends newly visible apps to a new page when last page is full, and resetLayoutToDefault packs cleanly', () => {
  const manyPanels = Array.from({ length: 23 }, (_, i) => ({
    id: `app-${String(i).padStart(2, '0')}`,
    label: `App ${i}`,
    order: i,
  }))
  const apps = mergePluginSources(manyPanels, [])
  const fresh = resetLayoutToDefault(apps)

  assert.equal(validateLayoutInvariants(fresh).valid, true)
  assert.equal(fresh.pages.length, 2)
  assert.equal(fresh.pages[0].items.length, 20)
  assert.equal(fresh.pages[1].items.length, 3)

  // Add one more app onto page-1-full + page-2-has-3 -> lands on page-2 at (3,0)
  const moreApps = mergePluginSources(
    [...manyPanels, { id: 'app-99', label: 'App 99', order: 99 }],
    [],
  )
  const reconciled = reconcileLayout(fresh, moreApps)
  assert.equal(validateLayoutInvariants(reconciled).valid, true)
  assert.equal(reconciled.pages.length, 2)
  const added = reconciled.pages[1].items.find((i) => i.itemId === 'panel:app-99')
  assert.deepEqual({ col: added.col, row: added.row }, { col: 3, row: 0 })
})
