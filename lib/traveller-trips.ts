// ============================================
// A signed-in traveller's trips with one company — server only
// ============================================
// docs/plans/TRAVELLER-ACCOUNT.md §4. A traveller holds a CONFIRMED email or
// phone in ONE company. Their trips are:
//   1. bookings and open quotes of that company's clients whose email,
//      phone or WhatsApp is theirs (they are the lead: they see payments);
//   2. bookings where they are listed in booking_passengers (lead only when
//      that row is the lead passenger; otherwise their own details only).
// Exact matches only, every query limited to the one company. The database
// search is narrowed with a loose pattern, then every row is checked exactly.

import type { SupabaseClient } from '@supabase/supabase-js'
import { emailMatches, phoneMatches, phoneSearchPattern, type Identity } from '@/lib/traveller-accounts'

export type TripPhase = 'now' | 'upcoming' | 'past'

export interface TravellerBooking {
  kind: 'booking'
  id: string
  bookingNumber: string | null
  tripName: string | null
  startDate: string | null
  endDate: string | null
  status: string
  phase: TripPhase
  /** Lead: sees payments and everyone's details. Traveller: their own details only (decision 6). */
  role: 'lead' | 'traveller'
  /** For a traveller: the passenger row that is theirs. */
  passengerId: string | null
  /** Lead only. */
  balanceDue: number | null
  currency: string | null
}

export interface TravellerQuote {
  kind: 'quote'
  id: string
  quoteNumber: string | null
  tripName: string | null
  startDate: string | null
  endDate: string | null
  validUntil: string | null
}

export interface TravellerTrips {
  now: TravellerBooking[]
  upcoming: TravellerBooking[]
  past: TravellerBooking[]
  quotes: TravellerQuote[]
}

type Db = SupabaseClient
type Row = Record<string, unknown>

/** Which part of the list a trip belongs in, by its dates (today in UTC, as yyyy-mm-dd). */
export function tripPhaseOn(start: string | null, end: string | null, today: string): TripPhase {
  const s = start?.slice(0, 10) ?? null
  const e = (end ?? start)?.slice(0, 10) ?? null
  if (e && e < today) return 'past'
  if (s && s <= today) return 'now'
  return 'upcoming'
}

/** Rows of one company whose email or phone columns mean this identity, checked exactly. */
async function matchingRows(
  db: Db, table: 'clients' | 'booking_passengers', columns: string,
  tenantId: string, identity: Identity, country: string | null,
): Promise<Row[]> {
  const phoneCols = table === 'clients' ? ['phone', 'whatsapp', 'alternative_phone'] : ['phone']
  const query = db.from(table).select(columns).eq('tenant_id', tenantId).limit(500)
  const { data, error } = identity.kind === 'email'
    // ilike with no wildcards = equal, case aside; % and _ are escaped.
    ? await query.ilike('email', identity.value.replace(/[\\%_]/g, c => `\\${c}`))
    : await query.or(phoneCols.map(c => `${c}.ilike.${phoneSearchPattern(identity.value)}`).join(','))
  if (error) throw new Error(`Could not look up trips: ${error.message}`)
  return ((data ?? []) as unknown as Row[]).filter(r => identity.kind === 'email'
    ? emailMatches(r.email as string | null, identity.value)
    : phoneCols.some(c => phoneMatches(r[c] as string | null, identity.value, country)))
}

/** Does this identity belong to anyone in the company? (Before a code is sent.) */
export async function identityKnown(db: Db, tenantId: string, identity: Identity): Promise<boolean> {
  const country = await companyCountry(db, tenantId)
  const [clients, travellers] = await Promise.all([
    matchingRows(db, 'clients', 'id, email, phone, whatsapp, alternative_phone', tenantId, identity, country),
    matchingRows(db, 'booking_passengers', 'id, email, phone', tenantId, identity, country),
  ])
  return clients.length > 0 || travellers.length > 0
}

async function companyCountry(db: Db, tenantId: string): Promise<string | null> {
  const { data } = await db.from('tenants').select('operating_country').eq('id', tenantId).maybeSingle()
  return (data as { operating_country?: string | null } | null)?.operating_country ?? null
}

