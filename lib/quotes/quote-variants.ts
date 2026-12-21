// ============================================
// One trip, several prices: the main quote and its other versions
// ============================================
// docs/plans/QUOTE-VERSIONS.md. Each version is a quote of its own with its own
// trip, so a booking holds only what the customer chose. It points at the main
// quote (variant_of) and says what is different (variant_choices, 517).
// Accepting one closes the others in the database, for every way to accept.
// "Variant" in the code: b2c_quote_versions is the history of one quote.

import type { SupabaseClient } from '@supabase/supabase-js'
import { withoutSale } from '@/lib/promotions/sale'
import { priceFingerprint } from './quote-link'
import { isOpenQuote, MAX_VARIANTS, readVariantChoices, variantLabels, type VariantChoices } from './variant-choices'

const COLUMNS =
  'id, quote_number, status, selling_price, price_per_person, child_prices, sale, currency, num_travelers, tier, itinerary_id, created_at, variant_of, variant_choices, main_fingerprint, itineraries ( itinerary_code, start_date, end_date, partner_id )'


type Row = Record<string, unknown>

export interface GroupQuote {
  id: string
  number: string
  status: string
  total: number | null
  currency: string
  itineraryId: string | null
  itineraryCode: string | null
  tier: string | null
  /** The trip's first day (YYYY-MM-DD). */
  start: string | null
  /** What it is beside the others: "With hotels, Spanish guide". */
  label: string
}

export interface Variant extends GroupQuote {
  choices: VariantChoices
  /** The main quote changed since this version was made. */
  outOfDate: boolean
}

export interface QuoteGroup {
  main: GroupQuote
  /** Oldest first. */
  variants: Variant[]
  /** The main quote as it is now, for a version made from it. */
  fingerprint: string
  /** A version can be made, or made again, from the main quote. */
  canMake: boolean
  /** There is room for one more; a closed one gives up its place. */
  hasRoom: boolean
}

/** The main quote's price, party and dates in one string. How long it is valid, or a sale on it, is not a change to the trip. */
export function mainFingerprint(main: Row): string {
  const trip = (main.itineraries ?? {}) as Row
  return [priceFingerprint({ ...withoutSale(main), valid_until: null }), trip.start_date ?? '', trip.end_date ?? ''].join('|')
}

const shape = (q: Row, label: string): GroupQuote => {
  const trip = (q.itineraries ?? null) as Row | null
  return {
    id: String(q.id),
    number: String(q.quote_number ?? ''),
    status: String(q.status ?? ''),
    total: q.selling_price == null ? null : Number(q.selling_price),
    currency: String(q.currency ?? 'EUR'),
    itineraryId: (q.itinerary_id as string | null) ?? null,
    itineraryCode: (trip?.itinerary_code as string | null) ?? null,
    tier: (q.tier as string | null) ?? null,
    start: (trip?.start_date as string | null) ?? null,
    label,
  }
}

/** Pure: the group from its rows. */
export function toGroup(main: Row, rows: readonly Row[]): QuoteGroup {
  const fingerprint = mainFingerprint(main)
  const trip = (main.itineraries ?? null) as Row | null
  const sorted = [...rows].sort((a, b) => String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')))
  const choices = sorted.map(r => readVariantChoices(r.variant_choices) ?? {})
  const [mainLabel, ...labels] = variantLabels([null, ...choices])
  const variants = sorted.map((r, i): Variant => ({
    ...shape(r, labels[i]),
    choices: choices[i],
    // Only while it can still be sent or accepted: a closed one is history.
    outOfDate: isOpenQuote(r.status) && r.main_fingerprint !== fingerprint,
  }))
  return {
    main: shape(main, mainLabel),
    variants,
    fingerprint,
    // Customer quotes only: not a partner's trip.
    canMake: isOpenQuote(main.status) && !!main.itinerary_id && !trip?.partner_id && !variants.some(v => v.status === 'accepted'),
    hasRoom: variants.filter(v => isOpenQuote(v.status)).length < MAX_VARIANTS,
  }
}

/** The group a quote belongs to, from any of its quotes; null when there is no such quote. */
export async function loadQuoteGroup(db: SupabaseClient, tenantId: string, quoteId: string): Promise<QuoteGroup | null> {
  const read = async (column: 'id' | 'variant_of', value: string) => {
    const { data, error } = await db.from('b2c_quotes').select(COLUMNS).eq('tenant_id', tenantId).eq(column, value)
    if (error) throw new Error(error.message)
    return (data ?? []) as unknown as Row[]
  }
  const [quote] = await read('id', quoteId)
  if (!quote) return null
  const main = typeof quote.variant_of === 'string' ? (await read('id', quote.variant_of))[0] ?? quote : quote
  return toGroup(main, await read('variant_of', String(main.id)))
}

/** Every quote of the group but this one. */
export const othersOf = (group: QuoteGroup | null, quoteId: string): GroupQuote[] =>
  (group ? [group.main, ...group.variants].filter(q => q.id !== quoteId) : [])

/** The customer accepted another version, which is why this one is closed. */
export async function otherVersionAccepted(db: SupabaseClient, tenantId: string, quoteId: string): Promise<boolean> {
  const group = await loadQuoteGroup(db, tenantId, quoteId).catch(() => null)
  return othersOf(group, quoteId).some(q => q.status === 'accepted')
}

/**
 * The booking of another version of this trip, if one has it: one sale, one
 * booking. The check by trip cannot see it, because each version is its own
 * trip. Throws when it cannot be read.
 */
export async function otherVersionBooking(db: SupabaseClient, tenantId: string, itineraryId: string): Promise<{ id: string; booking_number: string } | null> {
  const { data: quotes, error } = await db.from('b2c_quotes').select('id').eq('tenant_id', tenantId).eq('itinerary_id', itineraryId)
  if (error) throw new Error(error.message)
  const groups = await Promise.all((quotes ?? []).map(q => loadQuoteGroup(db, tenantId, String(q.id))))
  const trips = [...new Set(groups.flatMap(g => (g ? [g.main, ...g.variants] : []).map(q => q.itineraryId))
    .filter((t): t is string => !!t && t !== itineraryId))]
  if (trips.length === 0) return null
  const { data, error: bookingError } = await db
    .from('bookings').select('id, booking_number').eq('tenant_id', tenantId).in('itinerary_id', trips).neq('status', 'cancelled').limit(1)
  if (bookingError) throw new Error(bookingError.message)
  return (data?.[0] as { id: string; booking_number: string } | undefined) ?? null
}
