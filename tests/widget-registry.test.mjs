import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { MY_DESKTOP_WIDGET_SLOT } from '../src/shared/types.ts'
import { parseLayoutJson, serializeLayoutJson } from '../src/shared/persistence.ts'
import { resolveWorkspaceDisplayTitle } from '../src/shared/workspace-name.ts'
import { EN_DICTIONARY, ZH_DICTIONARY } from '../src/client/i18n/dictionaries.ts'
import {
  MAX_WIDGET_SETTINGS_FIELDS,
  MAX_WIDGET_TEXT_LENGTH,
  createMyDesktopWidgetRegistry,
  resolveWidgetConfig,
  sanitizeWidgetSettings,
} from '../src/client/widgets/widget-registry.ts'
import {
  computeAnalogHandAngles,
  computeMsUntilNextMinute,
  computeWidgetPreviewGeometry,
  formatRelativeSessionTime,
  resolveClockLayoutVariant,
  resolveClockStyle,
  shouldClockTickEverySecond,
} from '../src/client/widgets/widget-helpers.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

function createMockRegistryContext() {
  const slotEntries = []
  const abdicatedIds = new Set()
  const slotListeners = new Set()
  const localeListeners = new Set()
  const errorListeners = new Set()

  const emitSlotChange = () => {
    for (const listener of [...slotListeners]) listener()
  }

  const ctx = {
    slots: {
      entries(name) {
        return name === MY_DESKTOP_WIDGET_SLOT ? [...slotEntries] : []
      },
      entriesOfSlot(name) {
        if (name !== MY_DESKTOP_WIDGET_SLOT) return []
        return slotEntries.filter((entry) => !abdicatedIds.has(entry.options.id))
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
    addSlot(entry) {
      slotEntries.push(entry)
      emitSlotChange()
    },
    removeSlot(id) {
      const idx = slotEntries.findIndex((entry) => entry.options.id === id)
      if (idx >= 0) {
        slotEntries.splice(idx, 1)
        abdicatedIds.delete(id)
        emitSlotChange()
      }
    },
    triggerEntryError(id, error, abdicated = true) {
      const entry = slotEntries.find((item) => item.options.id === id)
      if (!entry) return
      if (abdicated) abdicatedIds.add(id)
      for (const listener of [...errorListeners]) {
        listener(MY_DESKTOP_WIDGET_SLOT, entry, error, { abdicated })
      }
    },
  }
}

test('widget-registry: explicit meta + third-party fallback discovery', () => {
  const harness = createMockRegistryContext()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)

  const disposeMeta = registry.registerMeta({
    id: 'my-desktop:clock',
    pluginName: 'dsh-my-desktop',
    title: '时钟与日期',
    sizes: ['1x2', '2x1', '2x2'],
    defaultSize: '2x2',
  })

  harness.addSlot({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'my-desktop:clock', label: 'Clock' },
    component: () => null,
    module: 'dsh-my-desktop',
  })
  harness.addSlot({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'third-party:weather', label: 'Weather' },
    component: () => null,
    module: '@community/weather',
  })

  const list = registry.listWidgets()
  assert.equal(list.length, 2)
  assert.equal(list[0].id, 'my-desktop:clock')
  assert.equal(list[0].fromSlotFallback, false)
  assert.deepEqual(list[0].sizes, ['1x2', '2x1', '2x2'])

  assert.equal(list[1].id, 'third-party:weather')
  assert.equal(list[1].fromSlotFallback, true)
  assert.deepEqual(list[1].sizes, ['2x2'])
  assert.equal(list[1].title, 'Weather')

  disposeMeta()
  registry.dispose()
})

