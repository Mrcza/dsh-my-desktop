// src/shared/types.ts
var MY_DESKTOP_NAMESPACE = "dsh-my-desktop";
var WALLPAPER_API_PATH = "/api/my-desktop/wallpaper";
var WALLPAPER_MAX_BYTES = 25 * 1024 * 1024;
var WALLPAPER_LIBRARY_MAX_ITEMS = 8;
var WALLPAPER_ALLOWED_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif"
];
var CANONICAL_GRID_COLS = 6;

// src/host/config-schema.ts
import z from "@deepseek-ai/schemastery";
var DEFAULT_MY_DESKTOP_HOST_CONFIG = {
  openOnStartup: false,
  maxColumns: CANONICAL_GRID_COLS,
  autoAlign: false,
  layoutJson: "",
  backgroundJson: "",
  preferencesJson: "",
  iconOverridesJson: "{}",
  visibilityJson: "{}",
  displacedShortcutsJson: "[]"
};
function createMyDesktopConfigSchema(schemastery) {
  return schemastery.object({
    openOnStartup: schemastery.boolean().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.openOnStartup).description("Automatically open the MyDesktop desktop on DSH startup.").volatile(),
    maxColumns: schemastery.union([schemastery.const(5), schemastery.const(6), schemastery.const(8)]).default(DEFAULT_MY_DESKTOP_HOST_CONFIG.maxColumns).description("Maximum number of desktop columns shown on wide screens (5 spacious, 6 standard, or 8 compact).").volatile(),
    autoAlign: schemastery.boolean().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.autoAlign).description("Automatically keep desktop items compacted and aligned whenever layout changes.").volatile(),
    layoutJson: schemastery.string().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.layoutJson).description("Serialized DesktopLayoutV1 JSON persisted in canonical grid coordinates.").volatile(),
    backgroundJson: schemastery.string().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.backgroundJson).description("Serialized BackgroundConfig JSON (preset, local wallpaper fit mode, scrim, blur, vignette, saturation).").volatile(),
    preferencesJson: schemastery.string().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.preferencesJson).description("Serialized versioned MyDesktopPreferencesV1 JSON (light/dark wallpaper pair, appearance & dock preferences).").volatile(),
    iconOverridesJson: schemastery.string().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.iconOverridesJson).description("Serialized per-app icon title and palette overrides JSON.").volatile(),
    visibilityJson: schemastery.string().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.visibilityJson).description("Serialized hidden app and opted-in background plugin visibility lists JSON.").volatile(),
    displacedShortcutsJson: schemastery.string().default(DEFAULT_MY_DESKTOP_HOST_CONFIG.displacedShortcutsJson).description("Serialized original bindings of shortcuts displaced by MyDesktop for bidirectional restore.").volatile()
  });
}
var Config = createMyDesktopConfigSchema(z);

