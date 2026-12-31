import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { acceptedDeposit, partDeposit } from '@/lib/bookings/deposit'

// ============================================
// POST /api/bookings/[id]/accept-deposit — what was paid is the deposit
// ============================================
// Body: { paid } — the amount the manager saw and accepted. Refused when the
// booking has moved on since (another payment, a refund, already confirmed).
// The status is not written here: the bookings trigger derives it from the
// new deposit (migration 388), as it does for a payment.

const bad = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })
const MOVED_ON = msg('The payments on this booking have changed. Reload the page and check again.')

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await requireAuth()
  if (auth.error !== null) return bad(auth.error, auth.status)
  // The people who record payments.
  if (!['owner', 'admin', 'manager'].includes(auth.role || '')) return bad(msg('Insufficient permissions'), 403)

  const admin = createAdminClient()
  const { data: booking, error } = await admin.from('bookings')
    .select('status, currency, total_amount, total_paid, deposit_amount, base_total_cost, internal_notes')
    .eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
  if (error) return bad(msg('Could not read the booking'), 500)
  if (!booking) return bad(msg('Booking not found'), 404)

  const part = partDeposit(booking)
  if (!part) return bad(msg('There is no part-paid deposit to accept on this booking.'), 409)
  const body = await request.json().catch(() => null) as { paid?: unknown } | null
  if (Number(body?.paid) !== part.paid) return bad(MOVED_ON, 409)

  const now = new Date()
  const { data: saved, error: saveError } = await admin.from('bookings')
    .update({ ...acceptedDeposit(booking, part, auth.user.email ?? null, now), updated_at: now.toISOString() })
    .eq('id', id).eq('tenant_id', auth.tenant_id)
    // Only the booking as it was read: a payment recorded meanwhile wins.
    .eq('status', 'pending_deposit').eq('total_paid', booking.total_paid)
    .select('status, deposit_amount').maybeSingle()
  if (saveError) {
    console.error('Accepting a deposit failed:', saveError.message)
    return bad(msg('Could not accept the deposit'), 500)
  }
  if (!saved) return bad(MOVED_ON, 409)
  return NextResponse.json({ success: true, data: saved })
}
