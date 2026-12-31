import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { addSpend, bookingOf, floatOf, spendFromForm } from '@/lib/trip-cash-server'

// ============================================
// POST /api/trip-cash/[floatId]/spends — a payment from a person's cash
// ============================================
// Multipart: description, amount, spent_on, service_id? (the priced service
// it pays for), receipt? (photo or PDF). Entered by the office, so it is
// accepted at once and filed as a paid cost of the trip; one linked to a
// service replaces that service's estimate in the profit. The holder's own
// link (stage B) uses the same addSpend, and its lines wait.

export async function POST(request: NextRequest, { params }: { params: Promise<{ floatId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { floatId } = await params
  const form = await request.formData().catch(() => null)
  if (!form) return bad(msg('Send the payment as a form.'))
  const input = spendFromForm(form)
  if ('error' in input) return bad(input.error)

  const db = adminDb()
  try {
    const f = await floatOf(db, auth.tenant_id, floatId)
    if (!f) return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
    const booking = await bookingOf(db, auth.tenant_id, f.booking_id)
    if (!booking) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
    const r = await addSpend(db, auth.tenant_id, f, booking, input, { via: 'office', userId: auth.user.id })
    if (!r.ok) return NextResponse.json({ success: false, error: r.error }, { status: r.status })
    return NextResponse.json({ success: true, data: r.row })
  } catch (e) {
    console.error('trip cash spend POST:', e)
    return NextResponse.json({ success: false, error: msg('The payment could not be saved.') }, { status: 500 })
  }
}

function bad(error: string) {
  return NextResponse.json({ success: false, error }, { status: 400 })
}
