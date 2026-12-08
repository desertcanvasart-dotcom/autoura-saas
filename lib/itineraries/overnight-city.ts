// ============================================
// Where each night is spent — one rule for every path that builds days
// ============================================
// A day has two places: where it is SPENT (its city: the sightseeing) and
// where it ENDS (its overnight city: the bed). They differ on a day trip. A
// Cairo-based trip that spends Day 3 in Alexandria sleeps in Cairo — but the
// Pricing Grid saved the day's city as its overnight city, so the itinerary
// said "Overnight in Alexandria" while the night's hotel was Mena House in
// Cairo (live ITN-S-2026-8987).
//
// The rule, in order:
//   1. a departure day (no night)              → none;
//   2. a hotel or ship is booked that night    → where it is (the hotel's
//                                                city in Rates; "On board
//                                                <ship>" on a cruise);
//   3. a cruise day with no ship picked yet    → the day's city, where the
//                                                ship is;
//   4. a flight or train ticket that day       → where it lands ("Cairo to
//                                                Luxor"), or back at the stay
//                                                when it is there and back;
//   5. an intercity transfer or flight day     → the day's city (the
//                                                destination), or the next
//                                                day's when the day is filed
//                                                under the city it leaves;
//   6. any other night                         → where the night before was
//                                                ashore (a cruise resets it),
//                                                when the day can be a day
//                                                trip from there: not too far,
//                                                and the next day does not
//                                                carry on from the new place;
//   7. nothing before it (the first night)     → the day's city.
//
// Rules 3, 4 and the distance in 6 are what a trip with no hotels picked needs:
// without them every night after the last picked hotel stayed in Cairo, all
// the way up the Nile, and the trip showed a 26-hour drive.

import { roadTime } from '@/lib/maps/road-times'
import { ON_BOARD, nearby, type Ticket } from '@/lib/maps/travel'

export type Intercity = 'none' | 'road' | 'flight'

export interface OvernightDay {
  /** Where the day is spent. */
  city: string | null | undefined
  /** False on a departure day: the day does not end with a night. */
  overnight: boolean
  intercity?: Intercity | null
  /** The city of the hotel booked for the night, from Rates. */
  propertyCity?: string | null
  /** The ship, when the night is spent on board. */
  cruiseShip?: string | null
  /** A cruise day, whether or not its ship is picked. */
  cruise?: boolean
  /** The day's flight and train tickets. */
  tickets?: readonly Ticket[]
  title?: string | null
  description?: string | null
}

/** More than four hours each way is not a day trip (Abu Simbel from Aswan, 3h23, is one). */
export const DAY_TRIP_MINUTES = 240

const clean = (s: string | null | undefined) => String(s ?? '').trim() || null

/** Minutes by road; 0 in the same place, null when unknown. */
const minutesBetween = (a: string, b: string): number | null => nearby(a, b) ? 0 : roadTime(a, b)?.minutes ?? null

/** Where the day's tickets leave the party, starting from `base`; null when they don't say. */
function ticketNight(tickets: readonly Ticket[], base: string | null, city: string | null): string | null {
  const left = tickets.filter(t => t.from && t.to)
  if (left.length === 0) return null
  const flewFirst = !!base && left.some(t => nearby(t.from, base))
  const places = left.flatMap(t => [t.from, t.to])
  // Follow the tickets from where the party woke up, whatever order they are listed in.
  let at = base
  while (left.length > 0) {
    const i = Math.max(0, left.findIndex(t => nearby(t.from, at)))
    at = left.splice(i, 1)[0].to
  }
  if (base && nearby(at, base)) return base
  // Flew to Luxor, then on by road to a day in Aswan: the night is in Aswan.
  if (flewFirst && city && !places.some(p => nearby(p, city))) return city
  return at
}

/** "Road to Aswan", "Back to Cairo" in a title — not "Transfer to Cairo Airport". */
function titleGoesTo(title: string | null | undefined, city: string): boolean {
  return new RegExp(`\\b(road|drive|transfer|return|back)\\s+(back\\s+)?to\\s+${escapeRe(city)}\\b(?!\\s+(international\\s+)?airport)`, 'i').test(String(title ?? ''))
}

/** Whether a day away from the stay ends back there, when nothing booked says. */
function isDayTrip(day: OvernightDay, city: string, base: string, next: OvernightDay | undefined): boolean {
  if (nearby(city, base)) return true
  if (/\bday[- ]trip\b/i.test(String(day.title ?? '')) || dayReturnsTo([day.title, day.description], base)) return true
  const out = minutesBetween(base, city)
  if (out === null) return true
  if (out > DAY_TRIP_MINUTES) return false
  if (!next) return true
  // The next day drives back to the stay: the party was not there overnight.
  if (titleGoesTo(next.title, base)) return false
  const then = startOf(next)
  if (!then || nearby(then, base)) return true
  // It carries on from the new place (Luxor → Edfu → Aswan), not from the stay.
  const fromCity = minutesBetween(city, then), fromBase = minutesBetween(base, then)
  return fromCity === null || fromBase === null || fromCity >= fromBase * 0.7
}

/** Where a day starts, as far as its ticket or its city says. */
const startOf = (day: OvernightDay | undefined): string | null =>
  day ? clean(day.tickets?.find(t => t.from)?.from) ?? clean(day.city) : null

/** Each day's overnight city, in day order; null where the day has no night. */
export function resolveOvernightCities(days: readonly OvernightDay[]): (string | null)[] {
  const out: (string | null)[] = []
  let lastOnLand: string | null = null
  for (const [i, day] of days.entries()) {
    const city = clean(day.city)
    if (!day.overnight) {
      out.push(null)
      continue
    }
    const ship = clean(day.cruiseShip)
    if (ship) {
      out.push(`On board ${ship}`)
      // A cruise moves you: the night before it says nothing about the next
      // night ashore.
      lastOnLand = null
      continue
    }
    const property = clean(day.propertyCity)
    const tickets = day.tickets ?? []
    const base: string | null = lastOnLand
    const next = startOf(days[i + 1])
    let night: string | null
    if (property) night = property
    else if (day.cruise) night = city ?? base
    else if (tickets.length > 0) night = ticketNight(tickets, base, city) ?? city ?? base
    else if (day.intercity === 'road' || day.intercity === 'flight') {
      const leavesFromCity: boolean = !!city && !!base && nearby(city, base) && !!next && (minutesBetween(city, next) ?? 0) > 0
      night = (leavesFromCity ? next : city) ?? base
    } else if (!base || !city) night = base ?? city
    else night = isDayTrip(day, city, base, days[i + 1]) ? base : city
    out.push(night)
    if (night && !ON_BOARD.test(night)) lastOnLand = night
  }
  return out
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Whether a day's own words bring the traveller back to `city` ("Return to
 * Cairo for overnight", "Drive back to Cairo") — a day trip, not a move.
 */
export function dayReturnsTo(texts: ReadonlyArray<string | null | undefined>, city: string | null | undefined): boolean {
  const c = String(city ?? '').trim().toLowerCase()
  if (!c) return false
  const text = texts.map(t => String(t ?? '')).join(' \n ').toLowerCase()
  return new RegExp(`\\b(return|returning|returns|back)\\b[^.\\n]{0,20}\\b${escapeRe(c)}\\b`).test(text)
}
