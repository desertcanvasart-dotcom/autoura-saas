// ============================================
// A day block, laid onto a Pricing Grid day
// ============================================
// "Insert block" in the Grid: the day takes the block's title, city,
// description and day type, and its services are picked from the agency's
// own rate lists — the same options the Grid's dropdowns offer — by fixed
// rules, never by guessing:
//
//   · entrance fees — each paid attraction, as the library already resolved
//                     it (aliases → fee name), matched to the fee option of
//                     that name, the block's city first;
//   · guide         — a guide rate in the block's city (an assistant or a
//                     spot guide only where a rate says so);
//   · meals         — lunch / dinner the block includes, at a restaurant in
//                     its city (a meal on the ship, at the camp or at the
//                     hotel is part of that night, not a meal line);
//   · transport     — a day tour in the city, or — when the day's hotel is
//                     in another city — the Intercity Day Trip there and
//                     back; a road drop-off from the city to the next; a
//                     flight between them, with the airport transfers at
//                     both ends; the airport transfer of an arrival or a
//                     departure. The vehicle fits the party.
//   · the night     — a departure has none, so its hotel and cruise go; a
//                     night the block includes (a camp) books no hotel. A
//                     hotel for a night in a new city is the operator's pick.
//
// Whatever no rate answers is listed for the operator, and that service is
// left as it was. Pure: the page and the tests share it.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import type { AllRates, GridDay, RateOption, SelectedItem, SlotValue, Intercity } from '@/app/pricing-grid/types'
import { DAY_TYPE_DEFAULTS } from '@/app/pricing-grid/types'
import { airportCodeForCity } from '@/lib/ai/staff-rate-resolution'
import { citiesFarApart as farApart } from '@/lib/pricing/day-trip'
import type { DayBlock } from './blocks'
import { blockLength } from './tour-form'
import { nearby } from '@/lib/maps/travel'
import { namesSight } from '@/lib/pricing/cruise-day-route'
import { chooseCardForSights } from '@/lib/pricing/transport-zone'
import { preferLanguage } from '@/app/pricing-grid/lib/guide-language'
import { coverDay, landPackageOptionId, sightCovered } from '@/lib/pricing/land-package'
import { cruisePort, docksideCruiseStop } from '@/lib/pricing/cruise-stops'
import { isLayoverRoute } from '@/lib/rates/layover-route'
import { cruiseDayCar, carItems } from '@/app/pricing-grid/lib/cruise-day-car'
import { vehicleForPax } from '@/app/pricing-grid/lib/option-filters'
import { isNoVehicle } from '@/lib/pricing/route-vehicles'

export interface GridBlock extends DayBlock {
  /** From /api/day-blocks: each paid attraction and the fee(s) it lands on. */
  attraction_checks?: { name: string; ok: boolean; fees?: string[] }[]
  /** From /api/day-blocks: dayOutFrom() of the block. The tour form reads it
   *  here: importing this module would put the city tables in the Tours page. */
  day_out_from?: string | null
}

export interface BlockApplied {
  day: GridDay
  /** What the block added, for the operator's summary. */
  filled: string[]
  /** What no rate answered: the operator picks it. */
  toPick: string[]
}

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()
const sameCity = (a: string | null | undefined, b: string | null | undefined) => !!norm(a) && norm(a) === norm(b)

function item(opt: RateOption): SelectedItem {
  return {
    rateId: opt.id,
    name: opt.name,
    rateEur: opt.rateEur,
    rateNonEur: opt.rateNonEur,
    serviceType: opt.service_type,
    pricingClass: opt.pricing_class,
    ...(opt.pricing_basis ? { pricingBasis: opt.pricing_basis, unitCapacity: opt.unit_capacity ?? null } : {}),
    ...(opt.tip_role ? { tipRole: opt.tip_role } : {}),
    ...(opt.child_discount_percent != null ? { childDiscountPercent: opt.child_discount_percent } : {}),
  }
}

/** The vehicle of a transport route that fits the party; none seats it: the
 *  route with no price, for staff to choose (lib/pricing/route-vehicles). */
const vehicleFor = (options: RateOption[], pax: number): RateOption | null => (options.length ? vehicleForPax(options, pax) : null)

type RouteOption = RateOption & { origin_city?: string | null; destination_city?: string | null }

