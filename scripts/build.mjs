#!/usr/bin/env node
/**
 * Build script for @local/dsh-my-desktop.
 *
 * Produces:
 *   - dist/host.js    ESM bundle for Node 24/26 (packages kept external so DSH
 *                     RuntimeInterception resolves @deepseek-ai/* singletons).
 *   - dist/client.js  CJS browser bundle wrapped in DSH's
 *                     window.__ModuleLoader__.load({ id, factory(require) }) envelope,
 *                     keeping DSH PLATFORM_MODULES external.
 *
 * Production builds (`pnpm run build`) enable JS minification and esbuild CSS
 * minification for inlined stylesheets, and omit `.map` files. Pass `--watch`,
 * `--dev`, `--sourcemap`, or `DSH_DEV=1` to emit sourcemaps during development.
 */
import * as esbuild from 'esbuild'
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'))
const PLUGIN_ID = pkg.name
const WATCH = process.argv.includes('--watch')
const DEV = WATCH || process.argv.includes('--dev') || process.env.DSH_DEV === '1'
const SOURCEMAP = DEV || process.argv.includes('--sourcemap')
const MINIFY = !DEV

/**
 * Modules synchronously provided by DSH's browser module table (PLATFORM_MODULES,
 * verified against packages/client/web/src/platform.ts plus /client aliases).
 * Never bundle these into dist/client.js so React hooks, Cordis symbols, and
 * DSH UI primitives share the host page's singletons.
 */
export const PLATFORM_MODULES = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@tanstack/react-virtual',
  '@deepseek-ai/cordis',
  'zod',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-slots/client',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-primitives/client',
  '@deepseek-ai/dsh-client-ui-dockkit',
  '@deepseek-ai/dsh-client-ui-dockkit/client',
]

/** @type {esbuild.Plugin} */
const minifyInlineCssPlugin = {
  name: 'minify-inline-css',
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async (args) => {
      const source = readFileSync(args.path, 'utf8')
      if (!MINIFY) {
        return { contents: source, loader: 'text' }
      }
      const transformed = await esbuild.transform(source, {
        loader: 'css',
        minify: true,
        target: ['chrome120', 'safari17'],
      })
      return { contents: transformed.code, loader: 'text' }
    })
  },
}

mkdirSync(resolve(ROOT, 'dist'), { recursive: true })

/** @type {esbuild.BuildOptions} */
const hostOptions = {
  entryPoints: [resolve(ROOT, 'src/host/index.ts')],
  outfile: resolve(ROOT, 'dist/host.js'),
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node24',
  packages: 'external',
  minify: MINIFY,
  sourcemap: SOURCEMAP,
  logLevel: 'info',
}

/** @type {esbuild.BuildOptions} */
const clientOptions = {
  entryPoints: [resolve(ROOT, 'src/client/index.tsx')],
  outfile: resolve(ROOT, 'dist/client.js'),
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: ['chrome120', 'safari17'],
  jsx: 'automatic',
  external: PLATFORM_MODULES,
  plugins: [minifyInlineCssPlugin],
  loader: {
    '.css': 'text',
  },
  minify: MINIFY,
  sourcemap: SOURCEMAP,
  banner: {
    js: `window.__ModuleLoader__.load({ id: ${JSON.stringify(PLUGIN_ID)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;`,
  },
  footer: {
    js: 'return module.exports; } });',
  },
  logLevel: 'info',
}

async function main() {
  if (WATCH) {
    const [hostCtx, clientCtx] = await Promise.all([
      esbuild.context(hostOptions),
      esbuild.context(clientOptions),
    ])
    await Promise.all([hostCtx.watch(), clientCtx.watch()])
    console.log(`[build] watching ${PLUGIN_ID} (host + client)...`)
    return
  }

  if (!SOURCEMAP) {
    rmSync(resolve(ROOT, 'dist/host.js.map'), { force: true })
    rmSync(resolve(ROOT, 'dist/client.js.map'), { force: true })
  }

  await Promise.all([
    esbuild.build(hostOptions),
    esbuild.build(clientOptions),
  ])
  console.log(
    `[build] built ${PLUGIN_ID} (${MINIFY ? 'prod-minified' : 'dev'}${SOURCEMAP ? '+sourcemap' : ''}) -> dist/host.js, dist/client.js`,
  )
}

main().catch((error) => {
  console.error('[build] failed:', error)
  process.exitCode = 1
})
