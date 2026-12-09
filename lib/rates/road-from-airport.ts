// ============================================
// Landing and driving straight on: no airport transfer
// ============================================
// ITN-S-2026-1757 (2026-12-09): the party landed in Aswan and drove on to
// Abu Simbel for the night. The parse priced the Abu Simbel car and an Aswan
// airport-to-hotel transfer as well, for a hotel they never went to. The car
// to the next city meets them at the airport.
//
// Pure: the parse supplies the day's picked routes.

import { isLayoverRoute } from '@/lib/rates/layover-route'

export interface RoadRow {
  id: string
  service_type?: string | null
  route_name?: string | null
  city?: string | null
  origin_city?: string | null
  destination_city?: string | null
}

/** Journeys that leave a city by road and sleep elsewhere. */
const ON_BY_ROAD = new Set(['intercity_overnight', 'intercity_dropoff'])

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()
const from = (r: RoadRow) => norm(r.origin_city ?? r.city)

/**
 * The airport transfers among a day's routes that the day does not need: in
 * a city the day also leaves by road, to sleep in another. A layover tour is
 * not a transfer and stays.
 */
export function airportBeforeRoad(rows: readonly RoadRow[]): string[] {
  const leaves = new Set(rows.filter(r => ON_BY_ROAD.has(String(r.service_type ?? '')) && from(r)).map(from))
  if (leaves.size === 0) return []
  return rows
    .filter(r => r.service_type === 'airport_transfer' && leaves.has(from(r)) && !isLayoverRoute(r))
    .map(r => r.id)
}
