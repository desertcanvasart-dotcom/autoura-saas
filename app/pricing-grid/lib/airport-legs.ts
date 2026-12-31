// ============================================
// The trip's airport pick-up and drop-off, priced on its days
// ============================================
// The pick-up belongs to the first day and the drop-off to the last (both to
// the one day of a day tour). The car is chosen by fixed rules, not by the AI:
//
//   · a day with a day tour in the city takes the agency's full-day card with
//     the airport at one end ("AIRPORT-FULL DAY"), in place of the day tour
//     and the transfer (owner, 2026-12-08); with the airport at both ends,
//     the card for that;
//   · any other day, or no such card in that city: plain airport transfers.
//
// A leg taken away goes the same way back: the card becomes a day tour again,
// so the day keeps its car. Whatever no rate answers is said. A day with a
// flight is left to its own transfers. Pure: the page and the tests share it.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import type { AllRates, GridDay, RateOption, SelectedItem } from '../types'
import type { AirportChoice } from '@/lib/package-types'
import { airportRoute, type AirportRoute, type AirportRouteKind } from '@/lib/rates/airport-route'
import { airportTransfer } from '@/lib/day-blocks/grid-apply'
import { optionItems } from './option-item'
import { isNoVehicle, routeCards } from '@/lib/pricing/route-vehicles'
import { onePerRoute } from './option-filters'

type Routes = Pick<AllRates, 'route'>
type Cards = ReturnType<typeof routeCards<RateOption>>
type Located = RateOption & { origin_city?: string | null }

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase()
const cityOf = (o: RateOption) => norm((o as Located).origin_city ?? o.city)
const optionsById = (rates: Routes): Cards => routeCards(rates.route)

/** An item's name without its vehicle and its kind: "Sedan (1-2 pax) — AIRPORT-HOTEL · Airport Transfer". */
const bareName = (name: string) => name.replace(/^.*? — /, '').replace(/ · .*$/, '')

function routeOfItem(item: SelectedItem, byId: Cards): AirportRoute | null {
  const opt = byId.get(item.rateId)
  return airportRoute(opt
    ? { service_type: opt.service_type, route_name: opt.route_name ?? bareName(opt.name) }
    : { service_type: item.serviceType, route_name: bareName(item.name) })
}

const transportOf = (day: GridDay) => day.slots.find(s => s.slotId === 'route')?.selectedItems ?? []
const hasFlight = (day: GridDay) => (day.slots.find(s => s.slotId === 'flights')?.selectedItems.length ?? 0) > 0

/** How many ends of the day are priced to or from an airport. */
export function airportLegs(day: GridDay, rates: Routes | null): number {
  const byId = rates ? optionsById(rates) : routeCards<RateOption>([])
  return transportOf(day).reduce((n, it) => n + (routeOfItem(it, byId)?.legs ?? 0), 0)
}

/** How many the trip's choice puts on this day. */
export function legsWanted(day: GridDay, days: GridDay[], airport: AirportChoice): number {
  return (airport.pickup && day.id === days[0]?.id ? 1 : 0) + (airport.dropoff && day.id === days[days.length - 1]?.id ? 1 : 0)
}

/**
 * The city's card of one kind, at the vehicle for the party. A card for one
 * area ("… (NEW CAIRO)") only when the request names that area; then the
 * default pick-up area, the starred one, the cheapest.
 */
function cardFor(rates: Routes, kind: AirportRouteKind | 'day_tour', city: string, pax: number, text: string): RateOption | null {
  const prefer = (list: RateOption[], test: (o: RateOption) => boolean) => {
    const some = list.filter(test)
    return some.length ? some : list
  }
  const nameOf = (o: RateOption) => o.route_name ?? bareName(o.name)
  const areaOf = (o: RateOption) => norm(nameOf(o).match(/\(([^)]*)\)\s*$/)?.[1])
  let pool = rates.route.filter(o => !o.on_request && cityOf(o) === norm(city) && (kind === 'day_tour'
    ? o.service_type === 'day_tour' && !airportRoute({ service_type: o.service_type, route_name: nameOf(o) })
      && (!norm((o as { destination_city?: string | null }).destination_city) || norm((o as { destination_city?: string | null }).destination_city) === norm(city))
    : airportRoute({ service_type: o.service_type, route_name: nameOf(o) })?.kind === kind))
  const said = norm(text)
  const inArea = pool.filter(o => areaOf(o) && said.includes(areaOf(o)))
  pool = inArea.length ? inArea : prefer(pool, o => !areaOf(o))
  pool = prefer(pool, o => o.default_area !== false)
  pool = prefer(pool, o => o.starred === true)
  const seats = (o: RateOption) => (isNoVehicle(o.id) ? 1 : 0)
  return onePerRoute(pool, pax).sort((a, b) => seats(a) - seats(b) || a.rateEur - b.rateEur)[0] ?? null
}

