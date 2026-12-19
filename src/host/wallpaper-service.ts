/**
 * Production-hardened local wallpaper storage and HTTP handler for `@local/dsh-my-desktop`.
 *
 * Enforces strict MIME allowlist + binary magic-byte validation, streaming 25 MiB
 * body ceiling, atomic temp-file writes with stale extension cleanup, path-traversal
 * immunity, immutable/conditional caching, serialized mutations, and an up-to-8-item
 * multi-wallpaper library (`wallpapers.json`) alongside full legacy compatibility.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import {
  WALLPAPER_ALLOWED_MIMES,
  WALLPAPER_LIBRARY_MAX_ITEMS,
  WALLPAPER_MAX_BYTES,
  type WallpaperErrorResponse,
  type WallpaperLibraryItem,
  type WallpaperLibraryResponse,
  type WallpaperMeta,
  type WallpaperMime,
  type WallpaperUploadResponse,
} from '../shared/types.ts'

/** Extra headroom allowed for multipart/form-data boundary and headers around a max-size image. */
const MULTIPART_ENVELOPE_OVERHEAD_BYTES = 256 * 1024

/** Maximum bytes drained from an empty-expected DELETE body to preserve HTTP keep-alive. */
const DELETE_BODY_DRAIN_CAP_BYTES = 1024

/** Legacy single-wallpaper metadata filename stored inside `runtimeDir`. */
const META_FILENAME = 'wallpaper.meta.json'

/** Multi-wallpaper library manifest filename stored inside `runtimeDir`. */
const LIBRARY_MANIFEST_FILENAME = 'wallpapers.json'

/** Exact allowed legacy wallpaper filename pattern on disk. */
const SAFE_LEGACY_WALLPAPER_FILENAME_PATTERN = /^wallpaper\.(png|jpg|webp|gif|avif)$/

/** Exact allowed library wallpaper ID pattern (`wp-<hex>`). */
const SAFE_LIBRARY_ID_PATTERN = /^wp-[a-f0-9]{12,32}$/

/** Exact allowed library wallpaper filename pattern (`wp-<hex>.<ext>`). */
const SAFE_LIBRARY_FILENAME_PATTERN = /^wp-[a-f0-9]{12,32}\.(png|jpg|webp|gif|avif)$/

/** Stale legacy wallpaper image filenames cleaned up on replacement or deletion. */
const CLEANABLE_WALLPAPER_IMAGE_PATTERN = /^wallpaper\.(png|jpe?g|webp|gif|avif)$/i

/** Library wallpaper image filenames cleaned up on full DELETE. */
const CLEANABLE_LIBRARY_IMAGE_PATTERN = /^wp-[a-f0-9]{12,32}\.(png|jpe?g|webp|gif|avif)$/i

/** Temporary artifacts created by this service that are safe to remove on DELETE. */
const CLEANABLE_TEMP_PATTERN =
  /^(?:wallpaper\.(?:png|jpe?g|webp|gif|avif|meta\.json)|wallpapers\.json|wp-[a-f0-9]{12,32}\.(?:png|jpe?g|webp|gif|avif))\.tmp\..+$/i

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

/** Default max number of upload bodies buffered concurrently in memory. */
const DEFAULT_MAX_CONCURRENT_UPLOADS = 2

/** Default max number of queued uploads waiting before buffering starts. */
const DEFAULT_MAX_QUEUED_UPLOADS = 8

/** Options for constructing a `WallpaperService` instance. */
export interface WallpaperServiceOptions {
  /** Override storage directory (defaults to `<pluginRoot>/runtime`). */
  readonly runtimeDir?: string
  /** Optional built-in default wallpaper image served when no custom wallpaper is uploaded. */
  readonly defaultWallpaperPath?: string | null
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
  /** Injectable clock for deterministic `updatedAt` timestamps in tests. */
  readonly now?: () => Date
}

/** Host wallpaper HTTP service contract bound to `/api/my-desktop/wallpaper`. */
export interface WallpaperService {
  readonly runtimeDir: string
  readonly maxBytes: number
  readonly maxLibraryItems: number
  /** Handle one authenticated Fetch request (`GET`, `HEAD`, `POST`, `DELETE`). */
  handleRequest(request: Request): Promise<Response>
  /** Mark the service disposed so no new mutations start after plugin unload. */
  dispose(): void
}

