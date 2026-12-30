// ============================================
// Travellers added to a booking: does each day's vehicle still seat them?
// ============================================
// Approving more travellers extended the agreed price per person and left the
// trip's vehicle as it was: a car for 2 stayed the car for 4. Now each picked
// route is checked for the new number. One that still seats everyone keeps its
// agreed cost; one that does not is shown to staff with the vehicle that does
// and what it costs, and changes only when they say so.
//
// Only transport is looked at, and only the lines the Quote Builder saved: the
// other costs of a booking are never priced again here.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { RateOption } from '@/app/pricing-grid/types'
import { vehicleForPax } from '@/app/pricing-grid/lib/option-filters'
import { isNoVehicle, routeOptionFor, seatsOf } from '@/lib/pricing/route-vehicles'

export interface TransportLine { id: string; dayNumber: number; name: string; description: string | null; cost: number }

export interface VehicleChange {
  lineId: string
  dayNumber: number
  from: string
  oldCost: number
  /** The vehicle that seats them; null when no one vehicle does. */
  to: { rateId: string; name: string; cost: number } | null
}

const ROUTE_LINE = /^\[pricing-grid:route\].*\|rate_id:([^|\s]+__[^|\s]+)/

export const lineRouteOption = (description: string | null): string | null => description?.match(ROUTE_LINE)?.[1] ?? null

/** The lines whose vehicle does not seat `people`, with the one that does. */
export function vehicleChanges(lines: readonly TransportLine[], routeOptions: RateOption[], people: number): VehicleChange[] {
  const out: VehicleChange[] = []
  for (const line of lines) {
    const rateId = lineRouteOption(line.description)
    if (!rateId) continue
    const now = routeOptionFor(routeOptions, rateId)
    if (now && !isNoVehicle(rateId) && seatsOf(now) >= people) continue
    const route = rateId.split('__')[0]
    const tiers = routeOptions.filter(o => o.id.startsWith(`${route}__`))
    // The route is no longer in Rates: nothing to compare it with, so staff look.
    const pick = tiers.length > 0 ? vehicleForPax(tiers, people) : null
    out.push({
      lineId: line.id, dayNumber: line.dayNumber, from: line.name, oldCost: line.cost,
      to: pick && !isNoVehicle(pick.id) && pick.rateEur > 0 ? { rateId: pick.id, name: pick.name, cost: pick.rateEur } : null,
    })
  }
  return out.sort((a, b) => a.dayNumber - b.dayNumber)
}

/** The booked trip's transport lines, by day. A failed read throws: "every vehicle fits" is never a guess. */
export async function transportLinesOf(db: SupabaseClient, itineraryId: string): Promise<TransportLine[]> {
  const [days, lines] = await Promise.all([
    db.from('itinerary_days').select('id, day_number').eq('itinerary_id', itineraryId),
    db.from('itinerary_services').select('id, itinerary_day_id, service_name, description, total_cost').eq('itinerary_id', itineraryId),
  ])
  if (days.error || lines.error) throw new Error(`Could not read the trip's transport: ${(days.error ?? lines.error)!.message}`)
  const dayNumber = new Map((days.data ?? []).map(d => [d.id as string, Number(d.day_number)]))
  return (lines.data ?? [])
    .filter(l => lineRouteOption(l.description as string | null))
    .map(l => ({
      id: l.id as string, dayNumber: dayNumber.get(l.itinerary_day_id as string) ?? 0, name: (l.service_name as string) ?? 'Transport',
      description: l.description as string | null, cost: Number(l.total_cost) || 0,
    }))
}
