// ============================================
// One trip, two prices: with hotels and without
// ============================================
// docs/plans/WITH-WITHOUT-HOTEL.md. Two quotes, each with its own trip. The
// version without hotels points at the main quote (without_hotels_of, 514).
// Accepting one closes the other in the database, for every way to accept.

import type { SupabaseClient } from '@supabase/supabase-js'
import { priceFingerprint } from './quote-link'

const COLUMNS =
  'id, quote_number, status, selling_price, price_per_person, child_prices, currency, num_travelers, tier, itinerary_id, without_hotels_of, main_fingerprint, itineraries ( itinerary_code, start_date, end_date, partner_id )'

const OPEN = new Set(['draft', 'sent', 'viewed'])
export const isOpenQuote = (status: unknown) => OPEN.has(String(status))

type Row = Record<string, unknown>

export interface PairQuote {
  id: string
  number: string
  status: string
  total: number | null
  currency: string
  itineraryId: string | null
  itineraryCode: string | null
}

export interface QuotePair {
  main: PairQuote
  without: PairQuote | null
  /** The main quote as it is now, for a version made from it. */
  fingerprint: string
  /** The main quote changed since the version was made. */
  outOfDate: boolean
  /** A version can be made, or made again. */
  canMake: boolean
}

/** The main quote's price, party and dates in one string. How long it is valid is not a change to the trip. */
export function pairFingerprint(main: Row): string {
  const trip = (main.itineraries ?? {}) as Row
  return [priceFingerprint({ ...main, valid_until: null }), trip.start_date ?? '', trip.end_date ?? ''].join('|')
}

const shape = (q: Row): PairQuote => {
  const trip = (q.itineraries ?? null) as Row | null
  return {
    id: String(q.id),
    number: String(q.quote_number ?? ''),
    status: String(q.status ?? ''),
    total: q.selling_price == null ? null : Number(q.selling_price),
    currency: String(q.currency ?? 'EUR'),
    itineraryId: (q.itinerary_id as string | null) ?? null,
    itineraryCode: (trip?.itinerary_code as string | null) ?? null,
  }
}

/** Pure: the pair from its rows. */
export function toPair(main: Row, without: Row | null): QuotePair {
  const fingerprint = pairFingerprint(main)
  const trip = (main.itineraries ?? null) as Row | null
  return {
    main: shape(main),
    without: without ? shape(without) : null,
    fingerprint,
    // Only while it can still be sent or accepted: a closed one is history.
    outOfDate: !!without && isOpenQuote(without.status) && without.main_fingerprint !== fingerprint,
    // Customer quotes only (decision 9): not a partner's trip.
    canMake: isOpenQuote(main.status) && !!main.itinerary_id && !trip?.partner_id,
  }
}

/** The pair a quote belongs to, from either of the two; null when there is no such quote. */
export async function loadQuotePair(db: SupabaseClient, tenantId: string, quoteId: string): Promise<QuotePair | null> {
  const read = async (column: 'id' | 'without_hotels_of', value: string) => {
    const { data, error } = await db.from('b2c_quotes').select(COLUMNS).eq('tenant_id', tenantId).eq(column, value).maybeSingle()
    if (error) throw new Error(error.message)
    return (data ?? null) as Row | null
  }
  const quote = await read('id', quoteId)
  if (!quote) return null
  if (typeof quote.without_hotels_of === 'string') {
    const main = await read('id', quote.without_hotels_of)
    if (main) return toPair(main, quote)
  }
  return toPair(quote, await read('without_hotels_of', quoteId))
}

/** The customer accepted the other of the two, which is why this one is closed. */
export async function otherVersionAccepted(db: SupabaseClient, tenantId: string, quoteId: string): Promise<boolean> {
  const pair = await loadQuotePair(db, tenantId, quoteId).catch(() => null)
  const other = pair?.main.id === quoteId ? pair.without : pair?.main
  return other?.status === 'accepted'
}

/**
 * The booking of the other version of this trip, if it has one: one sale, one
 * booking. The check by trip cannot see it, because the two are two trips.
 * Throws when it cannot be read.
 */
export async function otherVersionBooking(db: SupabaseClient, tenantId: string, itineraryId: string): Promise<{ id: string; booking_number: string } | null> {
  const { data: quotes, error } = await db.from('b2c_quotes').select('id').eq('tenant_id', tenantId).eq('itinerary_id', itineraryId)
  if (error) throw new Error(error.message)
  const pairs = await Promise.all((quotes ?? []).map(q => loadQuotePair(db, tenantId, String(q.id))))
  const trips = [...new Set(pairs.flatMap(p => [p?.main.itineraryId, p?.without?.itineraryId]).filter((t): t is string => !!t && t !== itineraryId))]
  if (trips.length === 0) return null
  const { data, error: bookingError } = await db
    .from('bookings').select('id, booking_number').eq('tenant_id', tenantId).in('itinerary_id', trips).neq('status', 'cancelled').limit(1)
  if (bookingError) throw new Error(bookingError.message)
  return (data?.[0] as { id: string; booking_number: string } | undefined) ?? null
}
