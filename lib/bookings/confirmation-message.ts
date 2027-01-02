// ============================================
// A booking confirmation — what the client is sent, and to where
// ============================================
// "Send Email" / "WhatsApp" on a booking built this text and never sent it
// ("integration pending"), and refused every booking made by confirming an
// itinerary (quote_type NULL). (Compared with travel-ops-pro, 2026-09-25.)
// One message for both channels, in the operator's name; the recipient is
// the booking's CRM client, else the itinerary's own contact — a direct
// booking often has no client row (live BK-2026-0003).

import { formatMoney } from '@/lib/currency-totals'
import { bookingPartyText } from '@/lib/quotes/quote-travellers'
import { escapeHtml } from '@/lib/html-escape'
import { bookingMessageWords, labelColon } from '@/lib/customer-language/booking-message-words'
import { contractPartyText, type ContractLanguage } from '@/lib/customer-language/contract-words'
import { moneyIn } from '@/lib/customer-language/money'
import { LOCALES } from '@/lib/customer-language/locales'
import { TRIP_WORDS } from '@/lib/customer-language/trip-words'

export interface ConfirmationBooking {
  booking_number: string
  trip_name?: string | null
  start_date?: string | null
  end_date?: string | null
  num_travelers?: number | null
  currency?: string | null
  total_amount?: number | string | null
  total_paid?: number | string | null
  balance_due?: number | string | null
  deposit_amount?: number | string | null
  payment_deadline?: string | null
  special_requests?: string | null
  clients?: { full_name?: string | null; email?: string | null; phone?: string | null; whatsapp?: string | null } | null
  itineraries?: { client_name?: string | null; client_email?: string | null; client_phone?: string | null; num_adults?: number | null; num_children?: number | null; child_ages?: unknown } | null
}

export interface ConfirmationRecipient {
  name: string | null
  email: string | null
  /** WhatsApp number: the client's WhatsApp, else their phone. */
  whatsapp: string | null
}

const clean = (v: string | null | undefined) => (v ?? '').trim() || null

export function confirmationRecipient(b: ConfirmationBooking): ConfirmationRecipient {
  const c = b.clients
  const i = b.itineraries
  return {
    name: clean(c?.full_name) ?? clean(i?.client_name),
    email: clean(c?.email) ?? clean(i?.client_email),
    whatsapp: clean(c?.whatsapp) ?? clean(c?.phone) ?? clean(i?.client_phone),
  }
}

// The currency's own decimals and separators ("JPY 450000.00" before).
const money = (currency: string, v: unknown) => formatMoney(Number(v) || 0, currency)
const day = (iso: string | null | undefined, locale = 'en-GB') =>
  iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null

/** The labels, in English; the trip page passes its language's (lib/customer-language/trip-words). */
const LINE_LABELS = {
  bookingNumber: 'Booking number', trip: 'Trip', dates: 'Dates', travellers: 'Travellers', total: 'Total',
  paid: 'Paid', balanceDue: 'Balance due', depositDueNow: 'Deposit due now', paymentDueBy: 'Payment due by',
}
export type ConfirmationLabels = typeof LINE_LABELS

/** The facts, as lines — shared by the WhatsApp text, the email and the trip page. */
export function confirmationLines(
  b: ConfirmationBooking,
  lang: { labels: ConfirmationLabels; locale: string; money: (currency: string, v: unknown) => string } =
    { labels: LINE_LABELS, locale: 'en-GB', money },
): { label: string; value: string }[] {
  const { labels: L, locale } = lang
  const money = lang.money
  const cur = b.currency || ''
  const paid = Number(b.total_paid) || 0
  const balance = Number(b.balance_due) || 0
  const deposit = Number(b.deposit_amount) || 0
  const from = day(b.start_date, locale)
  const to = day(b.end_date, locale)
  const lines: { label: string; value: string }[] = [
    { label: L.bookingNumber, value: b.booking_number },
  ]
  if (b.trip_name) lines.push({ label: L.trip, value: b.trip_name })
  if (from) lines.push({ label: L.dates, value: to && to !== from ? `${from} – ${to}` : from })
  if (b.num_travelers) lines.push({ label: L.travellers, value: bookingPartyText(b.num_travelers, b.itineraries) ?? String(b.num_travelers) })
  lines.push({ label: L.total, value: money(cur, b.total_amount) })
  lines.push({ label: L.paid, value: money(cur, paid) })
  if (balance > 0) {
    lines.push({ label: L.balanceDue, value: money(cur, balance) })
    // Before the deposit is in, what they owe NOW is the deposit.
    if (paid < deposit) lines.push({ label: L.depositDueNow, value: money(cur, deposit - paid) })
    const due = day(b.payment_deadline, locale)
    if (due) lines.push({ label: L.paymentDueBy, value: due })
  }
  return lines
}

