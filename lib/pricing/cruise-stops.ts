// ============================================
// Nile stops where the ship docks at the temple
// ============================================
// At Kom Ombo the ship moors in front of the temple and the party walks up;
// at Edfu the ride to the temple is the horse carriage, bought as an activity
// (Rates → Activities); at Esna the ship waits at the lock by the temple. So a
// sightseeing day spent aboard at one of these stops needs no vehicle
// (operator, 2026-12-05). This replaced the cruise transport packages, which
// were removed once city areas priced Luxor and Aswan's days on their own.
//
// A day ashore in these towns (a road trip from Luxor to Aswan with stops) is
// not covered here: its vehicle is the day's road move.

const DOCKSIDE = new Set(['edfu', 'komombo', 'esna'])

const placeKey = (city: string | null | undefined) => String(city ?? '').toLowerCase().replace(/[^a-z]/g, '')

/** The towns a day names: "Edfu / Kom Ombo" is two stops on one day. */
const places = (city: string | null | undefined) =>
  String(city ?? '').split(/[/,&+]|\sand\s|\s[-–—]\s/i).map(placeKey).filter(Boolean)

/** A night aboard at Edfu, Kom Ombo or Esna (or two of them): the sightseeing needs no vehicle. */
export function docksideCruiseStop(day: { city?: string | null; accommodation_type?: string | null }): boolean {
  const named = places(day.city)
  return day.accommodation_type === 'cruise' && named.length > 0 && named.every(p => DOCKSIDE.has(p))
}

/** Where a sailing ends and the party leaves the ship for good. */
const PORTS = new Set(['luxor', 'aswan'])

/** Luxor or Aswan: the morning the party leaves the ship, its sightseeing there is by road. */
export function cruisePort(city: string | null | undefined): boolean {
  return PORTS.has(placeKey(city))
}