class BodyTooLargeError extends Error {
  constructor() {
    super('Request body exceeds maximum allowed wallpaper size.')
    this.name = 'BodyTooLargeError'
  }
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
 * Resolve the default `<pluginRoot>/runtime` directory for wallpaper persistence.
 *
 * @param moduleUrl - `import.meta.url` of the calling host module.
 * @returns Absolute path to the runtime wallpaper directory.
 */
export function resolveDefaultRuntimeDir(moduleUrl: string = import.meta.url): string {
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

async function drainSmallBody(body: ReadableStream<Uint8Array> | null): Promise<void> {
  if (body === null || body.locked) return
  const reader = body.getReader()
  let readBytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return
      readBytes += value.byteLength
      if (readBytes > DELETE_BODY_DRAIN_CAP_BYTES) {
        await reader.cancel()
        return
      }
    }
  } catch (_drainError: unknown) {
    // Ignore disconnect errors while draining a bodyless DELETE stream.
  } finally {
    reader.releaseLock()
  }
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array> | null,
  limitBytes: number,
  signal?: AbortSignal,
): Promise<Uint8Array<ArrayBuffer>> {
  if (body === null) return new Uint8Array(0)
  const reader = body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      signal?.throwIfAborted()
      const { done, value } = await reader.read()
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

function parseWallpaperMeta(rawJson: string): WallpaperMeta | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch (_parseError: unknown) {
    return null
  }
  if (typeof parsed !== 'object' || parsed === null) return null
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
    return null
  }
  return {
    filename: candidate.filename,
    mime: candidate.mime,
    size: candidate.size,
    updatedAt: candidate.updatedAt,
    sha256: candidate.sha256,
  }
}

