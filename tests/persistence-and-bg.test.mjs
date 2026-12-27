import test from 'node:test'
import assert from 'node:assert/strict'

import {
  BACKGROUND_PRESETS,
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_DISPLAY_LAYOUT_PREFERENCES,
  DEFAULT_HOST_INTEGRATION,
  DEFAULT_ICON_TINT_HUE,
  DEFAULT_PREFERENCES_V1,
  DEFAULT_WALLPAPER_ID,
  GLASS_STYLE_PRESETS,
  ICON_EMOJI_PRESETS,
  ICON_GLYPH_PRESETS,
  ICON_PALETTE,
  ICON_STYLE_PRESETS,
  MY_DESKTOP_PROFILE_SCHEMA,
  hexToHue,
  parseCustomSymbol,
  parseProfileImport,
  resolveIconCustomSymbol,
  sanitizeIconTintHue,
  LIGHT_PHOTO_LOW_SCRIM_THRESHOLD,
  WALLPAPER_API_PATH,
  WALLPAPER_BLUR_INSET_MULTIPLIER,
  analyzeWallpaperPixels,
  areLayoutsEqual,
  buildScrimLayerStyle,
  buildVignetteLayerStyle,
  buildWallpaperLayerStyle,
  buildWallpaperUrl,
  createDefaultPreferences,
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
  parsePreferencesJson,
  parseVisibilityJson,
  parseWarmCacheJson,
  resolveEffectiveBackground,
  resolveIconDisplayTitle,
  resolveIconPalette,
  sanitizeBackgroundConfig,
  sanitizePreferences,
  serializeBackgroundJson,
  serializeDisplacedShortcutsJson,
  serializeIconOverridesJson,
  serializeLayoutJson,
  serializePreferencesJson,
  serializeProfileExport,
  serializeSnapshotToHostConfig,
  serializeVisibilityJson,
  serializeWarmCache,
  shouldUseLightForegroundOverImage,
  useLightForegroundOverImage,
  validateLayoutInvariants,
} from '../src/shared/index.ts'

