import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { supplierLinkLimited } from '@/lib/supplier-rate-limits'
import { cashOfLink } from '@/lib/trip-cash-link'
import { RECEIPTS_BUCKET } from '@/lib/trip-cash-server'

// DELETE /api/cash/[token]/spends/[spendId] — the holder takes back a payment
// they sent, while it still waits for the office. Nothing else.

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ token: string; spendId: string }> }) {
  const limited = await supplierLinkLimited(request)
  if (limited) return limited
  const { token, spendId } = await params
  const db = adminDb()
  try {
    const cash = await cashOfLink(db, token)
    if (!cash) return NextResponse.json({ success: false, error: msg('This link does not work any more.') }, { status: 404 })
    const s = cash.spends.find(x => x.id === spendId)
    if (!s || s.entered_via !== 'holder') return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
    if (s.status !== 'waiting') return NextResponse.json({ success: false, error: msg('The office already decided on it.') }, { status: 409 })
    const { data, error } = await db.from('trip_cash_spends').delete().eq('id', spendId).eq('tenant_id', cash.tenantId).eq('status', 'waiting').select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) return NextResponse.json({ success: false, error: msg('The office already decided on it.') }, { status: 409 })
    if (s.receipt_path) await db.storage.from(RECEIPTS_BUCKET).remove([s.receipt_path])
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('trip cash holder DELETE:', e)
    return NextResponse.json({ success: false, error: msg('It could not be removed. Try again.') }, { status: 500 })
  }
}