function parseLibraryManifest(rawJson: string): WallpaperLibraryItem[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch (_parseError: unknown) {
    return []
  }
  if (typeof parsed !== 'object' || parsed === null) return []
  const rawItems = (parsed as { readonly items?: unknown }).items
  if (!Array.isArray(rawItems)) return []

  const seenIds = new Set<string>()
  const items: WallpaperLibraryItem[] = []
  for (const entry of rawItems) {
    if (typeof entry !== 'object' || entry === null) continue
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
  return items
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

async function writeFileAtomic(targetPath: string, data: Uint8Array | string): Promise<void> {
  const tmpName = `${basename(targetPath)}.tmp.${process.pid}.${randomBytes(6).toString('hex')}`
  const tmpPath = join(dirname(targetPath), tmpName)
  try {
    await writeFile(tmpPath, data, { mode: 0o600 })
    await rename(tmpPath, targetPath)
  } catch (writeError: unknown) {
    await rm(tmpPath, { force: true }).catch(() => {
      // Best-effort cleanup of abandoned temp file after write/rename failure.
    })
    throw writeError
  }
}

/**
 * Create a self-contained wallpaper storage and HTTP request handler service.
 *
 * @param options - Optional storage directory, byte limit, library cap, and clock overrides.
 * @returns Configured `WallpaperService` instance.
 */
interface CachedDefaultWallpaper {
  readonly bytes: Uint8Array<ArrayBuffer>
  readonly mime: WallpaperMime
  readonly etag: string
  readonly mtimeMs: number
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

export function createWallpaperService(options: WallpaperServiceOptions = {}): WallpaperService {
  const runtimeDir = resolve(options.runtimeDir ?? resolveDefaultRuntimeDir(import.meta.url))
  const defaultWallpaperPath = options.defaultWallpaperPath ? resolve(options.defaultWallpaperPath) : null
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

  let disposed = false
  let activeReaders = 0
  let activeWriter = false
  const pendingReaders: Array<() => void> = []
  const pendingWriters: Array<() => void> = []

  let cachedDefaultWallpaper: CachedDefaultWallpaper | null = null

  let activeUploads = 0
  const pendingUploads: Array<{ readonly resolve: () => void; readonly reject: (error: unknown) => void }> = []

  async function acquireUploadSlot(signal?: AbortSignal): Promise<boolean> {
    signal?.throwIfAborted()
    if (activeUploads < maxConcurrentUploads) {
      activeUploads += 1
      return true
    }
    if (pendingUploads.length >= maxQueuedUploads) {
      return false
    }
    await new Promise<void>((resolveWait, rejectWait) => {
      if (!signal) {
        pendingUploads.push({ resolve: resolveWait, reject: rejectWait })
        return
      }
      const onAbort = (): void => {
        const idx = pendingUploads.indexOf(waiter)
        if (idx !== -1) pendingUploads.splice(idx, 1)
        const abortErr =
          signal.reason instanceof Error
            ? signal.reason
            : Object.assign(new Error('Request aborted.'), { name: 'AbortError' })
        rejectWait(abortErr)
      }
      const waiter = {
        resolve: () => {
          signal.removeEventListener('abort', onAbort)
          resolveWait()
        },
        reject: rejectWait,
      }
      pendingUploads.push(waiter)
      signal.addEventListener('abort', onAbort, { once: true })
    })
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
        nextWriter?.()
      }
      return
    }
    while (pendingReaders.length > 0) {
      activeReaders += 1
      const nextReader = pendingReaders.shift()
      nextReader?.()
    }
  }

  async function withReadLock<T>(operation: () => Promise<T>): Promise<T> {
    if (activeWriter || pendingWriters.length > 0) {
      await new Promise<void>((resolveWait) => {
        pendingReaders.push(resolveWait)
      })
    } else {
      activeReaders += 1
    }
    try {
      return await operation()
    } finally {
      activeReaders -= 1
      flushLockWaiters()
    }
  }

  async function withWriteLock<T>(operation: () => Promise<T>): Promise<T> {
    if (activeWriter || activeReaders > 0) {
      await new Promise<void>((resolveWait) => {
        pendingWriters.push(resolveWait)
      })
    } else {
      activeWriter = true
    }
    try {
      return await operation()
    } finally {
      activeWriter = false
      flushLockWaiters()
    }
  }

  async function readMetaStatus(): Promise<
    | { readonly status: 'none' }
    | { readonly status: 'invalid' }
    | { readonly status: 'ok'; readonly meta: WallpaperMeta }
  > {
    const metaPath = join(runtimeDir, META_FILENAME)
    let raw: string
    try {
      raw = await readFile(metaPath, 'utf8')
    } catch (readError: unknown) {
      if (isErrnoCode(readError, 'ENOENT')) return { status: 'none' }
      throw readError
    }
    const parsed = parseWallpaperMeta(raw)
    if (parsed === null) return { status: 'invalid' }
    return { status: 'ok', meta: parsed }
  }

  async function readExistingLibraryItems(): Promise<WallpaperLibraryItem[]> {
    const manifestPath = join(runtimeDir, LIBRARY_MANIFEST_FILENAME)
    let raw: string
    try {
      raw = await readFile(manifestPath, 'utf8')
    } catch (readError: unknown) {
      if (isErrnoCode(readError, 'ENOENT')) return []
      throw readError
    }
    const parsed = parseLibraryManifest(raw)
    const live: WallpaperLibraryItem[] = []
    for (const item of parsed) {
      const target = resolveContainedPath(runtimeDir, item.filename, true)
      if (target === null) continue
      try {
        const info = await lstat(target)
        if (info.isFile() && info.size > 0 && info.size <= maxBytes) {
          live.push(item)
        }
      } catch {
        // Skip entries whose disk file was manually deleted.
      }
    }
    return live
  }

  async function checkHasDefaultWallpaper(): Promise<boolean> {
    if (defaultWallpaperPath === null) return false
    try {
      // Use stat() so symlinked plugin asset layouts remain supported.
      const info = await stat(defaultWallpaperPath)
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
  ): Promise<Response> {
    const url = new URL(request.url)
    const versionParam = url.searchParams.get('v')
    const cacheControl =
      versionParam !== null && versionParam.length > 0
        ? 'public, max-age=31536000, immutable'
        : 'no-cache'
    let etag = `"${meta.sha256}"`

    let actualSize: number
    let bodyStream: ReadableStream<Uint8Array> | null = null
    try {
      const info = await lstat(imagePath)
      if (!info.isFile()) {
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      if (info.size > maxBytes) {
        return errorResponse(413, 'file_too_large', { maxBytes, headOnly: isHead })
      }
      actualSize = info.size
      if (actualSize !== meta.size) {
        const digest = await computeFileSha256Streaming(imagePath)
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
        // Open FD while holding the read lock so POSIX inode remains consistent even if replaced mid-stream.
        bodyStream = await openFileWebStream(imagePath)
      }
    } catch (fsError: unknown) {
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

  async function serveDefaultWallpaper(request: Request, targetPath: string, isHead: boolean): Promise<Response> {
    try {
      // Use stat() so symlinked plugin asset layouts work cleanly while tracking target file changes.
      const info = await stat(targetPath)
      if (!info.isFile() || info.size <= 0) {
        cachedDefaultWallpaper = null
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      if (info.size > maxBytes) {
        cachedDefaultWallpaper = null
        return errorResponse(413, 'file_too_large', { maxBytes, headOnly: isHead })
      }

      let entry = cachedDefaultWallpaper
      if (entry === null || entry.mtimeMs !== info.mtimeMs || entry.size !== info.size) {
        onDefaultWallpaperDiskRead?.()
        const buf = await readFile(targetPath)
        if (buf.byteLength > maxBytes) {
          cachedDefaultWallpaper = null
          return errorResponse(413, 'file_too_large', { maxBytes, headOnly: isHead })
        }
        const bytes = new Uint8Array(buf.byteLength)
        bytes.set(buf)
        const detectedMime = detectImageMime(bytes)
        if (detectedMime === null) {
          cachedDefaultWallpaper = null
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        const etag = `"${createHash('sha256').update(bytes).digest('hex')}"`
        entry = {
          bytes,
          mime: detectedMime,
          etag,
          mtimeMs: info.mtimeMs,
          size: info.size,
        }
        cachedDefaultWallpaper = entry
      }

      const cacheControl = 'no-cache'
      if (matchesIfNoneMatch(request.headers.get('if-none-match'), entry.etag)) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: entry.etag,
            'Cache-Control': cacheControl,
            'X-Content-Type-Options': 'nosniff',
            'X-My-Desktop-Wallpaper-Source': 'default',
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
        'X-My-Desktop-Wallpaper-Source': 'default',
      }
      if (isHead) {
        return new Response(null, { status: 200, headers })
      }
      return new Response(entry.bytes, { status: 200, headers })
    } catch (fsError: unknown) {
      if (isErrnoCode(fsError, 'ENOENT') || isErrnoCode(fsError, 'EISDIR') || isErrnoCode(fsError, 'ENOTDIR')) {
        cachedDefaultWallpaper = null
        return errorResponse(404, 'not_found', { headOnly: isHead })
      }
      throw fsError
    }
  }

  function handleGetOrHead(request: Request): Promise<Response> {
    return withReadLock(async () => {
      const isHead = request.method === 'HEAD'
      const url = new URL(request.url)

      // 1. Multi-wallpaper library listing: GET ?list=1
      if (!isHead && url.searchParams.get('list') === '1') {
        const [items, hasDefault] = await Promise.all([
          readExistingLibraryItems(),
          checkHasDefaultWallpaper(),
        ])
        const payload: WallpaperLibraryResponse = {
          ok: true,
          maxItems: maxLibraryItems,
          hasDefault,
          items,
        }
        return jsonResponse(payload, 200)
      }

      // 2. Explicit bundled default wallpaper request: GET/HEAD ?default=1
      if (url.searchParams.get('default') === '1') {
        if (defaultWallpaperPath === null) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        return serveDefaultWallpaper(request, defaultWallpaperPath, isHead)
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
        const entry = items.find((item) => item.id === requestedId)
        if (!entry) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        const imagePath = resolveContainedPath(runtimeDir, entry.filename, true)
        if (imagePath === null) {
          return errorResponse(404, 'not_found', { headOnly: isHead })
        }
        return serveImageFile(request, imagePath, entry, 'library', isHead)
      }

      // 4. Legacy active wallpaper (falls back to bundled default when none exists)
      const metaStatus = await readMetaStatus()
      if (metaStatus.status === 'none') {
        if (defaultWallpaperPath !== null) {
          return serveDefaultWallpaper(request, defaultWallpaperPath, isHead)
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
      return serveImageFile(request, imagePath, meta, 'custom', isHead)
    })
  }

  async function extractUploadedPayload(
    request: Request,
  ): Promise<
    | {
        readonly ok: true
        readonly declaredMime: string
        readonly bytes: Uint8Array
        readonly suggestedName?: string
      }
    | { readonly ok: false; readonly response: Response }
  > {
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
        rawBody = await readStreamBounded(request.body, envelopeLimit, request.signal)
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
      bytes = await readStreamBounded(request.body, maxBytes, request.signal)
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

  async function handlePost(request: Request): Promise<Response> {
    if (disposed) {
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }

    const acquired = await acquireUploadSlot(request.signal)
    if (!acquired) {
      await cancelBodySafely(request.body)
      return errorResponse(429, 'too_many_uploads', {
        message: 'Too many concurrent wallpaper uploads. Please retry shortly.',
        extraHeaders: { 'Retry-After': '1' },
      })
    }

    try {
      return await handlePostWithSlot(request)
    } finally {
      releaseUploadSlot()
    }
  }

  async function handlePostWithSlot(request: Request): Promise<Response> {
    if (disposed) {
      await cancelBodySafely(request.body)
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }

    const url = new URL(request.url)
    const isLibraryUpload = url.searchParams.get('library') === '1'

    const extracted = await extractUploadedPayload(request)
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
          await mkdir(runtimeDir, { recursive: true, mode: 0o700 })

          const existing = await readExistingLibraryItems()
          if (existing.length >= maxLibraryItems) {
            return { status: 'full' }
          }

          const id = `wp-${randomBytes(8).toString('hex')}`
          const filename = `${id}${extension}`
          const targetPath = join(runtimeDir, filename)
          await writeFileAtomic(targetPath, bytes)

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
          await writeFileAtomic(
            join(runtimeDir, LIBRARY_MANIFEST_FILENAME),
            `${JSON.stringify({ version: 1, items: nextItems }, null, 2)}\n`,
          )
          return { status: 'ok', item, items: nextItems }
        },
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

    // Legacy single-wallpaper upload path (preserves full backward compatibility)
    const filename = `wallpaper${extension}`
    const persisted = await withWriteLock(async (): Promise<WallpaperMeta | null> => {
      if (disposed) return null
      await mkdir(runtimeDir, { recursive: true, mode: 0o700 })

      const targetPath = join(runtimeDir, filename)
      await writeFileAtomic(targetPath, bytes)

      const meta: WallpaperMeta = {
        filename,
        mime: detectedMime,
        size: bytes.byteLength,
        updatedAt: now().toISOString(),
        sha256,
      }
      await writeFileAtomic(join(runtimeDir, META_FILENAME), `${JSON.stringify(meta, null, 2)}\n`)

      let entries: string[]
      try {
        entries = await readdir(runtimeDir)
      } catch (_readdirError: unknown) {
        entries = []
      }
      await Promise.all(
        entries
          .filter((entry) => entry !== filename && CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry))
          .map((stale) => rm(join(runtimeDir, stale), { force: true })),
      )
      return meta
    })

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

  async function handleDelete(request: Request): Promise<Response> {
    await drainSmallBody(request.body)
    if (disposed) {
      return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
    }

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
          const existing = await readExistingLibraryItems()
          const target = existing.find((item) => item.id === deleteId)
          const remaining = existing.filter((item) => item.id !== deleteId)
          if (target) {
            const targetPath = resolveContainedPath(runtimeDir, target.filename, true)
            if (targetPath !== null) {
              await rm(targetPath, { force: true })
            }
          }
          try {
            await mkdir(runtimeDir, { recursive: true, mode: 0o700 })
            await writeFileAtomic(
              join(runtimeDir, LIBRARY_MANIFEST_FILENAME),
              `${JSON.stringify({ version: 1, items: remaining }, null, 2)}\n`,
            )
          } catch (err: unknown) {
            if (!isErrnoCode(err, 'ENOENT')) throw err
          }
          return { status: 'ok', items: remaining }
        },
      )
      if (outcome.status === 'disposed') {
        return errorResponse(503, 'internal_error', { message: 'Wallpaper service is disposed.' })
      }
      return jsonResponse({ ok: true, deletedId: deleteId, items: outcome.items }, 200)
    }

    const deleted = await withWriteLock(async (): Promise<boolean> => {
      if (disposed) return false
      let entries: string[]
      try {
        entries = await readdir(runtimeDir)
      } catch (readdirError: unknown) {
        if (isErrnoCode(readdirError, 'ENOENT')) return true
        throw readdirError
      }

      await Promise.all(
        entries
          .filter(
            (entry) =>
              entry === META_FILENAME
              || entry === LIBRARY_MANIFEST_FILENAME
              || CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry)
              || CLEANABLE_LIBRARY_IMAGE_PATTERN.test(entry)
              || CLEANABLE_TEMP_PATTERN.test(entry),
          )
          .map((target) => rm(join(runtimeDir, target), { force: true })),
      )
      return true
    })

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
      try {
        if (method === 'GET' || method === 'HEAD') {
          return await handleGetOrHead(request)
        }
        if (method === 'POST') {
          return await handlePost(request)
        }
        if (method === 'DELETE') {
          return await handleDelete(request)
        }
        return new Response(null, {
          status: 405,
          headers: {
            Allow: 'GET, HEAD, POST, DELETE',
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        })
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') {
          return errorResponse(499, 'internal_error', { message: 'Request aborted.' })
        }
        return errorResponse(500, 'internal_error', {
          message: 'Unexpected wallpaper service error.',
        })
      }
    },
    dispose(): void {
      disposed = true
    },
  }
}