/** One route (all its vehicle tiers), the first that matches. */
function route(rates: AllRates, pax: number, match: (o: RouteOption) => boolean): RateOption | null {
  const byRoute = new Map<string, RateOption[]>()
  for (const o of rates.route as RouteOption[]) {
    if (o.on_request || !match(o)) continue
    const key = o.id.split('__')[0]
    byRoute.set(key, [...(byRoute.get(key) ?? []), o])
  }
  const first = byRoute.values().next()
  return first.done ? null : vehicleFor(first.value, pax)
}

/**
 * The plain airport transfer in a city: from its default pickup area, the
 * starred route, else the cheapest for the party — the tour calculator's rule
 * (lib/pricing/transport-suppliers). The first one read was taken, so a Luxor
 * departure got "Airport ↔ El-Modira", one far hotel, at twice the price of
 * "Airport ↔ Hotel" (2026-12-07). Same price: the one that says "hotel".
 * Each preference yields when no route meets it.
 */
export function airportTransfer(rates: Pick<AllRates, 'route'>, pax: number, where: string | null | undefined): RateOption | null {
  const prefer = (list: RouteOption[], test: (o: RouteOption) => boolean) => {
    const some = list.filter(test)
    return some.length ? some : list
  }
  let pool = (rates.route as RouteOption[]).filter(o => !o.on_request && o.service_type === 'airport_transfer' && sameCity(o.origin_city ?? o.city, where))
  pool = prefer(pool, o => !isLayoverRoute({ route_name: o.route_name ?? o.name }))
  pool = prefer(pool, o => o.default_area !== false)
  pool = prefer(pool, o => o.starred === true)
  const byRoute = new Map<string, RateOption[]>()
  for (const o of pool) {
    const key = o.id.split('__')[0]
    byRoute.set(key, [...(byRoute.get(key) ?? []), o])
  }
  // A route with no vehicle for the party never wins on price.
  const seats = (o: RateOption) => isNoVehicle(o.id) ? 1 : 0
  const toHotel = (o: RateOption) => /hotel/i.test(o.route_name ?? o.name) ? 0 : 1
  return [...byRoute.values()].map(tiers => vehicleFor(tiers, pax)!)
    .sort((a, b) => seats(a) - seats(b) || a.rateEur - b.rateEur || toHotel(a) - toHotel(b))[0] ?? null
}

type SightseeingType = 'day_tour' | 'half_day'

/** Each in-city car of a kind that `near` accepts, once, at the vehicle for the party. */
function cityCars(rates: Pick<AllRates, 'route'>, pax: number, type: SightseeingType, near: (c: string | null | undefined) => boolean) {
  const byRoute = new Map<string, RouteOption[]>()
  for (const o of rates.route as RouteOption[]) {
    if (o.on_request || o.service_type !== type || !near(o.origin_city ?? o.city) || (norm(o.destination_city) && !near(o.destination_city))) continue
    const key = o.id.split('__')[0]
    byRoute.set(key, [...(byRoute.get(key) ?? []), o])
  }
  const cars = [...byRoute.values()].map(tiers => {
    const car = vehicleFor(tiers, pax)!
    return { car, route_name: car.route_name ?? car.name, base_rate_eur: car.rateEur, is_preferred: car.starred === true, covers_sights: car.covers_sights ?? [] }
  })
  // A route with no vehicle for the party has no price to win on.
  const priced = cars.filter(c => !isNoVehicle(c.car.id))
  return priced.length ? priced : cars
}
/** The cars from the city's usual pickup area, unless there are none. */
const usualArea = <T extends { car: RateOption }>(cards: T[]): T[] => {
  const usual = cards.filter(c => c.car.default_area !== false)
  return usual.length > 0 ? usual : cards
}

/**
 * The car whose "Sights covered" (Rates → Transportation) hold every sight of
 * the day, the fewest sights first. A car saved under the city next door
 * counts: "Day tour (Dahshur)" is filed under Giza and the day under Cairo.
 * null = no car names them all.
 */
export function carCoveringSights(rates: Pick<AllRates, 'route'>, pax: number, type: SightseeingType, city: string | null | undefined, sights: readonly string[]): RateOption | null {
  if (!norm(city) || sights.length === 0) return null
  for (const near of [(c: string | null | undefined) => sameCity(c, city), (c: string | null | undefined) => nearby(c, city)]) {
    const listing = usualArea(cityCars(rates, pax, type, near)).filter(c => c.covers_sights.length > 0)
    const choice = listing.length > 0 ? chooseCardForSights(listing, sights) : null
    if (choice?.kind === 'card') return choice.card.car
  }
  return null
}