test('widget-registry: per-instance itemId crash isolation & slot unregister cleanup', () => {
  const harness = createMockRegistryContext()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)

  harness.addSlot({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'demo:flaky', label: 'Flaky' },
    component: () => null,
    module: '@demo/flaky',
  })

  // 1. Slot-level crash hits both instances initially
  harness.triggerEntryError('demo:flaky', new Error('Render boom'), true)
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-a')?.message, 'Render boom')
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-b')?.message, 'Render boom')

  // 2. Retrying instance A clears ONLY instance A; instance B stays crashed
  registry.clearSlotCrash('demo:flaky', 'widget:demo:flaky:inst-a')
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-a'), undefined)
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-b')?.message, 'Render boom')

  // 3. Recording an instance-scoped crash on A does not affect B's message
  registry.recordInstanceCrash('demo:flaky', 'widget:demo:flaky:inst-a', 'Instance A only')
  assert.equal(
    registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-a')?.message,
    'Instance A only',
  )
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-b')?.message, 'Render boom')

  // 4. Unmounting / removing the slot entry prunes crashesById & per-instance records
  harness.removeSlot('demo:flaky')
  assert.equal(registry.getSlotCrash('demo:flaky'), undefined)
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-a'), undefined)
  assert.equal(registry.getSlotCrash('demo:flaky', 'widget:demo:flaky:inst-b'), undefined)

  registry.dispose()
})

test('widget-helpers: proportional preview geometry fits all 6 sizes cleanly', () => {
  const sizes = ['1x2', '2x1', '2x2', '3x2', '4x2', '4x3']
  for (const size of sizes) {
    const geom = computeWidgetPreviewGeometry(size, 352, 168)
    assert.ok(geom.scale > 0 && geom.scale <= 1, `${size} scale out of range: ${geom.scale}`)
    assert.ok(geom.scaledWidth <= 352, `${size} scaledWidth exceeded max`)
    assert.ok(geom.scaledHeight <= 168, `${size} scaledHeight exceeded max`)
  }
  const wide = computeWidgetPreviewGeometry('4x2', 352, 168)
  const tall = computeWidgetPreviewGeometry('1x2', 352, 168)
  assert.ok(wide.scaledWidth > tall.scaledWidth)
  assert.ok(tall.scaledHeight > wide.scaledHeight * 0.8)
})

test('widget-helpers: Clock styles, minute-aligned timer logic, and analog hand angles', () => {
  assert.equal(resolveClockStyle(undefined), 'digital')
  assert.equal(resolveClockStyle({ clockStyle: 'digital' }), 'digital')
  assert.equal(resolveClockStyle({ clockStyle: 'analog' }), 'analog')

  assert.equal(resolveClockLayoutVariant('1x2', 1, 2), '1x2')
  assert.equal(resolveClockLayoutVariant('2x1', 2, 1), '2x1')
  assert.equal(resolveClockLayoutVariant('2x2', 2, 2), '2x2')

  // Compact digital modes omit seconds -> minute-aligned setTimeout
  assert.equal(shouldClockTickEverySecond('digital', '1x2'), false)
  assert.equal(shouldClockTickEverySecond('digital', '2x1'), false)
  assert.equal(shouldClockTickEverySecond('digital', '2x2'), true)
  // Analog mode always displays the live second hand
  assert.equal(shouldClockTickEverySecond('analog', '1x2'), true)
  assert.equal(shouldClockTickEverySecond('analog', '2x1'), true)
  assert.equal(shouldClockTickEverySecond('analog', '2x2'), true)

  const sampleDate = new Date(2026, 11, 19, 10, 10, 30, 250)
  assert.equal(computeMsUntilNextMinute(sampleDate), 29_750)

  const angles = computeAnalogHandAngles(sampleDate)
  assert.equal(angles.secondDeg, 180)
  assert.equal(angles.minuteDeg, 63)
  assert.equal(angles.hourDeg, 305.25)
})

function createTestTranslate(dict) {
  return (key, params) => {
    const raw = dict[key] ?? key
    if (!params) return raw
    return raw.replace(/\{(\w+)\}/g, (match, name) =>
      params[name] === undefined ? match : String(params[name]),
    )
  }
}

