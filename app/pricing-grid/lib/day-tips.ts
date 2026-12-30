// ============================================
// The tips a grid day is charged
// ============================================
// Each tip in Rates → Tipping says who it is for, the occasion and the city.
// The grid read none of them: the AI guessed a trip's tips without being told
// their city, a day block added none, and the list offered a tip only when its
// NAME matched a few words — so an arrival day got no airport driver tip and
// the list said "No options" (operator, 2026-12-15).
//
// Here the grid's days go through the tour calculator's own rule
// (lib/pricing/tipping): a tip is charged when its occasion happens, counted
// by its unit, the day's own city first. A day changed later moves only the
// tips the change brings or takes away, so a tip added or removed by hand stays.
//
// Pure: the page and the tests share it.

import { routeCards, vehicleCount } from '@/lib/pricing/route-vehicles'
import type { AllRates, GridDay, RateOption, SelectedItem } from '../types'
import { DAY_TYPE_DEFAULTS, DEFAULT_DAY_TYPE } from '../types'
import { tipLinesForTour, whyTipRowIsNotPriced, type DayOccasions, type TipLine, type TippingRow } from '@/lib/pricing/tipping'
import { isAboard } from './cruise-day-car'

type TipRates = Pick<AllRates, 'tipping' | 'route'> & Partial<Pick<AllRates, 'guide'>>
type RouteOption = RateOption & { origin_city?: string | null; cars?: number }

/** How many airport runs a car does: a day car may meet a flight, and drop at one too. */
const AIRPORT_RUNS: Record<string, number> = { airport_transfer: 1, airport_full_day: 1, airport_full_day_airport: 2 }
/** Moves that are a transfer and not a day out. */
const TRANSFERS = new Set(['city_transfer', 'transfer_within_city', 'intercity_dropoff', 'intercity_transfer'])

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()
const picked = (day: GridDay, slotId: string) => day.slots.find(s => s.slotId === slotId)?.selectedItems ?? []

const tipRow = (o: RateOption): TippingRow => ({
  id: o.id, role_type: o.tip_role, context: o.tip_context, rate_unit: o.tip_unit, rate_eur: o.rateEur, city: o.city, guide_language: o.tip_language,
})

/** A tip's city for a place: Giza is served from Cairo unless it has tips of its own. */
const tipCity = (city: string | null | undefined, tips: readonly RateOption[]) =>
  norm(city) === 'giza' && !tips.some(t => norm(t.city) === 'giza') ? 'Cairo' : city ?? null

/** The language a guide's price is sold in: its own, or the trip's when one
 *  price covers several languages and the trip's is among them. */
function guideLanguage(guide: RateOption | undefined, trip: string | null | undefined): string[] {
  const all = (guide?.languages?.length ? guide.languages : [guide?.language]).filter((l): l is string => !!norm(l))
  if (all.length < 2) return all
  const asked = all.find(l => norm(l) === norm(trip))
  return [asked ?? all[0]]
}

