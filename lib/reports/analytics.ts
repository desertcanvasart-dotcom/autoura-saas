// ============================================
// Reports > Analytics: what the page counts
// ============================================
// Pure. The route (app/api/analytics) reads and converts the money.

import { weekStartOf } from './reply-times'

const DAY = 864e5
export const CITIES_SHOWN = 6

/** A trip with a sale, in the reporting currency, and when it was booked. */
export interface BookedTrip { amount: number; bookedAt: string }

export interface AnalyticsSummary {
  booked: { total: number; trips: number; average: number; /** The same length of time just before; null when nothing was booked then. */ previous: number | null }
  /** Every week (Monday, UTC) of the period, oldest first; a week with no booking is 0. */
  weeks: Array<{ weekStart: string; amount: number; trips: number }>
  /** Trips started in the period that visit the city. */
  cities: Array<{ city: string; trips: number }>
  /** Sent and not answered, oldest first. */
  quotesWaiting: Array<{ id: string; name: string; startedAt: string }>
}

export function bookedPerWeek(trips: readonly BookedTrip[], from: Date, now: Date): AnalyticsSummary['weeks'] {
  const weeks = new Map<string, { amount: number; trips: number }>()
  const last = weekStartOf(now)
  for (let w = weekStartOf(from); w <= last; w = new Date(Date.parse(`${w}T00:00:00Z`) + 7 * DAY).toISOString().slice(0, 10)) weeks.set(w, { amount: 0, trips: 0 })
  for (const t of trips) {
    const week = weeks.get(weekStartOf(new Date(t.bookedAt)))
    if (week) { week.amount += t.amount; week.trips++ }
  }
  return [...weeks].map(([weekStart, w]) => ({ weekStart, ...w }))
}

/** How many trips visit each city, most first. "Edfu / Kom Ombo" is two cities; a city counts once a trip. */
export function citiesOf(days: ReadonlyArray<{ itinerary_id: string | null; city: string | null }>): AnalyticsSummary['cities'] {
  const trips = new Map<string, { name: string; ids: Set<string> }>()
  for (const d of days) {
    if (!d.itinerary_id) continue
    for (const name of (d.city ?? '').split('/').map(s => s.trim()).filter(Boolean)) {
      const key = name.toLowerCase()
      const c = trips.get(key) ?? { name, ids: new Set<string>() }
      c.ids.add(d.itinerary_id)
      trips.set(key, c)
    }
  }
  return [...trips.values()].map(c => ({ city: c.name, trips: c.ids.size }))
    .sort((a, b) => b.trips - a.trips || a.city.localeCompare(b.city)).slice(0, CITIES_SHOWN)
}

export function bookedTotals(trips: readonly BookedTrip[], count: number, previous: readonly BookedTrip[]): AnalyticsSummary['booked'] {
  const sum = (list: readonly BookedTrip[]) => list.reduce((n, t) => n + t.amount, 0)
  const total = sum(trips)
  return { total, trips: count, average: trips.length ? total / trips.length : 0, previous: sum(previous) || null }
}
