/**
 * Host entrypoint for `dsh-my-desktop`.
 *
 * Exports the volatile Cordis `Config` schema and mounts the authenticated
 * `/api/my-desktop/wallpaper` streaming Fetch route on `ctx.connection.fetch`
 * with deterministic effect-scoped disposal.
 */
import {
  DEEPSEEK_BALANCE_API_PATH,
  MY_DESKTOP_NAMESPACE,
  WALLPAPER_API_PATH,
  type DshHostContext,
  type DshHostCredentialsService,
  type DshHostDeepSeekAccountService,
} from '../shared/types.ts'
import {
  Config,
  createMyDesktopConfigSchema,
  DEFAULT_MY_DESKTOP_HOST_CONFIG,
} from './config-schema.ts'
import {
  createDeepSeekBalanceService,
  extractDeepSeekApiKeyRefFromSettingsYaml,
  extractDeepSeekKeyFromCredentialsYaml,
  extractEnvValue,
  resolveDefaultDshHome,
  type DeepSeekBalanceService,
  type DeepSeekBalanceServiceOptions,
} from './deepseek-balance-service.ts'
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
  createDeepSeekBalanceService,
  createMyDesktopConfigSchema,
  DEFAULT_MY_DESKTOP_HOST_CONFIG,
  DEFAULT_WALLPAPER_FILENAME,
  createWallpaperService,
  detectImageMime,
  extractDeepSeekApiKeyRefFromSettingsYaml,
  extractDeepSeekKeyFromCredentialsYaml,
  extractEnvValue,
  MIME_TO_EXTENSION,
  resolveBuiltinWallpaperPaths,
  resolveDefaultDshHome,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolveLegacyRuntimeDir,
  resolvePluginRootFromModuleUrl,
  type DeepSeekBalanceService,
  type DeepSeekBalanceServiceOptions,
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
  let liveCredentials: DshHostCredentialsService | undefined = ctx.get?.('credentials')
  let liveDeepSeekAccount: DshHostDeepSeekAccountService | undefined = ctx.get?.('deepseekAccount')

  ctx.inject(['credentials'], (credCtx) => {
    credCtx.effect(
      () => {
        liveCredentials = credCtx.credentials
        return () => {
          if (liveCredentials === credCtx.credentials) {
            liveCredentials = undefined
          }
        }
      },
      `${MY_DESKTOP_NAMESPACE}: credentials-bridge`,
    )
  })

  ctx.inject(['deepseekAccount'], (accCtx) => {
    accCtx.effect(
      () => {
        liveDeepSeekAccount = accCtx.deepseekAccount
        return () => {
          if (liveDeepSeekAccount === accCtx.deepseekAccount) {
            liveDeepSeekAccount = undefined
          }
        }
      },
      `${MY_DESKTOP_NAMESPACE}: deepseek-account-bridge`,
    )
  })

  ctx.inject(['connection'], (connCtx) => {
    const runtimeDir = resolveDefaultRuntimeDir()
    const service = createWallpaperService({
      runtimeDir,
      legacyRuntimeDir: resolveLegacyRuntimeDir(import.meta.url),
      defaultWallpaperPath: resolveDefaultWallpaperPath(import.meta.url),
      builtinWallpaperPaths: resolveBuiltinWallpaperPaths(import.meta.url),
    })

    const deepSeekService = createDeepSeekBalanceService({
      runtimeDir,
      dshHome: resolveDefaultDshHome(),
      getCredentials: () => liveCredentials ?? ctx.get?.('credentials'),
      getDeepSeekAccount: () => liveDeepSeekAccount ?? ctx.get?.('deepseekAccount'),
      logger: ctx.logger,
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

    connCtx.effect(
      () => () => {
        deepSeekService.dispose()
      },
      `${MY_DESKTOP_NAMESPACE}: deepseek-balance-service`,
    )

    connCtx.effect(
      () =>
        connCtx.connection.fetch.register({
          path: DEEPSEEK_BALANCE_API_PATH,
          methods: ['GET', 'POST'],
          requestBody: 'buffered',
          fetch: (request) => deepSeekService.handleRequest(request),
        }),
      `${MY_DESKTOP_NAMESPACE}: ${DEEPSEEK_BALANCE_API_PATH}`,
    )
  })
}
