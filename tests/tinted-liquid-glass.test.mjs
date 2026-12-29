/**
 * Unit tests and static regression assertions for the iOS 26 Crystal Liquid
 * Glass `tinted` icon refactor (OKLCH hue conversion, clamped OKLCH->sRGB,
 * luminance-preserving SVG duotone matrices, Snell's Law curved-bevel
 * displacement map generation, pure-JS PNG encoding, browser capability gate,
 * desktop surface tone resolution, SVG filter defs hygiene, idle transform
 * removal, and CSS Safari 17 / a11y invariants).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

import {
  DEFAULT_ICON_TINT_HUE,
  LIQUID_GLASS_MAP_SIZE,
  LIQUID_GLASS_REFRACTION_PRESETS,
  buildClearGlassMatrix,
  buildIconTintStyleVars,
  buildLiquidGlassRefractionFilterSvg,
  buildLiquidGlassRefractionVars,
  buildPresetThemeTokens,
  buildTintDuotoneMatrix,
  computePresetBaseLuminance,
  encodeRgbaToPng,
  generateLiquidGlassDisplacementMap,
  getLiquidGlassDispersionScales,
  getLiquidGlassDisplacementMapDataUri,
  hslHueToOklchHue,
  oklchToSrgb,
  resolveIconGlassTone,
  supportsSvgBackdropRefraction,
} from '../src/shared/index.ts'

function readSrc(relPath) {
  return readFileSync(new URL(relPath, import.meta.url), 'utf8')
}

function parseMatrix(matrixStr) {
  return matrixStr
    .trim()
    .split(/\s+/u)
    .map((token) => Number(token))
}

function circularDeltaDeg(fromDeg, toDeg) {
  return ((toDeg - fromDeg + 540) % 360) - 180
}

function readUint32BE(buf, offset) {
  return (
    ((buf[offset] << 24) | (buf[offset + 1] << 16) | (buf[offset + 2] << 8) | buf[offset + 3]) >>>
    0
  )
}

function computeCrc32(bytes) {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i += 1) {
    c ^= bytes[i]
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
  }
  return (c ^ 0xffffffff) >>> 0
}

function decodePngChunks(png) {
  assert.deepEqual(
    Array.from(png.subarray(0, 8)),
    [137, 80, 78, 71, 13, 10, 26, 10],
    'PNG signature mismatch',
  )
  const chunks = []
  let offset = 8
  while (offset < png.length) {
    const length = readUint32BE(png, offset)
    const type = String.fromCharCode(
      png[offset + 4],
      png[offset + 5],
      png[offset + 6],
      png[offset + 7],
    )
    const data = png.subarray(offset + 8, offset + 8 + length)
    const storedCrc = readUint32BE(png, offset + 8 + length)
    const actualCrc = computeCrc32(png.subarray(offset + 4, offset + 8 + length))
    assert.equal(actualCrc, storedCrc, `CRC-32 mismatch for chunk ${type}`)
    chunks.push({ type, data })
    offset += 12 + length
  }
  assert.equal(offset, png.length, 'PNG trailing garbage bytes detected')
  return chunks
}

test('hslHueToOklchHue maps 216° accurately via Ottosson OKLCH, preserves continuity, wraps cleanly, and stays in [0, 360)', () => {
  const cobaltOklch = hslHueToOklchHue(216)
  assert.ok(
    cobaltOklch >= 258.5 && cobaltOklch <= 258.9,
    `expected hslHueToOklchHue(216) ≈ 258.7, got ${cobaltOklch}`,
  )
  assert.equal(cobaltOklch, 258.7)

  assert.equal(hslHueToOklchHue(0), hslHueToOklchHue(360))
  assert.equal(hslHueToOklchHue(-144), cobaltOklch)
  assert.equal(hslHueToOklchHue(216 + 360), cobaltOklch)
  assert.equal(hslHueToOklchHue(720), hslHueToOklchHue(0))
  assert.equal(hslHueToOklchHue(-30), hslHueToOklchHue(330))
  assert.equal(hslHueToOklchHue(Number.NaN), hslHueToOklchHue(DEFAULT_ICON_TINT_HUE))
  assert.equal(hslHueToOklchHue(Number.POSITIVE_INFINITY), hslHueToOklchHue(DEFAULT_ICON_TINT_HUE))
  assert.equal(hslHueToOklchHue(Number.NEGATIVE_INFINITY), hslHueToOklchHue(DEFAULT_ICON_TINT_HUE))

  const cardinalHues = [0, 60, 120, 180, 240, 300, 360]
  const cardinalMapped = cardinalHues.map((h) => hslHueToOklchHue(h))
  assert.equal(cardinalMapped[0], cardinalMapped[cardinalMapped.length - 1])

  let totalForwardStep = 0
  for (let i = 0; i < cardinalMapped.length - 1; i += 1) {
    const step = (cardinalMapped[i + 1] - cardinalMapped[i] + 360) % 360
    assert.ok(
      step > 15 && step < 120,
      `expected smooth monotonic OKLCH step between HSL ${cardinalHues[i]}° and ${cardinalHues[i + 1]}°, got ${step}°`,
    )
    totalForwardStep += step
  }
  assert.ok(
    Math.abs(totalForwardStep - 360) < 0.25,
    `expected full circle sum ≈ 360°, got ${totalForwardStep}°`,
  )

  let prev = hslHueToOklchHue(0)
  for (let h = 0; h <= 360; h += 1) {
    const mapped = hslHueToOklchHue(h)
    assert.equal(Number.isFinite(mapped), true)
    assert.ok(mapped >= 0 && mapped < 360, `hue ${h} mapped out of [0, 360): ${mapped}`)
    assert.equal(Object.is(mapped, -0), false, `hue ${h} must not return -0`)
    if (h > 0) {
      const delta = circularDeltaDeg(prev, mapped)
      assert.ok(
        delta >= -0.2 && delta <= 4.0,
        `discontinuous jump from HSL ${h - 1}° (${prev}°) to ${h}° (${mapped}°): delta=${delta}`,
      )
    }
    prev = mapped
  }
})

test('oklchToSrgb returns clamped finite sRGB in [0, 1] and matches known reference colors', () => {
  assert.deepEqual(oklchToSrgb(0, 0, 0), [0, 0, 0])
  assert.deepEqual(oklchToSrgb(0, 0, 258.7), [0, 0, 0])

  const [wr, wg, wb] = oklchToSrgb(1, 0, 0)
  assert.ok(Math.abs(wr - 1) < 1e-6 && Math.abs(wg - 1) < 1e-6 && Math.abs(wb - 1) < 1e-6)

  const [gr, gg, gb] = oklchToSrgb(0.6, 0, 145)
  assert.ok(Math.abs(gr - gg) < 1e-6 && Math.abs(gg - gb) < 1e-6)
  assert.ok(gr > 0.3 && gr < 0.7)

  const [br, bg, bb] = oklchToSrgb(0.6012, 0.1822, 258.732)
  assert.ok(Math.abs(br * 255 - 51) < 1.5, `expected R ≈ 51, got ${br * 255}`)
  assert.ok(Math.abs(bg * 255 - 124) < 1.5, `expected G ≈ 124, got ${bg * 255}`)
  assert.ok(Math.abs(bb * 255 - 235) < 1.5, `expected B ≈ 235, got ${bb * 255}`)

  const extremeCases = [
    [0, 0.5, 0],
    [0, 2.0, 260],
    [1, 0.8, 120],
    [1.5, 0.4, 30],
    [-0.4, 0.3, 210],
    [0.5, 10.0, 310],
    [0.5, -0.5, 90],
    [Number.NaN, 0.2, 180],
    [0.5, Number.NaN, 180],
    [0.5, 0.2, Number.NaN],
    [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY],
  ]
  for (const [l, c, h] of extremeCases) {
    const rgb = oklchToSrgb(l, c, h)
    assert.equal(rgb.length, 3)
    for (const ch of rgb) {
      assert.equal(typeof ch, 'number')
      assert.equal(Number.isFinite(ch), true, `channel must be finite for (${l}, ${c}, ${h})`)
      assert.ok(ch >= 0 && ch <= 1, `channel ${ch} out of [0, 1] for (${l}, ${c}, ${h})`)
    }
  }
})

test('buildTintDuotoneMatrix produces 20 finite numbers, strict 0 0 0 0 1 alpha row, and accurate Rec. 709 endpoint ramps', () => {
  const tones = ['light', 'dark']
  const kinds = ['glyph', 'img', 'emoji']
  const testHues = [0, 26.6, 145, 258.7, 320, 360, -45, Number.NaN]

  for (const hue of testHues) {
    for (const tone of tones) {
      for (const kind of kinds) {
        const raw = buildTintDuotoneMatrix(hue, tone, kind)
        assert.equal(typeof raw, 'string')
        assert.equal(/NaN|Infinity/i.test(raw), false, `matrix contains non-finite token: ${raw}`)

        const nums = parseMatrix(raw)
        assert.equal(nums.length, 20, `expected 20 matrix numbers for (${hue}, ${tone}, ${kind})`)
        for (const n of nums) {
          assert.equal(Number.isFinite(n), true)
        }

        assert.deepEqual(
          nums.slice(15, 20),
          [0, 0, 0, 0, 1],
          `Row 4 must be strictly [0,0,0,0,1] for (${hue}, ${tone}, ${kind})`,
        )
        assert.equal(raw.endsWith(' 0 0 0 0 1'), true)
        assert.equal(raw.endsWith(' 0 0 0 1 0'), false)

        const blackRgb = []
        const whiteRgb = []
        for (let row = 0; row < 3; row += 1) {
          const base = row * 5
          const wR = nums[base]
          const wG = nums[base + 1]
          const wB = nums[base + 2]
          const wA = nums[base + 3]
          const offset = nums[base + 4]

          assert.equal(wA, 0, `alpha weight on row ${row} must be 0`)
          assert.ok(offset >= -1e-6 && offset <= 1 + 1e-6, `c0 channel out of [0, 1]: ${offset}`)

          const whiteVal = offset + wR + wG + wB
          assert.ok(
            whiteVal >= -1e-5 && whiteVal <= 1 + 1e-5,
            `c1 = c0 + wR + wG + wB out of [0, 1]: ${whiteVal}`,
          )

          const delta = wR + wG + wB
          if (Math.abs(delta) > 1e-3) {
            assert.ok(Math.abs(wR / delta - 0.2126) < 1e-4, `Rec.709 R ratio mismatch: ${wR / delta}`)
            assert.ok(Math.abs(wG / delta - 0.7152) < 1e-4, `Rec.709 G ratio mismatch: ${wG / delta}`)
            assert.ok(Math.abs(wB / delta - 0.0722) < 1e-4, `Rec.709 B ratio mismatch: ${wB / delta}`)
          }

          blackRgb.push(offset)
          whiteRgb.push(whiteVal)
        }

        const lumaBlack = 0.2126 * blackRgb[0] + 0.7152 * blackRgb[1] + 0.0722 * blackRgb[2]
        const lumaWhite = 0.2126 * whiteRgb[0] + 0.7152 * whiteRgb[1] + 0.0722 * whiteRgb[2]
        assert.ok(
          lumaWhite - lumaBlack > 0.35,
          `duotone ramp must preserve luminance contrast (${lumaBlack} -> ${lumaWhite})`,
        )
      }
    }
  }
})

test('generateLiquidGlassDisplacementMap enforces Snell bevel curvature, symmetry, neutral exterior, and full dynamic range', () => {
  const map = generateLiquidGlassDisplacementMap({ size: 128 })
  assert.equal(map.width, 128)
  assert.equal(map.height, 128)
  assert.equal(map.rgba.length, 128 * 128 * 4)

  const px = (x, y) => {
    const i = (y * map.width + x) * 4
    return [map.rgba[i], map.rgba[i + 1], map.rgba[i + 2], map.rgba[i + 3]]
  }

  // Center 2x2 is neutral (128, 128, 128, 255)
  for (const cy of [63, 64]) {
    for (const cx of [63, 64]) {
      assert.deepEqual(px(cx, cy), [128, 128, 128, 255], `center (${cx},${cy}) must be neutral`)
    }
  }

  // Corners outside squircle are strictly neutral
  const last = map.width - 1
  for (const [x, y] of [
    [0, 0],
    [last, 0],
    [0, last],
    [last, last],
  ]) {
    assert.deepEqual(px(x, y), [128, 128, 128, 255], `corner (${x},${y}) outside squircle must be neutral`)
  }

  let minR = 255
  let maxR = 0
  let maxCoreDelta = 0
  let maxBevelDelta = 0

  // Verify exact 4-way mirror symmetry & constant B=128, A=255
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      const [r, g, b, a] = px(x, y)
      assert.equal(b, 128, `B channel must be 128 at (${x},${y})`)
      assert.equal(a, 255, `A channel must be 255 at (${x},${y})`)

      const [rFlipX, gFlipX] = px(last - x, y)
      assert.equal(r + rFlipX, 256, `horizontal R symmetry broken at (${x},${y})`)
      assert.equal(g, gFlipX, `horizontal G symmetry broken at (${x},${y})`)

      const [rFlipY, gFlipY] = px(x, last - y)
      assert.equal(r, rFlipY, `vertical R symmetry broken at (${x},${y})`)
      assert.equal(g + gFlipY, 256, `vertical G symmetry broken at (${x},${y})`)

      if (r < minR) minR = r
      if (r > maxR) maxR = r

      const distFromCenter = Math.hypot((x + 0.5) / 64 - 1, (y + 0.5) / 64 - 1)
      const mag = Math.hypot(r - 128, g - 128)
      if (distFromCenter < 0.55) maxCoreDelta = Math.max(maxCoreDelta, mag)
      else maxBevelDelta = Math.max(maxBevelDelta, mag)
    }
  }

  // Magnifying convex lens sign convention along cardinal axes:
  // right bevel samples inward (R < 128), left bevel samples inward (R > 128)
  // top bevel samples inward (G > 128), bottom bevel samples inward (G < 128)
  assert.ok(px(122, 64)[0] < 100, `right bevel should deflect inward (R < 100), got ${px(122, 64)[0]}`)
  assert.ok(px(5, 64)[0] > 156, `left bevel should deflect inward (R > 156), got ${px(5, 64)[0]}`)
  assert.ok(px(64, 5)[1] > 156, `top bevel should deflect inward (G > 156), got ${px(64, 5)[1]}`)
  assert.ok(px(64, 122)[1] < 100, `bottom bevel should deflect inward (G < 100), got ${px(64, 122)[1]}`)

  // Mid-bevel (~13% inward from squircle edge, r ≈ 0.87 -> x=119) must carry substantial plump displacement
  assert.ok(px(119, 64)[0] < 80, `mid-bevel should carry strong refraction (R < 80), got ${px(119, 64)[0]}`)
  // Near-full 8-bit dynamic range and strong bevel vs gentle lens core
  assert.ok(minR < 10 && maxR > 245, `expected full dynamic range, got [${minR}, ${maxR}]`)
  assert.ok(
    maxBevelDelta > maxCoreDelta * 5,
    `bevel (${maxBevelDelta}) must be strongly curved relative to interior lens core (${maxCoreDelta})`,
  )
})

test('encodeRgbaToPng and getLiquidGlassDisplacementMapDataUri emit valid zlib-stored PNG with exact decoded pixels', () => {
  const map = generateLiquidGlassDisplacementMap()
  const png = encodeRgbaToPng(map.width, map.height, map.rgba)
  const chunks = decodePngChunks(png)

  assert.deepEqual(
    chunks.map((c) => c.type),
    ['IHDR', 'IDAT', 'IEND'],
  )

  const ihdr = chunks[0].data
  assert.equal(readUint32BE(ihdr, 0), LIQUID_GLASS_MAP_SIZE)
  assert.equal(readUint32BE(ihdr, 4), LIQUID_GLASS_MAP_SIZE)
  assert.equal(ihdr[8], 8) // bit depth
  assert.equal(ihdr[9], 6) // RGBA
  assert.equal(ihdr[10], 0) // deflate
  assert.equal(ihdr[11], 0) // adaptive filter
  assert.equal(ihdr[12], 0) // no interlace

  const idat = chunks[1].data
  // Check zlib header FLG checksum: (CMF * 256 + FLG) % 31 === 0
  assert.equal((idat[0] * 256 + idat[1]) % 31, 0, 'invalid zlib header FCHECK')

  const decodedScanlines = inflateSync(Buffer.from(idat))
  const stride = map.width * 4
  assert.equal(decodedScanlines.length, (stride + 1) * map.height)
  for (let y = 0; y < map.height; y += 1) {
    const rowStart = y * (stride + 1)
    assert.equal(decodedScanlines[rowStart], 0, `expected filter type 0 at row ${y}`)
    const decodedRow = decodedScanlines.subarray(rowStart + 1, rowStart + 1 + stride)
    const expectedRow = map.rgba.subarray(y * stride, (y + 1) * stride)
    assert.deepEqual(Uint8Array.from(decodedRow), expectedRow, `decoded PNG row ${y} mismatch`)
  }

  // Memoized data URI round-trips to the exact same PNG bytes
  const uri1 = getLiquidGlassDisplacementMapDataUri()
  const uri2 = getLiquidGlassDisplacementMapDataUri()
  assert.equal(uri1, uri2, 'displacement map data URI must be memoized')
  assert.equal(uri1.startsWith('data:image/png;base64,'), true)
  const decodedFromUri = Buffer.from(uri1.slice('data:image/png;base64,'.length), 'base64')
  assert.deepEqual(Uint8Array.from(decodedFromUri), png)

  // Dimension guard
  assert.throws(() => encodeRgbaToPng(2, 2, new Uint8Array(8)), RangeError)
})

test('supportsSvgBackdropRefraction gates cleanly across Blink, Electron, Safari, Firefox, iOS WebKit, and SSR', () => {
  const alwaysYes = () => true
  const alwaysNo = () => false
  const throwing = () => {
    throw new Error('CSS.supports unavailable')
  }

  // Supported Blink / Chromium / Electron desktop engines
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      alwaysYes,
    ),
    true,
  )
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chromium/130.0.0.0 Safari/537.36',
      alwaysYes,
    ),
    true,
  )
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) dsh/1.0.0 Chrome/130.0.0.0 Electron/33.0.0 Safari/537.36',
      alwaysYes,
    ),
    true,
  )
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      alwaysYes,
    ),
    true,
  )

  // CSS.supports negative / throwing overrides
  assert.equal(
    supportsSvgBackdropRefraction('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36', alwaysNo),
    false,
  )
  assert.equal(
    supportsSvgBackdropRefraction('Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36', throwing),
    false,
  )

  // Unsupported engines: SSR, Safari, Firefox, iOS WebKit browsers
  assert.equal(supportsSvgBackdropRefraction('', alwaysYes), false)
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      alwaysYes,
    ),
    false,
  )
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:132.0) Gecko/20100101 Firefox/132.0',
      alwaysYes,
    ),
    false,
  )
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.0.0 Mobile/15E148 Safari/604.1',
      alwaysYes,
    ),
    false,
  )
  assert.equal(
    supportsSvgBackdropRefraction(
      'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      alwaysYes,
    ),
    false,
  )
})

test('liquid glass refraction presets, CSS vars, dispersion scales, and standalone SVG markup stay consistent', () => {
  assert.deepEqual(
    LIQUID_GLASS_REFRACTION_PRESETS.map((p) => p.id),
    ['crystal', 'balanced', 'hc', 'preview'],
  )

  const vars = buildLiquidGlassRefractionVars('dsh-test')
  assert.deepEqual(vars, {
    '--lp-tint-refract-crystal': 'url(#dsh-test-refract-crystal)',
    '--lp-tint-refract-balanced': 'url(#dsh-test-refract-balanced)',
    '--lp-tint-refract-hc': 'url(#dsh-test-refract-hc)',
    '--lp-tint-refract-preview': 'url(#dsh-test-refract-preview)',
  })

  for (const preset of LIQUID_GLASS_REFRACTION_PRESETS) {
    const scales = getLiquidGlassDispersionScales(preset)
    assert.ok(scales.r > scales.g && scales.g > scales.b && scales.b > 0)
    const svg = buildLiquidGlassRefractionFilterSvg('dsh-test', preset)
    assert.match(svg, new RegExp(`id="dsh-test-${preset.filterSuffix}"`, 'u'))
    assert.match(svg, /color-interpolation-filters="sRGB"/u)
    assert.match(svg, /filterUnits="objectBoundingBox"/u)
    assert.match(svg, /primitiveUnits="objectBoundingBox"/u)
    assert.match(svg, /x="0" y="0" width="1" height="1"/u)
    assert.match(svg, /href="data:image\/png;base64,/u)
    assert.match(svg, /edgeMode="duplicate"/u)
    assert.match(svg, /result="opaqueSource"/u)
    assert.match(svg, /<feDisplacementMap in="opaqueSource"/u)
    assert.match(svg, /operator="arithmetic" k1="0" k2="1" k3="1" k4="0"/u)
    assert.match(svg, /type="saturate"/u)
    assert.match(svg, /<feComposite in="vibrant" in2="softSource" operator="in" \/>/u)
  }
})

test('computePresetBaseLuminance and resolveIconGlassTone classify presets, scrimmed images, and fallbacks accurately', () => {
  assert.equal(
    computePresetBaseLuminance({ base1: [0, 0, 0], base2: [0, 0, 0], base3: [0, 0, 0] }),
    0,
  )
  assert.equal(
    computePresetBaseLuminance({ base1: [1, 1, 1], base2: [1, 1, 1], base3: [1, 1, 1] }),
    1,
  )
  const greenLum = computePresetBaseLuminance({
    base1: [0, 1, 0],
    base2: [0, 1, 0],
    base3: [0, 1, 0],
  })
  assert.ok(Math.abs(greenLum - 0.7152) < 1e-6)
  assert.equal(
    computePresetBaseLuminance({ base1: [2, 2, 2], base2: [2, 2, 2], base3: [2, 2, 2] }),
    1,
  )
  assert.equal(
    computePresetBaseLuminance({ base1: [-1, -1, -1], base2: [-1, -1, -1], base3: [-1, -1, -1] }),
    0,
  )

  const lightPresetLum = computePresetBaseLuminance(
    buildPresetThemeTokens('caustics', 'default', undefined, 'light').rgb,
  )
  const darkPresetLum = computePresetBaseLuminance(
    buildPresetThemeTokens('caustics', 'default', undefined, 'dark').rgb,
  )
  assert.ok(lightPresetLum >= 0.48, `light preset should have luminance >= 0.48, got ${lightPresetLum}`)
  assert.ok(darkPresetLum < 0.48, `dark preset should have luminance < 0.48, got ${darkPresetLum}`)

  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'preset',
      wallpaperLoaded: false,
      wallpaperAnalysis: null,
      scrimOpacity: 0.5,
      presetBaseLuminance: lightPresetLum,
      colorScheme: 'dark',
    }),
    'light',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'preset',
      wallpaperLoaded: false,
      wallpaperAnalysis: null,
      scrimOpacity: 0,
      presetBaseLuminance: darkPresetLum,
      colorScheme: 'light',
    }),
    'dark',
  )

  const brightAnalysis = {
    tone: 'light-photo',
    overallLuminance: 0.78,
    lowerLuminance: 0.82,
    dominantAccent: '#90c2ff',
  }
  const darkAnalysis = {
    tone: 'dark-photo',
    overallLuminance: 0.22,
    lowerLuminance: 0.18,
    dominantAccent: '#2563eb',
  }

  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: true,
      wallpaperAnalysis: brightAnalysis,
      scrimOpacity: 0.15,
      presetBaseLuminance: 0.1,
      colorScheme: 'dark',
    }),
    'light',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: true,
      wallpaperAnalysis: brightAnalysis,
      scrimOpacity: 0.45,
      presetBaseLuminance: 0.9,
      colorScheme: 'light',
    }),
    'dark',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: true,
      wallpaperAnalysis: darkAnalysis,
      scrimOpacity: 0,
      presetBaseLuminance: 0.9,
      colorScheme: 'light',
    }),
    'dark',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: true,
      wallpaperAnalysis: null,
      scrimOpacity: 0.35,
      presetBaseLuminance: 0.9,
      colorScheme: 'light',
    }),
    'dark',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: true,
      wallpaperAnalysis: null,
      scrimOpacity: 0.34,
      presetBaseLuminance: 0.1,
      colorScheme: 'light',
    }),
    'light',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: true,
      wallpaperAnalysis: null,
      scrimOpacity: 0.1,
      presetBaseLuminance: 0.9,
      colorScheme: 'dark',
    }),
    'dark',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: false,
      wallpaperAnalysis: darkAnalysis,
      scrimOpacity: 0.6,
      presetBaseLuminance: 0.85,
      colorScheme: 'dark',
    }),
    'light',
  )
  assert.equal(
    resolveIconGlassTone({
      backgroundMode: 'image',
      wallpaperLoaded: false,
      wallpaperAnalysis: brightAnalysis,
      scrimOpacity: 0,
      presetBaseLuminance: 0.12,
      colorScheme: 'light',
    }),
    'dark',
  )
})

test('buildIconTintStyleVars emits --lp-icon-tint-hue and --lp-icon-tint-oklch-hue accurately', () => {
  assert.deepEqual(buildIconTintStyleVars(216), {
    '--lp-icon-tint-hue': '216',
    '--lp-icon-tint-oklch-hue': '258.7',
  })
  assert.deepEqual(buildIconTintStyleVars(-144), {
    '--lp-icon-tint-hue': '216',
    '--lp-icon-tint-oklch-hue': '258.7',
  })
  assert.deepEqual(buildIconTintStyleVars(Number.NaN), {
    '--lp-icon-tint-hue': String(DEFAULT_ICON_TINT_HUE),
    '--lp-icon-tint-oklch-hue': String(hslHueToOklchHue(DEFAULT_ICON_TINT_HUE)),
  })
  assert.equal(
    buildIconTintStyleVars(0)['--lp-icon-tint-oklch-hue'],
    buildIconTintStyleVars(360)['--lp-icon-tint-oklch-hue'],
  )
})

test('buildClearGlassMatrix produces strictly achromatic 20-number matrices with 0 0 0 0 1 alpha row and crisp contrast', () => {
  const tones = ['light', 'dark']
  const kinds = ['glyph', 'img', 'emoji']

  for (const tone of tones) {
    for (const kind of kinds) {
      const raw = buildClearGlassMatrix(tone, kind)
      const nums = parseMatrix(raw)
      assert.equal(nums.length, 20, `expected 20 numbers for clear (${tone}, ${kind})`)
      assert.equal(nums.every(Number.isFinite), true)

      // Strict alpha passthrough invariant
      assert.deepEqual(nums.slice(15, 20), [0, 0, 0, 0, 1])

      // Strictly achromatic: R, G, and B rows must be identical
      const rowR = nums.slice(0, 5)
      const rowG = nums.slice(5, 10)
      const rowB = nums.slice(10, 15)
      assert.deepEqual(rowG, rowR, `G row must equal R row for (${tone}, ${kind})`)
      assert.deepEqual(rowB, rowR, `B row must equal R row for (${tone}, ${kind})`)

      // Alpha column in RGB rows must be 0
      assert.equal(rowR[3], 0)

      const blackOut = rowR[4]
      const whiteOut = rowR[4] + rowR[0] + rowR[1] + rowR[2]
      assert.ok(blackOut >= 0 && blackOut <= 1)
      assert.ok(whiteOut >= 0 && whiteOut <= 1)
      assert.ok(whiteOut - blackOut >= 0.4, `expected crisp dynamic range (${blackOut} -> ${whiteOut})`)
    }
  }

  // Verify dark glyph lifts #0f172a strokes to crisp bright silver and keeps #fff pure white
  const darkGlyph = parseMatrix(buildClearGlassMatrix('dark', 'glyph'))
  assert.ok(darkGlyph[4] >= 0.55, `dark glyph floor should stay bright (>=0.55), got ${darkGlyph[4]}`)
  assert.ok(
    Math.abs(darkGlyph[4] + darkGlyph[0] + darkGlyph[1] + darkGlyph[2] - 1) < 1e-4,
    'dark glyph highlight should reach pure white 1.0',
  )

  // Verify light glyph stays deep crisp obsidian
  const lightGlyph = parseMatrix(buildClearGlassMatrix('light', 'glyph'))
  assert.ok(lightGlyph[4] <= 0.08, `light glyph floor should be deep obsidian (<=0.08), got ${lightGlyph[4]}`)
})

test('CSS regression: desktop.css and overlays.css enforce Safari 17 compatibility, colorless crystal glass, crisp foregrounds, and a11y rules', () => {
  const desktopCss = readSrc('../src/client/styles/desktop.css')
  const overlaysCss = readSrc('../src/client/styles/overlays.css')
  const tokensCss = readSrc('../src/client/styles/tokens.css')

  assert.equal(/oklch\(\s*from\b/iu.test(desktopCss), false, 'desktop.css must never use oklch(from ...)')
  assert.equal(/oklch\(\s*from\b/iu.test(overlaysCss), false, 'overlays.css must never use oklch(from ...)')
  assert.equal(/oklch\(\s*from\b/iu.test(tokensCss), false, 'tokens.css must never use oklch(from ...)')

  // Clear Glass must carry zero forced oklch(...) hue dye in desktop.css or overlays.css
  assert.equal(/oklch\(\s*[\d.]/iu.test(desktopCss), false, 'desktop.css must use pure colorless glass (no oklch hue dye)')
  assert.equal(/oklch\(\s*[\d.]/iu.test(overlaysCss), false, 'overlays.css must use pure colorless glass (no oklch hue dye)')

  // No literal backdrop-filter: url(...) anywhere in CSS (refraction is injected via CSS vars under [data-liquid-refract='svg'])
  assert.equal(
    /backdrop-filter\s*:\s*[^;]*url\(/iu.test(desktopCss),
    false,
    'desktop.css must never hardcode backdrop-filter: url(...)',
  )
  assert.equal(
    /backdrop-filter\s*:\s*[^;]*url\(/iu.test(overlaysCss),
    false,
    'overlays.css must never hardcode backdrop-filter: url(...)',
  )

  const requiredDesktopPatterns = [
    /\[data-icon-style='tinted'\]\[data-icon-glass-tone='light'\]/u,
    /\[data-icon-style='tinted'\]\[data-icon-glass-tone='dark'\]/u,
    /\[data-liquid-refract='svg'\]/u,
    /--lp-swatch-accent/u,
    /--lp-swatch-dark-accent/u,
    /--lp-tint-refract-crystal/u,
    /--lp-tint-refract-balanced/u,
    /--lp-tint-refract-hc/u,
    /--lp-tint-backdrop/u,
    /-webkit-backdrop-filter\s*:\s*var\(--lp-tint-backdrop\)/u,
    /-webkit-mask-composite\s*:\s*xor/u,
    /mask-composite\s*:\s*exclude/u,
    /conic-gradient\(/u,
    /isolation\s*:\s*isolate/u,
    /stroke-width\s*:\s*2\.05/u,
    /width\s*:\s*100%[\s\S]*?height\s*:\s*100%[\s\S]*?object-fit\s*:\s*cover[\s\S]*?opacity\s*:\s*0\.96/u,
    /\.dsh-lp-drag-ghost\[data-icon-style='tinted'\][^{]*\{[^}]*filter\s*:\s*none/su,
    /\[data-glass-style='crystal'\][\s\S]*?\[data-icon-style='tinted'\]|\[data-icon-style='tinted'\][\s\S]*?\[data-glass-style='crystal'\]/u,
    /\[data-glass-style='high-contrast'\][\s\S]*?\[data-icon-style='tinted'\]|\[data-icon-style='tinted'\][\s\S]*?\[data-glass-style='high-contrast'\]/u,
    /@media\s*\(\s*prefers-reduced-transparency\s*:\s*reduce\s*\)[\s\S]*?\[data-icon-style='tinted'\]/u,
    /@media\s*\(\s*prefers-contrast\s*:\s*more\s*\)[\s\S]*?\[data-icon-style='tinted'\]/u,
    /@media\s*\(\s*forced-colors\s*:\s*active\s*\)[\s\S]*?\[data-icon-style='tinted'\]/u,
  ]
  for (const pattern of requiredDesktopPatterns) {
    assert.match(desktopCss, pattern, `desktop.css missing required pattern: ${pattern}`)
  }

  assert.equal(
    /--lp-tint-filter-(glyph|img|emoji)/u.test(desktopCss),
    false,
    'desktop.css must not apply monochrome --lp-tint-filter-* filters to tinted icon artwork',
  )

  const tintedSectionIdx = desktopCss.indexOf("[data-icon-style='tinted']")
  assert.ok(tintedSectionIdx > 0, 'tinted section must exist in desktop.css')
  const tintedSection = desktopCss.slice(tintedSectionIdx)
  assert.equal(
    /fill\s*:\s*currentColor/iu.test(tintedSection),
    false,
    'desktop.css tinted rules must NOT brute-force fill: currentColor on third-party glyphs',
  )
  assert.equal(
    /(?:width|height)\s*:\s*(?:74|78)%|border-radius\s*:\s*19%/iu.test(tintedSection),
    false,
    'desktop.css tinted rules must NOT shrink custom icon images relative to default/dark styles',
  )

  // Issue 2 regression guard: standard (non-prefers-contrast: more) light-tone tinted glass tiles
  // must NOT draw harsh dark outer spread-rings (`0 0 0 <spread>px rgba(15, 23, 42, 0.20..0.99)`),
  // which appear as ugly black borders over bright pastel "色彩氛围" preset wallpapers.
  const prefersContrastIdx = tintedSection.indexOf('@media (prefers-contrast: more)')
  assert.ok(prefersContrastIdx > 0, 'desktop.css must preserve @media (prefers-contrast: more) block')
  const standardTintedSection = tintedSection.slice(0, prefersContrastIdx)
  const highContrastMediaSection = tintedSection.slice(prefersContrastIdx)
  const harshDarkSpreadRingRe = /(?<!inset\s)0\s+0\s+0\s+[\d.]+px\s+rgba\(\s*15\s*,\s*23\s*,\s*42\s*,\s*0\.[2-9]/u
  assert.equal(
    harshDarkSpreadRingRe.test(standardTintedSection),
    false,
    'desktop.css standard tinted glass rules must not emit harsh dark outer spread-rings',
  )
  assert.match(
    highContrastMediaSection,
    /0\s+0\s+0\s+1\.5px\s+rgba\(\s*15\s*,\s*23\s*,\s*42\s*,\s*0\.62\s*\)/u,
    'desktop.css must preserve strong high-contrast outer ring inside @media (prefers-contrast: more)',
  )

  const overlaysTintedIdx = overlaysCss.indexOf('.dsh-lp-style-preview.is-tinted')
  assert.ok(overlaysTintedIdx > 0, 'overlays.css must contain .dsh-lp-style-preview.is-tinted rules')
  const overlaysTintedEndIdx = overlaysCss.indexOf('.dsh-lp-icon-style-name', overlaysTintedIdx)
  assert.ok(overlaysTintedEndIdx > overlaysTintedIdx, 'overlays.css tinted preview section boundary missing')
  const overlaysTintedSection = overlaysCss.slice(overlaysTintedIdx, overlaysTintedEndIdx)
  assert.equal(
    harshDarkSpreadRingRe.test(overlaysTintedSection),
    false,
    'overlays.css tinted preview tile rules must not emit harsh dark outer spread-rings',
  )

  const bgLayerSrc = readSrc('../src/client/desktop/BackgroundLayer.tsx')
  assert.match(
    bgLayerSrc,
    /style=\{previousPreset\s*\?\s*\{\s*opacity:\s*presetFadeIn\s*\?\s*1\s*:\s*0\s*\}\s*:\s*undefined\}/u,
    'BackgroundLayer must omit redundant inline opacity: 1 on steady-state PresetBackdrop',
  )

  assert.match(overlaysCss, /\.dsh-lp-style-preview\.is-tinted/u)
  assert.match(overlaysCss, /\.dsh-lp-style-preview\.is-tinted\[data-icon-glass-tone='light'\]/u)
  assert.match(overlaysCss, /\.dsh-lp-style-preview\.is-tinted\[data-icon-glass-tone='dark'\]/u)
  assert.match(overlaysCss, /\.dsh-lp-style-preview\.is-tinted\[data-icon-glass-tone='light'\] \.dsh-lp-style-preview-tile\.is-a/u)
  assert.match(overlaysCss, /\.dsh-lp-style-preview\.is-tinted\[data-icon-glass-tone='dark'\] \.dsh-lp-style-preview-tile\.is-b/u)
  assert.match(overlaysCss, /\[data-liquid-refract='svg'\]/u)
  assert.match(overlaysCss, /--lp-tint-refract-preview/u)
  assert.match(overlaysCss, /\.dsh-lp-customize-preview/u)
})

test('React/TSX regression: TintedIconFilterDefs hygiene, refraction gating, idle translate3d removal, Clear Glass copy, and tone propagation', () => {
  const defsSrc = readSrc('../src/client/desktop/TintedIconFilterDefs.tsx')
  assert.match(defsSrc, /useId\(\)/u)
  assert.equal(
    /buildClearGlassMatrix/u.test(defsSrc),
    false,
    'TintedIconFilterDefs must not emit monochrome buildClearGlassMatrix artwork filters',
  )
  assert.equal(
    /--lp-tint-filter-(glyph|img|emoji)/u.test(defsSrc),
    false,
    'TintedIconFilterDefs must not publish monochrome --lp-tint-filter-* CSS vars',
  )
  assert.match(defsSrc, /sanitizeSvgIdPrefix/u)
  assert.match(defsSrc, /\.replace\(\/\[\^a-zA-Z0-9_-\]\/g,\s*''\)/u)
  assert.match(defsSrc, /colorInterpolationFilters="sRGB"/u)
  assert.match(defsSrc, /filterUnits="objectBoundingBox"/u)
  assert.match(defsSrc, /primitiveUnits="objectBoundingBox"/u)
  assert.match(defsSrc, /result="opaqueSource"/u)
  assert.match(defsSrc, /<feComposite in="vibrant" in2="softSource" operator="in" \/>/u)
  assert.match(defsSrc, /operator="arithmetic"/u)
  assert.match(defsSrc, /LiquidGlassPreviewFilterDefs/u)
  assert.match(defsSrc, /useLiquidGlassPreviewFilterIds/u)
  assert.equal(/display\s*:\s*['"]none['"]/u.test(defsSrc), false, 'TintedIconFilterDefs must never use display: none')

  const viewSrc = readSrc('../src/client/desktop/MyDesktopView.tsx')
  assert.match(
    viewSrc,
    /safePageIndex === 0\s*&&\s*edgeBounceOffsetPx === 0\s*&&\s*!isCarouselSliding\s*\?\s*undefined\s*:/u,
  )
  assert.match(viewSrc, /data-icon-glass-tone=\{iconGlassTone\}/u)
  assert.match(viewSrc, /data-liquid-refract=\{liquidRefractAttr\}/u)
  assert.match(viewSrc, /iconStyle === 'tinted'\s*&&\s*\(\s*<TintedIconFilterDefs/u)

  const splitSrc = readSrc('../src/client/desktop/SplitDesktopStage.tsx')
  assert.match(
    splitSrc,
    /zoneSafePageIndex === 0\s*&&\s*zoneMotion\.edgeBounceOffsetPx === 0\s*&&\s*!zoneMotion\.isSliding\s*\?\s*undefined\s*:/u,
  )
  assert.match(splitSrc, /iconGlassTone=\{iconGlassTone \?\? colorScheme\}/u)
  assert.match(splitSrc, /tintFilterVars=\{tintFilterVars\}/u)
  assert.match(splitSrc, /liquidRefract=\{liquidRefract\}/u)

  const folderSrc = readSrc('../src/client/desktop/FolderModal.tsx')
  const folderToneMatches = folderSrc.match(/data-icon-glass-tone=\{resolvedIconGlassTone\}/gu) ?? []
  assert.ok(
    folderToneMatches.length >= 3,
    `FolderModal must emit data-icon-glass-tone on backdrop + active & settling drag ghosts (found ${folderToneMatches.length})`,
  )
  const folderRefractMatches = folderSrc.match(/data-liquid-refract=\{liquidRefractAttr\}/gu) ?? []
  assert.ok(
    folderRefractMatches.length >= 3,
    `FolderModal must emit data-liquid-refract on backdrop + active & settling drag ghosts (found ${folderRefractMatches.length})`,
  )

  const customizeSrc = readSrc('../src/client/desktop/IconCustomizeDialog.tsx')
  assert.match(customizeSrc, /data-icon-glass-tone=\{resolvedIconGlassTone\}/u)
  assert.match(customizeSrc, /data-liquid-refract=\{liquidRefractAttr\}/u)
  assert.match(customizeSrc, /buildIconTintStyleVars\(iconTintHue\)/u)

  const ghostSrc = readSrc('../src/client/desktop/DragGhost.tsx')
  const ghostToneMatches = ghostSrc.match(/data-icon-glass-tone=\{resolvedIconGlassTone\}/gu) ?? []
  assert.ok(
    ghostToneMatches.length >= 2,
    `DragGhost must emit data-icon-glass-tone on both active & settling ghosts (found ${ghostToneMatches.length})`,
  )
  const ghostRefractMatches = ghostSrc.match(/data-liquid-refract=\{liquidRefractAttr\}/gu) ?? []
  assert.ok(
    ghostRefractMatches.length >= 2,
    `DragGhost must emit data-liquid-refract on both active & settling ghosts (found ${ghostRefractMatches.length})`,
  )

  const settingsSrc = readSrc('../src/client/settings/SettingsSection.tsx')
  assert.match(settingsSrc, /data-icon-glass-tone=\{iconGlassTone\}/u)
  assert.match(settingsSrc, /LiquidGlassPreviewFilterDefs/u)
  assert.match(settingsSrc, /useLiquidGlassPreviewFilterIds/u)
  assert.match(settingsSrc, /buildIconTintStyleVars\(tintHue\)/u)
  assert.equal(/dsh-lp-tint-panel/u.test(settingsSrc), false, 'SettingsSection must not render tint hue slider panel for Clear Glass')

  const dictSrc = readSrc('../src/client/i18n/dictionaries.ts')
  assert.match(dictSrc, /'settings\.iconStyle\.tinted':\s*'透明玻璃'/u)
  assert.match(dictSrc, /'settings\.iconStyle\.tinted':\s*'Clear Glass'/u)

  const indexSrc = readSrc('../src/client/index.tsx')
  assert.match(indexSrc, /iconGlassTone=\{iconGlassTone\}/u)
})
