import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, adminDb } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { FLOAT_COLS, SPEND_COLS, bookingOf, suggestionFor, tripContext } from '@/lib/trip-cash-server'
import { CASH_CURRENCIES, isHolderRole } from '@/lib/trip-cash'
import { knownPhone } from '@/lib/trip-cash-link'

// ============================================
// /api/bookings/[id]/trip-cash
// ============================================
// GET  — each person's cash on this booking, what they paid, and the
//        suggestion from the services paid on the spot (docs/plans/TRIP-CASH.md).
// POST — add a person's cash: { holder_role, holder_name, holder_phone?,
//        currency, planned }. Staff only; viewers read.

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { id } = await params
  const db = adminDb()
  try {
    const booking = await bookingOf(db, auth.tenant_id, id)
    if (!booking) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
    const [floats, spends, tenant, ctx, links] = await Promise.all([
      db.from('trip_cash_floats').select(FLOAT_COLS).eq('booking_id', id).eq('tenant_id', auth.tenant_id).order('created_at'),
      db.from('trip_cash_spends').select(SPEND_COLS).eq('booking_id', id).eq('tenant_id', auth.tenant_id).order('spent_on').order('created_at'),
      db.from('tenants').select('trip_cash_receipt_over').eq('id', auth.tenant_id).maybeSingle(),
      tripContext(db, auth.tenant_id, booking),
      db.from('trip_cash_links').select('holder_role, holder_name').eq('booking_id', id).eq('tenant_id', auth.tenant_id).is('revoked_at', null),
    ])
    for (const r of [floats, spends, tenant, links]) if (r.error) throw new Error(r.error.message)
    const suggestion = await suggestionFor(db, booking, ctx)
    return NextResponse.json({
      success: true,
      data: {
        booking,
        floats: floats.data ?? [],
        spends: spends.data ?? [],
        receiptOver: (tenant.data as { trip_cash_receipt_over?: Record<string, number> } | null)?.trip_cash_receipt_over ?? {},
        suggestion,
        people: ctx.people,
        ownCar: ctx.ownCar,
        // What a payment can be for: the services paid on the spot.
        services: ctx.services.filter(s => !ctx.covered.has(s.id)).map(s => ({ id: s.id, name: s.service_name, date: s.service_date, type: s.service_type })),
        // Who has their own link to add what they paid (stage B).
        links: (links.data ?? []).map(l => ({ role: l.holder_role, name: l.holder_name })),
        canEdit: !roleDenied(auth.role, 'staff'),
      },
    })
  } catch (e) {
    console.error('trip cash GET:', e)
    return NextResponse.json({ success: false, error: msg('The trip cash could not be read.') }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const role = body?.holder_role
  const name = typeof body?.holder_name === 'string' ? body.holder_name.trim().slice(0, 120) : ''
  const currency = typeof body?.currency === 'string' ? body.currency.toUpperCase() : ''
  const planned = Number(body?.planned ?? 0)
  if (!isHolderRole(role) || !name || !(CASH_CURRENCIES as readonly string[]).includes(currency) || !Number.isFinite(planned) || planned < 0 || planned > 1e8) {
    return NextResponse.json({ success: false, error: msg('Choose who, the currency and an amount.') }, { status: 400 })
  }
  const db = adminDb()
  try {
    const booking = await bookingOf(db, auth.tenant_id, id)
    if (!booking) return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
    let phone = typeof body?.holder_phone === 'string' ? body.holder_phone.trim().slice(0, 40) || null : null
    if (!phone) {
      // None typed: their other cash on this booking, else their record on the trip.
      const [others, ctx] = await Promise.all([
        db.from('trip_cash_floats').select('holder_role, holder_name, holder_phone').eq('tenant_id', auth.tenant_id).eq('booking_id', id),
        tripContext(db, auth.tenant_id, booking),
      ])
      phone = knownPhone(role, name, (others.data ?? []) as never, ctx.people)?.slice(0, 40) ?? null
    }
    const { data, error } = await db.from('trip_cash_floats').insert({
      tenant_id: auth.tenant_id, booking_id: id, holder_role: role, holder_name: name, holder_phone: phone,
      currency, planned: Math.round(planned * 100) / 100,
    }).select(FLOAT_COLS).single()
    if (error) {
      if (error.code === '23505') return NextResponse.json({ success: false, error: `${name} already has ${currency} on this booking.` }, { status: 409 })
      throw new Error(error.message)
    }
    return NextResponse.json({ success: true, data })
  } catch (e) {
    console.error('trip cash POST:', e)
    return NextResponse.json({ success: false, error: msg('The cash could not be saved.') }, { status: 500 })
  }
}
