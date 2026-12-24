/**
 * Phase 6 release-gate tests (P2-13, P3-10, P3-11, P3-12):
 * - Release metadata, LICENSE, package.json files whitelist, and gate scripts.
 * - Tarball upgrade compatibility (no package-local runtime/ directory).
 * - Documentation hygiene (no dead IMPLEMENTATION_PLAN.md links or stale rc.1 engine refs).
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createWallpaperService } from '../src/host/wallpaper-service.ts'
import { WALLPAPER_API_PATH } from '../src/shared/types.ts'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const BASE_URL = `http://127.0.0.1:3080${WALLPAPER_API_PATH}`

const tempDirs = []
afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

function makePng(extraBytes = 32, fillByte = 0x55) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const out = new Uint8Array(sig.length + extraBytes)
  out.set(sig, 0)
  for (let i = sig.length; i < out.length; i++) out[i] = (fillByte + i) & 0xff
  return out
}

describe('Phase 6: release gate, packaging & documentation hygiene', () => {
  it('P2-13 & P3-12: package.json defines public npm metadata, MIT license, ^0.3.0-rc.4 || ^0.4.0-alpha.1 engine, gate scripts, and complete files whitelist', async () => {
    const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'))
    assert.equal(pkg.name, 'dsh-my-desktop')
    assert.notEqual(pkg.private, true)
    assert.equal(pkg.main, './dist/host.js')
    assert.equal(pkg.license, 'MIT')
    assert.ok(Array.isArray(pkg.keywords), 'keywords must be an array')
    assert.ok(pkg.keywords.includes('dsh-plugin'), 'keywords must include dsh-plugin')
    assert.ok(pkg.keywords.includes('deepseek-harness'), 'keywords must include deepseek-harness')
    assert.equal(pkg.engines?.dsh, '^0.3.0-rc.4 || ^0.4.0-alpha.1')
    assert.ok(pkg.scripts?.['check:dist'], 'missing check:dist script')
    assert.ok(pkg.scripts?.prepack?.includes('check:dist'), 'prepack must run check:dist')

    const files = new Set(pkg.files ?? [])
    for (const required of ['dist/host.js', 'dist/client.js', 'LICENSE', 'README.md', 'docs/WIDGET_PROTOCOL.md']) {
      assert.ok(files.has(required), `package.json files missing ${required}`)
      assert.ok(existsSync(join(ROOT, required)), `declared file missing on disk: ${required}`)
    }

    const patch = await readFile(join(ROOT, 'cordis.patch.yml'), 'utf8')
    assert.ok(patch.includes("name: 'dsh-my-desktop'"), "cordis.patch.yml must reference 'dsh-my-desktop'")
    assert.equal(patch.includes('@local/dsh-my-desktop'), false, 'cordis.patch.yml must not reference @local/dsh-my-desktop')

    assert.equal(existsSync(join(ROOT, 'CODE_REVIEW_2026-12-21.md')), false, 'internal CODE_REVIEW doc must be removed')
    assert.equal(existsSync(join(ROOT, 'docs/handoff')), false, 'internal docs/handoff must be removed')
  })

  it('P3-11: tarball upgrade without package-local runtime/ preserves $DSH_HOME/data/dsh-my-desktop wallpapers', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-p6-tarball-'))
    tempDirs.push(root)
    const externalDataDir = join(root, 'dsh-home', 'data', 'dsh-my-desktop')
    const missingLegacyDirV1 = join(root, 'pkg-v1', 'runtime')
    const missingLegacyDirV2 = join(root, 'pkg-v2', 'runtime')

    const png = makePng(64, 0x42)
    const svcV1 = createWallpaperService({
      runtimeDir: externalDataDir,
      legacyRuntimeDir: missingLegacyDirV1,
    })
    const upRes = await svcV1.handleRequest(
      new Request(`${BASE_URL}?library=1&name=tarball.png`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: png,
      }),
    )
    assert.equal(upRes.status, 200)
    const { id } = await upRes.json()

    // Simulate tarball upgrade to a fresh package directory without runtime/
    const svcV2 = createWallpaperService({
      runtimeDir: externalDataDir,
      legacyRuntimeDir: missingLegacyDirV2,
    })
    const listRes = await svcV2.handleRequest(new Request(`${BASE_URL}?list=1`, { method: 'GET' }))
    assert.equal(listRes.status, 200)
    const listJson = await listRes.json()
    assert.equal(listJson.items.length, 1)
    assert.equal(listJson.items[0].id, id)

    const imgRes = await svcV2.handleRequest(new Request(`${BASE_URL}?id=${id}`, { method: 'GET' }))
    assert.equal(imgRes.status, 200)
    assert.deepEqual(new Uint8Array(await imgRes.arrayBuffer()), png)
  })

  it('P3-10: README and public docs have no dead links, legacy package names, or stale ^0.3.0-rc.1 engine refs', async () => {
    const docFiles = [
      'README.md',
      'docs/WIDGET_PROTOCOL.md',
    ]
    for (const rel of docFiles) {
      const content = await readFile(join(ROOT, rel), 'utf8')
      assert.equal(content.includes('IMPLEMENTATION_PLAN.md'), false, `${rel} still references missing IMPLEMENTATION_PLAN.md`)
      assert.equal(content.includes('^0.3.0-rc.1'), false, `${rel} still references stale ^0.3.0-rc.1`)
      assert.equal(content.includes('@local/dsh-my-desktop'), false, `${rel} still references legacy @local/dsh-my-desktop`)
      assert.equal(content.includes('docs/handoff/'), false, `${rel} still references removed docs/handoff/`)
    }
  })
})
