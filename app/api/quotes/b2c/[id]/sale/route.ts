import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { couponFor, ownTour, setQuoteTour, tripCoupon } from '@/lib/promotions/server'
import { normalizeCode, quoteSaleEnded, readQuoteSale } from '@/lib/promotions/sale'
import { isOpenQuote } from '@/lib/quotes/variant-choices'

type Params = { params: Promise<{ id: string }> }
const bad = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })

/**
 * GET /api/quotes/b2c/[id]/sale — the quote's sale, its trip's tour and coupon
 * code, and the tours with a sale on now (and the code's tours). Any member may read it.
 */
export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const { supabase, tenant_id } = await requireAuth()
  if (!supabase || !tenant_id) return bad(msg('Authentication failed'), 401)
  try {
    const today = await tenantToday(supabase as never, tenant_id)
    const [quote, live] = await Promise.all([
      supabase.from('b2c_quotes').select('status, sale, itineraries ( id, start_date, partner_id, client_id, coupon_code, tour_templates ( id, template_name ) )')
        .eq('id', id).eq('tenant_id', tenant_id).maybeSingle(),
      supabase.from('tour_promotion_tours').select('tour_templates!inner ( id, template_name ), tour_promotions!inner ( id )')
        .eq('tenant_id', tenant_id).is('tour_promotions.code', null).not('tour_promotions.started_at', 'is', null).is('tour_promotions.stopped_at', null)
        .lte('tour_promotions.starts_on', today).gte('tour_promotions.ends_on', today),
    ])
    if (quote.error || live.error) throw quote.error ?? live.error
    if (!quote.data) return bad(msg('Quote not found'), 404)
    const trip = quote.data.itineraries
    const tour = trip?.tour_templates ? { id: trip.tour_templates.id, name: trip.tour_templates.template_name } : null
    const onSale = new Map((live.data ?? []).map(r => [r.tour_templates.id, r.tour_templates.template_name]))
    const sale = readQuoteSale(quote.data.sale)
    // The code the customer gave, whether it applies, and the tours it is for.
    const given = tripCoupon(trip)
    let coupon: { code: string; problem: string | null; onQuote: boolean; allTours: boolean } | null = null
    if (given) {
      const [check, couponTours] = await Promise.all([
        couponFor(supabase as never, tenant_id, given, { tourId: tour?.id ?? null, departure: trip?.start_date ?? null }),
        supabase.from('tour_promotions').select('all_tours, tour_promotion_tours ( tour_templates ( id, template_name ) )')
          .eq('tenant_id', tenant_id).eq('code', given.code).maybeSingle(),
      ])
      if (couponTours.error) throw couponTours.error
      for (const t of couponTours.data?.tour_promotion_tours ?? []) if (t.tour_templates) onSale.set(t.tour_templates.id, t.tour_templates.template_name)
      coupon = { code: given.code, problem: 'problem' in check ? check.problem : null, onQuote: sale?.code === given.code, allTours: couponTours.data?.all_tours === true }
    }
    return NextResponse.json({
      success: true,
      canChange: isOpenQuote(quote.data.status) && !!trip && !trip.partner_id,
      tour,
      coupon,
      sale: sale && { name: sale.name, code: sale.code, endsOn: sale.ends_on, ended: quoteSaleEnded(quote.data, today) },
      tours: [...onSale].map(([tourId, name]) => ({ id: tourId, name })).sort((a, b) => a.name.localeCompare(b.name)),
    })
  } catch (error) {
    console.error('Quote sale GET:', (error as Error)?.message ?? error)
    return bad(msg('Could not read the sale on this quote'), 500)
  }
}

/**
 * PUT { tour_id?, coupon_code? } — which tour this trip is (null: none) and the
 * code the customer gave (null: none); either left out stays as it is. Prices
 * the quote with today's sale on the tour or the coupon, the better one.
 */
export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params
  const { tenant_id, role, user } = await requireAuth()
  if (!tenant_id || !user) return bad(msg('Authentication failed'), 401)
  const denied = roleDenied(role, 'staff')
  if (denied) return denied
  const body = await request.json().catch(() => ({})) as { tour_id?: unknown; coupon_code?: unknown }
  const admin = createAdminClient()
  try {
    let couponCode: string | null | undefined
    if ('coupon_code' in body) {
      couponCode = body.coupon_code ? normalizeCode(body.coupon_code) : null
      if (body.coupon_code && !couponCode) return bad(msg('A code is 3 to 30 letters, numbers or dashes.'), 400)
    }
    let tourId: string | null
    if ('tour_id' in body) {
      tourId = body.tour_id ? await ownTour(admin as never, tenant_id, body.tour_id) : null
      if (body.tour_id && !tourId) return bad(msg('This tour is no longer there. Reload the page.'), 404)
    } else {
      const { data: q, error } = await admin.from('b2c_quotes').select('itineraries ( tour_template_id )').eq('id', id).eq('tenant_id', tenant_id).maybeSingle()
      if (error) throw error
      if (!q) return bad(msg('Quote not found'), 404)
      tourId = q.itineraries?.tour_template_id ?? null
    }
    const result = await setQuoteTour(admin as never, tenant_id, id, tourId, couponCode)
    if (!result.ok) return bad(result.error, result.status)
    for (const quoteId of result.changed) {
      const { error } = await admin.rpc('create_b2c_quote_version', { p_quote_id: quoteId, p_changed_by: user.id, p_change_reason: 'Sale price updated' })
      if (error) console.error('Error creating quote version:', error.message)
    }
    return NextResponse.json({ success: true, changed: result.changed.length, refused: result.refused })
  } catch (error) {
    console.error('Quote sale PUT:', (error as Error)?.message ?? error)
    return bad(msg('The sale could not be changed. Please try again.'), 500)
  }
}