export async function loadTravellerTrips(db: Db, tenantId: string, identity: Identity, now = new Date()): Promise<TravellerTrips> {
  const today = now.toISOString().slice(0, 10)
  const country = await companyCountry(db, tenantId)
  const [clients, travellers] = await Promise.all([
    matchingRows(db, 'clients', 'id, email, phone, whatsapp, alternative_phone', tenantId, identity, country),
    matchingRows(db, 'booking_passengers', 'id, booking_id, email, phone, is_lead_passenger', tenantId, identity, country),
  ])
  const clientIds = clients.map(c => c.id as string)
  const travellerOf = new Map<string, Row>()
  for (const t of travellers) {
    const prev = travellerOf.get(t.booking_id as string)
    // Two rows of the same booking (rare): the lead row wins.
    if (!prev || (t.is_lead_passenger && !prev.is_lead_passenger)) travellerOf.set(t.booking_id as string, t)
  }

  const cols = 'id, booking_number, trip_name, start_date, end_date, status, client_id, quote_id, balance_due, currency'
  const [byClient, byTraveller] = await Promise.all([
    clientIds.length ? db.from('bookings').select(cols).eq('tenant_id', tenantId).in('client_id', clientIds).limit(500) : Promise.resolve({ data: [], error: null }),
    travellerOf.size ? db.from('bookings').select(cols).eq('tenant_id', tenantId).in('id', [...travellerOf.keys()]).limit(500) : Promise.resolve({ data: [], error: null }),
  ])
  if (byClient.error || byTraveller.error) throw new Error(`Could not load trips: ${(byClient.error ?? byTraveller.error)!.message}`)

  const bookings = new Map<string, TravellerBooking>()
  const add = (b: Row, lead: boolean, passengerId: string | null) => {
    if (b.status === 'cancelled') return
    const id = b.id as string
    const had = bookings.get(id)
    if (had && (had.role === 'lead' || !lead)) return
    bookings.set(id, {
      kind: 'booking', id,
      bookingNumber: (b.booking_number as string | null) ?? null,
      tripName: (b.trip_name as string | null) ?? null,
      startDate: (b.start_date as string | null) ?? null,
      endDate: (b.end_date as string | null) ?? null,
      status: String(b.status ?? ''),
      phase: tripPhaseOn(b.start_date as string | null, b.end_date as string | null, today),
      role: lead ? 'lead' : 'traveller',
      passengerId: lead ? null : passengerId,
      balanceDue: lead && b.balance_due != null ? Number(b.balance_due) : null,
      currency: lead ? ((b.currency as string | null) ?? null) : null,
    })
  }
  for (const b of (byClient.data ?? []) as Row[]) add(b, true, null)
  for (const b of (byTraveller.data ?? []) as Row[]) {
    const t = travellerOf.get(b.id as string)!
    add(b, t.is_lead_passenger === true, t.id as string)
  }

  const bookedQuoteIds = new Set([...(byClient.data ?? []), ...(byTraveller.data ?? [])].map(b => (b as Row).quote_id).filter(Boolean) as string[])
  const quotes = clientIds.length ? await openQuotes(db, tenantId, clientIds, bookedQuoteIds, now) : []

  const list = [...bookings.values()]
  const byStart = (a: TravellerBooking, b: TravellerBooking) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999')
  return {
    now: list.filter(b => b.phase === 'now').sort(byStart),
    upcoming: list.filter(b => b.phase === 'upcoming').sort(byStart),
    past: list.filter(b => b.phase === 'past').sort((a, b) => byStart(b, a)),
    quotes,
  }
}

/** The clients' quotes that were sent (a live, priced link) and are not booked. Main versions only. */
async function openQuotes(db: Db, tenantId: string, clientIds: string[], booked: Set<string>, now: Date): Promise<TravellerQuote[]> {
  const { data: quotes } = await db.from('b2c_quotes')
    .select('id, quote_number, itinerary_id, valid_until, status, variant_of, without_hotels_of')
    .eq('tenant_id', tenantId).in('client_id', clientIds).limit(200)
  const candidates = ((quotes ?? []) as Row[]).filter(q => !booked.has(q.id as string) && !q.variant_of && !q.without_hotels_of
    && !['rejected', 'declined', 'expired', 'cancelled'].includes(String(q.status ?? '')))
  if (candidates.length === 0) return []
  const { data: links } = await db.from('quote_links')
    .select('quote_id, expires_at, revoked_at, hide_price, accepted_at')
    .eq('tenant_id', tenantId).in('quote_id', candidates.map(q => q.id as string)).is('revoked_at', null)
  const live = new Set(((links ?? []) as Row[])
    .filter(l => l.hide_price !== true && (!l.expires_at || Date.parse(l.expires_at as string) > now.getTime()))
    .map(l => l.quote_id as string))
  const shown = candidates.filter(q => live.has(q.id as string))
  if (shown.length === 0) return []
  const itineraryIds = shown.map(q => q.itinerary_id).filter(Boolean) as string[]
  const { data: its } = itineraryIds.length
    ? await db.from('itineraries').select('id, trip_name, start_date, end_date').eq('tenant_id', tenantId).in('id', itineraryIds)
    : { data: [] }
  const it = new Map(((its ?? []) as Row[]).map(i => [i.id as string, i]))
  return shown.map(q => {
    const i = it.get(q.itinerary_id as string)
    return {
      kind: 'quote' as const,
      id: q.id as string,
      quoteNumber: (q.quote_number as string | null) ?? null,
      tripName: (i?.trip_name as string | null) ?? null,
      startDate: (i?.start_date as string | null) ?? null,
      endDate: (i?.end_date as string | null) ?? null,
      validUntil: (q.valid_until as string | null) ?? null,
    }
  }).sort((a, b) => (a.startDate ?? '9999').localeCompare(b.startDate ?? '9999'))
}

/** Is this booking one of the traveller's, and as what? (The open route re-checks with this.) */
export function findBooking(trips: TravellerTrips, bookingId: string): TravellerBooking | null {
  return [...trips.now, ...trips.upcoming, ...trips.past].find(b => b.id === bookingId) ?? null
}
