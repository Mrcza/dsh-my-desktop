import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_BACKGROUND_CONFIG,
  ICON_PALETTE,
  LIGHT_PHOTO_LOW_SCRIM_THRESHOLD,
  WALLPAPER_API_PATH,
  WALLPAPER_BLUR_INSET_MULTIPLIER,
  analyzeWallpaperPixels,
  buildScrimLayerStyle,
  buildWallpaperLayerStyle,
  buildWallpaperUrl,
  createDefaultSnapshot,
  fnv1aHash,
  getDefaultPaletteForItem,
  getPaletteById,
  isValidCssColor,
  parseBackgroundJson,
  parseDisplacedShortcutsJson,
  parseHostConfig,
  parseIconOverridesJson,
  parseLayoutJson,
  parseVisibilityJson,
  parseWarmCacheJson,
  resolveIconDisplayTitle,
  resolveIconPalette,
  sanitizeBackgroundConfig,
  serializeBackgroundJson,
  serializeDisplacedShortcutsJson,
  serializeIconOverridesJson,
  serializeLayoutJson,
  serializeSnapshotToHostConfig,
  serializeVisibilityJson,
  serializeWarmCache,
  shouldUseLightForegroundOverImage,
  useLightForegroundOverImage,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

test('background sanitization clamps scrimOpacity/blurPx and rejects CSS injection colors', () => {
  const sanitized = sanitizeBackgroundConfig({
    mode: 'image',
    preset: 'invalid-preset',
    imageFit: 'tile',
    imageBgColor: 'red; background-image: url(https://evil.test)',
    imageVersion: 4.9,
    scrimOpacity: 0.95,
    blurPx: 42,
  })

  assert.deepEqual(sanitized, {
    mode: 'image',
    preset: 'glow',
    imageFit: 'tile',
    imageBgColor: DEFAULT_BACKGROUND_CONFIG.imageBgColor,
    imageVersion: 4,
    scrimOpacity: 0.6,
    blurPx: 16,
  })

  const lowClamped = sanitizeBackgroundConfig({
    scrimOpacity: -0.5,
    blurPx: -3,
    imageVersion: -10,
    imageBgColor: '#1a2b3c',
  })
  assert.equal(lowClamped.scrimOpacity, 0)
  assert.equal(lowClamped.blurPx, 0)
  assert.equal(lowClamped.imageVersion, 0)
  assert.equal(lowClamped.imageBgColor, '#1a2b3c')

  assert.equal(isValidCssColor('#fff'), true)
  assert.equal(isValidCssColor('#10141c'), true)
  assert.equal(isValidCssColor('rgba(16, 20, 28, 0.85)'), true)
  assert.equal(isValidCssColor('transparent'), true)
  assert.equal(isValidCssColor('expression(alert(1))'), false)
  assert.equal(isValidCssColor('#fff; color: red'), false)
})

