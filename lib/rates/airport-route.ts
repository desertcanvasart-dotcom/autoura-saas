// ============================================
// What an airport route covers
// ============================================
// An agency prices three kinds of car that touch an airport:
//
//   · a transfer      — "Airport ↔ Hotel": one way, nothing else;
//   · a full day      — "AIRPORT-FULL DAY": the whole day's car, with the
//                       airport at ONE end of it. The right price for a day
//                       tour that starts or ends there (owner, 2026-12-08),
//                       not a day tour plus a transfer;
//   · a full day, both ends — "AIRPORT-FULL-DAY-AIRPORT": a layover tour.
//
// Agencies save all three as "airport transfer" or under types of their own,
// so they are told apart by the type where it says, else by the name.

import { isLayoverRoute } from './layover-route'

export type AirportRouteKind = 'transfer' | 'full_day' | 'full_day_both'

export interface AirportRoute {
  kind: AirportRouteKind
  /** How many ends of the day it takes to or from the airport. */
  legs: 1 | 2
}

const airports = (name: string) => (name.match(/airport/gi) ?? []).length

export function airportRoute(r: { service_type?: string | null; route_name?: string | null }): AirportRoute | null {
  const type = String(r.service_type ?? '')
  const name = String(r.route_name ?? '')
  if (type === 'airport_full_day') return { kind: 'full_day', legs: 1 }
  if (type === 'airport_full_day_airport') return { kind: 'full_day_both', legs: 2 }
  const tours = isLayoverRoute({ route_name: name })
  if (type !== 'airport_transfer' && !(tours && airports(name) > 0)) return null
  const bothEnds = airports(name) > 1
  if (!tours) return { kind: 'transfer', legs: bothEnds ? 2 : 1 }
  if (bothEnds || /\b(layover|transit|stopover)\b/i.test(name)) return { kind: 'full_day_both', legs: 2 }
  // Half a day is not the day's car.
  return /\bfull[\s-]?day\b/i.test(name) ? { kind: 'full_day', legs: 1 } : { kind: 'transfer', legs: 1 }
}