test('background sanitization clamps scrimOpacity/blurPx/vignette/saturation and rejects CSS injection colors', () => {
  const sanitized = sanitizeBackgroundConfig({
    mode: 'image',
    preset: 'invalid-preset',
    wallpaperId: '../evil',
    imageFit: 'tile',
    imageBgColor: 'red; background-image: url(https://evil.test)',
    imageVersion: 4.9,
    scrimOpacity: 0.95,
    blurPx: 42,
    vignetteOpacity: 0.99,
    saturation: 2.5,
  })

  assert.deepEqual(sanitized, {
    mode: 'image',
    preset: DEFAULT_BACKGROUND_CONFIG.preset,
    wallpaperId: null,
    imageFit: 'tile',
    imageBgColor: DEFAULT_BACKGROUND_CONFIG.imageBgColor,
    imageVersion: 4,
    scrimOpacity: 0.6,
    blurPx: 16,
    vignetteOpacity: 0.6,
    saturation: 1.3,
  })

  const lowClamped = sanitizeBackgroundConfig({
    scrimOpacity: -0.5,
    blurPx: -3,
    vignetteOpacity: -0.2,
    saturation: 0.1,
    imageVersion: -10,
    imageBgColor: '#1a2b3c',
    wallpaperId: 'wp-abcdef0123456789',
  })
  assert.equal(lowClamped.scrimOpacity, 0)
  assert.equal(lowClamped.blurPx, 0)
  assert.equal(lowClamped.vignetteOpacity, 0)
  assert.equal(lowClamped.saturation, 0.8)
  assert.equal(lowClamped.imageVersion, 0)
  assert.equal(lowClamped.imageBgColor, '#1a2b3c')
  assert.equal(lowClamped.wallpaperId, 'wp-abcdef0123456789')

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
      preset: 'aurora',
      wallpaperId: 'wp-0123456789abcdef',
      imageFit: 'fit',
      imageBgColor: '#121826',
      imageVersion: 5,
      scrimOpacity: 0.3,
      blurPx: 6,
      vignetteOpacity: 0.25,
      saturation: 1.15,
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
    preferences: {
      version: 1,
      wallpaperPair: {
        enabled: true,
        light: {
          ...DEFAULT_BACKGROUND_CONFIG,
          mode: 'preset',
          preset: 'horizon',
        },
        dark: {
          ...DEFAULT_BACKGROUND_CONFIG,
          mode: 'image',
          wallpaperId: DEFAULT_WALLPAPER_ID,
          scrimOpacity: 0.25,
          vignetteOpacity: 0.35,
          saturation: 1.1,
        },
      },
      appearance: {
        iconSize: 'standard',
        labelStyle: 'auto',
        glassStyle: 'balanced',
        iconStyle: 'default',
        iconTintHue: 216,
        autoHideToolbar: false,
        reduceMotion: false,
      },
      dock: {
        spotlightStyle: 'pill',
        showPageDots: true,
        showDock: true,
        showSpotlight: true,
      },
      hostIntegration: {
        simplifySidebar: true,
        autoCollapseSidebar: true,
        showLeadingHomeButton: true,
      },
      display: { ...DEFAULT_DISPLAY_LAYOUT_PREFERENCES },
    },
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
            col: 5,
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

test('Phase 3A: 6 presets, vignette/saturation CSS, multi-wallpaper URLs, and preferencesJson sanitization', () => {
  // All 6 curated presets validate cleanly
  assert.deepEqual([...BACKGROUND_PRESETS], ['minimal', 'glow', 'dotgrid', 'aurora', 'horizon', 'studiofilm'])
  for (const preset of BACKGROUND_PRESETS) {
    assert.equal(sanitizeBackgroundConfig({ preset }).preset, preset)
  }

  // Multi-wallpaper URL builder
  assert.equal(buildWallpaperUrl(0, WALLPAPER_API_PATH, 'default'), `${WALLPAPER_API_PATH}?default=1`)
  assert.equal(buildWallpaperUrl(99, WALLPAPER_API_PATH, 'default'), `${WALLPAPER_API_PATH}?default=1`)
  assert.equal(
    buildWallpaperUrl(42, WALLPAPER_API_PATH, 'wp-0123456789abcdef'),
    `${WALLPAPER_API_PATH}?id=wp-0123456789abcdef&v=42`,
  )
  assert.equal(buildWallpaperUrl(0, WALLPAPER_API_PATH, '../bad'), WALLPAPER_API_PATH)

  // Combined blur + saturation filter & vignette style
  const tuned = buildWallpaperLayerStyle({
    ...DEFAULT_BACKGROUND_CONFIG,
    mode: 'image',
    wallpaperId: 'default',
    blurPx: 6,
    saturation: 1.2,
  })
  assert.equal(tuned.backgroundImage, `url("${WALLPAPER_API_PATH}?default=1")`)
  assert.equal(tuned.filter, 'blur(6px) saturate(1.2)')

  const satOnly = buildWallpaperLayerStyle({
    ...DEFAULT_BACKGROUND_CONFIG,
    mode: 'image',
    blurPx: 0,
    saturation: 0.85,
  })
  assert.equal(satOnly.filter, 'saturate(0.85)')

  const vignette = buildVignetteLayerStyle({
    ...DEFAULT_BACKGROUND_CONFIG,
    vignetteOpacity: 0.4,
  })
  assert.equal(vignette.opacity, 0.4)
  assert.ok(vignette.background.startsWith('radial-gradient('))

  // preferencesJson defaults, sanitization, and corrupt/unknown-version recovery
  assert.deepEqual(parsePreferencesJson(''), createDefaultPreferences())
  assert.deepEqual(parsePreferencesJson('{corrupt'), DEFAULT_PREFERENCES_V1)
  assert.deepEqual(parsePreferencesJson(JSON.stringify({ version: 99 })), DEFAULT_PREFERENCES_V1)

  const dirtyPrefs = sanitizePreferences({
    version: 1,
    wallpaperPair: {
      enabled: true,
      light: { mode: 'preset', preset: 'studiofilm', saturation: 99 },
      dark: { mode: 'image', wallpaperId: 'wp-abcdef0123456789', vignetteOpacity: 0.9 },
    },
    appearance: {
      iconSize: 'huge-invalid',
      labelStyle: 'clean',
      glassStyle: 'tinted',
      reduceMotion: true,
    },
    dock: {
      spotlightStyle: 'bar',
      showPageDots: false,
    },
  })
  assert.equal(dirtyPrefs.version, 1)
  assert.equal(dirtyPrefs.wallpaperPair.enabled, true)
  assert.equal(dirtyPrefs.wallpaperPair.light.preset, 'studiofilm')
  assert.equal(dirtyPrefs.wallpaperPair.light.saturation, 1.3)
  assert.equal(dirtyPrefs.wallpaperPair.dark.wallpaperId, 'wp-abcdef0123456789')
  assert.equal(dirtyPrefs.wallpaperPair.dark.vignetteOpacity, 0.6)
  assert.equal(dirtyPrefs.appearance.iconSize, 'standard')
  assert.equal(dirtyPrefs.appearance.labelStyle, 'clean')
  assert.equal(dirtyPrefs.appearance.glassStyle, 'high-contrast')
  assert.equal(dirtyPrefs.appearance.reduceMotion, true)
  assert.equal(dirtyPrefs.dock.spotlightStyle, 'bar')
  assert.equal(dirtyPrefs.dock.showPageDots, false)

  const roundTripped = parsePreferencesJson(serializePreferencesJson(dirtyPrefs))
  assert.deepEqual(roundTripped, dirtyPrefs)

  // resolveEffectiveBackground switches cleanly with host colorScheme when paired
  const singleBg = { ...DEFAULT_BACKGROUND_CONFIG, mode: 'preset', preset: 'minimal' }
  assert.deepEqual(
    resolveEffectiveBackground(singleBg, createDefaultPreferences(), 'dark'),
    singleBg,
  )
  assert.equal(
    resolveEffectiveBackground(singleBg, dirtyPrefs, 'light').preset,
    'studiofilm',
  )
  assert.equal(
    resolveEffectiveBackground(singleBg, dirtyPrefs, 'dark').wallpaperId,
    'wp-abcdef0123456789',
  )
})

test('Phase 3B: iconStyle, iconTintHue, wallpaper accent hexToHue, maxColumns=5, and customSymbol persistence', () => {
  assert.deepEqual([...ICON_STYLE_PRESETS], ['default', 'dark', 'tinted'])
  assert.equal(DEFAULT_ICON_TINT_HUE, 216)
  assert.equal(ICON_GLYPH_PRESETS.length, 12)
  assert.equal(ICON_EMOJI_PRESETS.length, 12)

  // Every palette swatch has a valid darkAccent neon color
  for (const swatch of ICON_PALETTE) {
    assert.ok(typeof swatch.darkAccent === 'string' && swatch.darkAccent.startsWith('#'))
  }

  // Hue sanitization wraps/normalizes safely
  assert.equal(sanitizeIconTintHue(216), 216)
  assert.equal(sanitizeIconTintHue(360), 360)
  assert.equal(sanitizeIconTintHue(405), 45)
  assert.equal(sanitizeIconTintHue(-30), 330)
  assert.equal(sanitizeIconTintHue(Number.NaN), DEFAULT_ICON_TINT_HUE)

  // Wallpaper accent hex -> HSL hue extraction
  assert.equal(hexToHue('#ff0000'), 0)
  assert.equal(hexToHue('#00ff00'), 120)
  assert.equal(hexToHue('#0000ff'), 240)
  assert.equal(hexToHue('#2563eb'), 221)
  assert.equal(hexToHue('not-a-color'), null)
  assert.equal(hexToHue(null), null)

  // Preferences sanitization for Dark / Tinted / Large mode
  const styledPrefs = sanitizePreferences({
    version: 1,
    appearance: {
      iconSize: 'large',
      iconStyle: 'tinted',
      iconTintHue: 185,
    },
  })
  assert.equal(styledPrefs.appearance.iconSize, 'large')
  assert.equal(styledPrefs.appearance.iconStyle, 'tinted')
  assert.equal(styledPrefs.appearance.iconTintHue, 185)
  assert.deepEqual(parsePreferencesJson(serializePreferencesJson(styledPrefs)), styledPrefs)

  const fallbackStyle = sanitizePreferences({
    version: 1,
    appearance: {
      iconStyle: 'neon-invalid',
      iconTintHue: 'bad',
    },
  })
  assert.equal(fallbackStyle.appearance.iconStyle, 'default')
  assert.equal(fallbackStyle.appearance.iconTintHue, DEFAULT_ICON_TINT_HUE)

  // maxColumns accepts 5 (5x3 spacious), 6 (6x4 standard), 8 (8x5 compact)
  assert.equal(parseHostConfig({ maxColumns: 5 }).maxColumns, 5)
  assert.equal(parseHostConfig({ maxColumns: 6 }).maxColumns, 6)
  assert.equal(parseHostConfig({ maxColumns: 8 }).maxColumns, 8)

  // Custom vector glyph & emoji overrides round-trip and sanitize cleanly
  assert.deepEqual(parseCustomSymbol('glyph:terminal'), { kind: 'glyph', glyphId: 'terminal' })
  assert.deepEqual(parseCustomSymbol('🚀'), { kind: 'emoji', text: '🚀' })
  assert.equal(parseCustomSymbol('glyph:nonexistent'), null)
  assert.equal(parseCustomSymbol('   '), null)

  const overrides = parseIconOverridesJson(
    serializeIconOverridesJson({
      'panel:term': { customTitle: 'Shell', paletteId: 'indigo', customSymbol: 'glyph:terminal' },
      'panel:rocket': { customSymbol: '🚀' },
      'panel:empty': { customSymbol: '   ' },
    }),
  )
  assert.deepEqual(overrides['panel:term'], {
    customTitle: 'Shell',
    paletteId: 'indigo',
    customSymbol: 'glyph:terminal',
  })
  assert.deepEqual(overrides['panel:rocket'], { customSymbol: '🚀' })
  assert.equal(overrides['panel:empty'], undefined)
  assert.deepEqual(resolveIconCustomSymbol('panel:term', overrides), {
    kind: 'glyph',
    glyphId: 'terminal',
  })
  assert.deepEqual(resolveIconCustomSymbol('panel:rocket', overrides), {
    kind: 'emoji',
    text: '🚀',
  })
})

test('Phase 3C: glassStyle 3-tier migration, UI element & hostIntegration flags, and profile JSON export/import validation', () => {
  assert.deepEqual([...GLASS_STYLE_PRESETS], ['crystal', 'balanced', 'high-contrast'])
  assert.deepEqual(DEFAULT_HOST_INTEGRATION, {
    simplifySidebar: true,
    autoCollapseSidebar: true,
    showLeadingHomeButton: true,
  })

  // Legacy glassStyle values migrate cleanly
  assert.equal(sanitizePreferences({ appearance: { glassStyle: 'clear' } }).appearance.glassStyle, 'crystal')
  assert.equal(sanitizePreferences({ appearance: { glassStyle: 'frosted' } }).appearance.glassStyle, 'balanced')
  assert.equal(sanitizePreferences({ appearance: { glassStyle: 'tinted' } }).appearance.glassStyle, 'high-contrast')
  assert.equal(sanitizePreferences({ appearance: { glassStyle: 'crystal' } }).appearance.glassStyle, 'crystal')
  assert.equal(sanitizePreferences({ appearance: { glassStyle: 'unknown-value' } }).appearance.glassStyle, 'balanced')

  // UI element & hostIntegration switches sanitize cleanly
  const customPrefs = sanitizePreferences({
    version: 1,
    appearance: {
      glassStyle: 'crystal',
      autoHideToolbar: true,
    },
    dock: {
      showDock: false,
      showSpotlight: false,
    },
    hostIntegration: {
      simplifySidebar: false,
      autoCollapseSidebar: true,
      showLeadingHomeButton: false,
    },
  })
  assert.equal(customPrefs.appearance.glassStyle, 'crystal')
  assert.equal(customPrefs.appearance.autoHideToolbar, true)
  assert.equal(customPrefs.dock.showDock, false)
  assert.equal(customPrefs.dock.showSpotlight, false)
  assert.deepEqual(customPrefs.hostIntegration, {
    simplifySidebar: false,
    autoCollapseSidebar: true,
    showLeadingHomeButton: false,
  })

  // Full profile export/import round-trip
  const snapshot = {
    ...createDefaultSnapshot(),
    maxColumns: 5,
    autoAlign: false,
    openOnStartup: true,
    background: {
      ...DEFAULT_BACKGROUND_CONFIG,
      mode: 'preset',
      preset: 'aurora',
      scrimOpacity: 0.25,
      blurPx: 4,
    },
    preferences: customPrefs,
    layout: {
      version: 1,
      pages: [
        {
          id: 'page-1',
          items: [
            { kind: 'app', itemId: 'panel:plugins', col: 0, row: 0 },
            { kind: 'app', itemId: 'panel:files', col: 1, row: 0 },
          ],
        },
      ],
    },
    iconOverrides: {
      'panel:plugins': { customTitle: 'Market', paletteId: 'amber', customSymbol: 'glyph:sparkles' },
    },
    visibility: {
      hiddenIds: ['panel:legacy'],
      shownBackgroundIds: ['bundle:@local/dsh-mcp'],
    },
  }

  const exportedJson = serializeProfileExport(snapshot, '2026-12-19T00:00:00.000Z')
  const exportedParsed = JSON.parse(exportedJson)
  assert.equal(exportedParsed.schema, MY_DESKTOP_PROFILE_SCHEMA)
  assert.equal(exportedParsed.version, 1)
  assert.equal(exportedParsed.exportedAt, '2026-12-19T00:00:00.000Z')

  const imported = parseProfileImport(exportedJson)
  assert.equal(imported.ok, true)
  assert.equal(imported.profile.maxColumns, 5)
  assert.equal(imported.profile.autoAlign, false)
  assert.deepEqual(imported.profile.background, snapshot.background)
  assert.deepEqual(imported.profile.preferences, snapshot.preferences)
  assert.deepEqual(imported.profile.layout, snapshot.layout)
  assert.deepEqual(imported.profile.iconOverrides, snapshot.iconOverrides)
  assert.deepEqual(imported.profile.visibility, snapshot.visibility)

  // Dirty import with out-of-range values & colliding layout items gets strictly sanitized without throwing
  const dirtyProfileJson = JSON.stringify({
    schema: MY_DESKTOP_PROFILE_SCHEMA,
    version: 1,
    maxColumns: 99,
    background: {
      mode: 'image',
      imageBgColor: 'red; background: url(https://evil.test)',
      scrimOpacity: 99,
      blurPx: 99,
    },
    preferences: {
      appearance: { glassStyle: 'clear', iconTintHue: 750, autoHideToolbar: true },
      hostIntegration: { simplifySidebar: false },
    },
    layout: {
      version: 1,
      pages: [
        {
          id: 'page-1',
          items: [
            { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
            { kind: 'app', itemId: 'panel:b', col: 0, row: 0 },
          ],
        },
      ],
    },
  })
  const sanitizedImport = parseProfileImport(dirtyProfileJson, { allowPartial: true })
  assert.equal(sanitizedImport.ok, true)
  assert.equal(sanitizedImport.profile.maxColumns, undefined)
  assert.equal(sanitizedImport.profile.background.scrimOpacity, 0.6)
  assert.equal(sanitizedImport.profile.background.blurPx, 16)
  assert.equal(sanitizedImport.profile.background.imageBgColor, DEFAULT_BACKGROUND_CONFIG.imageBgColor)
  assert.equal(sanitizedImport.profile.preferences.appearance.glassStyle, 'crystal')
  assert.equal(sanitizedImport.profile.preferences.appearance.iconTintHue, 30)
  assert.equal(sanitizedImport.profile.preferences.hostIntegration.simplifySidebar, false)
  assert.equal(sanitizedImport.profile.preferences.hostIntegration.autoCollapseSidebar, true)
  assert.equal(validateLayoutInvariants(sanitizedImport.profile.layout).valid, true)

  // Rejection error codes on invalid / malicious / mismatched files
  assert.deepEqual(parseProfileImport('   '), { ok: false, error: 'empty' })
  assert.deepEqual(parseProfileImport('{broken json'), { ok: false, error: 'invalid_json' })
  assert.deepEqual(parseProfileImport('[]'), { ok: false, error: 'not_object' })
  assert.deepEqual(parseProfileImport('"hello"'), { ok: false, error: 'not_object' })
  assert.deepEqual(
    parseProfileImport(JSON.stringify({ schema: 'other.plugin.v1', version: 1, preferences: {} })),
    { ok: false, error: 'unsupported_schema' },
  )
  assert.deepEqual(
    parseProfileImport(JSON.stringify({ schema: MY_DESKTOP_PROFILE_SCHEMA, version: 2, preferences: {} })),
    { ok: false, error: 'unsupported_version' },
  )
  assert.deepEqual(
    parseProfileImport(JSON.stringify({ schema: MY_DESKTOP_PROFILE_SCHEMA, version: 1 })),
    { ok: false, error: 'missing_sections' },
  )
})

test('P2-1: parseProfileImport strictly validates preferences.appearance, dock, and hostIntegration sub-fields', () => {
  const baseProfile = JSON.parse(
    serializeProfileExport(createDefaultSnapshot(), '2026-12-23T00:00:00.000Z'),
  )
  assert.equal(parseProfileImport(JSON.stringify(baseProfile)).ok, true)

  const invalidAppearanceCases = [
    { iconStyle: 123 },
    { iconStyle: 'neon-invalid' },
    { iconTintHue: 'blue' },
    { iconTintHue: null },
    { iconSize: 42 },
    { iconSize: 'jumbo' },
    { labelStyle: false },
    { labelStyle: 'hidden' },
    { glassStyle: 'clear' }, // legacy alias rejected in strict full import
    { glassStyle: 9 },
    { autoHideToolbar: 'yes' },
    { reduceMotion: 1 },
  ]
  for (const patch of invalidAppearanceCases) {
    const candidate = {
      ...baseProfile,
      preferences: {
        ...baseProfile.preferences,
        appearance: { ...baseProfile.preferences.appearance, ...patch },
      },
    }
    assert.deepEqual(
      parseProfileImport(JSON.stringify(candidate)),
      { ok: false, error: 'invalid_section' },
      `expected strict invalid_section for appearance=${JSON.stringify(patch)}`,
    )
  }

  const invalidDockCases = [
    { showDock: 'yes' },
    { showSpotlight: 0 },
    { spotlightStyle: 'floating' },
    { spotlightStyle: true },
    { showPageDots: 'true' },
  ]
  for (const patch of invalidDockCases) {
    const candidate = {
      ...baseProfile,
      preferences: {
        ...baseProfile.preferences,
        dock: { ...baseProfile.preferences.dock, ...patch },
      },
    }
    assert.deepEqual(
      parseProfileImport(JSON.stringify(candidate)),
      { ok: false, error: 'invalid_section' },
      `expected strict invalid_section for dock=${JSON.stringify(patch)}`,
    )
  }

  const invalidHostCases = [
    { simplifySidebar: 'false' },
    { autoCollapseSidebar: 1 },
    { showLeadingHomeButton: null },
  ]
  for (const patch of invalidHostCases) {
    const candidate = {
      ...baseProfile,
      preferences: {
        ...baseProfile.preferences,
        hostIntegration: { ...baseProfile.preferences.hostIntegration, ...patch },
      },
    }
    assert.deepEqual(
      parseProfileImport(JSON.stringify(candidate)),
      { ok: false, error: 'invalid_section' },
      `expected strict invalid_section for hostIntegration=${JSON.stringify(patch)}`,
    )
  }

  // Partial mode still rejects wrong types while keeping legacy string aliases compatible.
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        schema: MY_DESKTOP_PROFILE_SCHEMA,
        version: 1,
        preferences: { dock: { showDock: 'yes' } },
      }),
      { allowPartial: true },
    ),
    { ok: false, error: 'invalid_section' },
  )
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        schema: MY_DESKTOP_PROFILE_SCHEMA,
        version: 1,
        preferences: { appearance: { iconTintHue: 'blue' } },
      }),
      { allowPartial: true },
    ),
    { ok: false, error: 'invalid_section' },
  )
  assert.deepEqual(
    parseProfileImport(
      JSON.stringify({
        schema: MY_DESKTOP_PROFILE_SCHEMA,
        version: 1,
        preferences: { hostIntegration: { simplifySidebar: 'no' } },
      }),
      { allowPartial: true },
    ),
    { ok: false, error: 'invalid_section' },
  )
  assert.equal(
    parseProfileImport(
      JSON.stringify({
        schema: MY_DESKTOP_PROFILE_SCHEMA,
        version: 1,
        preferences: { appearance: { glassStyle: 'clear' } },
      }),
      { allowPartial: true },
    ).ok,
    true,
  )
})

