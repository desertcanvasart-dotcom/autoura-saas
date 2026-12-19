// ============================================
// "Don't write to me again" — the link at the foot of a past-client email
// ============================================
// docs/plans/PAST-CLIENT-AGENT.md. The link names the client and is signed,
// so nobody can stop someone else's emails by guessing. It never expires: a
// way out must work whenever they read the email. Opening it changes
// nothing (mail scanners open links); the button on the page does.

import crypto from 'node:crypto'

const PURPOSE = 'no-more-trip-emails'

function secret(): string {
  const s = process.env.PAST_CLIENT_LINK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!s) throw new Error('past-clients-link: neither PAST_CLIENT_LINK_SECRET nor SUPABASE_SERVICE_ROLE_KEY is set')
  return s
}

const sign = (clientId: string) => crypto.createHmac('sha256', secret()).update(`${PURPOSE}:${clientId}`).digest('base64url').slice(0, 32)

export function stopToken(clientId: string): string {
  return `${clientId}.${sign(clientId)}`
}

/** The client a token is for, or null when it was not made here. */
export function clientOfStopToken(token: string | null | undefined): string | null {
  if (!token) return null
  const i = token.indexOf('.')
  if (i <= 0) return null
  const id = token.slice(0, i)
  const sig = token.slice(i + 1)
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const want = sign(id)
  if (sig.length !== want.length) return null
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want)) ? id : null
}

export const stopUrl = (appBase: string, clientId: string) => `${appBase.replace(/\/$/, '')}/stop/${stopToken(clientId)}`
