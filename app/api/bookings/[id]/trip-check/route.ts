// GET /api/bookings/[id]/trip-check — every check on this trip, for its card.
//
// The rules are lib/trip-check/rules, the ones the dashboard's Needs attention
// reads. "Not needed" is the dashboard's dismissal (migration 397): the same
// key and fingerprint, so a check put aside in one place is put aside in both.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { extrasAdmin } from '@/lib/booking-extras-db'
import { tenantToday } from '@/lib/tenant-today'
import { senderNames } from '@/lib/inbox/who-replied'
import { attentionFingerprint, attentionKey, tripCheckItem } from '@/lib/dashboard/attention'
import { isCheckable, isProblem, tripChecks, type TripBooking } from '@/lib/trip-check/rules'
import { loadTripFacts, TRIP_BOOKING_COLS } from '@/lib/trip-check/load'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  // Passports and balances: staff work, not a viewer's.
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
  const { id } = await params

  const { data, error } = await supabase.from('bookings').select(TRIP_BOOKING_COLS).eq('id', id).eq('tenant_id', tenant_id).maybeSingle()
  if (error) return NextResponse.json({ success: false, error: msg('Could not read the booking') }, { status: 500 })
  if (!data) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
  const booking = data as unknown as TripBooking

  const today = await tenantToday(supabase, tenant_id)
  if (!isCheckable(booking, today)) return NextResponse.json({ success: true, data: { checks: [], failed: [] } })

  const { facts, failed } = await loadTripFacts(supabase, [booking], today)
  const checks = tripChecks(booking, facts.get(id)!, today).map(check => {
    const item = tripCheckItem(check, booking)
    return { ...check, key: attentionKey(item), fingerprint: attentionFingerprint(item) }
  })

  const { data: marks } = await supabase.from('dashboard_attention_dismissals')
    .select('item_key, fingerprint, dismissed_by, created_at').eq('tenant_id', tenant_id).in('item_key', checks.map(c => c.key))
  const held = new Map((marks ?? []).map(m => [m.item_key as string, m]))
  const names = await senderNames(extrasAdmin(), tenant_id, (marks ?? []).map(m => m.dismissed_by as string | null))

  return NextResponse.json({
    success: true,
    data: {
      failed,
      checks: checks.map(c => {
        const m = held.get(c.key)
        const aside = isProblem(c) && m && m.fingerprint === c.fingerprint
        return { ...c, aside: aside ? { by: names.get(String(m.dismissed_by)) ?? null, on: String(m.created_at).slice(0, 10) } : null }
      }),
    },
  })
}
