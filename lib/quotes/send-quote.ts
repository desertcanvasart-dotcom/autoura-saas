// ============================================
// Send a quote to its client or partner — by email or WhatsApp
// ============================================
// The one place a quote is sent. Used by the Send buttons
// (/api/quotes/[type]/[id]/send and /send-whatsapp) and by an approved agent
// proposal (/api/approvals/[id]/approve). The caller has already checked who
// may send (sendGuard + the quote type's role) — this checks the quote.
//
// Every answer is the JSON the Send routes have always returned, with its
// HTTP status, so the routes stay a thin wrapper. An unexpected failure
// (the quote can't be read) throws, as it did inside the routes.

import { msg } from '@/lib/i18n/core'
import { balanceRule, restAfterDeposit } from '@/lib/quotes/deposit-pay'
import { expiredGate, sentRecord } from '@/lib/pricing/expired-check'
import { pricedSizes } from '@/lib/quotes/price-table'
import { quoteDeposit } from '@/lib/quotes/quote-page-data'
import type { SupabaseClient } from '@supabase/supabase-js'
import { renderToBuffer } from '@react-pdf/renderer'
import { render } from '@react-email/render'
import { createElement } from 'react'
import { Resend } from 'resend'
import { suppressedAmong } from '@/lib/email-suppression'
import { findReplyThread, sendInThread } from '@/lib/quotes/reply-thread'
import { sameSubject } from '@/lib/quotes/reply-subject'
import type { PreviewedEmail } from '@/lib/email/email-preview'
import { formatMoney } from '@/lib/currency-totals'
import { quoteSentUpdate } from '@/lib/quotes/quote-sent-update'
import { loadDocumentIdentity } from '@/lib/document-identity'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { checkQuoteRowDeliverable } from '@/lib/pricing-guards'
import { freshQuotePdf } from '@/lib/quotes/fresh-quote-pdf'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { firstNameOf } from '@/lib/whatsapp-templates'
import { resolveSender } from '@/lib/tenant-email-domain'
import { gapRefusal } from '@/lib/pricing/quote-completeness'
import { loadQuotePrices } from './quote-prices'
import { quotePartyText, quotePriceRows, rowPrice } from '@/lib/quotes/quote-travellers'
import { quoteSaleEnded, SALE_ENDED_ERROR, saleLine, utcToday } from '@/lib/promotions/sale'
import { ensureQuoteLink, priceFingerprint, quotePageUrl } from '@/lib/quotes/quote-link'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'
import { quoteBooking } from '@/lib/trip-page/one-link'
import { includesPage, includesPdf, type SendParts } from '@/lib/quotes/send-parts'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import { emailLook, type EmailLook } from '@/lib/customer-page/email-look'
import { loadQuoteGroup } from '@/lib/quotes/quote-variants'
import { isOpenQuote, mainTripName, readVariantChoices, variantLabels, variantNotes } from '@/lib/quotes/variant-choices'
import { ownHotelsNote, readOwnHotels } from '@/lib/quotes/own-hotels'
import B2CQuotePDF from '@/components/pdf/B2CQuotePDF'
import { b2cPdfProps } from '@/lib/customer-language/quote-pdf'
import { languageGate } from '@/lib/customer-language/send-gate'
import { ENGLISH_MESSAGE, quoteMessageLanguage, type MessageLanguage } from '@/lib/customer-language/quote-message'
import { fill } from '@/lib/customer-language/words'
import { LANGUAGE_INFO, type CustomerLanguage } from '@/lib/customer-language/languages'
import { LINK_MARK, withLink, type SendWording } from '@/lib/quotes/send-wording'
import type { SendChannel } from '@/lib/quotes/send-parts'
import B2BQuotePDF from '@/components/pdf/B2BQuotePDF'
import B2CQuoteEmail from '@/components/emails/B2CQuoteEmail'
import B2BQuoteEmail from '@/components/emails/B2BQuoteEmail'

export type QuoteType = 'b2c' | 'b2b'

export interface SendQuoteInput {
  tenantId: string
  type: QuoteType
  id: string
  /** The address or number to send to; the client's / partner's own when left out. */
  to?: string | null
  /** Who it is addressed to, for a quote with no client of its own (the trip's client). */
  toName?: string | null
  /** Send the link the quote already has while it opens at this price, instead
   *  of a new one: sent from the trip page, whose Share copies the same link. */
  keepLink?: boolean
  /** The person said they mean to send a quote with unpriced services. */
  allowIncomplete: boolean
  /** What goes: the web page, the PDF, or both (lib/quotes/send-parts). Left
   *  out means the PDF alone, as every send did before the quote page. */
  parts?: SendParts
  /** Other versions of this trip whose prices go in the same message, each
   *  with its own page, which the customer switches between on the one they
   *  open (lib/quotes/version-switch). From the main quote. */
  withVersions?: string[]
  /** The app's address, for the quote page link (/q/…). */
  appBase?: string
  /** The prices used outside their dates this person was shown and confirmed
   *  (lib/pricing/expired-check). */
  confirmExpired?: string[]
  /** Who is sending (recorded on the link). */
  sentBy?: string | null
  /** The sender's own subject and opening (email) or text (WhatsApp), from
   *  the Send dialog (lib/quotes/send-wording). Client quotes only. */
  wording?: SendWording
  /** Email, sent from the trip page: the itinerary PDF made there. It goes in
   *  place of the quote's own PDF only while it shows the same price, and the
   *  message is in English like it (tripPdfFits). */
  tripPdf?: TripPdf | null
  /** Email: a blind copy to the company's own address. */
  copyCompany?: boolean
  /** 'confirm': the customer said yes; ask them to accept on the page, where
   *  the deposit link then shows (migration 548). The same link, the page
   *  only, no other versions; the wording says so. */
  purpose?: SendPurpose
  /** Email: answer with the email itself, and send nothing: no link is made,
   *  no PDF is rendered, the quote stays as it is (lib/email/email-preview). */
  preview?: boolean
}

