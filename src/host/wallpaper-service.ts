/**
 * Production-hardened local wallpaper storage and HTTP handler for `dsh-my-desktop`.
 *
 * Enforces strict MIME allowlist + binary magic-byte validation, streaming 25 MiB
 * body ceiling, transactional multi-file commits with rollback and best-effort
 * post-commit cleanup, path-traversal immunity, immutable/conditional caching,
 * serialized mutations with full `AbortSignal` / `dispose()` propagation, one-time
 * copy migration from legacy `runtime/` to `$DSH_HOME/data/dsh-my-desktop`, and
 * an up-to-8-item multi-wallpaper library (`wallpapers.json`).
 */
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import {
  BUILTIN_LIANG_WALLPAPER_ID,
  BUILTIN_WHALE_WALLPAPER_ID,
  DEFAULT_WALLPAPER_ID,
  MY_DESKTOP_NAMESPACE,
  WALLPAPER_ALLOWED_MIMES,
  WALLPAPER_LIBRARY_MAX_ITEMS,
  WALLPAPER_MAX_BYTES,
  type BuiltinWallpaperId,
  type WallpaperErrorResponse,
  type WallpaperLibraryItem,
  type WallpaperLibraryResponse,
  type WallpaperMeta,
  type WallpaperMime,
  type WallpaperUploadResponse,
} from '../shared/types.ts'
import { isBuiltinWallpaperId } from '../shared/background.ts'

/** Extra headroom allowed for multipart/form-data boundary and headers around a max-size image. */
const MULTIPART_ENVELOPE_OVERHEAD_BYTES = 256 * 1024

/** Maximum bytes drained from an empty-expected delete action body to preserve HTTP keep-alive. */
const DELETE_BODY_DRAIN_CAP_BYTES = 1024

/** Legacy single-wallpaper metadata filename stored inside `runtimeDir`. */
const META_FILENAME = 'wallpaper.meta.json'

/** Multi-wallpaper library manifest filename stored inside `runtimeDir`. */
const LIBRARY_MANIFEST_FILENAME = 'wallpapers.json'

/** Persistent marker recording that one-time legacy `runtime/` migration has been completed. */
const LEGACY_MIGRATION_MARKER_FILENAME = '.legacy-migration-v1'

/** Exact allowed legacy wallpaper filename pattern on disk. */
const SAFE_LEGACY_WALLPAPER_FILENAME_PATTERN = /^wallpaper\.(png|jpg|webp|gif|avif)$/

/** Exact allowed library wallpaper ID pattern (`wp-<hex>`). */
const SAFE_LIBRARY_ID_PATTERN = /^wp-[a-f0-9]{12,32}$/

/** Exact allowed library wallpaper filename pattern (`wp-<hex>.<ext>`). */
const SAFE_LIBRARY_FILENAME_PATTERN = /^wp-[a-f0-9]{12,32}\.(png|jpg|webp|gif|avif)$/

/** Stale legacy wallpaper image filenames cleaned up on replacement, deletion, or startup. */
const CLEANABLE_WALLPAPER_IMAGE_PATTERN = /^wallpaper\.(png|jpe?g|webp|gif|avif)$/i

/** Library wallpaper image filenames cleaned up on full delete or startup orphan sweep. */
const CLEANABLE_LIBRARY_IMAGE_PATTERN = /^wp-[a-f0-9]{12,32}\.(png|jpe?g|webp|gif|avif)$/i

/** Backup artifacts created before same-extension replacement; protected until startup recovery completes. */
const BACKUP_FILE_PATTERN = /^(wallpaper\.(?:png|jpe?g|webp|gif|avif))\.tmp\.backup\..+$/i

/** Temporary artifacts created by this service (excluding `.tmp.backup.*`) safe to remove on delete or startup. */
const CLEANABLE_TEMP_PATTERN =
  /^(?:wallpaper\.(?:png|jpe?g|webp|gif|avif|meta\.json)|wallpapers\.json|wp-[a-f0-9]{12,32}\.(?:png|jpe?g|webp|gif|avif))\.tmp\.(?!backup\.).+$/i

/** Hex SHA-256 digest format for safe ETag emission. */
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/

/** Maximum display name length stored per wallpaper library entry. */
const MAX_WALLPAPER_NAME_LENGTH = 60

/** Canonical file extension for each allowed wallpaper MIME type. */
export const MIME_TO_EXTENSION: Readonly<Record<WallpaperMime, string>> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
}

const ALLOWED_MIME_SET: ReadonlySet<string> = new Set(WALLPAPER_ALLOWED_MIMES)

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const
const AVIF_DIRECT_BRANDS: ReadonlySet<string> = new Set(['avif', 'avis'])
const AVIF_CONTAINER_BRANDS: ReadonlySet<string> = new Set(['mif1', 'msf1', 'miaf'])

/** Built-in default wallpaper filename shipped under `<pluginRoot>/assets/`. */
export const DEFAULT_WALLPAPER_FILENAME = 'liang-FiatCar.jpeg'

/** All bundled curated wallpaper filenames mapped by `BuiltinWallpaperId`. */
export const BUILTIN_WALLPAPER_FILENAMES: Readonly<Record<BuiltinWallpaperId, string>> = {
  [DEFAULT_WALLPAPER_ID]: DEFAULT_WALLPAPER_FILENAME,
  [BUILTIN_WHALE_WALLPAPER_ID]: 'whale-chan.jpg',
  [BUILTIN_LIANG_WALLPAPER_ID]: 'liang-wufeng.jpg',
}

/** Default max number of upload bodies buffered concurrently in memory. */
const DEFAULT_MAX_CONCURRENT_UPLOADS = 2

/** Default max number of queued uploads waiting before buffering starts. */
const DEFAULT_MAX_QUEUED_UPLOADS = 8

/** Maximum number of entries retained in the in-memory image ETag cache. */
const MAX_IMAGE_ETAG_CACHE_ENTRIES = 64

/** Injectable filesystem operations for deterministic fault-injection testing. */
export interface WallpaperFsOps {
  readonly lstat: typeof lstat
  readonly mkdir: typeof mkdir
  readonly readdir: typeof readdir
  readonly readFile: typeof readFile
  readonly rename: typeof rename
  readonly rm: typeof rm
  readonly stat: typeof stat
  readonly writeFile: typeof writeFile
}

const DEFAULT_FS_OPS: WallpaperFsOps = {
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
}

/** Options for resolving the default mutable data directory. */
export interface ResolveDefaultRuntimeDirOptions {
  /** Override environment variables (defaults to `process.env`). */
  readonly env?: Readonly<Record<string, string | undefined>>
  /** Override user home directory fallback when `DSH_HOME` is unset (defaults to `os.homedir()`). */
  readonly homeDir?: string
}

/** Options for constructing a `WallpaperService` instance. */
export interface WallpaperServiceOptions {
  /** Override storage directory (defaults to `$DSH_HOME/data/dsh-my-desktop`). */
  readonly runtimeDir?: string
  /** Optional legacy `<pluginRoot>/runtime` directory for one-time copy migration when `runtimeDir` is empty. */
  readonly legacyRuntimeDir?: string | null
  /** Optional built-in default wallpaper image served when no custom wallpaper is uploaded. */
  readonly defaultWallpaperPath?: string | null
  /** Optional map of bundled curated wallpaper paths served via `?builtin=<id>`. */
  readonly builtinWallpaperPaths?: Readonly<Partial<Record<BuiltinWallpaperId, string>>> | null
  /** Override maximum accepted image byte size (defaults to `WALLPAPER_MAX_BYTES`, 25 MiB). */
  readonly maxBytes?: number
  /** Override maximum number of saved local wallpapers in library (defaults to `8`). */
  readonly maxLibraryItems?: number
  /** Max concurrent upload bodies buffered in memory (defaults to `2`). */
  readonly maxConcurrentUploads?: number
  /** Max uploads allowed to queue before returning 429 (defaults to `8`). */
  readonly maxQueuedUploads?: number
  /** Optional callback invoked when the default wallpaper is read from disk (cache miss/refresh). */
  readonly onDefaultWallpaperDiskRead?: () => void
  /** Injectable filesystem hooks for deterministic rollback/cleanup failure tests. */
  readonly fsOps?: Partial<WallpaperFsOps>
  /** Injectable clock for deterministic `updatedAt` timestamps in tests. */
  readonly now?: () => Date
}

/** Host wallpaper HTTP service contract bound to `/api/my-desktop/wallpaper`. */
export interface WallpaperService {
  readonly runtimeDir: string
  readonly maxBytes: number
  readonly maxLibraryItems: number
  /** Handle one authenticated Fetch request (`GET`, `HEAD`, `POST`). */
  handleRequest(request: Request): Promise<Response>
  /** Dispose the service, aborting in-flight requests and rejecting queued waiters. */
  dispose(): void
}

class BodyTooLargeError extends Error {
  constructor() {
    super('Request body exceeds maximum allowed wallpaper size.')
    this.name = 'BodyTooLargeError'
  }
}

class ServiceDisposedError extends Error {
  constructor() {
    super('Wallpaper service is disposed.')
    this.name = 'ServiceDisposedError'
  }
}

function createAbortError(signal?: AbortSignal): Error {
  if (signal?.reason instanceof Error) {
    return signal.reason
  }
  const err = new Error('Request aborted.')
  err.name = 'AbortError'
  return err
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw createAbortError(signal)
  }
}

function isAbortLikeError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}

/**
 * Resolve the plugin package root from either the bundled `dist/host.js` URL,
 * direct source `src/host/*.ts` URL, or a root-level entrypoint URL.
 *
 * @param moduleUrl - `import.meta.url` of the executing host module.
 * @returns Absolute filesystem path of the plugin package root.
 */
