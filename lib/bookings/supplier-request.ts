// ============================================
// Ask a supplier for one service line — the steps, shared
// ============================================
// Used by the line's Ask button (/api/bookings/[id]/suppliers/[lineId]/request)
// and by an approved agent proposal (/api/approvals/[id]/…). Every step runs
// with the caller's own database client — the person's, so row security and
// the line's rules apply to them as they always have.
//
//   loadRequestLine   the line, in this booking
//   checkAskable      someone to ask, and still waiting for an answer
//   markRequestSent   the office pressed send in its own WhatsApp → Requested
//                     (or a reminder is noted when it was already requested)
//   buildRequest      the reply link (made once, reused) and the message
//   emailRequest      the request (or reminder) by email now → Requested
//   supplierNotice    "no longer needed", or our own words, by email

import { linkIn, msg, type LetterWords, type UiLanguage } from '@/lib/i18n/core'
import { letterWords } from '@/lib/i18n/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { lineService, lineSupplier } from '@/lib/bookings/service-label'
import { generateWhatsAppLink, whatsappRecipient } from '@/lib/communication-utils'
import { replyNumberFor } from '@/lib/whatsapp'
import { sharedWhatsAppNumber } from '@/lib/whatsapp-tenant'
import {
  assignWhat, buildServiceCancelMessage, buildServiceRequestMessage, generateReplyToken, refreshedLinkExpiry, replyLinkExpiry,
  messageEmailHtml, requestEmailHtml, requestEmailSubject,
} from '@/lib/supplier-reply-link'
import { ASKABLE_STATUSES, REPLY_HOURS, REPLY_HOURS_SOON, SOON_HOURS, normalizeStatus, type ServiceBookingStatus } from '@/lib/bookings/service-booking-states'
import { serviceStart, transitionServiceBooking } from '@/lib/bookings/service-booking-transition'
import { recordServiceBookingEvent } from '@/lib/bookings/service-booking-events'
import { REMINDER_SENT } from '@/lib/bookings/service-booking-deadlines'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'

export const REQUEST_LINE_SELECT =
  'id, status, resource_kind, supplier_id, supplier_name, supplier_type, service_description, service_date, service_time, pickup_location, dropoff_location, pax, contact_phone, contact_email, requested_at'

export interface RequestLine {
  id: string
  status: string | null
  resource_kind: string | null
  supplier_id: string | null
  supplier_name: string | null
  supplier_type: string | null
  service_description: string | null
  service_date: string | null
  service_time: string | null
  pickup_location: string | null
  dropoff_location: string | null
  pax: number | null
  contact_phone: string | null
  contact_email: string | null
  requested_at: string | null
}

/** Who is asking: the person (stamped on the line's history). */
export interface RequestActor {
  tenantId: string; userId: string | null; userLabel: string | null
  /** Of their own screens: what they send the supplier is in it, and so is the page it links to. */
  language?: UiLanguage
}

export type Failure = { ok: false; status: number; error: string }
const failure = (status: number, error: string): Failure => ({ ok: false, status, error })

export interface RequestTenant {
  company_name: string | null
  operating_country: string | null
  contact_email: string | null
  email_domain?: string | null
  email_from_local?: string | null
  email_domain_status?: string | null
}
export const REQUEST_TENANT_SELECT = 'company_name, operating_country, contact_email, email_domain, email_from_local, email_domain_status'

/** The supplier's WhatsApp number in international form, or none with a warning (lib/communication-utils). */
export async function supplierPhone(db: SupabaseClient, supplierId: string | null, linePhone: string | null, country: string | null) {
  const { data: supplier } = supplierId
    ? await db.from('suppliers').select('whatsapp, phone, contact_phone').eq('id', supplierId).maybeSingle()
    : { data: null }
  return whatsappRecipient((supplier?.whatsapp || supplier?.phone || supplier?.contact_phone || linePhone) as string | null, country)
}

/** The supplier's email: on the supplier, else on the line. */
export async function supplierEmail(db: SupabaseClient, tenantId: string, supplierId: string | null, lineEmail: string | null): Promise<string | null> {
  const { data: s } = supplierId
    ? await db.from('suppliers').select('email, contact_email').eq('id', supplierId).eq('tenant_id', tenantId).maybeSingle()
    : { data: null }
  return ((s?.email || s?.contact_email || lineEmail) as string | null)?.trim() || null
}