/** The tips each day is charged, as grid items, by the day's id. */
export function tipsForDays(days: readonly GridDay[], rates: TipRates, tripLanguage?: string | null): Map<string, SelectedItem[]> {
  const out = new Map<string, SelectedItem[]>(days.map(d => [d.id, []]))
  // A tip for each traveller has no place in a group service: the operator adds it.
  const tips = rates.tipping.filter(t => norm(t.tip_unit) !== 'per_person')
  if (tips.length === 0) return out
  const byId = new Map(tips.map(t => [t.id, t]))
  const routes = routeCards(rates.route as RouteOption[])
  const rows = tips.map(tipRow)
  const guides = new Map((rates.guide ?? []).map(g => [g.id, g]))

  // An airport run or a move is tipped in the city it starts from: a flight
  // from Cairo to Luxor has a driver in each.
  const elsewhere: DayOccasions[] = []
  const carried = new Set<string>()
  const occasions = days.map((day, i): DayOccasions => {
    const here = tipCity(day.city, tips)
    const cars = picked(day, 'route').map(item => {
      const route = routes.get(item.rateId)
      const type = route?.service_type ?? item.serviceType ?? ''
      return { type, city: tipCity(route?.origin_city ?? route?.city ?? day.city, tips), vehicles: route?.cars ?? vehicleCount(item.rateId).count }
    })
    const byCity = new Map<string, { city: string | null; airport: number; transfers: number }>()
    for (const car of cars) {
      const airport = AIRPORT_RUNS[car.type] ?? 0
      const transfers = airport || (TRANSFERS.has(car.type) ? 1 : 0)
      if (!transfers) continue
      const at = byCity.get(norm(car.city)) ?? { city: car.city, airport: 0, transfers: 0 }
      byCity.set(norm(car.city), { ...at, airport: at.airport + airport, transfers: at.transfers + transfers })
    }
    if (cars.some(c => AIRPORT_RUNS[c.type])) carried.add(day.id)
    // The most cars at once in a city: two vans have two drivers all day.
    const vehiclesIn = (city: string) => Math.max(1, ...cars.filter(c => norm(c.city) === city).map(c => c.vehicles))
    const atHome = byCity.get(norm(here))
    for (const [key, at] of byCity) {
      if (key === norm(here)) continue
      elsewhere.push({ day: i, city: at.city, sightseeing: null, restaurantMeals: 0, transfers: at.transfers, airportServices: at.airport, hotelServices: 0, night: null, vehicles: vehiclesIn(key) })
    }
    const sightsees = picked(day, 'guide').length + picked(day, 'entrance_fees').length > 0
    const half = cars.some(c => c.type === 'half_day') && !cars.some(c => /day_tour|full_day|day_trip/.test(c.type))
    const hotelServices = picked(day, 'hotel_services').filter(s => s.serviceType !== 'room_supplement').length
    return {
      day: i,
      city: here,
      sightseeing: sightsees ? (half ? 'half' : 'full') : null,
      restaurantMeals: picked(day, 'meals').length,
      transfers: atHome?.transfers ?? 0,
      // Met at the airport with no car of ours: still an airport service.
      airportServices: atHome?.airport || (carried.has(day.id) ? 0 : picked(day, 'airport_services').length),
      hotelServices,
      vehicles: vehiclesIn(norm(here)),
      night: isAboard(day) ? 'cruise' : picked(day, 'accommodation').length || hotelServices ? 'hotel' : null,
      guideLanguages: picked(day, 'guide').flatMap(g => guideLanguage(guides.get(g.rateId), tripLanguage)),
    }
  })

  const sleeps = (day: GridDay) => day.overnight ?? DAY_TYPE_DEFAULTS[day.dayType ?? DEFAULT_DAY_TYPE].overnight
  const charged = (line: TipLine, day: GridDay) => {
    const context = norm(line.context)
    // No car of ours at the airport, so no driver there to tip.
    if (context === 'airport' && norm(line.role) === 'driver' && !carried.has(day.id)) return false
    return !(line.unit === 'per_night' && !sleeps(day))
  }
  for (const line of [...tipLinesForTour(rows, occasions).lines, ...tipLinesForTour(rows, elsewhere).lines]) {
    const day = days[line.day]
    const tip = byId.get(line.rowId ?? '')
    if (!day || !tip || !charged(line, day)) continue
    for (let n = 0; n < line.quantity; n++) {
      out.get(day.id)!.push({
        rateId: tip.id, name: tip.name, rateEur: tip.rateEur, rateNonEur: tip.rateNonEur,
        ...(tip.tip_role ? { tipRole: tip.tip_role } : {}),
      })
    }
  }
  return out
}

const withTips = (day: GridDay, items: SelectedItem[]): GridDay =>
  ({ ...day, slots: day.slots.map(s => (s.slotId === 'tipping' ? { ...s, selectedItems: items } : s)) })

/** A typed amount is the operator's own figure for the day's tips. */
const typed = (day: GridDay) => (day.slots.find(s => s.slotId === 'tipping')?.customAmount ?? 0) > 0

/**
 * A trip just read from text: its tips by the rule, in place of the reader's
 * guesses. A tip the rule cannot count (a felucca, an occasion the agency
 * added) stays as it was read.
 */
export function setTips(days: GridDay[], rates: TipRates | null, tripLanguage?: string | null): GridDay[] {
  if (!rates || rates.tipping.length === 0) return days
  const due = tipsForDays(days, rates, tripLanguage)
  const uncounted = new Set(rates.tipping.filter(t => whyTipRowIsNotPriced(tipRow(t)) || norm(t.tip_unit) === 'per_person').map(t => t.id))
  return days.map(day => typed(day) ? day
    : withTips(day, [...due.get(day.id)!, ...picked(day, 'tipping').filter(i => uncounted.has(i.rateId))]))
}

/** `items` without one of each of `gone`. */
function without(items: readonly SelectedItem[], gone: readonly SelectedItem[]): SelectedItem[] {
  const left = [...items]
  for (const g of gone) {
    const i = left.findIndex(x => x.rateId === g.rateId)
    if (i >= 0) left.splice(i, 1)
  }
  return left
}

/**
 * The days after a change, with the tips the change brought added and those it
 * took away removed. Everything else in the tips stays as the operator left it.
 */
export function followTips(before: readonly GridDay[], after: GridDay[], rates: TipRates | null, tripLanguage?: string | null, languageBefore = tripLanguage): GridDay[] {
  if (!rates || rates.tipping.length === 0) return after
  const was = tipsForDays(before, rates, languageBefore)
  const now = tipsForDays(after, rates, tripLanguage)
  return after.map(day => {
    const old = was.get(day.id) ?? [], due = now.get(day.id)!
    const added = without(due, old), gone = without(old, due)
    if (typed(day) || (added.length === 0 && gone.length === 0)) return day
    return withTips(day, [...without(picked(day, 'tipping'), gone), ...added])
  })
}

/** The tips a day's list offers: its cities' and those for any city. The list's own "All cities" reaches the rest. */
export function tipsHere(tips: readonly RateOption[], cities: ReadonlyArray<string | null | undefined>): RateOption[] {
  const here = new Set(cities.map(c => norm(tipCity(c, tips))).filter(Boolean))
  return tips.filter(t => !norm(t.city) || here.has(norm(t.city)))
}
