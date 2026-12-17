import { NextRequest, NextResponse } from 'next/server'
import { previewResponse } from '@/lib/email/email-preview'
import { lineService, lineSupplier } from '@/lib/bookings/service-label'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { appRedirectBase } from '@/lib/oauth-config'
import { buildServiceCancelMessage, messageEmailHtml } from '@/lib/supplier-reply-link'
import { normalizeStatus } from '@/lib/bookings/service-booking-states'
import { recordServiceBookingEvent } from '@/lib/bookings/service-booking-events'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import {
  REQUEST_TENANT_SELECT, buildRequest, checkAskable, emailRequest, loadRequestLine, markRequestSent, requestEmail, supplierEmail, supplierPhone, waUrl,
} from '@/lib/bookings/supplier-request'

// ============================================
// Ask a supplier for one service line (lib/supplier-reply-link)
// ============================================
// POST {}            → the supplier's reply link (made once, reused) and the
//                       message, pre-typed for the office's OWN WhatsApp (D2:
//                       wa.me — our API never sends). Nothing changes yet.
// POST { sent: true } → the office says it pressed send: the line becomes
//                       Requested (with its reply deadline), or — when it was
//                       already requested — a reminder is noted.
// POST { channel: 'email' } → the same request (or reminder) sent by email
//                       now, through Resend, from the company's sender; the
//                       line becomes Requested once it has gone.
// POST { notice: 'cancelled' } (+ sent: true) → the same for telling a supplier
//                       who was asked that the line is no longer needed.

type Ctx = { params: Promise<{ id: string; lineId: string }> }

// The steps are shared with an approved agent proposal (lib/bookings/supplier-request).

async function handle(request: NextRequest, { params }: Ctx, preview: boolean) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { supabase, tenant_id, user } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const { id, lineId } = await params
  const body = await request.json().catch(() => ({}))

  const line = await loadRequestLine(supabase, id, lineId)
  if (!line) return NextResponse.json({ success: false, error: 'Service booking not found' }, { status: 404 })
  if (line.resource_kind === 'own') {
    return NextResponse.json({ success: false, error: 'This line is covered by your own team — nothing to request' }, { status: 409 })
  }
  const status = normalizeStatus(line.status)

  if (body.notice === 'cancelled') {
    if (status !== 'cancelled' || !line.requested_at) {
      return NextResponse.json({ success: false, error: 'Only a line that was asked and is now Not needed has a supplier to tell' }, { status: 409 })
    }
    if (body.sent === true && body.channel !== 'email' && !preview) {
      await recordServiceBookingEvent(supabase, {
        tenantId: tenant_id, bookingId: id, serviceBookingId: line.id, actor: 'operator', channel: 'whatsapp',
        actorUserId: user?.id ?? null, actorLabel: user?.email ?? null,
        note: 'Told the supplier it is not needed', details: { kind: 'cancel_sent' },
      })
      return NextResponse.json({ success: true, told: true })
    }
    const { data: tenant } = await supabase.from('tenants').select(REQUEST_TENANT_SELECT).eq('id', tenant_id).maybeSingle()
    const message = buildServiceCancelMessage({
      supplierName: lineSupplier(line as { supplier_name: string | null }),
      agency: tenant?.company_name as string | null,
      service: lineService(line as { service_description: string | null; supplier_type: string | null }),
      serviceDate: line.service_date as string | null,
      serviceTime: line.service_time as string | null,
    })
    if (body.channel === 'email' || preview) {
      // The same notice by email, sent now (the office pressed it).
      const to = await supplierEmail(supabase, tenant_id, line.supplier_id as string | null, line.contact_email as string | null)
      if (!to) return NextResponse.json({ success: false, error: 'No email address for this supplier — add one on the supplier, or use WhatsApp' }, { status: 409 })
      const mail = {
        to,
        subject: `No longer needed: ${lineService(line as { service_description: string | null; supplier_type: string | null })}`,
        html: messageEmailHtml(message),
      }
      if (preview) return previewResponse(mail)
      const sent = await sendMail({
        ...mail,
        from: resolveSender(tenant ?? {}, process.env.RESEND_FROM_EMAIL || '').from,
        ...(tenant?.contact_email ? { replyTo: tenant.contact_email as string } : {}),
      })
      if (!sent.success) return NextResponse.json({ success: false, error: sent.suppressed ? 'That address bounced before — check it on the supplier' : `Email not sent: ${sent.error ?? 'unknown error'}` }, { status: 502 })
      await recordServiceBookingEvent(supabase, {
        tenantId: tenant_id, bookingId: id, serviceBookingId: line.id, actor: 'operator', channel: 'email',
        actorUserId: user?.id ?? null, actorLabel: user?.email ?? null,
        note: `Told the supplier it is not needed (emailed ${to})`, details: { kind: 'cancel_sent' },
      })
      return NextResponse.json({ success: true, told: true, emailed: to })
    }
    const { phone, warning } = await supplierPhone(supabase, line.supplier_id as string | null, line.contact_phone as string | null, tenant?.operating_country as string | null)
    return NextResponse.json({ success: true, data: { message, phone, phone_warning: warning, whatsapp_url: waUrl(phone, message) } })
  }

  const askable = checkAskable(line)
  if (!askable.ok) return NextResponse.json({ success: false, error: askable.error }, { status: askable.status })
  const actor = { tenantId: tenant_id, userId: user?.id ?? null, userLabel: user?.email ?? null }

  if (body.sent === true && !preview) {
    const marked = await markRequestSent(supabase, actor, id, line, askable.status)
    if (!marked.ok) return NextResponse.json({ success: false, error: marked.error }, { status: marked.status })
    return marked.reminded ? NextResponse.json({ success: true, reminded: true }) : NextResponse.json({ success: true, data: marked.row })
  }

  const built = await buildRequest(supabase, actor, id, line, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  if (!built.ok) return NextResponse.json({ success: false, error: built.error }, { status: built.status })

  if (preview) {
    const mail = await requestEmail(supabase, actor, line, askable.status, built)
    return mail.ok ? previewResponse(mail.email) : NextResponse.json({ success: false, error: mail.error }, { status: mail.status })
  }
  if (body.channel === 'email') {
    const sent = await emailRequest(supabase, actor, id, line, askable.status, built)
    if (!sent.ok) return NextResponse.json({ success: false, error: sent.error }, { status: sent.status })
    return sent.reminded
      ? NextResponse.json({ success: true, reminded: true, emailed: sent.emailed })
      : NextResponse.json({ success: true, emailed: sent.emailed, data: sent.row })
  }

  const { phone, warning } = await supplierPhone(supabase, line.supplier_id, line.contact_phone, built.tenant?.operating_country ?? null)
  return NextResponse.json({
    success: true,
    data: {
      url: built.url,
      message: built.message,
      phone,
      phone_warning: warning,
      whatsapp_url: waUrl(phone, built.message),
      already_requested: askable.status === 'requested',
    },
  })
}

/** Revoke the line's reply link (the supplier's URL stops working). */
export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { id, lineId } = await params
  const { error } = await auth.supabase!
    .from('service_booking_links').update({ revoked_at: new Date().toISOString() })
    .eq('service_booking_id', lineId).eq('booking_id', id).is('revoked_at', null)
  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

export async function POST(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx, true)
}
