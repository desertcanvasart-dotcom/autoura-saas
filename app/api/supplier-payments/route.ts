import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { PROOFS_BUCKET, leftOn, loadPayData, settleLine, storeProof } from '@/lib/supplier-payments-server'
import { PAY_METHODS, splitPayment, toPay } from '@/lib/supplier-payments'

// ============================================
// /api/supplier-payments (docs/plans/SUPPLIER-PAYMENTS.md)
// ============================================
// GET  — what is owed to suppliers, by when (?paid=1 lists the lines paid in
//        full too), and the payments of the last 90 days.
// POST — a payment to one supplier in one currency, split over its lines.
//        Multipart: lines (JSON list of line ids), amount, paid_on, method,
//        reference?, note?, settle? ("nothing more to pay" on them), proof?.
// Managers and admins. Nothing is paid by Autoura: this records it.

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const db = adminDb()
  try {
    const today = auth.supabase ? await tenantToday(auth.supabase, auth.tenant_id) : new Date().toISOString().slice(0, 10)
    const data = await loadPayData(db, auth.tenant_id)
    const list = toPay({ ...data, today, withPaid: request.nextUrl.searchParams.get('paid') === '1' })
    const since = new Date(Date.parse(`${today}T00:00:00Z`) - 90 * 864e5).toISOString().slice(0, 10)
    const payments = await db.from('supplier_payments')
      .select('id, supplier_name, currency, amount, paid_on, method, reference, note, proof_path, created_at, supplier_payment_lines ( line_id, amount )')
      .eq('tenant_id', auth.tenant_id).gte('paid_on', since).order('paid_on', { ascending: false }).limit(200)
    if (payments.error) throw new Error(payments.error.message)
    return NextResponse.json({ success: true, data: { today, ...list, payments: payments.data ?? [] } })
  } catch (e) {
    console.error('supplier payments GET:', e)
    return NextResponse.json({ success: false, error: msg('What is owed to suppliers could not be read.') }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const form = await request.formData().catch(() => null)
  if (!form) return bad(msg('Send the payment as a form.'))
  let lineIds: string[]
  try { lineIds = JSON.parse(String(form.get('lines') ?? '[]')) } catch { return bad(msg('Choose what this payment is for.')) }
  if (!Array.isArray(lineIds) || !lineIds.length || lineIds.length > 200 || !lineIds.every(x => typeof x === 'string')) return bad(msg('Choose what this payment is for.'))
  lineIds = [...new Set(lineIds)]
  const amount = Math.round(Number(form.get('amount')) * 100) / 100
  const paidOn = String(form.get('paid_on') ?? '')
  const method = String(form.get('method') ?? '')
  const reference = String(form.get('reference') ?? '').trim().slice(0, 120) || null
  const note = String(form.get('note') ?? '').trim().slice(0, 500) || null
  const markSettled = form.get('settle') === '1'
  const proof = form.get('proof')
  const file = proof instanceof File && proof.size > 0 ? proof : null
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e9) return bad(msg('Give the amount paid.'))
  if (!isDay(paidOn)) return bad(msg('Give the day it was paid.'))
  if (!(PAY_METHODS as readonly string[]).includes(method)) return bad(msg('Choose how it was paid.'))

  const db = adminDb()
  try {
    const data = await loadPayData(db, auth.tenant_id, lineIds)
    if (data.lines.length !== lineIds.length) return bad(msg('Some of these lines are not on your bookings.'))
    const names = new Set(data.lines.map(l => (l.supplier_id ?? '') + '|' + (l.supplier_name ?? '').trim().toLowerCase()))
    if (names.size > 1) return bad(msg('One payment is for one supplier.'))
    const lefts = lineIds.map(id => ({ id, ...leftOn(data, id)! }))
    const currencies = new Set(lefts.map(l => l.currency))
    if (currencies.size > 1) return bad(msg('One payment is in one currency: pay the others separately.'))
    const split = splitPayment(amount, lefts.map(l => ({ id: l.id, left: l.left, next: l.next })))
    if (!split.ok) return bad(split.error)

    let stored: { path: string; type: string } | null = null
    if (file) {
      const r = await storeProof(db, auth.tenant_id, file)
      if (!r.ok) return NextResponse.json({ success: false, error: r.error }, { status: r.status })
      stored = r
    }
    const first = data.lines[0]
    const { data: payment, error } = await db.from('supplier_payments').insert({
      tenant_id: auth.tenant_id, supplier_id: first.supplier_id, supplier_name: (first.supplier_name || 'Supplier').trim(),
      currency: [...currencies][0], amount, paid_on: paidOn, method, reference, note,
      proof_path: stored?.path ?? null, proof_type: stored?.type ?? null, created_by: auth.user.id,
    }).select('id').single()
    if (error || !payment) {
      if (stored) await db.storage.from(PROOFS_BUCKET).remove([stored.path])
      throw new Error(error?.message ?? 'no payment')
    }
    const ins = await db.from('supplier_payment_lines').insert(split.splits.map(s => ({ payment_id: payment.id, line_id: s.lineId, tenant_id: auth.tenant_id, amount: s.amount })))
    if (ins.error) {
      const undo = await db.from('supplier_payments').delete().eq('id', payment.id).eq('tenant_id', auth.tenant_id)
      if (undo.error) console.error('supplier payment left without lines:', payment.id, undo.error.message)
      if (stored) await db.storage.from(PROOFS_BUCKET).remove([stored.path])
      throw new Error(ins.error.message)
    }
    const failed: string[] = []
    for (const s of split.splits) {
      try { await settleLine(db, auth.tenant_id, s.lineId, { markSettled }) } catch (e) { failed.push(s.lineId); console.error('supplier payment settle:', s.lineId, e) }
    }
    return NextResponse.json({
      success: true, data: { id: payment.id, splits: split.splits },
      ...(failed.length ? { warning: msg('The payment is saved, but the cost of some lines could not be updated. Open the booking to check.') } : {}),
    })
  } catch (e) {
    console.error('supplier payments POST:', e)
    return NextResponse.json({ success: false, error: msg('The payment could not be saved.') }, { status: 500 })
  }
}

function bad(error: string) {
  return NextResponse.json({ success: false, error }, { status: 400 })
}
