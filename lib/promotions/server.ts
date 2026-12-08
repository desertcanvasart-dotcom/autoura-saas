// ============================================
// The sales a quote's tour is in, read from the database
// ============================================
// Every place that prices a customer quote asks here: the Quote Builder's
// save, a quote from an itinerary, an edit, and the quote page's Sale card.

import type { SupabaseClient } from '@supabase/supabase-js'
import { tenantToday } from '@/lib/tenant-today'
import { quoteChildren } from '@/lib/quotes/quote-travellers'
import { isOpenQuote } from '@/lib/quotes/variant-choices'
import { loadQuoteGroup } from '@/lib/quotes/quote-variants'
import { coversDeparture, promotionState, saleFields, withoutSale, type Promotion, type SaleFields, type SaleInput, type SaleQuoteRow } from './sale'

export const PROMOTION_COLUMNS =
  'id, name, kind, value, currency, starts_on, ends_on, travel_from, travel_to, started_at, stopped_at'

type Row = Record<string, unknown>

export const toPromotion = (row: Row): Promotion => ({ ...(row as unknown as Promotion), value: Number(row.value) })

/** The sales on now for a tour and a departure. Throws when they cannot be read. */
export async function liveSalesFor(db: SupabaseClient, tenantId: string, tourId: string | null | undefined, departure: string | null): Promise<Promotion[]> {
  if (!tourId) return []
  const today = await tenantToday(db as never, tenantId)
  const { data, error } = await db
    .from('tour_promotions')
    .select(`${PROMOTION_COLUMNS}, tour_promotion_tours!inner ( tour_template_id )`)
    .eq('tenant_id', tenantId)
    .eq('tour_promotion_tours.tour_template_id', tourId)
    .not('started_at', 'is', null)
    .is('stopped_at', null)
    .lte('starts_on', today)
    .gte('ends_on', today)
  if (error) throw new Error(error.message)
  return ((data ?? []) as unknown as Row[]).map(toPromotion)
    .filter(p => promotionState(p, today) === 'live' && coversDeparture(p, departure))
}

/** A regular price with today's sale on it, when its tour has one. */
export async function applySale(
  db: SupabaseClient, tenantId: string,
  trip: { tourId: string | null | undefined; departure: string | null },
  regular: SaleInput & { valid_until: string | null },
): Promise<{ fields: SaleFields; refused: string | null }> {
  return saleFields(regular, await liveSalesFor(db, tenantId, trip.tourId, trip.departure))
}

/** The company's own tour, or null. */
export async function ownTour(db: SupabaseClient, tenantId: string, tourId: unknown): Promise<string | null> {
  if (typeof tourId !== 'string' || !/^[0-9a-f-]{36}$/i.test(tourId)) return null
  const { data, error } = await db.from('tour_templates').select('id').eq('id', tourId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(error.message)
  return (data?.id as string | undefined) ?? null
}

const QUOTE_COLUMNS =
  'id, status, num_travelers, currency, total_cost, season_percent, selling_price, price_per_person, child_prices, valid_until, sale, itinerary_id, itineraries ( start_date, partner_id )'

/**
 * Say which tour a quote's trip is, and price the quote with today's sale on
 * that tour (or none). Its other open versions follow: one trip, one sale.
 * Returns the quotes whose price changed.
 */
export async function setQuoteTour(
  admin: SupabaseClient, tenantId: string, quoteId: string, tourId: string | null,
): Promise<{ ok: true; changed: string[]; refused: string | null } | { ok: false; status: number; error: string }> {
  const group = await loadQuoteGroup(admin, tenantId, quoteId)
  const ids = group ? [group.main, ...group.variants].filter(q => isOpenQuote(q.status)).map(q => q.id) : []
  if (!group) return { ok: false, status: 404, error: 'Quote not found' }
  if (!ids.includes(quoteId)) return { ok: false, status: 409, error: 'This quote is closed, so its price stays as it is.' }
  const { data, error } = await admin.from('b2c_quotes').select(QUOTE_COLUMNS).eq('tenant_id', tenantId).in('id', ids)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as unknown as Array<SaleQuoteRow & Row & { itineraries: { start_date: string | null; partner_id: string | null } | null }>
  if (rows.some(q => !q.itinerary_id || !q.itineraries)) return { ok: false, status: 400, error: 'This quote has no trip, so it cannot be in a sale.' }
  if (rows.some(q => q.itineraries?.partner_id)) return { ok: false, status: 400, error: 'Sales are for customers, not partners.' }

  // Worked out for all of them before anything is written.
  let refused: string | null = null
  const priced = await Promise.all(rows.map(async q => {
    const regular = withoutSale(q)
    const children = quoteChildren(regular)
    const result = await applySale(admin, tenantId, { tourId, departure: q.itineraries?.start_date ?? null }, {
      selling_price: Number(regular.selling_price), price_per_person: Number(regular.price_per_person),
      child_prices: children.length ? children : null, num_travelers: Number(q.num_travelers), currency: String(q.currency),
      total_cost: Number(q.total_cost), season_percent: Number(q.season_percent) || 0,
      valid_until: (regular.valid_until as string | null) ?? null,
    })
    if (q.id === quoteId) refused = result.refused
    return { q, fields: result.fields }
  }))

  const { error: tripError } = await admin.from('itineraries').update({ tour_template_id: tourId })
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
    else if (q.id === quoteId) return { ok: false, status: 409, error: 'This quote changed while you were looking at it. Reload the page and try again.' }
  }
  return { ok: true, changed, refused }
}
