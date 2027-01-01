// ============================================
// SUPPLIER REPLY LINK — the no-login boundary for suppliers
// ============================================
// docs/supplier-network/PLAN.md §5 step 4. The operator asks a supplier for a
// service from their OWN WhatsApp (D2): the message is pre-typed and carries
// this link. The supplier opens it — no login — and taps Accept, Decline, or
// names the car (plate) or guide, with an optional driver-of-the-day note
// (D1: the car is booked, never the driver). The token is the credential,
// like staff links (lib/staff-link.ts); it also expires the day after the
// service, because a supplier is outside the company.
//
// Everything that crosses to the page goes through toSupplierView: the
// service they are asked for, and nothing else of the trip — no other
// suppliers, no client price, no client contact details.

import { ENGLISH_LETTER, UI_LANGUAGES, msg, type LetterWords, type UiLanguage } from '@/lib/i18n/core'
import { humanService, lineService, lineSupplier } from '@/lib/bookings/service-label'
import { generateShareToken, isValidShareToken, str } from '@/lib/itinerary-share'
import { normalizeStatus, type ServiceBookingStatus } from '@/lib/bookings/service-booking-states'

export const generateReplyToken = generateShareToken
export const isValidReplyToken = isValidShareToken

/** The day after the service, end of day UTC; no date = no expiry yet. */
export function replyLinkExpiry(serviceDate: string | null | undefined): string | null {
  if (!serviceDate) return null
  const d = new Date(`${serviceDate.slice(0, 10)}T23:59:59Z`)
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString()
}

/**
 * Asking again on a line that already has a link: the expiry it should carry
 * now — what a fresh link would get from the line's date today (it may have
 * moved, or been set since the first ask) — or undefined when it already does.
 */
export function refreshedLinkExpiry(
  current: string | null | undefined,
  serviceDate: string | null | undefined,
): string | null | undefined {
  const want = replyLinkExpiry(serviceDate)
  const had = current ? new Date(current).getTime() : null
  const now = want ? new Date(want).getTime() : null
  if (had === now) return undefined
  return want
}

export function isLinkLive(link: { revoked_at?: string | null; expires_at?: string | null }, now: Date): boolean {
  if (link.revoked_at) return false
  if (link.expires_at && new Date(link.expires_at).getTime() < now.getTime()) return false
  return true
}

/** What the supplier is asked to name when they assign. */
export type AssignWhat = 'car' | 'guide' | 'none'
export function assignWhat(supplierType: string | null | undefined): AssignWhat {
  if (supplierType === 'transport') return 'car'
  if (supplierType === 'guide') return 'guide'
  return 'none'
}

export interface SupplierView {
  operatorName: string
  supplierName: string
  service: string
  serviceDate: string | null
  serviceTime: string | null
  pickup: string | null
  dropoff: string | null
  guests: number | null
  /** Lead traveller's name only — for the meeting sign. */
  clientName: string | null
  status: ServiceBookingStatus
  replyBy: string | null
  assign: AssignWhat
  plate: string | null
  guideName: string | null
  guidePhone: string | null
  driverNote: string | null
}

export function toSupplierView(
  tenant: Record<string, unknown>,
  booking: Record<string, unknown>,
  line: Record<string, unknown>,
): SupplierView {
  const service = lineService({ service_description: str(line.service_description), supplier_type: str(line.supplier_type) })
  return {
    operatorName: str(tenant.company_name) ?? 'Your client',
    supplierName: lineSupplier({ supplier_name: str(line.supplier_name) }) ?? '',
    service,
    serviceDate: str(line.service_date),
    serviceTime: str(line.service_time)?.slice(0, 5) ?? null,
    pickup: str(line.pickup_location),
    dropoff: str(line.dropoff_location),
    guests: typeof line.pax === 'number' && line.pax > 0 ? line.pax : null,
    clientName: str(booking.client_name),
    status: normalizeStatus(str(line.status)),
    replyBy: str(line.reply_deadline),
    assign: assignWhat(str(line.supplier_type)),
    plate: str(line.assigned_vehicle_plate),
    guideName: str(line.assigned_guide_name),
    guidePhone: str(line.assigned_guide_phone),
    driverNote: str(line.driver_note),
  }
}

