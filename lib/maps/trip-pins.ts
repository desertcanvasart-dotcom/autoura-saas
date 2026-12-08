// ============================================
// A trip's hotels and sites, where they really are
// ============================================
// The trip map's pins (docs/integrations/LOCATIONS.md, stage B): each night's
// hotel at the position set on the supplier's property, and each day's sites
// from the shared list. Both come from the rate each line was priced from; a
// line with no rate, or a place nobody has positioned, has no pin.
//
// Explicit columns: the customer's page uses this too, so no cost or supplier
// is selected. The caller checks the trip belongs to the company first.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { MapPin } from './route'
import { siteKey } from './sites'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface PinLine { day_number: number; rate_table: string | null; rate_id: string | null; is_optional?: boolean | null }
export interface PinPlace { kind: 'hotel' | 'site'; name: string; lat: number | null; lng: number | null }

/** One pin per place, with all its days. `places` is keyed `<rate table>:<rate id>`. */
export function pinsFrom(lines: readonly PinLine[], places: ReadonlyMap<string, PinPlace>): MapPin[] {
  const pins = new Map<string, MapPin>()
  for (const line of [...lines].sort((a, b) => a.day_number - b.day_number)) {
    // An optional extra is not a planned visit.
    if (line.is_optional) continue
    const place = places.get(`${line.rate_table}:${line.rate_id}`)
    if (!place || place.lat === null || place.lng === null) continue
    const lat = Number(place.lat), lng = Number(place.lng)
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    const id = `${place.kind}:${lat},${lng}:${place.name.toLowerCase()}`
    const pin = pins.get(id) ?? { kind: place.kind, name: place.name, lat, lng, days: [] }
    if (!pin.days.includes(line.day_number)) pin.days.push(line.day_number)
    pins.set(id, pin)
  }
  return [...pins.values()]
}

/** Reads the trip's pins with the service role. A failed read leaves pins off; the route still shows. */
export async function loadTripPins(admin: SupabaseClient, tenantId: string, itineraryId: string): Promise<MapPin[]> {
  const { data: days } = await admin.from('itinerary_days').select('id, day_number').eq('itinerary_id', itineraryId)
  const dayNumber = new Map((days ?? []).map(d => [String(d.id), Number(d.day_number)]))
  if (dayNumber.size === 0) return []
  const { data: rows } = await admin
    .from('itinerary_services')
    .select('itinerary_day_id, rate_table, rate_id, is_optional')
    .in('itinerary_day_id', [...dayNumber.keys()])
    .in('rate_table', ['accommodation_rates', 'entrance_fees'])
  const lines: PinLine[] = (rows ?? [])
    .filter(r => UUID_RE.test(String(r.rate_id ?? '')))
    .map(r => ({ day_number: dayNumber.get(String(r.itinerary_day_id)) ?? 0, rate_table: r.rate_table, rate_id: r.rate_id, is_optional: r.is_optional }))
  const ids = (table: string) => [...new Set(lines.filter(l => l.rate_table === table).map(l => String(l.rate_id)))]
  const hotelIds = ids('accommodation_rates'), feeIds = ids('entrance_fees')

  const [{ data: hotels }, { data: fees }] = await Promise.all([
    hotelIds.length
      ? admin.from('accommodation_rates').select('id, property_id, property_name').eq('tenant_id', tenantId).in('id', hotelIds)
      : { data: [] as Array<{ id: string; property_id: string | null; property_name: string | null }> },
    feeIds.length
      ? admin.from('entrance_fees').select('id, attraction_name, city').eq('tenant_id', tenantId).in('id', feeIds)
      : { data: [] as Array<{ id: string; attraction_name: string; city: string }> },
  ])
  const propertyIds = [...new Set((hotels ?? []).map(h => h.property_id).filter((x): x is string => !!x))]
  const keyOf = (f: { attraction_name: string; city: string }) => siteKey(f.attraction_name, f.city)
  const siteKeys = [...new Set((fees ?? []).map(keyOf))]
  const [{ data: properties }, { data: sites }] = await Promise.all([
    propertyIds.length
      ? admin.from('supplier_properties').select('id, name, lat, lng').eq('tenant_id', tenantId).in('id', propertyIds)
      : { data: [] as Array<{ id: string; name: string; lat: number | null; lng: number | null }> },
    siteKeys.length
      ? admin.from('map_sites').select('match_key, lat, lng').in('match_key', siteKeys)
      : { data: [] as Array<{ match_key: string; lat: number | null; lng: number | null }> },
  ])

  const places = new Map<string, PinPlace>()
  for (const h of hotels ?? []) {
    const p = (properties ?? []).find(x => x.id === h.property_id)
    if (p) places.set(`accommodation_rates:${h.id}`, { kind: 'hotel', name: h.property_name || p.name, lat: p.lat, lng: p.lng })
  }
  for (const f of fees ?? []) {
    const s = (sites ?? []).find(x => x.match_key === keyOf(f))
    if (s) places.set(`entrance_fees:${f.id}`, { kind: 'site', name: f.attraction_name, lat: s.lat, lng: s.lng })
  }
  return pinsFrom(lines, places)
}
