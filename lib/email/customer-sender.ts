// ============================================
// Who an email is really from — the customer behind it
// ============================================
// Parse and "Link to client" need the CUSTOMER's address, and the From header
// is often the company itself:
//   - a website form writes From the company's own concierge@ address, with
//     the customer in Reply-To (or only in its "Email" row);
//   - a colleague forwards a request from info@ to hello@: the customer is in
//     the forwarded message's own "From:" line, or — a forwarded website form —
//     in its "Email" row;
//   - the office answered: the customer is who it was sent to.
//
// The company's own addresses (lib/email/own-address) are never the customer.
// When nothing names one, the address is empty: an empty box is filled in by
// hand, a wrong one is saved. Pure: the inbox and the tests share it.

import { parseMailbox, splitAddresses } from './contact-name'
import { emailHtmlToText } from './polish-email'

export interface Person { name: string | null; email: string }

export interface CustomerSource {
  from?: string | null
  replyTo?: string | null
  to?: string | null
  /** The body as HTML. */
  body?: string | null
}

export type IsOwn = (address: string) => boolean

const ADDRESS = /[A-Za-z0-9._%+'-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24}/

/** "Name <a@b.c>" → { name, email }; a bare address has no name. */
export function parseAddress(header: string | null | undefined): Person | null {
  return addressesIn(header)[0] ?? null
}

/** Every address of a header, in order. */
function addressesIn(header: string | null | undefined): Person[] {
  return splitAddresses(String(header ?? '')).flatMap(part => {
    const { name, email } = parseMailbox(part.trim())
    const bare = email.replace(/^mailto:/i, '')
    return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(bare) ? [{ name, email: bare }] : []
  })
}

/** An address no person reads: never the customer's. */
const NO_REPLY = /^(?:[^@]*[-_.+])?(?:no|do-?not)[-_.]?reply(?:[-_.+][^@]*)?@|^mailer-daemon@/i

// ---------- a forwarded or quoted message inside the body ----------

// The header labels mail programs write, in the languages staff's use.
const FROM = 'From|De|Von|Da|Van|Från|Fra|Od|От|من|差出人'
const TO = 'To|À|A|Para|An|Aan|Til|Till|Do|Кому|إلى|宛先'
const REPLY_TO = 'Reply-To|Répondre à|Responder a|Antwort an|Rispondi a'
const OTHER = 'Date|Sent|Subject|Cc|Envoyé|Objet|Enviado(?: el)?|Fecha|Asunto|Gesendet|Datum|Betreff|Inviato|Data|Oggetto|Verzonden|Onderwerp|Дата|Тема|تاريخ|التاريخ|الموضوع|日付|日時|件名'
const label = (names: string) => new RegExp(`^[>\\s*]*(?:${names})\\s*\\*?\\s*[:：]\\*?\\s*(.*)$`, 'i')
const FROM_LINE = label(FROM)
const TO_LINE = label(TO)
const REPLY_LINE = label(REPLY_TO)
const ANY_LINE = label(`${TO}|${REPLY_TO}|${OTHER}`)

/** "Anna <a@x.it>", "Anna [mailto:a@x.it]", "Anna <a@x.it<mailto:a@x.it>>" → the person. */
function personIn(value: string): Person | null {
  const m = ADDRESS.exec(value)
  if (!m) return null
  const name = value.slice(0, m.index).replace(/mailto:/gi, '').replace(/[<>[\]()"*]/g, '').replace(/\s+/g, ' ').trim()
  return { name: name || null, email: m[0].toLowerCase() }
}

interface Inner { from: Person | null; replyTo: Person | null; to: Person | null; body: string }

/**
 * The messages forwarded inside a text, outermost first. One starts at a
 * "From:" line with another header line (Date, To, Subject…) close below it:
 * a lone "From: Cairo" in a request is not a header.
 */
function forwardedMessages(text: string): Inner[] {
  // Clipped: a header line is short, and these patterns are tried on every line.
  const lines = text.split('\n').map(l => l.slice(0, 500))
  const starts: { at: number; headers: Omit<Inner, 'body'> }[] = []
  for (let i = 0; i < lines.length; i++) {
    const from = FROM_LINE.exec(lines[i])
    if (!from) continue
    let fromValue = from[1]
    let replyTo: Person | null = null
    let to: Person | null = null
    let seen = 0
    let end = i
    let blanks = 0
    for (let j = i + 1; j < lines.length && j <= i + 16; j++) {
      if (!lines[j].trim()) { blanks++; continue }
      if (ANY_LINE.test(lines[j])) {
        const r = REPLY_LINE.exec(lines[j]); if (r) replyTo = personIn(r[1])
        const t = TO_LINE.exec(lines[j]); if (t) to = personIn(t[1])
        seen++; end = j; blanks = 0
      } else if (blanks === 0 && seen === 0 && !ADDRESS.test(fromValue)) {
        // The address wrapped onto the next line.
        fromValue += ` ${lines[j]}`; end = j
      } else if (blanks > 0 || seen === 0) {
        break
      }
    }
    if (seen === 0) continue
    starts.push({ at: i, headers: { from: personIn(fromValue), replyTo, to } })
    i = end
  }
  return starts.map((s, n) => ({
    ...s.headers,
    body: lines.slice(s.at + 1, starts[n + 1]?.at ?? lines.length).join('\n'),
  }))
}

/** "On Mon, 7 Dec 2026, Anna Rossi <anna@x.it> wrote:" → Anna, for each one. */
function quotedPeople(text: string): Person[] {
  return [...text.matchAll(/^[> \t]{0,20}(?:On|Le|El|Am|Il|Op)\s[^\n]{0,300}(?:\n[^\n]{0,200})?(?:wrote|écrit|escribió|schrieb|scritto|schreef)[^\n]{0,80}:[ \t]*$/gim)]
    .flatMap(m => {
      const address = ADDRESS.exec(m[0])
      if (!address) return []
      // The name follows the time ("…, 10:14 Anna Rossi <…>") or the last comma.
      const name = /(?:^|,|\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)\s*([^,<\d\n]+?)\s*<$/i.exec(m[0].slice(0, address.index))?.[1]?.trim()
      return [{ name: name && !/^(?:at|a|à|um|alle)$/i.test(name) ? name : null, email: address[0].toLowerCase() }]
    })
}

/** A form's own row: "Email: anna@x.it", "Visitor email anna@x.it". */
function labelledAddress(text: string): string | null {
  const row = new RegExp(
    `^[> \\t*•■-]{0,40}(?:(?:your|visitor|customer|client|guest|traveller|traveler|contact)(?:'s)? )?e-?mail(?: address)?[ \\t*]{0,5}[:：–-]?[\\s*]{0,10}[<(]?(${ADDRESS.source})`, 'im')
  return row.exec(text)?.[1]?.toLowerCase() ?? null
}

/**
 * The customer an email comes from, or null when nothing names one.
 * In order: Reply-To, From, then — the email being the company's own — the
 * forwarded message, who it was sent to, the form's "Email" row, a quote.
 */
export function customerOf(email: CustomerSource, isOwn: IsOwn): Person | null {
  const ok = (p: Person | null | undefined): p is Person => Boolean(p && !isOwn(p.email) && !NO_REPLY.test(p.email))
  const from = parseAddress(email.from)
  const replyTo = addressesIn(email.replyTo).find(ok)
  if (replyTo) {
    const sameAsFrom = replyTo.email.toLowerCase() === from?.email.toLowerCase()
    return { name: replyTo.name ?? (sameAsFrom ? from!.name : null), email: replyTo.email }
  }
  if (ok(from)) return from

  const text = emailHtmlToText(email.body ?? '')
  const row = (body: string): Person | null => {
    const address = labelledAddress(body)
    return address ? { name: null, email: address } : null
  }

  const forwarded = forwardedMessages(text)
  for (const m of forwarded) {
    const found = [m.replyTo, m.from, row(m.body)].find(ok)
    if (found) return found
  }
  // The company's own answer to the customer — forwarded, or this very email.
  // Several people outside: which of them is the customer is not ours to guess.
  const sentTo = addressesIn(email.to).filter(ok)
  const recipient = forwarded.map(m => m.to).find(ok) ?? (sentTo.length === 1 ? sentTo[0] : null)
  if (recipient) return recipient

  return [row(text), ...quotedPeople(text)].find(ok) ?? null
}

/**
 * The customer of an opened email; when it names none, the first one named in
 * its conversation (oldest first: the person who asked).
 */
export function customerOfThread(email: CustomerSource, thread: readonly CustomerSource[], isOwn: IsOwn): Person | null {
  return [email, ...thread].reduce<Person | null>((found, m) => found ?? customerOf(m, isOwn), null)
}
