import { describe, it, expect, afterEach, vi } from 'vitest'
import {
  sealToken, openToken, isSealed, tokenKeyConfigured,
  TokenKeyMissingError, TokenUnreadableError,
} from '@/lib/token-crypto'
import { deriveKey, planSeal, sealWithKey, classifyStored } from '@/lib/token-crypto-core.mjs'

// Google tokens at rest. The rule this file pins: in production a token is
// stored encrypted or not at all; reading takes both the old plain form and
// the encrypted one, so no mailbox disconnects during the change.

const KEY = 'a-test-key-that-is-long-enough'
const OTHER_KEY = 'another-test-key-long-enough-too'
const TOKEN = 'test-refresh-token-value'

function env(nodeEnv: string, key?: string) {
  vi.stubEnv('NODE_ENV', nodeEnv)
  vi.stubEnv('TOKEN_ENCRYPTION_KEY', key ?? '')
}

afterEach(() => vi.unstubAllEnvs())

describe('storing a token', () => {
  it('in production without a key it throws, and never returns plain text', () => {
    env('production')
    expect(() => sealToken(TOKEN)).toThrow(TokenKeyMissingError)
  })

  it('in production a key that is too short counts as no key', () => {
    env('production', 'short')
    expect(tokenKeyConfigured()).toBe(false)
    expect(() => sealToken(TOKEN)).toThrow(TokenKeyMissingError)
  })

  it('the error names the variable and carries no token', () => {
    env('production')
    let message = ''
    try { sealToken(TOKEN) } catch (err) { message = (err as Error).message }
    expect(message).toContain('TOKEN_ENCRYPTION_KEY')
    expect(message).not.toContain(TOKEN)
  })

  it('in production with a key the stored value is encrypted and opens back', () => {
    env('production', KEY)
    const sealed = sealToken(TOKEN)
    expect(isSealed(sealed)).toBe(true)
    expect(sealed).not.toContain(TOKEN)
    expect(openToken(sealed)).toBe(TOKEN)
  })

  it('outside production a missing key still stores plain text (local development)', () => {
    env('development')
    expect(sealToken(TOKEN)).toBe(TOKEN)
  })

  it('nothing to store is never an error, even with no key', () => {
    env('production')
    expect(sealToken(null)).toBeNull()
    expect(sealToken(undefined)).toBeUndefined()
    expect(sealToken('')).toBe('')
  })

  it('a value already encrypted is not encrypted twice', () => {
    env('production', KEY)
    const sealed = sealToken(TOKEN)
    expect(sealToken(sealed)).toBe(sealed)
  })
})

describe('reading a token', () => {
  it('an old plain token is read as is, with or without a key', () => {
    env('production', KEY)
    expect(openToken(TOKEN)).toBe(TOKEN)
    env('production')
    expect(openToken(TOKEN)).toBe(TOKEN)
  })

  it('an encrypted token with no key fails with a clear error', () => {
    env('production', KEY)
    const sealed = sealToken(TOKEN)
    env('production')
    expect(() => openToken(sealed)).toThrow(TokenUnreadableError)
  })

  it('an encrypted token under another key fails clearly and leaks nothing', () => {
    env('production', KEY)
    const sealed = sealToken(TOKEN)
    env('production', OTHER_KEY)
    let message = ''
    try { openToken(sealed) } catch (err) { message = (err as Error).message }
    expect(message).toContain('could not be opened')
    expect(message).not.toContain(sealed)
  })
})

describe('the backfill plan (scripts/seal-google-tokens.mjs)', () => {
  const key = deriveKey(KEY)!
  const rows = () => [
    { id: 'a', access_token: 'plain-access-a', refresh_token: 'plain-refresh-a' },
    { id: 'b', access_token: sealWithKey(key, 'access-b'), refresh_token: 'plain-refresh-b' },
    { id: 'c', access_token: null, refresh_token: sealWithKey(deriveKey(OTHER_KEY)!, 'refresh-c') },
  ]

  it('counts plain, encrypted, empty and unreadable values', () => {
    const { counts, changes } = planSeal(key, rows(), ['access_token', 'refresh_token'])
    expect(counts).toEqual({ rows: 3, values: 5, empty: 1, plain: 3, sealed: 1, unreadable: 1 })
    expect(changes).toHaveLength(3)
  })

  it('offers each plain value encrypted, remembering what it replaced', () => {
    const { changes } = planSeal(key, rows(), ['access_token', 'refresh_token'])
    for (const c of changes) {
      expect(classifyStored(key, c.to)).toBe('sealed')
      expect(c.from).toBe((c.row as Record<string, unknown>)[c.column])
    }
  })

  it('what the script writes, the app opens', () => {
    env('production', KEY)
    const { changes } = planSeal(key, rows(), ['refresh_token'])
    expect(openToken(changes[0].to)).toBe('plain-refresh-a')
  })

  it('run again on its own result, it changes nothing', () => {
    const first = rows()
    for (const c of planSeal(key, first, ['access_token', 'refresh_token']).changes) {
      (c.row as Record<string, unknown>)[c.column] = c.to
    }
    const second = planSeal(key, first, ['access_token', 'refresh_token'])
    expect(second.changes).toHaveLength(0)
    expect(second.counts.plain).toBe(0)
  })

  it('an unusable key gives no key at all', () => {
    expect(deriveKey('short')).toBeNull()
    expect(deriveKey(undefined)).toBeNull()
  })
})