// src/host/wallpaper-service.ts
import { createHash, randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
var MULTIPART_ENVELOPE_OVERHEAD_BYTES = 256 * 1024;
var DELETE_BODY_DRAIN_CAP_BYTES = 1024;
var META_FILENAME = "wallpaper.meta.json";
var LIBRARY_MANIFEST_FILENAME = "wallpapers.json";
var SAFE_LEGACY_WALLPAPER_FILENAME_PATTERN = /^wallpaper\.(png|jpg|webp|gif|avif)$/;
var SAFE_LIBRARY_ID_PATTERN = /^wp-[a-f0-9]{12,32}$/;
var SAFE_LIBRARY_FILENAME_PATTERN = /^wp-[a-f0-9]{12,32}\.(png|jpg|webp|gif|avif)$/;
var CLEANABLE_WALLPAPER_IMAGE_PATTERN = /^wallpaper\.(png|jpe?g|webp|gif|avif)$/i;
var CLEANABLE_LIBRARY_IMAGE_PATTERN = /^wp-[a-f0-9]{12,32}\.(png|jpe?g|webp|gif|avif)$/i;
var CLEANABLE_TEMP_PATTERN = /^(?:wallpaper\.(?:png|jpe?g|webp|gif|avif|meta\.json)|wallpapers\.json|wp-[a-f0-9]{12,32}\.(?:png|jpe?g|webp|gif|avif))\.tmp\..+$/i;
var SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;
var MAX_WALLPAPER_NAME_LENGTH = 60;
var MIME_TO_EXTENSION = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif"
};
var ALLOWED_MIME_SET = new Set(WALLPAPER_ALLOWED_MIMES);
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var AVIF_DIRECT_BRANDS = /* @__PURE__ */ new Set(["avif", "avis"]);
var AVIF_CONTAINER_BRANDS = /* @__PURE__ */ new Set(["mif1", "msf1", "miaf"]);
var DEFAULT_WALLPAPER_FILENAME = "liang-FiatCar.jpeg";
var DEFAULT_MAX_CONCURRENT_UPLOADS = 2;
var DEFAULT_MAX_QUEUED_UPLOADS = 8;
var BodyTooLargeError = class extends Error {
  constructor() {
    super("Request body exceeds maximum allowed wallpaper size.");
    this.name = "BodyTooLargeError";
  }
};
function resolvePluginRootFromModuleUrl(moduleUrl) {
  const moduleDir = dirname(fileURLToPath(moduleUrl));
  const leaf = basename(moduleDir);
  if (leaf === "dist") {
    return dirname(moduleDir);
  }
  if (leaf === "host" && basename(dirname(moduleDir)) === "src") {
    return dirname(dirname(moduleDir));
  }
  return moduleDir;
}
function resolveDefaultRuntimeDir(moduleUrl = import.meta.url) {
  return join(resolvePluginRootFromModuleUrl(moduleUrl), "runtime");
}
function resolveDefaultWallpaperPath(moduleUrl = import.meta.url) {
  return join(resolvePluginRootFromModuleUrl(moduleUrl), "assets", DEFAULT_WALLPAPER_FILENAME);
}
function isAllowedMime(value) {
  return ALLOWED_MIME_SET.has(value);
}
function normalizeMediaType(raw) {
  if (!raw) return "";
  const semicolon = raw.indexOf(";");
  const base = semicolon === -1 ? raw : raw.slice(0, semicolon);
  return base.trim().toLowerCase();
}
function readAsciiFourCC(bytes, offset) {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0
  );
}
function hasPrefix(bytes, prefix) {
  if (bytes.byteLength < prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[i] !== prefix[i]) return false;
  }
  return true;
}
function isValidAvif(bytes) {
  if (bytes.byteLength < 16) return false;
  if (readAsciiFourCC(bytes, 4) !== "ftyp") return false;
  const rawBoxSize = (bytes[0] ?? 0) * 16777216 + ((bytes[1] ?? 0) << 16) + ((bytes[2] ?? 0) << 8) + (bytes[3] ?? 0);
  let headerOffset = 8;
  let boxEnd;
  if (rawBoxSize === 0) {
    boxEnd = bytes.byteLength;
  } else if (rawBoxSize === 1) {
    if (bytes.byteLength < 24) return false;
    const high = (bytes[8] ?? 0) * 16777216 + ((bytes[9] ?? 0) << 16) + ((bytes[10] ?? 0) << 8) + (bytes[11] ?? 0);
    if (high !== 0) return false;
    const low = (bytes[12] ?? 0) * 16777216 + ((bytes[13] ?? 0) << 16) + ((bytes[14] ?? 0) << 8) + (bytes[15] ?? 0);
    if (low < 24 || low > bytes.byteLength) return false;
    headerOffset = 16;
    boxEnd = low;
  } else {
    if (rawBoxSize < 16 || rawBoxSize > bytes.byteLength) return false;
    boxEnd = rawBoxSize;
  }
  if (boxEnd < headerOffset + 8) return false;
  const majorBrand = readAsciiFourCC(bytes, headerOffset);
  if (AVIF_DIRECT_BRANDS.has(majorBrand)) return true;
  if (!AVIF_CONTAINER_BRANDS.has(majorBrand)) return false;
  const compatibleStart = headerOffset + 8;
  const scanEnd = Math.min(boxEnd, compatibleStart + 512);
  for (let offset = compatibleStart; offset + 4 <= scanEnd; offset += 4) {
    const brand = readAsciiFourCC(bytes, offset);
    if (AVIF_DIRECT_BRANDS.has(brand)) return true;
  }
  return false;
}
function detectImageMime(bytes) {
  if (bytes.byteLength === 0) return null;
  if (hasPrefix(bytes, PNG_SIGNATURE)) {
    return "image/png";
  }
  if (bytes.byteLength >= 4 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) {
    return "image/jpeg";
  }
  if (bytes.byteLength >= 12 && readAsciiFourCC(bytes, 0) === "RIFF" && readAsciiFourCC(bytes, 8) === "WEBP") {
    return "image/webp";
  }
  if (bytes.byteLength >= 6) {
    const sig = String.fromCharCode(
      bytes[0] ?? 0,
      bytes[1] ?? 0,
      bytes[2] ?? 0,
      bytes[3] ?? 0,
      bytes[4] ?? 0,
      bytes[5] ?? 0
    );
    if (sig === "GIF87a" || sig === "GIF89a") {
      return "image/gif";
    }
  }
  if (isValidAvif(bytes)) {
    return "image/avif";
  }
  return null;
}
function jsonResponse(payload, status, extraHeaders) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}
function errorResponse(status, error, options) {
  const payload = {
    ok: false,
    error,
    ...options?.maxBytes === void 0 ? {} : { maxBytes: options.maxBytes },
    ...options?.maxItems === void 0 ? {} : { maxItems: options.maxItems },
    ...options?.message === void 0 ? {} : { message: options.message }
  };
  if (options?.headOnly) {
    return new Response(null, {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...options.extraHeaders
      }
    });
  }
  return jsonResponse(payload, status, options?.extraHeaders);
}
function parseDeclaredContentLength(request) {
  const raw = request.headers.get("content-length");
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}
async function cancelBodySafely(body) {
  if (body === null || body.locked) return;
  try {
    await body.cancel();
  } catch (_cancelError) {
  }
}
async function drainSmallBody(body) {
  if (body === null || body.locked) return;
  const reader = body.getReader();
  let readBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      readBytes += value.byteLength;
      if (readBytes > DELETE_BODY_DRAIN_CAP_BYTES) {
        await reader.cancel();
        return;
      }
    }
  } catch (_drainError) {
  } finally {
    reader.releaseLock();
  }
}
async function readStreamBounded(body, limitBytes, signal) {
  if (body === null) return new Uint8Array(0);
  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      signal?.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limitBytes) {
        await reader.cancel().catch(() => {
        });
        throw new BodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}
