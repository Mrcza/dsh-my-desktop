/**
 * Phase 3 regression tests for Host wallpaper service:
 * 1. `requestBody: 'streaming'` + real streaming bridge behavior.
 * 2. No `DELETE` method registration/handling; deletion via `POST ?action=delete` (and `&id=`).
 * 3. Default mutable data dir `$DSH_HOME/data/dsh-my-desktop` (fallback `~/.dsh/data/dsh-my-desktop`)
 *    with one-time copy migration from legacy `runtime/` keeping old files intact.
 * 4. Multi-file rollback on failure, best-effort post-commit cleanup (no 500 after commit),
 *    and startup cleanup of orphan/temp files.
 * 5. `AbortSignal` propagation across upload queue, RW lock, body streaming, and pre-commit check;
 *    `dispose()` aborts in-flight requests and rejects queued waiters.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, it } from 'node:test'
import { pathToFileURL } from 'node:url'
import {
  createWallpaperService,
  DEFAULT_WALLPAPER_FILENAME,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
} from '../src/host/wallpaper-service.ts'
import { DEEPSEEK_BALANCE_API_PATH, WALLPAPER_API_PATH } from '../src/shared/types.ts'

const BASE_URL = `http://127.0.0.1:3080${WALLPAPER_API_PATH}`

function makePng(extraBytes = 16, fillByte = 0x11) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const out = new Uint8Array(sig.length + extraBytes)
  out.set(sig, 0)
  for (let i = sig.length; i < out.length; i++) out[i] = (fillByte + i) & 0xff
  return out
}

function makeJpeg(extraBytes = 16, fillByte = 0x22) {
  const header = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00]
  const out = new Uint8Array(header.length + extraBytes)
  out.set(header, 0)
  for (let i = header.length; i < out.length - 2; i++) out[i] = (fillByte + i) & 0xff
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

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function createSchemasteryStub() {
  const makeNode = (kind, meta = {}, dict = undefined) => {
    const schema = (value) => (value === undefined ? meta.default : value)
    schema.kind = kind
    schema.meta = { ...meta }
    if (dict !== undefined) schema.dict = dict
    schema.default = (value) => makeNode(kind, { ...schema.meta, default: value }, dict)
    schema.volatile = () => makeNode(kind, { ...schema.meta, volatile: true }, dict)
    schema.description = (text) => makeNode(kind, { ...schema.meta, description: text }, dict)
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

async function makeTempDir(prefix = 'dsh-phase3-wp-') {
  const dir = await mkdtemp(join(tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('Phase 3: streaming route registration and POST ?action=delete protocol', () => {
  it('registers route with requestBody="streaming" and methods=["GET","HEAD","POST"] only', async () => {
    const stubKey = '__MY_DESKTOP_PHASE3_SCHEMASTERY__'
    globalThis[stubKey] = createSchemasteryStub()
    const hooks = registerHooks({
      resolve(specifier, context, nextResolve) {
        if (specifier === '@deepseek-ai/schemastery') {
          return { shortCircuit: true, url: 'my-desktop-phase3:schemastery' }
        }
        return nextResolve(specifier, context)
      },
      load(url, context, nextLoad) {
        if (url === 'my-desktop-phase3:schemastery') {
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
      const hostMod = await import(`../src/host/index.ts?phase3=${Date.now()}`)
      const registeredRoutes = []
      const cleanups = []
      const mockConnCtx = {
        connection: {
          fetch: {
            register(route) {
              registeredRoutes.push(route)
              return () => {}
            },
          },
        },
        effect(fn) {
          const disposer = fn()
          if (typeof disposer === 'function') cleanups.push(disposer)
          return () => disposer?.()
        },
      }
      hostMod.apply({
        inject(deps, cb) {
          if (Array.isArray(deps) && deps.includes('connection')) {
            cb(mockConnCtx)
          }
        },
        effect(fn) {
          const disposer = fn()
          if (typeof disposer === 'function') cleanups.push(disposer)
          return () => disposer?.()
        },
      })

      const wallpaperRoute = registeredRoutes.find((r) => r.path === WALLPAPER_API_PATH)
      assert.ok(wallpaperRoute, 'Expected wallpaper route to be registered')
      assert.equal(wallpaperRoute.requestBody, 'streaming')
      assert.deepEqual(wallpaperRoute.methods, ['GET', 'HEAD', 'POST'])

      const deepSeekRoute = registeredRoutes.find((r) => r.path === DEEPSEEK_BALANCE_API_PATH)
      assert.ok(deepSeekRoute, 'Expected deepseek balance route to be registered')
      assert.equal(deepSeekRoute.requestBody, 'buffered')
      assert.deepEqual(deepSeekRoute.methods, ['GET', 'POST'])

      for (const dispose of cleanups.reverse()) await dispose()
    } finally {
      hooks.deregister()
      delete globalThis[stubKey]
    }
  })

  it('rejects DELETE with 405 and supports POST ?action=delete (current & library item) over a real streaming HTTP bridge', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const service = createWallpaperService({ runtimeDir, maxBytes: 4096 })

    // Direct DELETE must return 405 with Allow: GET, HEAD, POST
    const delMethodRes = await service.handleRequest(new Request(BASE_URL, { method: 'DELETE' }))
    assert.equal(delMethodRes.status, 405)
    assert.equal(delMethodRes.headers.get('allow'), 'GET, HEAD, POST')

    // Real streaming HTTP bridge (chunked transfer, no Content-Length)
    const server = createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const method = (req.method ?? 'GET').toUpperCase()
      const headers = Object.fromEntries(
        Object.entries(req.headers).filter(([, value]) => typeof value === 'string'),
      )
      const streamingBody = method === 'POST'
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
      for await (const chunk of response.body) res.write(chunk)
      res.end()
      if (requestUnread) req.destroy()
    })

    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    try {
      const addr = server.address()
      assert.ok(addr && typeof addr === 'object')
      const url = `http://127.0.0.1:${addr.port}${WALLPAPER_API_PATH}`

      // Streamed chunked library upload
      const pngBytes = makePng(512)
      const chunkedStream = new ReadableStream({
        start(controller) {
          controller.enqueue(pngBytes.slice(0, 128))
          controller.enqueue(pngBytes.slice(128))
          controller.close()
        },
      })
      const upLib = await fetch(`${url}?library=1&name=streamed.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: chunkedStream,
        duplex: 'half',
      })
      assert.equal(upLib.status, 200)
      const libJson = await upLib.json()
      assert.equal(libJson.ok, true)
      assert.ok(libJson.id)

      // Delete library item via POST ?action=delete&id=<id>
      const delLib = await fetch(`${url}?action=delete&id=${encodeURIComponent(libJson.id)}`, {
        method: 'POST',
      })
      assert.equal(delLib.status, 200)
      const delLibJson = await delLib.json()
      assert.equal(delLibJson.ok, true)
      assert.equal(delLibJson.deletedId, libJson.id)
      assert.deepEqual(delLibJson.items, [])

      // Upload legacy active wallpaper then delete via POST ?action=delete
      const upLegacy = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: makeJpeg(256),
      })
      assert.equal(upLegacy.status, 200)

      const delLegacy = await fetch(`${url}?action=delete`, { method: 'POST' })
      assert.equal(delLegacy.status, 200)
      assert.deepEqual(await delLegacy.json(), { ok: true })

      const afterGet = await fetch(url)
      assert.equal(afterGet.status, 404)
    } finally {
      await new Promise((r) => server.close(r))
    }
  })

  it('client WallpaperControls uses POST ?action=delete instead of HTTP DELETE', async () => {
    const src = await readFile(
      new URL('../src/client/settings/WallpaperControls.tsx', import.meta.url),
      'utf8',
    )
    assert.equal(src.includes("method: 'DELETE'"), false, 'WallpaperControls must not call method: DELETE')
    assert.match(src, /action=delete/)
  })
})

describe('Phase 3: default mutable data dir and one-time copy migration', () => {
  it('resolves $DSH_HOME/data/dsh-my-desktop and falls back to ~/.dsh/data/dsh-my-desktop while keeping default image in assets/', () => {
    const customDshHome = resolve('/tmp/custom-dsh-home')
    const fakeUserHome = resolve('/tmp/fake-user-home')
    const pluginRoot = resolve('/opt/plugins/my-desktop')

    const withDshHome = resolveDefaultRuntimeDir({
      env: { DSH_HOME: '/tmp/custom-dsh-home' },
      homeDir: '/tmp/fake-user-home',
    })
    assert.equal(withDshHome, join(customDshHome, 'data', 'dsh-my-desktop'))

    const fallbackHome = resolveDefaultRuntimeDir({
      env: { DSH_HOME: '   ' },
      homeDir: '/tmp/fake-user-home',
    })
    assert.equal(fallbackHome, join(fakeUserHome, '.dsh', 'data', 'dsh-my-desktop'))

    assert.equal(
      resolveDefaultWallpaperPath(pathToFileURL(join(pluginRoot, 'dist', 'host.js')).href),
      join(pluginRoot, 'assets', DEFAULT_WALLPAPER_FILENAME),
    )
  })

  it('migrates legacy runtime/ data once by copying when target data dir is empty and preserves legacy files', async () => {
    const root = await makeTempDir()
    const legacyDir = join(root, 'legacy-runtime')
    const dataDir = join(root, 'dsh-data', 'dsh-my-desktop')
    await mkdir(legacyDir, { recursive: true })

    // Seed legacy runtime with both active wallpaper and a library item
    const legacyPng = makePng(64, 0x33)
    const libJpeg = makeJpeg(64, 0x44)
    const libId = 'wp-1234567890abcdef'
    await writeFile(join(legacyDir, 'wallpaper.png'), legacyPng)
    await writeFile(
      join(legacyDir, 'wallpaper.meta.json'),
      JSON.stringify({
        filename: 'wallpaper.png',
        mime: 'image/png',
        size: legacyPng.byteLength,
        updatedAt: '2026-12-19T00:00:00.000Z',
        sha256: sha256Hex(legacyPng),
      }),
    )
    await writeFile(join(legacyDir, `${libId}.jpg`), libJpeg)
    await writeFile(
      join(legacyDir, 'wallpapers.json'),
      JSON.stringify({
        version: 1,
        items: [
          {
            id: libId,
            filename: `${libId}.jpg`,
            name: 'Legacy Shot',
            mime: 'image/jpeg',
            size: libJpeg.byteLength,
            updatedAt: '2026-12-19T00:00:00.000Z',
            sha256: sha256Hex(libJpeg),
          },
        ],
      }),
    )

    const service = createWallpaperService({
      runtimeDir: dataDir,
      legacyRuntimeDir: legacyDir,
    })

    const activeRes = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(activeRes.status, 200)
    assert.deepEqual(new Uint8Array(await activeRes.arrayBuffer()), legacyPng)

    const listRes = await service.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(listRes.status, 200)
    const listJson = await listRes.json()
    assert.equal(listJson.items.length, 1)
    assert.equal(listJson.items[0].id, libId)

    // Legacy files must remain untouched as rollback backup
    const legacyFiles = (await readdir(legacyDir)).sort()
    assert.deepEqual(legacyFiles, [
      'wallpaper.meta.json',
      'wallpaper.png',
      'wallpapers.json',
      `${libId}.jpg`,
    ])

    // Subsequent service pointing to non-empty dataDir must NOT overwrite new data from legacyDir
    const newerPng = makePng(80, 0x77)
    const upRes = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: newerPng }),
    )
    assert.equal(upRes.status, 200)

    const service2 = createWallpaperService({
      runtimeDir: dataDir,
      legacyRuntimeDir: legacyDir,
    })
    const activeRes2 = await service2.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(activeRes2.status, 200)
    assert.deepEqual(new Uint8Array(await activeRes2.arrayBuffer()), newerPng)
  })
})

describe('Phase 3: multi-file rollback, best-effort cleanup, and startup orphan/temp cleanup', () => {
  it('rolls back newly written library image when writing wallpapers.json fails', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const service = createWallpaperService({
      runtimeDir,
      fsOps: {
        async rename(oldPath, newPath) {
          if (basename(newPath) === 'wallpapers.json') {
            throw Object.assign(new Error('disk full'), { code: 'ENOSPC' })
          }
          const { rename } = await import('node:fs/promises')
          return rename(oldPath, newPath)
        },
      },
    })

    const res = await service.handleRequest(
      new Request(`${BASE_URL}?library=1&name=fail.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: makePng(64),
      }),
    )
    assert.equal(res.status, 500)
    const files = await readdir(runtimeDir)
    assert.deepEqual(files, [], `Expected new image to be rolled back, found: ${files.join(', ')}`)
  })

  it('library delete updates manifest first (keeps image if manifest write fails) and ignores post-commit image unlink failures', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    let failManifestWrite = false
    let failImageRm = false

    const { rename: realRename, rm: realRm } = await import('node:fs/promises')
    const service = createWallpaperService({
      runtimeDir,
      fsOps: {
        async rename(oldPath, newPath) {
          if (failManifestWrite && basename(newPath) === 'wallpapers.json') {
            throw Object.assign(new Error('manifest io error'), { code: 'EIO' })
          }
          return realRename(oldPath, newPath)
        },
        async rm(targetPath, opts) {
          if (failImageRm && /^wp-[a-f0-9]+\./.test(basename(targetPath))) {
            throw Object.assign(new Error('busy file'), { code: 'EBUSY' })
          }
          return realRm(targetPath, opts)
        },
      },
    })

    const png = makePng(64)
    const up = await service.handleRequest(
      new Request(`${BASE_URL}?library=1&name=keep.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: png,
      }),
    )
    assert.equal(up.status, 200)
    const { id, filename } = await up.json()

    // 1. Fail manifest update -> returns 500 and image + manifest stay intact
    failManifestWrite = true
    const failedDel = await service.handleRequest(
      new Request(`${BASE_URL}?action=delete&id=${id}`, { method: 'POST' }),
    )
    assert.equal(failedDel.status, 500)
    failManifestWrite = false

    const stillReadable = await service.handleRequest(
      new Request(`${BASE_URL}?id=${id}`, { method: 'GET' }),
    )
    assert.equal(stillReadable.status, 200)
    assert.deepEqual(new Uint8Array(await stillReadable.arrayBuffer()), png)

    // 2. Manifest succeeds, post-commit image rm fails -> must still return 200 (never 500)
    failImageRm = true
    const okDel = await service.handleRequest(
      new Request(`${BASE_URL}?action=delete&id=${id}`, { method: 'POST' }),
    )
    assert.equal(okDel.status, 200)
    const okDelJson = await okDel.json()
    assert.equal(okDelJson.ok, true)
    assert.deepEqual(okDelJson.items, [])
    assert.ok((await readdir(runtimeDir)).includes(filename))
  })

  it('rolls back active wallpaper replacement on meta write failure and ignores post-commit stale cleanup errors', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    let failMetaRename = false
    let failStaleRm = false

    const { rename: realRename, rm: realRm } = await import('node:fs/promises')
    const service = createWallpaperService({
      runtimeDir,
      fsOps: {
        async rename(oldPath, newPath) {
          if (failMetaRename && basename(newPath) === 'wallpaper.meta.json') {
            throw Object.assign(new Error('meta write failed'), { code: 'EIO' })
          }
          return realRename(oldPath, newPath)
        },
        async rm(targetPath, opts) {
          if (failStaleRm && basename(targetPath) === 'wallpaper.png') {
            throw Object.assign(new Error('unlink busy'), { code: 'EBUSY' })
          }
          return realRm(targetPath, opts)
        },
      },
    })

    // Seed original PNG
    const origPng = makePng(64, 0xaa)
    assert.equal(
      (await service.handleRequest(
        new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: origPng }),
      )).status,
      200,
    )

    // 1. Same-extension replacement fails writing meta -> original PNG must be restored
    failMetaRename = true
    const sameExtFail = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: makePng(96, 0xbb) }),
    )
    assert.equal(sameExtFail.status, 500)

    const afterSameExtFail = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(afterSameExtFail.status, 200)
    assert.deepEqual(new Uint8Array(await afterSameExtFail.arrayBuffer()), origPng)

    // 2. Cross-extension replacement (PNG -> JPEG) fails writing meta -> new JPEG deleted, original PNG intact
    const crossExtFail = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: makeJpeg(64, 0xcc) }),
    )
    assert.equal(crossExtFail.status, 500)
    const filesAfterCrossFail = (await readdir(runtimeDir)).sort()
    assert.deepEqual(filesAfterCrossFail, ['wallpaper.meta.json', 'wallpaper.png'])
    failMetaRename = false

    // 3. Successful cross-extension replacement with post-commit stale rm error -> still returns 200
    failStaleRm = true
    const newJpeg = makeJpeg(72, 0xdd)
    const okReplace = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: newJpeg }),
    )
    assert.equal(okReplace.status, 200)
    const activeAfter = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(activeAfter.status, 200)
    assert.deepEqual(new Uint8Array(await activeAfter.arrayBuffer()), newJpeg)
  })

  it('cleans up orphan wallpaper images and temp files on startup while preserving valid data and unrelated files', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    await mkdir(runtimeDir, { recursive: true })

    const activePng = makePng(48, 0x10)
    const libId = 'wp-abcdef1234567890'
    const libJpeg = makeJpeg(48, 0x20)

    await writeFile(join(runtimeDir, 'wallpaper.png'), activePng)
    await writeFile(
      join(runtimeDir, 'wallpaper.meta.json'),
      JSON.stringify({
        filename: 'wallpaper.png',
        mime: 'image/png',
        size: activePng.byteLength,
        updatedAt: '2026-12-19T00:00:00.000Z',
        sha256: sha256Hex(activePng),
      }),
    )
    await writeFile(join(runtimeDir, `${libId}.jpg`), libJpeg)
    await writeFile(
      join(runtimeDir, 'wallpapers.json'),
      JSON.stringify({
        version: 1,
        items: [
          {
            id: libId,
            filename: `${libId}.jpg`,
            name: 'Valid',
            mime: 'image/jpeg',
            size: libJpeg.byteLength,
            updatedAt: '2026-12-19T00:00:00.000Z',
            sha256: sha256Hex(libJpeg),
          },
        ],
      }),
    )

    // Plant orphans & temp files + an unrelated file
    await writeFile(join(runtimeDir, 'wallpaper.jpg'), makeJpeg(32))
    await writeFile(join(runtimeDir, 'wp-000000000000dead.webp'), makeWebp(32))
    await writeFile(join(runtimeDir, 'wallpaper.png.tmp.999.abcdef'), makePng(16))
    await writeFile(join(runtimeDir, 'wallpapers.json.tmp.999.123456'), '{}')
    await writeFile(join(runtimeDir, 'keep-me.txt'), 'preserve')

    const service = createWallpaperService({ runtimeDir })
    const res = await service.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(res.status, 200)

    const remaining = (await readdir(runtimeDir)).sort()
    assert.deepEqual(remaining, [
      'keep-me.txt',
      'wallpaper.meta.json',
      'wallpaper.png',
      'wallpapers.json',
      `${libId}.jpg`,
    ])
  })
})

describe('Phase 3: AbortSignal propagation and dispose() cancellation', () => {
  it('aborts an in-flight stalled body stream immediately when request.signal aborts', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const service = createWallpaperService({ runtimeDir })

    const ac = new AbortController()
    const stalledStream = new ReadableStream({
      start(controller) {
        controller.enqueue(makePng(8))
        // Never closes on its own
      },
    })

    const reqPromise = service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: stalledStream,
        duplex: 'half',
        signal: ac.signal,
      }),
    )

    await new Promise((r) => setTimeout(r, 20))
    ac.abort()

    const res = await Promise.race([
      reqPromise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Stalled stream did not abort promptly')), 500)),
    ])
    assert.equal(res.status, 499)
  })

  it('aborts in-flight uploads and rejects queued upload/lock waiters when dispose() is called', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const service = createWallpaperService({
      runtimeDir,
      maxConcurrentUploads: 1,
      maxQueuedUploads: 4,
    })

    const stalledStream = new ReadableStream({
      start(controller) {
        controller.enqueue(makePng(8))
      },
    })

    const inFlight = service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: stalledStream,
        duplex: 'half',
      }),
    )

    await new Promise((r) => setTimeout(r, 15))

    const queuedUpload = service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg' },
        body: makeJpeg(32),
      }),
    )

    await new Promise((r) => setTimeout(r, 15))
    service.dispose()

    const [res1, res2] = await Promise.race([
      Promise.all([inFlight, queuedUpload]),
      new Promise((_, reject) => setTimeout(() => reject(new Error('dispose() did not cancel in-flight/queued uploads')), 500)),
    ])
    assert.equal(res1.status, 503)
    assert.equal(res2.status, 503)
  })

  it('aborts a request waiting on the RW lock when its signal aborts without deadlocking subsequent requests', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')

    let releaseWriteGate
    const writeGate = new Promise((r) => {
      releaseWriteGate = r
    })
    let writeEntered
    const writeEnteredPromise = new Promise((r) => {
      writeEntered = r
    })

    const { writeFile: realWriteFile } = await import('node:fs/promises')
    let holdOnce = true
    const service = createWallpaperService({
      runtimeDir,
      fsOps: {
        async writeFile(path, data, opts) {
          if (holdOnce && basename(path).startsWith('wallpaper.png.tmp.')) {
            holdOnce = false
            writeEntered()
            await writeGate
          }
          return realWriteFile(path, data, opts)
        },
      },
    })

    const firstWrite = service.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: makePng(32),
      }),
    )

    await writeEnteredPromise

    const ac = new AbortController()
    const waitingRead = service.handleRequest(
      new Request(BASE_URL, { method: 'GET', signal: ac.signal }),
    )
    await new Promise((r) => setTimeout(r, 15))
    ac.abort()

    const abortedReadRes = await Promise.race([
      waitingRead,
      new Promise((_, reject) => setTimeout(() => reject(new Error('RW lock waiter did not abort')), 500)),
    ])
    assert.equal(abortedReadRes.status, 499)

    releaseWriteGate()
    assert.equal((await firstWrite).status, 200)

    // Subsequent GET succeeds cleanly (no lock leak)
    const healthyGet = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(healthyGet.status, 200)
  })
})

describe('Phase 2 review-followup: data safety, crash recovery, migration marker, HEAD list, ETag & delete reconciliation', () => {
  it('P1-4: preserves wallpaper images when wallpaper.meta.json or wallpapers.json is truncated, invalid JSON, or has invalid entries', async () => {
    // 1. Truncated / invalid wallpaper.meta.json must not delete wallpaper.png
    const root1 = await makeTempDir()
    const runtime1 = join(root1, 'data')
    await mkdir(runtime1, { recursive: true })
    const png = makePng(64, 0x51)
    await writeFile(join(runtime1, 'wallpaper.png'), png)
    await writeFile(join(runtime1, 'wallpaper.meta.json'), '{"filename":"wallpaper.png"') // truncated JSON
    await writeFile(join(runtime1, 'wallpaper.png.tmp.backup.123.deadbeef'), makePng(64, 0x52))

    const svc1 = createWallpaperService({ runtimeDir: runtime1 })
    const listRes1 = await svc1.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(listRes1.status, 200)
    const files1 = (await readdir(runtime1)).sort()
    assert.ok(files1.includes('wallpaper.png'), 'wallpaper.png must survive invalid meta')
    assert.ok(files1.includes('wallpaper.meta.json'), 'corrupted meta must be preserved for diagnostics')
    assert.ok(files1.includes('wallpaper.png.tmp.backup.123.deadbeef'), 'backup must be preserved when meta is invalid')

    // 2. Invalid wallpapers.json must not delete wp-*.jpg
    const root2 = await makeTempDir()
    const runtime2 = join(root2, 'data')
    await mkdir(runtime2, { recursive: true })
    const idA = 'wp-1111111111111111'
    const idB = 'wp-2222222222222222'
    await writeFile(join(runtime2, `${idA}.jpg`), makeJpeg(48, 0x61))
    await writeFile(join(runtime2, 'wallpapers.json'), '{not-valid-json')

    const svc2 = createWallpaperService({ runtimeDir: runtime2 })
    assert.equal((await svc2.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))).status, 200)
    const files2 = (await readdir(runtime2)).sort()
    assert.ok(files2.includes(`${idA}.jpg`), 'wp-*.jpg must survive corrupted wallpapers.json')

    // 3. Partially corrupted wallpapers.json (dropped invalid entry) must not delete any wp-*.ext
    const root3 = await makeTempDir()
    const runtime3 = join(root3, 'data')
    await mkdir(runtime3, { recursive: true })
    const jpegA = makeJpeg(48, 0x71)
    await writeFile(join(runtime3, `${idA}.jpg`), jpegA)
    await writeFile(join(runtime3, `${idB}.png`), makePng(48, 0x72))
    await writeFile(
      join(runtime3, 'wallpapers.json'),
      JSON.stringify({
        version: 1,
        items: [
          {
            id: idA,
            filename: `${idA}.jpg`,
            name: 'Valid',
            mime: 'image/jpeg',
            size: jpegA.byteLength,
            updatedAt: '2026-12-21T00:00:00.000Z',
            sha256: sha256Hex(jpegA),
          },
          {
            id: idB,
            filename: `${idB}.png`,
            name: 'Corrupt Entry',
            mime: 'image/png',
            size: -1, // invalid -> dropped
            updatedAt: '2026-12-21T00:00:00.000Z',
            sha256: 'not-a-sha',
          },
        ],
      }),
    )

    const svc3 = createWallpaperService({ runtimeDir: runtime3 })
    assert.equal((await svc3.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))).status, 200)
    const files3 = (await readdir(runtime3)).sort()
    assert.ok(files3.includes(`${idA}.jpg`))
    assert.ok(files3.includes(`${idB}.png`), 'image for dropped invalid entry must not be swept')
  })

  it('P1-5: protects .tmp.backup.* during startup and auto-recovers old wallpaper after rename crash', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    await mkdir(runtimeDir, { recursive: true })

    // Simulate crash right after old wallpaper.png was moved to .tmp.backup.* and before commit completed
    const oldPng = makePng(96, 0x81)
    await writeFile(join(runtimeDir, 'wallpaper.png.tmp.backup.4242.abcdef123456'), oldPng)
    await writeFile(
      join(runtimeDir, 'wallpaper.meta.json'),
      JSON.stringify({
        filename: 'wallpaper.png',
        mime: 'image/png',
        size: oldPng.byteLength,
        updatedAt: '2026-12-21T00:00:00.000Z',
        sha256: sha256Hex(oldPng),
      }),
    )
    // Also plant a normal abandoned temp file to verify non-backup temps are still cleaned
    await writeFile(join(runtimeDir, 'wallpaper.png.tmp.4242.999999999999'), makePng(12))

    const service = createWallpaperService({ runtimeDir })
    const getRes = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(getRes.status, 200)
    assert.deepEqual(new Uint8Array(await getRes.arrayBuffer()), oldPng)

    const files = (await readdir(runtimeDir)).sort()
    assert.deepEqual(files, ['wallpaper.meta.json', 'wallpaper.png'])
  })

  it('P2-2: persists migration marker so deleting all wallpapers and restarting never resurrects legacy runtime/ files', async () => {
    const root = await makeTempDir()
    const legacyDir = join(root, 'legacy-runtime')
    const dataDir = join(root, 'data')
    await mkdir(legacyDir, { recursive: true })

    const legacyPng = makePng(64, 0x91)
    await writeFile(join(legacyDir, 'wallpaper.png'), legacyPng)
    await writeFile(
      join(legacyDir, 'wallpaper.meta.json'),
      JSON.stringify({
        filename: 'wallpaper.png',
        mime: 'image/png',
        size: legacyPng.byteLength,
        updatedAt: '2026-12-21T00:00:00.000Z',
        sha256: sha256Hex(legacyPng),
      }),
    )

    // 1. First startup migrates once and writes .legacy-migration-v1
    const svc1 = createWallpaperService({ runtimeDir: dataDir, legacyRuntimeDir: legacyDir })
    assert.equal((await svc1.handleRequest(new Request(BASE_URL, { method: 'GET' }))).status, 200)
    assert.ok((await readdir(dataDir)).includes('.legacy-migration-v1'))

    // 2. Delete all wallpapers -> marker must remain
    const delRes = await svc1.handleRequest(new Request(`${BASE_URL}?action=delete`, { method: 'POST' }))
    assert.equal(delRes.status, 200)
    assert.deepEqual(await readdir(dataDir), ['.legacy-migration-v1'])

    // 3. Restart service pointing to same legacyDir -> must NOT resurrect legacyPng
    const svc2 = createWallpaperService({ runtimeDir: dataDir, legacyRuntimeDir: legacyDir })
    const afterRestart = await svc2.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(afterRestart.status, 404)
  })

  it('P3-1: HEAD ?list=1 returns 200 with JSON headers and empty body even when no wallpapers exist', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const service = createWallpaperService({ runtimeDir })

    const headRes = await service.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'HEAD' }))
    assert.equal(headRes.status, 200)
    assert.equal(headRes.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.ok(Number(headRes.headers.get('content-length')) > 0)
    assert.equal(await headRes.text(), '')
  })

  it('P3-2: external same-size replacement of wallpaper does not return 304 for stale ETag', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const service = createWallpaperService({ runtimeDir })

    const pngV1 = makePng(128, 0x11)
    const upRes = await service.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: pngV1 }),
    )
    assert.equal(upRes.status, 200)
    const get1 = await service.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(get1.status, 200)
    const etagV1 = get1.headers.get('etag')
    assert.equal(etagV1, `"${sha256Hex(pngV1)}"`)

    // Overwrite externally with DIFFERENT bytes of the EXACT SAME byte length
    const pngV2 = makePng(128, 0xaa)
    assert.equal(pngV2.byteLength, pngV1.byteLength)
    await new Promise((r) => setTimeout(r, 15))
    await writeFile(join(runtimeDir, 'wallpaper.png'), pngV2)

    const conditionalGet = await service.handleRequest(
      new Request(BASE_URL, { method: 'GET', headers: { 'If-None-Match': etagV1 } }),
    )
    assert.equal(conditionalGet.status, 200)
    assert.equal(conditionalGet.headers.get('etag'), `"${sha256Hex(pngV2)}"`)
    assert.notEqual(conditionalGet.headers.get('etag'), etagV1)
    assert.deepEqual(new Uint8Array(await conditionalGet.arrayBuffer()), pngV2)
  })

  it('P2-12: client WallpaperControls prefers Host-authoritative items from delete response and falls back to refreshLibrary', async () => {
    const src = await readFile(
      new URL('../src/client/settings/WallpaperControls.tsx', import.meta.url),
      'utf8',
    )
    assert.match(src, /parseDeleteResponse\(rawText\)/)
    assert.match(src, /await refreshLibrary\(\)/)
  })
})

describe('Phase 4: P1-1 non-destructive corrupt manifest recovery and P2-2 cache/abort/retry hardening', () => {
  it('P1-1a: recovers valid wp-*.png on library upload after corrupted wallpapers.json, writes forensic backup, and survives restart', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    await mkdir(runtimeDir, { recursive: true })

    const existingId = 'wp-1111222233334444'
    const existingPng = makePng(72, 0x31)
    await writeFile(join(runtimeDir, `${existingId}.png`), existingPng)
    await writeFile(join(runtimeDir, 'wallpapers.json'), '{corrupt-manifest')

    const svc1 = createWallpaperService({ runtimeDir, maxLibraryItems: 4 })
    const newPng = makePng(64, 0x42)
    const upRes = await svc1.handleRequest(
      new Request(`${BASE_URL}?library=1&name=new.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: newPng,
      }),
    )
    assert.equal(upRes.status, 200)
    const upJson = await upRes.json()
    assert.equal(upJson.ok, true)
    assert.equal(upJson.items.length, 2)
    assert.ok(upJson.items.some((item) => item.id === existingId))
    assert.ok(upJson.items.some((item) => item.id === upJson.id))

    const filesBeforeRestart = await readdir(runtimeDir)
    const backupName = filesBeforeRestart.find((name) => name.startsWith('wallpapers.json.corrupt.'))
    assert.ok(backupName, 'Expected forensic wallpapers.json.corrupt.* backup file')
    assert.equal(await readFile(join(runtimeDir, backupName), 'utf8'), '{corrupt-manifest')

    // Restart with a fresh service instance so startup orphan/temp sweep runs against the rewritten manifest
    const svc2 = createWallpaperService({ runtimeDir, maxLibraryItems: 4 })
    const listRes = await svc2.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(listRes.status, 200)
    const listJson = await listRes.json()
    assert.equal(listJson.items.length, 2)
    assert.ok(listJson.items.some((item) => item.id === existingId))
    assert.ok(listJson.items.some((item) => item.id === upJson.id))

    const filesAfterRestart = await readdir(runtimeDir)
    assert.ok(filesAfterRestart.includes(`${existingId}.png`), 'Original wp-*.png must survive restart')
    assert.ok(filesAfterRestart.includes(backupName), 'Corrupt backup must not be deleted by startup sweep')

    const origGet = await svc2.handleRequest(new Request(`${BASE_URL}?id=${existingId}`, { method: 'GET' }))
    assert.equal(origGet.status, 200)
    assert.deepEqual(new Uint8Array(await origGet.arrayBuffer()), existingPng)
  })

  it('P1-1b: enforces maxLibraryItems against recovered items when wallpapers.json is corrupt', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    await mkdir(runtimeDir, { recursive: true })

    await writeFile(join(runtimeDir, 'wp-aaaa1111bbbb2222.png'), makePng(48, 0x11))
    await writeFile(join(runtimeDir, 'wp-cccc3333dddd4444.jpg'), makeJpeg(48, 0x22))
    await writeFile(join(runtimeDir, 'wallpapers.json'), 'not json at all')

    const svc = createWallpaperService({ runtimeDir, maxLibraryItems: 2 })
    const res = await svc.handleRequest(
      new Request(`${BASE_URL}?library=1&name=overflow.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: makePng(32, 0x33),
      }),
    )
    assert.equal(res.status, 409)
    const files = await readdir(runtimeDir)
    assert.ok(files.includes('wp-aaaa1111bbbb2222.png'))
    assert.ok(files.includes('wp-cccc3333dddd4444.jpg'))
    assert.equal(await readFile(join(runtimeDir, 'wallpapers.json'), 'utf8'), 'not json at all')
    assert.equal(files.some((name) => name.startsWith('wallpapers.json.corrupt.')), false)
  })

  it('P1-1c: recovers valid wp-*.png on POST ?action=delete&id=<other-id> after corrupted wallpapers.json and survives restart', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    await mkdir(runtimeDir, { recursive: true })

    const keepId = 'wp-5555666677778888'
    const otherId = 'wp-9999aaaabbbbcccc'
    const keepPng = makePng(64, 0x55)
    await writeFile(join(runtimeDir, `${keepId}.png`), keepPng)
    await writeFile(join(runtimeDir, 'wallpapers.json'), '{"items": broken')

    const svc1 = createWallpaperService({ runtimeDir })
    const delRes = await svc1.handleRequest(
      new Request(`${BASE_URL}?action=delete&id=${otherId}`, { method: 'POST' }),
    )
    assert.equal(delRes.status, 200)
    const delJson = await delRes.json()
    assert.equal(delJson.ok, true)
    assert.equal(delJson.items.length, 1)
    assert.equal(delJson.items[0].id, keepId)

    const filesBeforeRestart = await readdir(runtimeDir)
    const backupName = filesBeforeRestart.find((name) => name.startsWith('wallpapers.json.corrupt.'))
    assert.ok(backupName, 'Expected forensic wallpapers.json.corrupt.* backup file')

    // Restart with a fresh service instance to run startup sweep
    const svc2 = createWallpaperService({ runtimeDir })
    const listRes = await svc2.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(listRes.status, 200)
    const listJson = await listRes.json()
    assert.equal(listJson.items.length, 1)
    assert.equal(listJson.items[0].id, keepId)

    const filesAfterRestart = await readdir(runtimeDir)
    assert.ok(filesAfterRestart.includes(`${keepId}.png`), 'Original wp-*.png must survive delete + restart')
    assert.ok(filesAfterRestart.includes(backupName), 'Corrupt backup must survive restart')
  })

  it('P1-1d: preserves custom metadata from partial manifest while recovering dropped entry image', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    await mkdir(runtimeDir, { recursive: true })

    const validId = 'wp-1234abcd5678ef90'
    const droppedId = 'wp-fedcba9876543210'
    const validJpeg = makeJpeg(56, 0x61)
    const droppedPng = makePng(56, 0x62)
    await writeFile(join(runtimeDir, `${validId}.jpg`), validJpeg)
    await writeFile(join(runtimeDir, `${droppedId}.png`), droppedPng)
    await writeFile(
      join(runtimeDir, 'wallpapers.json'),
      JSON.stringify({
        version: 1,
        items: [
          {
            id: validId,
            filename: `${validId}.jpg`,
            name: 'My Custom Name',
            mime: 'image/jpeg',
            size: validJpeg.byteLength,
            updatedAt: '2026-12-20T00:00:00.000Z',
            sha256: sha256Hex(validJpeg),
          },
          {
            id: droppedId,
            filename: `${droppedId}.png`,
            name: 'Broken Entry',
            mime: 'image/png',
            size: -5,
            updatedAt: '2026-12-20T00:00:00.000Z',
            sha256: 'bad',
          },
        ],
      }),
    )

    const svc1 = createWallpaperService({ runtimeDir })
    const delRes = await svc1.handleRequest(
      new Request(`${BASE_URL}?action=delete&id=wp-0000000000000000`, { method: 'POST' }),
    )
    assert.equal(delRes.status, 200)
    const delJson = await delRes.json()
    assert.equal(delJson.items.length, 2)
    assert.equal(delJson.items.find((i) => i.id === validId)?.name, 'My Custom Name')
    assert.ok(delJson.items.find((i) => i.id === droppedId))

    const svc2 = createWallpaperService({ runtimeDir })
    const listRes = await svc2.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    const listJson = await listRes.json()
    assert.equal(listJson.items.length, 2)
    assert.ok((await readdir(runtimeDir)).includes(`${droppedId}.png`))
    assert.ok((await readdir(runtimeDir)).some((name) => name.startsWith('wallpapers.json.corrupt.')))
  })

  it('P2-2a: handlePost cancels request.body when aborted before dispatch or during init', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')

    // Case 1: already aborted before handlePost runs
    let cancelled1 = false
    const stream1 = new ReadableStream({
      start(controller) {
        controller.enqueue(makePng(8))
      },
      cancel() {
        cancelled1 = true
      },
    })
    const ac1 = new AbortController()
    ac1.abort()

    const svc1 = createWallpaperService({ runtimeDir })
    const res1 = await svc1.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: stream1,
        duplex: 'half',
        signal: ac1.signal,
      }),
    )
    assert.equal(res1.status, 499)
    assert.equal(cancelled1, true, 'Pre-aborted request body must be cancelled')

    // Case 2: aborted while ensureInitialized() is still awaiting startup write lock
    const root2 = await makeTempDir()
    const runtimeDir2 = join(root2, 'data')
    let releaseInit
    const initGate = new Promise((r) => {
      releaseInit = r
    })
    let initEntered
    const initEnteredPromise = new Promise((r) => {
      initEntered = r
    })
    const { readdir: realReaddir } = await import('node:fs/promises')
    let blockFirstReaddir = true
    const svc2 = createWallpaperService({
      runtimeDir: runtimeDir2,
      fsOps: {
        async readdir(path) {
          if (blockFirstReaddir) {
            blockFirstReaddir = false
            initEntered()
            await initGate
          }
          return realReaddir(path)
        },
      },
    })
    await initEnteredPromise

    let cancelled2 = false
    const stream2 = new ReadableStream({
      start(controller) {
        controller.enqueue(makePng(8))
      },
      cancel() {
        cancelled2 = true
      },
    })
    const ac2 = new AbortController()
    const reqPromise2 = svc2.handleRequest(
      new Request(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: stream2,
        duplex: 'half',
        signal: ac2.signal,
      }),
    )
    await new Promise((r) => setTimeout(r, 15))
    ac2.abort()
    const res2 = await reqPromise2
    releaseInit()
    assert.equal(res2.status, 499)
    assert.equal(cancelled2, true, 'Request body aborted during ensureInitialized must be cancelled')
  })

  it('P2-2b: warms imageEtagCache on upload (avoiding cold-GET disk re-read) and clears caches on dispose()', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const defaultPath = join(root, 'default.png')
    await writeFile(defaultPath, makePng(32, 0x77))

    const { lstat: realLstat } = await import('node:fs/promises')
    let frozenStat = null
    let freezeTargetStat = false
    const makeStatFsOps = () => ({
      async lstat(targetPath) {
        if (freezeTargetStat && basename(targetPath) === 'wallpaper.png' && frozenStat !== null) {
          return frozenStat
        }
        return realLstat(targetPath)
      },
    })

    const svc = createWallpaperService({
      runtimeDir,
      defaultWallpaperPath: defaultPath,
      fsOps: makeStatFsOps(),
    })
    const png = makePng(128, 0x88)
    const expectedEtag = `"${sha256Hex(png)}"`

    const upRes = await svc.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: png }),
    )
    assert.equal(upRes.status, 200)

    const targetPath = join(runtimeDir, 'wallpaper.png')
    const backupPath = `${targetPath}.bak`
    // Capture stat before swapping file with a directory so a warmed ETag cache
    // hits via frozenStat without invoking createReadStream, while a cold instance
    // hits EISDIR (mapped to 404 by wallpaper-service.ts) across Windows, macOS, and Linux.
    frozenStat = await realLstat(targetPath)
    freezeTargetStat = true
    await rename(targetPath, backupPath)
    await mkdir(targetPath)
    try {
      const warmHead = await svc.handleRequest(new Request(BASE_URL, { method: 'HEAD' }))
      assert.equal(warmHead.status, 200)
      assert.equal(warmHead.headers.get('etag'), expectedEtag)

      const warmNotModified = await svc.handleRequest(
        new Request(BASE_URL, { method: 'GET', headers: { 'If-None-Match': expectedEtag } }),
      )
      assert.equal(warmNotModified.status, 304)
      assert.equal(warmNotModified.headers.get('etag'), expectedEtag)

      // Cold service has an empty cache, proving HEAD actually needed the warmed cache entry above.
      const coldSvc = createWallpaperService({ runtimeDir, fsOps: makeStatFsOps() })
      const coldHead = await coldSvc.handleRequest(new Request(BASE_URL, { method: 'HEAD' }))
      assert.equal(coldHead.status, 404)
      coldSvc.dispose()
    } finally {
      freezeTargetStat = false
      await rm(targetPath, { recursive: true, force: true })
      await rename(backupPath, targetPath)
    }

    // Verify ctimeMs change invalidated cache cleanly and a normal GET still succeeds once readable.
    const readableGet = await svc.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(readableGet.status, 200)
    assert.equal(readableGet.headers.get('etag'), expectedEtag)

    // Prime default wallpaper cache, then dispose and verify service returns 503 cleanly.
    const defaultGet = await svc.handleRequest(new Request(`${BASE_URL}?default=1`, { method: 'GET' }))
    assert.equal(defaultGet.status, 200)

    svc.dispose()
    const afterDispose = await svc.handleRequest(new Request(`${BASE_URL}?default=1`, { method: 'GET' }))
    assert.equal(afterDispose.status, 503)
  })

  it('P2-2c: retries transient EBUSY/EPERM on same-extension legacy wallpaper backup rename', async () => {
    const root = await makeTempDir()
    const runtimeDir = join(root, 'data')
    const { rename: realRename } = await import('node:fs/promises')
    let transientFailures = 2

    const svc = createWallpaperService({
      runtimeDir,
      fsOps: {
        async rename(oldPath, newPath) {
          if (transientFailures > 0 && basename(newPath).startsWith('wallpaper.png.tmp.backup.')) {
            transientFailures -= 1
            throw Object.assign(new Error('resource busy'), { code: 'EBUSY' })
          }
          return realRename(oldPath, newPath)
        },
      },
    })

    const v1 = makePng(48, 0x12)
    const v2 = makePng(52, 0x34)
    assert.equal(
      (await svc.handleRequest(new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: v1 }))).status,
      200,
    )
    const replaceRes = await svc.handleRequest(
      new Request(BASE_URL, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: v2 }),
    )
    assert.equal(replaceRes.status, 200)
    assert.equal(transientFailures, 0)

    const getRes = await svc.handleRequest(new Request(BASE_URL, { method: 'GET' }))
    assert.equal(getRes.status, 200)
    assert.deepEqual(new Uint8Array(await getRes.arrayBuffer()), v2)
  })
})