test('Phase 5A: areLayoutsEqual performs fast pure structural comparison across pages, apps, folders, and widgets', () => {
  const makeBase = () => ({
    version: 1,
    pages: [
      {
        id: 'page-1',
        items: [
          { kind: 'app', itemId: 'panel:a', col: 0, row: 0 },
          {
            kind: 'folder',
            itemId: 'folder:f1',
            title: 'Tools',
            col: 1,
            row: 0,
            children: ['panel:b', 'panel:c'],
          },
          {
            kind: 'widget',
            itemId: 'widget:clock:1',
            widgetId: 'my-desktop:clock',
            size: '2x2',
            col: 2,
            row: 0,
            config: { timezone: 'Asia/Tokyo', nested: { showSeconds: true, tags: ['a', 'b'] } },
          },
        ],
      },
      {
        id: 'page-2',
        items: [{ kind: 'app', itemId: 'panel:d', col: 0, row: 0 }],
      },
    ],
  })

  const base = makeBase()
  assert.equal(areLayoutsEqual(base, base), true)
  assert.equal(areLayoutsEqual(base, makeBase()), true)

  // Page count & page ID differences
  const fewerPages = makeBase()
  fewerPages.pages.pop()
  assert.equal(areLayoutsEqual(base, fewerPages), false)

  const renamedPage = makeBase()
  renamedPage.pages[1].id = 'page-99'
  assert.equal(areLayoutsEqual(base, renamedPage), false)

  // Item order, coordinate, and itemId differences
  const movedApp = makeBase()
  movedApp.pages[0].items[0].col = 4
  assert.equal(areLayoutsEqual(base, movedApp), false)

  const swappedOrder = makeBase()
  swappedOrder.pages[0].items = [swappedOrder.pages[0].items[1], swappedOrder.pages[0].items[0], swappedOrder.pages[0].items[2]]
  assert.equal(areLayoutsEqual(base, swappedOrder), false)

  // Folder title and children differences
  const renamedFolder = makeBase()
  renamedFolder.pages[0].items[1].title = 'Dev'
  assert.equal(areLayoutsEqual(base, renamedFolder), false)

  const diffChildrenOrder = makeBase()
  diffChildrenOrder.pages[0].items[1].children = ['panel:c', 'panel:b']
  assert.equal(areLayoutsEqual(base, diffChildrenOrder), false)

  const extraChild = makeBase()
  extraChild.pages[0].items[1].children.push('panel:x')
  assert.equal(areLayoutsEqual(base, extraChild), false)

  // Widget size, widgetId, and deep config differences
  const resizedWidget = makeBase()
  resizedWidget.pages[0].items[2].size = '4x2'
  assert.equal(areLayoutsEqual(base, resizedWidget), false)

  const diffWidgetConfig = makeBase()
  diffWidgetConfig.pages[0].items[2].config.nested.showSeconds = false
  assert.equal(areLayoutsEqual(base, diffWidgetConfig), false)

  const diffWidgetConfigKeys = makeBase()
  diffWidgetConfigKeys.pages[0].items[2].config.extra = 1
  assert.equal(areLayoutsEqual(base, diffWidgetConfigKeys), false)
})