function isErrnoCode(error, code) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}
function isSafeLegacyWallpaperFilename(filename) {
  if (filename.length === 0) return false;
  if (filename.includes("\0") || filename.includes("/") || filename.includes("\\")) return false;
  if (basename(filename) !== filename) return false;
  return SAFE_LEGACY_WALLPAPER_FILENAME_PATTERN.test(filename);
}
function isSafeLibraryId(id) {
  return SAFE_LIBRARY_ID_PATTERN.test(id);
}
function isSafeLibraryFilename(filename) {
  if (filename.length === 0) return false;
  if (filename.includes("\0") || filename.includes("/") || filename.includes("\\")) return false;
  if (basename(filename) !== filename) return false;
  return SAFE_LIBRARY_FILENAME_PATTERN.test(filename);
}
function resolveContainedPath(runtimeDir, filename, allowLibraryPattern = false) {
  const safe = allowLibraryPattern ? isSafeLibraryFilename(filename) : isSafeLegacyWallpaperFilename(filename);
  if (!safe) return null;
  const root = resolve(runtimeDir);
  const target = resolve(root, filename);
  if (!target.startsWith(root + sep)) return null;
  return target;
}
function sanitizeDisplayName(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  const stripped = basename(raw.replace(/[\r\n\t\0]/gu, " ")).trim();
  if (stripped.length === 0) return fallback;
  return stripped.slice(0, MAX_WALLPAPER_NAME_LENGTH);
}
function parseWallpaperMeta(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch (_parseError) {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const candidate = parsed;
  if (typeof candidate.filename !== "string" || !isSafeLegacyWallpaperFilename(candidate.filename) || typeof candidate.mime !== "string" || !isAllowedMime(candidate.mime) || typeof candidate.size !== "number" || !Number.isFinite(candidate.size) || candidate.size <= 0 || typeof candidate.updatedAt !== "string" || typeof candidate.sha256 !== "string" || !SHA256_HEX_PATTERN.test(candidate.sha256)) {
    return null;
  }
  return {
    filename: candidate.filename,
    mime: candidate.mime,
    size: candidate.size,
    updatedAt: candidate.updatedAt,
    sha256: candidate.sha256
  };
}
function parseLibraryManifest(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch (_parseError) {
    return [];
  }
  if (typeof parsed !== "object" || parsed === null) return [];
  const rawItems = parsed.items;
  if (!Array.isArray(rawItems)) return [];
  const seenIds = /* @__PURE__ */ new Set();
  const items = [];
  for (const entry of rawItems) {
    if (typeof entry !== "object" || entry === null) continue;
    const candidate = entry;
    if (typeof candidate.id !== "string" || !isSafeLibraryId(candidate.id) || seenIds.has(candidate.id) || typeof candidate.filename !== "string" || !isSafeLibraryFilename(candidate.filename) || !candidate.filename.startsWith(`${candidate.id}.`) || typeof candidate.mime !== "string" || !isAllowedMime(candidate.mime) || typeof candidate.size !== "number" || !Number.isFinite(candidate.size) || candidate.size <= 0 || typeof candidate.updatedAt !== "string" || typeof candidate.sha256 !== "string" || !SHA256_HEX_PATTERN.test(candidate.sha256)) {
      continue;
    }
    seenIds.add(candidate.id);
    items.push({
      id: candidate.id,
      filename: candidate.filename,
      name: sanitizeDisplayName(
        typeof candidate.name === "string" ? candidate.name : void 0,
        candidate.filename
      ),
      mime: candidate.mime,
      size: candidate.size,
      updatedAt: candidate.updatedAt,
      sha256: candidate.sha256
    });
  }
  return items;
}
function matchesIfNoneMatch(headerValue, etag) {
  if (headerValue === null) return false;
  const trimmed = headerValue.trim();
  if (trimmed === "*") return true;
  for (const rawPart of trimmed.split(",")) {
    const token = rawPart.trim();
    if (token === etag || token === `W/${etag}`) return true;
  }
  return false;
}
async function writeFileAtomic(targetPath, data) {
  const tmpName = `${basename(targetPath)}.tmp.${process.pid}.${randomBytes(6).toString("hex")}`;
  const tmpPath = join(dirname(targetPath), tmpName);
  try {
    await writeFile(tmpPath, data, { mode: 384 });
    await rename(tmpPath, targetPath);
  } catch (writeError) {
    await rm(tmpPath, { force: true }).catch(() => {
    });
    throw writeError;
  }
}
async function computeFileSha256Streaming(filePath) {
  const hash = createHash("sha256");
  const stream = createReadStream(filePath);
  for await (const chunk of stream) {
    hash.update(chunk);
  }
  return hash.digest("hex");
}
async function openFileWebStream(filePath) {
  const nodeStream = createReadStream(filePath);
  await new Promise((resolveOpen, rejectOpen) => {
    const onOpen = () => {
      nodeStream.off("error", onError);
      resolveOpen();
    };
    const onError = (err) => {
      nodeStream.off("open", onOpen);
      rejectOpen(err);
    };
    nodeStream.once("open", onOpen);
    nodeStream.once("error", onError);
  });
  return Readable.toWeb(nodeStream);
}
function createWallpaperService(options = {}) {
  const runtimeDir = resolve(options.runtimeDir ?? resolveDefaultRuntimeDir(import.meta.url));
  const defaultWallpaperPath = options.defaultWallpaperPath ? resolve(options.defaultWallpaperPath) : null;
  const maxBytes = options.maxBytes ?? WALLPAPER_MAX_BYTES;
  const maxLibraryItems = Math.max(
    1,
    Math.floor(options.maxLibraryItems ?? WALLPAPER_LIBRARY_MAX_ITEMS)
  );
  const maxConcurrentUploads = Math.max(
    1,
    Math.floor(options.maxConcurrentUploads ?? DEFAULT_MAX_CONCURRENT_UPLOADS)
  );
  const maxQueuedUploads = Math.max(
    0,
    Math.floor(options.maxQueuedUploads ?? DEFAULT_MAX_QUEUED_UPLOADS)
  );
  const onDefaultWallpaperDiskRead = options.onDefaultWallpaperDiskRead;
  const now = options.now ?? (() => /* @__PURE__ */ new Date());
  let disposed = false;
  let activeReaders = 0;
  let activeWriter = false;
  const pendingReaders = [];
  const pendingWriters = [];
  let cachedDefaultWallpaper = null;
  let activeUploads = 0;
  const pendingUploads = [];
  async function acquireUploadSlot(signal) {
    signal?.throwIfAborted();
    if (activeUploads < maxConcurrentUploads) {
      activeUploads += 1;
      return true;
    }
    if (pendingUploads.length >= maxQueuedUploads) {
      return false;
    }
    await new Promise((resolveWait, rejectWait) => {
      if (!signal) {
        pendingUploads.push({ resolve: resolveWait, reject: rejectWait });
        return;
      }
      const onAbort = () => {
        const idx = pendingUploads.indexOf(waiter);
        if (idx !== -1) pendingUploads.splice(idx, 1);
        const abortErr = signal.reason instanceof Error ? signal.reason : Object.assign(new Error("Request aborted."), { name: "AbortError" });
        rejectWait(abortErr);
      };
      const waiter = {
        resolve: () => {
          signal.removeEventListener("abort", onAbort);
          resolveWait();
        },
        reject: rejectWait
      };
      pendingUploads.push(waiter);
      signal.addEventListener("abort", onAbort, { once: true });
    });
    return true;
  }
  function releaseUploadSlot() {
    const next = pendingUploads.shift();
    if (next) {
      next.resolve();
      return;
    }
    activeUploads = Math.max(0, activeUploads - 1);
  }
  function flushLockWaiters() {
    if (activeWriter) return;
    if (pendingWriters.length > 0) {
      if (activeReaders === 0) {
        activeWriter = true;
        const nextWriter = pendingWriters.shift();
        nextWriter?.();
      }
      return;
    }
    while (pendingReaders.length > 0) {
      activeReaders += 1;
      const nextReader = pendingReaders.shift();
      nextReader?.();
    }
  }
  async function withReadLock(operation) {
    if (activeWriter || pendingWriters.length > 0) {
      await new Promise((resolveWait) => {
        pendingReaders.push(resolveWait);
      });
    } else {
      activeReaders += 1;
    }
    try {
      return await operation();
    } finally {
      activeReaders -= 1;
      flushLockWaiters();
    }
  }
  async function withWriteLock(operation) {
    if (activeWriter || activeReaders > 0) {
      await new Promise((resolveWait) => {
        pendingWriters.push(resolveWait);
      });
    } else {
      activeWriter = true;
    }
    try {
      return await operation();
    } finally {
      activeWriter = false;
      flushLockWaiters();
    }
  }
  async function readMetaStatus() {
    const metaPath = join(runtimeDir, META_FILENAME);
    let raw;
    try {
      raw = await readFile(metaPath, "utf8");
    } catch (readError) {
      if (isErrnoCode(readError, "ENOENT")) return { status: "none" };
      throw readError;
    }
    const parsed = parseWallpaperMeta(raw);
    if (parsed === null) return { status: "invalid" };
    return { status: "ok", meta: parsed };
  }
  async function readExistingLibraryItems() {
    const manifestPath = join(runtimeDir, LIBRARY_MANIFEST_FILENAME);
    let raw;
    try {
      raw = await readFile(manifestPath, "utf8");
    } catch (readError) {
      if (isErrnoCode(readError, "ENOENT")) return [];
      throw readError;
    }
    const parsed = parseLibraryManifest(raw);
    const live = [];
    for (const item of parsed) {
      const target = resolveContainedPath(runtimeDir, item.filename, true);
      if (target === null) continue;
      try {
        const info = await lstat(target);
        if (info.isFile() && info.size > 0 && info.size <= maxBytes) {
          live.push(item);
        }
      } catch {
      }
    }
    return live;
  }
  async function checkHasDefaultWallpaper() {
    if (defaultWallpaperPath === null) return false;
    try {
      const info = await stat(defaultWallpaperPath);
      return info.isFile() && info.size > 0 && info.size <= maxBytes;
    } catch {
      return false;
    }
  }
  async function serveImageFile(request, imagePath, meta, sourceHeader, isHead) {
    const url = new URL(request.url);
    const versionParam = url.searchParams.get("v");
    const cacheControl = versionParam !== null && versionParam.length > 0 ? "public, max-age=31536000, immutable" : "no-cache";
    let etag = `"${meta.sha256}"`;
    let actualSize;
    let bodyStream = null;
    try {
      const info = await lstat(imagePath);
      if (!info.isFile()) {
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      if (info.size > maxBytes) {
        return errorResponse(413, "file_too_large", { maxBytes, headOnly: isHead });
      }
      actualSize = info.size;
      if (actualSize !== meta.size) {
        const digest = await computeFileSha256Streaming(imagePath);
        etag = `"${digest}"`;
      }
      if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: etag,
            "Cache-Control": cacheControl,
            "X-Content-Type-Options": "nosniff"
          }
        });
      }
      if (!isHead) {
        bodyStream = await openFileWebStream(imagePath);
      }
    } catch (fsError) {
      if (isErrnoCode(fsError, "ENOENT") || isErrnoCode(fsError, "EISDIR") || isErrnoCode(fsError, "ENOTDIR")) {
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      throw fsError;
    }
    const headers = {
      "Content-Type": meta.mime,
      "Content-Length": String(actualSize),
      ETag: etag,
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "X-My-Desktop-Wallpaper-Source": sourceHeader
    };
    if (isHead) {
      return new Response(null, { status: 200, headers });
    }
    return new Response(bodyStream, { status: 200, headers });
  }
  async function serveDefaultWallpaper(request, targetPath, isHead) {
    try {
      const info = await stat(targetPath);
      if (!info.isFile() || info.size <= 0) {
        cachedDefaultWallpaper = null;
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      if (info.size > maxBytes) {
        cachedDefaultWallpaper = null;
        return errorResponse(413, "file_too_large", { maxBytes, headOnly: isHead });
      }
      let entry = cachedDefaultWallpaper;
      if (entry === null || entry.mtimeMs !== info.mtimeMs || entry.size !== info.size) {
        onDefaultWallpaperDiskRead?.();
        const buf = await readFile(targetPath);
        if (buf.byteLength > maxBytes) {
          cachedDefaultWallpaper = null;
          return errorResponse(413, "file_too_large", { maxBytes, headOnly: isHead });
        }
        const bytes = new Uint8Array(buf.byteLength);
        bytes.set(buf);
        const detectedMime = detectImageMime(bytes);
        if (detectedMime === null) {
          cachedDefaultWallpaper = null;
          return errorResponse(404, "not_found", { headOnly: isHead });
        }
        const etag = `"${createHash("sha256").update(bytes).digest("hex")}"`;
        entry = {
          bytes,
          mime: detectedMime,
          etag,
          mtimeMs: info.mtimeMs,
          size: info.size
        };
        cachedDefaultWallpaper = entry;
      }
      const cacheControl = "no-cache";
      if (matchesIfNoneMatch(request.headers.get("if-none-match"), entry.etag)) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: entry.etag,
            "Cache-Control": cacheControl,
            "X-Content-Type-Options": "nosniff",
            "X-My-Desktop-Wallpaper-Source": "default"
          }
        });
      }
      const headers = {
        "Content-Type": entry.mime,
        "Content-Length": String(entry.bytes.byteLength),
        ETag: entry.etag,
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "X-My-Desktop-Wallpaper-Source": "default"
      };
      if (isHead) {
        return new Response(null, { status: 200, headers });
      }
      return new Response(entry.bytes, { status: 200, headers });
    } catch (fsError) {
      if (isErrnoCode(fsError, "ENOENT") || isErrnoCode(fsError, "EISDIR") || isErrnoCode(fsError, "ENOTDIR")) {
        cachedDefaultWallpaper = null;
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      throw fsError;
    }
  }
  function handleGetOrHead(request) {
    return withReadLock(async () => {
      const isHead = request.method === "HEAD";
      const url = new URL(request.url);
      if (!isHead && url.searchParams.get("list") === "1") {
        const [items, hasDefault] = await Promise.all([
          readExistingLibraryItems(),
          checkHasDefaultWallpaper()
        ]);
        const payload = {
          ok: true,
          maxItems: maxLibraryItems,
          hasDefault,
          items
        };
        return jsonResponse(payload, 200);
      }
      if (url.searchParams.get("default") === "1") {
        if (defaultWallpaperPath === null) {
          return errorResponse(404, "not_found", { headOnly: isHead });
        }
        return serveDefaultWallpaper(request, defaultWallpaperPath, isHead);
      }
      const requestedId = url.searchParams.get("id");
      if (requestedId !== null) {
        if (!isSafeLibraryId(requestedId)) {
          return errorResponse(400, "invalid_id", {
            message: "Invalid wallpaper library ID.",
            headOnly: isHead
          });
        }
        const items = await readExistingLibraryItems();
        const entry = items.find((item) => item.id === requestedId);
        if (!entry) {
          return errorResponse(404, "not_found", { headOnly: isHead });
        }
        const imagePath2 = resolveContainedPath(runtimeDir, entry.filename, true);
        if (imagePath2 === null) {
          return errorResponse(404, "not_found", { headOnly: isHead });
        }
        return serveImageFile(request, imagePath2, entry, "library", isHead);
      }
      const metaStatus = await readMetaStatus();
      if (metaStatus.status === "none") {
        if (defaultWallpaperPath !== null) {
          return serveDefaultWallpaper(request, defaultWallpaperPath, isHead);
        }
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      if (metaStatus.status === "invalid") {
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      const meta = metaStatus.meta;
      const imagePath = resolveContainedPath(runtimeDir, meta.filename, false);
      if (imagePath === null) {
        return errorResponse(404, "not_found", { headOnly: isHead });
      }
      return serveImageFile(request, imagePath, meta, "custom", isHead);
    });
  }
  async function extractUploadedPayload(request) {
    const rawContentType = request.headers.get("content-type") ?? "";
    const mediaType = normalizeMediaType(rawContentType);
    const declaredLength = parseDeclaredContentLength(request);
    if (mediaType === "multipart/form-data") {
      const envelopeLimit = maxBytes + MULTIPART_ENVELOPE_OVERHEAD_BYTES;
      if (declaredLength !== null && declaredLength > envelopeLimit) {
        await cancelBodySafely(request.body);
        return { ok: false, response: errorResponse(413, "file_too_large", { maxBytes }) };
      }
      let rawBody;
      try {
        rawBody = await readStreamBounded(request.body, envelopeLimit, request.signal);
      } catch (readError) {
        if (readError instanceof BodyTooLargeError) {
          return { ok: false, response: errorResponse(413, "file_too_large", { maxBytes }) };
        }
        throw readError;
      }
      if (rawBody.byteLength === 0) {
        return { ok: false, response: errorResponse(400, "empty_body", { message: "Request body is empty." }) };
      }
      let formData;
      try {
        const boundedRequest = new Request(request.url, {
          method: "POST",
          headers: { "content-type": rawContentType },
          body: rawBody
        });
        formData = await boundedRequest.formData();
      } catch (_formError) {
        return {
          ok: false,
          response: errorResponse(400, "invalid_image", { message: "Malformed multipart/form-data payload." })
        };
      }
      let fileEntry = null;
      const preferred = formData.get("file");
      if (preferred instanceof Blob) {
        fileEntry = preferred;
      } else {
        for (const [, value] of formData.entries()) {
          if (value instanceof Blob) {
            fileEntry = value;
            break;
          }
        }
      }
      if (fileEntry === null) {
        return {
          ok: false,
          response: errorResponse(400, "empty_body", { message: "No image file field found in multipart payload." })
        };
      }
      const partMime = normalizeMediaType(fileEntry.type);
      if (partMime.length > 0 && partMime !== "application/octet-stream" && !isAllowedMime(partMime)) {
        return {
          ok: false,
          response: errorResponse(415, "unsupported_media_type", {
            message: `Unsupported wallpaper media type: ${partMime}`
          })
        };
      }
      if (fileEntry.size > maxBytes) {
        return { ok: false, response: errorResponse(413, "file_too_large", { maxBytes }) };
      }
      if (fileEntry.size === 0) {
        return { ok: false, response: errorResponse(400, "empty_body", { message: "Uploaded image file is empty." }) };
      }
      const bytes2 = new Uint8Array(await fileEntry.arrayBuffer());
      if (bytes2.byteLength > maxBytes) {
        return { ok: false, response: errorResponse(413, "file_too_large", { maxBytes }) };
      }
      const fileName = "name" in fileEntry && typeof fileEntry.name === "string" ? fileEntry.name : void 0;
      return { ok: true, declaredMime: partMime, bytes: bytes2, suggestedName: fileName };
    }
    if (!isAllowedMime(mediaType)) {
      await cancelBodySafely(request.body);
      return {
        ok: false,
        response: errorResponse(415, "unsupported_media_type", {
          message: mediaType.length > 0 ? `Unsupported wallpaper Content-Type: ${mediaType}` : "Missing or unsupported Content-Type header."
        })
      };
    }
    if (declaredLength !== null && declaredLength > maxBytes) {
      await cancelBodySafely(request.body);
      return { ok: false, response: errorResponse(413, "file_too_large", { maxBytes }) };
    }
    let bytes;
    try {
      bytes = await readStreamBounded(request.body, maxBytes, request.signal);
    } catch (readError) {
      if (readError instanceof BodyTooLargeError) {
        return { ok: false, response: errorResponse(413, "file_too_large", { maxBytes }) };
      }
      throw readError;
    }
    if (bytes.byteLength === 0) {
      return { ok: false, response: errorResponse(400, "empty_body", { message: "Request body is empty." }) };
    }
    return { ok: true, declaredMime: mediaType, bytes };
  }
  async function handlePost(request) {
    if (disposed) {
      return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
    }
    const acquired = await acquireUploadSlot(request.signal);
    if (!acquired) {
      await cancelBodySafely(request.body);
      return errorResponse(429, "too_many_uploads", {
        message: "Too many concurrent wallpaper uploads. Please retry shortly.",
        extraHeaders: { "Retry-After": "1" }
      });
    }
    try {
      return await handlePostWithSlot(request);
    } finally {
      releaseUploadSlot();
    }
  }
  async function handlePostWithSlot(request) {
    if (disposed) {
      await cancelBodySafely(request.body);
      return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
    }
    const url = new URL(request.url);
    const isLibraryUpload = url.searchParams.get("library") === "1";
    const extracted = await extractUploadedPayload(request);
    if (!extracted.ok) {
      return extracted.response;
    }
    const { declaredMime, bytes, suggestedName } = extracted;
    const detectedMime = detectImageMime(bytes);
    if (detectedMime === null) {
      if (declaredMime.length === 0 || declaredMime === "application/octet-stream") {
        return errorResponse(415, "unsupported_media_type", {
          message: "Uploaded file does not match a supported image format."
        });
      }
      return errorResponse(400, "invalid_image", {
        message: "Uploaded bytes do not match a valid PNG, JPEG, WebP, GIF, or AVIF image signature."
      });
    }
    if (declaredMime.length > 0 && declaredMime !== "application/octet-stream" && declaredMime !== detectedMime) {
      return errorResponse(400, "invalid_image", {
        message: `Image signature (${detectedMime}) does not match declared Content-Type (${declaredMime}).`
      });
    }
    const extension = MIME_TO_EXTENSION[detectedMime];
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    if (isLibraryUpload) {
      const requestedName = url.searchParams.get("name") ?? suggestedName;
      const outcome = await withWriteLock(
        async () => {
          if (disposed) return { status: "disposed" };
          await mkdir(runtimeDir, { recursive: true, mode: 448 });
          const existing = await readExistingLibraryItems();
          if (existing.length >= maxLibraryItems) {
            return { status: "full" };
          }
          const id = `wp-${randomBytes(8).toString("hex")}`;
          const filename2 = `${id}${extension}`;
          const targetPath = join(runtimeDir, filename2);
          await writeFileAtomic(targetPath, bytes);
          const item = {
            id,
            filename: filename2,
            name: sanitizeDisplayName(requestedName, filename2),
            mime: detectedMime,
            size: bytes.byteLength,
            updatedAt: now().toISOString(),
            sha256
          };
          const nextItems = [item, ...existing];
          await writeFileAtomic(
            join(runtimeDir, LIBRARY_MANIFEST_FILENAME),
            `${JSON.stringify({ version: 1, items: nextItems }, null, 2)}
`
          );
          return { status: "ok", item, items: nextItems };
        }
      );
      if (outcome.status === "disposed") {
        return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
      }
      if (outcome.status === "full") {
        return errorResponse(409, "library_full", {
          maxItems: maxLibraryItems,
          message: `Wallpaper library limit (${maxLibraryItems}) reached. Delete an existing wallpaper first.`
        });
      }
      const payload2 = {
        ok: true,
        id: outcome.item.id,
        name: outcome.item.name,
        filename: outcome.item.filename,
        mime: outcome.item.mime,
        size: outcome.item.size,
        updatedAt: outcome.item.updatedAt,
        sha256: outcome.item.sha256,
        items: outcome.items
      };
      return jsonResponse(payload2, 200);
    }
    const filename = `wallpaper${extension}`;
    const persisted = await withWriteLock(async () => {
      if (disposed) return null;
      await mkdir(runtimeDir, { recursive: true, mode: 448 });
      const targetPath = join(runtimeDir, filename);
      await writeFileAtomic(targetPath, bytes);
      const meta = {
        filename,
        mime: detectedMime,
        size: bytes.byteLength,
        updatedAt: now().toISOString(),
        sha256
      };
      await writeFileAtomic(join(runtimeDir, META_FILENAME), `${JSON.stringify(meta, null, 2)}
`);
      let entries;
      try {
        entries = await readdir(runtimeDir);
      } catch (_readdirError) {
        entries = [];
      }
      await Promise.all(
        entries.filter((entry) => entry !== filename && CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry)).map((stale) => rm(join(runtimeDir, stale), { force: true }))
      );
      return meta;
    });
    if (persisted === null) {
      return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
    }
    const payload = {
      ok: true,
      filename: persisted.filename,
      mime: persisted.mime,
      size: persisted.size,
      updatedAt: persisted.updatedAt,
      sha256: persisted.sha256
    };
    return jsonResponse(payload, 200);
  }
  async function handleDelete(request) {
    await drainSmallBody(request.body);
    if (disposed) {
      return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
    }
    const url = new URL(request.url);
    const deleteId = url.searchParams.get("id");
    if (deleteId !== null) {
      if (!isSafeLibraryId(deleteId)) {
        return errorResponse(400, "invalid_id", { message: "Invalid wallpaper library ID." });
      }
      const outcome = await withWriteLock(
        async () => {
          if (disposed) return { status: "disposed" };
          const existing = await readExistingLibraryItems();
          const target = existing.find((item) => item.id === deleteId);
          const remaining = existing.filter((item) => item.id !== deleteId);
          if (target) {
            const targetPath = resolveContainedPath(runtimeDir, target.filename, true);
            if (targetPath !== null) {
              await rm(targetPath, { force: true });
            }
          }
          try {
            await mkdir(runtimeDir, { recursive: true, mode: 448 });
            await writeFileAtomic(
              join(runtimeDir, LIBRARY_MANIFEST_FILENAME),
              `${JSON.stringify({ version: 1, items: remaining }, null, 2)}
`
            );
          } catch (err) {
            if (!isErrnoCode(err, "ENOENT")) throw err;
          }
          return { status: "ok", items: remaining };
        }
      );
      if (outcome.status === "disposed") {
        return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
      }
      return jsonResponse({ ok: true, deletedId: deleteId, items: outcome.items }, 200);
    }
    const deleted = await withWriteLock(async () => {
      if (disposed) return false;
      let entries;
      try {
        entries = await readdir(runtimeDir);
      } catch (readdirError) {
        if (isErrnoCode(readdirError, "ENOENT")) return true;
        throw readdirError;
      }
      await Promise.all(
        entries.filter(
          (entry) => entry === META_FILENAME || entry === LIBRARY_MANIFEST_FILENAME || CLEANABLE_WALLPAPER_IMAGE_PATTERN.test(entry) || CLEANABLE_LIBRARY_IMAGE_PATTERN.test(entry) || CLEANABLE_TEMP_PATTERN.test(entry)
        ).map((target) => rm(join(runtimeDir, target), { force: true }))
      );
      return true;
    });
    if (!deleted) {
      return errorResponse(503, "internal_error", { message: "Wallpaper service is disposed." });
    }
    return jsonResponse({ ok: true }, 200);
  }
  return {
    runtimeDir,
    maxBytes,
    maxLibraryItems,
    async handleRequest(request) {
      const method = request.method.toUpperCase();
      try {
        if (method === "GET" || method === "HEAD") {
          return await handleGetOrHead(request);
        }
        if (method === "POST") {
          return await handlePost(request);
        }
        if (method === "DELETE") {
          return await handleDelete(request);
        }
        return new Response(null, {
          status: 405,
          headers: {
            Allow: "GET, HEAD, POST, DELETE",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff"
          }
        });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          return errorResponse(499, "internal_error", { message: "Request aborted." });
        }
        return errorResponse(500, "internal_error", {
          message: "Unexpected wallpaper service error."
        });
      }
    },
    dispose() {
      disposed = true;
    }
  };
}