export function resolvePluginRootFromModuleUrl(moduleUrl: string): string {
  const moduleDir = dirname(fileURLToPath(moduleUrl))
  const leaf = basename(moduleDir)
  if (leaf === 'dist') {
    return dirname(moduleDir)
  }
  if (leaf === 'host' && basename(dirname(moduleDir)) === 'src') {
    return dirname(dirname(moduleDir))
  }
  return moduleDir
}

/**
 * Resolve the default mutable data directory for wallpaper persistence:
 * `$DSH_HOME/data/dsh-my-desktop`, falling back to `~/.dsh/data/dsh-my-desktop`
 * when `DSH_HOME` is unset or blank.
 *
 * Accepts an optional `{ env, homeDir }` object for isolated testing, or a legacy
 * string argument (ignored for path derivation while preserving call compatibility).
 */
export function resolveDefaultRuntimeDir(
  optionsOrModuleUrl?: string | ResolveDefaultRuntimeDirOptions,
): string {
  const opts =
    typeof optionsOrModuleUrl === 'object' && optionsOrModuleUrl !== null
      ? optionsOrModuleUrl
      : undefined
  const env = opts?.env ?? process.env
  const rawDshHome = env.DSH_HOME?.trim()
  if (rawDshHome && rawDshHome.length > 0) {
    return join(resolve(rawDshHome), 'data', MY_DESKTOP_NAMESPACE)
  }
  const baseHome = opts?.homeDir?.trim() || homedir()
  return join(resolve(baseHome), '.dsh', 'data', MY_DESKTOP_NAMESPACE)
}

/**
 * Resolve the legacy `<pluginRoot>/runtime` directory used for one-time copy migration.
 *
 * @param moduleUrl - `import.meta.url` of the calling host module.
 * @returns Absolute path to the legacy runtime wallpaper directory.
 */
export function resolveLegacyRuntimeDir(moduleUrl: string = import.meta.url): string {
  return join(resolvePluginRootFromModuleUrl(moduleUrl), 'runtime')
}

/**
 * Resolve the bundled default wallpaper image path (`<pluginRoot>/assets/liang-FiatCar.jpeg`).
 *
 * @param moduleUrl - `import.meta.url` of the calling host module.
 * @returns Absolute path to the built-in default wallpaper file.
 */
export function resolveDefaultWallpaperPath(moduleUrl: string = import.meta.url): string {
  return join(resolvePluginRootFromModuleUrl(moduleUrl), 'assets', DEFAULT_WALLPAPER_FILENAME)
}

/**
 * Resolve all bundled curated wallpaper image paths under `<pluginRoot>/assets/`.
 */
export function resolveBuiltinWallpaperPaths(
  moduleUrl: string = import.meta.url,
): Readonly<Record<BuiltinWallpaperId, string>> {
  const assetsDir = join(resolvePluginRootFromModuleUrl(moduleUrl), 'assets')
  return {
    [DEFAULT_WALLPAPER_ID]: join(assetsDir, BUILTIN_WALLPAPER_FILENAMES[DEFAULT_WALLPAPER_ID]),
    [BUILTIN_WHALE_WALLPAPER_ID]: join(assetsDir, BUILTIN_WALLPAPER_FILENAMES[BUILTIN_WHALE_WALLPAPER_ID]),
    [BUILTIN_LIANG_WALLPAPER_ID]: join(assetsDir, BUILTIN_WALLPAPER_FILENAMES[BUILTIN_LIANG_WALLPAPER_ID]),
  }
}

function isAllowedMime(value: string): value is WallpaperMime {
  return ALLOWED_MIME_SET.has(value)
}

function normalizeMediaType(raw: string | null | undefined): string {
  if (!raw) return ''
  const semicolon = raw.indexOf(';')
  const base = semicolon === -1 ? raw : raw.slice(0, semicolon)
  return base.trim().toLowerCase()
}

function readAsciiFourCC(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0,
  )
}

function hasPrefix(bytes: Uint8Array, prefix: readonly number[]): boolean {
  if (bytes.byteLength < prefix.length) return false
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false
  }
  return true
}

function isValidAvif(bytes: Uint8Array): boolean {
  // ISO BMFF ftyp box requires at least: 4-byte size + 'ftyp' + 4-byte major brand + 4-byte minor version.
  if (bytes.byteLength < 16) return false
  if (readAsciiFourCC(bytes, 4) !== 'ftyp') return false

  const rawBoxSize =
    ((bytes[0] ?? 0) * 0x1000000)
    + ((bytes[1] ?? 0) << 16)
    + ((bytes[2] ?? 0) << 8)
    + (bytes[3] ?? 0)

  let headerOffset = 8
  let boxEnd: number
  if (rawBoxSize === 0) {
    boxEnd = bytes.byteLength
  } else if (rawBoxSize === 1) {
    if (bytes.byteLength < 24) return false
    const high =
      ((bytes[8] ?? 0) * 0x1000000)
      + ((bytes[9] ?? 0) << 16)
      + ((bytes[10] ?? 0) << 8)
      + (bytes[11] ?? 0)
    if (high !== 0) return false
    const low =
      ((bytes[12] ?? 0) * 0x1000000)
      + ((bytes[13] ?? 0) << 16)
      + ((bytes[14] ?? 0) << 8)
      + (bytes[15] ?? 0)
    if (low < 24 || low > bytes.byteLength) return false
    headerOffset = 16
    boxEnd = low
  } else {
    if (rawBoxSize < 16 || rawBoxSize > bytes.byteLength) return false
    boxEnd = rawBoxSize
  }

  if (boxEnd < headerOffset + 8) return false

  const majorBrand = readAsciiFourCC(bytes, headerOffset)
  if (AVIF_DIRECT_BRANDS.has(majorBrand)) return true

  if (!AVIF_CONTAINER_BRANDS.has(majorBrand)) return false

  const compatibleStart = headerOffset + 8
  const scanEnd = Math.min(boxEnd, compatibleStart + 512)
  for (let offset = compatibleStart; offset + 4 <= scanEnd; offset += 4) {
    const brand = readAsciiFourCC(bytes, offset)
    if (AVIF_DIRECT_BRANDS.has(brand)) return true
  }
  return false
}

/**
 * Inspect binary magic bytes to identify one of the five supported wallpaper formats.
 * Returns `null` for SVG/HTML/text, truncated headers, MP4/HEIC, or unknown formats.
 *
 * @param bytes - Raw uploaded image bytes.
 * @returns Verified `WallpaperMime`, or `null` if the binary signature is not supported.
 */
export function detectImageMime(bytes: Uint8Array): WallpaperMime | null {
  if (bytes.byteLength === 0) return null

  if (hasPrefix(bytes, PNG_SIGNATURE)) {
    return 'image/png'
  }

  if (bytes.byteLength >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }

  if (
    bytes.byteLength >= 12
    && readAsciiFourCC(bytes, 0) === 'RIFF'
    && readAsciiFourCC(bytes, 8) === 'WEBP'
  ) {
    return 'image/webp'
  }

  if (bytes.byteLength >= 6) {
    const sig = String.fromCharCode(
      bytes[0] ?? 0,
      bytes[1] ?? 0,
      bytes[2] ?? 0,
      bytes[3] ?? 0,
      bytes[4] ?? 0,
      bytes[5] ?? 0,
    )
    if (sig === 'GIF87a' || sig === 'GIF89a') {
      return 'image/gif'
    }
  }

  if (isValidAvif(bytes)) {
    return 'image/avif'
  }

  return null
}

function jsonResponse(
  payload:
    | WallpaperUploadResponse
    | WallpaperLibraryResponse
    | WallpaperErrorResponse
    | { readonly ok: true; readonly deletedId?: string; readonly items?: readonly WallpaperLibraryItem[] },
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  })
}

function errorResponse(
  status: number,
  error: WallpaperErrorResponse['error'],
  options?: {
    readonly maxBytes?: number
    readonly maxItems?: number
    readonly message?: string
    readonly headOnly?: boolean
    readonly extraHeaders?: Record<string, string>
  },
): Response {
  const payload: WallpaperErrorResponse = {
    ok: false,
    error,
    ...(options?.maxBytes === undefined ? {} : { maxBytes: options.maxBytes }),
    ...(options?.maxItems === undefined ? {} : { maxItems: options.maxItems }),
    ...(options?.message === undefined ? {} : { message: options.message }),
  }
  if (options?.headOnly) {
    return new Response(null, {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        ...options.extraHeaders,
      },
    })
  }
  return jsonResponse(payload, status, options?.extraHeaders)
}

