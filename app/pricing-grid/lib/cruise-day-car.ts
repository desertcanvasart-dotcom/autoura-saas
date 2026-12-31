// ============================================
// The car for a day aboard, in the Pricing Grid
// ============================================
// A Luxor or Aswan day on a Nile cruise sightsees by road from the ship. The
// grid's own fillers never gave it a car: the AI parse is told to leave
// transport off cruise days, and a cruise-day block added none. With the
// cruise transport packages gone (2026-12-05) the day showed no transport at
// all. Here the day takes the city route that names its sights, else the
// city's full day in town (lib/pricing/cruise-day-route — the engine's rule
// too). Edfu, Kom Ombo and Esna: none, the ship docks at the temple.
//
// Pure: the page, the block filler and the tests share it.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import type { AllRates, GridDay, RateOption, SelectedItem } from '../types'
import { pickCruiseDayRoute, type RoutePick } from '@/lib/pricing/cruise-day-route'
import { cruisePort, docksideCruiseStop } from '@/lib/pricing/cruise-stops'
import { vehicleForPax } from './option-filters'
import { routeCards } from '@/lib/pricing/route-vehicles'
import { optionItems } from './option-item'

type RouteOption = RateOption & { origin_city?: string | null; destination_city?: string | null }

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()
/** A fee's name without its trailing "(…)" detail. */
const base = (s: string) => s.replace(/\s*\([^)]*\)\s*$/, '').trim()

/** Is this grid day a night aboard? */
export function isAboard(day: GridDay): boolean {
  return day.dayType === 'cruise' || (day.slots.find(s => s.slotId === 'cruise')?.selectedItems.length ?? 0) > 0
}

/** The sights a day's entrance fees name. */
export function feeSights(day: GridDay, rates: AllRates): string[] {
  const picked = day.slots.find(s => s.slotId === 'entrance_fees')?.selectedItems ?? []
  return [...new Set(picked.map(i => base(rates.entrance_fees.find(o => o.id === i.rateId)?.name ?? i.name ?? '')).filter(Boolean))]
}

/** The car for a day aboard in `city` that sees `sights`, at the vehicle for `pax`. */
export function cruiseDayCar(city: string, sights: readonly string[], rates: AllRates, pax: number): { option: RateOption; pick: RoutePick } | null {
  if (!city || docksideCruiseStop({ city, accommodation_type: 'cruise' })) return null
  const routes = (rates.route as RouteOption[]).filter(o => o.route_name && !o.on_request)
  const pick = pickCruiseDayRoute(routes.map(o => ({
    name: o.route_name!, service_type: o.service_type, origin_city: o.origin_city ?? o.city,
    destination_city: o.destination_city, covers_sights: o.covers_sights, defaultArea: o.default_area !== false,
  })), city, sights)
  if (!pick) return null
  const tiers = routes.filter(o => o.route_name === pick.name && o.default_area !== false && norm(o.origin_city ?? o.city) === norm(city))
  if (tiers.length === 0) return null
  // One route may be priced by several companies: the first one's vehicles.
  const first = tiers[0].id.split('__')[0]
  return { option: vehicleForPax(tiers.filter(o => o.id.split('__')[0] === first), pax), pick }
}

/** The car's line, as a grid pick. */
export function carItems(option: RateOption): SelectedItem[] {
  return optionItems('route', option)
}

/** The day the party leaves the ship in Luxor or Aswan: last night aboard, not tonight. */
const leavesShip = (day: GridDay, previous: GridDay | undefined) =>
  !!previous && isAboard(previous) && !isAboard(day) && cruisePort(day.city)

/**
 * Days aboard with sightseeing and no transport of their own: each takes its
 * car. So does the day the party leaves the ship, beside its airport transfer
 * — only when it has entrance fees: a guide alone may be there for the
 * transfer. A day the operator already gave transport keeps it. Returns the days
 * and a note per day filled, for the operator to check.
 */
export function fillCruiseDayCars(days: GridDay[], rates: AllRates, pax: number, { t }: Words = ENGLISH): { days: GridDay[]; notes: string[] } {
  const notes: string[] = []
  const out = days.map((day, i) => {
    const leaving = leavesShip(day, days[i - 1])
    if (!isAboard(day) && !leaving) return day
    const route = day.slots.find(s => s.slotId === 'route')
    if (!route) return day
    const own = route.selectedItems
    const airportRun = (item: SelectedItem) =>
      (item.serviceType ?? routeCards(rates.route).get(item.rateId)?.service_type) === 'airport_transfer'
    if (leaving ? !own.every(airportRun) : own.length > 0) return day
    const sights = feeSights(day, rates)
    if (leaving && sights.length === 0) return day
    const hasGuide = (day.slots.find(s => s.slotId === 'guide')?.selectedItems.length ?? 0) > 0
    if (sights.length === 0 && !hasGuide) return day
    const car = cruiseDayCar(day.city, sights, rates, pax)
    if (!car) return day
    const at = { day: day.dayNumber, city: day.city, car: car.pick.name }
    notes.push((leaving ? t('Day {day}: car on leaving the ship in {city}: {car}', at) : t('Day {day}: car aboard in {city}: {car}', at)) +
      (car.pick.uncovered.length ? ` (${t('it does not name {list}', { list: car.pick.uncovered.join(', ') })})` : ''))
    return { ...day, slots: day.slots.map(s => (s.slotId === 'route' ? { ...s, selectedItems: [...carItems(car.option), ...own] } : s)) }
  })
  return { days: out, notes }
}
