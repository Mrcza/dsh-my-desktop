/**
 * Comprehensive cross-platform tests for the DeepSeek Balance, Daily Spend &
 * Peak/Off-Peak widget (`my-desktop:deepseek-balance`).
 */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, it } from 'node:test'

import {
  CHINA_STATUTORY_HOLIDAYS,
  DEEPSEEK_WORKDAY_PEAK_WINDOWS,
  beijingDateMinuteToUtcMs,
  computeDeepSeekPricingStatus,
  formatBeijingDate,
  formatCurrencySymbol,
  formatMicrosToDecimal,
  formatPricingCountdown,
  formatPricingCountdownCompact,
  parseDecimalToMicros,
} from '../src/shared/deepseek-pricing.ts'
import {
  DEEPSEEK_BALANCE_API_PATH,
  MY_DESKTOP_WIDGET_SLOT,
} from '../src/shared/types.ts'
import {
  createDeepSeekBalanceService,
  extractDeepSeekApiKeyRefFromSettingsYaml,
  extractDeepSeekKeyFromCredentialsYaml,
  extractEnvValue,
} from '../src/host/deepseek-balance-service.ts'
import {
  createMyDesktopWidgetRegistry,
  sanitizeWidgetSettings,
} from '../src/client/widgets/widget-registry.ts'
import {
  notifyDeepSeekBalanceChanged,
  subscribeDeepSeekBalanceChanged,
} from '../src/client/widgets/deepseek-client.ts'
import { ZH_DICTIONARY } from '../src/client/i18n/dictionaries.ts'

const BASE_URL = `http://127.0.0.1:3080${DEEPSEEK_BALANCE_API_PATH}`
const tempDirs = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

function zhTranslate(key, params) {
  const template = ZH_DICTIONARY[key] ?? key
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    params[name] === undefined ? match : String(params[name]),
  )
}

function cstMs(year, month, day, hour, minute = 0, second = 0) {
  return Date.UTC(year, month - 1, day, hour - 8, minute, second)
}

function makeBalanceJson(total, granted = '10.00', toppedUp = null, currency = 'CNY', isAvailable = true) {
  const resolvedTopped =
    toppedUp ?? formatMicrosToDecimal((parseDecimalToMicros(total) ?? 0n) - (parseDecimalToMicros(granted) ?? 0n), 2, 2)
  return {
    is_available: isAvailable,
    balance_infos: [
      {
        currency,
        total_balance: total,
        granted_balance: granted,
        topped_up_balance: resolvedTopped,
      },
    ],
  }
}

async function createTempEnv() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-deepseek-test-'))
  tempDirs.push(root)
  return {
    root,
    runtimeDir: join(root, 'data', 'dsh-my-desktop'),
    dshHome: join(root, 'dsh-home'),
  }
}

// ---------------------------------------------------------------------------
// 1. Peak/Off-Peak Schedule, Holidays & Exact Decimal Math
// ---------------------------------------------------------------------------

