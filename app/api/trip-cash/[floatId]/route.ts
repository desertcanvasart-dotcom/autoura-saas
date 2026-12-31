import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { FLOAT_COLS, floatOf } from '@/lib/trip-cash-server'
import { floatBalance, settleChoices } from '@/lib/trip-cash'

// ============================================
// /api/trip-cash/[floatId]
// ============================================
// PATCH  — change the plan or what was handed over, or settle it:
//          { planned?, given?, given_on?, holder_name?, holder_phone?, note? }
//          { settle: 'returned' | 'kept' | 'paid' | 'even' } or { unsettle: true }.
//          Settled cash is locked until it is opened again.
// DELETE — remove a person's cash that nothing was paid from.

const isDay = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))
const amount = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 1e8 ? Math.round(n * 100) / 100 : null }

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ floatId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { floatId } = await params
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ success: false, error: msg('Nothing to change') }, { status: 400 })
  const db = adminDb()
  try {
    const f = await floatOf(db, auth.tenant_id, floatId)
    if (!f) return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
    const now = new Date().toISOString()
    let patch: Record<string, unknown>

    if (body.unsettle === true) {
      patch = { settle_how: null, settle_amount: null, settled_at: null, settled_by: null }
    } else if (f.settled_at) {
      return NextResponse.json({ success: false, error: msg('This cash is settled. Open it again to change it.') }, { status: 409 })
    } else if (typeof body.settle === 'string') {
      const { data: spends, error } = await db.from('trip_cash_spends').select('float_id, amount, status').eq('float_id', floatId)
      if (error) throw new Error(error.message)
      // A payment the holder sent and nobody decided would change what is left.
      if ((spends ?? []).some(x => x.status === 'waiting')) {
        return NextResponse.json({ success: false, error: msg('Accept or reject the payments they sent first.') }, { status: 409 })
      }
      const today = new Date().toISOString().slice(0, 10)
      const { left } = floatBalance(f, spends ?? [], null, today)
      const allowed: string[] = settleChoices(left)
      if (!allowed.includes(body.settle)) {
        return NextResponse.json({ success: false, error: left > 0 ? msg('Say whether the money came back or is kept.') : left < 0 ? msg('They spent more than given: record that they were paid.') : msg('Nothing is left either way.') }, { status: 400 })
      }
      patch = { settle_how: body.settle, settle_amount: Math.abs(left), settled_at: now, settled_by: auth.user.id }
    } else {
      patch = {}
      if ('planned' in body) { const v = amount(body.planned); if (v === null) return bad(msg('The plan must be an amount.')); patch.planned = v }
      if ('given' in body) {
        const v = amount(body.given); if (v === null) return bad(msg('What was handed over must be an amount.'))
        patch.given = v
        patch.given_by = auth.user.id
        if (!('given_on' in body) && v > 0 && !f.given_on) patch.given_on = now.slice(0, 10)
      }
      if ('given_on' in body) { if (body.given_on !== null && !isDay(body.given_on)) return bad(msg('Give the date as a day.')); patch.given_on = body.given_on }
      if ('holder_name' in body) { const n = String(body.holder_name ?? '').trim().slice(0, 120); if (!n) return bad(msg('Give a name.')); patch.holder_name = n }
      if ('holder_phone' in body) patch.holder_phone = String(body.holder_phone ?? '').trim().slice(0, 40) || null
      if ('note' in body) patch.note = String(body.note ?? '').trim().slice(0, 500) || null
      if (!Object.keys(patch).length) return bad(msg('Nothing to change'))
    }
    const { data, error } = await db.from('trip_cash_floats').update({ ...patch, updated_at: now })
      .eq('id', floatId).eq('tenant_id', auth.tenant_id).select(FLOAT_COLS).single()
    if (error) {
      if (error.code === '23505') return bad(msg('That person already has this currency on the booking.'))
      throw new Error(error.message)
    }
    return NextResponse.json({ success: true, data })
  } catch (e) {
    console.error('trip cash PATCH:', e)
    return NextResponse.json({ success: false, error: msg('The change could not be saved.') }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ floatId: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { floatId } = await params
  const db = adminDb()
  try {
    const f = await floatOf(db, auth.tenant_id, floatId)
    if (!f) return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
    const { count, error } = await db.from('trip_cash_spends').select('id', { count: 'exact', head: true }).eq('float_id', floatId)
    if (error) throw new Error(error.message)
    if (count) return bad(msg('Remove the payments first: they are costs of the trip.'))
    if (f.settled_at) return bad(msg('This cash is settled.'))
    const del = await db.from('trip_cash_floats').delete().eq('id', floatId).eq('tenant_id', auth.tenant_id)
    if (del.error) throw new Error(del.error.message)
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('trip cash DELETE:', e)
    return NextResponse.json({ success: false, error: msg('It could not be removed.') }, { status: 500 })
  }
}

function bad(error: string) {
  return NextResponse.json({ success: false, error }, { status: 400 })
}
