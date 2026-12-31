// ============================================
// Google tokens, encrypted at rest — the core
// ============================================
// Plain JavaScript on purpose (same reason as lib/support/bundle-core.mjs):
// scripts/seal-google-tokens.mjs runs under bare Node and must seal with
// EXACTLY the construction the app opens. lib/token-crypto.ts is the typed
// face the app imports; this file holds the one implementation.
//
// Nothing here logs, prints or returns a key or a token in an error.

import crypto from 'node:crypto'

export const TOKEN_PREFIX = 'enc:v1:'
export const MIN_KEY_LENGTH = 16

/** Is this raw TOKEN_ENCRYPTION_KEY value usable? */
export function isUsableKey(raw) {
  return typeof raw === 'string' && raw.trim().length >= MIN_KEY_LENGTH
}

/** Any sufficiently long secret, hashed to exactly 32 bytes. Null when unusable. */
export function deriveKey(raw) {
  if (!isUsableKey(raw)) return null
  return crypto.createHash('sha256').update(raw.trim()).digest()
}

export function isSealedValue(value) {
  return typeof value === 'string' && value.startsWith(TOKEN_PREFIX)
}

/** AES-256-GCM: prefix + base64(iv 12 | tag 16 | ciphertext). */
export function sealWithKey(key, value) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return TOKEN_PREFIX + Buffer.concat([iv, cipher.getAuthTag(), ct]).toString('base64')
}

/** Throws when the value was sealed with another key or is damaged. */
export function openWithKey(key, sealed) {
  const raw = Buffer.from(sealed.slice(TOKEN_PREFIX.length), 'base64')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')
}

/** One stored value: 'empty' | 'plain' | 'sealed' | 'unreadable' (sealed, but not with this key). */
export function classifyStored(key, value) {
  if (typeof value !== 'string' || value === '') return 'empty'
  if (!isSealedValue(value)) return 'plain'
  try {
    openWithKey(key, value)
    return 'sealed'
  } catch {
    return 'unreadable'
  }
}

/**
 * What a backfill would do to a set of rows. Pure: no database, no output.
 *
 * `rows` are objects holding the token columns; `columns` names them. Returns
 * counts only, plus `changes` — one entry per plain value, carrying the row,
 * the column, the value as stored (for a compare-and-set update) and its
 * sealed form. Each sealed form is opened again before it is offered, so a
 * value that would not come back is never written.
 */
export function planSeal(key, rows, columns) {
  const counts = { rows: rows.length, values: 0, empty: 0, plain: 0, sealed: 0, unreadable: 0 }
  const changes = []
  for (const row of rows) {
    for (const column of columns) {
      const value = row[column]
      const kind = classifyStored(key, value)
      counts[kind] += 1
      if (kind !== 'empty') counts.values += 1
      if (kind !== 'plain') continue
      const sealed = sealWithKey(key, value)
      if (openWithKey(key, sealed) !== value) throw new Error('A sealed token did not open back to itself; nothing was written')
      changes.push({ row, column, from: value, to: sealed })
    }
  }
  return { counts, changes }
}
