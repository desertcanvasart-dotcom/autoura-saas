// POST /api/bookings/[id]/change-requests/[cid] — approve or reject.
//
// Approve bumps num_travelers, seeds blank passenger rows (the portal then
// collects their details), and extends the AGREED per-person rate
// (lib/reprice-add-traveller.ts) onto total_amount / deposit_amount /
// balance_due. When there is no priced base to extend, the money is left
// alone and the response says the operator must reprice manually.
//
// The FX freeze (P4) is untouched by design: this adjusts the CLIENT side
// of a booking; fx_frozen governs supplier-side itinerary costs.

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { transportLinesOf, vehicleChanges, type VehicleChange } from '@/lib/bookings/added-travellers-transport'
import { loadGridRates } from '@/lib/pricing/grid-rates'
import { currencySource } from '@/lib/pricing/rate-pin'
import { recordSupplierCurrency } from '@/lib/pricing/line-supplier-currency'
import { bookingAdultPrice, computeAddTravellerReprice } from '@/lib/reprice-add-traveller'

const WRITE_ROLES = ['owner', 'admin', 'manager']

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; cid: string }> }
) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const { supabase, tenant_id, role, user } = authResult
    if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Auth failed') }, { status: 401 })
    if (!WRITE_ROLES.includes(role || '')) {
      return NextResponse.json({ success: false, error: msg('Insufficient permissions') }, { status: 403 })
    }
    const { id, cid } = await params

    const body = await request.json().catch(() => ({}))
    const action = body?.action
    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json({ success: false, error: msg('action must be approve or reject') }, { status: 400 })
    }

    // RLS-scoped reads prove both records are the caller's.
    const [{ data: booking }, { data: cr }] = await Promise.all([
      supabase
        .from('bookings')
        // base_total_cost (the price WITHOUT extras) must be read: it was
        // missing, so oldBaseTotal was always undefined and approving extra
        // travellers divided a total that included the extras — charging
        // every new traveller a share of them.
        .select('id, num_travelers, total_amount, base_total_cost, deposit_percent, balance_due, currency, quote_id, quote_type, itinerary_id, itineraries ( child_ages, tier, start_date, currency )')
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('booking_change_requests')
        .select('id, booking_id, requested_count, status')
        .eq('id', cid)
        .eq('booking_id', id)
        .maybeSingle(),
    ])
    if (!booking || !cr) return NextResponse.json({ success: false, error: msg('Not found') }, { status: 404 })
    if (cr.status !== 'pending') {
      return NextResponse.json({ success: false, error: msg('Already resolved') }, { status: 409 })
    }

    const admin = createAdminClient()
    const resolvedStamp = { resolved_at: new Date().toISOString(), resolved_by: user?.id ?? null }

    if (action === 'reject') {
      const { error } = await admin
        .from('booking_change_requests')
        .update({ status: 'rejected', ...resolvedStamp })
        .eq('id', cid)
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
      return NextResponse.json({ success: true, status: 'rejected' })
    }

    // Approve: money first (compute), then rows, then the stamp — the
    // request stays pending if anything before the stamp fails, so a retry
    // is possible and nothing is half-approved silently.
    const oldPax = booking.num_travelers ?? 0
    // With child prices, one more adult pays the adult price, not the average.
    let quote: Record<string, unknown> | null = null
    if (booking.quote_id && booking.quote_type !== 'b2b') {
      const { data, error } = await supabase
        .from('b2c_quotes')
        .select('num_travelers, selling_price, price_per_person, child_prices')
        .eq('id', booking.quote_id)
        .maybeSingle()
      if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
      quote = data
    }
    const adultPrice = booking.quote_type === 'b2b' ? undefined : bookingAdultPrice(
      { base: Number(booking.base_total_cost) > 0 ? booking.base_total_cost : booking.total_amount, travellers: oldPax },
      booking.itineraries as { child_ages?: unknown } | null,
      quote,
    )
    const reprice = computeAddTravellerReprice({
      oldTotal: booking.total_amount,
      // The agreed trip price WITHOUT extras (migration 321). Undefined on a
      // booking that has never had one — the same arithmetic as before.
      oldBaseTotal: booking.base_total_cost,
      oldPax,
      addedPax: cr.requested_count,
      depositPercent: booking.deposit_percent,
      oldBalanceDue: booking.balance_due,
      currency: booking.currency,
      ...(adultPrice !== undefined ? { adultPrice } : {}),
    })

    // Does each day's vehicle seat the larger group? One that does not is
    // changed only when staff say so (lib/bookings/added-travellers-transport).
    const trip = booking.itineraries as { tier?: string | null; start_date?: string | null; currency?: string | null } | null
    let changes: VehicleChange[] = []
    if (booking.itinerary_id && body.vehicles !== 'keep') {
      const lines = await transportLinesOf(supabase as never, booking.itinerary_id)
      if (lines.length > 0) {
        const { route } = await loadGridRates(supabase as never, tenant_id, { tier: trip?.tier, startDate: trip?.start_date })
        changes = vehicleChanges(lines, route, oldPax + cr.requested_count)
        if (changes.length > 0 && body.vehicles !== 'change') {
          return NextResponse.json({
            success: false, reason: 'vehicles', people: oldPax + cr.requested_count, currency: trip?.currency ?? null, changes,
            error: msg('Some vehicles do not seat the larger group. Say whether to change them.'),
          }, { status: 409 })
        }
        for (const c of changes) {
          if (!c.to) continue
          const patch: Record<string, unknown> = {
            service_name: c.to.name, description: `[pricing-grid:route] ${c.to.name} |rate_id:${c.to.rateId}`,
            quantity: 1, unit_cost: c.to.cost, total_cost: c.to.cost,
            // The old vehicle's own-currency amount is not the new one's.
            supplier_currency: null, supplier_cost_original: null, exchange_rate_used: null,
          }
          const source = currencySource('route', c.to.rateId, route)
          if (source && trip?.currency) await recordSupplierCurrency(supabase as never, tenant_id, trip.currency, [patch], new Map([[patch, source]]))
          const { error } = await admin.from('itinerary_services').update(patch)
            .eq('id', c.lineId).eq('itinerary_id', booking.itinerary_id).eq('tenant_id', tenant_id)
          if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
        }
      }
    }

    const seedRows = Array.from({ length: cr.requested_count }, () => ({
      tenant_id,
      booking_id: id,
      first_name: '',
      last_name: '',
      passenger_type: 'adult',
      is_lead_passenger: false,
    }))
    const { error: paxError } = await admin.from('booking_passengers').insert(seedRows)
    if (paxError) return NextResponse.json({ success: false, error: paxError.message }, { status: 500 })

    const bookingPatch: Record<string, unknown> = {
      num_travelers: oldPax + cr.requested_count,
      updated_at: new Date().toISOString(),
    }
    if (reprice.method === 'per_person') {
      bookingPatch.total_amount = reprice.newTotal
      bookingPatch.deposit_amount = reprice.newDepositAmount
      // Keep the base in step for the NEXT addition: without it, a later
      // add-traveller would divide a total that already carries extras.
      if (reprice.newBaseTotalCost !== undefined) bookingPatch.base_total_cost = reprice.newBaseTotalCost
      bookingPatch.balance_due = reprice.newBalanceDue
    }
    const { error: bookingError } = await admin.from('bookings').update(bookingPatch).eq('id', id)
    if (bookingError) return NextResponse.json({ success: false, error: bookingError.message }, { status: 500 })

    const { error: stampError } = await admin
      .from('booking_change_requests')
      .update({ status: 'approved', ...resolvedStamp })
      .eq('id', cid)
    if (stampError) return NextResponse.json({ success: false, error: stampError.message }, { status: 500 })

    return NextResponse.json({
      success: true,
      status: 'approved',
      added: cr.requested_count,
      reprice,
      vehiclesChanged: changes.filter(c => c.to).length,
    })
  } catch (err) {
    console.error('change-request resolve error:', err)
    return NextResponse.json({ success: false, error: msg('Failed') }, { status: 500 })
  }
}
