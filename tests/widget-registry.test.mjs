import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { MY_DESKTOP_WIDGET_SLOT } from '../src/shared/types.ts'
import { parseLayoutJson, serializeLayoutJson } from '../src/shared/persistence.ts'
import { resolveWorkspaceDisplayTitle } from '../src/shared/workspace-name.ts'
import { EN_DICTIONARY, ZH_DICTIONARY } from '../src/client/i18n/dictionaries.ts'
import { createMyDesktopWidgetRegistry } from '../src/client/widgets/widget-registry.ts'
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
    pluginName: '@local/dsh-my-desktop',
    title: '时钟与日期',
    sizes: ['1x2', '2x1', '2x2'],
    defaultSize: '2x2',
  })

  harness.addSlot({
    options: { name: MY_DESKTOP_WIDGET_SLOT, id: 'my-desktop:clock', label: 'Clock' },
    component: () => null,
    module: '@local/dsh-my-desktop',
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
  assert.ok(cardSrc.includes('t={forwardedTranslate}'))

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