export interface LegsFitted { day: GridDay; note: string | null }

/** The day's transport with `wanted` airport ends; unchanged when it has them already in the right card. */
export function fitAirportLegs(day: GridDay, wanted: number, rates: Routes, pax: number, opts: { text?: string; airportCity?: string | null } = {}, { t }: Words = ENGLISH): LegsFitted {
  const byId = optionsById(rates)
  const items = transportOf(day)
  const kindOf = (it: SelectedItem) => routeOfItem(it, byId)?.kind ?? null
  const isCard = (it: SelectedItem) => kindOf(it) === 'full_day' || kindOf(it) === 'full_day_both'
  const isDayTour = (it: SelectedItem) => !kindOf(it) && (byId.get(it.rateId)?.service_type ?? it.serviceType) === 'day_tour'
  const card = items.find(isCard)
  const tour = items.find(isDayTour)
  const have = airportLegs(day, rates)
  const text = opts.text ?? ''
  const cityOfItem = (it: SelectedItem | undefined) => (it && byId.get(it.rateId) ? (byId.get(it.rateId) as Located).origin_city ?? byId.get(it.rateId)!.city : null)
  const tourCity = cityOfItem(card ?? tour) || day.city
  const airportCity = opts.airportCity || tourCity || day.city
  const done = (next: SelectedItem[], note: string | null): LegsFitted => ({
    day: { ...day, slots: day.slots.map(s => (s.slotId === 'route' ? { ...s, selectedItems: next } : s)) },
    note,
  })
  const routeName = (o: RateOption) => (o.route_name ?? bareName(o.name)).trim()
  const rest = (it: SelectedItem) => !isCard(it) && !isDayTour(it) && kindOf(it) !== 'transfer'

  // The day's own car and the airport in one card, where the agency has it.
  const sameCity = norm(airportCity) === norm(tourCity)
  if (wanted > 0 && (card || tour) && sameCity) {
    const need: AirportRouteKind = wanted > 1 ? 'full_day_both' : 'full_day'
    if (card && kindOf(card) === need && !tour && have === wanted) return { day, note: null }
    const opt = cardFor(rates, need, tourCity, pax, text)
    if (opt) {
      return done([...optionItems('route', opt), ...items.filter(rest)],
        wanted > 1
          ? t('Day {day}: the car is priced with "{name}", the whole day with the airport at both ends, in place of a day tour and transfers.', { day: day.dayNumber, name: routeName(opt) })
          : t('Day {day}: the car is priced with "{name}", the whole day with the airport at one end, in place of a day tour and a transfer.', { day: day.dayNumber, name: routeName(opt) }))
    }
  }
  if (have === wanted) return { day, note: null }

  // Otherwise the day's car on its own, and the transfers beside it.
  let next = [...items]
  let legs = have
  let note: string | null = null
  if (card && legs > wanted) {
    const plain = cardFor(rates, 'day_tour', tourCity, pax, text)
    if (!plain) return { day, note: t('Day {day}: "{name}" includes the airport, and no day tour is saved in {city} to take its place. Pick the car by hand.', { day: day.dayNumber, name: bareName(card.name).trim(), city: tourCity || t('that city') }) }
    next = tour ? next.filter(it => it !== card) : next.map(it => (it === card ? optionItems('route', plain)[0] : it))
    legs -= routeOfItem(card, byId)!.legs
    note = t('Day {day}: the car is priced as a day tour, without the airport.', { day: day.dayNumber })
  }
  for (let i = next.length - 1; i >= 0 && legs > wanted; i--) {
    const r = routeOfItem(next[i], byId)
    if (r?.kind !== 'transfer') continue
    next.splice(i, 1)
    legs -= r.legs
  }
  if (legs < wanted) {
    const transfer = airportTransfer(rates, pax, airportCity)
    const r = transfer && airportRoute({ service_type: transfer.service_type, route_name: transfer.route_name ?? bareName(transfer.name) })
    if (!transfer || r?.kind !== 'transfer') {
      return done(next, t('Day {day}: no airport transfer is saved in {city}, so it is not priced. Pick it by hand.', { day: day.dayNumber, city: airportCity || t('that city') }))
    }
    while (legs < wanted) { next.push(...optionItems('route', transfer)); legs += r.legs }
    note ??= t('Day {day}: "{name}" was added for the airport.', { day: day.dayNumber, name: routeName(transfer) })
  }
  return done(next, note)
}

