// ============================================
// The sales a quote's tour is in, read from the database
// ============================================
// Every place that prices a customer quote asks here: the Quote Builder's
// save, a quote from an itinerary, an edit, and the quote page's Sale card.

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { tenantToday } from '@/lib/tenant-today'
import { quoteChildren } from '@/lib/quotes/quote-travellers'
import { isOpenQuote } from '@/lib/quotes/variant-choices'
import { loadQuoteGroup } from '@/lib/quotes/quote-variants'
import { couponProblem, coversDeparture, normalizeCode, promotionState, saleFields, withoutSale, type Promotion, type SaleFields, type SaleInput, type SaleQuoteRow } from './sale'

export const PROMOTION_COLUMNS =
  'id, name, kind, value, currency, starts_on, ends_on, travel_from, travel_to, started_at, stopped_at, code, all_tours, max_uses'

type Row = Record<string, unknown>

export const toPromotion = (row: Row): Promotion => ({
  ...(row as unknown as Promotion), value: Number(row.value),
  code: (row.code as string | null | undefined) ?? null, all_tours: row.all_tours === true,
  max_uses: row.max_uses === null || row.max_uses === undefined ? null : Number(row.max_uses),
})

/** The sales on now for a tour and a departure. Throws when they cannot be read. */
export async function liveSalesFor(db: SupabaseClient, tenantId: string, tourId: string | null | undefined, departure: string | null): Promise<Promotion[]> {
  if (!tourId) return []
  const today = await tenantToday(db as never, tenantId)
  const { data, error } = await db
    .from('tour_promotions')
    .select(`${PROMOTION_COLUMNS}, tour_promotion_tours!inner ( tour_template_id )`)
    .eq('tenant_id', tenantId)
    .eq('tour_promotion_tours.tour_template_id', tourId)
    .is('code', null)
    .not('started_at', 'is', null)
    .is('stopped_at', null)
    .lte('starts_on', today)
    .gte('ends_on', today)
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as Row[]).map(toPromotion)
    .filter(p => promotionState(p, today) === 'live' && coversDeparture(p, departure))
}

/** The code a customer gave for a trip, when it may have one: never a partner's trip. */
export interface TripCoupon { code: string; itineraryId: string | null; clientId: string | null }
export function tripCoupon(trip: { id?: unknown; coupon_code?: unknown; client_id?: unknown; partner_id?: unknown } | null | undefined): TripCoupon | null {
  const code = trip && !trip.partner_id ? normalizeCode(trip.coupon_code) : null
  return code ? { code, itineraryId: typeof trip?.id === 'string' ? trip.id : null, clientId: typeof trip?.client_id === 'string' ? trip.client_id : null } : null
}

/** The coupon with this code, when it applies to the trip; else why not. Throws when it cannot be read. */
export async function couponFor(
  db: SupabaseClient, tenantId: string, coupon: TripCoupon, trip: { tourId: string | null | undefined; departure: string | null },
): Promise<{ promotion: Promotion } | { problem: string }> {
  const today = await tenantToday(db as never, tenantId)
  const { data, error } = await db.from('tour_promotions')
    .select(`${PROMOTION_COLUMNS}, tour_promotion_tours ( tour_template_id )`)
    .eq('tenant_id', tenantId).eq('code', coupon.code).not('started_at', 'is', null).maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return { problem: `There is no code ${coupon.code}.` }
  const row = data as unknown as Row & { tour_promotion_tours: Array<{ tour_template_id: string }> }
  const promotion = toPromotion(row)
  let uses = 0, usesByClient = 0
  if (promotion.max_uses !== null || coupon.clientId) {
    const { data: used, error: usesError } = await db.from('tour_promotion_uses')
      .select('itinerary_id, client_id').eq('tenant_id', tenantId).eq('promotion_id', promotion.id)
    if (usesError) throw new Error(usesError.message)
    const others = ((used ?? []) as Array<{ itinerary_id: string | null; client_id: string | null }>).filter(u => !coupon.itineraryId || u.itinerary_id !== coupon.itineraryId)
    uses = others.length
    usesByClient = coupon.clientId ? others.filter(u => u.client_id === coupon.clientId).length : 0
  }
  const problem = couponProblem(promotion, {
    today, tourId: trip.tourId ?? null, departure: trip.departure,
    tours: row.tour_promotion_tours.map(t => t.tour_template_id), uses, usesByClient,
  })
  return problem ? { problem } : { promotion }
}

