// ============================================
// Google OAuth tokens, encrypted at rest
// ============================================
// A refresh token reads and sends the user's mail (or writes to the company's
// Drive) for as long as it lives. Tokens are sealed with AES-256-GCM under
// TOKEN_ENCRYPTION_KEY when written and opened where they are used
// (lib/gmail.ts, lib/google-drive/connection.ts and the few routes that build
// their own Google client).
//
// IN PRODUCTION THE KEY IS REQUIRED. Storing a token without it throws
// TokenKeyMissingError — it is never saved as plain text. (Until 2026-12 a
// missing key silently stored plain text, and production ran that way.)
// /api/health fails without the key, so a deployment that lacks it never
// takes traffic. Outside production (local development, tests) a missing key
// still stores plain text, so a developer can connect a test mailbox.
//
// Reading accepts both forms: a plain value written before the key was set is
// read as is. Existing plain rows are sealed by the gmail-sync run and by
// scripts/seal-google-tokens.mjs (dry run by default, counts only).
//
// Losing the key means every mailbox and Drive must reconnect — keep it with
// the other secrets. See docs/OPERATIONS.md, "Google token encryption".
//
// The implementation is in token-crypto-core.mjs, shared with the script.

import {
  deriveKey,
  isSealedValue,
  isUsableKey,
  openWithKey,
  sealWithKey,
  MIN_KEY_LENGTH,
} from './token-crypto-core.mjs'

/** Thrown instead of storing a Google token in plain text. Carries no secret. */
export class TokenKeyMissingError extends Error {
  constructor() {
    super(
      `TOKEN_ENCRYPTION_KEY is not set (or is shorter than ${MIN_KEY_LENGTH} characters), ` +
      'so a Google token cannot be stored. Nothing was saved.',
    )
    this.name = 'TokenKeyMissingError'
  }
}

/** Thrown when a stored token cannot be opened. Carries no secret. */
export class TokenUnreadableError extends Error {
  constructor(reason: 'no_key' | 'wrong_key') {
    super(
      reason === 'no_key'
        ? 'A stored Google token is encrypted but TOKEN_ENCRYPTION_KEY is not set'
        : 'A stored Google token could not be opened with TOKEN_ENCRYPTION_KEY (a different key sealed it, or it is damaged)',
    )
    this.name = 'TokenUnreadableError'
  }
}

function key(): Buffer | null {
  return deriveKey(process.env.TOKEN_ENCRYPTION_KEY)
}

/** Is a usable TOKEN_ENCRYPTION_KEY configured? Never reveals it. */
export function tokenKeyConfigured(): boolean {
  return isUsableKey(process.env.TOKEN_ENCRYPTION_KEY)
}

/** Must tokens be sealed here? True in production; false in development and tests. */
export function tokenKeyRequired(): boolean {
  return process.env.NODE_ENV === 'production'
}

export function isSealed(value: string | null | undefined): boolean {
  return isSealedValue(value)
}

/**
 * Encrypt a token for storage.
 *
 * No key: throws TokenKeyMissingError in production; elsewhere returns the
 * value unchanged. An empty value, or one already sealed, is returned as is.
 */
export function sealToken<T extends string | null | undefined>(value: T): T {
  if (typeof value !== 'string' || value === '' || isSealed(value)) return value
  const k = key()
  if (!k) {
    if (tokenKeyRequired()) throw new TokenKeyMissingError()
    return value
  }
  return sealWithKey(k, value) as T
}

/** The usable token: opens a sealed value, passes a plain one through. */
export function openToken<T extends string | null | undefined>(value: T): T {
  if (!isSealed(value)) return value
  const k = key()
  if (!k) throw new TokenUnreadableError('no_key')
  try {
    return openWithKey(k, value as string) as T
  } catch {
    throw new TokenUnreadableError('wrong_key')
  }
}