export const waUrl = (phone: string | null, message: string) =>
  phone ? generateWhatsAppLink(phone, message) : `https://wa.me/?text=${encodeURIComponent(message)}`

/** The line, in this booking (row security keeps it to the caller's company). */
export async function loadRequestLine(db: SupabaseClient, bookingId: string, lineId: string): Promise<RequestLine | null> {
  const { data } = await db.from('booking_supplier_status').select(REQUEST_LINE_SELECT).eq('id', lineId).eq('booking_id', bookingId).maybeSingle()
  return (data as RequestLine | null) ?? null
}

/** Someone to ask, and the line still waits for an answer. */
export function checkAskable(line: RequestLine): { ok: true; status: ServiceBookingStatus } | Failure {
  if (line.resource_kind === 'own') return failure(409, msg('This line is covered by your own team — nothing to request'))
  if (!line.supplier_id && !lineSupplier(line)) return failure(409, msg('Choose who covers this line first (Who covers it)'))
  const status = normalizeStatus(line.status)
  if (!ASKABLE_STATUSES.includes(status)) return failure(409, msg('This line has already been answered'))
  return { ok: true, status }
}

/** The office sent the request from its own WhatsApp: Requested, or a reminder noted. */
export async function markRequestSent(
  db: SupabaseClient, actor: RequestActor, bookingId: string, line: RequestLine, status: ServiceBookingStatus,
): Promise<{ ok: true; reminded: true } | { ok: true; reminded: false; row: unknown } | Failure> {
  const by = { actor: 'operator' as const, channel: 'whatsapp' as const, actorUserId: actor.userId, actorLabel: actor.userLabel }
  if (status === 'requested') {
    await recordServiceBookingEvent(db, { tenantId: actor.tenantId, bookingId, serviceBookingId: line.id, ...by, note: msg('Reminder sent'), details: { kind: REMINDER_SENT } })
    return { ok: true, reminded: true }
  }
  const moved = await transitionServiceBooking(db, actor.tenantId, {
    id: line.id, bookingId, to: 'requested', ...by, note: `Requested from ${line.supplier_name}`,
  })
  if (!moved.ok) return failure(moved.status, moved.error)
  return { ok: true, reminded: false, row: moved.row }
}

/** The company's own WhatsApp number; null on the shared one, where a supplier's message could be held. */
async function companyWhatsApp(tenantId: string): Promise<string | null> {
  try {
    const { number } = await replyNumberFor(tenantId)
    return number && number !== sharedWhatsAppNumber() ? number : null
  } catch (e) {
    console.error('Supplier request: company WhatsApp number not read:', e instanceof Error ? e.message : e)
    return null
  }
}