// src/host/index.ts
var name = MY_DESKTOP_NAMESPACE;
function apply(ctx) {
  ctx.inject(["connection"], (connCtx) => {
    const service = createWallpaperService({
      runtimeDir: resolveDefaultRuntimeDir(import.meta.url),
      defaultWallpaperPath: resolveDefaultWallpaperPath(import.meta.url)
    });
    connCtx.effect(
      () => () => {
        service.dispose();
      },
      `${MY_DESKTOP_NAMESPACE}: wallpaper-service`
    );
    connCtx.effect(
      () => connCtx.connection.fetch.register({
        path: WALLPAPER_API_PATH,
        methods: ["GET", "HEAD", "POST", "DELETE"],
        requestBody: "streaming",
        fetch: (request) => service.handleRequest(request)
      }),
      `${MY_DESKTOP_NAMESPACE}: ${WALLPAPER_API_PATH}`
    );
  });
}
export {
  Config,
  DEFAULT_MY_DESKTOP_HOST_CONFIG,
  DEFAULT_WALLPAPER_FILENAME,
  MIME_TO_EXTENSION,
  apply,
  createMyDesktopConfigSchema,
  createWallpaperService,
  detectImageMime,
  name,
  resolveDefaultRuntimeDir,
  resolveDefaultWallpaperPath,
  resolvePluginRootFromModuleUrl
};
//# sourceMappingURL=host.js.map
