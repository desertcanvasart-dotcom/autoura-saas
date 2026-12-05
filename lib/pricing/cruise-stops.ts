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

/** A night aboard at Edfu, Kom Ombo or Esna: the sightseeing needs no vehicle. */
export function docksideCruiseStop(day: { city?: string | null; accommodation_type?: string | null }): boolean {
  return day.accommodation_type === 'cruise' && DOCKSIDE.has(placeKey(day.city))
}
