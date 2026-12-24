/**
 * Automated test suite for `dsh-my-desktop` Host Config schema,
 * wallpaper HTTP service, magic-byte validation, atomic persistence,
 * path-traversal defenses, streaming 25 MiB ceiling, and Cordis route lifecycle.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, it } from 'node:test'
import { pathToFileURL } from 'node:url'
import {
  createWallpaperService,
  DEFAULT_WALLPAPER_FILENAME,
  detectImageMime,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolveLegacyRuntimeDir,
  resolvePluginRootFromModuleUrl,
} from '../src/host/wallpaper-service.ts'
import {
  WALLPAPER_API_PATH,
  WALLPAPER_LIBRARY_MAX_ITEMS,
  WALLPAPER_MAX_BYTES,
} from '../src/shared/types.ts'

const BASE_URL = `http://127.0.0.1:3080${WALLPAPER_API_PATH}`

/** Minimal valid binary samples for each of the 5 allowed image formats. */
function makePng(extraBytes = 16) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const out = new Uint8Array(sig.length + extraBytes)
  out.set(sig, 0)
  for (let i = sig.length; i < out.length; i++) out[i] = i & 0xff
  return out
}

function makeJpeg(extraBytes = 16) {
  const header = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]
  const out = new Uint8Array(header.length + extraBytes)
  out.set(header, 0)
  out[out.length - 2] = 0xff
  out[out.length - 1] = 0xd9
  return out
}

function makeWebp(extraBytes = 16) {
  const out = new Uint8Array(12 + extraBytes)
  out.set(Buffer.from('RIFF', 'ascii'), 0)
  const size = out.length - 8
  out[4] = size & 0xff
  out[5] = (size >> 8) & 0xff
  out[6] = (size >> 16) & 0xff
  out[7] = (size >> 24) & 0xff
  out.set(Buffer.from('WEBP', 'ascii'), 8)
  out.set(Buffer.from('VP8 ', 'ascii'), 12)
  return out
}

function makeGif(version = '89a', extraBytes = 16) {
  const header = Buffer.from(`GIF${version}`, 'ascii')
  const out = new Uint8Array(header.length + extraBytes)
  out.set(header, 0)
  out[out.length - 1] = 0x3b
  return out
}

function makeAvif(majorBrand = 'avif', compatibleBrands = ['avif', 'mif1', 'miaf'], extraBytes = 16) {
  const ftypSize = 16 + compatibleBrands.length * 4
  const out = new Uint8Array(ftypSize + extraBytes)
  out[0] = (ftypSize >>> 24) & 0xff
  out[1] = (ftypSize >>> 16) & 0xff
  out[2] = (ftypSize >>> 8) & 0xff
  out[3] = ftypSize & 0xff
  out.set(Buffer.from('ftyp', 'ascii'), 4)
  out.set(Buffer.from(majorBrand, 'ascii'), 8)
  // bytes 12..15 = minor version (0)
  let offset = 16
  for (const brand of compatibleBrands) {
    out.set(Buffer.from(brand, 'ascii'), offset)
    offset += 4
  }
  return out
}

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/** Faithful stub matching `@deepseek-ai/schemastery` chaining and `.meta.volatile`. */
function createSchemasteryStub() {
  const makeNode = (kind, meta = {}, dict = undefined) => {
    const schema = (value) => (value === undefined ? meta.default : value)
    schema.kind = kind
    schema.meta = { ...meta }
    if (dict !== undefined) schema.dict = dict
    schema.default = (value) => makeNode(kind, { ...schema.meta, default: value }, dict)
    schema.volatile = () => {
      if (schema.meta.volatile) throw new TypeError('volatile schema is already wrapped')
      return makeNode(kind, { ...schema.meta, volatile: true }, dict)
    }
    schema.description = (text) => makeNode(kind, { ...schema.meta, description: text }, dict)
    schema.min = (v) => makeNode(kind, { ...schema.meta, min: v }, dict)
    schema.max = (v) => makeNode(kind, { ...schema.meta, max: v }, dict)
    schema.step = (v) => makeNode(kind, { ...schema.meta, step: v }, dict)
    schema.role = (r) => makeNode(kind, { ...schema.meta, role: r }, dict)
    return schema
  }
  return {
    string: () => makeNode('string'),
    number: () => makeNode('number'),
    boolean: () => makeNode('boolean'),
    const: (value) => makeNode('const', { value }),
    union: (schemas) => makeNode('union', { schemas }),
    object: (fields) => makeNode('object', {}, fields),
  }
}

const tempDirs = []

