/**
 * Host-side DeepSeek API balance proxy, credential resolver, and daily spend
 * tracker (`UTC+8` Beijing Time) for `dsh-my-desktop`.
 *
 * Security & persistence guarantees:
 * - Never exposes raw or masked API keys in HTTP responses, logs, or error messages.
 * - Never writes or persists any API key inside `$DSH_HOME/data/dsh-my-desktop`.
 * - Resolves keys strictly read-only from DSH's `$DSH_HOME/.credentials.yaml` -> `DEEPSEEK_API_KEY`.
 * - Tracks daily consumption with exact BigInt micro-units (`10^6`) keyed by
 *   Beijing calendar date, key fingerprint, and currency; top-ups never offset spend.
 * - Serializes ledger writes with atomic temp-file + rename commits and aborts
 *   in-flight upstream requests on `dispose()`.
 */
import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import {
  formatBeijingDate,
  formatMicrosToDecimal,
  parseDecimalToMicros,
} from '../shared/deepseek-pricing.ts'
import type {
  DeepSeekBalanceErrorCode,
  DeepSeekBalanceInfo,
  DeepSeekBalanceSnapshot,
  DeepSeekCredentialSource,
  DshHostContext,
  DshHostCredentialsService,
  DshHostDeepSeekAccountService,
} from '../shared/types.ts'
import type { ResolveDefaultRuntimeDirOptions } from './wallpaper-service.ts'

const USAGE_LEDGER_FILENAME = 'deepseek-usage.json'
const DEFAULT_UPSTREAM_URL = 'https://api.deepseek.com/user/balance'
const DEFAULT_CACHE_TTL_MS = 10_000
const UPSTREAM_TIMEOUT_MS = 12_000
const MAX_API_KEY_LENGTH = 512
const MAX_LEDGER_RECORDS = 32

interface DeepSeekDailyRecord {
  readonly date: string
  readonly currency: string
  readonly baselineMicros: string
  readonly lastMicros: string
  readonly spentMicros: string
  readonly topUpMicros: string
  readonly grantedBalance: string
  readonly toppedUpBalance: string
  readonly isAvailable: boolean
  readonly updatedAt: string
}

interface UsageLedgerFile {
  readonly version: 1
  readonly records: Record<string, DeepSeekDailyRecord>
}

interface ResolvedCredential {
  readonly source: DeepSeekCredentialSource
  readonly apiKey: string
  readonly fingerprint: string
}

interface CacheEntry {
  readonly fingerprint: string
  readonly expiresAtMs: number
  readonly snapshot: DeepSeekBalanceSnapshot
}

/** Construction options for {@link createDeepSeekBalanceService}. */
export interface DeepSeekBalanceServiceOptions {
  /** Override mutable plugin data directory (`$DSH_HOME/data/dsh-my-desktop`). */
  readonly runtimeDir: string
  /** Override DSH home directory containing `.credentials.yaml`. */
  readonly dshHome: string
  /** Override environment variables (defaults to `process.env`). */
  readonly env?: Readonly<Record<string, string | undefined>>
  /** Optional getter for DSH's native `ctx.credentials` Cordis service. */
  readonly getCredentials?: () => DshHostCredentialsService | undefined
  /** Optional getter for DSH Desktop's `deepseekAccount` signed-in account service. */
  readonly getDeepSeekAccount?: () => DshHostDeepSeekAccountService | undefined
  /** Optional sanitized logger (never logs API key contents). */
  readonly logger?: DshHostContext['logger']
  /** Injectable Fetch implementation for deterministic tests. */
  readonly fetchFn?: typeof fetch
  /** Injectable clock for deterministic Beijing-date rollovers in tests. */
  readonly now?: () => Date
  /** Positive upstream response cache TTL in milliseconds (defaults to `10_000`). */
  readonly cacheTtlMs?: number
  /** Override upstream balance URL (defaults to `https://api.deepseek.com/user/balance`). */
  readonly upstreamUrl?: string
}

/** Host DeepSeek balance HTTP service contract bound to `/api/my-desktop/deepseek-balance`. */
export interface DeepSeekBalanceService {
  readonly runtimeDir: string
  readonly dshHome: string
  handleRequest(request: Request): Promise<Response>
  dispose(): void
}

/**
 * Resolve `$DSH_HOME`, falling back to `~/.dsh` when unset or blank.
 */
export function resolveDefaultDshHome(options?: ResolveDefaultRuntimeDirOptions): string {
  const env = options?.env ?? process.env
  const rawDshHome = env.DSH_HOME?.trim()
  if (rawDshHome && rawDshHome.length > 0) {
    return resolve(rawDshHome)
  }
  const baseHome = options?.homeDir?.trim() || homedir()
  return join(resolve(baseHome), '.dsh')
}

function fingerprintApiKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex').slice(0, 16)
}

function isValidApiKeyString(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false
  const trimmed = raw.trim()
  if (trimmed.length === 0 || trimmed.length > MAX_API_KEY_LENGTH) return false
  if (/[\s\u0000-\u001f\u007f]/u.test(trimmed)) return false
  return true
}

