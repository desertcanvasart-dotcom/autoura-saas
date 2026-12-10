// ============================================
// The sender's own wording for a quote message
// ============================================
// docs/plans/CUSTOMER-LANGUAGE.md §2: the email and the WhatsApp text start
// in the customer's language, and the person sending can still change them.
// The email's subject and opening paragraph are theirs to write; the price
// summary, the button and the closing stay as the quote says (facts). The
// WhatsApp text is theirs in full, with LINK_MARK where the page link goes:
// the link is made only at send time (a fresh one each send).

/** Where the quote page link goes in an edited WhatsApp text. */
export const LINK_MARK = '{link}'

export interface SendWording {
  /** Email: the subject line. */
  subject?: string
  /** Email: the opening (greeting and first paragraph), paragraphs split by a blank line. */
  opening?: string
  /** WhatsApp: the whole message. */
  text?: string
}

/** Caps: a subject is a line; WhatsApp refuses a body over 4,096 characters. */
export const WORDING_LIMITS = { subject: 200, opening: 3000, text: 4000 } as const

const field = (v: unknown, max: number, name: string): { value?: string; error?: string } => {
  if (v === undefined || v === null) return {}
  if (typeof v !== 'string') return { error: `${name} must be text` }
  const t = v.replace(/\r\n/g, '\n').trim()
  if (!t) return {}
  if (t.length > max) return { error: `${name} is too long (${t.length} characters; at most ${max})` }
  return { value: t }
}

/** The wording from a send request's body; blank fields mean the standard wording. */
export function parseWording(body: { subject?: unknown; opening?: unknown; text?: unknown }): { wording: SendWording } | { error: string } {
  const subject = field(body.subject, WORDING_LIMITS.subject, 'The subject')
  const opening = field(body.opening, WORDING_LIMITS.opening, 'The opening')
  const text = field(body.text, WORDING_LIMITS.text, 'The message')
  const error = subject.error ?? opening.error ?? text.error
  if (error) return { error }
  if (subject.value?.includes('\n')) return { error: 'The subject must be one line' }
  return { wording: { ...(subject.value ? { subject: subject.value } : {}), ...(opening.value ? { opening: opening.value } : {}), ...(text.value ? { text: text.value } : {}) } }
}

/** The page link put where the sender left LINK_MARK; added at the end if they removed it, so it never goes missing. */
export function withLink(text: string, url: string | null): string {
  if (!url) return text.split(LINK_MARK).join('').replace(/\n{3,}/g, '\n\n').trim()
  return text.includes(LINK_MARK) ? text.split(LINK_MARK).join(url) : `${text}\n\n${url}`
}

/** An opening as email paragraphs. */
export const openingParagraphs = (opening: string): string[] =>
  opening.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