async function makeTempRuntimeDir() {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-my-desktop-host-'))
  tempDirs.push(dir)
  return join(dir, 'runtime')
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('Host module path resolution', () => {
  it('resolves plugin root cleanly from dist/, src/host/, and root entrypoints', () => {
    const pluginRoot = resolve('/opt/plugins/my-desktop')
    const dshHome = resolve('/opt/dsh-home')
    const fakeHome = resolve('/Users/example')

    assert.equal(
      resolvePluginRootFromModuleUrl(pathToFileURL(join(pluginRoot, 'dist', 'host.js')).href),
      pluginRoot,
    )
    assert.equal(
      resolvePluginRootFromModuleUrl(pathToFileURL(join(pluginRoot, 'src', 'host', 'wallpaper-service.ts')).href),
      pluginRoot,
    )
    assert.equal(
      resolvePluginRootFromModuleUrl(pathToFileURL(join(pluginRoot, 'index.js')).href),
      pluginRoot,
    )
    assert.equal(
      resolveLegacyRuntimeDir(pathToFileURL(join(pluginRoot, 'dist', 'host.js')).href),
      join(pluginRoot, 'runtime'),
    )
    assert.equal(
      resolveDefaultRuntimeDir({ env: { DSH_HOME: '/opt/dsh-home' }, homeDir: '/Users/example' }),
      join(dshHome, 'data', 'dsh-my-desktop'),
    )
    assert.equal(
      resolveDefaultRuntimeDir({ env: {}, homeDir: '/Users/example' }),
      join(fakeHome, '.dsh', 'data', 'dsh-my-desktop'),
    )
    assert.equal(
      resolveDefaultWallpaperPath(pathToFileURL(join(pluginRoot, 'dist', 'host.js')).href),
      join(pluginRoot, 'assets', DEFAULT_WALLPAPER_FILENAME),
    )
  })
})

describe('Magic-byte signature detection', () => {
  it('identifies PNG, JPEG, WebP, GIF87a/89a, and AVIF variants', () => {
    assert.equal(detectImageMime(makePng()), 'image/png')
    assert.equal(detectImageMime(makeJpeg()), 'image/jpeg')
    assert.equal(detectImageMime(makeWebp()), 'image/webp')
    assert.equal(detectImageMime(makeGif('87a')), 'image/gif')
    assert.equal(detectImageMime(makeGif('89a')), 'image/gif')
    assert.equal(detectImageMime(makeAvif('avif', ['avif', 'mif1'])), 'image/avif')
    assert.equal(detectImageMime(makeAvif('avis', ['avis', 'msf1'])), 'image/avif')
    assert.equal(detectImageMime(makeAvif('mif1', ['mif1', 'miaf', 'avif'])), 'image/avif')
  })

  it('rejects SVG, HTML, text, MP4, HEIC, empty, and truncated signatures', () => {
    assert.equal(detectImageMime(new Uint8Array(0)), null)
    assert.equal(detectImageMime(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), null)
    assert.equal(detectImageMime(Buffer.from('<!DOCTYPE html><html></html>')), null)
    assert.equal(detectImageMime(Buffer.from('plain text payload')), null)
    assert.equal(detectImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null) // truncated PNG
    assert.equal(detectImageMime(new Uint8Array([0xff, 0xd8, 0xff])), null) // truncated JPEG
    assert.equal(detectImageMime(Buffer.from('RIFF\x10\x00\x00\x00WAVE', 'ascii')), null) // WAV, not WebP
    assert.equal(detectImageMime(Buffer.from('GIF8', 'ascii')), null) // truncated GIF
    assert.equal(detectImageMime(makeAvif('isom', ['isom', 'iso2', 'mp41'])), null) // MP4 video
    assert.equal(detectImageMime(makeAvif('heic', ['heic', 'mif1'])), null) // HEIC, not AVIF
    // Truncated ftyp where declared box size exceeds buffer length
    const truncatedAvif = makeAvif('avif', ['avif', 'mif1']).slice(0, 18)
    assert.equal(detectImageMime(truncatedAvif), null)
  })
})

describe('Wallpaper HTTP service: GET / HEAD / POST (upload & action=delete) lifecycle', () => {
  it('returns 404 JSON on GET and empty 404 on HEAD when no wallpaper is saved', async () => {
    const service = createWallpaperService({ runtimeDir: await makeTempRuntimeDir() })

    const getRes = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(getRes.status, 404)
    assert.equal(getRes.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(getRes.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await getRes.json(), { ok: false, error: 'not_found' })

    const headRes = await service.handleRequest(new Request(BASE_URL, { method: 'HEAD' }))
    assert.equal(headRes.status, 404)
    assert.equal(await headRes.text(), '')
  })

  it('stores and serves raw binary uploads for all 5 formats with exact headers and ETag/304', async () => {
    const fixedTime = new Date('2026-12-17T08:00:00.000Z')
    const cases = [
      { mime: 'image/png', ext: '.png', bytes: makePng(64) },
      { mime: 'image/jpeg', ext: '.jpg', bytes: makeJpeg(64) },
      { mime: 'image/webp', ext: '.webp', bytes: makeWebp(64) },
      { mime: 'image/gif', ext: '.gif', bytes: makeGif('89a', 64) },
      { mime: 'image/avif', ext: '.avif', bytes: makeAvif('mif1', ['mif1', 'avif'], 64) },
    ]

    for (const tc of cases) {
      const runtimeDir = await makeTempRuntimeDir()
      const service = createWallpaperService({ runtimeDir, now: () => fixedTime })

      const postRes = await service.handleRequest(
        new Request(BASE_URL, {
          method: 'POST',
          headers: { 'Content-Type': tc.mime },
          body: tc.bytes,
        }),
      )
      assert.equal(postRes.status, 200, `Expected 200 for ${tc.mime}`)
      const uploaded = await postRes.json()
      const expectedSha = sha256Hex(tc.bytes)
      assert.deepEqual(uploaded, {
        ok: true,
        filename: `wallpaper${tc.ext}`,
        mime: tc.mime,
        size: tc.bytes.byteLength,
        updatedAt: fixedTime.toISOString(),
        sha256: expectedSha,
      })

      // GET with ?v= -> immutable cache header + exact binary match
      const versionedGet = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'GET' }))
      assert.equal(versionedGet.status, 200)
      assert.equal(versionedGet.headers.get('content-type'), tc.mime)
      assert.equal(versionedGet.headers.get('content-length'), String(tc.bytes.byteLength))
      assert.equal(versionedGet.headers.get('etag'), `"${expectedSha}"`)
      assert.equal(versionedGet.headers.get('cache-control'), 'public, max-age=31536000, immutable')
      assert.equal(versionedGet.headers.get('x-content-type-options'), 'nosniff')
      assert.equal(versionedGet.headers.get('content-security-policy'), "sandbox; default-src 'none'")
      assert.deepEqual(new Uint8Array(await versionedGet.arrayBuffer()), tc.bytes)

      // GET without ?v= -> no-cache
      const unversionedGet = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
      assert.equal(unversionedGet.status, 200)
      assert.equal(unversionedGet.headers.get('cache-control'), 'no-cache')

      // Conditional GET with matching ETag -> 304 Not Modified
      const notModified = await service.handleRequest(
        new Request(`${BASE_URL}?v=1`, {
          method: 'GET',
          headers: { 'If-None-Match': `"${expectedSha}"` },
        }),
      )
      assert.equal(notModified.status, 304)
      assert.equal(notModified.headers.get('etag'), `"${expectedSha}"`)
      assert.equal(await notModified.text(), '')

      // HEAD -> 200 with metadata headers and empty body
      const headRes = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'HEAD' }))
      assert.equal(headRes.status, 200)
      assert.equal(headRes.headers.get('content-type'), tc.mime)
      assert.equal(headRes.headers.get('content-length'), String(tc.bytes.byteLength))
      assert.equal(headRes.headers.get('etag'), `"${expectedSha}"`)
      assert.equal(await headRes.text(), '')
    }
  })

  it('accepts multipart/form-data via "file" field, fallback first Blob field, and empty/octet-stream sniffing', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    // 1. Standard "file" field
    const pngBytes = makePng(48)
    const fd1 = new FormData()
    fd1.append('file', new File([pngBytes], 'desktop.png', { type: 'image/png' }))
    const res1 = await service.handleRequest(new Request(BASE_URL, { method: 'POST', body: fd1 }))
    assert.equal(res1.status, 200)
    const body1 = await res1.json()
    assert.equal(body1.filename, 'wallpaper.png')
    assert.equal(body1.mime, 'image/png')
    assert.equal(body1.sha256, sha256Hex(pngBytes))

    // 2. Fallback to first Blob when field name is not "file"
    const webpBytes = makeWebp(48)
    const fd2 = new FormData()
    fd2.append('note', 'not-a-file')
    fd2.append('customWallpaper', new File([webpBytes], 'hero.webp', { type: 'image/webp' }))
    const res2 = await service.handleRequest(new Request(BASE_URL, { method: 'POST', body: fd2 }))
    assert.equal(res2.status, 200)
    const body2 = await res2.json()
    assert.equal(body2.filename, 'wallpaper.webp')
    assert.equal(body2.mime, 'image/webp')

    // 3. Empty/application/octet-stream MIME falls back to magic-byte sniffing
    const avifBytes = makeAvif('avif', ['avif', 'mif1'], 32)
    const fd3 = new FormData()
    fd3.append('file', new File([avifBytes], '4k.avif', { type: 'application/octet-stream' }))
    const res3 = await service.handleRequest(new Request(BASE_URL, { method: 'POST', body: fd3 }))
    assert.equal(res3.status, 200)
    const body3 = await res3.json()
    assert.equal(body3.filename, 'wallpaper.avif')
    assert.equal(body3.mime, 'image/avif')

    const getRes = await service.handleRequest(new Request(`${BASE_URL}?v=3`, { method: 'GET' }))
    assert.equal(getRes.status, 200)
    assert.deepEqual(new Uint8Array(await getRes.arrayBuffer()), avifBytes)
  })

  it('replaces PNG with JPEG atomically and removes stale wallpaper.png without leftover .tmp files', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    const pngRes = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: makePng(32) }),
    )
    assert.equal(pngRes.status, 200)
    assert.deepEqual((await readdir(runtimeDir)).sort(), ['wallpaper.meta.json', 'wallpaper.png'])

    const jpegBytes = makeJpeg(40)
    const jpgRes = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpegBytes }),
    )
    assert.equal(jpgRes.status, 200)

    const filesAfter = (await readdir(runtimeDir)).sort()
    assert.deepEqual(filesAfter, ['wallpaper.jpg', 'wallpaper.meta.json'])
    const storedMeta = JSON.parse(await readFile(join(runtimeDir, 'wallpaper.meta.json'), 'utf8'))
    assert.equal(storedMeta.filename, 'wallpaper.jpg')
    assert.equal(storedMeta.mime, 'image/jpeg')
    assert.equal(storedMeta.sha256, sha256Hex(jpegBytes))
  })

  it('rejects spoofed magic bytes, mismatched MIME, SVG/HTML XSS payloads, and empty bodies', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    // Spoofed PNG with SVG/HTML XSS payload -> 400 invalid_image
    const spoofedSvg = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>',
      }),
    )
    assert.equal(spoofedSvg.status, 400)
    assert.equal((await spoofedSvg.json()).error, 'invalid_image')

    // Declared image/png but actual JPEG bytes -> 400 invalid_image
    const mismatched = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: makeJpeg(24),
      }),
    )
    assert.equal(mismatched.status, 400)
    assert.equal((await mismatched.json()).error, 'invalid_image')

    // Explicit image/svg+xml -> 415 unsupported_media_type
    const svgRaw = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/svg+xml' },
        body: '<svg></svg>',
      }),
    )
    assert.equal(svgRaw.status, 415)
    assert.equal((await svgRaw.json()).error, 'unsupported_media_type')

    // Explicit text/plain -> 415 unsupported_media_type
    const textRaw = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: 'hello world',
      }),
    )
    assert.equal(textRaw.status, 415)
    assert.equal((await textRaw.json()).error, 'unsupported_media_type')

    // Multipart SVG -> 415 unsupported_media_type
    const fdSvg = new FormData()
    fdSvg.append('file', new File(['<svg><script>alert(1)</script></svg>'], 'xss.svg', { type: 'image/svg+xml' }))
    const mpSvg = await service.handleRequest(new Request(BASE_URL, { method: 'POST', body: fdSvg }))
    assert.equal(mpSvg.status, 415)
    assert.equal((await mpSvg.json()).error, 'unsupported_media_type')

    // Multipart with no file field -> 400 empty_body
    const fdNoFile = new FormData()
    fdNoFile.append('label', 'hello')
    const mpNoFile = await service.handleRequest(new Request(BASE_URL, { method: 'POST', body: fdNoFile }))
    assert.equal(mpNoFile.status, 400)
    assert.equal((await mpNoFile.json()).error, 'empty_body')

    // Empty raw PNG -> 400 empty_body
    const emptyRaw = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: new Uint8Array(0) }),
    )
    assert.equal(emptyRaw.status, 400)
    assert.equal((await emptyRaw.json()).error, 'empty_body')

    // Unsupported HTTP methods (including DELETE) -> 405
    const putRes = await service.handleRequest(new Request(BASE_URL, { method: 'PUT' }))
    assert.equal(putRes.status, 405)
    assert.equal(putRes.headers.get('allow'), 'GET, HEAD, POST')
    const delMethodRes = await service.handleRequest(new Request(BASE_URL, { method: 'DELETE' }))
    assert.equal(delMethodRes.status, 405)
    assert.equal(delMethodRes.headers.get('allow'), 'GET, HEAD, POST')
  })

  it('enforces the strict 25 MiB size ceiling with 413 for raw streaming, Content-Length, and multipart uploads', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })
    assert.equal(service.maxBytes, WALLPAPER_MAX_BYTES)
    assert.equal(WALLPAPER_MAX_BYTES, 25 * 1024 * 1024)

    // Seed a valid wallpaper first to confirm rejected oversized uploads do NOT clobber it
    const validPng = makePng(32)
    assert.equal(
      (await service.handleRequest(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: validPng }),
      )).status,
      200,
    )

    // 1. Streaming raw body of 25 MiB + 1 byte (without Content-Length header)
    const overRawStream = new ReadableStream({
      start(controller) {
        const chunkSize = 1024 * 1024
        const firstChunk = new Uint8Array(chunkSize)
        firstChunk.set(makePng(0), 0)
        controller.enqueue(firstChunk)
        const zeroChunk = new Uint8Array(chunkSize)
        for (let i = 1; i < 25; i++) controller.enqueue(zeroChunk)
        controller.enqueue(new Uint8Array([0x01])) // byte 26,214,401
        controller.close()
      },
    })
    const raw413 = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: overRawStream,
        duplex: 'half',
      }),
    )
    assert.equal(raw413.status, 413)
    assert.deepEqual(await raw413.json(), {
      ok: false,
      error: 'file_too_large',
      maxBytes: WALLPAPER_MAX_BYTES,
    })

    // 2. Declared Content-Length exceeding 25 MiB short-circuits immediately
    const cl413 = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'image/png',
          'Content-Length': String(WALLPAPER_MAX_BYTES + 1),
        },
        body: makePng(8),
      }),
    )
    assert.equal(cl413.status, 413)
    assert.deepEqual(await cl413.json(), {
      ok: false,
      error: 'file_too_large',
      maxBytes: WALLPAPER_MAX_BYTES,
    })

    // 3. Multipart upload exceeding exact limit (verified using injectable small limit for exact boundary precision)
    const boundedService = createWallpaperService({ runtimeDir: await makeTempRuntimeDir(), maxBytes: 1024 })
    const exactOkPng = makePng(1024 - 8)
    const fdOk = new FormData()
    fdOk.append('file', new File([exactOkPng], 'exact.png', { type: 'image/png' }))
    assert.equal((await boundedService.handleRequest(new Request(BASE_URL, { method: 'POST', body: fdOk }))).status, 200)

    const overByOnePng = makePng(1025 - 8)
    const fdOver = new FormData()
    fdOver.append('file', new File([overByOnePng], 'over.png', { type: 'image/png' }))
    const mp413 = await boundedService.handleRequest(new Request(BASE_URL, { method: 'POST', body: fdOver }))
    assert.equal(mp413.status, 413)
    assert.deepEqual(await mp413.json(), {
      ok: false,
      error: 'file_too_large',
      maxBytes: 1024,
    })

    // Original wallpaper on main service must still be intact
    const stillThere = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'GET' }))
    assert.equal(stillThere.status, 200)
    assert.deepEqual(new Uint8Array(await stillThere.arrayBuffer()), validPng)
  })

  it('handles manually deleted wallpaper files and path-traversal metadata tampering with clean 404', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    assert.equal(
      (await service.handleRequest(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: makePng(24) }),
      )).status,
      200,
    )

    // Manually delete image file while leaving wallpaper.meta.json behind
    await rm(join(runtimeDir, 'wallpaper.png'))
    const missingGet = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'GET' }))
    assert.equal(missingGet.status, 404)
    assert.deepEqual(await missingGet.json(), { ok: false, error: 'not_found' })
    const missingHead = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'HEAD' }))
    assert.equal(missingHead.status, 404)

    // Tamper wallpaper.meta.json with path traversal attempts
    const validSha = sha256Hex(makePng(8))
    for (const maliciousName of ['../../../etc/passwd', '../secret.png', 'sub/wallpaper.png', 'wallpaper.svg', 'wallpaper.png\0.jpg']) {
      await writeFile(
        join(runtimeDir, 'wallpaper.meta.json'),
        JSON.stringify({
          filename: maliciousName,
          mime: 'image/png',
          size: 16,
          updatedAt: new Date().toISOString(),
          sha256: validSha,
        }),
      )
      const res = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
      assert.equal(res.status, 404, `Expected 404 for tampered filename ${JSON.stringify(maliciousName)}`)
      assert.deepEqual(await res.json(), { ok: false, error: 'not_found' })
    }

    // Corrupted JSON metadata
    await writeFile(join(runtimeDir, 'wallpaper.meta.json'), '{not-valid-json')
    const corruptRes = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(corruptRes.status, 404)

    // Symlink inside runtimeDir must be refused (lstat.isFile() === false)
    const outsideFile = join(runtimeDir, '..', 'outside-secret.png')
    await writeFile(outsideFile, makePng(16))
    const wallpaperLinkPath = join(runtimeDir, 'wallpaper.png')
    await writeFile(
      join(runtimeDir, 'wallpaper.meta.json'),
      JSON.stringify({
        filename: 'wallpaper.png',
        mime: 'image/png',
        size: 24,
        updatedAt: new Date().toISOString(),
        sha256: validSha,
      }),
    )
    let symlinkCreated = false
    try {
      await symlink(outsideFile, wallpaperLinkPath)
      symlinkCreated = true
    } catch (err) {
      if (!(process.platform === 'win32' && (err?.code === 'EPERM' || err?.code === 'EACCES'))) {
        throw err
      }
    }
    if (symlinkCreated) {
      const symlinkRes = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
      assert.equal(symlinkRes.status, 404)
    } else {
      const { lstat: realLstat } = await import('node:fs/promises')
      await writeFile(wallpaperLinkPath, makePng(16))
      const symlinkGuardService = createWallpaperService({
        runtimeDir,
        fsOps: {
          async lstat(targetPath) {
            const info = await realLstat(targetPath)
            if (targetPath === wallpaperLinkPath) {
              return { ...info, isFile: () => false }
            }
            return info
          },
        },
      })
      const symlinkRes = await symlinkGuardService.handleRequest(new Request(BASE_URL, { method: 'GET' }))
      assert.equal(symlinkRes.status, 404)
      symlinkGuardService.dispose()
    }

    // Malformed multipart header (missing boundary) returns clean 400
    const badMp = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'multipart/form-data' },
        body: 'not-valid-multipart',
      }),
    )
    assert.equal(badMp.status, 400)
    assert.equal((await badMp.json()).error, 'invalid_image')
  })

  it('cleans up wallpaper files and metadata cleanly on POST ?action=delete and stays idempotent', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    assert.equal(
      (await service.handleRequest(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/webp' }, body: makeWebp(32) }),
      )).status,
      200,
    )
    // Add an unrelated marker file to verify POST ?action=delete only removes wallpaper.* files
    await writeFile(join(runtimeDir, 'keep-me.txt'), 'preserve')

    const del1 = await service.handleRequest(new Request(`${BASE_URL}?action=delete`, { method: 'POST' }))
    assert.equal(del1.status, 200)
    assert.deepEqual(await del1.json(), { ok: true })
    assert.deepEqual(await readdir(runtimeDir), ['keep-me.txt'])

    const afterDelGet = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(afterDelGet.status, 404)

    // Second POST ?action=delete when already empty is cleanly idempotent
    const del2 = await service.handleRequest(new Request(`${BASE_URL}?action=delete`, { method: 'POST' }))
    assert.equal(del2.status, 200)
    assert.deepEqual(await del2.json(), { ok: true })
  })

  it('serializes concurrent uploads so metadata and surviving disk image always match with zero debris', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    const payloads = [
      { mime: 'image/png', bytes: makePng(128) },
      { mime: 'image/jpeg', bytes: makeJpeg(128) },
      { mime: 'image/webp', bytes: makeWebp(128) },
      { mime: 'image/gif', bytes: makeGif('89a', 128) },
      { mime: 'image/avif', bytes: makeAvif('avif', ['avif'], 128) },
    ]

    const responses = await Promise.all(
      payloads.map((p) =>
        service.handleRequest(
          new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': p.mime }, body: p.bytes }),
        ),
      ),
    )
    for (const res of responses) {
      assert.equal(res.status, 200)
    }

    const files = (await readdir(runtimeDir)).sort()
    assert.equal(files.length, 2, `Expected exactly 1 wallpaper image + meta file, got: ${files.join(', ')}`)
    assert.ok(files.includes('wallpaper.meta.json'))
    const meta = JSON.parse(await readFile(join(runtimeDir, 'wallpaper.meta.json'), 'utf8'))
    assert.ok(files.includes(meta.filename))

    const fetched = await service.handleRequest(new Request(`${BASE_URL}?v=9`, { method: 'GET' }))
    assert.equal(fetched.status, 200)
    assert.equal(fetched.headers.get('content-type'), meta.mime)
    assert.equal(sha256Hex(new Uint8Array(await fetched.arrayBuffer())), meta.sha256)
  })

  it('serves bundled default wallpaper when no custom wallpaper is uploaded, overrides on POST, and restores on DELETE', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const defaultPath = resolveDefaultWallpaperPath()
    const defaultBytes = new Uint8Array(await readFile(defaultPath))
    const defaultSha = sha256Hex(defaultBytes)
    assert.equal(detectImageMime(defaultBytes), 'image/jpeg')

    const service = createWallpaperService({ runtimeDir, defaultWallpaperPath: defaultPath })

    // 1. No custom wallpaper yet -> serves bundled default JPEG with ETag + 304 support
    const defaultGet = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(defaultGet.status, 200)
    assert.equal(defaultGet.headers.get('content-type'), 'image/jpeg')
    assert.equal(defaultGet.headers.get('content-length'), String(defaultBytes.byteLength))
    assert.equal(defaultGet.headers.get('etag'), `"${defaultSha}"`)
    assert.equal(defaultGet.headers.get('cache-control'), 'no-cache')
    assert.equal(defaultGet.headers.get('x-my-desktop-wallpaper-source'), 'default')
    assert.deepEqual(new Uint8Array(await defaultGet.arrayBuffer()), defaultBytes)

    const defaultHead = await service.handleRequest(new Request(BASE_URL, { method: 'HEAD' }))
    assert.equal(defaultHead.status, 200)
    assert.equal(defaultHead.headers.get('x-my-desktop-wallpaper-source'), 'default')
    assert.equal(await defaultHead.text(), '')

    const default304 = await service.handleRequest(
      new Request(BASE_URL, { method: 'GET', headers: { 'If-None-Match': `"${defaultSha}"` } }),
    )
    assert.equal(default304.status, 304)

    // 2. Upload custom PNG -> overrides default
    const customPng = makePng(64)
    const uploadRes = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: customPng }),
    )
    assert.equal(uploadRes.status, 200)

    const customGet = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'GET' }))
    assert.equal(customGet.status, 200)
    assert.equal(customGet.headers.get('content-type'), 'image/png')
    assert.equal(customGet.headers.get('x-my-desktop-wallpaper-source'), 'custom')
    assert.deepEqual(new Uint8Array(await customGet.arrayBuffer()), customPng)

    // 3. POST ?action=delete custom wallpaper -> falls back to bundled default without touching assets/
    const delRes = await service.handleRequest(new Request(`${BASE_URL}?action=delete`, { method: 'POST' }))
    assert.equal(delRes.status, 200)

    const restoredGet = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(restoredGet.status, 200)
    assert.equal(restoredGet.headers.get('content-type'), 'image/jpeg')
    assert.equal(restoredGet.headers.get('x-my-desktop-wallpaper-source'), 'default')
    assert.deepEqual(new Uint8Array(await restoredGet.arrayBuffer()), defaultBytes)
  })

  it('supports multi-wallpaper library CRUD (?list=1, ?library=1, ?id=, ?default=1) with 8-item cap and traversal defense', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const defaultPath = resolveDefaultWallpaperPath()
    const defaultBytes = new Uint8Array(await readFile(defaultPath))
    const service = createWallpaperService({ runtimeDir, defaultWallpaperPath: defaultPath })

    // 1. Initial library list is empty with maxItems === 8
    const list0 = await service.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(list0.status, 200)
    assert.deepEqual(await list0.json(), {
      ok: true,
      maxItems: WALLPAPER_LIBRARY_MAX_ITEMS,
      hasDefault: true,
      items: [],
    })

    // 2. Upload 8 distinct wallpapers into the library
    const uploadedIds = []
    for (let i = 0; i < WALLPAPER_LIBRARY_MAX_ITEMS; i++) {
      const bytes = i % 2 === 0 ? makePng(24 + i) : makeJpeg(24 + i)
      const mime = i % 2 === 0 ? 'image/png' : 'image/jpeg'
      const res = await service.handleRequest(
        new Request(`${BASE_URL}?library=1&name=${encodeURIComponent(`Scene ${i + 1}.png`)}`, {
          method: 'POST',
          headers: { 'Content-Type': mime },
          body: bytes,
        }),
      )
      assert.equal(res.status, 200, `Upload #${i + 1} should succeed`)
      const body = await res.json()
      assert.equal(body.ok, true)
      assert.match(body.id, /^wp-[a-f0-9]{16}$/)
      assert.equal(body.name, `Scene ${i + 1}.png`)
      uploadedIds.push({ id: body.id, bytes, mime, sha256: body.sha256 })
    }

    // 3. 9th upload is rejected with 409 library_full
    const overCap = await service.handleRequest(
      new Request(`${BASE_URL}?library=1&name=overflow.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: makePng(32),
      }),
    )
    assert.equal(overCap.status, 409)
    const overCapBody = await overCap.json()
    assert.equal(overCapBody.ok, false)
    assert.equal(overCapBody.error, 'library_full')
    assert.equal(overCapBody.maxItems, WALLPAPER_LIBRARY_MAX_ITEMS)

    // 4. GET ?list=1 returns all 8 items (newest first)
    const list8 = await service.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(list8.status, 200)
    const listBody = await list8.json()
    assert.equal(listBody.items.length, WALLPAPER_LIBRARY_MAX_ITEMS)

    // 5. GET & HEAD ?id=<id> serve exact bytes, ETag/304, and immutable caching with ?v=
    const target = uploadedIds[2]
    const itemGet = await service.handleRequest(
      new Request(`${BASE_URL}?id=${target.id}&v=100`, { method: 'GET' }),
    )
    assert.equal(itemGet.status, 200)
    assert.equal(itemGet.headers.get('content-type'), target.mime)
    assert.equal(itemGet.headers.get('etag'), `"${target.sha256}"`)
    assert.equal(itemGet.headers.get('cache-control'), 'public, max-age=31536000, immutable')
    assert.equal(itemGet.headers.get('x-my-desktop-wallpaper-source'), 'library')
    assert.deepEqual(new Uint8Array(await itemGet.arrayBuffer()), target.bytes)

    const item304 = await service.handleRequest(
      new Request(`${BASE_URL}?id=${target.id}`, {
        method: 'GET',
        headers: { 'If-None-Match': `"${target.sha256}"` },
      }),
    )
    assert.equal(item304.status, 304)

    const itemHead = await service.handleRequest(
      new Request(`${BASE_URL}?id=${target.id}`, { method: 'HEAD' }),
    )
    assert.equal(itemHead.status, 200)
    assert.equal(await itemHead.text(), '')

    // 6. ?default=1 explicitly serves bundled FiatCar even when library items exist
    const explicitDefault = await service.handleRequest(
      new Request(`${BASE_URL}?default=1`, { method: 'GET' }),
    )
    assert.equal(explicitDefault.status, 200)
    assert.equal(explicitDefault.headers.get('x-my-desktop-wallpaper-source'), 'default')
    assert.deepEqual(new Uint8Array(await explicitDefault.arrayBuffer()), defaultBytes)

    // 7. Invalid/traversal ?id= returns 400 invalid_id
    for (const badId of ['../etc/passwd', 'wp-short', 'wallpaper.png']) {
      const badGet = await service.handleRequest(
        new Request(`${BASE_URL}?id=${encodeURIComponent(badId)}`, { method: 'GET' }),
      )
      assert.equal(badGet.status, 400)
      assert.equal((await badGet.json()).error, 'invalid_id')

      const badDel = await service.handleRequest(
        new Request(`${BASE_URL}?action=delete&id=${encodeURIComponent(badId)}`, { method: 'POST' }),
      )
      assert.equal(badDel.status, 400)
      assert.equal((await badDel.json()).error, 'invalid_id')
    }

    // 8. POST ?action=delete&id=<id> deletes only that item and frees a slot for a new upload
    const delItem = await service.handleRequest(
      new Request(`${BASE_URL}?action=delete&id=${target.id}`, { method: 'POST' }),
    )
    assert.equal(delItem.status, 200)
    const delBody = await delItem.json()
    assert.equal(delBody.ok, true)
    assert.equal(delBody.deletedId, target.id)
    assert.equal(delBody.items.length, WALLPAPER_LIBRARY_MAX_ITEMS - 1)

    const goneItem = await service.handleRequest(
      new Request(`${BASE_URL}?id=${target.id}`, { method: 'GET' }),
    )
    assert.equal(goneItem.status, 404)

    // Sibling item remains intact
    const sibling = uploadedIds[0]
    const siblingGet = await service.handleRequest(
      new Request(`${BASE_URL}?id=${sibling.id}`, { method: 'GET' }),
    )
    assert.equal(siblingGet.status, 200)
    assert.deepEqual(new Uint8Array(await siblingGet.arrayBuffer()), sibling.bytes)

    // Now uploading a fresh image succeeds because count is 7/8
    const replacement = await service.handleRequest(
      new Request(`${BASE_URL}?library=1&name=fresh.webp`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/webp' },
        body: makeWebp(40),
      }),
    )
    assert.equal(replacement.status, 200)
  })
})

describe('Host Config schema (.volatile() & defaults) and Cordis apply() lifecycle', () => {
  it('exports Config with all 9 volatile fields and mounts/disposes /api/my-desktop/wallpaper cleanly', async () => {
    const stubKey = '__MY_DESKTOP_SCHEMASTERY_STUB__'
    globalThis[stubKey] = createSchemasteryStub()
    const hooks = registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === '@deepseek-ai/schemastery') {
          return { shortCircuit: true, url: 'my-desktop-test:schemastery' }
        }
        return nextResolve(specifier, context)
      },
      load(url, context, nextLoad) {
        if (url === 'my-desktop-test:schemastery') {
          return {
            shortCircuit: true,
            format: 'module',
            source: `export default globalThis[${JSON.stringify(stubKey)}];`,
          }
        }
        return nextLoad(url, context)
      },
    })

    try {
      const hostMod = await import(`../src/host/index.ts?t=${Date.now()}`)
      assert.equal(hostMod.name, 'dsh-my-desktop')

      const schema = hostMod.Config
      assert.equal(schema.kind, 'object')
      const expectedDefaults = {
        openOnStartup: { kind: 'boolean', default: false },
        maxColumns: { kind: 'union', default: 6 },
        autoAlign: { kind: 'boolean', default: false },
        layoutJson: { kind: 'string', default: '' },
        backgroundJson: { kind: 'string', default: '' },
        iconOverridesJson: { kind: 'string', default: '{}' },
        visibilityJson: { kind: 'string', default: '{}' },
        displacedShortcutsJson: { kind: 'string', default: '[]' },
        preferencesJson: { kind: 'string', default: '' },
      }
      assert.deepEqual(Object.keys(schema.dict).sort(), Object.keys(expectedDefaults).sort())
      for (const [field, expected] of Object.entries(expectedDefaults)) {
        const fieldSchema = schema.dict[field]
        assert.equal(fieldSchema.kind, expected.kind, `${field} kind mismatch`)
        assert.equal(fieldSchema.meta.default, expected.default, `${field} default mismatch`)
        assert.equal(fieldSchema.meta.volatile, true, `${field} MUST be .volatile()`)
      }

      // Verify apply(ctx) registers route with streaming body + all 3 methods and disposes cleanly
      const registeredRoutes = []
      const disposedPaths = new Set()
      const cleanups = []

      const mockConnCtx = {
        connection: {
          fetch: {
            register(route) {
              registeredRoutes.push(route)
              return () => {
                disposedPaths.add(route.path)
              }
            },
          },
        },
        effect(fn) {
          const disposer = fn()
          if (typeof disposer === 'function') cleanups.push(disposer)
          return () => disposer?.()
        },
      }

      const injectedDepLists = []
      const mockCtx = {
        inject(deps, cb) {
          injectedDepLists.push(deps)
          if (Array.isArray(deps) && deps.includes('connection')) {
            cb(mockConnCtx)
          }
        },
        effect(fn) {
          const disposer = fn()
          if (typeof disposer === 'function') cleanups.push(disposer)
          return () => disposer?.()
        },
      }

      hostMod.apply(mockCtx)
      assert.ok(
        injectedDepLists.some((deps) => Array.isArray(deps) && deps.length === 1 && deps[0] === 'connection'),
        'Expected apply(ctx) to inject [\"connection\"]',
      )
      const wallpaperRoute = registeredRoutes.find((r) => r.path === WALLPAPER_API_PATH)
      assert.ok(wallpaperRoute !== undefined, 'Expected /api/my-desktop/wallpaper route to be registered')
      assert.equal(wallpaperRoute.path, WALLPAPER_API_PATH)
      assert.deepEqual(wallpaperRoute.methods, ['GET', 'HEAD', 'POST'])
      assert.equal(wallpaperRoute.requestBody, 'streaming')

      // Trigger full disposal in LIFO order (matching Cordis Fiber disposal)
      for (const dispose of cleanups.reverse()) {
        await dispose()
      }
      assert.equal(disposedPaths.has(WALLPAPER_API_PATH), true, 'Expected fetch route disposer to run on plugin unload')

      // Service must reject writes after disposal
      const postAfterDispose = await wallpaperRoute.fetch(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: makePng(16) }),
      )
      assert.equal(postAfterDispose.status, 503)
    } finally {
      hooks.deregister()
      delete globalThis[stubKey]
    }
  })

  it('round-trips GET/HEAD/POST/DELETE cleanly over a live node:http streaming bridge matching DSH http-bridge.ts', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    // Mirrors packages/client/connection/src/http-bridge.ts streaming mode
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const method = (req.method ?? 'GET').toUpperCase()
      const headers = Object.fromEntries(
        Object.entries(req.headers).filter(([, value]) => typeof value === 'string'),
      )
      const streamingBody = method !== 'GET' && method !== 'HEAD'
      const request = streamingBody
        ? new Request(url, { method, headers, body: Readable.toWeb(req), duplex: 'half' })
        : new Request(url, { method, headers })
      const response = await service.handleRequest(request)
      const requestUnread = streamingBody && !req.readableEnded
      const responseHeaders = Object.fromEntries(response.headers.entries())
      res.writeHead(response.status, requestUnread ? { ...responseHeaders, connection: 'close' } : responseHeaders)
      if (response.body === null) {
        res.end()
        if (requestUnread) req.destroy()
        return
      }
      for await (const chunk of response.body) {
        res.write(chunk)
      }
      res.end()
      if (requestUnread) req.destroy()
    })

    await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
    try {
      const addr = server.address()
      assert.ok(addr && typeof addr === 'object')
      const url = `http://127.0.0.1:${addr.port}${WALLPAPER_API_PATH}`

      const empty = await fetch(url)
      assert.equal(empty.status, 404)

      const jpeg = makeJpeg(2048)
      const fd = new FormData()
      fd.append('file', new File([jpeg], '4k.jpg', { type: 'image/jpeg' }))
      const uploaded = await fetch(url, { method: 'POST', body: fd })
      assert.equal(uploaded.status, 200)
      const meta = await uploaded.json()
      assert.equal(meta.mime, 'image/jpeg')

      const fetched = await fetch(`${url}?v=1`)
      assert.equal(fetched.status, 200)
      assert.equal(fetched.headers.get('cache-control'), 'public, max-age=31536000, immutable')
      assert.deepEqual(new Uint8Array(await fetched.arrayBuffer()), jpeg)

      const head = await fetch(`${url}?v=1`, { method: 'HEAD' })
      assert.equal(head.status, 200)
      assert.equal(head.headers.get('content-length'), String(jpeg.byteLength))

      const deleted = await fetch(`${url}?action=delete`, { method: 'POST' })
      assert.equal(deleted.status, 200)
      assert.deepEqual(await deleted.json(), { ok: true })

      const gone = await fetch(url)
      assert.equal(gone.status, 404)
    } finally {
      await new Promise((resolveClose) => server.close(resolveClose))
    }
  })

  it('coordinates concurrent GET/HEAD with POST/DELETE via RW lock, returns 503 on disposed DELETE, and sanitizes 500 errors', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({ runtimeDir })

    // 1. Seed initial PNG, then issue concurrent GET/HEAD/POST/DELETE operations.
    const png1 = makePng(64)
    const jpg2 = makeJpeg(64)
    assert.equal(
      (await service.handleRequest(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png1 }),
      )).status,
      200,
    )

    const results = await Promise.all([
      service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'GET' })),
      service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'HEAD' })),
      service.handleRequest(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpg2 }),
      ),
      service.handleRequest(new Request(`${BASE_URL}?v=2`, { method: 'GET' })),
    ])
    for (const res of results) {
      assert.equal(res.status, 200)
    }
    // Every GET response's body must match its own ETag (no torn meta/image read).
    for (const idx of [0, 3]) {
      const etag = results[idx].headers.get('etag')
      const body = new Uint8Array(await results[idx].arrayBuffer())
      assert.equal(etag, `"${sha256Hex(body)}"`)
    }

    // 2. Sanitized 500 error never leaks host filesystem paths.
    const badRootFile = join(runtimeDir, 'not-a-directory')
    await writeFile(badRootFile, 'block-mkdir')
    const brokenService = createWallpaperService({ runtimeDir: join(badRootFile, 'nested') })
    const errRes = await brokenService.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: makePng(16) }),
    )
    assert.equal(errRes.status, 500)
    const errBody = await errRes.json()
    assert.equal(errBody.error, 'internal_error')
    assert.equal(errBody.message, 'Unexpected wallpaper service error.')
    assert.equal(errBody.message.includes(runtimeDir), false)

    // 3. POST ?action=delete after dispose returns 503 (never 200).
    service.dispose()
    const delAfterDispose = await service.handleRequest(new Request(`${BASE_URL}?action=delete`, { method: 'POST' }))
    assert.equal(delAfterDispose.status, 503)
  })

  it('caches bundled default wallpaper across GET/HEAD, supports symlinked assets, and invalidates on file change', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const assetDir = join(runtimeDir, '..', 'assets-real')
    const linkPath = join(runtimeDir, '..', 'default-link.jpg')
    await mkdir(assetDir, { recursive: true })
    const realFile = join(assetDir, 'default.jpg')
    const jpegV1 = makeJpeg(256)
    await writeFile(realFile, jpegV1)
    let defaultPath = linkPath
    try {
      await symlink(realFile, linkPath)
    } catch (err) {
      if (process.platform === 'win32' && (err?.code === 'EPERM' || err?.code === 'EACCES')) {
        defaultPath = realFile
      } else {
        throw err
      }
    }

    let diskReads = 0
    const service = createWallpaperService({
      runtimeDir,
      defaultWallpaperPath: defaultPath,
      onDefaultWallpaperDiskRead: () => {
        diskReads += 1
      },
    })

    // ?list=1 reports hasDefault === true even through a symlink
    const listRes = await service.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(listRes.status, 200)
    assert.equal((await listRes.json()).hasDefault, true)

    // Repeated GET / HEAD / 304 hit the in-memory cache (exactly 1 disk read)
    const get1 = await service.handleRequest(new Request(`${BASE_URL}?default=1`, { method: 'GET' }))
    assert.equal(get1.status, 200)
    const etag1 = get1.headers.get('etag')
    assert.equal(etag1, `"${sha256Hex(jpegV1)}"`)
    assert.deepEqual(new Uint8Array(await get1.arrayBuffer()), jpegV1)

    const head1 = await service.handleRequest(new Request(`${BASE_URL}?default=1`, { method: 'HEAD' }))
    assert.equal(head1.status, 200)
    assert.equal(head1.headers.get('etag'), etag1)

    const get2 = await service.handleRequest(new Request(`${BASE_URL}?default=1`, { method: 'GET' }))
    assert.equal(get2.status, 200)
    assert.deepEqual(new Uint8Array(await get2.arrayBuffer()), jpegV1)

    const notMod = await service.handleRequest(
      new Request(`${BASE_URL}?default=1`, { method: 'GET', headers: { 'If-None-Match': etag1 } }),
    )
    assert.equal(notMod.status, 304)
    assert.equal(diskReads, 1, 'Expected repeated GET/HEAD/304 to read default wallpaper from disk only once')

    // Updating the symlink target invalidates cache automatically via stat() size/mtimeMs
    const jpegV2 = makeJpeg(512)
    await writeFile(realFile, jpegV2)
    const get3 = await service.handleRequest(new Request(`${BASE_URL}?default=1`, { method: 'GET' }))
    assert.equal(get3.status, 200)
    assert.equal(get3.headers.get('etag'), `"${sha256Hex(jpegV2)}"`)
    assert.deepEqual(new Uint8Array(await get3.arrayBuffer()), jpegV2)
    assert.equal(diskReads, 2, 'Expected cache refresh after target file update')
  })

  it('limits concurrent buffered uploads (429 too_many_uploads when queue overflows) and streams custom GET responses', async () => {
    const runtimeDir = await makeTempRuntimeDir()
    const service = createWallpaperService({
      runtimeDir,
      maxConcurrentUploads: 1,
      maxQueuedUploads: 0,
    })

    // Hold the single upload slot open with a paused streaming body
    let releaseFirstChunk
    const firstUploadStream = new ReadableStream({
      start(controller) {
        controller.enqueue(makePng(16))
        releaseFirstChunk = () => {
          controller.enqueue(new Uint8Array(16))
          controller.close()
        }
      },
    })

    const firstReqPromise = service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: firstUploadStream,
        duplex: 'half',
      }),
    )

    // Yield microtasks so first request acquires the single slot and begins reading
    await new Promise((r) => setTimeout(r, 15))

    // Second concurrent upload exceeds maxConcurrentUploads=1 + maxQueuedUploads=0 -> 429
    const overflowRes = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: makeJpeg(32),
      }),
    )
    assert.equal(overflowRes.status, 429)
    assert.equal(overflowRes.headers.get('retry-after'), '1')
    const overflowJson = await overflowRes.json()
    assert.equal(overflowJson.ok, false)
    assert.equal(overflowJson.error, 'too_many_uploads')

    // Release first upload and verify it completes cleanly
    releaseFirstChunk()
    const firstRes = await firstReqPromise
    assert.equal(firstRes.status, 200)

    // Subsequent upload succeeds once the slot is released
    const pngAfter = makePng(128)
    const secondRes = await service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: pngAfter,
      }),
    )
    assert.equal(secondRes.status, 200)

    // Streaming GET returns exact bytes and handles externally modified file with streaming SHA-256 ETag
    const streamGet = await service.handleRequest(new Request(`${BASE_URL}?v=1`, { method: 'GET' }))
    assert.equal(streamGet.status, 200)
    assert.deepEqual(new Uint8Array(await streamGet.arrayBuffer()), pngAfter)

    const externallyModified = makePng(256)
    await writeFile(join(runtimeDir, 'wallpaper.png'), externallyModified)
    const modifiedGet = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(modifiedGet.status, 200)
    assert.equal(modifiedGet.headers.get('etag'), `"${sha256Hex(externallyModified)}"`)
    assert.equal(modifiedGet.headers.get('content-length'), String(externallyModified.byteLength))
    assert.deepEqual(new Uint8Array(await modifiedGet.arrayBuffer()), externallyModified)
  })
})