/** The same facts in the customer's language. */
function linesIn(b: ConfirmationBooking, language: ContractLanguage): { label: string; value: string }[] {
  if (language === 'en') return confirmationLines(b)
  const lines = confirmationLines(b, { labels: TRIP_WORDS[language], locale: LOCALES[language], money: (c, v) => moneyIn(language)(Number(v) || 0, c) })
  // "2 adults, 1 child (7)" comes from the shared helper in English.
  const party = bookingPartyText(b.num_travelers, b.itineraries) ? contractPartyText(b.itineraries, language) : null
  return party ? lines.map(l => (l.label === TRIP_WORDS[language].travellers ? { ...l, value: party } : l)) : lines
}

export function confirmationText(b: ConfirmationBooking, company: string, language: ContractLanguage = 'en'): string {
  const r = confirmationRecipient(b)
  const head = company ? `*${company}*\n\n` : ''
  const facts = linesIn(b, language).map(l => `${l.label}${labelColon(language)}${l.value}`).join('\n')
  const own = bookingMessageWords(language)?.booking
  if (own) {
    const wanted = clean(b.special_requests) ? `\n\n${own.requests} ${clean(b.special_requests)}` : ''
    return `${head}${own.dear(r.name)}\n\n${own.confirmed}\n\n${facts}${wanted}\n\n${own.welcome}\n\n${own.team(company)}`
  }
  const requests = clean(b.special_requests) ? `\n\nYour requests: ${clean(b.special_requests)}` : ''
  return `${head}Dear ${r.name || 'traveller'},\n\nThank you — your booking is confirmed.\n\n${facts}${requests}\n\nWe look forward to welcoming you.\n\n${company ? `${company} team` : 'Your travel team'}`
}

export function confirmationEmail(b: ConfirmationBooking, company: string, language: ContractLanguage = 'en'): { subject: string; html: string } {
  const own = bookingMessageWords(language)?.booking
  const r = confirmationRecipient(b)
  const rows = linesIn(b, language)
    .map(l => `<tr><td style="padding:6px 12px 6px 0;color:#6b7280">${escapeHtml(l.label)}</td><td style="padding:6px 0;color:#111827;font-weight:600">${escapeHtml(l.value)}</td></tr>`)
    .join('')
  const requests = clean(b.special_requests)
    ? `<p style="margin:16px 0 0;color:#374151"><strong>${own ? own.requests : 'Your requests:'}</strong> ${escapeHtml(b.special_requests)}</p>`
    : ''
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#111827">
<h2 style="margin:0 0 16px">${escapeHtml(company || (own ? own.heading : 'Booking confirmation'))}</h2>
<p>${own ? escapeHtml(own.dear(r.name)) : `Dear ${escapeHtml(r.name || 'traveller')},`}</p>
<p>${own ? own.confirmed : 'Thank you — your booking is confirmed.'}</p>
<table style="border-collapse:collapse;margin:16px 0">${rows}</table>${requests}
<p style="margin-top:24px">${own ? own.welcome : 'We look forward to welcoming you.'}</p>
<p>${escapeHtml(own ? own.team(company) : company ? `${company} team` : 'Your travel team')}</p>
</div>`
  const subject = own ? own.subject(b.booking_number, b.trip_name ?? '') : `Booking confirmed — ${b.booking_number}${b.trip_name ? ` · ${b.trip_name}` : ''}`
  return { subject, html }
}

/** "Name <address>" with the operator's name on the platform's verified address. */
export function fromWithCompany(company: string, configured: string | undefined): string {
  const fallback = 'notifications@getautoura.net'
  const address = configured?.match(/<([^>]+)>/)?.[1] ?? (configured?.includes('@') ? configured.trim() : fallback)
  const name = company.replace(/[<>"\r\n]/g, '').trim()
  return name ? `${name} <${address}>` : address
}
