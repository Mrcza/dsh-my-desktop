#!/usr/bin/env node
/**
 * Release quality gate for dsh-my-desktop (P2-13).
 *
 * Verifies:
 *   1. dist/host.js and dist/client.js exist and match a fresh production build byte-for-byte.
 *   2. No .map sourcemap files exist in dist/.
 *   3. No local developer filesystem paths (/Users/, /home/, C:\Users\) leak into dist/.
 *   4. All non-glob entries declared in package.json "files" exist on disk.
 */
import * as esbuild from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createBuildOptions } from './build.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST_DIR = resolve(ROOT, 'dist')

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex')
}

async function main() {
  const errors = []
  const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))

  // 1. Verify required dist entries & absence of sourcemaps
  if (!existsSync(DIST_DIR)) {
    throw new Error('dist/ directory does not exist. Run `pnpm run build` first.')
  }
  const distEntries = readdirSync(DIST_DIR)
  const mapFiles = distEntries.filter((name) => name.endsWith('.map'))
  if (mapFiles.length > 0) {
    errors.push(`Unexpected sourcemap files in dist/: ${mapFiles.join(', ')}`)
  }

  for (const required of ['host.js', 'client.js']) {
    const filePath = resolve(DIST_DIR, required)
    if (!existsSync(filePath)) {
      errors.push(`Missing dist/${required}. Run \`pnpm run build\`.`)
    }
  }

  // 2. Verify non-glob package.json "files" entries exist
  for (const entry of pkg.files ?? []) {
    if (entry.includes('*')) continue
    if (!existsSync(resolve(ROOT, entry))) {
      errors.push(`Declared package.json files entry does not exist: ${entry}`)
    }
  }

  // 3. Build fresh production bundles in an isolated temp directory and compare byte-for-byte
  const tmpDir = mkdtempSync(join(tmpdir(), 'dsh-check-dist-'))
  try {
    const { host, client } = createBuildOptions({
      minify: true,
      sourcemap: false,
      outdir: tmpDir,
    })
    host.logLevel = 'silent'
    client.logLevel = 'silent'
    await Promise.all([esbuild.build(host), esbuild.build(client)])

    const leakPatterns = [
      { label: 'macOS /Users/ path', re: /\/Users\/[A-Za-z0-9._-]+\// },
      { label: 'Linux /home/ path', re: /\/home\/[A-Za-z0-9._-]+\// },
      { label: 'Windows C:\\Users\\ path', re: /C:\\\\?Users\\\\?[A-Za-z0-9._-]+/i },
    ]

    for (const file of ['host.js', 'client.js']) {
      const actualPath = resolve(DIST_DIR, file)
      const expectedPath = resolve(tmpDir, file)
      if (!existsSync(actualPath)) continue

      const actualBuf = readFileSync(actualPath)
      const expectedBuf = readFileSync(expectedPath)
      const actualHash = sha256(actualBuf)
      const expectedHash = sha256(expectedBuf)

      if (actualHash !== expectedHash) {
        errors.push(
          `dist/${file} is out of sync with src/ (dist=${actualHash.slice(0, 12)}, fresh=${expectedHash.slice(0, 12)}). Run \`pnpm run build\`.`,
        )
      }

      const text = actualBuf.toString('utf8')
      for (const { label, re } of leakPatterns) {
        const match = text.match(re)
        if (match) {
          errors.push(`dist/${file} leaks ${label}: ${match[0]}`)
        }
      }

      console.log(
        `[check:dist] dist/${file} OK (${actualBuf.byteLength} bytes, sha256=${actualHash.slice(0, 16)}...)`,
      )
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true })
  }

  if (errors.length > 0) {
    console.error('[check:dist] FAILED:')
    for (const err of errors) {
      console.error(`  - ${err}`)
    }
    process.exitCode = 1
    return
  }

  console.log('[check:dist] All release artifact checks passed.')
}

main().catch((error) => {
  console.error('[check:dist] error:', error)
  process.exitCode = 1
})