export type SendPurpose = 'quote' | 'confirm'

/** "They said yes": the page alone, the link they already hold, one price. */
function asSent(input: SendQuoteInput): SendQuoteInput {
  return input.purpose === 'confirm' ? { ...input, parts: 'page', withVersions: [], keepLink: true } : input
}

/**
 * The "accept to confirm" paragraphs (after the greeting): thanks, the
 * deposit link that shows once they accept, and when the rest is paid —
 * from the company's deposit settings, as the page says it.
 */
async function confirmBody(db: SupabaseClient, tenantId: string, quote: QuoteRow, L: MessageLanguage): Promise<string> {
  const [{ data: tenant }, { data: itin }] = await Promise.all([
    db.from('tenants').select('deposit_percent, day_tour_deposit_percent, balance_due, balance_days_before').eq('id', tenantId).maybeSingle(),
    quote.itinerary_id
      ? db.from('itineraries').select('package_type').eq('id', quote.itinerary_id).eq('tenant_id', tenantId).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const total = Number(quote.selling_price)
  const deposit = quoteDeposit(tenant as Record<string, unknown> | null, Number.isFinite(total) ? total : null,
    (itin as { package_type?: unknown } | null)?.package_type === 'day-trips')
  const { w, money } = L
  const amount = deposit?.amount != null ? ` (${money(deposit.amount, quote.currency)})` : ''
  const pay = deposit?.percent != null ? fill(w.confirmPay, { percent: deposit.percent, amount }) : w.confirmPayPlain
  const rule = balanceRule(tenant as Record<string, unknown> | null)
  const left = restAfterDeposit(Number.isFinite(total) ? total : null, deposit?.amount ?? null)
  const rest = left != null && left > 0 ? ` (${money(left, quote.currency)})` : ''
  const restLine = rule.due === 'on_arrival' ? fill(w.confirmRestArrival, { rest })
    : rule.due === 'before_trip' && rule.daysBefore ? fill(w.confirmRestBefore, { rest, days: rule.daysBefore })
    : ''
  return `${w.confirmThanks}\n\n${pay}${restLine ? ` ${restLine}` : ''}`
}

export interface TripPdf { filename: string; base64: string; total: number; currency: string }

/** The trip's PDF says what the quote's page says: same price, same currency, same language. */
export function tripPdfFits(pdf: TripPdf, quote: { selling_price?: unknown; currency?: unknown; customer_language?: unknown }): boolean {
  const language = quote.customer_language
  return (!language || language === 'en')
    && String(pdf.currency || '').toUpperCase() === String(quote.currency || 'EUR').toUpperCase()
    && Math.abs(Number(quote.selling_price) - pdf.total) <= 0.01
}

export interface SendQuoteResult {
  ok: boolean
  status: number
  /** The JSON body the Send routes return. */
  json: Record<string, unknown>
}

const answer = (status: number, json: Record<string, unknown>): SendQuoteResult => ({ ok: status < 300, status, json })

// Lazy-initialized Resend client (avoids build-time errors when env vars unavailable)
let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) {
    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) throw new Error('RESEND_API_KEY is not defined in environment variables')
    _resend = new Resend(apiKey)
  }
  return _resend
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the quote row with its joins, as the routes read it */
type QuoteRow = any

interface Loaded { quote: QuoteRow; recipientName: string; email: string; phone: string }

/** The quote with its client or partner, in this company. */
async function loadQuote(db: SupabaseClient, tenantId: string, type: QuoteType, id: string, toName?: string | null): Promise<Loaded | SendQuoteResult> {
  if (type === 'b2c') {
    const { data, error } = await db
      .from('b2c_quotes')
      .select(`
        *,
        clients ( full_name, email, phone, nationality ),
        itineraries ( itinerary_code, trip_name, start_date, end_date, total_days, own_hotels )
      `)
      .eq('id', id)
      .eq('tenant_id', tenantId) // Multi-tenancy check
      .single()
    if (error) throw error
    const quote = data as QuoteRow
    if (!quote) return answer(404, { success: false, error: msg('Quote not found') })
    if (!quote.clients && !toName) return answer(400, { success: false, error: msg('Quote has no associated client') })
    return { quote, recipientName: toName || quote.clients.full_name, email: quote.clients?.email, phone: quote.clients?.phone }
  }
  const { data, error } = await db
    .from('b2b_quotes')
    .select(`
      *,
      b2b_partners ( company_name, partner_code, contact_name, email, phone, country ),
      itineraries ( itinerary_code, trip_name, start_date, total_days )
    `)
    .eq('id', id)
    .eq('tenant_id', tenantId) // Multi-tenancy check
    .single()
  if (error) throw error
  const quote = data as QuoteRow
  if (!quote) return answer(404, { success: false, error: msg('Quote not found') })
  if (!quote.b2b_partners) return answer(400, { success: false, error: msg('Quote has no associated partner') })
  return {
    quote,
    recipientName: quote.b2b_partners.contact_name || quote.b2b_partners.company_name,
    email: quote.b2b_partners.email,
    phone: quote.b2b_partners.phone,
  }
}

