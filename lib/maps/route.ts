// The trip's route as map stops (docs/integrations/LOCATIONS.md, stage A).
// Pure: the trip page, the client's shared page and the tests share it.
//
// A city's position comes from the destination catalogue first (the cities a
// company picks from, migration 294), then from the fixed Egypt list in code.
// A city found in neither is reported as missing, never guessed.

import { resolveCityCoordinates } from '@/lib/constants/egypt-city-coordinates'
import { LONG_DRIVE_MINUTES } from './day-drives'
import { roadTime } from './road-times'
import { ON_BOARD, aboard, nileStop, type Ticket } from './travel'
import { distanceKm } from './zone-suggest'

export interface LatLng { lat: number; lng: number }

/** A catalogue city as /api/destination-catalog and destination_cities give it. */
export interface MapCity { name: string; aliases?: string[] | null; lat: number | null; lng: number | null }

export interface MapDay {
  day_number: number
  title?: string | null
  city?: string | null
  overnight_city?: string | null
  is_cruise_day?: boolean | null
  day_type?: string | null
  intercity?: string | null
  transport_type?: string | null
  /** The day's flight and train lines (dayTickets in ./travel). */
  tickets?: readonly Ticket[]
}

/** 'unset' = too far to drive in a day, and the trip has no ticket for it. */
export type TravelMode = 'road' | 'flight' | 'train' | 'cruise' | 'unset'

export interface RouteStop {
  place: string
  at: LatLng
  /** The days that are at or pass through this place, in order. */
  days: number[]
  /** Every day here is on the ship. */
  cruise: boolean
}

export interface RouteLeg { from: LatLng; to: LatLng; mode: TravelMode }

/** A hotel slept in or a site visited, at its own position. */
export interface MapPin extends LatLng { kind: 'hotel' | 'site'; name: string; days: number[] }

/** Closer than this is one stop on a map of the country: Cairo and Giza. */
const SAME_STOP_KM = 25
/** Where no road figure exists, a straight line longer than this is not assumed to be driven. */
const FAR_KM = 350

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

type Visit = { place: string; at: LatLng; by?: 'flight' | 'train' }

/**
 * The trip's route: each place once, with its days, and a leg for each way the
 * party goes between two of them. Places with no known position are returned
 * in `missing`; a ship is not a place, so a night on board is never one.
 */
export function tripRoute(days: readonly MapDay[], locate: (place: string) => LatLng | null): { stops: RouteStop[]; legs: RouteLeg[]; missing: string[] } {
  const stops: RouteStop[] = []
  const legs: RouteLeg[] = []
  const missing: string[] = []
  const same = (a: LatLng, b: LatLng) => distanceKm(a, b) <= SAME_STOP_KM

  let here: RouteStop | null = null
  let wokeAboard = false
  for (const day of [...days].sort((a, b) => a.day_number - b.day_number)) {
    const shipDay = aboard(day)
    const visit = (name: string | null | undefined, by?: 'flight' | 'train'): Visit | null => {
      const place = (name ?? '').trim()
      if (!place || ON_BOARD.test(place)) return null
      const at = locate(place)
      if (!at && !missing.some(m => key(m) === key(place))) missing.push(place)
      return at ? { place, at, ...(by ? { by } : {}) } : null
    }

    const city = visit(day.city)
    const night = visit(day.overnight_city)
    const rides = (day.tickets ?? []).filter(t => t.from && t.to && locate(t.from) && locate(t.to))
    const flown = rides.flatMap(t => [visit(t.from), visit(t.to, t.mode)])
    // The day's city comes before its flight when the flight leaves from it,
    // or when it is on the way to the airport; otherwise after landing.
    const first = flown[0]
    const cityFirst: boolean = !!city && !!first && (same(city.at, first.at)
      || (!flown.some(f => f && same(f.at, city.at)) && !!here && !same(here.at, first.at)))
    const path: Visit[] = (cityFirst ? [city, ...flown, night] : [...flown, city, night]).filter((v): v is Visit => !!v)

    // A flight or train the day names without its route is its longest leg.
    const moving = String(day.transport_type ?? '').toLowerCase()
    const loose = rides.length > 0 ? null
      : day.tickets?.[0]?.mode
        ?? (day.intercity === 'flight' || moving === 'flight' ? 'flight' : /^(train|sleeping_train)$/.test(moving) ? 'train' : null)
    if (loose) {
      let at: LatLng | undefined = here?.at
      let longest: Visit | null = null, km = SAME_STOP_KM
      for (const v of path) {
        const d = at ? distanceKm(at, v.at) : 0
        if (d > km) { km = d; longest = v }
        at = v.at
      }
      if (longest) longest.by = loose
    }

    let sailed = false
    for (const v of path) {
      let stop: RouteStop | undefined = stops.find(s => same(s.at, v.at))
      if (!stop) { stop = { place: v.place, at: v.at, days: [], cruise: true }; stops.push(stop) }
      if (!stop.days.includes(day.day_number)) stop.days.push(day.day_number)
      if (!shipDay) stop.cruise = false
      if (here && here !== stop) {
        const from: RouteStop = here
        // The ship sails by day, or through the night before the party lands.
        const ship = !v.by && nileStop(from.place) && nileStop(stop.place) && (shipDay || (wokeAboard && !sailed))
        const mode: TravelMode = v.by ?? (ship ? 'cruise' : drivable(from, stop, day) ? 'road' : 'unset')
        if (ship) sailed = true
        // There and back the same way is one line.
        const drawn = legs.some(l => l.mode === mode && ((l.from === from.at && l.to === stop!.at) || (l.from === stop!.at && l.to === from.at)))
        if (!drawn) legs.push({ from: from.at, to: stop.at, mode })
      }
      here = stop
    }
    wokeAboard = shipDay
  }
  return { stops, legs, missing }
}

function drivable(from: RouteStop, to: RouteStop, day: MapDay): boolean {
  if (day.intercity === 'road') return true
  const road = roadTime(from.place, to.place)
  return road ? road.minutes <= LONG_DRIVE_MINUTES : distanceKm(from.at, to.at) <= FAR_KM
}

/** "Day 3" or "Days 2–4" (or "Days 1, 5" when not in a row). */
export function daysLabel(days: number[]): string {
  if (days.length === 1) return `Day ${days[0]}`
  const inARow = days.every((d, i) => i === 0 || d === days[i - 1] + 1)
  return inARow ? `Days ${days[0]}–${days[days.length - 1]}` : `Days ${days.join(', ')}`
}