/** The reply link (one active per line, refreshed when re-asking) and the message. */
export async function buildRequest(
  db: SupabaseClient, actor: RequestActor, bookingId: string, line: RequestLine, appBase: string,
): Promise<{ ok: true; url: string; message: string; tenant: RequestTenant | null } | Failure> {
  const { tenantId } = actor
  // The link: one active per line (uq_service_booking_links_active).
  let token: string | null = null
  const { data: existing } = await db
    .from('service_booking_links').select('token, expires_at').eq('service_booking_id', line.id).is('revoked_at', null).maybeSingle()
  token = (existing?.token as string | undefined) ?? null
  if (existing && token) {
    // Re-asking: the link's expiry follows the line's date now, as a fresh
    // link's would — an expired link or one made before the line had a date
    // is refreshed rather than re-sent dead or never-expiring (audit SN-7).
    const expires_at = refreshedLinkExpiry(existing.expires_at as string | null, line.service_date)
    if (expires_at !== undefined) {
      const { error } = await db.from('service_booking_links').update({ expires_at })
        .eq('service_booking_id', line.id).eq('token', token).is('revoked_at', null)
      if (error) return failure(500, error.message)
    }
  }
  if (!token) {
    const fresh = generateReplyToken()
    const { error } = await db.from('service_booking_links').insert({
      tenant_id: tenantId, booking_id: bookingId, service_booking_id: line.id, token: fresh,
      created_by: actor.userId, expires_at: replyLinkExpiry(line.service_date),
    })
    if (error) {
      // Two clicks at once: the other one made it.
      const { data: raced } = await db
        .from('service_booking_links').select('token').eq('service_booking_id', line.id).is('revoked_at', null).maybeSingle()
      if (!raced) return failure(500, error.message)
      token = raced.token as string
    } else {
      token = fresh
    }
  }
  const words = await letterWords(actor.language)
  const url = linkIn(`${appBase}/reply/${token}`, words.language)

  const [{ data: tenant }, { data: booking }] = await Promise.all([
    db.from('tenants').select(REQUEST_TENANT_SELECT).eq('id', tenantId).maybeSingle(),
    db.from('bookings').select('itinerary_id').eq('id', bookingId).maybeSingle(),
  ])
  const { data: itinerary } = booking?.itinerary_id
    ? await db.from('itineraries').select('client_name').eq('id', booking.itinerary_id).maybeSingle()
    : { data: null }

  // The supplier's own page, when the office has sent them one (449).
  const { data: page } = line.supplier_id
    ? await db.from('supplier_portal_links').select('token').eq('tenant_id', tenantId).eq('supplier_id', line.supplier_id).is('revoked_at', null).maybeSingle()
    : { data: null }
  const pageUrl = page?.token ? linkIn(`${appBase}/supplier/${page.token}`, words.language) : null

  const start = serviceStart(line.service_date, line.service_time)
  const soon = start !== null && start.getTime() - Date.now() <= SOON_HOURS * 3_600_000
  const message = buildServiceRequestMessage({
    supplierName: lineSupplier(line),
    agency: (tenant?.company_name as string | null) ?? null,
    service: lineService(line),
    serviceDate: line.service_date,
    serviceTime: line.service_time,
    pickup: line.pickup_location,
    dropoff: line.dropoff_location,
    guests: line.pax,
    clientName: (itinerary?.client_name as string | null) ?? null,
    replyHours: soon ? REPLY_HOURS_SOON : REPLY_HOURS,
    assign: assignWhat(line.supplier_type as string),
    url,
    pageUrl,
    answerOn: await companyWhatsApp(tenantId),
  }, words)
  return { ok: true, url, message, tenant: (tenant as RequestTenant | null) ?? null }
}

/** The request (or reminder) email itself: what emailRequest sends, and what is shown before it goes. */
export async function requestEmail(
  db: SupabaseClient, actor: RequestActor, line: RequestLine, status: ServiceBookingStatus, built: { url: string; message: string },
): Promise<{ ok: true; email: { to: string; subject: string; html: string } } | Failure> {
  const to = await supplierEmail(db, actor.tenantId, line.supplier_id, line.contact_email)
  if (!to) return failure(409, msg('No email address for this supplier — add one on the supplier, or use WhatsApp'))
  const words = await letterWords(actor.language)
  return {
    ok: true,
    email: {
      to,
      subject: requestEmailSubject(lineService(line), line.service_date, status === 'requested', words),
      html: requestEmailHtml(built.message, built.url, words),
    },
  }
}