/** The completeness and deliverable-price gates both channels share. */
async function priceGates(db: SupabaseClient, tenantId: string, quote: QuoteRow, type: QuoteType, input: SendQuoteInput): Promise<SendQuoteResult | null> {
  // The same completeness gate as the PDF download: a quote with services
  // still at no price was sent without a word. `allow_incomplete` is the
  // operator saying they mean it (the page asks them first).
  // A hotel or ship with no price is never waved through.
  const prices = await loadQuotePrices(db, tenantId, type, quote)
  if (!prices.ok) return answer(prices.status, { success: false, error: prices.error })
  const refused = gapRefusal(prices.completeness, input.allowIncomplete, { of: 'This quote has', hint: '' })
  if (refused) return answer(422, { ...refused, error: refused.error.trim() })
  // Prices used outside their dates: the person confirms them once. A preview
  // sends nothing, so it does not ask.
  if (!input.preview) {
    const expired = await expiredGate(db, tenantId, sentRecord(type, quote), { userId: input.sentBy, confirmed: input.confirmExpired ?? [] })
    if (expired) return answer(expired.status, expired.json)
  }
  if (type === 'b2c' && quoteSaleEnded(quote, utcToday())) return answer(409, { success: false, error: SALE_ENDED_ERROR })
  // Output gate (harness Layer 2): never send a non-deliverable price.
  const priceCheck = checkQuoteRowDeliverable(quote, type)
  if (!priceCheck.ok) {
    return answer(422, {
      success: false,
      error: msg('This quote cannot be sent — its price is not deliverable. Resolve the issues and re-price before sending.'),
      violations: priceCheck.violations,
    })
  }
  return null
}

/** A draft becomes sent (lib/quotes/quote-sent-update). A failure here doesn't undo a send that went. */
async function markSent(
  db: SupabaseClient, tenantId: string, type: QuoteType, id: string, status: string, via: 'email' | 'whatsapp',
  parts: SendParts, lastChoices: unknown, keepChoice = false,
) {
  const base = quoteSentUpdate(type, status, via)
  // B2C: what went, and the choice the Send dialog starts on next time for
  // this channel (migration 498). B2B has neither column.
  const updateData: Record<string, unknown> | null = type === 'b2c'
    ? {
        ...(base ?? {}),
        sent_parts: parts,
        send_parts: { ...(lastChoices && typeof lastChoices === 'object' ? lastChoices as Record<string, unknown> : {}), ...(keepChoice ? {} : { [via]: parts }) },
      }
    : base
  if (!updateData) return
  const { error } = await db.from(type === 'b2c' ? 'b2c_quotes' : 'b2b_quotes').update(updateData).eq('id', id).eq('tenant_id', tenantId)
  if (error) console.error('Quote update error:', error)
}

/** What this send carries, checked: the web page is for B2C quotes only
 *  (owner decision 1), and needs the app's address for its link. */
function partsFor(input: SendQuoteInput): { parts: SendParts } | SendQuoteResult {
  const parts = input.parts ?? 'pdf'
  if (input.purpose === 'confirm' && input.type !== 'b2c') {
    return answer(400, { success: false, error: msg('"Accept to confirm" is for client quotes only.') })
  }
  if (includesPage(parts) && input.type !== 'b2c') {
    return answer(400, { success: false, error: msg('The quote web page is for client quotes only. Send the PDF.') })
  }
  if (includesPage(parts) && !(input.appBase || process.env.NEXT_PUBLIC_APP_URL)) {
    return answer(500, { success: false, error: msg('The app address is not configured, so the quote page link cannot be made.') })
  }
  return { parts }
}

/** A new link to the quote's page for this send; the one before stops working. Once booked, the same link (the trip's page). */
async function pageLink(db: SupabaseClient, input: SendQuoteInput, quote: QuoteRow): Promise<{ url: string } | SendQuoteResult> {
  if (input.preview) {
    const base = await customerLinkBaseFor(db, input.tenantId, (input.appBase || process.env.NEXT_PUBLIC_APP_URL)!)
    return { url: quotePageUrl(base, 'preview') }
  }
  const made = await ensureQuoteLink(db, {
    tenantId: input.tenantId,
    quoteId: input.id,
    fingerprint: priceFingerprint(quote),
    validUntil: quote.valid_until ?? null,
    createdBy: input.sentBy ?? null,
    fresh: !input.keepLink,
    booked: !!(await quoteBooking(db, input.tenantId, input.id)),
  })
  if (!made.ok) {
    console.error('Quote page link error:', made.error)
    return answer(500, { success: false, error: msg('The quote page link could not be made. Try again, or send the PDF.') })
  }
  // The company's trip address when it has one (lib/customer-page/hosts.ts).
  const base = await customerLinkBaseFor(db, input.tenantId, (input.appBase || process.env.NEXT_PUBLIC_APP_URL)!)
  return { url: quotePageUrl(base, made.link.token) }
}

/** The pieces of a version's notes that are the trip's own text (translated, lib/customer-language). */
function noteParts(quote: QuoteRow) {
  return {
    sale: saleLine(quote, formatMoney),
    hotels: ownHotelsNote(readOwnHotels(quote.itineraries?.own_hotels)),
    variants: variantNotes(quote.variant_choices).map(n => n.text),
  }
}

/** What a version leaves out or does differently, in the customer's words (and language). */
function customerNotes(quote: QuoteRow, L: MessageLanguage = ENGLISH_MESSAGE): string[] {
  const { sale, hotels, variants } = noteParts(quote)
  return [...(sale ? [L.tx(sale)] : []), ...(hotels ? [`${L.w.hotelsNotIncluded} ${L.tx(hotels)}`] : []), ...variants.map(L.tx)]
}

const tierLabel = (tier: string | null | undefined) => (tier ? tier.charAt(0).toUpperCase() + tier.slice(1) : '')

/** The language the customer's message goes out in: every piece of the trip's own text it shows must be approved. */
async function messageLanguage(db: SupabaseClient, tenantId: string, quote: QuoteRow, prices: Prices): Promise<MessageLanguage> {
  const own = (q: QuoteRow) => {
    const n = noteParts(q)
    return [n.sale, n.hotels, ...n.variants, quotePartyText(q), ...(quotePriceRows(q) ?? []).map(r => r.label)]
  }
  return quoteMessageLanguage(db, tenantId, quote as unknown as Record<string, unknown>, [
    quote.itineraries?.trip_name || quote.trip_name, tierLabel(quote.tier), quote.client_notes, ...own(quote),
    prices.mainLabel, ...prices.others.flatMap(o => [o.label, ...own(o.quote)]),
  ])
}