test('widget-helpers: relative session time formatting & default-workspace localization', () => {
  const tZh = createTestTranslate(ZH_DICTIONARY)
  const tEn = createTestTranslate(EN_DICTIONARY)
  const now = 1_700_000_000_000

  assert.equal(formatRelativeSessionTime(now - 20_000, now, tZh), '刚刚')
  assert.equal(formatRelativeSessionTime(now - 180_000, now, tZh), '3 分钟前')
  assert.equal(formatRelativeSessionTime(now - 7_200_000, now, tEn), '2h ago')
  assert.equal(formatRelativeSessionTime(now - 172_800_000, now, tEn), '2d ago')

  assert.equal(resolveWorkspaceDisplayTitle('default-workspace', 'default-workspace', 'zh-CN'), '默认工作区')
  assert.equal(resolveWorkspaceDisplayTitle('default-workspace', 'default-workspace', 'en-US'), 'Default workspace')
  assert.equal(
    resolveWorkspaceDisplayTitle('default-workspace', 'default-workspace', 'zh-CN', '自定义默认'),
    '自定义默认',
  )
})

test('persistence: widget config round-trip preserves clockStyle safely', () => {
  const layout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          {
            kind: 'widget',
            itemId: 'widget:my-desktop:clock:abc',
            widgetId: 'my-desktop:clock',
            size: '2x2',
            col: 0,
            row: 0,
            config: { clockStyle: 'analog' },
          },
        ],
      },
    ],
  }
  const roundTripped = parseLayoutJson(serializeLayoutJson(layout))
  const item = roundTripped.pages[0].items[0]
  assert.equal(item.kind, 'widget')
  assert.deepEqual(item.config, { clockStyle: 'analog' })
})

test('Phase 4A source & localization invariants', async () => {
  const requiredKeys = [
    'widget.clock.styleLabel',
    'widget.clock.styleDigital',
    'widget.clock.styleAnalog',
    'widget.gallery.previewAria',
    'widget.gallery.previewFallback',
  ]
  for (const key of requiredKeys) {
    assert.ok(ZH_DICTIONARY[key], `Missing ZH key: ${key}`)
    assert.ok(EN_DICTIONARY[key], `Missing EN key: ${key}`)
  }

  const gallerySrc = await readFile(
    resolve(ROOT, 'src/client/widgets/WidgetGalleryDrawer.tsx'),
    'utf8',
  )
  assert.ok(gallerySrc.includes('createPortal('), 'WidgetGalleryDrawer must mount via createPortal')
  assert.ok(
    gallerySrc.includes('onPointerDown') && gallerySrc.includes('event.target === event.currentTarget'),
    'WidgetGalleryDrawer backdrop must close on pointerdown with target === currentTarget',
  )
  assert.ok(gallerySrc.includes("event.key === 'ArrowRight'"), 'Size radiogroup must support ArrowRight')
  assert.ok(gallerySrc.includes("event.key === 'ArrowLeft'"), 'Size radiogroup must support ArrowLeft')
  assert.ok(
    gallerySrc.includes('computeWidgetPreviewGeometry'),
    'WidgetGalleryDrawer must render proportionally scaled live previews',
  )

  const cardSrc = await readFile(resolve(ROOT, 'src/client/widgets/WidgetCard.tsx'), 'utf8')
  assert.ok(cardSrc.includes('registry.getSlotCrash(item.widgetId, item.itemId)'))
  assert.ok(cardSrc.includes('registry.clearSlotCrash(item.widgetId, item.itemId)'))
  assert.ok(cardSrc.includes('t: forwardedTranslate'))

  const recentSrc = await readFile(
    resolve(ROOT, 'src/client/widgets/RecentSessionsWidget.tsx'),
    'utf8',
  )
  assert.ok(recentSrc.includes('resolveWorkspaceDisplayTitle'))
  assert.ok(recentSrc.includes('RELATIVE_TIME_REFRESH_MS'))

  const pulseSrc = await readFile(
    resolve(ROOT, 'src/client/widgets/WorkspacePulseWidget.tsx'),
    'utf8',
  )
  assert.ok(pulseSrc.includes('useSyncExternalStore'))
})