test('buildWallpaperLayerStyle generates exact CSS for all 5 Windows display modes + blur bleed scale', () => {
  assert.equal(buildWallpaperUrl(0), WALLPAPER_API_PATH)
  assert.equal(buildWallpaperUrl(7), `${WALLPAPER_API_PATH}?v=7`)

  const base = { ...DEFAULT_BACKGROUND_CONFIG, mode: 'image', imageVersion: 3, imageBgColor: '#0b0f17' }

  const fill = buildWallpaperLayerStyle({ ...base, imageFit: 'fill', blurPx: 0 })
  assert.deepEqual(fill, {
    backgroundImage: `url("${WALLPAPER_API_PATH}?v=3")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
  })

  const fit = buildWallpaperLayerStyle({ ...base, imageFit: 'fit', blurPx: 0 })
  assert.deepEqual(fit, {
    backgroundImage: `url("${WALLPAPER_API_PATH}?v=3")`,
    backgroundSize: 'contain',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    backgroundColor: '#0b0f17',
  })

  const stretch = buildWallpaperLayerStyle({ ...base, imageFit: 'stretch', blurPx: 0 })
  assert.equal(stretch.backgroundSize, '100% 100%')
  assert.equal(stretch.backgroundRepeat, 'no-repeat')

  const tile = buildWallpaperLayerStyle({ ...base, imageFit: 'tile', blurPx: 0 })
  assert.equal(tile.backgroundSize, 'auto')
  assert.equal(tile.backgroundPosition, 'top left')
  assert.equal(tile.backgroundRepeat, 'repeat')

  const center = buildWallpaperLayerStyle({ ...base, imageFit: 'center', blurPx: 8 })
  assert.deepEqual(center, {
    backgroundImage: `url("${WALLPAPER_API_PATH}?v=3")`,
    backgroundSize: 'auto',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    backgroundColor: '#0b0f17',
    filter: 'blur(8px)',
    inset: `-${Math.ceil(8 * WALLPAPER_BLUR_INSET_MULTIPLIER)}px`,
  })

  const maxBlur = buildWallpaperLayerStyle({ ...base, imageFit: 'fill', blurPx: 16 })
  assert.equal(maxBlur.inset, '-40px')

  assert.deepEqual(buildScrimLayerStyle({ ...base, scrimOpacity: 0.42 }), {
    backgroundColor: '#000000',
    opacity: 0.42,
  })

  // Text-legibility flag activates only for image mode when wallpaper is available
  assert.equal(useLightForegroundOverImage(base, true), true)
  assert.equal(useLightForegroundOverImage(base, false), false)
  assert.equal(shouldUseLightForegroundOverImage(DEFAULT_BACKGROUND_CONFIG, true), false)
})

test('analyzeWallpaperPixels detects light-photo snow scenes vs dark-photo scenes and extracts dominant accent', () => {
  const w = 32
  const h = 32
  const snowSky = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (y < h / 2) {
        snowSky[i] = 40
        snowSky[i + 1] = 110
        snowSky[i + 2] = 220
        snowSky[i + 3] = 255
      } else {
        snowSky[i] = 242
        snowSky[i + 1] = 246
        snowSky[i + 2] = 252
        snowSky[i + 3] = 255
      }
    }
  }
  const snowResult = analyzeWallpaperPixels(snowSky, w, h)
  assert.equal(snowResult.tone, 'light-photo')
  assert.ok(snowResult.lowerLuminance > 0.8)
  assert.ok(snowResult.dominantAccent !== null && snowResult.dominantAccent.startsWith('#'))
  assert.ok(LIGHT_PHOTO_LOW_SCRIM_THRESHOLD > 0 && LIGHT_PHOTO_LOW_SCRIM_THRESHOLD <= 0.35)

  const darkScene = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < darkScene.length; i += 4) {
    darkScene[i] = 20
    darkScene[i + 1] = 24
    darkScene[i + 2] = 36
    darkScene[i + 3] = 255
  }
  const darkResult = analyzeWallpaperPixels(darkScene, w, h)
  assert.equal(darkResult.tone, 'dark-photo')
  assert.ok(darkResult.overallLuminance < 0.2)
})

test('icon-palette exposes 10 distinct gradients, deterministic FNV-1a mapping, and override resolution', () => {
  assert.equal(ICON_PALETTE.length, 10)
  const uniqueIds = new Set(ICON_PALETTE.map((p) => p.id))
  assert.equal(uniqueIds.size, 10)
  for (const swatch of ICON_PALETTE) {
    assert.ok(swatch.labelZh.length > 0)
    assert.ok(swatch.labelEn.length > 0)
    assert.ok(swatch.gradient.startsWith('linear-gradient('))
    assert.ok(swatch.accent.startsWith('#'))
    assert.ok(swatch.rim.startsWith('rgba('))
  }

  // Deterministic FNV-1a hash
  const h1 = fnv1aHash('panel:disk-monitor')
  const h2 = fnv1aHash('panel:disk-monitor')
  assert.equal(h1, h2)
  assert.equal(getDefaultPaletteForItem('panel:disk-monitor').id, getDefaultPaletteForItem('panel:disk-monitor').id)

  // Override lookup with fallback
  const overrides = {
    'panel:disk-monitor': { paletteId: 'rose', customTitle: '  Disk I/O  ' },
    'panel:bad-override': { paletteId: 'nonexistent', customTitle: '   ' },
  }
  assert.equal(getPaletteById('rose')?.id, 'rose')
  assert.equal(resolveIconPalette('panel:disk-monitor', overrides).id, 'rose')
  assert.equal(
    resolveIconPalette('panel:bad-override', overrides).id,
    getDefaultPaletteForItem('panel:bad-override').id,
  )
  assert.equal(resolveIconDisplayTitle('panel:disk-monitor', 'Disk Monitor', overrides), 'Disk I/O')
  assert.equal(resolveIconDisplayTitle('panel:bad-override', 'Fallback', overrides), 'Fallback')
})

test('persistence round-trips full Host Config and warm cache cleanly', () => {
  const snapshot = {
    openOnStartup: true,
    maxColumns: 8,
    autoAlign: false,
    layout: {
      version: 1,
      pages: [
        {
          id: 'page-1',
          items: [
            { kind: 'app', itemId: 'panel:plugins', col: 0, row: 0 },
            {
              kind: 'folder',
              itemId: 'folder:f1',
              title: 'Tools',
              col: 1,
              row: 0,
              children: ['panel:a', 'panel:b'],
            },
            {
              kind: 'widget',
              itemId: 'widget:my-desktop:clock:1',
              widgetId: 'my-desktop:clock',
              size: '2x2',
              col: 2,
              row: 0,
            },
          ],
        },
      ],
    },
    background: {
      mode: 'image',
      preset: 'dotgrid',
      imageFit: 'fit',
      imageBgColor: '#121826',
      imageVersion: 5,
      scrimOpacity: 0.3,
      blurPx: 6,
    },
    iconOverrides: {
      'panel:plugins': { customTitle: 'Store', paletteId: 'emerald' },
    },
    visibility: {
      hiddenIds: ['panel:old'],
      shownBackgroundIds: ['bundle:@local/dsh-mcp'],
    },
    displacedShortcuts: [
      {
        commandId: 'sidebar.toggle',
        wasModified: true,
        previousBinding: { code: 'KeyB', modifiers: ['control', 'shift'] },
      },
    ],
  }

  const hostConfig = serializeSnapshotToHostConfig(snapshot)
  const parsedHost = parseHostConfig(hostConfig)
  assert.deepEqual(parsedHost, snapshot)

  const warmJson = serializeWarmCache(snapshot, 1700000000000)
  const warmParsed = parseWarmCacheJson(warmJson)
  assert.deepEqual(warmParsed, {
    version: 1,
    savedAt: 1700000000000,
    snapshot,
  })

  // Individual field serializers
  assert.deepEqual(parseLayoutJson(serializeLayoutJson(snapshot.layout)), snapshot.layout)
  assert.deepEqual(parseBackgroundJson(serializeBackgroundJson(snapshot.background)), snapshot.background)
  assert.deepEqual(
    parseIconOverridesJson(serializeIconOverridesJson(snapshot.iconOverrides)),
    snapshot.iconOverrides,
  )
  assert.deepEqual(parseVisibilityJson(serializeVisibilityJson(snapshot.visibility)), snapshot.visibility)
  assert.deepEqual(
    parseDisplacedShortcutsJson(serializeDisplacedShortcutsJson(snapshot.displacedShortcuts)),
    snapshot.displacedShortcuts,
  )
})

test('persistence recovers gracefully without throwing on corrupted, partial, or colliding JSON', () => {
  const brokenInputs = ['', '   ', '{not-json', 'null', '123', '[]', '{"version":99,"pages":[]}', undefined, null]

  for (const input of brokenInputs) {
    const layout = parseLayoutJson(input)
    assert.equal(layout.version, 1)
    assert.equal(layout.pages.length, 1)
    assert.equal(validateLayoutInvariants(layout).valid, true)

    assert.deepEqual(parseBackgroundJson(input), DEFAULT_BACKGROUND_CONFIG)
    assert.deepEqual(parseIconOverridesJson(input), {})
    assert.deepEqual(parseVisibilityJson(input), { hiddenIds: [], shownBackgroundIds: [] })
    assert.deepEqual(parseDisplacedShortcutsJson(input), [])
    assert.equal(parseWarmCacheJson(input), null)
  }

  assert.deepEqual(parseHostConfig(null), createDefaultSnapshot())

  // Healing overlapping persisted items, invalid widget size, and single-child folder
  const corruptLayoutJson = JSON.stringify({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:b', col: 0, row: 0 }, // collides with panel:a!
          { kind: 'widget', itemId: 'widget:x:1', widgetId: 'x', size: '99x99', col: 99, row: 99 },
          {
            kind: 'folder',
            itemId: 'folder:solo',
            title: '',
            col: 2,
            row: 0,
            children: ['panel:c', 'folder:nested', 'widget:bad:1', 'folder:solo'],
          },
          { kind: 'unknown', itemId: 'bad' },
        ],
      },
    ],
  })
  const healed = parseLayoutJson(corruptLayoutJson)
  assert.equal(validateLayoutInvariants(healed).valid, true)
  const healedItems = healed.pages.flatMap((p) => p.items)
  assert.equal(healedItems.some((i) => i.itemId === 'panel:a'), true)
  assert.equal(healedItems.some((i) => i.itemId === 'panel:b'), true)
  assert.equal(healedItems.some((i) => i.itemId === 'panel:c'), true) // dissolved from solo folder
  assert.equal(healedItems.some((i) => i.itemId === 'folder:solo'), false)
  const healedWidget = healedItems.find((i) => i.itemId === 'widget:x:1')
  assert.equal(healedWidget.size, '2x2')

  // Corrupted displaced shortcut entries drop malformed modifier entries without failing valid entries
  const mixedDisplaced = parseDisplacedShortcutsJson(
    JSON.stringify([
      { commandId: 'good.cmd', wasModified: false, previousBinding: { code: 'KeyB', modifiers: ['shift', 'control'] } },
      { commandId: 'bad.mod', wasModified: true, previousBinding: { code: 'KeyK', modifiers: ['invalid'] } },
      { commandId: 'good.cmd', wasModified: true, previousBinding: null }, // duplicate dropped
    ]),
  )
  assert.deepEqual(mixedDisplaced, [
    { commandId: 'good.cmd', wasModified: false, previousBinding: { code: 'KeyB', modifiers: ['control', 'shift'] } },
  ])
})

test('persistence preserves 8x5 placements (cols 6-7 and row 4) losslessly across 8 <-> 6 mode switches', () => {
  const wideLayout = {
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          { kind: 'app', itemId: 'panel:col7', col: 7, row: 0 },
          { kind: 'app', itemId: 'panel:row4', col: 3, row: 4 },
          { kind: 'app', itemId: 'panel:corner8x5', col: 7, row: 4 },
          {
            kind: 'widget',
            itemId: 'widget:my-desktop:clock:row4',
            widgetId: 'my-desktop:clock',
            size: '2x2',
            col: 6,
            row: 3,
          },
        ],
      },
    ],
  }

  const hostConfig6 = {
    maxColumns: 6,
    layoutJson: serializeLayoutJson(wideLayout),
  }
  const parsedUnder6 = parseHostConfig(hostConfig6)
  assert.equal(parsedUnder6.maxColumns, 6)
  assert.deepEqual(parsedUnder6.layout, wideLayout)

  // Switching back to 8-col retains exact 8x5 coordinates without clamping
  const parsedUnder8 = parseHostConfig({
    maxColumns: 8,
    layoutJson: serializeLayoutJson(parsedUnder6.layout),
  })
  assert.equal(parsedUnder8.maxColumns, 8)
  assert.deepEqual(parsedUnder8.layout, wideLayout)

  // Invalid maxColumns falls back to 6
  assert.equal(parseHostConfig({ maxColumns: 99 }).maxColumns, 6)
})