// ============================================
// What a tap does
// ============================================

export type SupplierAction =
  | { action: 'accept' }
  | { action: 'decline'; reason?: string | null }
  | { action: 'assign'; plate?: string | null; guide_name?: string | null; guide_phone?: string | null; driver_note?: string | null }

const clean = (v: unknown, max: number) => {
  const s = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : ''
  return s ? s.slice(0, max) : null
}

/** Pure: read and check the supplier's tap. */
export function parseSupplierAction(body: unknown, assign: AssignWhat):
  { ok: true; value: SupplierAction } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>
  if (b.action === 'accept') return { ok: true, value: { action: 'accept' } }
  if (b.action === 'decline') return { ok: true, value: { action: 'decline', reason: clean(b.reason, 500) } }
  if (b.action === 'assign') {
    const plate = clean(b.plate, 30)?.toUpperCase() ?? null
    const guideName = clean(b.guide_name, 255)
    const guidePhone = clean(b.guide_phone, 50)
    const driverNote = clean(b.driver_note, 500)
    if (assign === 'car' && !plate) return { ok: false, error: msg('Please type the car’s plate number') }
    if (assign === 'guide' && !guideName) return { ok: false, error: msg('Please type the guide’s name') }
    if (assign === 'none') return { ok: false, error: msg('Nothing to name for this service — tap Accept') }
    return { ok: true, value: { action: 'assign', plate, guide_name: guideName, guide_phone: guidePhone, driver_note: driverNote } }
  }
  return { ok: false, error: msg('Unknown answer') }
}

/** The status a tap moves the line to. */
export function targetStatus(a: SupplierAction): ServiceBookingStatus {
  return a.action === 'accept' ? 'accepted' : a.action === 'decline' ? 'declined' : 'assigned'
}

// ============================================
// The request message the operator sends from their own WhatsApp
// ============================================

