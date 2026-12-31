import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'

// PATCH /api/supplier-payments/lines/[lineId] — { pay_due_on: 'YYYY-MM-DD' | null }:
// a due date set by hand for one line (null: back to the supplier's term).

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ lineId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { lineId } = await params
  const body = await request.json().catch(() => null) as { pay_due_on?: unknown } | null
  const v = body?.pay_due_on
  if (v !== null && !(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)))) {
    return NextResponse.json({ success: false, error: msg('Give the date as a day.') }, { status: 400 })
  }
  const { data, error } = await adminDb().from('booking_supplier_status').update({ pay_due_on: v })
    .eq('id', lineId).eq('tenant_id', auth.tenant_id).select('id, pay_due_on').maybeSingle()
  if (error) {
    console.error('supplier line due date:', error.message)
    return NextResponse.json({ success: false, error: msg('The date could not be saved.') }, { status: 500 })
  }
  if (!data) return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
  return NextResponse.json({ success: true, data })
}
