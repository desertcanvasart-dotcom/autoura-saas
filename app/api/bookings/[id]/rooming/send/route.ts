import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { previewResponse } from '@/lib/email/email-preview'
import { sendMail } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { messageEmailHtml } from '@/lib/supplier-reply-link'
import { loadRooming } from '@/lib/rooming-server'
import { longDate, roomingText } from '@/lib/rooming'

// ============================================
// /api/bookings/[id]/rooming/send — one stay's rooming list to its hotel or cruise
// ============================================
// docs/plans/ROOMING-LISTS.md, decisions 4–6.
// PUT  { stay_key, passports, note } → the email as it would go (nothing sent).
// POST the same → emailed now to the hotel's address on file, from the
//      company's sender; the stay's lines remember when, and what was sent.
// POST { stay_key, mark_only: true } → it went another way (printed, or
//      sent on WhatsApp from a phone): only remembered.

async function handle(request: NextRequest, { params }: { params: Promise<{ id: string }> }, preview: boolean) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { tenant_id } = auth
  if (!tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const body = await request.json().catch(() => ({}))

  const db = adminDb()
  const rooming = await loadRooming(db, tenant_id, id)
  if (!rooming) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
  const stay = rooming.stays.find(s => s.key === body.stay_key)
  if (!stay) return NextResponse.json({ success: false, error: msg('That hotel or cruise is no longer on the booking: reload') }, { status: 409 })
  if (!rooming.rooms.length) return NextResponse.json({ success: false, error: msg('Put the travellers in rooms first') }, { status: 409 })

  const remember = async (): Promise<string | null> => {
    const { error } = await db.from('booking_supplier_status')
      .update({ rooming_sent_at: new Date().toISOString(), rooming_sent_hash: stay.hash })
      .in('id', stay.line_ids).eq('booking_id', id).eq('tenant_id', tenant_id)
    return error?.message ?? null
  }

  if (body.mark_only === true && !preview) {
    const err = await remember()
    if (err) return NextResponse.json({ success: false, error: err }, { status: 500 })
    return NextResponse.json({ success: true, marked: true })
  }

  if (!stay.email) return NextResponse.json({ success: false, error: `No email address for ${stay.name}: add one on the supplier, or print it or send it on WhatsApp` }, { status: 409 })
  const text = roomingText(stay, rooming.rooms, {
    passports: body.passports === true,
    reference: rooming.booking.number,
    note: typeof body.note === 'string' ? body.note.slice(0, 1000) : '',
  }, rooming.company)
  const email = {
    to: stay.email,
    subject: `Rooming list: ${rooming.booking.number ? `${rooming.booking.number}, ` : ''}${stay.kind === 'cruise' ? 'embarking' : 'arriving'} ${longDate(stay.check_in)}${stay.changed ? ' (updated)' : ''}`,
    html: messageEmailHtml(text),
  }
  if (preview) return previewResponse(email)

  const { data: tenant } = await db.from('tenants').select('contact_email, email_domain, email_from_local, email_domain_status, company_name').eq('id', tenant_id).maybeSingle()
  const sent = await sendMail({
    ...email,
    from: resolveSender((tenant ?? {}) as Parameters<typeof resolveSender>[0], process.env.RESEND_FROM_EMAIL || '').from,
    ...(tenant?.contact_email ? { replyTo: tenant.contact_email as string } : {}),
  })
  if (!sent.success) {
    return NextResponse.json({ success: false, error: sent.suppressed ? msg('That address bounced before: check it on the supplier') : `Email not sent: ${sent.error ?? 'unknown error'}` }, { status: 502 })
  }
  const err = await remember()
  if (err) return NextResponse.json({ success: false, error: `Emailed ${stay.email}, but it could not be recorded: ${err}` }, { status: 500 })
  return NextResponse.json({ success: true, emailed: stay.email })
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  return handle(request, ctx, true)
}
