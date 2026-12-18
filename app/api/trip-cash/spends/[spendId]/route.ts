import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { RECEIPTS_BUCKET, floatOf } from '@/lib/trip-cash-server'

// DELETE /api/trip-cash/spends/[spendId] — remove a payment, its trip cost
// and its receipt. Not on settled cash.

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ spendId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { spendId } = await params
  const db = adminDb()
  try {
    const { data: s, error } = await db.from('trip_cash_spends').select('id, float_id, expense_id, receipt_path')
      .eq('id', spendId).eq('tenant_id', auth.tenant_id).maybeSingle()
    if (error) throw new Error(error.message)
    if (!s) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    const f = await floatOf(db, auth.tenant_id, s.float_id)
    if (f?.settled_at) return NextResponse.json({ success: false, error: 'This cash is settled. Open it again first.' }, { status: 409 })
    const del = await db.from('trip_cash_spends').delete().eq('id', spendId).eq('tenant_id', auth.tenant_id)
    if (del.error) throw new Error(del.error.message)
    if (s.expense_id) {
      const e = await db.from('expenses').delete().eq('id', s.expense_id).eq('tenant_id', auth.tenant_id)
      if (e.error) console.error('trip cash: the cost of a removed payment stayed:', e.error.message)
    }
    if (s.receipt_path) await db.storage.from(RECEIPTS_BUCKET).remove([s.receipt_path])
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('trip cash spend DELETE:', e)
    return NextResponse.json({ success: false, error: 'The payment could not be removed.' }, { status: 500 })
  }
}
