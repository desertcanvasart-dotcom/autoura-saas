// ============================================
// The facts the trip checks read
// ============================================
// For one booking (its card) or all upcoming ones (the dashboard), through the
// caller's own client, so RLS scopes every read. A read that fails gives null
// facts, which leave their checks out, and is named in `failed` so the card
// can say what was not checked instead of looking complete.

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { computeConflicts, type ResourceRow } from '@/lib/itinerary-resource-conflicts'
import type { TripBooking, TripClash, TripFacts, TripFlight, TripLine, TripResource, TripTraveller } from '@/lib/trip-check/rules'

export const TRIP_BOOKING_COLS = 'id, status, start_date, end_date, num_travelers, itinerary_id, balance_due, payment_deadline'

/** Ids per read, short enough for a URL. */
const CHUNK = 100
const PEOPLE_AND_CARS = ['guide', 'driver', 'vehicle']

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, any, any>
type Assignment = ResourceRow & TripResource & { id: string; itinerary_id: string; itineraries?: { itinerary_code?: string | null; status?: string | null } | null }

async function readIn<T>(db: Db, table: string, cols: string, col: string, ids: string[], more: (q: any) => any = q => q): Promise<T[] | null> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const rows: T[] = []
  for (let i = 0; i < ids.length; i += CHUNK) {
    const { data, error } = await fetchAllPages<T, { message?: string }>((from, to) =>
      more(db.from(table).select(cols).in(col, ids.slice(i, i + CHUNK))).order('id').range(from, to))
    if (error) { console.error(`trip check: could not read ${table}:`, error.message); return null }
    rows.push(...data)
  }
  return rows
}

function byKey<T>(rows: T[] | null, key: (r: T) => string): Map<string, T[]> | null {
  if (!rows) return null
  const map = new Map<string, T[]>()
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r])
  return map
}

export async function loadTripFacts(db: Db, bookings: readonly TripBooking[], today: string): Promise<{ facts: Map<string, TripFacts>; failed: string[] }> {
  const ids = bookings.map(b => b.id)
  const trips = [...new Set(bookings.map(b => b.itinerary_id).filter((v): v is string => !!v))]

  const [travellers, lines, itineraries, resources, flights] = await Promise.all([
    readIn<TripTraveller & { booking_id: string }>(db, 'booking_passengers',
      'id, booking_id, passport_number, passport_expiry, date_of_birth, meal_preference, mobility_requirements, medical_conditions', 'booking_id', ids),
    readIn<TripLine & { booking_id: string }>(db, 'booking_supplier_status',
      'id, booking_id, status, supplier_type, service_date, service_time, pickup_location', 'booking_id', ids),
    readIn<{ id: string; assigned_guide_id: string | null; assigned_vehicle_id: string | null }>(db, 'itineraries',
      'id, assigned_guide_id, assigned_vehicle_id', 'id', trips),
    readIn<Assignment>(db, 'itinerary_resources',
      'id, itinerary_id, resource_type, resource_id, resource_name, start_date, end_date, status', 'itinerary_id', trips),
    readIn<TripFlight & { booking_id: string }>(db, 'booking_flights', 'id, booking_id, direction, flight_number, flight_date, flight_time', 'booking_id', ids),
  ])

  // The same person or car on another trip, from today on.
  const mine = (resources ?? []).filter(r => r.status === 'confirmed' && r.resource_id && PEOPLE_AND_CARS.includes(r.resource_type) && (r.end_date ?? r.start_date) >= today)
  const others = resources && await readIn<Assignment>(db, 'itinerary_resources',
    'id, itinerary_id, resource_type, resource_id, resource_name, start_date, end_date, status, itineraries(itinerary_code, status)',
    'resource_id', [...new Set(mine.map(r => r.resource_id))], q => q.eq('status', 'confirmed').gte('end_date', today))
  const candidates = others && others.filter(r => String(r.itineraries?.status ?? '') !== 'cancelled')

  const travellersOf = byKey(travellers, r => r.booking_id)
  const flightsOf = byKey(flights, r => r.booking_id)
  const linesOf = byKey(lines, r => r.booking_id)
  const resourcesOf = byKey(resources, r => r.itinerary_id)
  const mineOf = byKey(mine, r => r.itinerary_id)!
  const itineraryOf = itineraries && new Map(itineraries.map(i => [i.id, i]))

  const facts = new Map<string, TripFacts>()
  for (const b of bookings) {
    const trip = b.itinerary_id ?? ''
    let clashes: TripClash[] | null = null
    if (candidates) {
      const seen = new Map<string, TripClash>()
      const own = mineOf.get(trip) ?? []
      const rows = own.length ? computeConflicts(own, candidates.filter(c => c.itinerary_id !== trip)) : []
      for (const c of rows) seen.set(`${c.resource_id}:${c.conflicting_itinerary}`, { name: c.resource_name ?? '', trip: c.conflicting_itinerary, dates: c.dates })
      clashes = [...seen.values()]
    }
    facts.set(b.id, {
      travellers: travellersOf && (travellersOf.get(b.id) ?? []),
      flights: flightsOf && (flightsOf.get(b.id) ?? []),
      lines: linesOf && (linesOf.get(b.id) ?? []),
      resources: resourcesOf && (resourcesOf.get(trip) ?? []),
      itinerary: itineraryOf?.get(trip) ?? null,
      clashes,
    })
  }
  const failed = [
    travellers ? null : msg('travellers'),
    flights ? null : msg('flights'),
    lines && resources && itineraries ? null : msg('suppliers and guides'),
    !resources || candidates ? null : msg('double bookings'),
  ].filter((v): v is string => v !== null)
  return { facts, failed }
}