function stripYamlScalar(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed.length === 0) return ''
  const first = trimmed[0]
  if (first === '"' || first === "'") {
    const endQuote = trimmed.indexOf(first, 1)
    if (endQuote > 0) {
      return trimmed.slice(1, endQuote).trim()
    }
    return trimmed.slice(1).trim()
  }
  // Strip unquoted inline comments preceded by whitespace.
  const commentMatch = /\s+#/u.exec(trimmed)
  const withoutComment = commentMatch ? trimmed.slice(0, commentMatch.index) : trimmed
  return withoutComment.trim()
}

function isUsableYamlSecret(value: string): boolean {
  if (!isValidApiKeyString(value)) return false
  if (value === 'null' || value === '~' || value === 'true' || value === 'false') return false
  if (/^\*+$/u.test(value)) return false
  if (/^\$\{.+\}$/u.test(value)) return false
  if (/^(env|enc|dpapi|keychain|ref):/iu.test(value)) return false
  if (/^redacted$/iu.test(value)) return false
  return true
}

const POSIX_ENV_REF_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/u
const DEFAULT_DEEPSEEK_CREDENTIAL_REF = 'DEEPSEEK_API_KEY'

const FLAT_DEEPSEEK_API_KEY_NAMES = new Set([
  'deepseek_api_key',
  'deepseek-api-key',
  'deepseekapikey',
])

const NESTED_API_KEY_FIELDS = new Set([
  'apikey',
  'api_key',
  'api-key',
])

/**
 * Extract an optional custom `apiKeyEnv` reference name configured under a
 * `deepseek:` provider block in `$DSH_HOME/settings.yaml`.
 */
export function extractDeepSeekApiKeyRefFromSettingsYaml(yamlText: string): string | null {
  if (typeof yamlText !== 'string' || yamlText.trim().length === 0) return null

  const lines = yamlText.split(/\r?\n/u)
  const stack: Array<{ readonly indent: number; readonly key: string }> = []

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (trimmed.length === 0 || trimmed.startsWith('#') || trimmed === '---' || trimmed === '...') {
      continue
    }
    if (trimmed.startsWith('-')) continue

    const indent = rawLine.length - rawLine.trimStart().length
    const colonIdx = trimmed.indexOf(':')
    if (colonIdx <= 0) continue

    const key = stripYamlScalar(trimmed.slice(0, colonIdx)).toLowerCase()
    const value = stripYamlScalar(trimmed.slice(colonIdx + 1))

    while (stack.length > 0 && stack[stack.length - 1]!.indent >= indent) {
      stack.pop()
    }

    if (value.length === 0) {
      stack.push({ indent, key })
      continue
    }

    const insideDeepSeekBlock = stack.some((entry) => entry.key === 'deepseek')
    if (insideDeepSeekBlock && (key === 'apikeyenv' || key === 'api_key_env')) {
      if (POSIX_ENV_REF_PATTERN.test(value)) {
        return value
      }
    }
  }

  return null
}

/**
 * Parse a dotenv file (`$DSH_HOME/.env`) and return the first usable value
 * matching `refNames` in priority order.
 */
export function extractEnvValue(
  dotenvText: string,
  refNames: readonly string[] = [DEFAULT_DEEPSEEK_CREDENTIAL_REF],
): string | null {
  if (typeof dotenvText !== 'string' || dotenvText.trim().length === 0) return null

  const found = new Map<string, string>()
  for (const rawLine of dotenvText.split(/\r?\n/u)) {
    const trimmed = rawLine.trim()
    if (trimmed.length === 0 || trimmed.startsWith('#')) continue
    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed
    const eqIdx = normalized.indexOf('=')
    if (eqIdx <= 0) continue
    const key = normalized.slice(0, eqIdx).trim()
    if (!POSIX_ENV_REF_PATTERN.test(key)) continue
    const value = stripYamlScalar(normalized.slice(eqIdx + 1))
    if (isUsableYamlSecret(value) && !found.has(key)) {
      found.set(key, value)
    }
  }

  for (const ref of refNames) {
    const hit = found.get(ref)
    if (hit !== undefined) return hit
  }
  return null
}

/**
 * Fault-tolerant line-based extractor for DeepSeek API keys from `$DSH_HOME/.credentials.yaml`.
 *
 * Handles both standard CLI flat mappings (`DEEPSEEK_API_KEY: sk-...`) and DSH
 * Desktop structured files (`version: 1`, `refs: { DEEPSEEK_API_KEY: sk-... }`),
 * while strictly ignoring `records:` entries (plugin/session tokens) and
 * encrypted/reference placeholder wrappers.
 */