/** Email the request (or a reminder) now; the line becomes Requested once it has gone. */
export async function emailRequest(
  db: SupabaseClient, actor: RequestActor, bookingId: string, line: RequestLine, status: ServiceBookingStatus,
  built: { url: string; message: string; tenant: RequestTenant | null },
  /** When an approved proposal names the address: it must still be the supplier's. */
  expectedTo?: string,
): Promise<{ ok: true; emailed: string; reminded: boolean; row?: unknown } | Failure> {
  const mail = await requestEmail(db, actor, line, status, built)
  if (!mail.ok) return mail
  const { to } = mail.email
  if (expectedTo !== undefined && to !== expectedTo) return failure(409, msg('The supplier\'s email address changed after this was proposed'))
  const reminder = status === 'requested'
  const { tenant } = built
  const sent = await sendMail({
    ...mail.email,
    from: resolveSender(tenant ?? {}, process.env.RESEND_FROM_EMAIL || '').from,
    ...(tenant?.contact_email ? { replyTo: tenant.contact_email } : {}),
  })
  if (!sent.success) {
    return failure(502, sent.suppressed ? msg('That address bounced before — check it on the supplier') : `Email not sent: ${sent.error ?? 'unknown error'}`)
  }
  const by = { actor: 'operator' as const, channel: 'email' as const, actorUserId: actor.userId, actorLabel: actor.userLabel }
  if (reminder) {
    await recordServiceBookingEvent(db, { tenantId: actor.tenantId, bookingId, serviceBookingId: line.id, ...by, note: `Reminder emailed to ${to}`, details: { kind: REMINDER_SENT } })
    return { ok: true, emailed: to, reminded: true }
  }
  const moved = await transitionServiceBooking(db, actor.tenantId, {
    id: line.id, bookingId, to: 'requested', ...by, note: `Requested from ${line.supplier_name} by email (${to})`,
  })
  if (!moved.ok) return failure(moved.status, moved.error)
  return { ok: true, emailed: to, reminded: false, row: moved.row }
}

/** "No longer needed", for a line that was asked and is now Not needed. */
export function cancelMessage(line: RequestLine, agency: string | null | undefined, words?: LetterWords): string {
  return buildServiceCancelMessage({
    supplierName: lineSupplier(line), agency, service: lineService(line), serviceDate: line.service_date, serviceTime: line.service_time,
  }, words)
}

/**
 * An email to a line's supplier that changes nothing on the line: that it is
 * no longer needed, or words of our own. `email` is what is shown before it
 * goes; `send` sends that one and notes it in the line's history.
 */
export async function supplierNotice(
  db: SupabaseClient, actor: RequestActor, bookingId: string, line: RequestLine,
  what: { kind: 'cancel' } | { kind: 'message'; text: string; replyTo: string | null },
  expectedTo?: string,
): Promise<{ ok: true; email: { to: string; subject: string; html: string }; send: () => Promise<{ ok: true; emailed: string } | Failure> } | Failure> {
  const { data } = await db.from('tenants').select(REQUEST_TENANT_SELECT).eq('id', actor.tenantId).maybeSingle()
  const tenant = data as RequestTenant | null
  const to = await supplierEmail(db, actor.tenantId, line.supplier_id, line.contact_email)
  if (!to) return failure(409, msg('No email address for this supplier — add one on the supplier, or use WhatsApp'))
  if (expectedTo !== undefined && to !== expectedTo) return failure(409, msg('The supplier\'s email address changed after this was proposed'))
  const cancel = what.kind === 'cancel'
  const when = line.service_date ? `, ${line.service_date.slice(0, 10)}` : ''
  const words = await letterWords(actor.language)
  const { t } = words
  const email = {
    to,
    subject: cancel ? t('No longer needed: {service}', { service: t(lineService(line)) }) : `About your booking: ${lineService(line)}${when}`,
    html: messageEmailHtml(cancel ? cancelMessage(line, tenant?.company_name, words) : what.text),
  }
  const replyTo = cancel ? tenant?.contact_email : what.replyTo ?? tenant?.contact_email
  return {
    ok: true,
    email,
    async send() {
      const sent = await sendMail({
        ...email,
        from: resolveSender(tenant ?? {}, process.env.RESEND_FROM_EMAIL || '').from,
        ...(replyTo ? { replyTo } : {}),
      })
      if (!sent.success) {
        return failure(502, sent.suppressed ? msg('That address bounced before — check it on the supplier') : `Email not sent: ${sent.error ?? 'unknown error'}`)
      }
      await recordServiceBookingEvent(db, {
        tenantId: actor.tenantId, bookingId, serviceBookingId: line.id, actor: 'operator', channel: 'email',
        actorUserId: actor.userId, actorLabel: actor.userLabel,
        note: cancel ? `Told the supplier it is not needed (emailed ${to})` : `Wrote to the supplier (emailed ${to})`,
        details: { kind: cancel ? 'cancel_sent' : 'message_sent' },
      })
      return { ok: true, emailed: to }
    },
  }
}
