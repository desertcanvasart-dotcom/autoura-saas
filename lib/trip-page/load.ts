// ============================================
// A trip's days and priced lines, as the trip page may use them
// ============================================
// Shared by the customer page (lib/quotes/quote-page-data) and the staff
// writing routes (lib/trip-page/writing-draft), so the written story is
// drafted from exactly the facts the page checks it against.
//
// Explicit columns: service rows carry costs and suppliers, which are never
// selected. Callers check the itinerary belongs to their company first.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { StoryService } from './story'

export const TRIP_DAY_COLUMNS =
  'id, day_number, date, title, description, city, overnight_city, intercity, transport_type, attractions, lunch_included, dinner_included, hotel_included, is_arrival, is_departure, is_free_day, is_cruise_day, day_type, flight_from, flight_to'

export interface TripRows {
  dayRows: Array<Record<string, unknown>>
  /** Raw service rows: type, name, description, day. Never leave the server. */
  serviceRows: Array<Record<string, unknown>>
  services: StoryService[]
}

/** The pricing grid tags its lines "[pricing-grid:entrance_fees] …": the tag
 *  classifies a line; the rest of the description never leaves the server. */
export function gridKind(description: unknown): string | null {
  const m = typeof description === 'string' ? description.match(/\[pricing-grid:([a-z_]+)\]/i) : null
  return m ? m[1].toLowerCase() : null
}

/** A service line as the trip page may use it. Hotel and supplier lines keep
 *  only their type: their names are not shown (#907). */
export function toStoryService(row: Record<string, unknown>, dayNumber: number): StoryService | null {
  const type = typeof row.service_type === 'string' ? row.service_type : ''
  if (!type) return null
  const hidden = ['accommodation', 'hotel', 'cruise', 'tip', 'tipping'].includes(type.toLowerCase())
  const name = !hidden && typeof row.service_name === 'string' ? row.service_name.slice(0, 160) : ''
  return { dayNumber, type, name, kind: gridKind(row.description) }
}

export async function loadTripRows(admin: SupabaseClient, itineraryId: string): Promise<TripRows> {
  const { data: days } = await admin.from('itinerary_days').select(TRIP_DAY_COLUMNS).eq('itinerary_id', itineraryId)
  const dayRows = (days ?? []) as Array<Record<string, unknown>>
  // By its days: itinerary_services.itinerary_id is not always set.
  const dayNumberById = new Map(dayRows.map(d => [String(d.id), Number(d.day_number)]))
  const { data: rows } = dayNumberById.size
    ? await admin
        .from('itinerary_services')
        .select('itinerary_day_id, service_type, service_name, description')
        .in('itinerary_day_id', [...dayNumberById.keys()])
    : { data: [] as Array<Record<string, unknown>> }
  const serviceRows = (rows ?? []) as Array<Record<string, unknown>>
  const services = serviceRows
    .map(r => toStoryService(r, dayNumberById.get(String(r.itinerary_day_id)) ?? 0))
    .filter((x): x is StoryService => !!x && x.dayNumber > 0)
  return { dayRows, serviceRows, services }
}