export function extractDeepSeekKeyFromCredentialsYaml(
  yamlText: string,
  preferredRefs: readonly string[] = [DEFAULT_DEEPSEEK_CREDENTIAL_REF],
): string | null {
  if (typeof yamlText !== 'string' || yamlText.trim().length === 0) return null

  const normalizedPreferred = preferredRefs
    .map((ref) => ref.trim().toLowerCase())
    .filter((ref) => ref.length > 0)
  const preferredMatches = new Map<string, string>()
  let flatDeepSeekMatch: string | null = null
  let nestedDeepSeekMatch: string | null = null

  const lines = yamlText.split(/\r?\n/u)
  const stack: Array<{ readonly indent: number; readonly key: string }> = []

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (trimmed.length === 0 || trimmed.startsWith('#') || trimmed === '---' || trimmed === '...') {
      continue
    }
    if (trimmed.startsWith('-')) continue

    const indent = rawLine.length - rawLine.trimStart().length
    const colonIdx = trimmed.indexOf(':')
    if (colonIdx <= 0) continue

    const key = stripYamlScalar(trimmed.slice(0, colonIdx)).toLowerCase()
    const value = stripYamlScalar(trimmed.slice(colonIdx + 1))

    while (stack.length > 0 && stack[stack.length - 1]!.indent >= indent) {
      stack.pop()
    }

    if (value.length === 0) {
      stack.push({ indent, key })
      continue
    }

    // Never read plugin/session tokens stored inside top-level `records:`.
    if (stack.length > 0 && stack[0]!.key === 'records') {
      continue
    }

    if (!isUsableYamlSecret(value)) continue

    const isRefScope =
      stack.length === 0 || (stack.length === 1 && stack[0]!.key === 'refs')

    if (isRefScope) {
      if (normalizedPreferred.includes(key) && !preferredMatches.has(key)) {
        preferredMatches.set(key, value)
        continue
      }
      if (FLAT_DEEPSEEK_API_KEY_NAMES.has(key) && flatDeepSeekMatch === null) {
        flatDeepSeekMatch = value
        continue
      }
    }

    const parent = stack[stack.length - 1]
    if (parent?.key === 'deepseek' && NESTED_API_KEY_FIELDS.has(key)) {
      if (nestedDeepSeekMatch === null) {
        nestedDeepSeekMatch = value
      }
    }
  }

  for (const ref of normalizedPreferred) {
    const hit = preferredMatches.get(ref)
    if (hit !== undefined) return hit
  }

  return flatDeepSeekMatch ?? nestedDeepSeekMatch
}

