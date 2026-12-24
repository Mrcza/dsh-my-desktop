/**
 * Unit & integration tests for bundled curated wallpapers
 * (`default` FiatCar, `builtin-whale-chan`, and `builtin-liang-wufeng`).
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import {
  BUILTIN_LIANG_WALLPAPER_ID,
  BUILTIN_WALLPAPER_IDS,
  BUILTIN_WHALE_WALLPAPER_ID,
  DEFAULT_WALLPAPER_ID,
  WALLPAPER_API_PATH,
  buildWallpaperUrl,
  isBuiltinWallpaperId,
  sanitizeWallpaperId,
} from '../src/shared/index.ts'
import {
  BUILTIN_WALLPAPER_FILENAMES,
  createWallpaperService,
  resolveBuiltinWallpaperPaths,
} from '../src/host/wallpaper-service.ts'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const BASE_URL = `http://127.0.0.1:3080${WALLPAPER_API_PATH}`

test('all 3 curated wallpaper assets exist in assets/ with valid JPEG signatures', () => {
  const expectedFiles = [
    BUILTIN_WALLPAPER_FILENAMES[DEFAULT_WALLPAPER_ID],
    BUILTIN_WALLPAPER_FILENAMES[BUILTIN_WHALE_WALLPAPER_ID],
    BUILTIN_WALLPAPER_FILENAMES[BUILTIN_LIANG_WALLPAPER_ID],
  ]
  for (const name of expectedFiles) {
    const filePath = join(ROOT, 'assets', name)
    assert.ok(existsSync(filePath), `Missing bundled asset: ${name}`)
    const buf = readFileSync(filePath)
    assert.ok(buf.byteLength > 10_000, `Asset ${name} unexpectedly small`)
    // JPEG SOI marker: FF D8 FF
    assert.equal(buf[0], 0xff)
    assert.equal(buf[1], 0xd8)
    assert.equal(buf[2], 0xff)
  }
})

test('isBuiltinWallpaperId, sanitizeWallpaperId, and buildWallpaperUrl handle curated and malicious IDs', () => {
  assert.deepEqual(BUILTIN_WALLPAPER_IDS, [
    'default',
    'builtin-whale-chan',
    'builtin-liang-wufeng',
  ])
  for (const id of BUILTIN_WALLPAPER_IDS) {
    assert.equal(isBuiltinWallpaperId(id), true)
    assert.equal(sanitizeWallpaperId(id), id)
  }
  assert.equal(isBuiltinWallpaperId('wp-0123456789abcdef'), false)
  assert.equal(sanitizeWallpaperId('wp-0123456789abcdef'), 'wp-0123456789abcdef')

  assert.equal(buildWallpaperUrl(0, WALLPAPER_API_PATH, DEFAULT_WALLPAPER_ID), `${WALLPAPER_API_PATH}?default=1`)
  assert.equal(
    buildWallpaperUrl(0, WALLPAPER_API_PATH, BUILTIN_WHALE_WALLPAPER_ID),
    `${WALLPAPER_API_PATH}?builtin=builtin-whale-chan`,
  )
  assert.equal(
    buildWallpaperUrl(0, WALLPAPER_API_PATH, BUILTIN_LIANG_WALLPAPER_ID),
    `${WALLPAPER_API_PATH}?builtin=builtin-liang-wufeng`,
  )

  for (const bad of ['../bad', 'builtin-../x', 'builtin-unknown', '']) {
    assert.equal(isBuiltinWallpaperId(bad), false)
    assert.equal(sanitizeWallpaperId(bad), null)
    assert.equal(buildWallpaperUrl(0, WALLPAPER_API_PATH, bad), WALLPAPER_API_PATH)
  }
})

test('createWallpaperService serves GET, HEAD, 304 ETag, and rejects invalid ?builtin= IDs', async () => {
  const runtimeDir = await mkdtemp(join(tmpdir(), 'dsh-builtin-wp-'))
  try {
    const paths = resolveBuiltinWallpaperPaths()
    const svc = createWallpaperService({
      runtimeDir,
      defaultWallpaperPath: paths[DEFAULT_WALLPAPER_ID],
      builtinWallpaperPaths: paths,
    })

    for (const id of [BUILTIN_WHALE_WALLPAPER_ID, BUILTIN_LIANG_WALLPAPER_ID]) {
      const url = `${BASE_URL}?builtin=${encodeURIComponent(id)}`
      const getRes = await svc.handleRequest(new Request(url, { method: 'GET' }))
      assert.equal(getRes.status, 200)
      assert.equal(getRes.headers.get('content-type'), 'image/jpeg')
      assert.equal(getRes.headers.get('x-my-desktop-wallpaper-source'), 'builtin')
      const etag = getRes.headers.get('etag')
      assert.ok(etag)
      const body = new Uint8Array(await getRes.arrayBuffer())
      assert.ok(body.byteLength > 10_000)

      const headRes = await svc.handleRequest(new Request(url, { method: 'HEAD' }))
      assert.equal(headRes.status, 200)
      assert.equal(headRes.headers.get('etag'), etag)
      assert.equal(headRes.headers.get('content-length'), String(body.byteLength))

      const notModRes = await svc.handleRequest(
        new Request(url, { method: 'GET', headers: { 'if-none-match': etag } }),
      )
      assert.equal(notModRes.status, 304)
    }

    const badRes = await svc.handleRequest(
      new Request(`${BASE_URL}?builtin=invalid`, { method: 'GET' }),
    )
    assert.equal(badRes.status, 400)
    svc.dispose()
  } finally {
    await rm(runtimeDir, { recursive: true, force: true })
  }
})

test('WallpaperControls renders all 3 curated wallpaper IDs and guards isLocalWallpaperActive', () => {
  const src = readFileSync(join(ROOT, 'src/client/settings/WallpaperControls.tsx'), 'utf8')
  assert.match(src, /DEFAULT_WALLPAPER_ID/u)
  assert.match(src, /BUILTIN_WHALE_WALLPAPER_ID/u)
  assert.match(src, /BUILTIN_LIANG_WALLPAPER_ID/u)
  assert.match(src, /if\s*\(isBuiltinWallpaperId\(bg\.wallpaperId\)\)\s*return false/u)
  assert.match(src, /dsh-lp-featured-wp-grid/u)
})
