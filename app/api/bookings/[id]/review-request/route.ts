import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { sendGuard } from '@/lib/send-guard'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { loadCustomerLook } from '@/lib/customer-page/load-look'
import { tenantToday } from '@/lib/tenant-today'
import { sendSystemEmail } from '@/lib/email'
import { confirmationRecipient, fromWithCompany, type ConfirmationBooking } from '@/lib/bookings/confirmation-message'
import { parseReviewEmail, reviewEmailHtml, reviewMessage, reviewProblem } from '@/lib/bookings/review-request'

type Params = { params: Promise<{ id: string }> }
const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status })

async function load(params: Params['params']) {
  const auth = await requireAuth()
  if (auth.error !== null) return fail(auth.error, auth.status)
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const db = createAdminClient()
  const { data: booking, error } = await db.from('bookings').select(`
      id, booking_number, status, trip_name, end_date, quote_type, partner_id, client_id, review_requested_at, review_requested_via,
      itineraries ( client_name, client_email, client_phone ),
      clients ( full_name, email, phone, whatsapp, preferred_language )
    `).eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
  if (error) {
    console.error('Review request: booking failed:', error.message)
    return fail(msg('Could not load the booking'), 500)
  }
  if (!booking) return fail(msg('Booking not found'), 404)
  const [look, today, tenant] = await Promise.all([
    loadCustomerLook(db as never, auth.tenant_id), tenantToday(db, auth.tenant_id), loadSenderTenant(auth.tenant_id),
  ])
  return {
    auth, db, booking, url: look.reviewUrl, tenant,
    to: confirmationRecipient(booking as unknown as ConfirmationBooking),
    problem: reviewProblem(booking, today, look.reviewUrl),
  }
}

// GET /api/bookings/:id/review-request: the message as it would go, and to whom.
export async function GET(_request: NextRequest, { params }: Params) {
  const r = await load(params)
  if (r instanceof NextResponse) return r
  const { auth, db, booking, url, to, problem } = r
  const language = (booking.clients as { preferred_language?: string | null } | null)?.preferred_language ?? null
  const { data: chat } = booking.client_id
    ? await db.from('unified_conversations').select('id').eq('tenant_id', auth.tenant_id).eq('client_id', booking.client_id)
      .not('whatsapp_conversation_id', 'is', null).order('last_message_at', { ascending: false, nullsFirst: false }).limit(1).maybeSingle()
    : { data: null }
  return NextResponse.json({
    success: true,
    data: {
      problem,
      email: to.email,
      chatId: chat?.id ?? null,
      noDeposit: booking.status === 'pending_deposit',
      message: url ? reviewMessage({ name: to.name, company: r.tenant?.company_name || '', trip: booking.trip_name, url, language }) : null,
    },
  })
}

// POST { action: 'email', subject, body }: sends it. POST { action: 'mark' }:
// asked some other way. Either way this customer is not offered again.
export async function POST(request: NextRequest, { params }: Params) {
  const body = await request.json().catch(() => ({})) as { action?: unknown; subject?: unknown; body?: unknown }
  if (body.action !== 'email' && body.action !== 'mark') return fail(msg('Unknown action.'))
  if (body.action === 'email') {
    const gate = await sendGuard('email')
    if (gate) return gate
  }
  const r = await load(params)
  if (r instanceof NextResponse) return r
  const { auth, db, booking, url, to, problem, tenant } = r
  if (problem || !url) return fail(problem ?? msg('Add your review link first.'), 409)

  const email = body.action === 'email' ? parseReviewEmail(body, url) : null
  if (email && 'error' in email) return fail(email.error)
  if (email && !to.email) return fail(msg('This customer has no email address.'))

  // Claimed before sending: two people pressing Send ask the customer once.
  const { data: claimed, error } = await db.from('bookings')
    .update({ review_requested_at: new Date().toISOString(), review_requested_via: email ? 'email' : 'other' })
    .eq('id', booking.id).eq('tenant_id', auth.tenant_id).is('review_requested_at', null).select('id')
  if (error) {
    console.error('Review request: could not record:', error.message)
    return fail(msg('Could not save. Nothing was sent.'), 500)
  }
  if (!claimed?.length) return fail(msg('This customer has already been asked.'), 409)
  if (!email) return NextResponse.json({ success: true, message: msg('Marked as asked') })

  try {
    const company = tenant?.company_name || ''
    const sent = await sendSystemEmail({
      to: to.email!, subject: email.subject, html: reviewEmailHtml(email.text, url),
      from: fromWithCompany(company, process.env.RESEND_FROM_EMAIL),
      ...(tenant?.contact_email ? { replyTo: tenant.contact_email } : {}),
    })
    if (!sent.sent) throw new Error('email is not configured')
  } catch (e) {
    console.error('Review request: email failed:', (e as Error).message)
    await db.from('bookings').update({ review_requested_at: null, review_requested_via: null }).eq('id', booking.id).eq('tenant_id', auth.tenant_id)
    return fail(msg('The email could not be sent. Try again.'), 502)
  }
  return NextResponse.json({ success: true, message: `Review request sent to ${to.email}`, to: to.email })
}
