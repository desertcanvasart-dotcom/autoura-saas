// ============================================
// How the party travels on a day — one answer for nights, drive times and the map
// ============================================
// A trip says how it moves in different places: a flight line ("Cairo to
// Luxor"), the day's type ("cruise"), its transfer type, the night ("On board
// CROWN III"), or only its title ("Sailing to Edfu"). Each screen used to read
// its own few of these, so a flight or the Nile cruise was drawn "By road".
// They are all read here. Pure.

import { EGYPT_CITY_COORDINATES, NILE_CRUISE_CITIES, resolveCityCoordinates } from '@/lib/constants/egypt-city-coordinates'
import { citiesFarApart } from '@/lib/pricing/day-trip'

export const ON_BOARD = /^on board\b/i

const clean = (s: string | null | undefined) => String(s ?? '').trim()

/** A flight or train the party has tickets for; from and to when its name says them. */
export interface Ticket { mode: 'flight' | 'train'; from: string | null; to: string | null }

export interface TicketLine { service_type?: string | null; service_name?: string | null }

/** A service line that moves the party by ticket: a flight, train or sleeper. */
export function ticketLine(serviceType: string | null | undefined): boolean {
  return /^(flights?|trains?|sleeping_train|sleeper(_train)?)$/i.test(clean(serviceType))
}

/** The known cities a text names, in the order it names them. */
function citiesIn(text: string): string[] {
  const lower = text.toLowerCase()
  return Object.keys(EGYPT_CITY_COORDINATES)
    .map(name => ({ name, at: lower.search(new RegExp(`\\b${name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`)) }))
    .filter(x => x.at >= 0)
    .sort((a, b) => a.at - b.at || b.name.length - a.name.length)
    .map(x => x.name)
}

/** "EgyptAir Cairo→Luxor (economy)" or "Cairo to Luxor" → where it leaves and lands. */
export function ticketRoute(name: string | null | undefined): { from: string | null; to: string | null } {
  const text = clean(name).replace(/\([^)]*\)/g, ' ').trim()
  const m = text.match(/^(.+?)\s*(?:→|->|–|—|\s-\s|\bto\b)\s*(.+)$/i)
  if (!m) return { from: null, to: null }
  // An airline may stand before the first city, so the last city named is it.
  const left = citiesIn(m[1])
  return { from: left[left.length - 1] ?? clean(m[1]), to: citiesIn(m[2])[0] ?? clean(m[2]) }
}

/** The day's tickets, from its service lines. */
export function dayTickets(lines: readonly TicketLine[]): Ticket[] {
  return lines.filter(l => ticketLine(l.service_type)).map(l => ({
    mode: /^flights?$/i.test(clean(l.service_type)) ? 'flight' : 'train',
    ...ticketRoute(l.service_name),
  }))
}

/** Two names for one place: the same name, or known cities a short drive apart (Cairo and Giza). */
export function nearby(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = clean(a), y = clean(b)
  if (!x || !y) return false
  if (x.toLowerCase() === y.toLowerCase()) return true
  return !!resolveCityCoordinates(x) && !!resolveCityCoordinates(y) && !citiesFarApart(x, y)
}

/** A town the Nile ships sail between. */
export function nileStop(city: string | null | undefined): boolean {
  return NILE_CRUISE_CITIES.some(c => c.toLowerCase() === clean(city).toLowerCase())
}

export interface AboardDay {
  city?: string | null
  overnight_city?: string | null
  is_cruise_day?: boolean | null
  day_type?: string | null
  title?: string | null
}

/**
 * Whether the party is on the ship that day: the day's type or its night says
 * so, or its title does in a town the ships stop at ("Aswan Sightseeing -
 * Cruise"). A day that boards or leaves the ship is not told by its title:
 * the party may have driven there.
 */
export function aboard(day: AboardDay): boolean {
  if (day.is_cruise_day === true || day.day_type === 'cruise' || ON_BOARD.test(clean(day.overnight_city))) return true
  const title = clean(day.title)
  return nileStop(day.city) && /\b(cruise|cruising|sail|sailing)\b/i.test(title) && !/embark|felucca|dinner cruise/i.test(title)
}