/** A regular price with today's sale on it, when its tour has one, or the trip's coupon: the better of them, never both. */
export async function applySale(
  db: SupabaseClient, tenantId: string,
  trip: { tourId: string | null | undefined; departure: string | null; coupon?: TripCoupon | null },
  regular: SaleInput & { valid_until: string | null },
): Promise<{ fields: SaleFields; refused: string | null }> {
  const [sales, coupon] = await Promise.all([
    liveSalesFor(db, tenantId, trip.tourId, trip.departure),
    trip.coupon ? couponFor(db, tenantId, trip.coupon, trip) : null,
  ])
  const result = saleFields(regular, coupon && 'promotion' in coupon ? [...sales, coupon.promotion] : sales)
  if (!coupon) return result
  const onQuote = result.fields.sale
  // The code was given: say why it is not the one on the quote.
  if ('problem' in coupon) return { ...result, refused: onQuote ? `${coupon.problem} The sale “${onQuote.name}” is on the quote.` : coupon.problem }
  if (onQuote && onQuote.promotion_id !== coupon.promotion.id) {
    return { ...result, refused: `Code ${coupon.promotion.code} is not used: the sale “${onQuote.name}” gives a better price, and the two never add up.` }
  }
  return result
}

/** The company's own tour, or null. */
export async function ownTour(db: SupabaseClient, tenantId: string, tourId: unknown): Promise<string | null> {
  if (typeof tourId !== 'string' || !/^[0-9a-f-]{36}$/i.test(tourId)) return null
  const { data, error } = await db.from('tour_templates').select('id').eq('id', tourId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(error.message)
  return (data?.id as string | undefined) ?? null
}

const QUOTE_COLUMNS =
  'id, status, num_travelers, currency, total_cost, season_percent, selling_price, price_per_person, child_prices, valid_until, sale, itinerary_id, itineraries ( id, start_date, partner_id, client_id, coupon_code )'

/**
 * Say which tour a quote's trip is, and the code the customer gave (undefined:
 * keep it), and price the quote with today's sale on that tour or the coupon
 * (or neither). Its other open versions follow: one trip, one sale.
 * Returns the quotes whose price changed.
 */
export async function setQuoteTour(
  admin: SupabaseClient, tenantId: string, quoteId: string, tourId: string | null, couponCode?: string | null,
): Promise<{ ok: true; changed: string[]; refused: string | null } | { ok: false; status: number; error: string }> {
  const group = await loadQuoteGroup(admin, tenantId, quoteId)
  const ids = group ? [group.main, ...group.variants].filter(q => isOpenQuote(q.status)).map(q => q.id) : []
  if (!group) return { ok: false, status: 404, error: msg('Quote not found') }
  if (!ids.includes(quoteId)) return { ok: false, status: 409, error: msg('This quote is closed, so its price stays as it is.') }
  const { data, error } = await admin.from('b2c_quotes').select(QUOTE_COLUMNS).eq('tenant_id', tenantId).in('id', ids)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as unknown as Array<SaleQuoteRow & Row & { itineraries: { id: string; start_date: string | null; partner_id: string | null; client_id: string | null; coupon_code: string | null } | null }>
  if (rows.some(q => !q.itinerary_id || !q.itineraries)) return { ok: false, status: 400, error: msg('This quote has no trip, so it cannot be in a sale.') }
  if (rows.some(q => q.itineraries?.partner_id)) return { ok: false, status: 400, error: msg('Sales are for customers, not partners.') }

  // Worked out for all of them before anything is written.
  let refused: string | null = null
  const priced = await Promise.all(rows.map(async q => {
    const regular = withoutSale(q)
    const children = quoteChildren(regular)
    const trip = q.itineraries!
    const coupon = tripCoupon({ ...trip, coupon_code: couponCode === undefined ? trip.coupon_code : couponCode })
    const result = await applySale(admin, tenantId, { tourId, departure: trip.start_date ?? null, coupon }, {
      selling_price: Number(regular.selling_price), price_per_person: Number(regular.price_per_person),
      child_prices: children.length ? children : null, num_travelers: Number(q.num_travelers), currency: String(q.currency),
      total_cost: Number(q.total_cost), season_percent: Number(q.season_percent) || 0,
      valid_until: (regular.valid_until as string | null) ?? null,
    })
    if (q.id === quoteId) refused = result.refused
    return { q, fields: result.fields }
  }))

  const { error: tripError } = await admin.from('itineraries')
    .update(couponCode === undefined ? { tour_template_id: tourId } : { tour_template_id: tourId, coupon_code: couponCode })
    .eq('tenant_id', tenantId).in('id', rows.map(q => String(q.itinerary_id)))
  if (tripError) throw new Error(tripError.message)

  const changed: string[] = []
  for (const { q, fields } of priced) {
    if (!q.sale && !fields.sale) continue
    // Still open and at the price it was read at: never over an acceptance or another save.
    const { data: saved, error: saveError } = await admin.from('b2c_quotes')
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq('id', String(q.id)).eq('tenant_id', tenantId).eq('status', String(q.status)).eq('selling_price', Number(q.selling_price))
      .select('id')
    if (saveError) throw new Error(saveError.message)
    if (saved?.length) changed.push(String(q.id))
    else if (q.id === quoteId) return { ok: false, status: 409, error: msg('This quote changed while you were looking at it. Reload the page and try again.') }
  }
  return { ok: true, changed, refused }
}