function parseDeclaredContentLength(request: Request): number | null {
  const raw = request.headers.get('content-length')
  if (raw === null) return null
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

async function cancelBodySafely(body: ReadableStream<Uint8Array> | null): Promise<void> {
  if (body === null || body.locked) return
  try {
    await body.cancel()
  } catch (_cancelError: unknown) {
    // Stream may already be closed or errored on client disconnect.
  }
}

async function drainSmallBody(
  body: ReadableStream<Uint8Array> | null,
  signal?: AbortSignal,
): Promise<void> {
  throwIfAborted(signal)
  if (body === null || body.locked) return
  const reader = body.getReader()
  let readBytes = 0
  let onAbort: (() => void) | null = null
  const abortPromise = signal
    ? new Promise<never>((_resolve, reject) => {
        onAbort = () => {
          void reader.cancel().catch(() => {})
          reject(createAbortError(signal))
        }
        signal.addEventListener('abort', onAbort, { once: true })
      })
    : null
  try {
    while (true) {
      throwIfAborted(signal)
      const result = abortPromise
        ? await Promise.race([reader.read(), abortPromise])
        : await reader.read()
      if (result.done) return
      readBytes += result.value.byteLength
      if (readBytes > DELETE_BODY_DRAIN_CAP_BYTES) {
        await reader.cancel().catch(() => {})
        return
      }
    }
  } catch (drainError: unknown) {
    if (drainError instanceof ServiceDisposedError || isAbortLikeError(drainError)) {
      throw drainError
    }
    // Ignore disconnect errors while draining a bodyless delete stream.
  } finally {
    if (signal && onAbort) {
      signal.removeEventListener('abort', onAbort)
    }
    reader.releaseLock()
  }
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array> | null,
  limitBytes: number,
  signal?: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  throwIfAborted(signal)
  if (body === null) return new Uint8Array(0)
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  let onAbort: (() => void) | null = null
  const abortPromise = signal
    ? new Promise<never>((_resolve, reject) => {
        onAbort = () => {
          void reader.cancel().catch(() => {
            // Ignore cancel rejection when aborting an in-flight stream.
          })
          reject(createAbortError(signal))
        }
        signal.addEventListener('abort', onAbort, { once: true })
      })
    : null

  try {
    while (true) {
      throwIfAborted(signal)
      const { done, value } = abortPromise
        ? await Promise.race([reader.read(), abortPromise])
        : await reader.read()
      if (done) break
      total += value.byteLength
      if (total > limitBytes) {
        await reader.cancel().catch(() => {
          // Ignore cancel rejection after tripping the byte ceiling.
        })
        throw new BodyTooLargeError()
      }
      chunks.push(value)
    }
  } finally {
    if (signal && onAbort) {
      signal.removeEventListener('abort', onAbort)
    }
    reader.releaseLock()
  }

  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

function isErrnoCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object'
    && error !== null
    && 'code' in error
    && (error as { code?: unknown }).code === code
  )
}

function isSafeLegacyWallpaperFilename(filename: string): boolean {
  if (filename.length === 0) return false
  if (filename.includes('\0') || filename.includes('/') || filename.includes('\\')) return false
  if (basename(filename) !== filename) return false
  return SAFE_LEGACY_WALLPAPER_FILENAME_PATTERN.test(filename)
}

function isSafeLibraryId(id: string): boolean {
  return SAFE_LIBRARY_ID_PATTERN.test(id)
}

function isSafeLibraryFilename(filename: string): boolean {
  if (filename.length === 0) return false
  if (filename.includes('\0') || filename.includes('/') || filename.includes('\\')) return false
  if (basename(filename) !== filename) return false
  return SAFE_LIBRARY_FILENAME_PATTERN.test(filename)
}

function resolveContainedPath(
  runtimeDir: string,
  filename: string,
  allowLibraryPattern: boolean = false,
): string | null {
  const safe = allowLibraryPattern
    ? isSafeLibraryFilename(filename)
    : isSafeLegacyWallpaperFilename(filename)
  if (!safe) return null
  const root = resolve(runtimeDir)
  const target = resolve(root, filename)
  if (!target.startsWith(root + sep)) return null
  return target
}

function sanitizeDisplayName(raw: string | null | undefined, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const stripped = basename(raw.replace(/[\r\n\t\0]/gu, ' ')).trim()
  if (stripped.length === 0) return fallback
  return stripped.slice(0, MAX_WALLPAPER_NAME_LENGTH)
}

type WallpaperMetaParseResult =
  | { readonly status: 'ok'; readonly meta: WallpaperMeta }
  | { readonly status: 'invalid' }

type LibraryManifestParseResult =
  | {
      readonly status: 'ok'
      readonly items: WallpaperLibraryItem[]
      readonly hasDroppedEntries: boolean
    }
  | { readonly status: 'invalid' }

function parseWallpaperMeta(rawJson: string): WallpaperMetaParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch (_parseError: unknown) {
    return { status: 'invalid' }
  }
  if (typeof parsed !== 'object' || parsed === null) return { status: 'invalid' }
  const candidate = parsed as Partial<Record<keyof WallpaperMeta, unknown>>
  if (
    typeof candidate.filename !== 'string'
    || !isSafeLegacyWallpaperFilename(candidate.filename)
    || typeof candidate.mime !== 'string'
    || !isAllowedMime(candidate.mime)
    || typeof candidate.size !== 'number'
    || !Number.isFinite(candidate.size)
    || candidate.size <= 0
    || typeof candidate.updatedAt !== 'string'
    || typeof candidate.sha256 !== 'string'
    || !SHA256_HEX_PATTERN.test(candidate.sha256)
  ) {
    return { status: 'invalid' }
  }
  return {
    status: 'ok',
    meta: {
      filename: candidate.filename,
      mime: candidate.mime,
      size: candidate.size,
      updatedAt: candidate.updatedAt,
      sha256: candidate.sha256,
    },
  }
}

function parseLibraryManifest(rawJson: string): LibraryManifestParseResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch (_parseError: unknown) {
    return { status: 'invalid' }
  }
  if (typeof parsed !== 'object' || parsed === null) return { status: 'invalid' }
  const rawItems = (parsed as { readonly items?: unknown }).items
  if (!Array.isArray(rawItems)) return { status: 'invalid' }

  const seenIds = new Set<string>()
  const items: WallpaperLibraryItem[] = []
  let hasDroppedEntries = false
  for (const entry of rawItems) {
    if (typeof entry !== 'object' || entry === null) {
      hasDroppedEntries = true
      continue
    }
    const candidate = entry as Partial<Record<keyof WallpaperLibraryItem, unknown>>
    if (
      typeof candidate.id !== 'string'
      || !isSafeLibraryId(candidate.id)
      || seenIds.has(candidate.id)
      || typeof candidate.filename !== 'string'
      || !isSafeLibraryFilename(candidate.filename)
      || !candidate.filename.startsWith(`${candidate.id}.`)
      || typeof candidate.mime !== 'string'
      || !isAllowedMime(candidate.mime)
      || typeof candidate.size !== 'number'
      || !Number.isFinite(candidate.size)
      || candidate.size <= 0
      || typeof candidate.updatedAt !== 'string'
      || typeof candidate.sha256 !== 'string'
      || !SHA256_HEX_PATTERN.test(candidate.sha256)
    ) {
      hasDroppedEntries = true
      continue
    }
    seenIds.add(candidate.id)
    items.push({
      id: candidate.id,
      filename: candidate.filename,
      name: sanitizeDisplayName(
        typeof candidate.name === 'string' ? candidate.name : undefined,
        candidate.filename,
      ),
      mime: candidate.mime,
      size: candidate.size,
      updatedAt: candidate.updatedAt,
      sha256: candidate.sha256,
    })
  }
  return { status: 'ok', items, hasDroppedEntries }
}

function matchesIfNoneMatch(headerValue: string | null, etag: string): boolean {
  if (headerValue === null) return false
  const trimmed = headerValue.trim()
  if (trimmed === '*') return true
  for (const rawPart of trimmed.split(',')) {
    const token = rawPart.trim()
    if (token === etag || token === `W/${etag}`) return true
  }
  return false
}

function isWallpaperDataEntry(entry: string): boolean {
  return (
    entry === META_FILENAME
    || entry === LIBRARY_MANIFEST_FILENAME
    || isSafeLegacyWallpaperFilename(entry)
    || isSafeLibraryFilename(entry)
  )
}

interface CachedDefaultWallpaper {
  readonly bytes: Uint8Array<ArrayBuffer>
  readonly mime: WallpaperMime
  readonly etag: string
  readonly mtimeMs: number
  readonly ctimeMs: number
  readonly ino: number
  readonly size: number
}

async function computeFileSha256Streaming(filePath: string): Promise<string> {
  const hash = createHash('sha256')
  const stream = createReadStream(filePath)
  for await (const chunk of stream) {
    hash.update(chunk as Uint8Array)
  }
  return hash.digest('hex')
}

async function openFileWebStream(filePath: string): Promise<ReadableStream<Uint8Array>> {
  const nodeStream = createReadStream(filePath)
  await new Promise<void>((resolveOpen, rejectOpen) => {
    const onOpen = (): void => {
      nodeStream.off('error', onError)
      resolveOpen()
    }
    const onError = (err: Error): void => {
      nodeStream.off('open', onOpen)
      rejectOpen(err)
    }
    nodeStream.once('open', onOpen)
    nodeStream.once('error', onError)
  })
  return Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>
}

interface QueueWaiter {
  readonly resolve: () => void
  readonly reject: (error: unknown) => void
}

/**
 * Create a self-contained wallpaper storage and HTTP request handler service.
 *
 * @param options - Optional storage directory, legacy migration source, byte limit, library cap, and clock overrides.
 * @returns Configured `WallpaperService` instance.
 */