interface OtherPrice { quote: QuoteRow; label: string; url: string }
interface Prices { mainLabel: string | null; others: OtherPrice[] }

/** The other versions to send, checked like the quote itself, before anything goes. */
async function checkOtherPrices(db: SupabaseClient, input: SendQuoteInput, parts: SendParts): Promise<{ others: QuoteRow[] } | SendQuoteResult> {
  const ids = [...new Set(input.withVersions ?? [])]
  if (ids.length === 0) return { others: [] }
  if (input.type !== 'b2c' || !includesPage(parts)) {
    return answer(400, { success: false, error: msg('Each price has its own web page: choose Web page or Both.') })
  }
  const group = await loadQuoteGroup(db, input.tenantId, input.id)
  const chosen = group?.variants.filter(v => ids.includes(v.id)) ?? []
  if (!group || group.main.id !== input.id || !isOpenQuote(group.main.status) || chosen.length !== ids.length || !chosen.every(v => isOpenQuote(v.status))) {
    return answer(409, { success: false, error: msg('One of these versions is closed or no longer there. Reload the page and choose again.') })
  }
  const stale = chosen.filter(v => v.outOfDate)
  if (stale.length) {
    return answer(409, { success: false, error: `${stale.map(v => `${v.number} (${v.label})`).join(', ')}: out of date, because ${group.main.number} changed. Make it again before sending.` })
  }
  const others: QuoteRow[] = []
  for (const v of chosen) {
    const loaded = await loadQuote(db, input.tenantId, 'b2c', v.id, input.toName)
    if ('json' in loaded) return loaded
    const gate = await priceGates(db, input.tenantId, loaded.quote, 'b2c', input)
    if (gate) return answer(gate.status, { ...gate.json, error: `${v.number} (${v.label}): ${gate.json.error}` })
    others.push(loaded.quote)
  }
  return { others }
}

/** What to call each price beside the others in this message. */
function priceLabels(quotes: QuoteRow[]): { mainLabel: string | null; labels: string[] } {
  if (quotes.length === 0) return { mainLabel: null, labels: [] }
  const [mainLabel, ...labels] = variantLabels([null, ...quotes.map(q => readVariantChoices(q.variant_choices))])
  return { mainLabel, labels }
}

/** Their links, and what to call each price beside the others in this message. */
async function otherPrices(db: SupabaseClient, input: SendQuoteInput, quotes: QuoteRow[]): Promise<Prices | SendQuoteResult> {
  if (quotes.length === 0) return { mainLabel: null, others: [] }
  const { mainLabel, labels } = priceLabels(quotes)
  const others: OtherPrice[] = []
  for (const [i, quote] of quotes.entries()) {
    const link = await pageLink(db, { ...input, id: quote.id }, quote)
    if ('json' in link) return link
    others.push({ quote, label: labels[i], url: link.url })
  }
  return { mainLabel, others }
}

/** Price rows with their labels in the message's language. */
const translatedRows = <R extends { label: string }>(rows: R[] | null, L: MessageLanguage): R[] | null =>
  rows ? rows.map(r => ({ ...r, label: L.tx(r.label) })) : rows

