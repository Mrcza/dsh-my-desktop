import test from 'node:test'
import assert from 'node:assert/strict'

import {
  EN_DICTIONARY,
  ZH_DICTIONARY,
} from '../src/client/i18n/dictionaries.ts'

const DEPRECATED_MANAGER_KEYS = [
  'manager.hiddenTab',
  'manager.backgroundTab',
  'manager.hiddenEmpty',
  'manager.backgroundEmpty',
  'manager.restoreApp',
]

function extractPlaceholders(value) {
  const matches = value.match(/\{[a-zA-Z0-9_]+\}/g) ?? []
  return [...new Set(matches)].sort()
}

test('i18n dictionaries: zh and en have identical keys, non-empty values, and matching {placeholders}', () => {
  const zhKeys = Object.keys(ZH_DICTIONARY).sort()
  const enKeys = Object.keys(EN_DICTIONARY).sort()

  const missingInEn = zhKeys.filter((key) => !(key in EN_DICTIONARY))
  const extraInEn = enKeys.filter((key) => !(key in ZH_DICTIONARY))

  assert.deepEqual(
    missingInEn,
    [],
    `Keys present in ZH_DICTIONARY but missing in EN_DICTIONARY: ${missingInEn.join(', ')}`,
  )
  assert.deepEqual(
    extraInEn,
    [],
    `Keys present in EN_DICTIONARY but missing in ZH_DICTIONARY: ${extraInEn.join(', ')}`,
  )
  assert.equal(zhKeys.length, enKeys.length)
  assert.ok(zhKeys.length > 0)

  for (const key of zhKeys) {
    const zhVal = ZH_DICTIONARY[key]
    const enVal = EN_DICTIONARY[key]

    assert.equal(typeof zhVal, 'string', `ZH_DICTIONARY["${key}"] must be a string`)
    assert.equal(typeof enVal, 'string', `EN_DICTIONARY["${key}"] must be a string`)
    assert.ok(zhVal.trim().length > 0, `ZH_DICTIONARY["${key}"] must not be empty`)
    assert.ok(enVal.trim().length > 0, `EN_DICTIONARY["${key}"] must not be empty`)

    const zhPlaceholders = extractPlaceholders(zhVal)
    const enPlaceholders = extractPlaceholders(enVal)
    assert.deepEqual(
      enPlaceholders,
      zhPlaceholders,
      `Placeholder mismatch for key "${key}": zh=${JSON.stringify(zhPlaceholders)} en=${JSON.stringify(enPlaceholders)}`,
    )
  }
})

test('i18n dictionaries: deprecated legacy manager.* keys are removed', () => {
  for (const legacyKey of DEPRECATED_MANAGER_KEYS) {
    assert.equal(
      legacyKey in ZH_DICTIONARY,
      false,
      `Deprecated key "${legacyKey}" should not exist in ZH_DICTIONARY`,
    )
    assert.equal(
      legacyKey in EN_DICTIONARY,
      false,
      `Deprecated key "${legacyKey}" should not exist in EN_DICTIONARY`,
    )
  }
})