test('Protocol v2: sanitizeWidgetSettings validates all 5 field types, caps at 6, and isolates throws', () => {
  const fields = sanitizeWidgetSettings([
    {
      key: 'mode',
      type: 'segmented',
      label: () => '显示模式',
      defaultValue: 'missing-option',
      options: [
        { value: 'compact', label: () => '紧凑' },
        { value: 'full', label: '完整' },
        { value: 'compact', label: '重复值应去重' },
      ],
    },
    {
      key: 'disk',
      type: 'select',
      label: () => {
        throw new Error('broken label thunk')
      },
      defaultValue: 'nvme0',
      options: () => [
        { value: 'nvme0', label: 'Macintosh HD' },
        { value: 'disk2', label: () => 'External SSD' },
      ],
    },
    {
      key: 'showTemp',
      type: 'toggle',
      label: '显示温度',
      defaultValue: true,
    },
    {
      key: 'warnAt',
      type: 'number',
      label: '告警阈值',
      defaultValue: 150,
      min: 50,
      max: 95,
      step: 5,
      unit: '%',
    },
    {
      key: 'note',
      type: 'text',
      label: '备注',
      defaultValue: 'x'.repeat(200),
      placeholder: () => '输入备注',
      maxLength: 120,
    },
    // Invalid key (starts with digit) -> dropped
    { key: '1bad', type: 'toggle', label: 'Bad Key', defaultValue: false },
    // Duplicate key -> dropped
    { key: 'mode', type: 'toggle', label: 'Dup Key', defaultValue: true },
    // Throwing options() -> dropped
    {
      key: 'brokenSelect',
      type: 'select',
      label: 'Broken',
      defaultValue: 'a',
      options: () => {
        throw new Error('options boom')
      },
    },
    // Empty options -> dropped
    { key: 'emptySeg', type: 'segmented', label: 'Empty', defaultValue: 'a', options: [] },
    // 6th valid field -> kept
    { key: 'sixth', type: 'toggle', label: 'Sixth', defaultValue: false },
    // 7th valid field -> capped out
    { key: 'seventh', type: 'toggle', label: 'Seventh', defaultValue: true },
  ])

  assert.equal(fields.length, MAX_WIDGET_SETTINGS_FIELDS)
  assert.deepEqual(
    fields.map((f) => f.key),
    ['mode', 'disk', 'showTemp', 'warnAt', 'note', 'sixth'],
  )

  // segmented: fallback to first option + dedup options
  assert.equal(fields[0].type, 'segmented')
  assert.equal(fields[0].defaultValue, 'compact')
  assert.equal(fields[0].options.length, 2)

  // select: label thunk throws -> falls back to key; dynamic options evaluated
  assert.equal(fields[1].type, 'select')
  assert.equal(fields[1].label, 'disk')
  assert.equal(fields[1].options.length, 2)

  // number: defaultValue clamped to [min, max]
  assert.equal(fields[3].type, 'number')
  assert.equal(fields[3].defaultValue, 95)
  assert.equal(fields[3].unit, '%')

  // text: maxLength clamped to MAX_WIDGET_TEXT_LENGTH and defaultValue sliced
  assert.equal(fields[4].type, 'text')
  assert.equal(fields[4].maxLength, MAX_WIDGET_TEXT_LENGTH)
  assert.equal(fields[4].defaultValue.length, MAX_WIDGET_TEXT_LENGTH)
  assert.equal(fields[4].placeholder, '输入备注')
})

