// The trip's route as map stops (docs/integrations/LOCATIONS.md, stage A).
// Pure: the trip page, the client's shared page and the tests share it.
//
// A city's position comes from the destination catalogue first (the cities a
// company picks from, migration 294), then from the fixed Egypt list in code.
// A city found in neither is reported as missing, never guessed.

import { resolveCityCoordinates } from '@/lib/constants/egypt-city-coordinates'

export interface LatLng { lat: number; lng: number }

/** A catalogue city as /api/destination-catalog and destination_cities give it. */
export interface MapCity { name: string; aliases?: string[] | null; lat: number | null; lng: number | null }

export interface MapDay {
  day_number: number
  title?: string | null
  city?: string | null
  overnight_city?: string | null
  date?: string | null
  is_cruise_day?: boolean | null
}

export interface RouteStop {
  place: string
  at: LatLng
  /** The days spent at or passing through this place, in order. */
  days: number[]
  cruise: boolean
}

export interface RouteSegment { points: [number, number][]; cruise: boolean }

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

const valid = (lat: unknown, lng: unknown): lat is number =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)
  && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

/** Finds a place's position: catalogue name or alias (exact, any case), then the fixed list. */
export function cityLocator(catalog: MapCity[] = []): (place: string) => LatLng | null {
  const byName = new Map<string, LatLng>()
  for (const c of catalog) {
    if (!valid(c.lat, c.lng)) continue
    const at = { lat: c.lat as number, lng: c.lng as number }
    for (const n of [c.name, ...(c.aliases ?? [])]) if (n && !byName.has(key(n))) byName.set(key(n), at)
  }
  return (place: string) => {
    if (!place?.trim()) return null
    const hit = byName.get(key(place))
    if (hit) return hit
    const fixed = resolveCityCoordinates(place)
    return fixed ? { lat: fixed.lat, lng: fixed.lng } : null
  }
}

/**
 * The places a trip goes through, in order: each day's city, then its
 * overnight city when that differs. The same place on consecutive days is one
 * stop. Places with no known position are returned in `missing`.
 */
export function routeStops(days: MapDay[], locate: (place: string) => LatLng | null): { stops: RouteStop[]; missing: string[] } {
  const stops: RouteStop[] = []
  const missing: string[] = []
  const ordered = [...days].sort((a, b) => a.day_number - b.day_number)
  for (const d of ordered) {
    const places = [d.city, d.overnight_city].map(p => (p ?? '').trim()).filter(Boolean)
    for (const place of places) {
      const at = locate(place)
      if (!at) {
        if (!missing.some(m => key(m) === key(place))) missing.push(place)
        continue
      }
      const last = stops[stops.length - 1]
      if (last && key(last.place) === key(place)) {
        if (!last.days.includes(d.day_number)) last.days.push(d.day_number)
        last.cruise = last.cruise || d.is_cruise_day === true
        continue
      }
      stops.push({ place, at, days: [d.day_number], cruise: d.is_cruise_day === true })
    }
  }
  return { stops, missing }
}

/** Lines between stops; a leg between two cruise stops is a cruise leg. Same-kind legs join. */
export function routeSegments(stops: RouteStop[]): RouteSegment[] {
  const segs: RouteSegment[] = []
  for (let i = 0; i + 1 < stops.length; i++) {
    const from = stops[i], to = stops[i + 1]
    const cruise = from.cruise && to.cruise
    const last = segs[segs.length - 1]
    if (last && last.cruise === cruise) last.points.push([to.at.lat, to.at.lng])
    else segs.push({ cruise, points: [[from.at.lat, from.at.lng], [to.at.lat, to.at.lng]] })
  }
  return segs
}

/** "Day 3" or "Days 2–4" (or "Days 1, 5" when not in a row). */
export function daysLabel(days: number[]): string {
  if (days.length === 1) return `Day ${days[0]}`
  const inARow = days.every((d, i) => i === 0 || d === days[i - 1] + 1)
  return inARow ? `Days ${days[0]}–${days[days.length - 1]}` : `Days ${days.join(', ')}`
}
