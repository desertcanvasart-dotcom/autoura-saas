// ============================================
// Who is with the traveller: guide, driver, airport and hotel staff
// ============================================
// One loader for both customer pages (the share page and the trip page,
// docs/plans/TRIP-PAGE.md stage C): CONFIRMED assignments on the itinerary
// (a pending one is an internal plan, not a promise), the people's contacts
// and the checkpoint log. Shown the moment operations confirms them (§7.4).
//
// Explicit columns throughout: itinerary_resources carries costs and notes,
// guides carry daily rates and emergency contacts, trip_events carry internal
// notes and actor names; none of those is even fetched.

import { toClientTeam, toClientTripEvents, type ClientTeamMember, type ClientTripEvent } from '@/lib/itinerary-share'

type Rows = Array<Record<string, unknown>>
// supabase-js cannot type dynamic column strings; rows go straight into the
// allowlist sanitizers in lib/itinerary-share, which are the type boundary.
type Db = { from(table: string): any } // eslint-disable-line @typescript-eslint/no-explicit-any

export interface TripTeam {
  team: ClientTeamMember[]
  events: ClientTripEvent[]
}

export async function loadTripTeam(db: Db, tenantId: string, itineraryId: string): Promise<TripTeam> {
  const [{ data: resources }, { data: eventRows }] = await Promise.all([
    db.from('itinerary_resources')
      .select('id, resource_type, resource_id, resource_name, start_date, end_date')
      .eq('itinerary_id', itineraryId)
      .eq('status', 'confirmed'),
    db.from('trip_events')
      .select('event_kind, occurred_at, itinerary_resource_id, lat, lng')
      .eq('itinerary_id', itineraryId)
      .order('occurred_at', { ascending: false })
      .limit(30),
  ])
  const res = (resources ?? []) as Rows
  const idsOf = (t: string) =>
    res.filter(r => r.resource_type === t && typeof r.resource_id === 'string').map(r => r.resource_id as string)
  // This company's rows only: an assignment's resource_id is whatever was
  // saved on it, and another company's guide would bring their phone.
  const fetchContacts = async (table: string, cols: string, ids: string[]): Promise<Rows> =>
    ids.length === 0
      ? []
      : (((await db.from(table).select(cols).in('id', ids).eq('tenant_id', tenantId)).data ?? []) as Rows)
  // Guides live in SUPPLIERS (supplier_type='guide'); the guides table is
  // legacy. An assignment may point at either, so fetch both; supplier rows
  // take the guide contact shape (contact_phone is their second phone).
  const [guideRows, guideSupplierRows, airportRows, hotelStaffRows, vehicleRows] = await Promise.all([
    fetchContacts('guides', 'id, name, full_name, phone, whatsapp, profile_photo_url', idsOf('guide')),
    fetchContacts('suppliers', 'id, name, phone, contact_phone, whatsapp', idsOf('guide')),
    fetchContacts('airport_staff', 'id, name, phone, whatsapp', idsOf('airport_staff')),
    fetchContacts('hotel_staff', 'id, name, phone, whatsapp', idsOf('hotel_staff')),
    fetchContacts('vehicles', 'id, name, vehicle_type, default_driver_name, default_driver_phone, photo_url', idsOf('vehicle')),
  ])
  const guides = [
    ...guideRows,
    ...guideSupplierRows.map(s => ({ id: s.id, name: s.name, phone: s.phone ?? s.contact_phone, whatsapp: s.whatsapp })),
  ]
  // A vehicle's updates come from its driver: name them as the team card does.
  const driverOf = new Map(vehicleRows.map(v => [v.id as string, v.default_driver_name]))
  const shownNames = new Map<string, string>()
  for (const r of res) {
    const driver = r.resource_type === 'vehicle' ? driverOf.get(r.resource_id as string) : null
    if (typeof r.id === 'string' && typeof driver === 'string' && driver.trim()) shownNames.set(r.id, driver.trim())
  }
  return {
    team: toClientTeam(res, { guides, airportStaff: airportRows, hotelStaff: hotelStaffRows, vehicles: vehicleRows }),
    events: toClientTripEvents((eventRows ?? []) as Rows, res, shownNames),
  }
}
