// ============================================
// What a quote send carries: the web page, the PDF, or both
// ============================================
// The person sending chooses, by the conversation and how the customer is
// reacting (owner, 2026-12-03). The same choice for email and WhatsApp.
// docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md §5.

export const SEND_PARTS = ['page', 'pdf', 'both'] as const
export type SendParts = typeof SEND_PARTS[number]
export type SendChannel = 'email' | 'whatsapp'

export function isSendParts(v: unknown): v is SendParts {
  return typeof v === 'string' && (SEND_PARTS as readonly string[]).includes(v)
}

/** A request's choice. Left out means the PDF alone: exactly what every send
 *  did before (API callers, the agent API, older agent proposals). */
export function parseSendParts(v: unknown): SendParts | null {
  if (v === undefined || v === null || v === '') return 'pdf'
  return isSendParts(v) ? v : null
}

export const includesPage = (p: SendParts) => p === 'page' || p === 'both'
export const includesPdf = (p: SendParts) => p === 'pdf' || p === 'both'

/** The channel's own default (owner decision 8): an attachment costs nothing
 *  in an email, and on WhatsApp the page is the only choice that draws the
 *  link's preview card. */
export const CHANNEL_DEFAULT: Record<SendChannel, SendParts> = { email: 'both', whatsapp: 'page' }

/** What the Send dialog starts on: the last choice made for this quote on
 *  this channel (b2c_quotes.send_parts), else the channel default. */
export function initialSendParts(channel: SendChannel, stored: unknown): SendParts {
  const last = stored && typeof stored === 'object' ? (stored as Record<string, unknown>)[channel] : undefined
  return isSendParts(last) ? last : CHANNEL_DEFAULT[channel]
}

export const SEND_PARTS_LABEL: Record<SendParts, string> = {
  page: 'web page',
  pdf: 'PDF',
  both: 'web page and PDF',
}