function jsonResponse(body: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

async function atomicWriteJson(filePath: string, data: unknown): Promise<void> {
  const dir = dirname(filePath)
  await mkdir(dir, { recursive: true })
  const tmpPath = `${filePath}.tmp.${randomBytes(6).toString('hex')}`
  const content = `${JSON.stringify(data, null, 2)}\n`
  try {
    await writeFile(tmpPath, content, { encoding: 'utf8', mode: 0o644 })
    await rename(tmpPath, filePath)
  } catch (error) {
    await rm(tmpPath, { force: true }).catch(() => {})
    throw error
  }
}

async function readJsonFile<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await readFile(filePath, 'utf8')
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function parseUpstreamBalances(payload: unknown): {
  readonly isAvailable: boolean
  readonly balances: readonly DeepSeekBalanceInfo[]
  readonly primary: DeepSeekBalanceInfo | null
} | null {
  if (typeof payload !== 'object' || payload === null) return null
  const record = payload as Record<string, unknown>
  if (!Array.isArray(record.balance_infos)) return null

  const balances: DeepSeekBalanceInfo[] = []
  for (const entry of record.balance_infos) {
    if (typeof entry !== 'object' || entry === null) continue
    const row = entry as Record<string, unknown>
    const currency = typeof row.currency === 'string' && row.currency.trim().length > 0
      ? row.currency.trim().toUpperCase()
      : 'CNY'
    const totalBalance = typeof row.total_balance === 'string' ? row.total_balance.trim() : ''
    const grantedBalance = typeof row.granted_balance === 'string' ? row.granted_balance.trim() : '0.00'
    const toppedUpBalance = typeof row.topped_up_balance === 'string' ? row.topped_up_balance.trim() : '0.00'
    if (parseDecimalToMicros(totalBalance) === null) continue
    balances.push({
      currency,
      totalBalance,
      grantedBalance: parseDecimalToMicros(grantedBalance) !== null ? grantedBalance : '0.00',
      toppedUpBalance: parseDecimalToMicros(toppedUpBalance) !== null ? toppedUpBalance : '0.00',
    })
  }

  const primary = balances.find((b) => b.currency === 'CNY') ?? balances[0] ?? null
  return {
    isAvailable: Boolean(record.is_available),
    balances,
    primary,
  }
}

function buildEmptySnapshot(
  todayDate: string,
  cred: ResolvedCredential | null,
  extra?: Partial<Pick<DeepSeekBalanceSnapshot, 'error' | 'errorCode'>>,
): DeepSeekBalanceSnapshot {
  return {
    ok: true,
    configured: cred !== null,
    source: cred?.source ?? 'none',
    isAvailable: null,
    currency: null,
    totalBalance: null,
    grantedBalance: null,
    toppedUpBalance: null,
    balances: [],
    spentToday: null,
    topUpToday: null,
    baselineBalance: null,
    todayDate,
    updatedAt: null,
    ...(extra?.error !== undefined ? { error: extra.error } : {}),
    ...(extra?.errorCode !== undefined ? { errorCode: extra.errorCode } : {}),
  }
}

function snapshotFromRecord(
  cred: ResolvedCredential,
  record: DeepSeekDailyRecord,
  todayDate: string,
  balances: readonly DeepSeekBalanceInfo[] = [],
  extra?: {
    readonly cached?: boolean
    readonly error?: string
    readonly errorCode?: DeepSeekBalanceErrorCode
  },
): DeepSeekBalanceSnapshot {
  const isToday = record.date === todayDate
  const lastMicros = parseDecimalToMicros(formatMicrosToDecimal(BigInt(record.lastMicros), 2, 6)) ?? 0n
  const totalBalance = formatMicrosToDecimal(lastMicros, 2, 4)
  const spentToday = isToday ? formatMicrosToDecimal(BigInt(record.spentMicros), 2, 4) : '0.00'
  const topUpToday = isToday ? formatMicrosToDecimal(BigInt(record.topUpMicros), 2, 4) : '0.00'
  const baselineBalance = isToday
    ? formatMicrosToDecimal(BigInt(record.baselineMicros), 2, 4)
    : totalBalance

  return {
    ok: true,
    configured: true,
    source: cred.source,
    isAvailable: record.isAvailable,
    currency: record.currency,
    totalBalance,
    grantedBalance: record.grantedBalance,
    toppedUpBalance: record.toppedUpBalance,
    balances:
      balances.length > 0
        ? balances
        : [
            {
              currency: record.currency,
              totalBalance,
              grantedBalance: record.grantedBalance,
              toppedUpBalance: record.toppedUpBalance,
            },
          ],
    spentToday,
    topUpToday,
    baselineBalance,
    todayDate,
    updatedAt: record.updatedAt,
    ...(extra?.cached ? { cached: true } : {}),
    ...(extra?.error !== undefined ? { error: extra.error } : {}),
    ...(extra?.errorCode !== undefined ? { errorCode: extra.errorCode } : {}),
  }
}

function findLatestRecordForFingerprint(
  records: Readonly<Record<string, DeepSeekDailyRecord>>,
  fingerprint: string,
): DeepSeekDailyRecord | null {
  const prefix = `${fingerprint}:`
  const cny = records[`${prefix}CNY`]
  if (cny && isValidDailyRecord(cny)) return cny
  let latest: DeepSeekDailyRecord | null = null
  for (const [key, value] of Object.entries(records)) {
    if (!key.startsWith(prefix) || !isValidDailyRecord(value)) continue
    if (latest === null || value.updatedAt > latest.updatedAt) {
      latest = value
    }
  }
  return latest
}

function isValidDailyRecord(value: unknown): value is DeepSeekDailyRecord {
  if (typeof value !== 'object' || value === null) return false
  const rec = value as Record<string, unknown>
  if (
    typeof rec.date !== 'string' ||
    typeof rec.currency !== 'string' ||
    typeof rec.baselineMicros !== 'string' ||
    typeof rec.lastMicros !== 'string' ||
    typeof rec.spentMicros !== 'string' ||
    typeof rec.topUpMicros !== 'string' ||
    typeof rec.grantedBalance !== 'string' ||
    typeof rec.toppedUpBalance !== 'string' ||
    typeof rec.updatedAt !== 'string'
  ) {
    return false
  }
  try {
    BigInt(rec.baselineMicros)
    BigInt(rec.lastMicros)
    BigInt(rec.spentMicros)
    BigInt(rec.topUpMicros)
    return true
  } catch {
    return false
  }
}

function sanitizeLedgerFile(raw: unknown): UsageLedgerFile {
  const records: Record<string, DeepSeekDailyRecord> = {}
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as Record<string, unknown>
    if (typeof obj.records === 'object' && obj.records !== null) {
      for (const [k, v] of Object.entries(obj.records as Record<string, unknown>)) {
        if (isValidDailyRecord(v)) {
          records[k] = v
        }
      }
    }
  }
  return { version: 1, records }
}

function pruneLedgerRecords(records: Record<string, DeepSeekDailyRecord>): void {
  const entries = Object.entries(records)
  if (entries.length <= MAX_LEDGER_RECORDS) return
  entries.sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))
  for (let i = MAX_LEDGER_RECORDS; i < entries.length; i += 1) {
    delete records[entries[i]![0]]
  }
}

/**
 * Create a Host DeepSeek balance & daily spend service instance.
 */
