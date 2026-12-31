import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { PROOFS_BUCKET, settleLine } from '@/lib/supplier-payments-server'

// DELETE /api/supplier-payments/[id] — undo a payment recorded by mistake.
// Its lines go back to what they owed; their cost follows.

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { id } = await params
  const db = adminDb()
  try {
    const { data: p, error } = await db.from('supplier_payments').select('id, proof_path, supplier_payment_lines ( line_id )')
      .eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
    if (error) throw new Error(error.message)
    if (!p) return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
    const lineIds = ((p as { supplier_payment_lines?: Array<{ line_id: string }> }).supplier_payment_lines ?? []).map(l => l.line_id)
    // Undone lines are not settled by hand any more either.
    if (lineIds.length) {
      const clear = await db.from('booking_supplier_status').update({ pay_settled_at: null }).in('id', lineIds).eq('tenant_id', auth.tenant_id)
      if (clear.error) throw new Error(clear.error.message)
    }
    const del = await db.from('supplier_payments').delete().eq('id', id).eq('tenant_id', auth.tenant_id)
    if (del.error) throw new Error(del.error.message)
    if (p.proof_path) await db.storage.from(PROOFS_BUCKET).remove([p.proof_path])
    for (const lineId of lineIds) {
      try { await settleLine(db, auth.tenant_id, lineId) } catch (e) { console.error('undo supplier payment, line:', lineId, e) }
    }
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('supplier payment DELETE:', e)
    return NextResponse.json({ success: false, error: msg('The payment could not be undone.') }, { status: 500 })
  }
}
