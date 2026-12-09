// ============================================
// A Pricing Grid day's sights, for itinerary_days.attractions
// ============================================
// The grid's save never wrote the day's sights: every day saved from the grid
// (43 of 43 for Travel2Egypt over 60 days, 2026-12-09) had an empty list, so
// the share page and the itinerary editor showed no places, and a sight with
// no ticket (Khan El Khalili, a photo stop) was lost everywhere. The sights
// are the sites the day pays entry to, then the stops the customer asked for
// on that day that are in the programme.
//
// Pure: the save supplies the day's ticket names and the request list.

import type { CheckedItem } from '@/lib/requests/checklist'

const MAX = 30

/** A ticket's name as a place: without its "(EU)" / "(adult)" detail. */
export function sightName(ticket: string): string {
  return ticket.replace(/^\[[^\]]*\]\s*/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+/g, ' ').trim()
}

/** The day's sights, in order, without repeats. */
export function gridDaySights(dayNumber: number, ticketNames: readonly string[], request: readonly CheckedItem[] = []): string[] {
  const stops = request
    .filter(i => i.kind === 'stop' && i.day === dayNumber && (i.status === 'priced' || i.status === 'included'))
    .map(i => i.label)
  const seen = new Set<string>()
  return [...ticketNames.map(sightName), ...stops.map(s => s.trim())]
    .filter(n => {
      const k = n.toLowerCase()
      if (!n || seen.has(k)) return false
      seen.add(k)
      return true
    })
    .slice(0, MAX)
}