export function createDeepSeekBalanceService(
  options: DeepSeekBalanceServiceOptions,
): DeepSeekBalanceService {
  const runtimeDir = resolve(options.runtimeDir)
  const dshHome = resolve(options.dshHome)
  const ledgerPath = join(runtimeDir, USAGE_LEDGER_FILENAME)
  const credentialsYamlPath = join(dshHome, '.credentials.yaml')
  const settingsYamlPath = join(dshHome, 'settings.yaml')
  const dotenvPath = join(dshHome, '.env')
  const env = options.env ?? process.env
  const getCredentials = options.getCredentials
  const getDeepSeekAccount = options.getDeepSeekAccount
  const logger = options.logger
  const fetchFn = options.fetchFn ?? globalThis.fetch
  const now = options.now ?? (() => new Date())
  const cacheTtlMs = options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS
  const upstreamUrl = options.upstreamUrl ?? DEFAULT_UPSTREAM_URL

  let disposed = false
  let cache: CacheEntry | null = null
  let inFlight: { readonly fingerprint: string; readonly promise: Promise<DeepSeekBalanceSnapshot> } | null = null
  let lockChain: Promise<void> = Promise.resolve()
  const activeControllers = new Set<AbortController>()

  const withLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    const previous = lockChain
    let release!: () => void
    lockChain = new Promise<void>((res) => {
      release = res
    })
    await previous
    try {
      return await fn()
    } finally {
      release()
    }
  }

  const resolveCandidateRefs = async (): Promise<readonly string[]> => {
    const refs: string[] = []
    try {
      const settingsYaml = await readFile(settingsYamlPath, 'utf8')
      const customRef = extractDeepSeekApiKeyRefFromSettingsYaml(settingsYaml)
      if (customRef) {
        refs.push(customRef)
      }
    } catch {
      // Missing or unreadable `settings.yaml` falls back to default ref name.
    }
    if (!refs.includes(DEFAULT_DEEPSEEK_CREDENTIAL_REF)) {
      refs.push(DEFAULT_DEEPSEEK_CREDENTIAL_REF)
    }
    return refs
  }

  const resolveCredential = async (): Promise<ResolvedCredential | null> => {
    const candidateRefs = await resolveCandidateRefs()

    // 1. Prefer DSH's native `ctx.credentials` Cordis service (handles all schemas & hot-reload)
    const credService = getCredentials?.()
    if (credService) {
      for (const ref of candidateRefs) {
        try {
          const hit =
            typeof credService.resolve === 'function'
              ? await credService.resolve(ref)
              : typeof credService.get === 'function'
                ? await credService.get(ref)
                : undefined
          const rawValue = typeof hit === 'string' ? hit : hit?.value
          if (rawValue && isUsableYamlSecret(rawValue.trim())) {
            const apiKey = rawValue.trim()
            const hitSource = typeof hit === 'object' && hit !== null ? hit.source : undefined
            return {
              source: hitSource === 'env' ? 'env' : 'dsh-credentials',
              apiKey,
              fingerprint: fingerprintApiKey(apiKey),
            }
          }
        } catch {
          // Service unavailable or ref rejected; continue trying remaining refs/fallbacks.
        }
      }
    }

    // 2. Fallback: direct read of DSH's `.credentials.yaml` (flat or `refs:` section; ignores `records:`)
    try {
      const yaml = await readFile(credentialsYamlPath, 'utf8')
      const extracted = extractDeepSeekKeyFromCredentialsYaml(yaml, candidateRefs)
      if (extracted !== null) {
        return {
          source: 'dsh-credentials',
          apiKey: extracted,
          fingerprint: fingerprintApiKey(extracted),
        }
      }
    } catch {
      // Missing or unreadable `.credentials.yaml` falls through cleanly to `.env` / process env.
    }

    // 3. Fallback: `$DSH_HOME/.env`
    try {
      const dotenv = await readFile(dotenvPath, 'utf8')
      const extracted = extractEnvValue(dotenv, candidateRefs)
      if (extracted !== null) {
        return {
          source: 'env',
          apiKey: extracted,
          fingerprint: fingerprintApiKey(extracted),
        }
      }
    } catch {
      // Missing or unreadable `.env` falls through cleanly to process env.
    }

    // 4. Fallback: process environment variables
    for (const ref of candidateRefs) {
      const envKey = env[ref]
      if (isValidApiKeyString(envKey) && isUsableYamlSecret(envKey.trim())) {
        const apiKey = envKey.trim()
        return {
          source: 'env',
          apiKey,
          fingerprint: fingerprintApiKey(apiKey),
        }
      }
    }

    return null
  }

  const loadLedger = async (): Promise<UsageLedgerFile> => {
    const raw = await readJsonFile<unknown>(ledgerPath)
    return sanitizeLedgerFile(raw)
  }

  const getAccountFingerprint = (): string => {
    let accountId: string | number | null = null
    try {
      const account = getDeepSeekAccount?.()
      const state = typeof account?.getState === 'function' ? account.getState() : null
      accountId = state?.userId ?? state?.profile?.userId ?? null
    } catch {
      accountId = null
    }
    return fingerprintApiKey(`dsh-account:${accountId === null ? 'default' : String(accountId)}`)
  }

  const recordBalanceInLedger = async (args: {
    readonly fingerprint: string
    readonly currency: string
    readonly currentMicros: bigint
    readonly grantedBalance: string
    readonly toppedUpBalance: string
    readonly isAvailable: boolean
    readonly todayDate: string
    readonly nowIso: string
  }): Promise<DeepSeekDailyRecord> => {
    return withLock(async () => {
      const ledger = await loadLedger()
      const recordKey = `${args.fingerprint}:${args.currency}`
      const existing = ledger.records[recordKey]

      let nextRecord: DeepSeekDailyRecord
      if (!existing || existing.date !== args.todayDate) {
        nextRecord = {
          date: args.todayDate,
          currency: args.currency,
          baselineMicros: String(args.currentMicros),
          lastMicros: String(args.currentMicros),
          spentMicros: '0',
          topUpMicros: '0',
          grantedBalance: args.grantedBalance,
          toppedUpBalance: args.toppedUpBalance,
          isAvailable: args.isAvailable,
          updatedAt: args.nowIso,
        }
      } else {
        const prevMicros = BigInt(existing.lastMicros)
        const delta = args.currentMicros - prevMicros
        let spentMicros = BigInt(existing.spentMicros)
        let topUpMicros = BigInt(existing.topUpMicros)
        if (delta < 0n) {
          spentMicros += -delta
        } else if (delta > 0n) {
          topUpMicros += delta
        }
        nextRecord = {
          date: args.todayDate,
          currency: args.currency,
          baselineMicros: existing.baselineMicros,
          lastMicros: String(args.currentMicros),
          spentMicros: String(spentMicros),
          topUpMicros: String(topUpMicros),
          grantedBalance: args.grantedBalance,
          toppedUpBalance: args.toppedUpBalance,
          isAvailable: args.isAvailable,
          updatedAt: args.nowIso,
        }
      }

      ledger.records[recordKey] = nextRecord
      pruneLedgerRecords(ledger.records)
      await atomicWriteJson(ledgerPath, ledger)
      return nextRecord
    })
  }

  const fetchAccountBalance = async (): Promise<DeepSeekBalanceSnapshot | null> => {
    const account = getDeepSeekAccount?.()
    if (!account || typeof account.getBalance !== 'function') {
      return null
    }

    const currentNow = now()
    const todayDate = formatBeijingDate(currentNow)
    const nowIso = currentNow.toISOString()

    let timeoutId: ReturnType<typeof setTimeout> | undefined
    let result: Awaited<ReturnType<NonNullable<DshHostDeepSeekAccountService['getBalance']>>>
    try {
      const balancePromise = account.getBalance({
        version: env.DSH_CLIENT_VERSION || env.DSH_VERSION || 'unknown',
        locale: env.DSH_LOCALE || 'zh_CN',
        timezoneOffsetSeconds: -currentNow.getTimezoneOffset() * 60,
      })
      const timeoutPromise = new Promise<null>((res) => {
        timeoutId = setTimeout(() => res(null), UPSTREAM_TIMEOUT_MS)
      })
      result = await Promise.race([balancePromise, timeoutPromise])
    } catch {
      return null
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId)
    }

    if (!result || result.status !== 'ready') {
      return null
    }

    const parseWalletList = (raw: unknown): Array<{ readonly currency: string; readonly micros: bigint }> => {
      if (!Array.isArray(raw)) return []
      const out: Array<{ readonly currency: string; readonly micros: bigint }> = []
      for (const entry of raw) {
        if (typeof entry !== 'object' || entry === null) continue
        const w = entry as { readonly currency?: unknown; readonly balance?: unknown }
        if (w.balance === undefined || w.balance === null) continue
        const micros = parseDecimalToMicros(String(w.balance))
        if (micros === null) continue
        const currency =
          typeof w.currency === 'string' && w.currency.trim().length > 0
            ? w.currency.trim().toUpperCase()
            : 'CNY'
        out.push({ currency, micros })
      }
      return out
    }

    const normWallets = parseWalletList(result.value)
    const bonusWallets = parseWalletList(result.bonusWallets)
    const allWallets = [...normWallets, ...bonusWallets]
    if (allWallets.length === 0) {
      return null
    }

    // Priority: nonzero CNY -> first nonzero -> any CNY -> first wallet
    const nonzero = allWallets.filter((w) => w.micros > 0n)
    const picked =
      nonzero.find((w) => w.currency === 'CNY') ??
      nonzero[0] ??
      allWallets.find((w) => w.currency === 'CNY') ??
      allWallets[0]!
    const currency = picked.currency

    let rechargeMicros = 0n
    for (const w of normWallets) {
      if (w.currency === currency) rechargeMicros += w.micros
    }
    let bonusMicros = 0n
    for (const w of bonusWallets) {
      if (w.currency === currency) bonusMicros += w.micros
    }
    const totalMicros = rechargeMicros + bonusMicros
    const grantedBalance = formatMicrosToDecimal(bonusMicros, 2, 4)
    const toppedUpBalance = formatMicrosToDecimal(rechargeMicros, 2, 4)
    const totalBalance = formatMicrosToDecimal(totalMicros, 2, 4)
    const fingerprint = getAccountFingerprint()
    const accountCred: ResolvedCredential = {
      source: 'dsh-account',
      apiKey: '',
      fingerprint,
    }

    const updatedRecord = await recordBalanceInLedger({
      fingerprint,
      currency,
      currentMicros: totalMicros,
      grantedBalance,
      toppedUpBalance,
      isAvailable: totalMicros > 0n,
      todayDate,
      nowIso,
    })

    const balances: readonly DeepSeekBalanceInfo[] = [
      {
        currency,
        totalBalance,
        grantedBalance,
        toppedUpBalance,
      },
    ]
    const snapshot = snapshotFromRecord(accountCred, updatedRecord, todayDate, balances)
    cache = {
      fingerprint,
      expiresAtMs: now().getTime() + cacheTtlMs,
      snapshot,
    }
    return snapshot
  }

  const buildStatusSnapshot = async (): Promise<DeepSeekBalanceSnapshot> => {
    const todayDate = formatBeijingDate(now())
    const cred = await resolveCredential()
    const ledger = await loadLedger()

    if (cred !== null) {
      const record = findLatestRecordForFingerprint(ledger.records, cred.fingerprint)
      if (record !== null) {
        return snapshotFromRecord(cred, record, todayDate, [], { cached: true })
      }
    }

    const hasAccount = typeof getDeepSeekAccount?.()?.getBalance === 'function'
    if (hasAccount) {
      const accountFp = getAccountFingerprint()
      const accountCred: ResolvedCredential = {
        source: 'dsh-account',
        apiKey: '',
        fingerprint: accountFp,
      }
      const record = findLatestRecordForFingerprint(ledger.records, accountFp)
      if (record !== null) {
        return snapshotFromRecord(accountCred, record, todayDate, [], { cached: true })
      }
      if (cred === null) {
        return buildEmptySnapshot(todayDate, accountCred)
      }
    }

    if (cred === null) {
      return buildEmptySnapshot(todayDate, null, { errorCode: 'no_key' })
    }
    return buildEmptySnapshot(todayDate, cred)
  }

  const fetchLiveBalance = async (cred: ResolvedCredential): Promise<DeepSeekBalanceSnapshot> => {
    const currentNow = now()
    const todayDate = formatBeijingDate(currentNow)
    const nowIso = currentNow.toISOString()

    const controller = new AbortController()
    activeControllers.add(controller)
    const timeoutId = setTimeout(() => {
      controller.abort()
    }, UPSTREAM_TIMEOUT_MS)

    try {
      const response = await fetchFn(upstreamUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${cred.apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      })

      if (response.status === 401 || response.status === 403) {
        logger?.warn('[dsh-my-desktop] DeepSeek balance API rejected credential', {
          source: cred.source,
          httpStatus: response.status,
        })
        return buildEmptySnapshot(todayDate, cred, {
          errorCode: 'invalid_key',
          error: 'DeepSeek API rejected the configured key.',
        })
      }

      if (response.status === 429) {
        const ledger = await loadLedger()
        const existing = findLatestRecordForFingerprint(ledger.records, cred.fingerprint)
        if (existing) {
          return snapshotFromRecord(cred, existing, todayDate, [], {
            cached: true,
            errorCode: 'rate_limited',
            error: 'DeepSeek API rate limit reached.',
          })
        }
        return buildEmptySnapshot(todayDate, cred, {
          errorCode: 'rate_limited',
          error: 'DeepSeek API rate limit reached.',
        })
      }

      if (!response.ok) {
        const ledger = await loadLedger()
        const existing = findLatestRecordForFingerprint(ledger.records, cred.fingerprint)
        const errorMsg = `DeepSeek API returned HTTP ${response.status}.`
        if (existing) {
          return snapshotFromRecord(cred, existing, todayDate, [], {
            cached: true,
            errorCode: 'upstream_error',
            error: errorMsg,
          })
        }
        return buildEmptySnapshot(todayDate, cred, {
          errorCode: 'upstream_error',
          error: errorMsg,
        })
      }

      let rawPayload: unknown
      try {
        rawPayload = await response.json()
      } catch {
        return buildEmptySnapshot(todayDate, cred, {
          errorCode: 'upstream_error',
          error: 'Invalid JSON response from DeepSeek balance API.',
        })
      }

      const parsed = parseUpstreamBalances(rawPayload)
      if (!parsed || !parsed.primary) {
        return buildEmptySnapshot(todayDate, cred, {
          errorCode: 'upstream_error',
          error: 'Unexpected payload structure from DeepSeek balance API.',
        })
      }

      const primary = parsed.primary
      const currentMicros = parseDecimalToMicros(primary.totalBalance) ?? 0n

      const updatedRecord = await recordBalanceInLedger({
        fingerprint: cred.fingerprint,
        currency: primary.currency,
        currentMicros,
        grantedBalance: primary.grantedBalance,
        toppedUpBalance: primary.toppedUpBalance,
        isAvailable: parsed.isAvailable,
        todayDate,
        nowIso,
      })

      const snapshot = snapshotFromRecord(cred, updatedRecord, todayDate, parsed.balances)
      cache = {
        fingerprint: cred.fingerprint,
        expiresAtMs: now().getTime() + cacheTtlMs,
        snapshot,
      }
      return snapshot
    } catch {
      const ledger = await loadLedger()
      const existing = findLatestRecordForFingerprint(ledger.records, cred.fingerprint)
      const errorMsg = 'Unable to reach DeepSeek balance API.'
      if (existing) {
        return snapshotFromRecord(cred, existing, todayDate, [], {
          cached: true,
          errorCode: 'network_error',
          error: errorMsg,
        })
      }
      return buildEmptySnapshot(todayDate, cred, {
        errorCode: 'network_error',
        error: errorMsg,
      })
    } finally {
      clearTimeout(timeoutId)
      activeControllers.delete(controller)
    }
  }

  const getBalanceSnapshot = async (force: boolean): Promise<DeepSeekBalanceSnapshot> => {
    const todayDate = formatBeijingDate(now())
    const cred = await resolveCredential()
    const hasAccount = typeof getDeepSeekAccount?.()?.getBalance === 'function'
    const expectedCacheFingerprint = cred?.fingerprint ?? (hasAccount ? getAccountFingerprint() : null)
    const nowMs = now().getTime()

    if (
      !force &&
      cache !== null &&
      expectedCacheFingerprint !== null &&
      (cache.fingerprint === expectedCacheFingerprint ||
        (hasAccount && cache.fingerprint === getAccountFingerprint())) &&
      cache.snapshot.todayDate === todayDate &&
      nowMs < cache.expiresAtMs
    ) {
      return {
        ...cache.snapshot,
        cached: true,
      }
    }

    const inFlightKey = expectedCacheFingerprint ?? 'dual:none'
    if (!force && inFlight !== null && inFlight.fingerprint === inFlightKey) {
      return inFlight.promise
    }

    const runDualRoute = async (): Promise<DeepSeekBalanceSnapshot> => {
      let keySnapshot: DeepSeekBalanceSnapshot | null = null
      if (cred !== null) {
        keySnapshot = await fetchLiveBalance(cred)
        if (keySnapshot.totalBalance !== null && !keySnapshot.errorCode) {
          return keySnapshot
        }
      }

      // Fallback to DSH Desktop's signed-in DeepSeek Account service
      if (hasAccount) {
        const accountSnapshot = await fetchAccountBalance()
        if (accountSnapshot !== null) {
          return accountSnapshot
        }
      }

      if (keySnapshot !== null) {
        return keySnapshot
      }

      cache = null
      return buildEmptySnapshot(todayDate, null, { errorCode: 'no_key' })
    }

    const promise = runDualRoute().finally(() => {
      if (inFlight?.promise === promise) {
        inFlight = null
      }
    })
    inFlight = { fingerprint: inFlightKey, promise }
    return promise
  }

  const handleRequest = async (request: Request): Promise<Response> => {
    if (disposed) {
      return jsonResponse({ ok: false, error: 'Service disposed.' }, 503)
    }

    let url: URL
    try {
      url = new URL(request.url, 'http://localhost')
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid request URL.' }, 400)
    }

    if (request.method === 'GET') {
      if (url.searchParams.get('status') === '1') {
        const snapshot = await buildStatusSnapshot()
        return jsonResponse(snapshot, 200)
      }
      const force = url.searchParams.get('force') === '1'
      const snapshot = await getBalanceSnapshot(force)
      return jsonResponse(snapshot, 200)
    }

    if (request.method === 'POST') {
      const action = url.searchParams.get('action') ?? ''

      if (action === 'reset-today') {
        const cred = await resolveCredential()
        const hasAccount = typeof getDeepSeekAccount?.()?.getBalance === 'function'
        const todayDate = formatBeijingDate(now())
        const activeCred: ResolvedCredential | null =
          cred ??
          (hasAccount
            ? {
                source: 'dsh-account',
                apiKey: '',
                fingerprint: getAccountFingerprint(),
              }
            : null)

        if (activeCred === null) {
          return jsonResponse(
            { ok: true, snapshot: buildEmptySnapshot(todayDate, null, { errorCode: 'no_key' }) },
            200,
          )
        }

        const resetResult = await withLock(async () => {
          const ledger = await loadLedger()
          let targetCred = activeCred
          let existing = findLatestRecordForFingerprint(ledger.records, targetCred.fingerprint)
          if (!existing && hasAccount && cred !== null) {
            const accFp = getAccountFingerprint()
            const accExisting = findLatestRecordForFingerprint(ledger.records, accFp)
            if (accExisting) {
              targetCred = { source: 'dsh-account', apiKey: '', fingerprint: accFp }
              existing = accExisting
            }
          }
          if (!existing) {
            return null
          }
          const nowIso = now().toISOString()
          const recordKey = `${targetCred.fingerprint}:${existing.currency}`
          const nextRecord: DeepSeekDailyRecord = {
            ...existing,
            date: todayDate,
            baselineMicros: existing.lastMicros,
            spentMicros: '0',
            topUpMicros: '0',
            updatedAt: nowIso,
          }
          ledger.records[recordKey] = nextRecord
          await atomicWriteJson(ledgerPath, ledger)
          cache = null
          return snapshotFromRecord(targetCred, nextRecord, todayDate)
        })

        if (resetResult !== null) {
          return jsonResponse({ ok: true, snapshot: resetResult }, 200)
        }

        const fresh = await getBalanceSnapshot(true)
        return jsonResponse({ ok: true, snapshot: fresh }, 200)
      }

      return jsonResponse({ ok: false, error: 'Unknown action.' }, 400)
    }

    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405)
  }

  const dispose = (): void => {
    disposed = true
    cache = null
    inFlight = null
    for (const controller of activeControllers) {
      controller.abort()
    }
    activeControllers.clear()
  }

  return {
    runtimeDir,
    dshHome,
    handleRequest,
    dispose,
  }
}