/** The client's WhatsApp text, in the message's language. */
function b2cWhatsAppText(a: {
  quote: QuoteRow; L: MessageLanguage; recipientName: string; businessName: string; businessEmail: string
  pageUrl: string | null; pdf: boolean; mainLabel: string | null; others: Array<{ quote: QuoteRow; label: string }>
}): string {
  const { quote, L, recipientName, businessName, businessEmail, pageUrl, mainLabel, others } = a
  const { w, tx } = L
  const ownTrip = quote.itineraries?.trip_name || quote.trip_name
  const day = (d: string | null | undefined) => waDay(d, L)
  const contactLines = businessEmail ? `📧 ${businessEmail}\n` : ''
  // No dates yet: no Dates line, never today's date.
  const startDate = day(quote.itineraries?.start_date)
  const endDate = day(quote.itineraries?.end_date)
  const money = L.money
  const perPerson = (q: QuoteRow) => {
    const rows = quotePriceRows(q)
    return rows
      ? rows.map(row => `💵 *${tx(row.label)}: ${rowPrice(row, v => money(v, q.currency))}*`).join('\n')
      : `💵 *${w.waPerPerson}: ${money(q.price_per_person, q.currency)}*`
  }
  const notes = customerNotes(quote, L)
  const party = quotePartyText(quote)
  return (businessName ? `🌟 *${businessName}* 🌟\n\n` : '') +
    `${fill(w.dear, { name: recipientName })}\n\n` +
    `${w.waThanks}\n\n` +
    `📋 *${fill(w.waQuote, { number: quote.quote_number })}*\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `🎯 *${w.waTour}:* ${ownTrip ? tx(ownTrip) : w.yourTour}\n` +
    (startDate ? `📅 *${w.waDates}:* ${startDate}${endDate ? ` - ${endDate}` : ''}\n` : '') +
    (quote.itineraries?.total_days ? `⏱️ *${w.duration}:* ${fill(w.nDays, { n: quote.itineraries.total_days })}\n` : '') +
    `👥 *${w.travelers}:* ${party ? tx(party) : quote.num_travelers === 1 ? w.onePerson : fill(w.nPeople, { n: quote.num_travelers })}\n` +
    `🏆 *${w.waServiceLevel}:* ${tx(tierLabel(quote.tier))}\n\n` +
    `💰 *${mainLabel ? tx(mainLabel).toUpperCase() : w.waTotal}: ${money(quote.selling_price, quote.currency)}*\n` +
    `${perPerson(quote)}\n\n` +
    (notes.length ? `${notes.map(n => `ℹ️ ${n}`).join('\n')}\n\n` : '') +
    // What is included is in the quote itself — not a fixed list that
    // promised a guide, entrance fees and meals whatever was quoted.
    (pageUrl && !others.length ? `✨ *${w.waSeeOnline}*\n${pageUrl}\n\n` : '') +
    others.map(o =>
      `💰 *${tx(o.label).toUpperCase()}: ${money(o.quote.selling_price, o.quote.currency)}*\n` +
      `${perPerson(o.quote)}\n` +
      `${customerNotes(o.quote, L).map(n => `ℹ️ ${n}\n`).join('')}\n`).join('') +
    // One link: the page switches between the versions.
    (pageUrl && others.length ? `✨ *${fill(w.waCompare, { n: others.length + 1 })}*\n${pageUrl}\n${fill(w.acceptOne, { n: others.length + 1 })}\n\n` : '') +
    (a.pdf ? `📄 *${w.waPdf}*\n\n` : `📄 *${w.waOnPage}*\n\n`) +
    (quote.valid_until ? `⏰ *${w.waValid}* ${day(quote.valid_until)}\n\n` : '') +
    (quote.client_notes ? `📝 *${w.specialNotes}* ${tx(quote.client_notes)}\n\n` : '') +
    `💳 *${w.waReady}*\n` +
    `${businessEmail ? w.waReplyContact : w.waReply}\n` +
    contactLines +
    `${w.waLookForward} ✨\n\n` +
    (businessName ? `${w.regards}\n${fill(w.team, { company: businessName })}` : w.regards)
}

/** "They said yes" on WhatsApp: the greeting, the confirm paragraphs, the page link. */
function confirmWhatsAppText(a: { L: MessageLanguage; recipientName: string; businessName: string; body: string; pageUrl: string | null }): string {
  const { w } = a.L
  return (a.businessName ? `🌟 *${a.businessName}* 🌟\n\n` : '') +
    `${fill(w.dear, { name: a.recipientName })}\n\n${a.body}\n\n` +
    (a.pageUrl ? `✨ ${a.pageUrl}\n\n` : '') +
    (a.businessName ? `${w.regards}\n${fill(w.team, { company: a.businessName })}` : w.regards)
}

/** "8 November 2026", never toLocaleDateString()'s bare "11/8/2026". */
function waDay(d: string | null | undefined, L: MessageLanguage): string | null {
  const t = d ? new Date(d) : null
  return t && !Number.isNaN(t.getTime()) ? t.toLocaleDateString(L.locale ?? 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null
}

/** The look of the page the email's button opens, with the photo that page
 *  opens with (lib/quotes/quote-page-data). No photo never stops a send. */
async function quoteEmailLook(db: SupabaseClient, tenantId: string, quote: QuoteRow, uploadedLogo: unknown): Promise<EmailLook> {
  const look = await loadCustomerLook(db, tenantId)
  let tripPhotos: unknown[] = []
  const trip = mainTripName(quote.itineraries?.trip_name || quote.trip_name || '', readVariantChoices(quote.variant_choices)).replace(/[%_\\]/g, '')
  if (trip) {
    try {
      const { data } = await db.from('tour_templates').select('image_url, gallery_urls')
        .eq('tenant_id', tenantId).ilike('template_name', trip).limit(1).maybeSingle()
      tripPhotos = [data?.image_url, ...(Array.isArray(data?.gallery_urls) ? data.gallery_urls : [])]
    } catch (e) {
      console.error('Quote email photo:', e)
    }
  }
  return emailLook(look, { uploadedLogo, tripPhotos })
}

/** Email the quote — its page, its PDF or both — from the company's sender. */
export async function sendQuoteEmail(db: SupabaseClient, sent: SendQuoteInput): Promise<SendQuoteResult> {
  const input = asSent(sent)
  const { tenantId, type, id } = input
  const loaded = await loadQuote(db, tenantId, type, id, input.toName)
  if ('json' in loaded) return loaded
  const { quote, recipientName } = loaded

  const toEmail = input.to || loaded.email
  if (!toEmail) return answer(400, { success: false, error: msg('No recipient email address found') })

  const gate = await priceGates(db, tenantId, quote, type, input)
  if (gate) return gate
  const unready = type === 'b2c' ? await languageGate(db, tenantId, quote as Record<string, unknown>) : null
  if (unready) return answer(409, { success: false, error: unready })
  const chosen = partsFor(input)
  if ('json' in chosen) return chosen
  const { parts } = chosen
  const checked = await checkOtherPrices(db, input, parts)
  if ('json' in checked) return checked

  // Who it is from: the tenant (Settings → Organization). The email said
  // "AUTOURA" and "Egypt", listed the platform's own email and phone, and
  // went from the platform's address with no reply-to the agency.
  const { data: sender } = await db
    .from('tenants')
    .select('company_name, tagline, logo_url, contact_email, company_phone, company_website, email_domain, email_from_local, email_domain_status')
    .eq('id', tenantId)
    .maybeSingle()
  const company = {
    name: sender?.company_name,
    tagline: sender?.tagline,
    email: sender?.contact_email,
    phone: sender?.company_phone,
    website: sender?.company_website,
  }
  // A calculator quote has no itinerary: its own trip_name (the tour).
  const tripName = quote.itineraries?.trip_name || quote.trip_name || 'Your tour'

  // The PDF only when it goes: a page-only send renders nothing up front.
  let pdfBuffer: Buffer | null = null
  let pdfName = `${quote.quote_number}.pdf`
  if (includesPdf(parts) && input.tripPdf && tripPdfFits(input.tripPdf, quote)) {
    if (!input.preview) pdfBuffer = Buffer.from(input.tripPdf.base64, 'base64')
    pdfName = input.tripPdf.filename
  } else if (includesPdf(parts) && !input.preview) {
    const identity = await loadDocumentIdentity(tenantId)
    const pdfDoc = type === 'b2c'
      ? createElement(B2CQuotePDF, { quote, company: identity, ...(await b2cPdfProps(db, tenantId, quote as Record<string, unknown>)) })
      : createElement(B2BQuotePDF, { quote, company: identity })
    pdfBuffer = await renderToBuffer(pdfDoc as any) as Buffer
  }

  // The quote's own web page (/q/…), never the staff page /quotes/…, which
  // sent every client who clicked it to /login.
  let viewQuoteUrl: string | undefined
  if (includesPage(parts)) {
    const link = await pageLink(db, input, quote)
    if ('json' in link) return link
    viewQuoteUrl = link.url
  }
  const prices = await otherPrices(db, input, checked.others)
  if ('json' in prices) return prices
  const { mainLabel, others } = prices
  const L = type === 'b2c' ? await messageLanguage(db, tenantId, quote, prices) : ENGLISH_MESSAGE
  const ownTrip = quote.itineraries?.trip_name || quote.trip_name
  const emailHtml = type === 'b2c'
    ? await render(createElement(B2CQuoteEmail, {
        clientName: recipientName,
        quoteNumber: quote.quote_number,
        tripName: ownTrip ? L.tx(ownTrip) : L.w.yourTour,
        // No dates yet: the row is left out, not filled with today.
        startDate: quote.itineraries?.start_date ?? null,
        duration: quote.itineraries?.total_days || 0,
        numTravelers: quote.num_travelers,
        pricePerPerson: quote.price_per_person,
        party: quotePartyText(quote) ? L.tx(quotePartyText(quote)) : null,
        priceRows: translatedRows(quotePriceRows(quote), L),
        totalPrice: quote.selling_price,
        currency: quote.currency,
        validUntil: quote.valid_until,
        clientNotes: quote.client_notes ? L.tx(quote.client_notes) : quote.client_notes,
        viewQuoteUrl,
        notes: customerNotes(quote, L),
        priceLabel: mainLabel ? L.tx(mainLabel) : mainLabel,
        otherPrices: others.map(o => ({
          label: L.tx(o.label),
          quoteNumber: o.quote.quote_number,
          totalPrice: o.quote.selling_price,
          pricePerPerson: o.quote.price_per_person,
          priceRows: translatedRows(quotePriceRows(o.quote), L),
          currency: o.quote.currency,
          notes: customerNotes(o.quote, L),
          url: o.url,
        })),
        pdfAttached: includesPdf(parts),
        look: await quoteEmailLook(db, tenantId, quote, sender?.logo_url),
        company,
        opening: input.wording?.opening
          ?? (input.purpose === 'confirm' ? `${fill(L.w.dear, { name: recipientName })}\n\n${await confirmBody(db, tenantId, quote, L)}` : null),
        w: L.w,
        money: L.money,
        locale: L.locale,
      }))
    : await render(createElement(B2BQuoteEmail, {
        partnerName: quote.b2b_partners?.company_name || 'Partner',
        contactName: quote.b2b_partners?.contact_name,
        quoteNumber: quote.quote_number,
        tripName,
        startDate: quote.itineraries?.start_date ?? null,
        duration: quote.itineraries?.total_days || 0,
        tier: quote.tier,
        tourLeaderIncluded: quote.tour_leader_included,
        pricingTable: quote.pricing_table,
        currency: quote.currency,
        validFrom: quote.valid_from,
        validUntil: quote.valid_until,
        season: quote.season,
        viewQuoteUrl,
        pdfAttached: includesPdf(parts),
        look: await quoteEmailLook(db, tenantId, quote, sender?.logo_url),
        company,
      }))

  // A customer who wrote by email gets it as a reply in that thread, unless
  // the sender gave it a subject of its own (lib/quotes/reply-thread).
  const found = type === 'b2c' ? await findReplyThread(db, { tenantId, userId: input.sentBy, to: toEmail }) : null
  const thread = found && (!input.wording?.subject || sameSubject(input.wording.subject, found.subject)) ? found : null
  const emailSubject = type === 'b2c'
    ? input.wording?.subject ?? thread?.subject ?? fill(input.purpose === 'confirm' ? L.w.confirmSubject : L.w.subject, { number: quote.quote_number })
    : `Partner rate sheet - ${quote.quote_number} - ${tripName}`

  // An address that bounced or complained before is not mailed again
  // (migration 437): it is what gets the sending domain suspended.
  if ((await suppressedAmong([toEmail])).size > 0) {
    return answer(422, { success: false, error: `Not sent: ${toEmail} bounced or reported spam before. Check the address with the client.` })
  }

  if (input.preview) {
    const email: PreviewedEmail = {
      to: toEmail,
      bcc: (input.copyCompany && sender?.contact_email) || undefined,
      subject: emailSubject,
      html: emailHtml,
      attachments: includesPdf(parts) ? [pdfName] : [],
    }
    return answer(200, { success: true, preview: [email] })
  }

  const done = async (emailId: string | undefined, inThread: boolean) => {
    // A "they said yes" send leaves the Send window's usual choice as it was.
    await markSent(db, tenantId, type, id, quote.status, 'email', input.purpose === 'confirm' ? (quote.sent_parts ?? parts) : parts, quote.send_parts, input.purpose === 'confirm')
    for (const { quote: other } of others) await markSent(db, tenantId, type, other.id, other.status, 'email', 'page', other.send_parts)
    return answer(200, { success: true, message: 'Quote sent successfully', email: toEmail, emailId, parts, pageUrl: viewQuoteUrl ?? null, inThread })
  }
  if (thread) {
    const reply = await sendInThread(db, thread, {
      tenantId, userId: input.sentBy!, to: toEmail, bcc: input.copyCompany ? sender?.contact_email : null, subject: emailSubject, html: emailHtml,
      attachments: pdfBuffer ? [{ filename: pdfName, mimeType: 'application/pdf', data: pdfBuffer.toString('base64') }] : [],
    })
    if (reply) return done(reply.id, true)
  }

  const { data: emailData, error: emailError } = await getResend().emails.send({
    // The tenant's own verified domain, else the platform address under
    // the tenant's name (lib/tenant-email-domain) — as /api/send-email.
    from: resolveSender(sender, process.env.RESEND_FROM_EMAIL || 'quotes@getautoura.net').from,
    ...(sender?.contact_email ? { replyTo: sender.contact_email } : {}),
    ...(input.copyCompany && sender?.contact_email ? { bcc: sender.contact_email } : {}),
    to: toEmail,
    subject: emailSubject,
    html: emailHtml,
    ...(pdfBuffer ? { attachments: [{ filename: pdfName, content: pdfBuffer }] } : {}),
  })
  if (emailError) {
    console.error('Email sending error:', emailError)
    throw new Error(`Failed to send email: ${emailError.message}`)
  }
  return done(emailData?.id, false)
}

/** WhatsApp the quote — its page, a fresh PDF or both — from the company's number. */
export async function sendQuoteWhatsApp(db: SupabaseClient, sent: SendQuoteInput): Promise<SendQuoteResult> {
  const input = asSent(sent)
  const { tenantId, type, id } = input
  const loaded = await loadQuote(db, tenantId, type, id, input.toName)
  if ('json' in loaded) return loaded
  const { quote, recipientName } = loaded

  const toPhone = input.to || loaded.phone
  if (!toPhone) return answer(400, { success: false, error: msg('No recipient phone number found') })

  const gate = await priceGates(db, tenantId, quote, type, input)
  if (gate) return gate
  const unready = type === 'b2c' ? await languageGate(db, tenantId, quote as Record<string, unknown>) : null
  if (unready) return answer(409, { success: false, error: unready })
  const chosen = partsFor(input)
  if ('json' in chosen) return chosen
  const { parts } = chosen
  const checked = await checkOtherPrices(db, input, parts)
  if ('json' in checked) return checked

  // A fresh PDF for every send that carries one (lib/quotes/fresh-quote-pdf):
  // it reused quote.pdf_url, which expired after 7 days or showed old prices.
  let mediaUrl: string | undefined
  if (includesPdf(parts)) {
    const fresh = await freshQuotePdf(db, { type, quote, tenantId })
    if (!fresh.ok) {
      console.error('Error uploading PDF:', fresh.error)
      return answer(500, { success: false, error: msg('Failed to generate PDF for WhatsApp') })
    }
    mediaUrl = fresh.url
  }
  // The page link goes in the text. Alone (no media), WhatsApp draws its
  // preview card from the page's Open Graph tags.
  let pageUrl: string | null = null
  if (includesPage(parts)) {
    const link = await pageLink(db, input, quote)
    if ('json' in link) return link
    pageUrl = link.url
  }
  const prices = await otherPrices(db, input, checked.others)
  if ('json' in prices) return prices
  const { mainLabel, others } = prices
  const L = type === 'b2c' ? await messageLanguage(db, tenantId, quote, prices) : ENGLISH_MESSAGE

  // The tenant's own name and email (Settings → Organization) — the email
  // was the platform's (BUSINESS_EMAIL, else hello@getautoura.net).
  const senderTenant = await loadSenderTenant(tenantId)
  const businessName = senderTenant?.company_name || ''
  const businessEmail = senderTenant?.contact_email || ''
  const tripName = quote.itineraries?.trip_name || quote.trip_name || 'Your tour'
  const day = (d: string | null | undefined) => waDay(d, L)
  const contactLines = businessEmail ? `📧 ${businessEmail}\n` : ''

  let message: string
  if (type === 'b2c') {
    // The sender's own text when they edited it, the page link where they put it.
    message = input.wording?.text
      ? withLink(input.wording.text, pageUrl)
      : input.purpose === 'confirm'
        ? confirmWhatsAppText({ L, recipientName, businessName, body: await confirmBody(db, tenantId, quote, L), pageUrl })
        : b2cWhatsAppText({ quote, L, recipientName, businessName, businessEmail, pageUrl, pdf: !!mediaUrl, mainLabel, others })
  } else {
    // The best rate is a price: a size on request has none.
    const paxCounts = pricedSizes(quote.pricing_table)
    const minPax = paxCounts[0]
    const maxPax = paxCounts[paxCounts.length - 1]
    const lowestPP = quote.pricing_table[maxPax]?.pp || 0
    message = `🌟 *${businessName ? `${businessName} - ` : ''}Partner rate sheet* 🌟\n\n` +
      `Dear ${recipientName},\n\n` +
      `Here are your partner rates for this itinerary.\n\n` +
      `📋 *Rate Sheet - ${quote.quote_number}*\n` +
      `━━━━━━━━━━━━━━━━━━━━\n` +
      `🎯 *Tour:* ${tripName}\n` +
      (quote.itineraries?.total_days ? `⏱️ *Duration:* ${quote.itineraries.total_days} days\n` : '') +
      `🏆 *Service Tier:* ${quote.tier.toUpperCase()}\n` +
      `👥 *Pax Range:* ${minPax} - ${maxPax} pax\n` +
      `${quote.tour_leader_included ? '✅ Tour Leader +1 Included\n' : ''}\n` +
      `💰 *Best Rate (Per Person):* ${formatMoney(lowestPP, quote.currency)} @ ${maxPax} pax\n\n` +
      `📄 *Complete multi-pax pricing table attached as PDF.*\n\n` +
      (quote.season ? `🌞 *Season:* ${quote.season}\n` : '') +
      (quote.valid_from && quote.valid_until ? `📅 *Valid:* ${day(quote.valid_from)} - ${day(quote.valid_until)}\n\n` : '\n') +
      '\n' +
      (businessEmail ? `For bookings or questions, please contact:\n${contactLines}\n` : '') +
      `We look forward to working with you! 🤝\n\n` +
      (businessName ? `Best regards,\n${businessName} Team` : 'Best regards,')
  }

  const result = await sendWhatsAppMessage({
    chat: 'save',
    // A local number takes this tenant's country code (lib/whatsapp).
    tenantId,
    to: toPhone,
    body: message,
    ...(mediaUrl ? { mediaUrl } : {}),
    // The link is in the template, so it needs the quote's page.
    ...(input.purpose === 'confirm' ? {} : { orTemplate: { purpose: 'quote_ready' as const, values: {
      first_name: firstNameOf(recipientName), company: businessName, trip_name: tripName, quote_number: quote.quote_number, link: pageUrl,
    } } }),
  })
  if (!result.success) return answer(result.code ? 409 : 500, { success: false, error: result.error || msg('Failed to send WhatsApp message') })
  if (result.sentTemplate) {
    // Only this quote's page went: no PDF, and none of the other versions.
    await markSent(db, tenantId, type, id, quote.status, 'whatsapp', 'page', quote.send_parts, false)
    return answer(200, { success: true, message: 'Quote link sent via WhatsApp', phone: toPhone, messageId: result.messageId, warning: result.warning, parts: 'page', pageUrl })
  }

  // A "they said yes" send leaves the Send window's usual choice as it was.
  await markSent(db, tenantId, type, id, quote.status, 'whatsapp', input.purpose === 'confirm' ? (quote.sent_parts ?? parts) : parts, quote.send_parts, input.purpose === 'confirm')
  for (const { quote: other } of others) await markSent(db, tenantId, type, other.id, other.status, 'whatsapp', 'page', other.send_parts)
  return answer(200, {
    success: true,
    message: 'Quote sent successfully via WhatsApp',
    phone: toPhone,
    messageId: result.messageId,
    warning: result.warning,
    parts,
    pageUrl,
  })
}
export interface MessagePreview {
  /** The language the message goes out in (English when a piece is not approved in the quote's language). */
  language: CustomerLanguage
  languageName: string
  /** Why it cannot be sent yet, in the customer's language (the send gate); null when it can. */
  blocked: string | null
  /** Email. */
  subject?: string
  /** Email: it goes as a reply in the customer's thread while the subject stays this one. */
  replySubject?: string
  opening?: string
  /** WhatsApp, with LINK_MARK where the page link goes. */
  text?: string
}

/**
 * The standard wording a send would use, for the Send dialog to show and let
 * the sender edit (lib/quotes/send-wording). No side effects: no link is made
 * (LINK_MARK stands for it), no PDF rendered, nothing marked sent. Client
 * quotes only.
 */
export async function previewQuoteMessage(
  db: SupabaseClient,
  asked: Pick<SendQuoteInput, 'tenantId' | 'id' | 'parts' | 'withVersions' | 'toName' | 'purpose' | 'sentBy'> & { channel: SendChannel },
): Promise<{ preview: MessagePreview } | SendQuoteResult> {
  const input = asked.purpose === 'confirm' ? { ...asked, parts: 'page' as const, withVersions: [] } : asked
  const { tenantId, id, channel } = input
  const loaded = await loadQuote(db, tenantId, 'b2c', id, input.toName)
  if ('json' in loaded) return loaded
  const { quote, recipientName } = loaded
  const parts = input.parts ?? 'pdf'
  const blocked = await languageGate(db, tenantId, quote as Record<string, unknown>)
  // The versions as the send would take them; a closed or stale one is the send's to refuse.
  const checked = await checkOtherPrices(db, { ...input, type: 'b2c', allowIncomplete: true }, parts)
  const otherQuotes = 'json' in checked ? [] : checked.others
  const { mainLabel, labels } = priceLabels(otherQuotes)
  const others = otherQuotes.map((q, i) => ({ quote: q, label: labels[i], url: LINK_MARK }))
  const L = await messageLanguage(db, tenantId, quote, { mainLabel, others })
  const thread = channel === 'email' && loaded.email ? await findReplyThread(db, { tenantId, userId: input.sentBy, to: loaded.email }) : null
  const base = { language: L.language, languageName: LANGUAGE_INFO[L.language].name, blocked, ...(thread ? { replySubject: thread.subject } : {}) }
  if (input.purpose === 'confirm') {
    const body = await confirmBody(db, tenantId, quote, L)
    if (channel === 'email') {
      return { preview: { ...base, subject: thread?.subject ?? fill(L.w.confirmSubject, { number: quote.quote_number }), opening: `${fill(L.w.dear, { name: recipientName })}\n\n${body}` } }
    }
    const sender = await loadSenderTenant(tenantId)
    return { preview: { ...base, text: confirmWhatsAppText({ L, recipientName, businessName: sender?.company_name || '', body, pageUrl: LINK_MARK }) } }
  }
  if (channel === 'email') {
    return { preview: { ...base, subject: thread?.subject ?? fill(L.w.subject, { number: quote.quote_number }), opening: `${fill(L.w.dear, { name: recipientName })}\n\n${L.w.thanks}` } }
  }
  const sender = await loadSenderTenant(tenantId)
  const text = b2cWhatsAppText({
    quote, L, recipientName,
    businessName: sender?.company_name || '', businessEmail: sender?.contact_email || '',
    pageUrl: includesPage(parts) ? LINK_MARK : null, pdf: includesPdf(parts), mainLabel, others,
  })
  return { preview: { ...base, text } }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