/** A block's sights, by the names of the fees they are paid as — the names a car lists. */
const blockSights = (block: GridBlock) => block.attractions.flatMap(name => {
  const check = block.attraction_checks?.find(c => c.name === name)
  return check?.ok && check.fees?.length ? check.fees : [name]
})

/**
 * The car of a sightseeing block in its own city. The card the block names in
 * its transport line comes first ("half day Cairo, HOTEL-HALF-DAY"); then the
 * one that covers the day's sights; then a card of the city that lists no
 * sights. Full days took the first car of the city, whatever it covered: a
 * Dahshur–Saqqara–Memphis day was priced with the New Capital car while a car
 * listing those three sat in the rates (2026-12-15). null = none of them fits:
 * a car that lists other sights is never taken.
 */
function blockCar(rates: AllRates, pax: number, block: GridBlock, type: SightseeingType, city: string): RateOption | null {
  const cards = cityCars(rates, pax, type, c => sameCity(c, city))
  // The longest name wins: "Half Day Pyramids" also contains "Half Day".
  const line = ` ${words(block.transport)} `
  // "day tour Cairo, 8h" is the kind of day, not the name of a car called "Day tour".
  const named = cards.filter(c => !['', 'day tour', 'full day'].includes(words(c.route_name)) && line.includes(` ${words(c.route_name)} `))
    .sort((a, b) => words(b.route_name).length - words(a.route_name).length)[0]
  if (named) return named.car
  const sights = blockSights(block)
  const covering = carCoveringSights(rates, pax, type, city, sights)
  if (covering) return covering
  // Cards that list nothing go by their name: a "West Bank" car is for a day
  // wholly on the West Bank, not for one that also sees Karnak.
  const plain = usualArea(cards).filter(c => c.covers_sights.length === 0)
  const naming = plain.filter(c => sights.length > 0 && sights.every(s => namesSight(c.route_name, s, city)))
  const general = plain.filter(c => !/west bank/i.test(c.route_name))
  const pool = naming.length > 0 ? naming : general
  const choice = pool.length > 0 ? chooseCardForSights(pool, sights) : null
  return choice?.kind === 'card' ? choice.card.car : null
}

/** A road move to another city with the night there. */
const ROAD_MOVE = new Set(['intercity_dropoff', 'intercity_transfer'])

/** Where the party sleeps tonight: the city of the hotel the day already has. */
function hotelCity(day: GridDay, rates: AllRates): string | null {
  const hotel = day.slots.find(s => s.slotId === 'accommodation')?.selectedItems[0]
  if (!hotel) return null
  return rates.accommodation.find(o => o.id === hotel.rateId)?.city ?? null
}

/** The words of a city name, for finding it in a route's name ("Hotel → Abu Simbel → Hotel"). */
const words = (s: string | null | undefined) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim()
/**
 * The jeeps a block's transport line asks for by the vehicle's name ("4x4
 * Siwa day tour"), one per part of the line, in the block's city: the route it
 * also names, else the cheapest. `only`: no part of the line is another car.
 */
export function askedJeeps(rates: Pick<AllRates, 'route'>, pax: number, transport: string | null | undefined, city: string | null | undefined): { cars: RateOption[]; only: boolean } {
  const parts = String(transport ?? '').split(';').map(words).filter(Boolean)
  const byRoute = new Map<string, RouteOption[]>()
  for (const o of rates.route as RouteOption[]) {
    if (!o.on_request || !(sameCity(o.origin_city ?? o.city, city) || sameCity(o.destination_city, city))) continue
    const key = o.id.split('__')[0]
    byRoute.set(key, [...(byRoute.get(key) ?? []), o])
  }
  const jeeps = [...byRoute.values()].map(tiers => vehicleFor(tiers, pax)!)
  const labelOf = (o: RateOption) => o.name.match(/^(?:\d+ × )?(.*?) \(\d+ pax\)/)?.[1]
  const cars = parts.map(part => {
    const named = jeeps.filter(o => names(part, labelOf(o))).sort((a, b) => a.rateEur - b.rateEur)
    return named.find(o => names(part, o.route_name)) ?? named[0]
  })
  const found = cars.filter((o): o is RouteOption => !!o)
  return { cars: found.filter((o, i) => found.findIndex(x => x.id === o.id) === i), only: parts.length > 0 && found.length === parts.length }
}

