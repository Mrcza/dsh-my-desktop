/**
 * Host entrypoint for `dsh-my-desktop`.
 *
 * Exports the volatile Cordis `Config` schema and mounts the authenticated
 * `/api/my-desktop/wallpaper` streaming Fetch route on `ctx.connection.fetch`
 * with deterministic effect-scoped disposal.
 */
import {
  MY_DESKTOP_NAMESPACE,
  WALLPAPER_API_PATH,
  type DshHostContext,
} from '../shared/types.ts'
import {
  Config,
  createMyDesktopConfigSchema,
  DEFAULT_MY_DESKTOP_HOST_CONFIG,
} from './config-schema.ts'
import {
  BUILTIN_WALLPAPER_FILENAMES,
  createWallpaperService,
  DEFAULT_WALLPAPER_FILENAME,
  detectImageMime,
  MIME_TO_EXTENSION,
  resolveBuiltinWallpaperPaths,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolveLegacyRuntimeDir,
  resolvePluginRootFromModuleUrl,
  type ResolveDefaultRuntimeDirOptions,
  type WallpaperFsOps,
  type WallpaperService,
  type WallpaperServiceOptions,
} from './wallpaper-service.ts'

/** Stable Cordis plugin name matching `cordis.patch.yml` (`id: dsh-my-desktop`). */
export const name = MY_DESKTOP_NAMESPACE

export {
  BUILTIN_WALLPAPER_FILENAMES,
  Config,
  createMyDesktopConfigSchema,
  DEFAULT_MY_DESKTOP_HOST_CONFIG,
  DEFAULT_WALLPAPER_FILENAME,
  createWallpaperService,
  detectImageMime,
  MIME_TO_EXTENSION,
  resolveBuiltinWallpaperPaths,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolveLegacyRuntimeDir,
  resolvePluginRootFromModuleUrl,
  type ResolveDefaultRuntimeDirOptions,
  type WallpaperFsOps,
  type WallpaperService,
  type WallpaperServiceOptions,
}

/**
 * Mount the Host service of `dsh-my-desktop` onto the Cordis context.
 *
 * Uses `requestBody: 'streaming'` so 25 MiB wallpapers bypass configurable host
 * buffered JSON caps and enforce the exact size ceiling streamingly without
 * buffering oversized payloads in memory.
 *
 * @param ctx - Host Cordis context providing `connection`.
 */
export function apply(ctx: DshHostContext): void {
  ctx.inject(['connection'], (connCtx) => {
    const service = createWallpaperService({
      runtimeDir: resolveDefaultRuntimeDir(),
      legacyRuntimeDir: resolveLegacyRuntimeDir(import.meta.url),
      defaultWallpaperPath: resolveDefaultWallpaperPath(import.meta.url),
      builtinWallpaperPaths: resolveBuiltinWallpaperPaths(import.meta.url),
    })

    connCtx.effect(
      () => () => {
        service.dispose()
      },
      `${MY_DESKTOP_NAMESPACE}: wallpaper-service`,
    )

    connCtx.effect(
      () =>
        connCtx.connection.fetch.register({
          path: WALLPAPER_API_PATH,
          methods: ['GET', 'HEAD', 'POST'],
          requestBody: 'streaming',
          fetch: (request) => service.handleRequest(request),
        }),
      `${MY_DESKTOP_NAMESPACE}: ${WALLPAPER_API_PATH}`,
    )
  })
}
