// ============================================
// Agent tokens: aut_agent_<prefix>_<secret>
// ============================================
// Shown once when made; only the SHA-256 of the whole token is stored
// (agent_tokens.token_hash). The prefix is stored in clear so a list can show
// which token is which ("aut_agent_k3v9q2…") without revealing it.

import { createHash, randomBytes } from 'crypto'

export const TOKEN_TTL_DAYS = 90
const PREFIX_BYTES = 6 // 8 base64url chars
const SECRET_BYTES = 32

const TOKEN_RE = /^aut_agent_([A-Za-z0-9-]{8})_([A-Za-z0-9_-]{43})$/

export function hashAgentToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/** base64url without '_' in the prefix, so the token splits unambiguously. */
function prefixChars(): string {
  let p = ''
  while (p.length < 8) p += randomBytes(PREFIX_BYTES).toString('base64url').replace(/_/g, '')
  return p.slice(0, 8)
}

export function newAgentToken(now: Date = new Date()): { token: string; prefix: string; hash: string; expiresAt: Date } {
  const prefix = prefixChars()
  const token = `aut_agent_${prefix}_${randomBytes(SECRET_BYTES).toString('base64url')}`
  return {
    token,
    prefix,
    hash: hashAgentToken(token),
    expiresAt: new Date(now.getTime() + TOKEN_TTL_DAYS * 86_400_000),
  }
}

/** The token from `Authorization: Bearer …`, if it is shaped like one. */
export function bearerAgentToken(authorization: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(authorization ?? '')
  if (!m) return null
  return TOKEN_RE.test(m[1]) ? m[1] : null
}

/** What a list shows for a token. */
export function displayPrefix(prefix: string): string {
  return `aut_agent_${prefix}_…`
}
