import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { cashOut } from '@/lib/trip-cash'

// GET /api/trip-cash — the cash still out with guides, representatives and
// drivers, on every booking not settled yet (docs/plans/TRIP-CASH.md).
// Totals per currency; pounds and dollars are never added together.

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const db = adminDb()
  try {
    const floats = await db.from('trip_cash_floats')
      .select('id, booking_id, holder_role, holder_name, currency, planned, given, given_on, settle_how, settle_amount, settled_at, bookings ( booking_number, trip_name, end_date, status )')
      .eq('tenant_id', auth.tenant_id).is('settled_at', null).limit(1000)
    if (floats.error) throw new Error(floats.error.message)
    const rows = floats.data ?? []
    const spends = rows.length
      ? await db.from('trip_cash_spends').select('float_id, amount, status').eq('tenant_id', auth.tenant_id).in('float_id', rows.map(r => r.id))
      : { data: [], error: null }
    if (spends.error) throw new Error(spends.error.message)
    const today = auth.supabase ? await tenantToday(auth.supabase, auth.tenant_id) : new Date().toISOString().slice(0, 10)
    return NextResponse.json({ success: true, data: cashOut(rows as never, spends.data ?? [], today) })
  } catch (e) {
    console.error('trip cash list:', e)
    return NextResponse.json({ success: false, error: msg('The trip cash could not be read.') }, { status: 500 })
  }
}
