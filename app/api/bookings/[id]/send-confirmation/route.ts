import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { gateRole } from '@/lib/api-role-gate'
import { NextRequest, NextResponse } from 'next/server'
import { previewResponse } from '@/lib/email/email-preview'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { loadSenderTenant } from '@/lib/sender-tenant'
import { sendSystemEmail } from '@/lib/email'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { firstNameOf, tripDates } from '@/lib/whatsapp-templates'
import {
  confirmationRecipient, confirmationText, confirmationEmail, fromWithCompany,
  type ConfirmationBooking,
} from '@/lib/bookings/confirmation-message'
import { contractLanguage } from '@/lib/customer-language/contract-words'
import { documentLanguage } from '@/lib/customer-language/document-language-server'

// POST /api/bookings/[id]/send-confirmation  { send_via: 'email' | 'whatsapp' }
//
// Sends the booking confirmation — it used to build the text and return it
// as a "preview" ("integration pending"), sending nothing, and refused every
// booking made by confirming an itinerary. Direct and B2C bookings now send;
// a partner (B2B) booking is confirmed to the partner, not from here.
async function handle(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
  preview: boolean,
) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard);
  // a preview sends nothing, so it does not count.
  const sendGate = preview ? null : await sendGuard('email')
  if (sendGate) return sendGate
  // Viewers read; they do not change anything (lib/api-role-gate).
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate
  try {
    const { id } = await params

    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const { tenant_id, role } = authResult
    if (!['owner', 'admin', 'manager'].includes(role || '')) {
      return NextResponse.json({ success: false, error: msg('Insufficient permissions') }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    const sendVia = body.send_via === 'whatsapp' ? 'whatsapp' : body.send_via === 'email' || body.send_via === undefined ? 'email' : null
    if (!sendVia) {
      return NextResponse.json({ success: false, error: 'send_via must be "email" or "whatsapp"' }, { status: 400 })
    }

    const { data: booking, error: bookingError } = await createAdminClient()
      .from('bookings')
      .select(`
        booking_number, client_id, itinerary_id, quote_type, trip_name, start_date, end_date, num_travelers, currency,
        total_amount, total_paid, balance_due, deposit_amount, payment_deadline, special_requests,
        itineraries ( client_name, client_email, client_phone, num_adults, num_children, child_ages ),
        clients ( full_name, email, phone, whatsapp )
      `)
      .eq('id', id)
      .eq('tenant_id', tenant_id)
      .maybeSingle()
    if (bookingError || !booking) {
      return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
    }
    if (booking.quote_type === 'b2b') {
      return NextResponse.json({ success: false, error: msg('A partner booking is confirmed to the partner, not from here') }, { status: 400 })
    }

    const b = booking as unknown as ConfirmationBooking
    const to = confirmationRecipient(b)
    const tenant = await loadSenderTenant(tenant_id)
    const company = tenant?.company_name || ''
    const links = booking as unknown as { client_id?: string | null; itinerary_id?: string | null }
    const language = contractLanguage(await documentLanguage(createAdminClient(), tenant_id, { clientId: links.client_id, itineraryId: links.itinerary_id }))

    if (sendVia === 'email') {
      if (!to.email) {
        return NextResponse.json({ success: false, error: msg('No email address for this client — add one to the client or the itinerary') }, { status: 400 })
      }
      const { subject, html } = confirmationEmail(b, company, language)
      if (preview) return previewResponse({ to: to.email, subject, html })
      const result = await sendSystemEmail({
        to: to.email,
        subject,
        html,
        from: fromWithCompany(company, process.env.RESEND_FROM_EMAIL),
        ...(tenant?.contact_email ? { replyTo: tenant.contact_email } : {}),
      })
      if (!result.sent) {
        return NextResponse.json({ success: false, error: msg('Email is not configured (RESEND_API_KEY) — nothing was sent') }, { status: 503 })
      }
      return NextResponse.json({ success: true, message: `Confirmation emailed to ${to.email}`, to: to.email })
    }

    if (preview) return NextResponse.json({ success: false, error: msg('Only the email has a preview') }, { status: 400 })
    if (!to.whatsapp) {
      return NextResponse.json({ success: false, error: msg('No WhatsApp or phone number for this client') }, { status: 400 })
    }
    const result = await sendWhatsAppMessage({
      chat: 'save', to: to.whatsapp, body: confirmationText(b, company, language), tenantId: tenant_id,
      orTemplate: { purpose: 'booking_confirmed', values: {
        first_name: firstNameOf(to.name), company, trip_name: b.trip_name, dates: tripDates(b.start_date, b.end_date), booking_number: b.booking_number,
      } },
    })
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error || msg('WhatsApp send failed') }, { status: result.code ? 409 : 502 })
    }
    return NextResponse.json({ success: true, message: `Confirmation sent by WhatsApp to ${to.whatsapp}${result.sentTemplate ? `. ${result.warning}` : ''}`, to: to.whatsapp, warning: result.sentTemplate ? result.warning : null })
  } catch (error) {
    console.error('Error sending confirmation:', error)
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : msg('Internal server error') },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, true)
}