function day(iso: string, language: UiLanguage): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(UI_LANGUAGES[language].locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export interface RequestMessageInput {
  supplierName?: string | null
  agency?: string | null
  service: string
  serviceDate?: string | null
  serviceTime?: string | null
  pickup?: string | null
  dropoff?: string | null
  guests?: number | null
  clientName?: string | null
  /** Hours to answer (4, or 1 within 48 h). */
  replyHours: number
  assign: AssignWhat
  url: string
  /** The supplier's own page (449), when the office has sent them one. */
  pageUrl?: string | null
  /** The company's own WhatsApp number (E.164), where a written answer is seen. */
  answerOn?: string | null
}

/** "Sat, 2 Jan 2027 at 14:30" */
const onDay = (date: string, time: string | null | undefined, t: LetterWords['t'], language: UiLanguage) =>
  time ? t('{day} at {time}', { day: day(date, language), time: time.slice(0, 5) }) : day(date, language)

export function buildServiceRequestMessage(m: RequestMessageInput, { t, tn, language }: LetterWords = ENGLISH_LETTER): string {
  const first = m.supplierName?.trim().split(/\s+/)[0]
  const lines: string[] = [first ? t('Hello {name},', { name: first }) : t('Hello there,'), '']
  lines.push(m.agency?.trim() ? t('Booking request from {name}:', { name: m.agency.trim() }) : t('Booking request:'))
  lines.push(`🧾 ${t(humanService(m.service) ?? m.service.trim())}`)
  if (m.serviceDate) lines.push(`📅 ${onDay(m.serviceDate, m.serviceTime, t, language)}`)
  if (m.pickup?.trim()) lines.push(`📍 ${t('Pickup: {place}', { place: m.pickup.trim() })}`)
  if (m.dropoff?.trim()) lines.push(`🏁 ${t('Drop-off: {place}', { place: m.dropoff.trim() })}`)
  if (m.guests && m.guests > 0) lines.push(`👥 ${t('Guests: {count}', { count: m.guests })}`)
  if (m.clientName?.trim()) lines.push(`👤 ${t('Client: {name}', { name: m.clientName.trim() })}`)
  const name = m.assign === 'car' ? ` ${t('You can name the car (plate) there too.')}` : m.assign === 'guide' ? ` ${t('You can name the guide there too.')}` : ''
  lines.push('', `${tn(m.replyHours, { one: 'Please answer within {count} hour with one tap on this link (no login).', other: 'Please answer within {count} hours with one tap on this link (no login).' })}${name}`, m.url)
  if (m.answerOn) lines.push('', t('Prefer to write? Send your answer to our company WhatsApp: {number}', { number: m.answerOn }))
  if (m.pageUrl) lines.push('', t('All your bookings with us: {link}', { link: m.pageUrl }))
  return lines.join('\n')
}

/** The "no longer needed" note for a supplier who was asked — sent from the office's own WhatsApp too. */
export function buildServiceCancelMessage(m: {
  supplierName?: string | null
  agency?: string | null
  service: string
  serviceDate?: string | null
  serviceTime?: string | null
}, { t, language }: LetterWords = ENGLISH_LETTER): string {
  const first = m.supplierName?.trim().split(/\s+/)[0]
  const service = t(humanService(m.service) ?? m.service.trim())
  const when = m.serviceDate ? onDay(m.serviceDate, m.serviceTime, t, language) : ''
  const agency = m.agency?.trim() ?? ''
  return [
    first ? t('Hello {name},', { name: first }) : t('Hello there,'),
    '',
    agency && when ? t('The booking request from {agency} for {service} on {when} is no longer needed — please release it.', { agency, service, when })
      : agency ? t('The booking request from {agency} for {service} is no longer needed — please release it.', { agency, service })
      : when ? t('The booking request for {service} on {when} is no longer needed — please release it.', { service, when })
      : t('The booking request for {service} is no longer needed — please release it.', { service }),
    t('Thank you, and sorry for the change.'),
  ].join('\n')
}

// ============================================
// The same request by email (Resend) — optional second channel
// ============================================

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Subject: what and when, so the supplier can find it in their inbox. */
export function requestEmailSubject(service: string, serviceDate: string | null | undefined, reminder: boolean, { t, language }: LetterWords = ENGLISH_LETTER): string {
  const what = `${t(humanService(service) ?? service.trim())}${serviceDate ? ` — ${day(serviceDate, language)}` : ''}`
  return reminder ? t('Reminder: Booking request: {what}', { what }) : t('Booking request: {what}', { what })
}

/**
 * A pre-typed WhatsApp text as an email: every line escaped, an optional
 * button (and the link printed again, for mail clients that hide buttons).
 * No prices are ever in these texts.
 */
export function messageEmailHtml(message: string, button?: { url: string; label: string; orOpen?: string }): string {
  const body = message
    .split('\n')
    .filter(l => !button || l.trim() !== button.url)
    .map(l => (l.trim() === '' ? '<br>' : `<div>${esc(l)}</div>`))
    .join('\n')
  const cta = button
    ? `\n<p style="margin: 20px 0;"><a href="${esc(button.url)}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">${esc(button.label)}</a></p>\n<p style="font-size: 12px; color: #6b7280;">${esc(button.orOpen ?? 'Or open:')} ${esc(button.url)}</p>`
    : ''
  return `<div style="font-family: -apple-system, Segoe UI, Roboto, sans-serif; font-size: 15px; line-height: 1.5; color: #111827; max-width: 560px;">
${body}${cta}
</div>`
}

/** The supplier request as an email: the reply link as a one-tap button. */
export function requestEmailHtml(message: string, url: string, { t }: LetterWords = ENGLISH_LETTER): string {
  return messageEmailHtml(message, { url, label: t('Answer here — one tap'), orOpen: t('Or open:') })
}