/**
 * The trip's days with the airport as chosen: the first and the last day take
 * their ends, marked on the day (airportArrival / airportDeparture). `only`
 * limits it to the ends that were asked for or changed.
 */
export function fitTripAirport(
  days: GridDay[],
  airport: AirportChoice,
  rates: Routes,
  pax: number,
  opts: { text?: string; pickupCity?: string | null; dropoffCity?: string | null; only?: AirportChoice } = {},
  words: Words = ENGLISH,
): { days: GridDay[]; notes: string[] } {
  const only = opts.only ?? { pickup: true, dropoff: true }
  const notes: string[] = []
  const last = days.length - 1
  const next = days.map((day, i) => {
    const touchesPickup = only.pickup && i === 0
    const touchesDropoff = only.dropoff && i === last
    if (!touchesPickup && !touchesDropoff) return day
    const marked: GridDay = {
      ...day,
      ...(touchesPickup ? { airportArrival: airport.pickup } : {}),
      ...(touchesDropoff ? { airportDeparture: airport.dropoff } : {}),
    }
    // A flight that day: its transfers belong to the flight as much as to the trip's ends.
    if (hasFlight(day)) return marked
    const fitted = fitAirportLegs(marked, legsWanted(day, days, airport), rates, pax, {
      text: opts.text,
      airportCity: (touchesDropoff && airport.dropoff ? opts.dropoffCity : null) ?? (touchesPickup && airport.pickup ? opts.pickupCity : null),
    }, words)
    if (fitted.note) notes.push(fitted.note)
    return fitted.day
  })
  return { days: next, notes }
}

/** A day whose car and airport transfer are priced apart, though the agency has one card for both. */
export function joinDayAndAirport(days: GridDay[], rates: Routes, pax: number, text = '', words: Words = ENGLISH): { days: GridDay[]; notes: string[] } {
  const byId = optionsById(rates)
  const notes: string[] = []
  const next = days.map(day => {
    const items = transportOf(day)
    const legs = airportLegs(day, rates)
    const tour = items.some(it => byId.get(it.rateId)?.service_type === 'day_tour' && !routeOfItem(it, byId))
    if (hasFlight(day) || !tour || legs < 1 || legs > 2) return day
    const cities = new Set(items.map(it => byId.get(it.rateId)).filter(o => !!o).map(o => cityOf(o!)))
    if (cities.size !== 1) return day
    const fitted = fitAirportLegs(day, legs, rates, pax, { text }, words)
    if (fitted.note) notes.push(fitted.note)
    return fitted.day
  })
  return { days: next, notes }
}

/** The ticked ends with nothing priced for them: "the airport drop-off on day 3". */
export function airportGaps(days: GridDay[], airport: AirportChoice, rates: Routes | null, { t }: Words = ENGLISH): string[] {
  if (days.length === 0) return []
  const first = days[0], last = days[days.length - 1]
  const gaps: string[] = []
  if (first.id === last.id) {
    const missing = legsWanted(first, days, airport) - airportLegs(first, rates)
    if (missing <= 0) return []
    if (!airport.pickup) return [t('the airport drop-off')]
    if (!airport.dropoff) return [t('the airport pick-up')]
    return [missing < 2 ? t('one of the airport pick-up and drop-off') : t('the airport pick-up and drop-off')]
  }
  if (airport.pickup && airportLegs(first, rates) < 1) gaps.push(t('the airport pick-up on day {day}', { day: first.dayNumber }))
  if (airport.dropoff && airportLegs(last, rates) < 1) gaps.push(t('the airport drop-off on day {day}', { day: last.dayNumber }))
  return gaps
}
