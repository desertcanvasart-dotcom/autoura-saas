// Road distance and driving time between two cities (docs/integrations/
// LOCATIONS.md, stage D). Three sources, best first:
//   1. the company's own number (road_times, migration 497);
//   2. the shared figure calculated from OpenStreetMap road data
//      (lib/constants/egypt-road-times.ts);
//   3. a rough estimate from the straight-line distance, marked as such.
// Pure: the road-times screen, the APIs and the tests share it.

import { resolveCityCoordinates } from '@/lib/constants/egypt-city-coordinates'
import { EGYPT_ROAD_TIMES } from '@/lib/constants/egypt-road-times'
import { distanceKm } from '@/lib/maps/zone-suggest'

export type RoadTimeSource = 'yours' | 'osm' | 'estimate'
export interface RoadTime { km: number; minutes: number; source: RoadTimeSource }

/** A city's name as the road table knows it ("rosetta" → "Rosetta"), or the name as typed. */
export function roadCityName(city: string): string {
  const c = resolveCityCoordinates(city)
  return c ? c.label : String(city ?? '').trim()
}

/** One order for a pair, lower-cased: Aswan–Luxor and Luxor–Aswan are one row. */
export function roadPair(a: string, b: string): [string, string] {
  const x = roadCityName(a).toLowerCase(), y = roadCityName(b).toLowerCase()
  return x < y ? [x, y] : [y, x]
}

export interface RoadTimeRow { city_a: string; city_b: string; km: number; minutes: number }

/**
 * Straight line × 1.3 for the road's bends, at 70 km/h. Only when nothing
 * better is known, and always shown as an estimate.
 */
export const ESTIMATE_ROAD_FACTOR = 1.3
export const ESTIMATE_KMH = 70

export function roadTime(a: string, b: string, yours: RoadTimeRow[] = []): RoadTime | null {
  const [x, y] = roadPair(a, b)
  if (!x || !y || x === y) return null
  const own = yours.find(r => r.city_a === x && r.city_b === y)
  if (own) return { km: Number(own.km), minutes: own.minutes, source: 'yours' }
  const shared = EGYPT_ROAD_TIMES[`${x}|${y}`]
  if (shared) return { km: shared[0], minutes: shared[1], source: 'osm' }
  const p = resolveCityCoordinates(a), q = resolveCityCoordinates(b)
  if (!p || !q) return null
  const km = Math.round(distanceKm(p, q) * ESTIMATE_ROAD_FACTOR)
  return { km, minutes: Math.round((km / ESTIMATE_KMH) * 60), source: 'estimate' }
}

/** 205 → "3h25"; 45 → "45 min". */
export function formatDriveTime(minutes: number): string {
  const m = Math.round(minutes)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60), r = m % 60
  return r === 0 ? `${h}h` : `${h}h${String(r).padStart(2, '0')}`
}

/** Checks a company's own figure; "3:25", "3h25" and plain minutes are all accepted. */
export function parseRoadInput(body: Record<string, unknown>):
  | { ok: true; value: { city_a: string; city_b: string; km: number; minutes: number } }
  | { ok: false; error: string } {
  const a = String(body.from ?? '').trim(), b = String(body.to ?? '').trim()
  if (!a || !b) return { ok: false, error: 'Both cities are needed.' }
  const [city_a, city_b] = roadPair(a, b)
  if (city_a === city_b) return { ok: false, error: 'Pick two different cities.' }
  const km = Number(body.km)
  if (!Number.isFinite(km) || km <= 0 || km >= 5000) return { ok: false, error: 'Distance must be between 1 and 4,999 km.' }
  const minutes = parseMinutes(body.time)
  if (minutes === null || minutes <= 0 || minutes >= 6000) return { ok: false, error: 'Driving time must look like 3:25, 3h25 or 205 (minutes).' }
  return { ok: true, value: { city_a, city_b, km: Math.round(km * 10) / 10, minutes } }
}

export function parseMinutes(input: unknown): number | null {
  const s = String(input ?? '').trim().toLowerCase()
  if (/^\d+$/.test(s)) return Number(s)
  const m = s.match(/^(\d+)\s*(?:h|:|hours?)\s*(\d{1,2})?\s*(?:m|min|minutes?)?$/)
  if (!m) return null
  const mins = m[2] ? Number(m[2]) : 0
  if (mins >= 60) return null
  return Number(m[1]) * 60 + mins
}
