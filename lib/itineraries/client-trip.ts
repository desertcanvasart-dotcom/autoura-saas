// ============================================
// The trip as the customer reads it (server)
// ============================================
// One place turns the stored trip into what the share page prints, so the
// sentences staff approve (lib/itineraries/language.ts) are the page's own.

import { customerOvernight, hideNamesInClientItinerary, type PinnedServiceLike, type PropertyNameRule } from '@/lib/customer-page/property-names'
import { toClientItinerary, type ClientItinerary } from '@/lib/itinerary-share'
import { dayDrives, documentDriveLine, ticketLine, type DriveDay } from '@/lib/maps/day-drives'
import type { RoadTimeRow } from '@/lib/maps/road-times'

type Row = Record<string, unknown>

export function clientTrip(o: {
  /** With total_cost as the customer may see it (null = withheld). */
  itinerary: Row
  days: Row[]
  /** The night's lines: accommodation, hotel, cruise. */
  stayLines: Array<PinnedServiceLike & { itinerary_day_id: string }>
  ticketLines: Array<{ itinerary_day_id: string; service_type: string | null }>
  roadRows: RoadTimeRow[]
  nameRule: PropertyNameRule
}): ClientItinerary {
  const ticketDays = new Set(o.ticketLines.filter(r => ticketLine(r.service_type)).map(r => r.itinerary_day_id))
  const roadLines = new Map<number, string>()
  const driveDays = o.days.map(d => ({ ...d, ticket: ticketDays.has(d.id as string) })) as unknown as DriveDay[]
  for (const drive of dayDrives(driveDays, o.roadRows)) {
    const line = documentDriveLine(drive)
    if (line) roadLines.set(drive.day_number, line)
  }
  // The property name is resolved HERE, from lines that stay in this function:
  // only the name is handed to the projection.
  return hideNamesInClientItinerary(toClientItinerary(o.itinerary, o.days.map(d => ({
    ...d,
    overnight_property: customerOvernight(o.stayLines.filter(l => l.itinerary_day_id === d.id), o.nameRule)?.name ?? null,
    road_line: roadLines.get(d.day_number as number) ?? null,
  }))), o.nameRule)
}