export function createWallpaperService(options: WallpaperServiceOptions = {}): WallpaperService {
  const runtimeDir = resolve(options.runtimeDir ?? resolveDefaultRuntimeDir())
  const legacyRuntimeDir =
    options.legacyRuntimeDir && resolve(options.legacyRuntimeDir) !== runtimeDir
      ? resolve(options.legacyRuntimeDir)
      : null
  const defaultWallpaperPath = options.defaultWallpaperPath
    ? resolve(options.defaultWallpaperPath)
    : options.builtinWallpaperPaths?.[DEFAULT_WALLPAPER_ID]
      ? resolve(options.builtinWallpaperPaths[DEFAULT_WALLPAPER_ID])
      : null
  const resolveBuiltinPathForId = (id: BuiltinWallpaperId): string | null => {
    if (id === DEFAULT_WALLPAPER_ID) return defaultWallpaperPath
    const explicit = options.builtinWallpaperPaths?.[id]
    if (explicit) return resolve(explicit)
    return defaultWallpaperPath
      ? join(dirname(defaultWallpaperPath), BUILTIN_WALLPAPER_FILENAMES[id])
      : null
  }
  const resolvedBuiltinPaths: Readonly<Record<BuiltinWallpaperId, string | null>> = {
    [DEFAULT_WALLPAPER_ID]: resolveBuiltinPathForId(DEFAULT_WALLPAPER_ID),
    [BUILTIN_WHALE_WALLPAPER_ID]: resolveBuiltinPathForId(BUILTIN_WHALE_WALLPAPER_ID),
    [BUILTIN_LIANG_WALLPAPER_ID]: resolveBuiltinPathForId(BUILTIN_LIANG_WALLPAPER_ID),
  }
  const maxBytes = options.maxBytes ?? WALLPAPER_MAX_BYTES
  const maxLibraryItems = Math.max(
    1,
    Math.floor(options.maxLibraryItems ?? WALLPAPER_LIBRARY_MAX_ITEMS),
  )
  const maxConcurrentUploads = Math.max(
    1,
    Math.floor(options.maxConcurrentUploads ?? DEFAULT_MAX_CONCURRENT_UPLOADS),
  )
  const maxQueuedUploads = Math.max(
    0,
    Math.floor(options.maxQueuedUploads ?? DEFAULT_MAX_QUEUED_UPLOADS),
  )
  const onDefaultWallpaperDiskRead = options.onDefaultWallpaperDiskRead
  const now = options.now ?? (() => new Date())
  const fsOps: WallpaperFsOps = {
    ...DEFAULT_FS_OPS,
    ...options.fsOps,
  }

  let disposed = false
  const disposeController = new AbortController()
  let activeReaders = 0
  let activeWriter = false
  const pendingReaders: QueueWaiter[] = []
  const pendingWriters: QueueWaiter[] = []

  const cachedBuiltinWallpapers = new Map<string, CachedDefaultWallpaper>()
  const imageEtagCache = new Map<
    string,
    { readonly mtimeMs: number; readonly ctimeMs: number; readonly ino: number; readonly size: number; readonly sha256: string }
  >()

  function setImageEtagCache(
    imagePath: string,
    entry: {
      readonly mtimeMs: number
      readonly ctimeMs: number
      readonly ino: number
      readonly size: number
      readonly sha256: string
    },
  ): void {
    if (imageEtagCache.has(imagePath)) {
      imageEtagCache.delete(imagePath)
    } else if (imageEtagCache.size >= MAX_IMAGE_ETAG_CACHE_ENTRIES) {
      const oldestKey = imageEtagCache.keys().next().value
      if (oldestKey !== undefined) {
        imageEtagCache.delete(oldestKey)
      }
    }
    imageEtagCache.set(imagePath, entry)
  }

  async function warmImageEtagCache(targetPath: string, sha256: string, expectedSize: number): Promise<void> {
    imageEtagCache.delete(targetPath)
    try {
      const info = await fsOps.lstat(targetPath)
      if (info.isFile() && info.size === expectedSize) {
        setImageEtagCache(targetPath, {
          mtimeMs: info.mtimeMs,
          ctimeMs: info.ctimeMs,
          ino: info.ino,
          size: info.size,
          sha256,
        })
      }
    } catch {
      // Best-effort cache warm; next GET falls back to streaming SHA-256.
    }
  }

  async function renameWithWindowsRetry(oldPath: string, newPath: string): Promise<void> {
    const maxRetries = 3
    const delayMs = 15
    for (let attempt = 0; ; attempt++) {
      try {
        await fsOps.rename(oldPath, newPath)
        return
      } catch (err: unknown) {
        const retryable = isErrnoCode(err, 'EBUSY') || isErrnoCode(err, 'EPERM')
        if (!retryable || attempt >= maxRetries) {
          throw err
        }
        await new Promise<void>((resolveDelay) => setTimeout(resolveDelay, delayMs))
      }
    }
  }

  let activeUploads = 0
  const pendingUploads: QueueWaiter[] = []

  function createRequestSignal(requestSignal?: AbortSignal): AbortSignal {
    if (!requestSignal) return disposeController.signal
    return AbortSignal.any([requestSignal, disposeController.signal])
  }

  async function writeFileAtomic(targetPath: string, data: Uint8Array | string): Promise<void> {
    const tmpName = `${basename(targetPath)}.tmp.${process.pid}.${randomBytes(6).toString('hex')}`
    const tmpPath = join(dirname(targetPath), tmpName)
    try {
      await fsOps.writeFile(tmpPath, data, { mode: 0o600 })
      await fsOps.rename(tmpPath, targetPath)
    } catch (writeError: unknown) {
      await fsOps.rm(tmpPath, { force: true }).catch(() => {
        // Best-effort cleanup of abandoned temp file after write/rename failure.
      })
      throw writeError
    }
  }

  async function bestEffortRm(targetPath: string): Promise<void> {
    try {
      await fsOps.rm(targetPath, { force: true })
    } catch (_rmError: unknown) {
      // Post-commit cleanup failures must never turn an already-committed operation into 500.
    }
  }

  function enqueueWithSignal(queue: QueueWaiter[], signal?: AbortSignal): Promise<void> {
    throwIfAborted(signal)
    return new Promise<void>((resolveWait, rejectWait) => {
      if (!signal) {
        queue.push({ resolve: resolveWait, reject: rejectWait })
        return
      }
      const onAbort = (): void => {
        const idx = queue.indexOf(waiter)
        if (idx !== -1) queue.splice(idx, 1)
        rejectWait(createAbortError(signal))
      }
      const waiter: QueueWaiter = {
        resolve: () => {
          signal.removeEventListener('abort', onAbort)
          resolveWait()
        },
        reject: (err: unknown) => {
          signal.removeEventListener('abort', onAbort)
          rejectWait(err)
        },
      }
      queue.push(waiter)
      signal.addEventListener('abort', onAbort, { once: true })
    })
  }

  async function acquireUploadSlot(signal?: AbortSignal): Promise<boolean> {
    throwIfAborted(signal)
    if (activeUploads < maxConcurrentUploads) {
      activeUploads += 1
      return true
    }
    if (pendingUploads.length >= maxQueuedUploads) {
      return false
    }
    await enqueueWithSignal(pendingUploads, signal)
    return true
  }

  function releaseUploadSlot(): void {
    const next = pendingUploads.shift()
    if (next) {
      next.resolve()
      return
    }
    activeUploads = Math.max(0, activeUploads - 1)
  }

  function flushLockWaiters(): void {
    if (activeWriter) return
    if (pendingWriters.length > 0) {
      if (activeReaders === 0) {
        activeWriter = true
        const nextWriter = pendingWriters.shift()
        nextWriter?.resolve()
      }
      return
    }
    while (pendingReaders.length > 0) {
      activeReaders += 1
      const nextReader = pendingReaders.shift()
      nextReader?.resolve()
    }
  }

  async function withReadLock<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    throwIfAborted(signal)
    if (activeWriter || pendingWriters.length > 0) {
      await enqueueWithSignal(pendingReaders, signal)
    } else {
      activeReaders += 1
    }
    try {
      throwIfAborted(signal)
      return await operation()
    } finally {
      activeReaders -= 1
      flushLockWaiters()
    }
  }

  async function withWriteLock<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    throwIfAborted(signal)
    if (activeWriter || activeReaders > 0) {
      await enqueueWithSignal(pendingWriters, signal)
    } else {
      activeWriter = true
    }
    try {
      throwIfAborted(signal)
      return await operation()
    } finally {
      activeWriter = false
      flushLockWaiters()
    }
  }

  async function readMetaStatus(): Promise<
    | { readonly status: 'missing' }
    | { readonly status: 'invalid' }
    | { readonly status: 'ok'; readonly meta: WallpaperMeta }
  > {
    const metaPath = join(runtimeDir, META_FILENAME)
    let raw: string
    try {
      raw = await fsOps.readFile(metaPath, 'utf8')
    } catch (readError: unknown) {
      if (isErrnoCode(readError, 'ENOENT')) return { status: 'missing' }
      throw readError
    }
    return parseWallpaperMeta(raw)
  }

  async function readLibraryManifestStatus(): Promise<
    | { readonly status: 'missing' }
    | { readonly status: 'invalid' }
    | {
        readonly status: 'ok'
        readonly items: WallpaperLibraryItem[]
        readonly hasDroppedEntries: boolean
      }
  > {
    const manifestPath = join(runtimeDir, LIBRARY_MANIFEST_FILENAME)
    let raw: string
    try {
      raw = await fsOps.readFile(manifestPath, 'utf8')
    } catch (readError: unknown) {
      if (isErrnoCode(readError, 'ENOENT')) return { status: 'missing' }
      throw readError
    }
    return parseLibraryManifest(raw)
  }

  async function filterLiveLibraryItems(candidates: readonly WallpaperLibraryItem[]): Promise<WallpaperLibraryItem[]> {
    const live: WallpaperLibraryItem[] = []
    for (const item of candidates) {
      const target = resolveContainedPath(runtimeDir, item.filename, true)
      if (target === null) continue
      try {
        const info = await fsOps.lstat(target)
        if (info.isFile() && info.size > 0 && info.size <= maxBytes) {
          live.push(item)
        }
      } catch {
        // Skip entries whose disk file was manually deleted.
      }
    }
    return live
  }

  async function readExistingLibraryItems(): Promise<WallpaperLibraryItem[]> {
    const status = await readLibraryManifestStatus()
    if (status.status !== 'ok') return []
    return filterLiveLibraryItems(status.items)
  }

  async function backupCorruptLibraryManifest(): Promise<void> {
    const manifestPath = join(runtimeDir, LIBRARY_MANIFEST_FILENAME)
    const backupName = `${LIBRARY_MANIFEST_FILENAME}.corrupt.${now().getTime()}.${randomBytes(4).toString('hex')}`
    const backupPath = join(runtimeDir, backupName)
    try {
      const raw = await fsOps.readFile(manifestPath)
      await writeFileAtomic(backupPath, raw)
    } catch {
      // Best-effort forensic backup; never block recovery on backup failure.
    }
  }

  async function recoverLibraryItemsFromDisk(
    existingLive: readonly WallpaperLibraryItem[],
  ): Promise<WallpaperLibraryItem[]> {
    const result: WallpaperLibraryItem[] = [...existingLive]
    const seenIds = new Set<string>(existingLive.map((item) => item.id.toLowerCase()))
    const seenFilenames = new Set<string>(existingLive.map((item) => item.filename.toLowerCase()))

    let entries: string[]
    try {
      entries = await fsOps.readdir(runtimeDir)
    } catch {
      return result
    }

    const recovered: WallpaperLibraryItem[] = []
    for (const entry of entries) {
      if (!CLEANABLE_LIBRARY_IMAGE_PATTERN.test(entry)) continue
      const dotIdx = entry.lastIndexOf('.')
      if (dotIdx <= 0) continue
      const id = entry.slice(0, dotIdx)
      if (!isSafeLibraryId(id)) continue
      if (seenIds.has(id.toLowerCase()) || seenFilenames.has(entry.toLowerCase())) continue

      const filePath = resolveContainedPath(runtimeDir, entry, true)
      if (filePath === null) continue
      try {
        const info = await fsOps.lstat(filePath)
        if (!info.isFile() || info.size <= 0 || info.size > maxBytes) continue
        const buf = await fsOps.readFile(filePath)
        if (buf.byteLength <= 0 || buf.byteLength > maxBytes) continue
        const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
        const mime = detectImageMime(bytes)
        if (mime === null) continue
        const sha256 = createHash('sha256').update(bytes).digest('hex')
        const updatedAt = new Date(info.mtimeMs).toISOString()
        seenIds.add(id.toLowerCase())
        seenFilenames.add(entry.toLowerCase())
        recovered.push({
          id,
          filename: entry,
          name: entry,
          mime,
          size: bytes.byteLength,
          updatedAt,
          sha256,
        })
      } catch {
        // Skip unreadable or vanished candidate files during recovery scan.
      }
    }

    recovered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
    result.push(...recovered)
    return result
  }

  async function readLibraryItemsForMutation(): Promise<{
    readonly items: WallpaperLibraryItem[]
    readonly needsBackup: boolean
  }> {
    const status = await readLibraryManifestStatus()
    if (status.status === 'missing') {
      return { items: [], needsBackup: false }
    }
    if (status.status === 'ok' && !status.hasDroppedEntries) {
      return { items: await filterLiveLibraryItems(status.items), needsBackup: false }
    }
    const baseItems = status.status === 'ok' ? await filterLiveLibraryItems(status.items) : []
    const recovered = await recoverLibraryItemsFromDisk(baseItems)
    return { items: recovered, needsBackup: true }
  }

  async function writeMigrationMarker(): Promise<void> {
    try {
      await fsOps.mkdir(runtimeDir, { recursive: true, mode: 0o700 })
      await writeFileAtomic(
        join(runtimeDir, LEGACY_MIGRATION_MARKER_FILENAME),
        `${JSON.stringify({ version: 1, migratedAt: now().toISOString() })}\n`,
      )
    } catch {
      // Best-effort marker write.
    }
  }

  async function migrateFromLegacyDirIfEmpty(): Promise<void> {
    if (legacyRuntimeDir === null || disposed) return

    let targetEntries: string[] = []
    try {
      targetEntries = await fsOps.readdir(runtimeDir)
    } catch (err: unknown) {
      if (!isErrnoCode(err, 'ENOENT')) return
    }
    if (targetEntries.includes(LEGACY_MIGRATION_MARKER_FILENAME)) {
      return
    }
    if (targetEntries.some((entry) => isWallpaperDataEntry(entry))) {
      await writeMigrationMarker()
      return
    }

    let legacyEntries: string[]
    try {
      legacyEntries = await fsOps.readdir(legacyRuntimeDir)
    } catch {
      return
    }

    const candidates = legacyEntries.filter((entry) => isWallpaperDataEntry(entry))
    if (candidates.length === 0) return

    // Copy image files first, then metadata/manifest files, preserving legacy files as rollback backup.
    const imageCandidates = candidates.filter(
      (entry) => entry !== META_FILENAME && entry !== LIBRARY_MANIFEST_FILENAME,
    )
    const metaCandidates = candidates.filter(
      (entry) => entry === META_FILENAME || entry === LIBRARY_MANIFEST_FILENAME,
    )

    await fsOps.mkdir(runtimeDir, { recursive: true, mode: 0o700 })
    for (const entry of [...imageCandidates, ...metaCandidates]) {
      if (disposed) return
      const srcPath = join(legacyRuntimeDir, entry)
      try {
        const info = await fsOps.lstat(srcPath)
        if (!info.isFile() || info.size <= 0 || info.size > maxBytes) continue
        const content = await fsOps.readFile(srcPath)
        await writeFileAtomic(join(runtimeDir, entry), content)
      } catch {
        // Best-effort per-file migration; never clobber legacy source files.
      }
    }
    await writeMigrationMarker()
  }

  async function recoverLegacyBackupIfNeeded(
    activeLegacyFilename: string,
    expectedSize: number,
    entries: readonly string[],
  ): Promise<boolean> {
    const targetPath = resolveContainedPath(runtimeDir, activeLegacyFilename, false)
    if (targetPath === null) return false

    try {
      const info = await fsOps.lstat(targetPath)
      if (info.isFile() && info.size > 0 && info.size <= maxBytes && info.size === expectedSize) {
        return true
      }
    } catch (err: unknown) {
      if (!isErrnoCode(err, 'ENOENT')) return false
    }

    // Target is missing or truncated; look for matching `.tmp.backup.*` candidates.
    const matchingBackups: Array<{ readonly entry: string; readonly mtimeMs: number }> = []
    for (const entry of entries) {
      const match = BACKUP_FILE_PATTERN.exec(entry)
      if (!match || match[1]?.toLowerCase() !== activeLegacyFilename.toLowerCase()) continue
      try {
        const info = await fsOps.lstat(join(runtimeDir, entry))
        if (info.isFile() && info.size > 0 && info.size <= maxBytes) {
          matchingBackups.push({ entry, mtimeMs: info.mtimeMs })
        }
      } catch {
        // Ignore unreadable backup candidate.
      }
    }
    if (matchingBackups.length === 0) return false

    matchingBackups.sort((a, b) => b.mtimeMs - a.mtimeMs || b.entry.localeCompare(a.entry))
    const best = matchingBackups[0]
    if (!best) return false

    try {
      await fsOps.rename(join(runtimeDir, best.entry), targetPath)
      imageEtagCache.delete(targetPath)
    } catch {
      return false
    }

    try {
      const restored = await fsOps.lstat(targetPath)
      return restored.isFile() && restored.size > 0 && restored.size <= maxBytes
    } catch {
      return false
    }
  }

  async function cleanupOrphansAndTemps(): Promise<void> {
    if (disposed) return
    let entries: string[]
    try {
      entries = await fsOps.readdir(runtimeDir)
    } catch {
      return
    }

    // Remove abandoned non-backup temp files first; preserve `.tmp.backup.*` until recovery is verified.
    const tempEntries = entries.filter((entry) => CLEANABLE_TEMP_PATTERN.test(entry))
    await Promise.all(tempEntries.map((entry) => bestEffortRm(join(runtimeDir, entry))))

    // Determine active legacy wallpaper filename; skip legacy orphan sweep if meta is invalid or unreadable.
    let activeLegacyFilename: string | null = null
    let canSweepLegacy = false
    let legacyTargetVerified = false
    try {
      const metaStatus = await readMetaStatus()
      if (metaStatus.status === 'ok') {
        activeLegacyFilename = metaStatus.meta.filename
        legacyTargetVerified = await recoverLegacyBackupIfNeeded(
          metaStatus.meta.filename,
          metaStatus.meta.size,
          entries,
        )
        canSweepLegacy = true
      } else if (metaStatus.status === 'missing') {
        canSweepLegacy = true
      }
    } catch {
      canSweepLegacy = false
    }

    // Only remove stale `.tmp.backup.*` files when meta is valid AND the target image is confirmed intact.
    if (legacyTargetVerified) {
      const backupEntries = entries.filter((entry) => BACKUP_FILE_PATTERN.test(entry))
      await Promise.all(backupEntries.map((entry) => bestEffortRm(join(runtimeDir, entry))))
    }

    // Determine referenced library filenames; skip library orphan sweep if manifest is invalid, unreadable, or dropped entries.
    const activeLibraryFilenames = new Set<string>()
    let canSweepLibrary = false
    try {
      const manifestStatus = await readLibraryManifestStatus()
      if (manifestStatus.status === 'missing') {
        canSweepLibrary = true
      } else if (manifestStatus.status === 'ok' && !manifestStatus.hasDroppedEntries) {
        for (const item of manifestStatus.items) {
          activeLibraryFilenames.add(item.filename)
        }
        canSweepLibrary = true
      }
    } catch {
      canSweepLibrary = false
    }

    const orphanRemovals: Promise<void>[] = []
    for (const entry of entries) {
      if (canSweepLegacy && CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry)) {
        if (entry !== activeLegacyFilename) {
          orphanRemovals.push(bestEffortRm(join(runtimeDir, entry)))
        }
      } else if (canSweepLibrary && CLEANABLE_LIBRARY_IMAGE_PATTERN.test(entry)) {
        if (!activeLibraryFilenames.has(entry)) {
          orphanRemovals.push(bestEffortRm(join(runtimeDir, entry)))
        }
      }
    }
    await Promise.all(orphanRemovals)
  }

  let initPromise: Promise<void> | null = null
  function startInitialization(): Promise<void> {
    if (initPromise !== null) return initPromise
    initPromise = withWriteLock(
      async () => {
        if (disposed) return
        await migrateFromLegacyDirIfEmpty()
        await cleanupOrphansAndTemps()
      },
      disposeController.signal,
    ).catch(() => {
      // Never leak unhandled rejections from best-effort startup migration/cleanup.
    })
    return initPromise
  }

  // Trigger startup migration & orphan/temp sweep immediately in background under the write lock.
  void startInitialization()

  async function ensureInitialized(signal?: AbortSignal): Promise<void> {
    throwIfAborted(signal)
    const pending = startInitialization()
    if (!signal) {
      await pending
      return
    }
    let onAbort: (() => void) | null = null
    const abortPromise = new Promise<never>((_resolve, reject) => {
      onAbort = () => reject(createAbortError(signal))
      signal.addEventListener('abort', onAbort, { once: true })
    })
    try {
      await Promise.race([pending, abortPromise])
    } finally {
      if (onAbort) signal.removeEventListener('abort', onAbort)
    }
    throwIfAborted(signal)
  }

  async function checkHasDefaultWallpaper(): Promise<boolean> {
    if (defaultWallpaperPath === null) return false
    try {
      // Use stat() so symlinked plugin asset layouts remain supported.
      const info = await fsOps.stat(defaultWallpaperPath)
      return info.isFile() && info.size > 0 && info.size <= maxBytes
    } catch {
      return false
    }
  }

  async function serveImageFile(
    request: Request,
    imagePath: string,
    meta: { readonly mime: WallpaperMime; readonly size: number; readonly sha256: string },
    sourceHeader: 'custom' | 'library',
    isHead: boolean,
    signal: AbortSignal,
  ): Promise<Response> {
    throwIfAborted(signal)
    const url = new URL(request.url)
    const versionParam = url.searchParams.get('v')
    const cacheControl =
      versionParam !== null && versionParam.length > 0
        ? 'public, max-age=31536000, immutable'
        : 'no-cache'
    let etag: string

    let actualSize: number
    let bodyStream: ReadableStream<Uint8Array> | null = null
    try {
      const info = await fsOps.lstat(imagePath)
      if (!info.isFile()) {
        imageEtagCache.delete(imagePath)
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      if (info.size > maxBytes) {
        return errorResponse(413, 'file_too_large', { maxBytes, headOnly: isHead })
      }
      actualSize = info.size
      const cached = imageEtagCache.get(imagePath)
      if (
        cached !== undefined
        && cached.mtimeMs === info.mtimeMs
        && cached.ctimeMs === info.ctimeMs
        && cached.ino === info.ino
        && cached.size === info.size
      ) {
        setImageEtagCache(imagePath, cached)
        etag = `"${cached.sha256}"`
      } else {
        const digest = await computeFileSha256Streaming(imagePath)
        throwIfAborted(signal)
        setImageEtagCache(imagePath, {
          mtimeMs: info.mtimeMs,
          ctimeMs: info.ctimeMs,
          ino: info.ino,
          size: info.size,
          sha256: digest,
        })
        etag = `"${digest}"`
      }
      if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: etag,
            'Cache-Control': cacheControl,
            'X-Content-Type-Options': 'nosniff',
          },
        })
      }
      if (!isHead) {
        throwIfAborted(signal)
        // Open FD while holding the read lock so POSIX inode remains consistent even if replaced mid-stream.
        bodyStream = await openFileWebStream(imagePath)
      }
    } catch (fsError: unknown) {
      if (fsError instanceof ServiceDisposedError || isAbortLikeError(fsError)) {
        throw fsError
      }
      if (isErrnoCode(fsError, 'ENOENT') || isErrnoCode(fsError, 'EISDIR') || isErrnoCode(fsError, 'ENOTDIR')) {
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      throw fsError
    }

    const headers: Record<string, string> = {
      'Content-Type': meta.mime,
      'Content-Length': String(actualSize),
      ETag: etag,
      'Cache-Control': cacheControl,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
      'X-My-Desktop-Wallpaper-Source': sourceHeader,
    }

    if (isHead) {
      return new Response(null, { status: 200, headers })
    }
    return new Response(bodyStream, { status: 200, headers })
  }

  async function serveDefaultWallpaper(
    request: Request,
    targetPath: string,
    isHead: boolean,
    signal: AbortSignal,
    cacheKey: string = DEFAULT_WALLPAPER_ID,
    sourceHeader: 'default' | 'builtin' = 'default',
  ): Promise<Response> {
    throwIfAborted(signal)
    try {
      // Use stat() so symlinked plugin asset layouts work cleanly while tracking target file changes.
      const info = await fsOps.stat(targetPath)
      if (!info.isFile() || info.size <= 0) {
        cachedBuiltinWallpapers.delete(cacheKey)
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      if (info.size > maxBytes) {
        cachedBuiltinWallpapers.delete(cacheKey)
        return errorResponse(413, 'file_too_large', { maxBytes, headOnly: isHead })
      }

      let entry = cachedBuiltinWallpapers.get(cacheKey) ?? null
      if (
        entry === null
        || entry.mtimeMs !== info.mtimeMs
        || entry.ctimeMs !== info.ctimeMs
        || entry.ino !== info.ino
        || entry.size !== info.size
      ) {
        if (cacheKey === DEFAULT_WALLPAPER_ID) {
          onDefaultWallpaperDiskRead?.()
        }
        const buf = await fsOps.readFile(targetPath)
        throwIfAborted(signal)
        if (buf.byteLength > maxBytes) {
          cachedBuiltinWallpapers.delete(cacheKey)
          return errorResponse(413, 'file_too_large', { maxBytes, headOnly: isHead })
        }
        const bytes = new Uint8Array(buf.byteLength)
        bytes.set(buf)
        const detectedMime = detectImageMime(bytes)
        if (detectedMime === null) {
          cachedBuiltinWallpapers.delete(cacheKey)
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        const etag = `"${createHash('sha256').update(bytes).digest('hex')}"`
        entry = {
          bytes,
          mime: detectedMime,
          etag,
          mtimeMs: info.mtimeMs,
          ctimeMs: info.ctimeMs,
          ino: info.ino,
          size: info.size,
        }
        cachedBuiltinWallpapers.set(cacheKey, entry)
      }

      const cacheControl = 'no-cache'
      if (matchesIfNoneMatch(request.headers.get('if-none-match'), entry.etag)) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: entry.etag,
            'Cache-Control': cacheControl,
            'X-Content-Type-Options': 'nosniff',
            'X-My-Desktop-Wallpaper-Source': sourceHeader,
          },
        })
      }
      const headers: Record<string, string> = {
        'Content-Type': entry.mime,
        'Content-Length': String(entry.bytes.byteLength),
        ETag: entry.etag,
        'Cache-Control': cacheControl,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'X-My-Desktop-Wallpaper-Source': sourceHeader,
      }
      if (isHead) {
        return new Response(null, { status: 200, headers })
      }
      return new Response(entry.bytes, { status: 200, headers })
    } catch (fsError: unknown) {
      if (fsError instanceof ServiceDisposedError || isAbortLikeError(fsError)) {
        throw fsError
      }
      if (isErrnoCode(fsError, 'ENOENT') || isErrnoCode(fsError, 'EISDIR') || isErrnoCode(fsError, 'ENOTDIR')) {
        cachedBuiltinWallpapers.delete(cacheKey)
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      throw fsError
    }
  }

  async function handleGetOrHead(request: Request, signal: AbortSignal): Promise<Response> {
    await ensureInitialized(signal)
    return withReadLock(async () => {
      throwIfAborted(signal)
      const isHead = request.method === 'HEAD'
      const url = new URL(request.url)

      // 1. Multi-wallpaper library listing: GET/HEAD ?list=1
      if (url.searchParams.get('list') === '1') {
        const [items, hasDefault] = await Promise.all([
          readExistingLibraryItems(),
          checkHasDefaultWallpaper(),
        ])
        throwIfAborted(signal)
        const payload: WallpaperLibraryResponse = {
          ok: true,
          maxItems: maxLibraryItems,
          hasDefault,
          items,
        }
        const bodyText = JSON.stringify(payload)
        const headers: Record<string, string> = {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': String(Buffer.byteLength(bodyText, 'utf8')),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        }
        if (isHead) {
          return new Response(null, { status: 200, headers })
        }
        return new Response(bodyText, { status: 200, headers })
      }

      // 2. Explicit bundled default wallpaper request: GET/HEAD ?default=1
      if (url.searchParams.get('default') === '1') {
        if (defaultWallpaperPath === null) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        return serveDefaultWallpaper(request, defaultWallpaperPath, isHead, signal)
      }

      // 2.5 Bundled curated wallpaper request: GET/HEAD ?builtin=<id>
      const requestedBuiltin = url.searchParams.get('builtin')
      if (requestedBuiltin !== null) {
        if (!isBuiltinWallpaperId(requestedBuiltin)) {
          return errorResponse(400, 'invalid_id', {
            message: 'Invalid bundled wallpaper ID.',
            headOnly: isHead,
          })
        }
        const builtinPath = resolvedBuiltinPaths[requestedBuiltin]
        if (builtinPath === null) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        return serveDefaultWallpaper(
          request,
          builtinPath,
          isHead,
          signal,
          requestedBuiltin,
          requestedBuiltin === DEFAULT_WALLPAPER_ID ? 'default' : 'builtin',
        )
      }

      // 3. Specific saved library wallpaper: GET/HEAD ?id=wp-...
      const requestedId = url.searchParams.get('id')
      if (requestedId !== null) {
        if (!isSafeLibraryId(requestedId)) {
          return errorResponse(400, 'invalid_id', {
            message: 'Invalid wallpaper library ID.',
            headOnly: isHead,
          })
        }
        const items = await readExistingLibraryItems()
        throwIfAborted(signal)
        const entry = items.find((item) => item.id === requestedId)
        if (!entry) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        const imagePath = resolveContainedPath(runtimeDir, entry.filename, true)
        if (imagePath === null) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        return serveImageFile(request, imagePath, entry, 'library', isHead, signal)
      }

      // 4. Legacy active wallpaper (falls back to bundled default when none exists)
      const metaStatus = await readMetaStatus()
      throwIfAborted(signal)
      if (metaStatus.status === 'missing') {
        if (defaultWallpaperPath !== null) {
          return serveDefaultWallpaper(request, defaultWallpaperPath, isHead, signal)
        }
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      if (metaStatus.status === 'invalid') {
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      const meta = metaStatus.meta
      const imagePath = resolveContainedPath(runtimeDir, meta.filename, false)
      if (imagePath === null) {
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      return serveImageFile(request, imagePath, meta, 'custom', isHead, signal)
    }, signal)
  }

  async function extractUploadedPayload(
    request: Request,
    signal: AbortSignal,
  ): Promise<
    | {
        readonly ok: true
        readonly declaredMime: string
        readonly bytes: Uint8Array
        readonly suggestedName?: string
      }
    | { readonly ok: false; readonly response: Response }
  > {
    throwIfAborted(signal)
    const rawContentType = request.headers.get('content-type') ?? ''
    const mediaType = normalizeMediaType(rawContentType)
    const declaredLength = parseDeclaredContentLength(request)

    if (mediaType === 'multipart/form-data') {
      const envelopeLimit = maxBytes + MULTIPART_ENVELOPE_OVERHEAD_BYTES
      if (declaredLength !== null && declaredLength > envelopeLimit) {
        await cancelBodySafely(request.body)
        return { ok: false, response: errorResponse(413, 'file_too_large', { maxBytes }) }
      }

      let rawBody: Uint8Array<ArrayBuffer>
      try {
        rawBody = await readStreamBounded(request.body, envelopeLimit, signal)
      } catch (readError: unknown) {
        if (readError instanceof BodyTooLargeError) {
          return { ok: false, response: errorResponse(413, 'file_too_large', { maxBytes }) }
        }
        throw readError
      }

      if (rawBody.byteLength === 0) {
        return { ok: false, response: errorResponse(400, 'empty_body', { message: 'Request body is empty.' }) }
      }

      let formData: FormData
      try {
        const boundedRequest = new Request(request.url, {
          method: 'POST',
          headers: { 'content-type': rawContentType },
          body: rawBody,
        })
        formData = await boundedRequest.formData()
      } catch (_formError: unknown) {
        return {
          ok: false,
          response: errorResponse(400, 'invalid_image', { message: 'Malformed multipart/form-data payload.' }),
        }
      }

      throwIfAborted(signal)

      let fileEntry: Blob | null = null
      const preferred = formData.get('file')
      if (preferred instanceof Blob) {
        fileEntry = preferred
      } else {
        for (const [, value] of formData.entries()) {
          if (value instanceof Blob) {
            fileEntry = value
            break
          }
        }
      }

      if (fileEntry === null) {
        return {
          ok: false,
          response: errorResponse(400, 'empty_body', { message: 'No image file field found in multipart payload.' }),
        }
      }

      const partMime = normalizeMediaType(fileEntry.type)
      if (partMime.length > 0 && partMime !== 'application/octet-stream' && !isAllowedMime(partMime)) {
        return {
          ok: false,
          response: errorResponse(415, 'unsupported_media_type', {
            message: `Unsupported wallpaper media type: ${partMime}`,
          }),
        }
      }

      if (fileEntry.size > maxBytes) {
        return { ok: false, response: errorResponse(413, 'file_too_large', { maxBytes }) }
      }
      if (fileEntry.size === 0) {
        return { ok: false, response: errorResponse(400, 'empty_body', { message: 'Uploaded image file is empty.' }) }
      }

      const bytes = new Uint8Array(await fileEntry.arrayBuffer())
      throwIfAborted(signal)
      if (bytes.byteLength > maxBytes) {
        return { ok: false, response: errorResponse(413, 'file_too_large', { maxBytes }) }
      }
      const fileName =
        'name' in fileEntry && typeof (fileEntry as { readonly name?: unknown }).name === 'string'
          ? (fileEntry as { readonly name: string }).name
          : undefined
      return { ok: true, declaredMime: partMime, bytes, suggestedName: fileName }
    }

    if (!isAllowedMime(mediaType)) {
      await cancelBodySafely(request.body)
      return {
        ok: false,
        response: errorResponse(415, 'unsupported_media_type', {
          message: mediaType.length > 0
            ? `Unsupported wallpaper Content-Type: ${mediaType}`
            : 'Missing or unsupported Content-Type header.',
        }),
      }
    }

    if (declaredLength !== null && declaredLength > maxBytes) {
      await cancelBodySafely(request.body)
      return { ok: false, response: errorResponse(413, 'file_too_large', { maxBytes }) }
    }

    let bytes: Uint8Array
    try {
      bytes = await readStreamBounded(request.body, maxBytes, signal)
    } catch (readError: unknown) {
      if (readError instanceof BodyTooLargeError) {
        return { ok: false, response: errorResponse(413, 'file_too_large', { maxBytes }) }
      }
      throw readError
    }

    if (bytes.byteLength === 0) {
      return { ok: false, response: errorResponse(400, 'empty_body', { message: 'Request body is empty.' }) }
    }
    return { ok: true, declaredMime: mediaType, bytes }
  }

  async function handlePost(request: Request, signal: AbortSignal): Promise<Response> {
    if (disposed) {
      await cancelBodySafely(request.body)
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }
    if (signal.aborted) {
      await cancelBodySafely(request.body)
      throwIfAborted(signal)
    }

    let acquired: boolean
    try {
      acquired = await acquireUploadSlot(signal)
    } catch (acquireError: unknown) {
      await cancelBodySafely(request.body)
      throw acquireError
    }
    if (!acquired) {
      await cancelBodySafely(request.body)
      return errorResponse(429, 'too_many_uploads', {
        message: 'Too many concurrent wallpaper uploads. Please retry shortly.',
        extraHeaders: { 'Retry-After': '1' },
      })
    }

    try {
      return await handlePostWithSlot(request, signal)
    } finally {
      releaseUploadSlot()
    }
  }

  async function handlePostWithSlot(request: Request, signal: AbortSignal): Promise<Response> {
    if (disposed) {
      await cancelBodySafely(request.body)
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }
    try {
      await ensureInitialized(signal)
    } catch (initError: unknown) {
      await cancelBodySafely(request.body)
      throw initError
    }
    if (disposed) {
      await cancelBodySafely(request.body)
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }

    const url = new URL(request.url)
    const isLibraryUpload = url.searchParams.get('library') === '1'

    const extracted = await extractUploadedPayload(request, signal)
    if (!extracted.ok) {
      return extracted.response
    }

    const { declaredMime, bytes, suggestedName } = extracted
    const detectedMime = detectImageMime(bytes)
    if (detectedMime === null) {
      if (declaredMime.length === 0 || declaredMime === 'application/octet-stream') {
        return errorResponse(415, 'unsupported_media_type', {
          message: 'Uploaded file does not match a supported image format.',
        })
      }
      return errorResponse(400, 'invalid_image', {
        message: 'Uploaded bytes do not match a valid PNG, JPEG, WebP, GIF, or AVIF image signature.',
      })
    }

    if (declaredMime.length > 0 && declaredMime !== 'application/octet-stream' && declaredMime !== detectedMime) {
      return errorResponse(400, 'invalid_image', {
        message: `Image signature (${detectedMime}) does not match declared Content-Type (${declaredMime}).`,
      })
    }

    const extension = MIME_TO_EXTENSION[detectedMime]
    const sha256 = createHash('sha256').update(bytes).digest('hex')

    if (isLibraryUpload) {
      const requestedName = url.searchParams.get('name') ?? suggestedName
      const outcome = await withWriteLock(
        async (): Promise<
          | { readonly status: 'disposed' }
          | { readonly status: 'full' }
          | { readonly status: 'ok'; readonly item: WallpaperLibraryItem; readonly items: readonly WallpaperLibraryItem[] }
        > => {
          if (disposed) return { status: 'disposed' }
          throwIfAborted(signal)
          await fsOps.mkdir(runtimeDir, { recursive: true, mode: 0o700 })

          const { items: existing, needsBackup } = await readLibraryItemsForMutation()
          throwIfAborted(signal)
          if (existing.length >= maxLibraryItems) {
            return { status: 'full' }
          }

          const id = `wp-${randomBytes(8).toString('hex')}`
          const filename = `${id}${extension}`
          const targetPath = join(runtimeDir, filename)
          await writeFileAtomic(targetPath, bytes)
          await warmImageEtagCache(targetPath, sha256, bytes.byteLength)

          const item: WallpaperLibraryItem = {
            id,
            filename,
            name: sanitizeDisplayName(requestedName, filename),
            mime: detectedMime,
            size: bytes.byteLength,
            updatedAt: now().toISOString(),
            sha256,
          }
          const nextItems = [item, ...existing]
          try {
            throwIfAborted(signal)
            if (disposed) throw new ServiceDisposedError()
            if (needsBackup) {
              await backupCorruptLibraryManifest()
            }
            await writeFileAtomic(
              join(runtimeDir, LIBRARY_MANIFEST_FILENAME),
              `${JSON.stringify({ version: 1, items: nextItems }, null, 2)}\n`,
            )
          } catch (manifestError: unknown) {
            // Roll back the newly written image so no orphan remains on manifest failure or abort.
            imageEtagCache.delete(targetPath)
            await bestEffortRm(targetPath)
            throw manifestError
          }
          return { status: 'ok', item, items: nextItems }
        },
        signal,
      )

      if (outcome.status === 'disposed') {
        return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
      }
      if (outcome.status === 'full') {
        return errorResponse(409, 'library_full', {
          maxItems: maxLibraryItems,
          message: `Wallpaper library limit (${maxLibraryItems}) reached. Delete an existing wallpaper first.`,
        })
      }

      const payload: WallpaperUploadResponse = {
        ok: true,
        id: outcome.item.id,
        name: outcome.item.name,
        filename: outcome.item.filename,
        mime: outcome.item.mime,
        size: outcome.item.size,
        updatedAt: outcome.item.updatedAt,
        sha256: outcome.item.sha256,
        items: outcome.items,
      }
      return jsonResponse(payload, 200)
    }

    // Legacy single-wallpaper upload path with full rollback on failure and best-effort stale cleanup
    const filename = `wallpaper${extension}`
    const persisted = await withWriteLock(async (): Promise<WallpaperMeta | null> => {
      if (disposed) return null
      throwIfAborted(signal)
      await fsOps.mkdir(runtimeDir, { recursive: true, mode: 0o700 })

      const targetPath = join(runtimeDir, filename)
      const previousMetaStatus = await readMetaStatus().catch(() => ({ status: 'missing' as const }))
      throwIfAborted(signal)

      // If replacing a file with the exact same filename, rename it to a temp backup first for lossless rollback.
      let backupPath: string | null = null
      if (previousMetaStatus.status === 'ok' && previousMetaStatus.meta.filename === filename) {
        const candidateBackup = join(
          runtimeDir,
          `${filename}.tmp.backup.${process.pid}.${randomBytes(6).toString('hex')}`,
        )
        try {
          await renameWithWindowsRetry(targetPath, candidateBackup)
          backupPath = candidateBackup
          imageEtagCache.delete(targetPath)
        } catch (backupErr: unknown) {
          if (!isErrnoCode(backupErr, 'ENOENT')) {
            throw backupErr
          }
        }
      }

      const rollbackImage = async (): Promise<void> => {
        imageEtagCache.delete(targetPath)
        if (backupPath !== null) {
          try {
            await fsOps.rename(backupPath, targetPath)
            backupPath = null
          } catch {
            // If rename back fails, keep best-effort state without masking the primary error.
          }
        } else {
          await bestEffortRm(targetPath)
        }
      }

      try {
        throwIfAborted(signal)
        if (disposed) throw new ServiceDisposedError()
        await writeFileAtomic(targetPath, bytes)
        await warmImageEtagCache(targetPath, sha256, bytes.byteLength)
      } catch (imageWriteErr: unknown) {
        await rollbackImage()
        throw imageWriteErr
      }

      const meta: WallpaperMeta = {
        filename,
        mime: detectedMime,
        size: bytes.byteLength,
        updatedAt: now().toISOString(),
        sha256,
      }
      try {
        throwIfAborted(signal)
        if (disposed) throw new ServiceDisposedError()
        await writeFileAtomic(join(runtimeDir, META_FILENAME), `${JSON.stringify(meta, null, 2)}\n`)
      } catch (metaWriteErr: unknown) {
        await rollbackImage()
        throw metaWriteErr
      }

      // Commit succeeded! Perform best-effort cleanup of backup and stale extensions (never fail the request).
      if (backupPath !== null) {
        await bestEffortRm(backupPath)
      }
      let entries: string[]
      try {
        entries = await fsOps.readdir(runtimeDir)
      } catch (_readdirError: unknown) {
        entries = []
      }
      await Promise.all(
        entries
          .filter((entry) => entry !== filename && CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry))
          .map((stale) => {
            const stalePath = join(runtimeDir, stale)
            imageEtagCache.delete(stalePath)
            return bestEffortRm(stalePath)
          }),
      )
      return meta
    }, signal)

    if (persisted === null) {
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }

    const payload: WallpaperUploadResponse = {
      ok: true,
      filename: persisted.filename,
      mime: persisted.mime,
      size: persisted.size,
      updatedAt: persisted.updatedAt,
      sha256: persisted.sha256,
    }
    return jsonResponse(payload, 200)
  }

  async function handleDelete(request: Request, signal: AbortSignal): Promise<Response> {
    await drainSmallBody(request.body, signal)
    if (disposed) {
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }
    await ensureInitialized(signal)

    const url = new URL(request.url)
    const deleteId = url.searchParams.get('id')

    if (deleteId !== null) {
      if (!isSafeLibraryId(deleteId)) {
        return errorResponse(400, 'invalid_id', { message: 'Invalid wallpaper library ID.' })
      }
      const outcome = await withWriteLock(
        async (): Promise<
          | { readonly status: 'disposed' }
          | { readonly status: 'ok'; readonly items: readonly WallpaperLibraryItem[] }
        > => {
          if (disposed) return { status: 'disposed' }
          throwIfAborted(signal)
          const { items: existing, needsBackup } = await readLibraryItemsForMutation()
          throwIfAborted(signal)
          const target = existing.find((item) => item.id === deleteId)
          const remaining = existing.filter((item) => item.id !== deleteId)

          // Atomically update the manifest FIRST so a write failure never leaves a dangling manifest entry.
          try {
            throwIfAborted(signal)
            if (disposed) return { status: 'disposed' }
            await fsOps.mkdir(runtimeDir, { recursive: true, mode: 0o700 })
            if (needsBackup) {
              await backupCorruptLibraryManifest()
            }
            await writeFileAtomic(
              join(runtimeDir, LIBRARY_MANIFEST_FILENAME),
              `${JSON.stringify({ version: 1, items: remaining }, null, 2)}\n`,
            )
          } catch (err: unknown) {
            if (!isErrnoCode(err, 'ENOENT')) throw err
          }

          // Manifest commit succeeded -> best-effort unlink of the image file (never turn into 500).
          if (target) {
            const targetPath = resolveContainedPath(runtimeDir, target.filename, true)
            if (targetPath !== null) {
              imageEtagCache.delete(targetPath)
              await bestEffortRm(targetPath)
            }
          }
          return { status: 'ok', items: remaining }
        },
        signal,
      )
      if (outcome.status === 'disposed') {
        return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
      }
      return jsonResponse({ ok: true, deletedId: deleteId, items: outcome.items }, 200)
    }

    const deleted = await withWriteLock(async (): Promise<boolean> => {
      if (disposed) return false
      throwIfAborted(signal)
      let entries: string[]
      try {
        entries = await fsOps.readdir(runtimeDir)
      } catch (readdirError: unknown) {
        if (isErrnoCode(readdirError, 'ENOENT')) return true
        throw readdirError
      }

      throwIfAborted(signal)
      // Remove metadata/manifests first so state transitions atomically before best-effort image cleanup.
      const metaFiles = entries.filter(
        (entry) => entry === META_FILENAME || entry === LIBRARY_MANIFEST_FILENAME,
      )
      for (const metaFile of metaFiles) {
        await fsOps.rm(join(runtimeDir, metaFile), { force: true })
      }

      // Post-commit best-effort cleanup of image & temp files.
      imageEtagCache.clear()
      await Promise.all(
        entries
          .filter(
            (entry) =>
              CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry)
              || CLEANABLE_LIBRARY_IMAGE_PATTERN.test(entry)
              || CLEANABLE_TEMP_PATTERN.test(entry)
              || BACKUP_FILE_PATTERN.test(entry),
          )
          .map((target) => bestEffortRm(join(runtimeDir, target))),
      )
      return true
    }, signal)

    if (!deleted) {
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }
    return jsonResponse({ ok: true }, 200)
  }

  return {
    runtimeDir,
    maxBytes,
    maxLibraryItems,
    async handleRequest(request: Request): Promise<Response> {
      const method = request.method.toUpperCase()
      const signal = createRequestSignal(request.signal)
      try {
        if (method === 'GET' || method === 'HEAD') {
          return await handleGetOrHead(request, signal)
        }
        if (method === 'POST') {
          const url = new URL(request.url)
          if (url.searchParams.get('action') === 'delete') {
            return await handleDelete(request, signal)
          }
          return await handlePost(request, signal)
        }
        return new Response(null, {
          status: 405,
          headers: {
            Allow: 'GET, HEAD, POST',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      } catch (error: unknown) {
        if (error instanceof ServiceDisposedError || disposed) {
          return errorResponse(503, 'internal_error', {
            message: 'Wallpaper service is disposed.',
            headOnly: method === 'HEAD',
          })
        }
        if (isAbortLikeError(error)) {
          return errorResponse(499, 'internal_error', {
            message: 'Request aborted.',
            headOnly: method === 'HEAD',
          })
        }
        return errorResponse(500, 'internal_error', {
          message: 'Unexpected wallpaper service error.',
          headOnly: method === 'HEAD',
        })
      }
    },
    dispose(): void {
      if (disposed) return
      disposed = true
      imageEtagCache.clear()
      cachedBuiltinWallpapers.clear()
      disposeController.abort(new ServiceDisposedError())
    },
  }
}
