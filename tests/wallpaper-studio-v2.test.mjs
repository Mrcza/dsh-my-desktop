/**
 * Tests for Wallpaper Atmosphere Studio v3 (Dynamic Atmosphere Upgrade):
 * 1. `STUDIO_ATMOSPHERE_PRESETS` (4 worlds) & `resolveStudioPreset` mapping all 7 `BackgroundPreset` values
 * 2. `sanitizeBackgroundConfig` backward compatibility (exact 10-key default shape), `presetInteractive`, `'caustics'`, and injection rejection
 * 3. `buildPresetThemeTokens` across all 7 presets × 9 palettes × light/dark: CSS vars, normalized `PresetRgbTokens` (`0..1`), 5-layer `mountainLayers`, and `rimLightColor`
 * 4. `pickRandomAtmosphere`, `resolveSlideshowPlaylist` (4 studio worlds default), & `advanceSlideshowStep` sequential/no-repeat shuffle
 * 5. `reconcileDeletedWallpaperReferences` pruning deleted local IDs from `slideshow.selectedIds`
 * 6. Shader invariants (GLSL ES 1.00 compatibility, Prism Sanctuary sculpted glass domes + anti-trypophobia guards, 4-iteration optical caustics + chromatic dispersion, micro-dithering)
 * 7. Runtime lifecycle checks for `createWebGLAtmosphere`, `createDotgridCanvas`, `createHorizonCanvas` (null fallback, idle rAF shutdown, impulse/pointer wake, pause, dispose)
 * 8. Source contracts for `webgl-engine.ts`, `dotgrid-canvas.ts`, `horizon-canvas.ts`, `PresetBackdrop.tsx`, `BackgroundLayer.tsx`, `WallpaperControls.tsx`, `desktop.css`, and `overlays.css`
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  BACKGROUND_PRESETS,
  BUILTIN_LIANG_WALLPAPER_ID,
  BUILTIN_WALLPAPER_IDS,
  BUILTIN_WHALE_WALLPAPER_ID,
  DEFAULT_BACKGROUND_CONFIG,
  DEFAULT_WALLPAPER_ID,
  PRESET_PALETTE_IDS,
  STUDIO_ATMOSPHERE_PRESETS,
  advanceSlideshowStep,
  buildPresetThemeTokens,
  createDefaultPreferences,
  createShuffledOrder,
  getMotionDurationMultiplier,
  hexToHsl,
  hslToHex,
  normalizeHex6,
  parseCssColorToRgb,
  pickRandomAtmosphere,
  reconcileDeletedWallpaperReferences,
  resolveSlideshowPlaylist,
  resolveStudioPreset,
  rgbToCss,
  sanitizeBackgroundConfig,
  sanitizeWallpaperSlideshow,
} from '../src/shared/index.ts'
import {
  LIQUID_CAUSTICS_FRAGMENT_SRC,
  LIQUID_SILK_FRAGMENT_SRC,
  PRISM_SANCTUARY_FRAGMENT_SRC,
  VERTEX_SHADER_SRC,
} from '../src/client/desktop/atmosphere/shaders.ts'
import { createWebGLAtmosphere } from '../src/client/desktop/atmosphere/webgl-engine.ts'
import { createDotgridCanvas } from '../src/client/desktop/atmosphere/dotgrid-canvas.ts'
import { createHorizonCanvas } from '../src/client/desktop/atmosphere/horizon-canvas.ts'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const ALL_SEVEN_PRESETS = [...BACKGROUND_PRESETS, 'caustics']

function readSrc(relPath) {
  return readFileSync(join(ROOT, relPath), 'utf8')
}

function assertValidRgbTuple(tuple, label) {
  assert.equal(Array.isArray(tuple), true, `${label} must be an array`)
  assert.equal(tuple.length, 3, `${label} must have 3 channels`)
  for (let i = 0; i < 3; i += 1) {
    const ch = tuple[i]
    assert.equal(typeof ch, 'number', `${label}[${i}] must be a number`)
    assert.ok(Number.isFinite(ch) && ch >= 0 && ch <= 1, `${label}[${i}]=${ch} out of [0, 1]`)
  }
}

function createMock2DContext() {
  const noopGrad = { addColorStop() {} }
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalCompositeOperation: 'source-over',
    setTransform() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    createLinearGradient() {
      return noopGrad
    },
    createRadialGradient() {
      return noopGrad
    },
    fillRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() {},
  }
}

function createMockCanvas({ support2d = true, supportWebgl = false } = {}) {
  const ctx2d = support2d ? createMock2DContext() : null
  return {
    width: 0,
    height: 0,
    clientWidth: 640,
    clientHeight: 360,
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 640, height: 360 }
    },
    getContext(kind) {
      if (kind === '2d') return ctx2d
      if (supportWebgl && (kind === 'webgl2' || kind === 'webgl' || kind === 'experimental-webgl')) {
        return null
      }
      return null
    },
    addEventListener() {},
    removeEventListener() {},
  }
}

test('STUDIO_ATMOSPHERE_PRESETS and resolveStudioPreset map all 7 BackgroundPreset values onto the 4 worlds', () => {
  assert.deepEqual([...STUDIO_ATMOSPHERE_PRESETS], ['caustics', 'glow', 'dotgrid', 'horizon'])
  assert.equal(DEFAULT_BACKGROUND_CONFIG.preset, 'caustics')

  // Legacy 6 presets stay intact in BACKGROUND_PRESETS for backward compatibility
  assert.deepEqual([...BACKGROUND_PRESETS], ['minimal', 'glow', 'dotgrid', 'aurora', 'horizon', 'studiofilm'])

  const expectedMap = {
    minimal: 'glow',
    glow: 'glow',
    aurora: 'glow',
    studiofilm: 'glow',
    dotgrid: 'dotgrid',
    horizon: 'horizon',
    caustics: 'caustics',
  }
  for (const preset of ALL_SEVEN_PRESETS) {
    const resolved = resolveStudioPreset(preset)
    assert.equal(resolved, expectedMap[preset], `resolveStudioPreset('${preset}') mismatch`)
    assert.ok(STUDIO_ATMOSPHERE_PRESETS.includes(resolved))
  }
})

test('sanitizeBackgroundConfig preserves exact 10-key default shape and handles presetInteractive & caustics', () => {
  const clean = sanitizeBackgroundConfig({
    mode: 'preset',
    preset: 'caustics',
    presetPalette: 'default',
    presetAnimated: true,
    presetInteractive: true,
    presetMotionSpeed: 'gentle',
  })
  assert.deepEqual(Object.keys(clean).sort(), Object.keys(DEFAULT_BACKGROUND_CONFIG).sort())
  assert.equal(Object.keys(clean).length, 10)
  assert.deepEqual(clean, DEFAULT_BACKGROUND_CONFIG)
  assert.equal('presetInteractive' in clean, false)

  // Absent presetInteractive stays omitted
  const absent = sanitizeBackgroundConfig({ mode: 'preset', preset: 'caustics' })
  assert.equal(absent.preset, 'caustics')
  assert.equal('presetInteractive' in absent, false)

  // Explicit presetInteractive: false is persisted; non-boolean truthy/falsy values stay omitted
  const disabledInteractive = sanitizeBackgroundConfig({
    mode: 'preset',
    preset: 'caustics',
    presetInteractive: false,
  })
  assert.equal(disabledInteractive.preset, 'caustics')
  assert.equal(disabledInteractive.presetInteractive, false)

  const invalidInteractive = sanitizeBackgroundConfig({
    mode: 'preset',
    preset: 'caustics',
    presetInteractive: 'false',
  })
  assert.equal('presetInteractive' in invalidInteractive, false)
})

test('sanitizeBackgroundConfig validates, normalizes, and rejects injection in v2/v3 optional fields', () => {
  const sanitized = sanitizeBackgroundConfig({
    mode: 'preset',
    preset: 'caustics',
    presetPalette: 'custom',
    presetCustomColor: '#0af',
    presetAnimated: false,
    presetInteractive: false,
    presetMotionSpeed: 'lively',
    slideshow: {
      enabled: true,
      source: 'preset',
      intervalSec: 5, // clamped to 15
      order: 'shuffle',
      selectedIds: ['caustics', 'invalid', 'caustics', 'horizon', 'aurora'],
      cyclePalettes: true,
    },
  })

  assert.equal(sanitized.preset, 'caustics')
  assert.equal(sanitized.presetPalette, 'custom')
  assert.equal(sanitized.presetCustomColor, '#00aaff')
  assert.equal(sanitized.presetAnimated, false)
  assert.equal(sanitized.presetInteractive, false)
  assert.equal(sanitized.presetMotionSpeed, 'lively')
  assert.deepEqual(sanitized.slideshow, {
    enabled: true,
    source: 'preset',
    intervalSec: 15,
    order: 'shuffle',
    selectedIds: ['caustics', 'horizon', 'aurora'],
    cyclePalettes: true,
  })

  // Malicious / invalid custom color and cross-source selectedIds are stripped
  const evil = sanitizeBackgroundConfig({
    presetPalette: 'not-a-palette',
    presetCustomColor: 'red; background: url(https://evil.test)',
    presetMotionSpeed: 'warp-speed',
    slideshow: {
      enabled: true,
      source: 'local',
      intervalSec: 999999, // clamped to 86400
      order: 'reverse', // defaults to sequential
      selectedIds: [DEFAULT_WALLPAPER_ID, '../evil', 'wp-abcdef0123456789'],
      cyclePalettes: true, // ignored for non-preset source
    },
  })
  assert.equal(evil.presetPalette, undefined)
  assert.equal(evil.presetCustomColor, undefined)
  assert.equal(evil.presetMotionSpeed, undefined)
  assert.deepEqual(evil.slideshow, {
    enabled: true,
    source: 'local',
    intervalSec: 86400,
    order: 'sequential',
    selectedIds: ['wp-abcdef0123456789'],
  })

  assert.equal(sanitizeWallpaperSlideshow(null), undefined)
  assert.equal(sanitizeWallpaperSlideshow('invalid'), undefined)
})

test('color helpers and buildPresetThemeTokens cover all 7 presets × 9 palettes × light/dark with RGB tuples, 5 mountainLayers, and rimLightColor', () => {
  assert.equal(normalizeHex6('#AbC'), '#aabbcc')
  assert.equal(normalizeHex6('#123456'), '#123456')
  assert.equal(normalizeHex6('#12345678'), null)
  assert.equal(normalizeHex6('rgb(1,2,3)'), null)

  assert.deepEqual(hexToHsl('#ff0000'), { h: 0, s: 100, l: 50 })
  assert.equal(hslToHex(240, 100, 50), '#0000ff')
  assert.deepEqual(parseCssColorToRgb('#ff0080'), [1, 0, 128 / 255])
  assert.deepEqual(parseCssColorToRgb('rgba(51, 102, 255, 0.5)'), [51 / 255, 102 / 255, 1])
  assert.equal(rgbToCss([1, 0.5, 0], 0.75), 'rgba(255, 128, 0, 0.75)')
  assert.equal(getMotionDurationMultiplier('calm') > getMotionDurationMultiplier('gentle'), true)
  assert.equal(getMotionDurationMultiplier('lively') < getMotionDurationMultiplier('gentle'), true)

  const requiredCssVars = [
    '--lp-p-base-1',
    '--lp-p-base-2',
    '--lp-p-base-3',
    '--lp-p-c1',
    '--lp-p-c2',
    '--lp-p-c3',
    '--lp-p-c4',
    '--lp-p-dot',
    '--lp-p-accent',
    '--lp-p-celestial',
    '--lp-p-mist',
  ]
  const requiredRgbKeys = [
    'base1',
    'base2',
    'base3',
    'c1',
    'c2',
    'c3',
    'c4',
    'accent',
    'celestial',
    'mist',
    'dot',
  ]

  for (const preset of ALL_SEVEN_PRESETS) {
    for (const palette of PRESET_PALETTE_IDS) {
      for (const scheme of ['light', 'dark']) {
        const tokens = buildPresetThemeTokens(
          preset,
          palette,
          palette === 'custom' ? '#14b8a6' : undefined,
          scheme,
        )
        assert.match(tokens.dominantAccent, /^#[0-9a-f]{6}$/u)
        assert.equal(tokens.ridgeColors.length, 3)
        assert.equal(tokens.mountainLayers.length, 5, `Expected 5 mountainLayers for ${preset}/${palette}/${scheme}`)
        for (const layer of tokens.mountainLayers) {
          assert.match(layer, /^rgba\(\d+, \d+, \d+, [0-9.]+\)$/u)
        }
        assert.match(tokens.rimLightColor, /^rgba\(\d+, \d+, \d+, [0-9.]+\)$/u)
        for (const key of requiredCssVars) {
          assert.ok(tokens.cssVars[key]?.length > 0, `Missing ${key} for ${preset}/${palette}/${scheme}`)
        }
        for (const rgbKey of requiredRgbKeys) {
          assertValidRgbTuple(tokens.rgb[rgbKey], `${preset}/${palette}/${scheme}.rgb.${rgbKey}`)
        }
      }
    }
  }

  // Signature caustics default tokens differ cleanly between light and dark schemes
  const causticsLight = buildPresetThemeTokens('caustics', 'default', undefined, 'light')
  const causticsDark = buildPresetThemeTokens('caustics', 'default', undefined, 'dark')
  assert.notEqual(causticsLight.cssVars['--lp-p-base-1'], causticsDark.cssVars['--lp-p-base-1'])
  assert.notEqual(causticsLight.dominantAccent, causticsDark.dominantAccent)

  // Neutral greyscale custom color + invalid hex fallback
  const greyLight = buildPresetThemeTokens('glow', 'custom', '#888888', 'light')
  assert.match(greyLight.dominantAccent, /^#[0-9a-f]{6}$/u)
  assert.equal(greyLight.mountainLayers.length, 5)
  const fallbackDark = buildPresetThemeTokens('caustics', 'custom', 'bad-color', 'dark')
  assert.match(fallbackDark.dominantAccent, /^#[0-9a-f]{6}$/u)
  assert.equal(fallbackDark.mountainLayers.length, 5)

  // pickRandomAtmosphere targets ONLY the 4 studio worlds and avoids exact repeat (including legacy aliases)
  for (let i = 0; i < 40; i += 1) {
    const pick = pickRandomAtmosphere('aurora', 'nebula')
    assert.ok(STUDIO_ATMOSPHERE_PRESETS.includes(pick.preset), `Unexpected random preset: ${pick.preset}`)
    assert.notDeepEqual(pick, { preset: 'glow', presetPalette: 'nebula' })
  }
  for (let i = 0; i < 40; i += 1) {
    const pick = pickRandomAtmosphere('caustics', 'ocean')
    assert.ok(STUDIO_ATMOSPHERE_PRESETS.includes(pick.preset))
    assert.notDeepEqual(pick, { preset: 'caustics', presetPalette: 'ocean' })
  }
})

test('slideshow playlist resolution targets 4 studio worlds by default, accepts caustics, and preserves no-repeat shuffle', () => {
  const localIds = ['wp-111111111111', 'wp-222222222222', 'wp-333333333333']

  assert.deepEqual(
    resolveSlideshowPlaylist({ enabled: true, source: 'curated', intervalSec: 60, order: 'sequential' }, localIds),
    [...BUILTIN_WALLPAPER_IDS],
  )
  assert.deepEqual(
    resolveSlideshowPlaylist(
      {
        enabled: true,
        source: 'curated',
        intervalSec: 60,
        order: 'sequential',
        selectedIds: [BUILTIN_WHALE_WALLPAPER_ID, BUILTIN_LIANG_WALLPAPER_ID],
      },
      localIds,
    ),
    [BUILTIN_WHALE_WALLPAPER_ID, BUILTIN_LIANG_WALLPAPER_ID],
  )
  // Default / fallback preset playlist uses the 4 distinct studio worlds
  assert.deepEqual(
    resolveSlideshowPlaylist(
      { enabled: true, source: 'preset', intervalSec: 60, order: 'sequential' },
      localIds,
    ),
    [...STUDIO_ATMOSPHERE_PRESETS],
  )
  assert.deepEqual(
    resolveSlideshowPlaylist(
      { enabled: true, source: 'preset', intervalSec: 60, order: 'sequential', selectedIds: ['bad'] },
      localIds,
    ),
    [...STUDIO_ATMOSPHERE_PRESETS],
  )
  // Explicit selection including `'caustics'` and legacy IDs stays valid
  assert.deepEqual(
    resolveSlideshowPlaylist(
      {
        enabled: true,
        source: 'preset',
        intervalSec: 60,
        order: 'sequential',
        selectedIds: ['caustics', 'horizon', 'bad', 'caustics'],
      },
      localIds,
    ),
    ['caustics', 'horizon'],
  )
  assert.deepEqual(
    resolveSlideshowPlaylist(
      { enabled: true, source: 'local', intervalSec: 60, order: 'sequential', selectedIds: [localIds[2], localIds[0]] },
      localIds,
    ),
    [localIds[2], localIds[0]],
  )

  // Sequential wrap
  const seq1 = advanceSlideshowStep({
    playlistLength: 4,
    currentIndex: 3,
    order: 'sequential',
    shuffleQueue: [],
    shuffleCursor: 0,
  })
  assert.equal(seq1.nextIndex, 0)

  // Shuffle never immediately repeats previous slide when wrapping
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const queue = createShuffledOrder(4, 2)
    assert.equal(queue.length, 4)
    assert.notEqual(queue[0], 2)
  }

  let cur = 0
  let queue = []
  let cursor = 0
  for (let step = 0; step < 30; step += 1) {
    const res = advanceSlideshowStep({
      playlistLength: 4,
      currentIndex: cur,
      order: 'shuffle',
      shuffleQueue: queue,
      shuffleCursor: cursor,
    })
    assert.notEqual(res.nextIndex, cur, `Shuffle repeated index ${cur} on step ${step}`)
    cur = res.nextIndex
    queue = res.shuffleQueue
    cursor = res.shuffleCursor
  }
})

test('reconcileDeletedWallpaperReferences strips deleted local ID from slideshow.selectedIds across base and paired configs', () => {
  const WP_A = 'wp-aaaaaaaaaaaa'
  const WP_B = 'wp-bbbbbbbbbbbb'
  const WP_C = 'wp-cccccccccccc'

  const base = sanitizeBackgroundConfig({
    mode: 'image',
    wallpaperId: WP_C,
    imageVersion: 3,
    slideshow: {
      enabled: true,
      source: 'local',
      intervalSec: 300,
      order: 'sequential',
      selectedIds: [WP_A, WP_B, WP_C],
    },
  })
  const prefs = createDefaultPreferences()
  const pairedPrefs = {
    ...prefs,
    wallpaperPair: {
      enabled: true,
      light: sanitizeBackgroundConfig({
        mode: 'image',
        wallpaperId: WP_A,
        imageVersion: 1,
        slideshow: {
          enabled: true,
          source: 'local',
          intervalSec: 60,
          order: 'shuffle',
          selectedIds: [WP_A],
        },
      }),
      dark: sanitizeBackgroundConfig({
        mode: 'preset',
        preset: 'horizon',
      }),
    },
  }

  const reconciled = reconcileDeletedWallpaperReferences(base, pairedPrefs, WP_A, {
    wallpaperId: WP_B,
    imageVersion: 2,
  })
  assert.equal(reconciled.backgroundChanged, true)
  assert.equal(reconciled.preferencesChanged, true)
  assert.deepEqual(reconciled.background.slideshow?.selectedIds, [WP_B, WP_C])
  assert.equal(reconciled.preferences.wallpaperPair.light.wallpaperId, WP_B)
  assert.equal(reconciled.preferences.wallpaperPair.light.slideshow?.selectedIds, undefined)
})

test('GLSL ES 1.00 shader sources: Prism Sanctuary (glow) & Liquid Caustics (caustics) invariants', () => {
  // Backward-compatible alias points directly to Prism Sanctuary
  assert.equal(LIQUID_SILK_FRAGMENT_SRC, PRISM_SANCTUARY_FRAGMENT_SRC)

  for (const [name, src] of [
    ['VERTEX_SHADER_SRC', VERTEX_SHADER_SRC],
    ['PRISM_SANCTUARY_FRAGMENT_SRC', PRISM_SANCTUARY_FRAGMENT_SRC],
    ['LIQUID_CAUSTICS_FRAGMENT_SRC', LIQUID_CAUSTICS_FRAGMENT_SRC],
  ]) {
    assert.ok(src.trim().length > 40, `${name} must not be empty`)
    // Strict GLSL ES 1.00 compatibility (no `#version 300 es` branching)
    assert.equal(src.includes('#version 300 es'), false, `${name} must remain GLSL ES 1.00 compatible`)
    // Balanced braces & parentheses
    const openBraces = (src.match(/\{/gu) ?? []).length
    const closeBraces = (src.match(/\}/gu) ?? []).length
    const openParens = (src.match(/\(/gu) ?? []).length
    const closeParens = (src.match(/\)/gu) ?? []).length
    assert.equal(openBraces, closeBraces, `${name} has unbalanced braces`)
    assert.equal(openParens, closeParens, `${name} has unbalanced parens`)
  }

  assert.match(VERTEX_SHADER_SRC, /attribute\s+vec2\s+aPosition/u)
  assert.match(VERTEX_SHADER_SRC, /varying\s+vec2\s+vUv/u)
  assert.match(VERTEX_SHADER_SRC, /gl_Position\s*=/u)

  for (const frag of [PRISM_SANCTUARY_FRAGMENT_SRC, LIQUID_CAUSTICS_FRAGMENT_SRC]) {
    assert.match(frag, /#ifdef\s+GL_FRAGMENT_PRECISION_HIGH/u)
    assert.match(frag, /precision\s+highp\s+float;/u)
    assert.match(frag, /precision\s+mediump\s+float;/u)
    assert.match(frag, /uniform\s+vec4\s+uRipples\[3\];/u)
    assert.match(frag, /uniform\s+vec2\s+uPointer;/u)
    assert.match(frag, /uniform\s+float\s+uPointerStrength;/u)
    assert.match(frag, /uniform\s+float\s+uIsDark;/u)
    assert.match(frag, /microDither/u)
    assert.match(frag, /gl_FragColor\s*=/u)
  }

  // Prism Sanctuary (`glow`): analytic glass arcs, feathered prism bevels & soft Gaussian breath
  assert.match(PRISM_SANCTUARY_FRAGMENT_SRC, /void\s+evalGlassArc\s*\(/u)
  assert.match(PRISM_SANCTUARY_FRAGMENT_SRC, /void\s+shadeGlassArc\s*\(/u)
  assert.match(PRISM_SANCTUARY_FRAGMENT_SRC, /void\s+applyBreathPulse\s*\(/u)

  // Anti-trypophobia regression guards: no noise, no domain warping, no high-freq ripple rings
  assert.equal(PRISM_SANCTUARY_FRAGMENT_SRC.includes('snoise('), false, 'glow must not use snoise(')
  assert.equal(PRISM_SANCTUARY_FRAGMENT_SRC.includes('fbm2('), false, 'glow must not use fbm2(')
  assert.equal(PRISM_SANCTUARY_FRAGMENT_SRC.includes('vec2 q ='), false, 'glow must not use domain-warp vec2 q =')
  assert.equal(PRISM_SANCTUARY_FRAGMENT_SRC.includes('26.0'), false, 'glow must not use high-freq ripple carrier 26.0')
  assert.equal(PRISM_SANCTUARY_FRAGMENT_SRC.includes('22.0'), false, 'glow must not use high-freq ripple carrier 22.0')

  // Liquid Caustics (`caustics`): 4-iteration optical wave interference + RGB chromatic dispersion
  assert.match(LIQUID_CAUSTICS_FRAGMENT_SRC, /for\s*\(\s*int\s+\w+\s*=\s*0;\s*\w+\s*<\s*4;\s*\w+\+\+\s*\)/u)
  assert.match(LIQUID_CAUSTICS_FRAGMENT_SRC, /causticsPattern\s*\(\s*p\s*\+\s*disp/u)
  assert.match(LIQUID_CAUSTICS_FRAGMENT_SRC, /causticsPattern\s*\(\s*p\s*-\s*disp/u)
})

test('Prism Sanctuary (glow) signature default tokens: Rec. 709 luminance bounds for light and dark modes', () => {
  const rec709 = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]

  const lightTokens = buildPresetThemeTokens('glow', 'default', undefined, 'light')
  const lightLumas = [lightTokens.rgb.base1, lightTokens.rgb.base2, lightTokens.rgb.base3].map(rec709)
  const lightAvg = (lightLumas[0] + lightLumas[1] + lightLumas[2]) / 3
  assert.ok(lightAvg >= 0.85, `glow light-mode avg Rec. 709 luminance must be >= 0.85, got ${lightAvg.toFixed(4)}`)

  const darkTokens = buildPresetThemeTokens('glow', 'default', undefined, 'dark')
  const darkLumas = [darkTokens.rgb.base1, darkTokens.rgb.base2, darkTokens.rgb.base3].map(rec709)
  const darkAvg = (darkLumas[0] + darkLumas[1] + darkLumas[2]) / 3
  assert.ok(darkAvg < 0.15, `glow dark-mode avg Rec. 709 luminance must be < 0.15, got ${darkAvg.toFixed(4)}`)
})

test('Runtime engine lifecycle: WebGL null fallback and Canvas 2D idle rAF shutdown, wake, pause, and dispose', () => {
  const prevRaf = globalThis.requestAnimationFrame
  const prevCancelRaf = globalThis.cancelAnimationFrame
  const prevResizeObserver = globalThis.ResizeObserver

  let nextRafId = 1
  const pendingRafs = new Map()
  const mockRaf = (cb) => {
    const id = nextRafId++
    pendingRafs.set(id, cb)
    return id
  }
  const mockCancelRaf = (id) => {
    pendingRafs.delete(id)
  }

  globalThis.requestAnimationFrame = mockRaf
  globalThis.cancelAnimationFrame = mockCancelRaf
  globalThis.ResizeObserver = undefined

  try {
    const glowTokens = buildPresetThemeTokens('glow', 'ocean', undefined, 'dark')
    const dotTokens = buildPresetThemeTokens('dotgrid', 'nebula', undefined, 'dark')
    const horizonTokensLight = buildPresetThemeTokens('horizon', 'sunset', undefined, 'light')
    const horizonTokensDark = buildPresetThemeTokens('horizon', 'default', undefined, 'dark')

    // WebGL gracefully returns null when context is unavailable so PresetBackdrop falls back to CSS
    const noGlCanvas = createMockCanvas({ support2d: false, supportWebgl: false })
    assert.equal(
      createWebGLAtmosphere(noGlCanvas, {
        preset: 'glow',
        tokens: glowTokens,
        colorScheme: 'dark',
        animated: true,
        motionSpeed: 'gentle',
        paused: false,
        interactive: true,
      }),
      null,
    )

    // Both Canvas 2D engines enforce strict idle rAF shutdown in static mode and wake on impulse/pointer/update
    for (const [label, factory, initialTokens, altTokens, scheme] of [
      ['dotgrid', createDotgridCanvas, dotTokens, glowTokens, 'dark'],
      ['horizon-light', createHorizonCanvas, horizonTokensLight, horizonTokensDark, 'light'],
      ['horizon-dark', createHorizonCanvas, horizonTokensDark, horizonTokensLight, 'dark'],
    ]) {
      pendingRafs.clear()
      const canvas = createMockCanvas({ support2d: true })
      const handle = factory(canvas, {
        tokens: initialTokens,
        colorScheme: scheme,
        animated: false,
        motionSpeed: 'gentle',
        paused: false,
        interactive: true,
        variant: 'canvas',
      })
      assert.ok(handle, `${label} should initialize with 2D context`)
      assert.equal(pendingRafs.size, 0, `${label} static initial render must not schedule idle rAF`)

      // Impulse wakes rAF
      handle.triggerImpulse(0.4, 0.35)
      assert.equal(pendingRafs.size, 1, `${label} triggerImpulse should wake rAF`)

      // Pause cancels rAF immediately
      handle.update({
        tokens: initialTokens,
        colorScheme: scheme,
        animated: true,
        motionSpeed: 'lively',
        paused: true,
        interactive: true,
        variant: 'canvas',
      })
      assert.equal(pendingRafs.size, 0, `${label} paused=true must cancel rAF immediately`)

      // Resume animated schedules rAF, then step a frame
      handle.update({
        tokens: altTokens,
        colorScheme: scheme === 'dark' ? 'light' : 'dark',
        animated: true,
        motionSpeed: 'calm',
        paused: false,
        interactive: true,
        variant: 'preview',
      })
      assert.equal(pendingRafs.size, 1, `${label} animated=true must schedule rAF`)
      const [[id, cb]] = [...pendingRafs.entries()]
      pendingRafs.delete(id)
      cb(16.67)
      assert.equal(pendingRafs.size, 1, `${label} animated loop should reschedule next frame`)

      // Dispose cancels rAF cleanly and ignores subsequent calls
      handle.dispose()
      assert.equal(pendingRafs.size, 0, `${label} dispose must cancel rAF`)
      handle.setPointer(0.2, 0.3, true)
      handle.triggerImpulse(0.5, 0.5)
      assert.equal(pendingRafs.size, 0, `${label} disposed handle must remain inert`)
    }
  } finally {
    globalThis.requestAnimationFrame = prevRaf
    globalThis.cancelAnimationFrame = prevCancelRaf
    globalThis.ResizeObserver = prevResizeObserver
  }
})

test('Source contracts: WebGL/Canvas2D engines, PresetBackdrop, BackgroundLayer, WallpaperControls v3, and CSS', () => {
  // 1. WebGL engine contract
  const webglSrc = readSrc('src/client/desktop/atmosphere/webgl-engine.ts')
  assert.match(webglSrc, /getContext\('webgl2'/u)
  assert.match(webglSrc, /getContext\('webgl'/u)
  assert.match(webglSrc, /DEFAULT_RESOLUTION_SCALE\s*=\s*0\.7/u)
  assert.match(webglSrc, /webglcontextlost/u)
  assert.match(webglSrc, /webglcontextrestored/u)
  assert.match(webglSrc, /event\.preventDefault\(\)/u)
  assert.match(webglSrc, /ResizeObserver/u)
  assert.match(webglSrc, /getMotionDurationMultiplier/u)
  assert.match(webglSrc, /dispose\(\): void/u)

  // 2. Dotgrid Canvas 2D engine contract
  const dotgridSrc = readSrc('src/client/desktop/atmosphere/dotgrid-canvas.ts')
  assert.match(dotgridSrc, /export function createDotgridCanvas/u)
  assert.match(dotgridSrc, /devicePixelRatio/u)
  assert.match(dotgridSrc, /MAX_RIPPLES\s*=\s*3/u)
  assert.match(dotgridSrc, /SPRING_STIFFNESS/u)
  assert.match(dotgridSrc, /ResizeObserver/u)
  assert.match(dotgridSrc, /dispose\(\): void/u)

  // 3. Horizon Canvas 2D engine contract (no double-multiplied mist/rimLight alpha)
  const horizonSrc = readSrc('src/client/desktop/atmosphere/horizon-canvas.ts')
  assert.match(horizonSrc, /export function createHorizonCanvas/u)
  assert.match(horizonSrc, /0\.618/u)
  assert.match(horizonSrc, /tokens\.mountainLayers\[4\]/u)
  assert.match(horizonSrc, /tokens\.rimLightColor/u)
  assert.match(horizonSrc, /MIST_CONFIGS/u)
  assert.match(horizonSrc, /buildStars/u)
  assert.match(horizonSrc, /buildDustMotes/u)
  assert.match(horizonSrc, /spawnMeteor/u)
  assert.match(horizonSrc, /bleedX/u)
  assert.doesNotMatch(
    horizonSrc,
    /const\s+mistBaseAlpha\s*=\s*colors\.mist\[3\][\s\S]{0,400}rgbaStr\(colors\.mist,\s*mistBaseAlpha/u,
    'horizon-canvas.ts must not double-multiply colors.mist[3] inside rgbaStr',
  )
  assert.doesNotMatch(
    horizonSrc,
    /const\s+peakA\s*=\s*colors\.rimLight\[3\][\s\S]{0,240}rgbaStr\(colors\.rimLight,\s*peakA/u,
    'horizon-canvas.ts must not double-multiply colors.rimLight[3] inside rgbaStr',
  )

  // 4. PresetBackdrop hybrid bridge contract
  const presetBackdropSrc = readSrc('src/client/desktop/PresetBackdrop.tsx')
  assert.match(presetBackdropSrc, /useId\(\)/u)
  assert.match(presetBackdropSrc, /resolveStudioPreset/u)
  assert.match(presetBackdropSrc, /buildPresetThemeTokens/u)
  assert.match(presetBackdropSrc, /createWebGLAtmosphere/u)
  assert.match(presetBackdropSrc, /createDotgridCanvas/u)
  assert.match(presetBackdropSrc, /createHorizonCanvas/u)
  assert.match(presetBackdropSrc, /dsh-lp-atmosphere-canvas/u)
  assert.match(presetBackdropSrc, /isBlankDesktopTarget/u)
  assert.match(presetBackdropSrc, /variant === 'canvas' \|\| variant === 'preview'/u)
  // Canvas must carry a React key separating WebGL vs 2D context locks
  assert.match(presetBackdropSrc, /<canvas[\s\S]*?key=\{/u)
  // Fallback / card classes for all 4 studio worlds
  assert.match(presetBackdropSrc, /dsh-lp-prism-ambient/u)
  assert.match(presetBackdropSrc, /dsh-lp-prism-arc is-1/u)
  assert.match(presetBackdropSrc, /dsh-lp-prism-arc is-2/u)
  assert.match(presetBackdropSrc, /dsh-lp-prism-arc is-3/u)
  assert.match(presetBackdropSrc, /dsh-lp-prism-glint/u)
  assert.match(presetBackdropSrc, /dsh-lp-dotgrid-matrix/u)
  assert.match(presetBackdropSrc, /dsh-lp-horizon-svg/u)
  assert.match(presetBackdropSrc, /tokens\.mountainLayers\[4\]/u)
  assert.match(presetBackdropSrc, /tokens\.rimLightColor/u)
  assert.match(presetBackdropSrc, /dsh-lp-caustics-pool/u)
  assert.match(presetBackdropSrc, /dsh-lp-caustics-prism/u)

  // 5. BackgroundLayer contract
  const bgLayerSrc = readSrc('src/client/desktop/BackgroundLayer.tsx')
  assert.match(bgLayerSrc, /PresetBackdrop/u)
  assert.match(bgLayerSrc, /resolveStudioPreset/u)
  assert.match(bgLayerSrc, /visibilitychange/u)
  assert.match(bgLayerSrc, /motionPaused/u)
  assert.match(bgLayerSrc, /presetInteractive/u)
  assert.match(bgLayerSrc, /interactive=\{false\}/u)
  assert.doesNotMatch(
    bgLayerSrc,
    /const\s+presetKey\s*=\s*`[^`]*presetCustomColor/u,
    'BackgroundLayer presetKey must not remount WebGL contexts on custom hue slider drags',
  )

  // 6. MyDesktopView contract
  const viewSrc = readSrc('src/client/desktop/MyDesktopView.tsx')
  assert.match(viewSrc, /useWallpaperSlideshow/u)
  assert.match(viewSrc, /effectiveWallpaperAccent/u)

  // 7. WallpaperControls v3 contract
  const controlsSrc = readSrc('src/client/settings/WallpaperControls.tsx')
  assert.match(controlsSrc, /STUDIO_ATMOSPHERE_PRESETS/u)
  assert.match(controlsSrc, /resolveStudioPreset/u)
  assert.match(controlsSrc, /presetSubtitleKey/u)
  assert.match(controlsSrc, /settings\.preset\.caustics/u)
  assert.match(controlsSrc, /settings\.motion\.interactiveTitle/u)
  assert.match(controlsSrc, /settings\.motion\.interactiveDesc/u)
  assert.match(controlsSrc, /presetInteractive/u)
  assert.match(controlsSrc, /dsh-lp-preset-meta/u)
  assert.match(controlsSrc, /dsh-lp-preset-name/u)
  assert.match(controlsSrc, /dsh-lp-preset-sub/u)
  assert.match(controlsSrc, /dsh-lp-motion-divider/u)
  assert.match(controlsSrc, /dsh-lp-wp-portal-card/u)
  assert.match(controlsSrc, /dsh-lp-wp-subpage/u)
  assert.match(controlsSrc, /dsh-lp-preset-stage/u)
  assert.match(controlsSrc, /dsh-lp-palette-orbs/u)
  assert.match(controlsSrc, /useEscapeLayer\(studioView !== 'hub'/u)
  assert.match(controlsSrc, /wallpaperSlideshowBus\.notifyLibraryChanged/u)

  // 8. desktop.css, overlays.css & i18n contracts
  const desktopCss = readSrc('src/client/styles/desktop.css')
  assert.match(desktopCss, /\.dsh-lp-atmosphere-canvas\s*\{/u)
  assert.match(desktopCss, /\.dsh-lp-prism-ambient/u)
  assert.match(desktopCss, /\.dsh-lp-prism-arc\.is-1/u)
  assert.match(desktopCss, /\.dsh-lp-prism-glint/u)
  assert.match(desktopCss, /\.dsh-lp-caustics-pool/u)
  assert.match(desktopCss, /\.dsh-lp-caustics-mesh\.is-1/u)
  assert.match(desktopCss, /\.dsh-lp-caustics-prism/u)
  assert.match(desktopCss, /@keyframes dsh-lp-prism-breathe-a/u)
  assert.match(desktopCss, /@keyframes dsh-lp-prism-glint/u)
  assert.match(desktopCss, /@keyframes dsh-lp-caustics-web-a/u)
  assert.match(desktopCss, /@keyframes dsh-lp-horizon-mist-a/u)

  const dictionariesSrc = readSrc('src/client/i18n/dictionaries.ts')
  assert.match(dictionariesSrc, /'settings\.preset\.glow':\s*'琉璃穹光'/u)
  assert.match(dictionariesSrc, /'settings\.preset\.glow':\s*'Prism Sanctuary'/u)
  assert.match(desktopCss, /data-animated='false'/u)
  assert.match(desktopCss, /data-paused='true'/u)
  assert.match(desktopCss, /animation-play-state:\s*paused/u)
  assert.match(desktopCss, /\.dsh-lp-root\[data-reduce-motion='true'\]\s+\.dsh-lp-preset-backdrop/u)
  assert.match(desktopCss, /@media\s*\(forced-colors:\s*active\)/u)

  const overlaysCss = readSrc('src/client/styles/overlays.css')
  assert.match(overlaysCss, /\.dsh-lp-wp-portal-card/u)
  assert.match(overlaysCss, /\.dsh-lp-palette-orb/u)
  assert.match(overlaysCss, /\.dsh-lp-preset-stage\s*\{[\s\S]*?aspect-ratio:\s*16\s*\/\s*7/u)
  assert.match(overlaysCss, /\.dsh-lp-preset-stage-chrome\s*\{[\s\S]*?pointer-events:\s*none/u)
  assert.match(overlaysCss, /\.dsh-lp-preset-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/u)
  assert.match(overlaysCss, /\.dsh-lp-preset-meta\s*\{/u)
  assert.match(overlaysCss, /\.dsh-lp-preset-sub\s*\{/u)
  assert.match(overlaysCss, /\.dsh-lp-motion-divider\s*\{/u)
  assert.match(overlaysCss, /\.dsh-lp-preset-thumb--caustics/u)
})
