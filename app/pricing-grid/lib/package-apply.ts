// ============================================
// A package change applied to the days already on the grid
// ============================================
// The package only steered the parser: switching Land Package → Tours Only
// after a parse left every hotel and airport transfer in place, priced. This
// removes what the new package does not sell — hotels and hotel services,
// airport services and airport-transfer routes, overnight moves to another
// city for a one-base product — and says what it removed. Nothing is added:
// a leaner product never invents services.
//
// A full-day car with the airport in it ("AIRPORT-FULL DAY") is the day's car
// too, so it is not removed here: airport-legs.ts puts a day tour in its place.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { sellsCruise, type PackageTypeConfig } from '@/lib/package-types'
import { airportRoute } from '@/lib/rates/airport-route'
import type { GridDay } from '../types'

const plainName = (name: string) => name.replace(/^.*? — /, '').replace(/ · .*$/, '')
const OVERNIGHT_MOVE = new Set(['intercity_dropoff', 'intercity_overnight', 'intercity_transfer'])

export interface PackageApplyResult {
  days: GridDay[]
  removed: { hotels: number; airport: number; overnightMoves: number; cruises: number }
}

export function applyPackageToDays(days: GridDay[], pkg: PackageTypeConfig): PackageApplyResult {
  const removed = { hotels: 0, airport: 0, overnightMoves: 0, cruises: 0 }
  const next = days.map(day => {
    let changed = false
    // A flight between two cities keeps its transfers: they are part of the move.
    const noAirport = !pkg.includes.airportTransfers && !day.slots.some(s => s.slotId === 'flights' && s.selectedItems.length > 0)
    const slots = day.slots.map(slot => {
      const n = slot.selectedItems.length
      if (n === 0) return slot
      if (!pkg.includes.accommodation && (slot.slotId === 'accommodation' || slot.slotId === 'hotel_services')) {
        if (slot.slotId === 'accommodation') removed.hotels++
        changed = true
        return { ...slot, selectedItems: [] }
      }
      if (!sellsCruise(pkg) && slot.slotId === 'cruise') {
        removed.cruises++
        changed = true
        return { ...slot, selectedItems: [] }
      }
      if (noAirport && slot.slotId === 'airport_services') {
        removed.airport += n
        changed = true
        return { ...slot, selectedItems: [] }
      }
      if (slot.slotId === 'route') {
        const kept = slot.selectedItems.filter(item => {
          const type = String(item.serviceType ?? '')
          if (noAirport && airportRoute({ service_type: type, route_name: plainName(item.name) })?.kind === 'transfer') { removed.airport++; return false }
          if (!pkg.includes.overnightMoves && OVERNIGHT_MOVE.has(type)) { removed.overnightMoves++; return false }
          return true
        })
        if (kept.length !== n) {
          changed = true
          return { ...slot, selectedItems: kept }
        }
      }
      return slot
    })
    return changed ? { ...day, slots } : day
  })
  return { days: next, removed }
}

/** "3 hotel nights and 2 airport transfers" — or '' when nothing went. */
export function describeRemoved(r: PackageApplyResult['removed'], { t, tn }: Words = ENGLISH): string {
  const parts = [
    r.hotels ? tn(r.hotels, { one: '{count} hotel night', other: '{count} hotel nights' }) : '',
    r.cruises ? tn(r.cruises, { one: '{count} cruise night', other: '{count} cruise nights' }) : '',
    r.airport ? tn(r.airport, { one: '{count} airport service', other: '{count} airport services' }) : '',
    r.overnightMoves ? tn(r.overnightMoves, { one: '{count} overnight transfer to another city', other: '{count} overnight transfers to another city' }) : '',
  ].filter(Boolean)
  return parts.length <= 1 ? parts.join('') : t('{list} and {last}', { list: parts.slice(0, -1).join(', '), last: parts[parts.length - 1] })
}
