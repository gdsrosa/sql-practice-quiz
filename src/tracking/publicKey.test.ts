import { expect, it } from 'vitest'
import { isSecretKey } from './publicKey.ts'

const legacyKey = (role: string) => `header.${btoa(JSON.stringify({ iss: 'supabase', role })).replace(/=+$/, '')}.signature`

it.each([
  ['sb_secret_abc', true],
  [legacyKey('service_role'), true],
  ['sb_publishable_abc', false],
  [legacyKey('anon'), false],
  ['', false],
])('isSecretKey(%s) is %s', (key, expected) => {
  expect(isSecretKey(key)).toBe(expected)
})
