import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { loadPayData } from '@/lib/supplier-payments-server'
import { oldOpenLines } from '@/lib/supplier-payments'

// ============================================
// /api/supplier-payments/settle-old — trips paid before Autoura
// ============================================
// Supplier lines of services before a day, still shown as owed, were most
// likely paid before payments were kept here. POST { before, dry_run? }
// marks them "nothing more to pay" (dry_run: only counts them). No payment
// is recorded and no cost changes. DELETE { ids } undoes it for those lines.

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const body = await request.json().catch(() => null) as { before?: unknown; dry_run?: unknown } | null
  if (!isDay(body?.before)) return NextResponse.json({ success: false, error: msg('Give the day.') }, { status: 400 })
  const db = adminDb()
  try {
    const today = auth.supabase ? await tenantToday(auth.supabase, auth.tenant_id) : new Date().toISOString().slice(0, 10)
    if (body.before > today) return NextResponse.json({ success: false, error: msg('Choose a day that has passed.') }, { status: 400 })
    const found = oldOpenLines(await loadPayData(db, auth.tenant_id), body.before, today)
    if (body.dry_run === true || !found.ids.length) return NextResponse.json({ success: true, data: { ...found, done: false } })
    const now = new Date().toISOString()
    for (let i = 0; i < found.ids.length; i += 300) {
      const { error } = await db.from('booking_supplier_status').update({ pay_settled_at: now })
        .eq('tenant_id', auth.tenant_id).in('id', found.ids.slice(i, i + 300)).is('pay_settled_at', null)
      if (error) throw new Error(error.message)
    }
    return NextResponse.json({ success: true, data: { ...found, done: true } })
  } catch (e) {
    console.error('settle old supplier lines:', e)
    return NextResponse.json({ success: false, error: msg('The lines could not be marked.') }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const body = await request.json().catch(() => null) as { ids?: unknown } | null
  const ids = Array.isArray(body?.ids) ? body.ids.filter((x): x is string => typeof x === 'string').slice(0, 5000) : []
  if (!ids.length) return NextResponse.json({ success: false, error: msg('Nothing to undo.') }, { status: 400 })
  const db = adminDb()
  for (let i = 0; i < ids.length; i += 300) {
    const { error } = await db.from('booking_supplier_status').update({ pay_settled_at: null })
      .eq('tenant_id', auth.tenant_id).in('id', ids.slice(i, i + 300))
    if (error) {
      console.error('undo settle old supplier lines:', error.message)
      return NextResponse.json({ success: false, error: msg('It could not be undone.') }, { status: 500 })
    }
  }
  return NextResponse.json({ success: true })
}