test('Protocol v2: resolveWidgetConfig merges defaults, clamps numbers, and preserves v1 keys', () => {
  const harness = createMockRegistryContext()
  const registry = createMyDesktopWidgetRegistry(harness.ctx)

  registry.registerMeta({
    id: 'demo:disk',
    pluginName: '@local/dsh-disk-monitor',
    title: '磁盘状态',
    sizes: ['2x1', '2x2'],
    defaultConfig: { legacyFlag: 'v1-keep', warnAt: 80 },
    settings: [
      {
        key: 'unit',
        type: 'segmented',
        label: '单位',
        defaultValue: 'gb',
        options: [
          { value: 'gb', label: 'GB' },
          { value: 'tb', label: 'TB' },
        ],
      },
      {
        key: 'warnAt',
        type: 'number',
        label: '阈值',
        defaultValue: 85,
        min: 50,
        max: 95,
      },
      {
        key: 'showTemp',
        type: 'toggle',
        label: '温度',
        defaultValue: true,
      },
      {
        key: 'label',
        type: 'text',
        label: '标签',
        defaultValue: 'Main',
        maxLength: 6,
      },
    ],
  })

  harness.addSlot({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'demo:disk', label: 'Disk' },
    component: () => null,
    module: '@local/dsh-disk-monitor',
  })

  const meta = registry.getMeta('demo:disk')
  assert.ok(meta)
  assert.equal(meta.settings.length, 4)
  assert.deepEqual(meta.defaultConfig, {
    legacyFlag: 'v1-keep',
    unit: 'gb',
    warnAt: 80,
    showTemp: true,
    label: 'Main',
  })

  const resolved = resolveWidgetConfig(meta, {
    unit: 'invalid-unit',
    warnAt: 20,
    showTemp: 'not-bool',
    label: 'ABCDEFGHIJ',
    customV1Key: 42,
  })
  assert.deepEqual(resolved, {
    legacyFlag: 'v1-keep',
    unit: 'gb',
    warnAt: 50,
    showTemp: true,
    label: 'ABCDEF',
    customV1Key: 42,
  })

  registry.dispose()
})

test('Protocol v2: Gallery & Card have zero ClockWidget hardcoding and pass isPreview/updateConfig', async () => {
  const gallerySrc = await readFile(
    resolve(ROOT, 'src/client/widgets/WidgetGalleryDrawer.tsx'),
    'utf8',
  )
  assert.ok(!gallerySrc.includes('CLOCK_WIDGET_ID'), 'WidgetGalleryDrawer must not hardcode CLOCK_WIDGET_ID')
  assert.ok(!gallerySrc.includes('renderSlot('), 'WidgetGalleryDrawer must isolate previews from shared renderSlot')
  assert.ok(gallerySrc.includes('PreviewErrorBoundary'), 'WidgetGalleryDrawer must wrap previews in PreviewErrorBoundary')
  assert.ok(gallerySrc.includes('GalleryDrawerErrorBoundary'), 'WidgetGalleryDrawer must wrap drawer in GalleryDrawerErrorBoundary')
  assert.ok(gallerySrc.includes('isPreview: true'), 'WidgetGalleryDrawer must pass isPreview: true')
  assert.ok(gallerySrc.includes('resolveWidgetConfig'), 'WidgetGalleryDrawer must resolve declarative config')
  assert.ok(gallerySrc.includes('GallerySettingFieldRow'), 'WidgetGalleryDrawer must render generic settings')

  const cardSrc = await readFile(resolve(ROOT, 'src/client/widgets/WidgetCard.tsx'), 'utf8')
  assert.ok(!cardSrc.includes('CLOCK_WIDGET_ID'), 'WidgetCard must not hardcode CLOCK_WIDGET_ID')
  assert.ok(cardSrc.includes('isPreview: false'), 'WidgetCard must pass isPreview: false')
  assert.ok(cardSrc.includes('updateConfig: handleUpdateConfig'), 'WidgetCard must pass updateConfig')
  assert.ok(cardSrc.includes('WidgetMenuSettingField'), 'WidgetCard must render generic menu settings')

  const clockSrc = await readFile(resolve(ROOT, 'src/client/widgets/ClockWidget.tsx'), 'utf8')
  assert.ok(clockSrc.includes("key: 'clockStyle'"), 'ClockWidget must declare clockStyle via Protocol v2 settings')
  assert.ok(clockSrc.includes('!isPreview'), 'ClockWidget must pause timers in gallery preview mode')
})