describe('deepseek-pricing: Beijing Time schedule & exact decimals', () => {
  it('classifies workday peak/off-peak boundaries accurately (CST UTC+8)', () => {
    // 2026-12-24 is Thursday (normal workday)
    const cases = [
      { h: 8, m: 59, phase: 'off-peak', mult: 0.5, nextMs: 60_000 },
      { h: 9, m: 0, phase: 'peak', mult: 1, nextMs: 3 * 3600_000 },
      { h: 11, m: 59, phase: 'peak', mult: 1, nextMs: 60_000 },
      { h: 12, m: 0, phase: 'off-peak', mult: 0.5, nextMs: 2 * 3600_000 },
      { h: 13, m: 59, phase: 'off-peak', mult: 0.5, nextMs: 60_000 },
      { h: 14, m: 0, phase: 'peak', mult: 1, nextMs: 4 * 3600_000 },
      { h: 17, m: 59, phase: 'peak', mult: 1, nextMs: 60_000 },
      { h: 18, m: 0, phase: 'off-peak', mult: 0.5, nextMs: 15 * 3600_000 },
    ]

    for (const c of cases) {
      const status = computeDeepSeekPricingStatus(cstMs(2026, 12, 24, c.h, c.m))
      assert.equal(status.dayKind, 'workday')
      assert.equal(status.phase, c.phase, `expected ${c.phase} at ${c.h}:${c.m}`)
      assert.equal(status.multiplier, c.mult)
      assert.equal(status.msUntilNextTransition, c.nextMs, `bad countdown at ${c.h}:${c.m}`)
      assert.equal(status.isHolidayTableCovered, true)
      assert.deepEqual(status.todayPeakWindows, DEEPSEEK_WORKDAY_PEAK_WINDOWS)
    }
  })

  it('treats weekends as off-peak all day, including official makeup workday Sundays/Saturdays', () => {
    // 2026-01-04 (Sun) and 2026-02-14 (Sat) are official makeup workdays, but weekends stay off-peak
    for (const [y, m, d] of [[2026, 1, 4], [2026, 2, 14], [2026, 12, 26], [2026, 12, 27]]) {
      const status = computeDeepSeekPricingStatus(cstMs(y, m, d, 10, 30))
      assert.equal(status.dayKind, 'weekend')
      assert.equal(status.phase, 'off-peak')
      assert.equal(status.multiplier, 0.5)
      assert.equal(status.todayPeakWindows.length, 0)
    }
  })

  it('recognizes 2026 and 2027 Chinese statutory holidays and computes multi-day countdown', () => {
    assert.equal(CHINA_STATUTORY_HOLIDAYS.has('2026-01-01'), true)
    assert.equal(CHINA_STATUTORY_HOLIDAYS.has('2026-10-01'), true)
    assert.equal(CHINA_STATUTORY_HOLIDAYS.has('2027-06-09'), true)

    // 2026-01-01 (Thu) is New Year holiday; Fri 2026-01-02 & Sat 2026-01-03 are holiday; Sun 2026-01-04 is weekend
    // Next peak is Mon 2026-01-05 09:00 CST
    const ny = computeDeepSeekPricingStatus(cstMs(2026, 1, 1, 10, 0))
    assert.equal(ny.dayKind, 'holiday')
    assert.equal(ny.phase, 'off-peak')
    assert.equal(ny.nextTransitionAtMs, beijingDateMinuteToUtcMs(2026, 1, 5, 9 * 60))

    // Other weekday holidays
    for (const [y, m, d] of [[2026, 2, 16], [2026, 5, 1], [2026, 10, 1], [2027, 1, 1], [2027, 2, 5], [2027, 6, 9]]) {
      const s = computeDeepSeekPricingStatus(cstMs(y, m, d, 15, 0))
      assert.equal(s.dayKind, 'holiday', `expected holiday on ${y}-${m}-${d}`)
      assert.equal(s.phase, 'off-peak')
    }
  })

  it('degrades holiday table coverage flag cleanly for years outside 2026–2027', () => {
    // 2028-01-03 is Monday
    const s = computeDeepSeekPricingStatus(cstMs(2028, 1, 3, 10, 0))
    assert.equal(s.isHolidayTableCovered, false)
    assert.equal(s.dayKind, 'workday')
    assert.equal(s.phase, 'peak')
  })

  it('formats countdown, dates, currency symbols, exact BigInt micros, and masked keys', () => {
    assert.equal(formatBeijingDate(Date.UTC(2026, 11, 24, 16, 30)), '2026-12-25')
    assert.equal(formatPricingCountdown(45_000, true), '45秒')
    assert.equal(formatPricingCountdown(45_000, false), '45s')
    assert.equal(formatPricingCountdown(12 * 60_000, true), '12分')
    assert.equal(formatPricingCountdown(2 * 3600_000 + 15 * 60_000, false), '2h 15m')
    assert.equal(formatPricingCountdown(26 * 3600_000, true), '1天 2小时')

    assert.equal(formatPricingCountdownCompact(45_000, true), '45秒')
    assert.equal(formatPricingCountdownCompact(45_000, false), '45s')
    assert.equal(formatPricingCountdownCompact(12 * 60_000, true), '12分')
    assert.equal(formatPricingCountdownCompact(2 * 3600_000, true), '2时')
    assert.equal(formatPricingCountdownCompact(2 * 3600_000, false), '2h')
    assert.equal(formatPricingCountdownCompact(2 * 3600_000 + 15 * 60_000, true), '2时15分')
    assert.equal(formatPricingCountdownCompact(2 * 3600_000 + 15 * 60_000, false), '2h15m')
    assert.equal(formatPricingCountdownCompact(24 * 3600_000, true), '1天')
    assert.equal(formatPricingCountdownCompact(24 * 3600_000, false), '1d')
    assert.equal(formatPricingCountdownCompact(38 * 3600_000, true), '1天14时')
    assert.equal(formatPricingCountdownCompact(38 * 3600_000, false), '1d14h')

    const a = parseDecimalToMicros('100.10')
    const b = parseDecimalToMicros('99.90')
    assert.equal(formatMicrosToDecimal(a - b, 2, 4), '0.20')
    assert.equal(parseDecimalToMicros('0.000125'), 125n)
    assert.equal(formatMicrosToDecimal(125n, 2, 6), '0.000125')
    assert.equal(formatMicrosToDecimal(parseDecimalToMicros('1.2345678'), 2, 4), '1.2346')
    assert.equal(parseDecimalToMicros('not-a-number'), null)

    assert.equal(formatCurrencySymbol('CNY'), '¥')
    assert.equal(formatCurrencySymbol('USD'), '$')
    assert.equal(formatCurrencySymbol('GBP'), 'GBP ')
  })
})