const names = (label: string | null | undefined, place: string | null | undefined) =>
  !!words(place) && ` ${words(label)} `.includes(` ${words(place)} `)

/** The city a block's own transport line starts from: "road Aswan-Abu Simbel-Aswan, 12h",
 *  "day trip Cairo-Alexandria-Cairo", "regular vehicle Cairo-Fayoum-Cairo". */
export function transportStart(transport: string | null | undefined): string | null {
  const m = String(transport ?? '').match(/^\s*(?:by\s+)?(?:(?:regular|private)\s+)?(?:road|car|drive|driving|coach|bus|van|vehicle|day trip)?\s*[:,]?\s*([A-Za-z][A-Za-z .'’]*?)\s*(?:-|–|—|→|>|\bto\b)/i)
  return m ? m[1].trim() || null : null
}

/**
 * Where a day out of town starts and ends, when the block says it: the party
 * leaves that city, sees the sights in another, and is back the same night.
 * null = the day is in the block's own city, next door, or moves on.
 */
export function dayOutFrom(block: { transport: string | null; city: string | null; day_type: string; night: string }): string | null {
  if (block.day_type !== 'tour' || block.night !== 'same') return null
  const start = transportStart(block.transport)
  return start && block.city && farApart(start, block.city) ? start : null
}

/** Journeys that take the party out of a city and back the same day. */
const OUT_AND_BACK = new Set(['day_tour', 'intercity_day_trip', 'transfer_within_city', 'long_day_tour', 'half_day'])

/** "felucca, no car": the block's own words for a day sold without a car. */
const NO_CAR = /\bno (car|vehicle|transfer)s?\b/i
const isFlight = (b: DayBlock) => /\b(flight|fly|flies|plane)\b/i.test(b.transport ?? '')
const mentions = (list: readonly string[], re: RegExp) => list.some(a => re.test(a))

/** The day's components, from the block's type and what its assistance says. */
function components(b: DayBlock): Partial<GridDay> {
  const preset = DAY_TYPE_DEFAULTS[b.day_type]
  const intercity: Intercity = b.day_type === 'transfer' || b.night === 'move' ? (isFlight(b) ? 'flight' : 'road') : 'none'
  const a = b.assistance
  const both = mentions(a, /airport both/i)
  return {
    dayType: b.day_type,
    overnight: b.night !== 'none',
    hasSightseeing: b.attractions.length + b.photo_stops.length > 0,
    intercity,
    airportArrival: both || mentions(a, /airport arrival/i) || (a.length === 0 && preset.airportArrival),
    airportDeparture: both || mentions(a, /airport departure/i) || (a.length === 0 && preset.airportDeparture),
    // Boarding a ship is its check-in, leaving it its check-out.
    hotelCheckIn: mentions(a, /check-?in|boarding|embark/i) || (a.length === 0 && preset.hotelCheckIn),
    hotelCheckOut: mentions(a, /check-?out|leaving assist|disembark/i) || (a.length === 0 && preset.hotelCheckOut),
  }
}

export interface ApplyOptions {
  /** The trip's guide language: the block's guide is picked in it when the
   *  city has one (app/pricing-grid/lib/guide-language.ts). */
  guideLanguage?: string | null
  /** What was filled and what is left, in the reader's words. */
  words?: Words
}

export function applyBlockToGridDay(day: GridDay, block: GridBlock, rates: AllRates, pax: number, opts: ApplyOptions = {}): BlockApplied {
  const { t } = opts.words ?? ENGLISH
  const filled: string[] = []
  const toPick: string[] = []
  const city = block.city ?? day.city
  // Where the day starts, when the block visits somewhere else (Abu Simbel
  // from Aswan): the hotel's city tonight, else the city the block goes out
  // from and back to, else the day's own city before the block (a tour's day
  // says Aswan), else whatever city the block's transport line starts from. Only a city the agency has rates in counts. When the place
  // visited has no guide, lunch or transport of its own, they come from here:
  // the guide, the restaurant and the car leave from where the party stays.
  const stayCity = block.night === 'same' ? hotelCity(day, rates) : null
  const rated = (c: string) => [...rates.guide, ...rates.meals].some(o => sameCity(o.city, c))
    || (rates.route as RouteOption[]).some(o => sameCity(o.origin_city ?? o.city, c))
  const outFrom = dayOutFrom(block)
  const start = [stayCity, outFrom, day.city, transportStart(block.transport)]
    .find((c): c is string => !!c && !sameCity(c, city) && rated(c)) ?? null
  const slots = new Map<string, SlotValue>(day.slots.map(s => [s.slotId, { ...s, selectedItems: [...s.selectedItems] }]))
  const set = (slotId: string, items: SelectedItem[]) => {
    const s = slots.get(slotId)
    if (s) slots.set(slotId, { ...s, selectedItems: items, customAmount: 0 })
  }

  // A day of a LAND PACKAGE (migration 462): the package goes on its first
  // day, priced per person; on each of its days what it includes is left off
  // — the car, the guide, its meals, its night, the sights its ticket covers.
  const pkgOpt = block.land_package_id
    ? rates.experiences.find(o => o.id === landPackageOptionId(block.land_package_id!))
    : undefined
  const pkg = pkgOpt?.land_package
  const cover = pkg ? coverDay(pkg, Math.max(0, (block.land_package_day ?? 1) - 1)) : null
  if (block.land_package_id && !pkg) toPick.push(t('Land package (it is gone or inactive in Rates → Land packages)'))
  if (pkgOpt && cover?.index === 0) {
    set('experiences', [item(pkgOpt)])
    filled.push(pkgOpt.name)
  }

  // Entrance fees: the paid attractions, as the library resolved them.
  const paidAttractions = pkg ? block.attractions.filter(a => !sightCovered(pkg, a)) : block.attractions
  if (pkg && paidAttractions.length < block.attractions.length) filled.push(t('entrance (in the package)'))
  const feeCities: (string | null | undefined)[] = []
  if (paidAttractions.length > 0) {
    const fees: SelectedItem[] = []
    for (const name of paidAttractions) {
      const check = block.attraction_checks?.find(c => c.name === name)
      const feeNames = check?.ok && check.fees?.length ? check.fees : [name]
      for (const feeName of feeNames) {
        const candidates = rates.entrance_fees.filter(o => norm(o.name) === norm(feeName))
        const opt = candidates.find(o => sameCity(o.city, city)) ?? candidates[0]
        if (opt) {
          feeCities.push(opt.city)
          if (!fees.some(f => f.rateId === opt.id)) fees.push(item(opt))
        } else {
          toPick.push(t('Entrance fee: {name}', { name }))
        }
      }
    }
    set('entrance_fees', fees)
    if (fees.length) filled.push(t('{count} entrance fee(s)', { count: fees.length }))
  } else {
    set('entrance_fees', [])
  }

  // A road move whose sights are all where it ends (Cairo → Alexandria, the
  // Alexandria sights, the night there): the guide and lunch are looked for
  // there first, then in the city the day leaves from. The car still starts
  // from that city.
  const seenAt = block.night === 'move' && block.to_city && !isFlight(block)
    && feeCities.length > 0 && feeCities.every(c => sameCity(c, block.to_city)) ? block.to_city : null
  const place = seenAt ?? city
  const otherwise = seenAt ? city : start

  // Guide.
  if (cover?.guide) {
    set('guide', [])
    filled.push(t('guide (in the package)'))
  } else if (block.guide === 'none') {
    set('guide', [])
  } else {
    // A price covers every city it lists (migration 463), not just its first:
    // the Japanese guide of Luxor and Aswan was passed over in Aswan. The
    // city's own guides stay first.
    const guidesIn = (where: string | null) => [
      ...rates.guide.filter(o => sameCity(o.city, where)),
      ...rates.guide.filter(o => !sameCity(o.city, where) && (o.cities ?? []).some(c => sameCity(c, where))),
    ]
    // At the end of a road move only a guide based there: one who merely covers
    // it (a Cairo guide who lists Abu Simbel) is no nearer than the start's own.
    const inCity = seenAt ? rates.guide.filter(o => sameCity(o.city, seenAt)) : guidesIn(place)
    const local = inCity.length ? inCity : otherwise ? guidesIn(otherwise) : []
    const pool = preferLanguage(local.length ? local : rates.guide.filter(o => !o.city), opts.guideLanguage)
    const kind = block.guide === 'assistant' ? /assistant/i : block.guide === 'spot' ? /spot/i : null
    const opt = kind ? pool.find(o => kind.test(o.name)) : pool.find(o => !/assistant|meet|spot/i.test(o.name)) ?? pool[0]
    const label = block.guide === 'assistant' ? msg('English-speaking assistant') : block.guide === 'spot' ? msg('Spot guide') : msg('Guide')
    if (opt) {
      set('guide', [item(opt)])
      filled.push(t(label).toLowerCase())
    } else {
      toPick.push(t('{what} in {city}', { what: t(label), city: place || t('this city') }))
    }
  }

  // Meals at a restaurant; the ship's, the camp's and the hotel's come with the night.
  const meals: SelectedItem[] = []
  for (const m of ['lunch', 'dinner'] as const) {
    const meal = block.meals?.[m]
    if (!meal?.included) continue
    if (cover?.meals[m]) continue // the package gives it
    if (/ship|camp|hotel|board/i.test(meal.venue ?? '')) continue
    const kind = new RegExp(m, 'i')
    const opt = rates.meals.find(o => sameCity(o.city, place) && kind.test(o.category || o.name))
      ?? (otherwise ? rates.meals.find(o => sameCity(o.city, otherwise) && kind.test(o.category || o.name)) : undefined)
    if (opt) {
      meals.push(item(opt))
      filled.push(m === 'lunch' ? t('lunch') : t('dinner'))
    } else {
      toPick.push(t('{what} in {city}', { what: t(m === 'lunch' ? 'Lunch' : 'Dinner'), city: place || t('this city') }))
    }
  }
  set('meals', meals)

  // Transport.
  const transport: SelectedItem[] = []
  const add = (opt: RateOption | null, missing: string) => {
    if (opt) {
      transport.push(item(opt))
    } else {
      toPick.push(missing)
    }
  }
  const jeeps = cover?.transport ? { cars: [], only: false } : askedJeeps(rates, pax, block.transport, city)
  const airport = (where: string | null) => airportTransfer(rates, pax, where)
  const comps = components(block)
  // The day flies in before the block's part of it (Cairo → Aswan, then the
  // Aswan sights and the ship: ITN-S-2026-7466 day 3), and the block has no
  // flight of its own: the flight, its airport transfers and the day's own
  // title stay. The block used to take the day over, and the flight went out
  // of the title and of the day's marks.
  const daysFlight = (day.slots.find(s => s.slotId === 'flights')?.selectedItems.length ?? 0) > 0
  const keepsFlight = daysFlight && !isFlight(block) && comps.intercity !== 'flight'
  if (keepsFlight) comps.intercity = 'flight'
  if (cover?.transport) {
    // The package's car, out and back: no transfer or day tour of our own.
    set('route', [])
    filled.push(t('transport (in the package)'))
  } else if (comps.intercity === 'flight' && block.to_city) {
    const from = airportCodeForCity(block.city), to = airportCodeForCity(block.to_city)
    const flight = rates.flights.find(o => {
      const f = o as RateOption & { route_from?: string; route_to?: string }
      return [norm(from), norm(block.city)].includes(norm(f.route_from)) && [norm(to), norm(block.to_city)].includes(norm(f.route_to))
    })
    if (flight) {
      set('flights', [item(flight)])
      filled.push(t('flight'))
    } else {
      toPick.push(t('Flight {from} → {to}', { from: block.city ?? '', to: block.to_city }))
    }
    add(airport(block.city), t('Airport transfer in {city}', { city: block.city ?? '' }))
    add(airport(block.to_city), t('Airport transfer in {city}', { city: block.to_city }))
  } else if (comps.intercity === 'road' && block.to_city) {
    // A move by road and a night there: the agency's "Intercity Drop-off".
    // ('intercity_transfer' is the name the rates used to carry — no row
    // has it now, so every road transfer was left for the operator.)
    // Out and back over two days (Aswan → Abu Simbel, a night, back): the
    // agency prices it once, as an "Intercity Overnight" from the starting
    // city naming the place, on the day out; the day back has no car of its
    // own (ITN-S-2026-1757, 2026-12-09).
    const overnight = (from: string | null, to: string | null) => (o: RouteOption) =>
      o.service_type === 'intercity_overnight' && sameCity(o.origin_city ?? o.city, from)
      && (sameCity(o.destination_city, to) || names(o.name, to))
    const oneWay = route(rates, pax, o => ROAD_MOVE.has(String(o.service_type)) && sameCity(o.origin_city ?? o.city, block.city) && sameCity(o.destination_city, block.to_city))
    const out = oneWay ? null : route(rates, pax, overnight(block.city, block.to_city))
    if (!oneWay && !out && route(rates, pax, overnight(block.to_city, block.city))) {
      filled.push(t('transport (the way back is in the {from} → {to} overnight trip)', { from: block.to_city, to: block.city ?? '' }))
    } else {
      add(oneWay ?? out, t('Road transfer {from} → {to}', { from: block.city ?? '', to: block.to_city }))
    }
  } else if (block.day_type === 'arrival' || block.day_type === 'departure') {
    if (block.day_type === 'departure' || comps.airportArrival) add(airport(city), t('Airport transfer in {city}', { city: city || t('this city') }))
  } else if (NO_CAR.test(block.transport ?? '')) {
    // Guests come to the dock themselves; a car from the hotel is an extra.
    filled.push(t('no car'))
  } else if (comps.hasSightseeing && block.day_type !== 'cruise' && !jeeps.only) {
    const dayTour = (o: RouteOption) => o.service_type === 'day_tour'
    const dayTrip = (o: RouteOption) => o.service_type === 'intercity_day_trip'
    const inCity = (o: RouteOption) => dayTour(o) && sameCity(o.origin_city ?? o.city, city) && (!norm(o.destination_city) || sameCity(o.destination_city, city))
    // The hotel's city; with no hotel on the day (a day tour sold on its own),
    // or one in the place visited, the city the block says it starts from.
    // Without it a Luxor day from Hurghada took a car inside Luxor, at a third
    // of the price (2026-12-16).
    const stayAway = stayCity && !sameCity(stayCity, city) ? stayCity : null
    const home = stayAway ?? outFrom ?? stayCity
    // The starting city's own out-and-back to the place: a route from there
    // naming it ("Hotel → Abu Simbel → Hotel (Same Day)"), the same-day one
    // first when the party sleeps where it started.
    const fromStart = (from: string | null) => {
      if (!from || sameCity(from, city)) return null
      const goes = (o: RouteOption) => OUT_AND_BACK.has(String(o.service_type)) && sameCity(o.origin_city ?? o.city, from)
        && (sameCity(o.destination_city, city) || names(o.name, city))
      return (block.night === 'same' ? route(rates, pax, o => goes(o) && !/next day|overnight/i.test(o.name)) : null)
        ?? route(rates, pax, goes)
    }
    const thereAndBack = (from: string | null) => from && !sameCity(from, city)
      ? route(rates, pax, o => dayTrip(o) && sameCity(o.origin_city ?? o.city, from) && sameCity(o.destination_city, city))
        ?? route(rates, pax, o => dayTour(o) && sameCity(o.origin_city ?? o.city, from) && sameCity(o.destination_city, city))
        ?? fromStart(from)
      : null
    // A Giza hotel has no Alexandria car of its own: the Cairo one, next door.
    const outAndBack = thereAndBack(home) ?? (nearby(home, outFrom) ? thereAndBack(outFrom) : null)
    if (outAndBack) {
      // The party sightsees in one city and sleeps in another — a day trip
      // out and back (Alexandria from a Cairo hotel): the agency's
      // "Intercity Day Trip" from the hotel's city, or a day tour on that road.
      add(outAndBack, '')
    } else if (home && farApart(home, city)) {
      // No rate for that road. A tour inside the city would price the driving
      // around Alexandria and not the road there and back, so none is taken:
      // the operator picks. (A hotel next door — Giza for a Cairo day — is no
      // day trip, and takes the city's own tour below.)
      add(null, `Day trip ${home} → ${city} and back (Intercity Day Trip)`)
    } else {
      // A tour IN the city first; else one that goes TO it (a day trip out of town).
      // A half-day block takes the city's half-day car when it has one.
      add(
        (city && blockLength(block.transport) === 'half_day' ? blockCar(rates, pax, block, 'half_day', city) : null)
          ?? (city ? blockCar(rates, pax, block, 'day_tour', city) : route(rates, pax, inCity))
          ?? route(rates, pax, o => dayTrip(o) && sameCity(o.destination_city, city))
          ?? route(rates, pax, o => dayTour(o) && sameCity(o.destination_city, city))
          ?? fromStart(start),
        start ? `Day trip ${start} → ${city} and back`
          : `Day tour transport in ${city || 'this city'}${city && block.attractions.length && route(rates, pax, inCity) ? `: no car's "Sights covered" has ${block.attractions.join(' + ')}` : ''}`,
      )
    }
  }
  // A day aboard in Luxor or Aswan: the city route naming the day's sights,
  // else its full day in town; at Edfu, Kom Ombo and Esna, none — the ship
  // docks at the temple (app/pricing-grid/lib/cruise-day-car).
  // The day the party leaves the ship and sightsees before its flight: the
  // same car, beside the airport transfer.
  const leavesShip = block.day_type === 'departure' && cruisePort(city) && mentions(block.assistance, /leaving assist|disembark/i)
  if (!cover?.transport && (block.day_type === 'cruise' || leavesShip) && comps.hasSightseeing) {
    const fees = (slots.get('entrance_fees')?.selectedItems ?? []).map(i => i.name.replace(/\s*\([^)]*\)\s*$/, '').trim())
    const sights = fees.length ? fees : [...block.attractions]
    const car = city && !docksideCruiseStop({ city, accommodation_type: 'cruise' }) ? cruiseDayCar(city, sights, rates, pax) : null
    if (car) transport.unshift(...carItems(car.option))
    else if (city && !docksideCruiseStop({ city, accommodation_type: 'cruise' })) toPick.push(leavesShip ? t('Sightseeing car in {city}', { city }) : t('Car aboard in {city}', { city }))
  }
  for (const j of jeeps.cars) transport.push(item(j))
  if (keepsFlight && transport.length) {
    for (const t of day.slots.find(s => s.slotId === 'route')?.selectedItems ?? []) {
      if (t.serviceType === 'airport_transfer' && !transport.some(x => x.rateId === t.rateId)) transport.push(t)
    }
  }
  if (transport.length) {
    set('route', transport)
    filled.push(t('transport'))
  } else if (NO_CAR.test(block.transport ?? '') && !cover?.transport) {
    set('route', [])
  }

  // A day with no car is the boat itself (a felucca, the boat to the Nubian
  // village): the city's activities the block names, at their own price.
  if (NO_CAR.test(block.transport ?? '')) {
    const said = ` ${words(`${block.name} ${block.transport}`)} `
    const named = (o: RateOption) => sameCity(o.city, city) && !!words(o.name) && said.includes(` ${words(o.name)} `)
    let found = 0
    for (const slotId of ['boat_rides', 'experiences'] as const) {
      const options = rates[slotId].filter(named)
      if (!options.length) continue
      found += options.length
      const has = slots.get(slotId)?.selectedItems ?? []
      set(slotId, [...has, ...options.filter(o => !has.some(i => i.rateId === o.id)).map(o => item(o))])
      filled.push(...options.map(o => o.name))
    }
    if (!found) toPick.push(t('Activity in {city}', { city: city || t('this city') }))
  }

  // The night.
  if (cover?.night) {
    set('accommodation', [])
    filled.push(t('night (in the package: {place})', { place: cover.night === 'camp' ? t('desert camp') : t(cover.night) }))
  } else if (block.night === 'none') {
    set('accommodation', [])
    set('cruise', [])
  } else if (block.night === 'included') {
    set('accommodation', [])
    filled.push(`${t('night included')}${block.night_place ? ` (${block.night_place})` : ''}`)
  } else if (block.night === 'move' && block.to_city) {
    const hotel = slots.get('accommodation')?.selectedItems[0]
    const hotelOpt = hotel ? rates.accommodation.find(o => o.id === hotel.rateId) : null
    if (!hotelOpt || !sameCity(hotelOpt.city, block.to_city)) {
      if (hotelOpt) set('accommodation', [])
      toPick.push(t('Hotel in {city}', { city: block.to_city }))
    }
  }

  return {
    day: {
      ...day,
      title: keepsFlight && day.title ? day.title : block.name,
      city: city ?? '',
      description: block.description ?? day.description,
      ...comps,
      slots: day.slots.map(s => slots.get(s.slotId) ?? s),
      blockCode: block.code,
    },
    filled,
    toPick,
  }
}
