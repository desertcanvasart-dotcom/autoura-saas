import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { RECEIPTS_BUCKET, SPEND_COLS, bookingOf, fileExpense, floatOf, storeReceipt } from '@/lib/trip-cash-server'
import { needsReceipt } from '@/lib/trip-cash'

// ============================================
// POST /api/trip-cash/[floatId]/spends — a payment from a person's cash
// ============================================
// Multipart: description, amount, spent_on, service_id? (the priced service
// it pays for), receipt? (photo or PDF). Entered by the office (stage A), so
// it is accepted at once and filed as a paid cost of the trip; one linked to
// a service replaces that service's estimate in the profit.

const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

export async function POST(request: NextRequest, { params }: { params: Promise<{ floatId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { floatId } = await params
  const form = await request.formData().catch(() => null)
  if (!form) return bad('Send the payment as a form.')
  const description = String(form.get('description') ?? '').trim().slice(0, 200)
  const amount = Math.round(Number(form.get('amount')) * 100) / 100
  const spentOn = String(form.get('spent_on') ?? '')
  const serviceId = String(form.get('service_id') ?? '') || null
  const receipt = form.get('receipt')
  const file = receipt instanceof File && receipt.size > 0 ? receipt : null
  if (!description) return bad('Say what it was for.')
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e8) return bad('Give the amount paid.')
  if (!isDay(spentOn)) return bad('Give the day it was paid.')

  const db = adminDb()
  try {
    const f = await floatOf(db, auth.tenant_id, floatId)
    if (!f) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 })
    if (f.settled_at) return bad('This cash is settled. Open it again to add a payment.')
    const booking = await bookingOf(db, auth.tenant_id, f.booking_id)
    if (!booking) return NextResponse.json({ success: false, error: 'Booking not found' }, { status: 404 })

    let serviceType: string | null = null
    if (serviceId) {
      const { data: s, error } = await db.from('itinerary_services').select('id, service_type')
        .eq('id', serviceId).eq('itinerary_id', booking.itinerary_id ?? '').eq('tenant_id', auth.tenant_id).maybeSingle()
      if (error) throw new Error(error.message)
      if (!s) return bad('That service is not on this trip.')
      serviceType = (s as { service_type: string | null }).service_type
    }

    const { data: tenant } = await db.from('tenants').select('trip_cash_receipt_over').eq('id', auth.tenant_id).maybeSingle()
    const over = (tenant as { trip_cash_receipt_over?: Record<string, number> } | null)?.trip_cash_receipt_over
    if (!file && needsReceipt(amount, f.currency, over)) {
      return bad(`A receipt photo is needed above ${f.currency} ${Number(over?.[f.currency]).toLocaleString('en-GB')}.`)
    }

    let stored: { path: string; type: string } | null = null
    if (file) {
      const r = await storeReceipt(db, auth.tenant_id, booking.id, file)
      if (!r.ok) return NextResponse.json({ success: false, error: r.error }, { status: r.status })
      stored = r
    }

    const spendId = crypto.randomUUID()
    let expenseId: string
    try {
      expenseId = await fileExpense(db, auth.tenant_id, {
        booking, holderName: f.holder_name, currency: f.currency, amount, spentOn, description,
        serviceId, serviceType, spendId, hasReceipt: !!stored,
      })
    } catch (e) {
      if (stored) await db.storage.from(RECEIPTS_BUCKET).remove([stored.path])
      throw e
    }
    const { data, error } = await db.from('trip_cash_spends').insert({
      id: spendId, tenant_id: auth.tenant_id, float_id: floatId, booking_id: booking.id, spent_on: spentOn,
      description, amount, itinerary_service_id: serviceId, receipt_path: stored?.path ?? null,
      receipt_type: stored?.type ?? null, expense_id: expenseId, entered_via: 'office', status: 'accepted',
      entered_by: auth.user.id,
    }).select(SPEND_COLS).single()
    if (error) {
      // Never leave a cost behind without its payment.
      const undo = await db.from('expenses').delete().eq('id', expenseId).eq('tenant_id', auth.tenant_id)
      if (undo.error) console.error('trip cash: a cost stayed without its payment:', expenseId, undo.error.message)
      if (stored) await db.storage.from(RECEIPTS_BUCKET).remove([stored.path])
      throw new Error(error.message)
    }
    return NextResponse.json({ success: true, data })
  } catch (e) {
    console.error('trip cash spend POST:', e)
    return NextResponse.json({ success: false, error: 'The payment could not be saved.' }, { status: 500 })
  }
}

function bad(error: string) {
  return NextResponse.json({ success: false, error }, { status: 400 })
}
