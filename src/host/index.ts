/**
 * Host entrypoint for `@local/dsh-launchpad`.
 *
 * Exports the volatile Cordis `Config` schema and mounts the authenticated
 * `/api/launchpad/wallpaper` streaming Fetch route on `ctx.connection.fetch`
 * with deterministic effect-scoped disposal.
 */
import {
  LAUNCHPAD_NAMESPACE,
  WALLPAPER_API_PATH,
  type DshHostContext,
} from '../shared/types.ts'
import {
  Config,
  createLaunchpadConfigSchema,
  DEFAULT_LAUNCHPAD_HOST_CONFIG,
} from './config-schema.ts'
import {
  createWallpaperService,
  DEFAULT_WALLPAPER_FILENAME,
  detectImageMime,
  MIME_TO_EXTENSION,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolvePluginRootFromModuleUrl,
  type WallpaperService,
  type WallpaperServiceOptions,
} from './wallpaper-service.ts'

/** Stable Cordis plugin name matching `cordis.patch.yml` (`id: dsh-launchpad`). */
export const name = LAUNCHPAD_NAMESPACE

export {
  Config,
  createLaunchpadConfigSchema,
  DEFAULT_LAUNCHPAD_HOST_CONFIG,
  DEFAULT_WALLPAPER_FILENAME,
  createWallpaperService,
  detectImageMime,
  MIME_TO_EXTENSION,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolvePluginRootFromModuleUrl,
  type WallpaperService,
  type WallpaperServiceOptions,
}

/**
 * Mount the Host service of `@local/dsh-launchpad` onto the Cordis context.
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
      runtimeDir: resolveDefaultRuntimeDir(import.meta.url),
      defaultWallpaperPath: resolveDefaultWallpaperPath(import.meta.url),
    })

    connCtx.effect(
      () => () => {
        service.dispose()
      },
      `${LAUNCHPAD_NAMESPACE}: wallpaper-service`,
    )

    connCtx.effect(
      () =>
        connCtx.connection.fetch.register({
          path: WALLPAPER_API_PATH,
          methods: ['GET', 'HEAD', 'POST', 'DELETE'],
          requestBody: 'streaming',
          fetch: (request) => service.handleRequest(request),
        }),
      `${LAUNCHPAD_NAMESPACE}: ${WALLPAPER_API_PATH}`,
    )
  })
}