// ---------------------------------------------------------------------------
// 2. Host YAML Parser & Balance / Daily Spend Service
// ---------------------------------------------------------------------------

describe('deepseek-balance-service: YAML extraction, priority, spend ledger & errors', () => {
  it('extracts DeepSeek keys from flat and structured YAML while strictly ignoring records: and encrypted wrappers', () => {
    // 1. Flat CLI schema
    assert.equal(
      extractDeepSeekKeyFromCredentialsYaml('DEEPSEEK_API_KEY: "sk-flat-1234567890" # comment'),
      'sk-flat-1234567890',
    )

    // 2. DSH Desktop structured schema with `version`, `refs`, and `records` (regression for 401 bug)
    assert.equal(
      extractDeepSeekKeyFromCredentialsYaml(
        [
          'version: 1',
          'records:',
          '  deepseek-harness/session:',
          '    kind: session',
          '    payload:',
          '      version: 1',
          '      secret: wrong-session-token-must-be-ignored',
          '      deepseek-meta: wrong-wildcard-value',
          '  deepseek:',
          '    apiKey: wrong-record-apikey',
          'refs:',
          '  OPENAI_API_KEY: sk-openai-ignore',
          '  DEEPSEEK_API_KEY: sk-real-from-refs-12345',
        ].join('\n'),
      ),
      'sk-real-from-refs-12345',
    )

    // 3. `records:` alone returns null (never returns session/plugin tokens)
    assert.equal(
      extractDeepSeekKeyFromCredentialsYaml(
        [
          'version: 1',
          'records:',
          '  deepseek:',
          '    secret: wrong-session-secret',
          '    token: wrong-session-token',
          '    apiKey: wrong-record-apikey',
        ].join('\n'),
      ),
      null,
    )

    // 4. Nested provider config outside `records:`
    assert.equal(
      extractDeepSeekKeyFromCredentialsYaml(
        [
          'providers:',
          '  openai:',
          '    apiKey: sk-openai-ignore',
          '  deepseek:',
          '    apiKey: sk-nested-9876543210',
        ].join('\n'),
      ),
      'sk-nested-9876543210',
    )

    // 5. Encrypted/reference placeholders rejected cleanly
    assert.equal(extractDeepSeekKeyFromCredentialsYaml('DEEPSEEK_API_KEY: ${DEEPSEEK_API_KEY}'), null)
    assert.equal(extractDeepSeekKeyFromCredentialsYaml('DEEPSEEK_API_KEY: "***"'), null)
    assert.equal(extractDeepSeekKeyFromCredentialsYaml('DEEPSEEK_API_KEY: enc:v1:ciphertext'), null)
    assert.equal(extractDeepSeekKeyFromCredentialsYaml('DEEPSEEK_API_KEY: dpapi:AQAAANCMnd'), null)
    assert.equal(extractDeepSeekKeyFromCredentialsYaml('DEEPSEEK_API_KEY: keychain:deepseek'), null)

    // 6. Custom `apiKeyEnv` extraction from `settings.yaml` and dotenv parsing
    assert.equal(
      extractDeepSeekApiKeyRefFromSettingsYaml(
        [
          'llm-pi-ai:',
          '  providers:',
          '    deepseek:',
          '      apiKeyEnv: MY_CUSTOM_DS_KEY',
        ].join('\n'),
      ),
      'MY_CUSTOM_DS_KEY',
    )
    assert.equal(
      extractEnvValue('export MY_CUSTOM_DS_KEY="sk-dotenv-custom-123"\nDEEPSEEK_API_KEY=sk-dotenv-default', [
        'MY_CUSTOM_DS_KEY',
        'DEEPSEEK_API_KEY',
      ]),
      'sk-dotenv-custom-123',
    )
  })

  it('prefers native DSH ctx.credentials.resolve over raw YAML, .env, and process env, and respects custom apiKeyEnv', async () => {
    const { runtimeDir, dshHome } = await createTempEnv()
    const { mkdir } = await import('node:fs/promises')
    await mkdir(dshHome, { recursive: true })
    await writeFile(
      join(dshHome, 'settings.yaml'),
      'llm-pi-ai:\n  providers:\n    deepseek:\n      apiKeyEnv: CUSTOM_DS_KEY\n',
      'utf8',
    )
    await writeFile(
      join(dshHome, '.credentials.yaml'),
      'version: 1\nrefs:\n  DEEPSEEK_API_KEY: sk-yaml-fallback\n',
      'utf8',
    )
    await writeFile(
      join(dshHome, '.env'),
      'CUSTOM_DS_KEY=sk-dotenv-fallback\n',
      'utf8',
    )

    const resolvedRefs = []
    const seenAuth = []
    const mockFetch = async (_url, init) => {
      seenAuth.push(init?.headers?.Authorization)
      return new Response(JSON.stringify(makeBalanceJson('88.00')), { status: 200 })
    }

    const svc = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: { DEEPSEEK_API_KEY: 'sk-process-env' },
      getCredentials: () => ({
        resolve: async (ref) => {
          resolvedRefs.push(ref)
          if (ref === 'CUSTOM_DS_KEY') {
            return { value: 'sk-native-cred-service', source: 'file' }
          }
          return undefined
        },
      }),
      fetchFn: mockFetch,
    })

    const res = await svc.handleRequest(new Request(`${BASE_URL}?force=1`))
    const body = await res.json()
    assert.equal(body.source, 'dsh-credentials')
    assert.equal(body.totalBalance, '88.00')
    assert.deepEqual(resolvedRefs, ['CUSTOM_DS_KEY'])
    assert.equal(seenAuth.at(-1), 'Bearer sk-native-cred-service')

    // Fallback to `.env` when `ctx.credentials` is unavailable and `.credentials.yaml` lacks a DeepSeek key
    await writeFile(join(dshHome, '.credentials.yaml'), 'version: 1\nrefs:\n  OPENAI_API_KEY: sk-other\n', 'utf8')
    const svcDotenv = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: { DEEPSEEK_API_KEY: 'sk-process-env' },
      fetchFn: mockFetch,
    })
    const dotenvRes = await (await svcDotenv.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(dotenvRes.source, 'env')
    assert.equal(seenAuth.at(-1), 'Bearer sk-dotenv-fallback')
  })

  it('enforces read-only credential priority: dsh-credentials > env > none and rejects key mutation endpoints', async () => {
    const { runtimeDir, dshHome } = await createTempEnv()
    const { mkdir } = await import('node:fs/promises')
    await mkdir(dshHome, { recursive: true })

    const seenAuth = []
    const mockFetch = async (_url, init) => {
      seenAuth.push(init?.headers?.Authorization)
      return new Response(JSON.stringify(makeBalanceJson('50.00')), { status: 200 })
    }

    // 1. None configured
    const svcNone = createDeepSeekBalanceService({ runtimeDir, dshHome, env: {}, fetchFn: mockFetch })
    const noneJson = await (await svcNone.handleRequest(new Request(BASE_URL))).json()
    assert.equal(noneJson.configured, false)
    assert.equal(noneJson.source, 'none')
    assert.equal(noneJson.errorCode, 'no_key')
    assert.equal('maskedKey' in noneJson, false)

    // 2. Env fallback
    const svcEnv = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: { DEEPSEEK_API_KEY: 'sk-env-key-111111' },
      fetchFn: mockFetch,
    })
    const envRes = await svcEnv.handleRequest(new Request(`${BASE_URL}?force=1`))
    const envText = await envRes.text()
    assert.equal(envText.includes('sk-env-key-111111'), false)
    assert.equal(envText.includes('maskedKey'), false)
    const envJson = JSON.parse(envText)
    assert.equal(envJson.source, 'env')
    assert.equal(seenAuth.at(-1), 'Bearer sk-env-key-111111')

    // 3. `.credentials.yaml` beats env
    await writeFile(join(dshHome, '.credentials.yaml'), 'providers:\n  deepseek:\n    apiKey: sk-dsh-key-222222\n', 'utf8')
    const dshRes = await svcEnv.handleRequest(new Request(`${BASE_URL}?force=1`))
    const dshText = await dshRes.text()
    assert.equal(dshText.includes('sk-dsh-key-222222'), false)
    assert.equal(dshText.includes('maskedKey'), false)
    const dshJson = JSON.parse(dshText)
    assert.equal(dshJson.source, 'dsh-credentials')
    assert.equal(seenAuth.at(-1), 'Bearer sk-dsh-key-222222')

    // 4. Key-override mutation endpoints are rejected and never create credential files
    for (const action of ['set-key', 'clear-key', 'test']) {
      const res = await svcEnv.handleRequest(
        new Request(`${BASE_URL}?action=${action}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: 'sk-override-333333' }),
        }),
      )
      assert.equal(res.status, 400, `expected action=${action} to be rejected`)
    }
    assert.equal(existsSync(join(runtimeDir, 'deepseek-credential.json')), false)
  })

  it('tracks daily spend accurately across drops, top-ups, CST midnight rollover, reset-today, and cache', async () => {
    const { runtimeDir, dshHome } = await createTempEnv()
    let clockMs = cstMs(2026, 12, 24, 10, 0)
    let balanceQueue = ['100.00', '97.25', '147.25', '145.00', '140.00']
    let calls = 0

    const mockFetch = async () => {
      const value = balanceQueue[Math.min(calls, balanceQueue.length - 1)]
      calls += 1
      return new Response(JSON.stringify(makeBalanceJson(value)), { status: 200 })
    }

    const svc = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: { DEEPSEEK_API_KEY: 'sk-spend-test-9999' },
      fetchFn: mockFetch,
      now: () => new Date(clockMs),
      cacheTtlMs: 10_000,
    })

    // Initial poll: baseline 100.00, spent 0.00
    const s1 = await (await svc.handleRequest(new Request(BASE_URL))).json()
    assert.equal(s1.totalBalance, '100.00')
    assert.equal(s1.spentToday, '0.00')
    assert.equal(calls, 1)

    // Within TTL: cached, no upstream fetch
    const sCached = await (await svc.handleRequest(new Request(BASE_URL))).json()
    assert.equal(sCached.cached, true)
    assert.equal(calls, 1)

    // Status-only never calls upstream
    const sStatus = await (await svc.handleRequest(new Request(`${BASE_URL}?status=1`))).json()
    assert.equal(sStatus.totalBalance, '100.00')
    assert.equal(calls, 1)

    // Drop by 2.75
    const s2 = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(s2.totalBalance, '97.25')
    assert.equal(s2.spentToday, '2.75')
    assert.equal(s2.topUpToday, '0.00')

    // Top-up by 50.00 does NOT reduce spentToday
    const s3 = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(s3.totalBalance, '147.25')
    assert.equal(s3.spentToday, '2.75')
    assert.equal(s3.topUpToday, '50.00')

    // Drop by another 2.25 -> total spentToday = 5.00
    const s4 = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(s4.spentToday, '5.00')
    assert.equal(s4.topUpToday, '50.00')

    // Manual reset-today clears spentToday & topUpToday without calling upstream
    const callsBeforeReset = calls
    const resetJson = await (
      await svc.handleRequest(new Request(`${BASE_URL}?action=reset-today`, { method: 'POST' }))
    ).json()
    assert.equal(calls, callsBeforeReset)
    assert.equal(resetJson.snapshot.spentToday, '0.00')
    assert.equal(resetJson.snapshot.topUpToday, '0.00')
    assert.equal(resetJson.snapshot.baselineBalance, '145.00')

    // Rollover across Beijing midnight (2026-12-25 00:05 CST)
    clockMs = cstMs(2026, 12, 25, 0, 5)
    const sNextDay = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(sNextDay.todayDate, '2026-12-25')
    assert.equal(sNextDay.totalBalance, '140.00')
    assert.equal(sNextDay.spentToday, '0.00')

    // Stored ledger never contains raw API key
    const ledgerText = await readFile(join(runtimeDir, 'deepseek-usage.json'), 'utf8')
    assert.equal(ledgerText.includes('sk-spend-test-9999'), false)
  })

  it('maps upstream 401, 429, and network errors cleanly', async () => {
    const { runtimeDir, dshHome } = await createTempEnv()
    let mode = '401'
    const svc = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: { DEEPSEEK_API_KEY: 'sk-err-test-12345' },
      fetchFn: async () => {
        if (mode === '401') return new Response('unauthorized', { status: 401 })
        if (mode === '429') return new Response('rate limit', { status: 429 })
        throw new Error('network down')
      },
    })

    const e401 = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(e401.errorCode, 'invalid_key')

    mode = '429'
    const e429 = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(e429.errorCode, 'rate_limited')

    mode = 'net'
    const eNet = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(eNet.errorCode, 'network_error')
  })

  it('supports DSH Desktop signed-in deepseekAccount (recharge + bonus, bonus-only, spend tracking, reset-today)', async () => {
    const { runtimeDir, dshHome } = await createTempEnv()
    let walletState = {
      status: 'ready',
      value: [{ currency: 'CNY', balance: '20.00' }],
      bonusWallets: [{ currency: 'CNY', balance: '5.50' }],
    }
    let calls = 0

    const svc = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: {},
      getDeepSeekAccount: () => ({
        getState: () => ({ userId: 'user-123' }),
        getBalance: async (client) => {
          calls += 1
          assert.ok(client.version)
          assert.ok(client.locale)
          assert.equal(typeof client.timezoneOffsetSeconds, 'number')
          return walletState
        },
      }),
      cacheTtlMs: 10_000,
    })

    // 1. Initial read: recharge 20.00 + bonus 5.50 = 25.50
    const s1 = await (await svc.handleRequest(new Request(BASE_URL))).json()
    assert.equal(s1.source, 'dsh-account')
    assert.equal(s1.totalBalance, '25.50')
    assert.equal(s1.toppedUpBalance, '20.00')
    assert.equal(s1.grantedBalance, '5.50')
    assert.equal(s1.spentToday, '0.00')
    assert.equal(calls, 1)

    // 2. Cached hit avoids duplicate account API call
    const sCached = await (await svc.handleRequest(new Request(BASE_URL))).json()
    assert.equal(sCached.cached, true)
    assert.equal(calls, 1)

    // 3. Bonus-only wallet drop tracked as spend (25.50 -> 12.25 => spent 13.25)
    walletState = {
      status: 'ready',
      value: [],
      bonusWallets: [{ currency: 'CNY', balance: '12.25' }],
    }
    const s2 = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(s2.source, 'dsh-account')
    assert.equal(s2.totalBalance, '12.25')
    assert.equal(s2.toppedUpBalance, '0.00')
    assert.equal(s2.grantedBalance, '12.25')
    assert.equal(s2.spentToday, '13.25')
    assert.equal(s2.isAvailable, true)

    // 4. reset-today works seamlessly on account ledger without re-fetching
    const callsBefore = calls
    const resetRes = await (
      await svc.handleRequest(new Request(`${BASE_URL}?action=reset-today`, { method: 'POST' }))
    ).json()
    assert.equal(calls, callsBefore)
    assert.equal(resetRes.snapshot.source, 'dsh-account')
    assert.equal(resetRes.snapshot.spentToday, '0.00')
    assert.equal(resetRes.snapshot.baselineBalance, '12.25')
  })

  it('falls back to DSH deepseekAccount when a configured API key returns HTTP 401', async () => {
    const { runtimeDir, dshHome } = await createTempEnv()
    const svc = createDeepSeekBalanceService({
      runtimeDir,
      dshHome,
      env: { DEEPSEEK_API_KEY: 'sk-stale-invalid-key' },
      fetchFn: async () => new Response('unauthorized', { status: 401 }),
      getDeepSeekAccount: () => ({
        getState: () => ({ profile: { userId: 'acct-99' } }),
        getBalance: async () => ({
          status: 'ready',
          value: [{ currency: 'CNY', balance: '42.00' }],
          bonusWallets: [{ currency: 'CNY', balance: '3.00' }],
        }),
      }),
    })

    const res = await (await svc.handleRequest(new Request(`${BASE_URL}?force=1`))).json()
    assert.equal(res.source, 'dsh-account')
    assert.equal(res.totalBalance, '45.00')
    assert.equal(res.errorCode, undefined)
  })
})

// ---------------------------------------------------------------------------
// 3. Client Pub/Sub, Widget Source Wiring & Registry Compatibility
// ---------------------------------------------------------------------------

describe('DeepSeekBalanceWidget: pub/sub, schema sanitization & integration wiring', () => {
  it('delivers balance notifications to subscribers and cleans up on unsubscribe', () => {
    const received = []
    const unsub = subscribeDeepSeekBalanceChanged((snap) => received.push(snap))
    const sample = { ok: true, totalBalance: '42.00' }
    notifyDeepSeekBalanceChanged(sample)
    assert.equal(received.length, 1)
    assert.equal(received[0].totalBalance, '42.00')
    unsub()
    notifyDeepSeekBalanceChanged(undefined)
    assert.equal(received.length, 1)
  })

  it('sanitizes the 3 Protocol v2 settings fields and registers cleanly in widget registry', () => {
    const meta = {
      id: 'my-desktop:deepseek-balance',
      pluginName: 'dsh-my-desktop',
      title: () => zhTranslate('widget.deepseek.title'),
      description: () => zhTranslate('widget.deepseek.description'),
      sizes: ['2x1', '2x2', '3x2', '4x2'],
      defaultSize: '2x2',
      settings: [
        {
          key: 'refreshInterval',
          type: 'segmented',
          label: () => zhTranslate('widget.deepseek.refreshInterval'),
          defaultValue: '60',
          options: [
            { value: '30', label: () => zhTranslate('widget.deepseek.interval30s') },
            { value: '60', label: () => zhTranslate('widget.deepseek.interval60s') },
            { value: '300', label: () => zhTranslate('widget.deepseek.interval300s') },
          ],
        },
        {
          key: 'lowBalanceThreshold',
          type: 'number',
          label: () => zhTranslate('widget.deepseek.lowBalanceThreshold'),
          defaultValue: 10,
          min: 0,
          max: 10000,
          step: 5,
        },
        {
          key: 'maskAmounts',
          type: 'toggle',
          label: () => zhTranslate('widget.deepseek.maskAmounts'),
          defaultValue: false,
        },
      ],
    }

    const sanitized = sanitizeWidgetSettings(meta.settings)
    assert.equal(sanitized.length, 3)
    assert.deepEqual(
      sanitized.map((f) => f.key),
      ['refreshInterval', 'lowBalanceThreshold', 'maskAmounts'],
    )

    const entries = new Map()
    const slotListeners = new Set()
    const mockCtx = {
      locale: {
        bind: () => (k) => ZH_DICTIONARY[k] ?? k,
        getSnapshot: () => ({ active: 'zh', locales: [], revision: 1 }),
        subscribe: () => () => {},
      },
      slots: {
        inject: (_slot, factory) => factory(),
        register: (options, component) => {
          entries.set(options.id, { options, component, module: 'dsh-my-desktop' })
          for (const fn of slotListeners) fn()
          return () => {
            entries.delete(options.id)
            for (const fn of slotListeners) fn()
          }
        },
        entries: () => [...entries.values()],
        entriesOfSlot: () => [...entries.values()],
        subscribe: (_slot, listener) => {
          slotListeners.add(listener)
          return () => slotListeners.delete(listener)
        },
        getVersion: () => 1,
        onEntryError: () => () => {},
      },
      get: () => undefined,
    }

    const registry = createMyDesktopWidgetRegistry(mockCtx)
    const disposeMeta = registry.registerBuiltinMeta(meta)
    const disposeSlot = mockCtx.slots.register(
      { name: MY_DESKTOP_WIDGET_SLOT, id: meta.id, order: 50, label: meta.title },
      () => null,
    )

    const resolved = registry.getMeta(meta.id)
    assert.ok(resolved)
    assert.equal(resolved.defaultSize, '2x2')
    assert.deepEqual(resolved.sizes, ['2x1', '2x2', '3x2', '4x2'])
    assert.equal(resolved.settings.length, 3)

    disposeSlot()
    disposeMeta()
    assert.equal(registry.getMeta(meta.id), undefined)
    registry.dispose()
  })

  it('wires Host route, built-in widget, and CSS invariants without any API key settings UI', async () => {
    const [hostIdx, widgetsIdx, widgetTsx, settingsTsx, viewTsx, clientIdx, widgetsCss] =
      await Promise.all([
        readFile(new URL('../src/host/index.ts', import.meta.url), 'utf8'),
        readFile(new URL('../src/client/widgets/index.ts', import.meta.url), 'utf8'),
        readFile(new URL('../src/client/widgets/DeepSeekBalanceWidget.tsx', import.meta.url), 'utf8'),
        readFile(new URL('../src/client/settings/SettingsSection.tsx', import.meta.url), 'utf8'),
        readFile(new URL('../src/client/desktop/MyDesktopView.tsx', import.meta.url), 'utf8'),
        readFile(new URL('../src/client/index.tsx', import.meta.url), 'utf8'),
        readFile(new URL('../src/client/styles/widgets.css', import.meta.url), 'utf8'),
      ])

    assert.match(hostIdx, /DEEPSEEK_BALANCE_API_PATH/)
    assert.match(hostIdx, /createDeepSeekBalanceService/)
    assert.match(hostIdx, /deepseekAccount/)
    assert.match(hostIdx, /getDeepSeekAccount/)
    assert.match(widgetsIdx, /DEEPSEEK_BALANCE_WIDGET_ID/)
    assert.match(widgetsIdx, /createDeepSeekBalanceWidgetMeta/)
    assert.match(widgetsIdx, /order:\s*50/)
    assert.match(widgetTsx, /isPreview/)
    assert.match(widgetTsx, /data-no-drag="true"/)
    assert.match(widgetTsx, /computeDeepSeekPricingStatus/)
    assert.equal(widgetTsx.includes('onOpenSettings'), false)
    assert.equal(widgetTsx.includes('maskedKey'), false)
    assert.equal(settingsTsx.includes('DeepSeekSettingsCard'), false)
    assert.equal(viewTsx.includes('onRegisterSettingsOpener'), false)
    assert.equal(clientIdx.includes('onRegisterSettingsOpener'), false)
    assert.match(widgetsCss, /\.dsh-lp-deepseek-timeline-track/)
    assert.match(widgetsCss, /tabular-nums/)
  })
})
