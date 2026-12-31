// ============================================
// Sending a quote from its page (email or WhatsApp)
// ============================================
// The send routes refuse a quote with services still at no price (422 with
// `gaps`), as the PDF download does. The page asks the operator, and sends
// it anyway only if they say so — rather than a dead-end error telling them
// to add `allow_incomplete=true` to a request they cannot see. Prices used
// outside their dates are asked about the same way (post-asking.ts).

import { msg } from '@/lib/i18n/core'
import { asWritten, EXPIRED_ASK, postAsking, type Say } from './post-asking'

/** What the send routes answer. */
export interface SendResult {
  success?: boolean
  error?: string
  email?: string
  phone?: string
  /** Email: it went as a reply in the customer's thread. */
  inThread?: boolean
  warning?: string
  gaps?: unknown[]
  /** What went (lib/quotes/send-parts), and the quote page link if it went. */
  parts?: string
  pageUrl?: string | null
  /** The page-link route's answer. */
  link?: { url: string; [k: string]: unknown }
}

export async function postQuoteSend(
  url: string,
  confirmIncomplete: (message: string) => Promise<boolean>,
  /** Sent with every attempt, e.g. { parts: 'both' }. */
  extra: Record<string, unknown> = {},
  /** What "anyway" does here. */
  ask = msg('Send it anyway?'),
  /** The questions in the screen's language. */
  say: Say = asWritten,
): Promise<{ cancelled: true } | { cancelled: false; response: Response; data: SendResult }> {
  const response = await postAsking(
    answers => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...extra, ...answers }) }),
    { gaps: (error, data) => confirmIncomplete(`${say(error, data)} ${say(ask)}`), expired: (error, data) => confirmIncomplete(`${say(error, data)} ${say(EXPIRED_ASK)}`) },
  )
  if (!response) return { cancelled: true }
  const data: SendResult = await response.json().catch(() => ({}))
  return { cancelled: false, response, data }
}
