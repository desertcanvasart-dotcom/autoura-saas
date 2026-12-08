// ============================================
// A saved trip, read whole before the grid shows any of it
// ============================================
// The grid used to take the trip's details first and its days a second later.
// In between, and for good when the days could not be read, the page held the
// new trip's customer and number over the previous trip's days, and Save
// stored those (2026-12-08). Here it is both or nothing.

type Json = { success?: boolean; data?: unknown } | null

async function read(url: string, fetcher: typeof fetch): Promise<unknown> {
  const res = await fetcher(url)
  const json = (await res.json().catch(() => null)) as Json
  if (!res.ok || !json?.success || !json.data) throw new Error(`Could not read ${url} (${res.status})`)
  return json.data
}

/** The trip and its days; throws when either cannot be read. */
export async function fetchTrip<Trip, Day>(itineraryId: string, fetcher: typeof fetch = fetch): Promise<{ trip: Trip; days: Day[] }> {
  const [trip, days] = await Promise.all([
    read(`/api/itineraries/${itineraryId}`, fetcher),
    read(`/api/itineraries/${itineraryId}/days?language=en`, fetcher),
  ])
  if (!Array.isArray(days)) throw new Error('The days are not a list')
  return { trip: trip as Trip, days: days as Day[] }
}
