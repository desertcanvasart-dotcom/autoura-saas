// ============================================
// Email "Polish" — the team member's notes → a finished email
// ============================================
// The email twin of lib/whatsapp/polish-reply.ts, with the same owner's
// rules (2026-11-17): the style is picked each time (the same four styles),
// the language is that of the customer's LAST message (no message from them
// yet = the language of the notes), and no fact may be added — every price,
// date, number or promise comes from the notes or the thread, and a number
// that does not is flagged (unsourcedNumbers).
//
// Only what the person typed is polished: the signature and the quoted
// original below it stay exactly as they are (splitOwnText).

import { polishStyle, type PolishMessage, type PolishStyle } from '@/lib/whatsapp/polish-reply'

export { POLISH_STYLES, DEFAULT_POLISH_STYLE, polishStyle, unsourcedNumbers, type PolishStyle } from '@/lib/whatsapp/polish-reply'

const MAX_TURNS = 10
const MAX_TURN_CHARS = 2500

/** The system prompt and the user turn for one email polish request. */
export function buildEmailPolishPrompt(args: {
  businessName: string
  style: PolishStyle
  notes: string
  messages: readonly PolishMessage[]
  customerName?: string | null
  subject?: string | null
}): { system: string; user: string } {
  const style = polishStyle(args.style)
  const recent = args.messages.slice(-MAX_TURNS)
  const hasInbound = recent.some(m => m.direction === 'inbound')
  const transcript = recent.length
    ? recent.map(m => `${m.direction === 'inbound' ? 'CUSTOMER' : 'US'}: ${m.text.slice(0, MAX_TURN_CHARS)}`).join('\n\n---\n\n')
    : '(no emails yet)'

  const system = `You write emails for ${args.businessName}, a travel company. A team member gives you their NOTES — what they want to say, written quickly, in any language, or a draft they want improved. Turn them into one finished email body they can send to the customer as it is.

STYLE: ${style.label}. ${style.instruction} No emojis in an email.

LANGUAGE: ${hasInbound
    ? "Write in the language of the CUSTOMER's most recent email in the thread, whatever language the notes are in."
    : 'There is no email from the customer yet: write in the language of the notes.'}

FACTS — the most important rule:
- Say what the notes say. Every price, amount, time, date, number of people, place, inclusion or promise must come from the notes or from the email thread. Never add, guess or change one.
- If the notes don't give a fact, leave it out. Don't add placeholders like [price] or [time] — but if the notes themselves contain a placeholder in square brackets, keep it exactly.
- Don't drop anything the notes ask to say or ask.
- Don't add a signature or a person's name. If the notes end with a sign-off or signature, keep it as written.

EMAIL FORMAT: a greeting line, short paragraphs separated by a blank line, and a closing line — unless the style is Short. Plain text only: no markdown, no headings, no **asterisks**, no links unless the notes contain them. Do not repeat the subject line or quote the customer's email.

Reply with JSON only, no code fence:
{"language": "<the language you wrote in, in English, e.g. French>", "message": "<the finished email body>"}`

  const user = [
    args.customerName ? `CUSTOMER NAME: ${args.customerName}` : null,
    args.subject ? `SUBJECT: ${args.subject}` : null,
    'EMAIL THREAD (oldest first):',
    transcript,
    '',
    'NOTES FROM OUR TEAM MEMBER:',
    args.notes.trim(),
  ].filter(l => l !== null).join('\n')

  return { system, user }
}

/** The model's JSON reply → the email body and its language; null when unusable. */
export function parseEmailPolishReply(raw: string): { message: string; language: string | null } | null {
  const text = String(raw ?? '').trim().replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim()
  const json = text.match(/\{[\s\S]*\}/)?.[0]
  if (!json) return null
  try {
    const parsed = JSON.parse(json)
    const message = typeof parsed?.message === 'string' ? cleanEmailText(parsed.message) : ''
    if (!message) return null
    const language = typeof parsed?.language === 'string' && parsed.language.trim() ? parsed.language.trim() : null
    return { message, language }
  } catch {
    return null
  }
}

/** Markdown the model may still use → plain email text. */
export function cleanEmailText(s: string): string {
  return s
    .replace(/\r\n/g, '\n')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// ---------- what the person typed, apart from signature and quote ----------

const decode = (s: string) => s
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')

/** HTML → plain text with paragraph breaks (no DOM: runs anywhere). */
export function emailHtmlToText(html: string): string {
  return decode(
    String(html ?? '')
      // A styled email's CSS and scripts are not words.
      .replace(/<(style|script|head|title)(\s[^>]*)?>[\s\S]*?<\/\1>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6])>\s*/gi, '\n\n')
      .replace(/<li[^>]*>/gi, '\n• ')
      // A form's "Email | a@b.c" row read "Emaila@b.c" with the cells run together.
      .replace(/<\/t[dh]>\s*/gi, ' ')
      .replace(/<\/tr>\s*/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** The index of the tag that opens the block holding `at`. */
function blockStart(html: string, at: number): number {
  const opens = ['<p', '<div', '<br', '<h1', '<h2', '<h3', '<ul', '<ol', '<table']
  let best = -1
  for (const o of opens) best = Math.max(best, html.toLowerCase().lastIndexOf(o, at))
  return best >= 0 ? best : at
}

/**
 * Split a composer body into what the person typed (`own`, HTML) and what
 * follows it untouched (`rest`): the signature and the quoted original.
 * The rest starts at the first of — a "On … wrote:" line, a blockquote, a
 * marked signature block (data-signature), a "--" delimiter, or the first
 * line of a known signature.
 */
export function splitOwnText(html: string, signatureTexts: readonly string[] = []): { own: string; rest: string } {
  const body = String(html ?? '')
  const lower = body.toLowerCase()
  const cuts: number[] = []
  const add = (i: number) => { if (i >= 0) cuts.push(i) }

  add(lower.indexOf('<blockquote'))
  const wrote = /<p[^>]*>\s*On [^<]{1,300}wrote:\s*<\/p>/i.exec(body)
  if (wrote) add(wrote.index)
  const marked = lower.indexOf('data-signature')
  if (marked >= 0) add(blockStart(body, marked))
  const dashes = /<p[^>]*>\s*--\s*(<br\s*\/?>|<\/p>)/i.exec(body)
  if (dashes) add(dashes.index)
  for (const sig of signatureTexts) {
    const first = emailHtmlToText(sig).split('\n').map(l => l.trim()).find(Boolean)
    if (!first || first.length < 3) continue
    const escaped = first.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    const at = Math.max(body.indexOf(escaped), -1)
    // Only a signature line BELOW something typed counts (a body that IS the signature has nothing to polish).
    if (at > 0) add(blockStart(body, at))
  }

  const cut = cuts.length ? Math.min(...cuts) : body.length
  let own = body.slice(0, cut)
  let rest = body.slice(cut)
  // Empty paragraphs and breaks at the end of the typed part go with the rest.
  const trailing = /((?:<p>\s*(?:<br\s*\/?>)?\s*<\/p>|<br\s*\/?>|\s)+)$/i.exec(own)
  if (trailing) { rest = trailing[0] + rest; own = own.slice(0, trailing.index) }
  return { own, rest }
}
