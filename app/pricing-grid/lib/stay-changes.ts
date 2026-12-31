// ============================================
// Where the party checks out and checks in, from the nights
// ============================================
// A day is a check-out day when the party slept in a hotel (or aboard) last
// night and sleeps somewhere else tonight, or nowhere; a check-in day when
// tonight's hotel or ship is not last night's. Boarding a ship is a check-in,
// leaving one a check-out.
//
// This is read from the nights themselves, never from a day's words or its
// day type, so every way a trip is built — the AI's reading, a day block, a
// day typed by hand — gets the same answer. Until this, the check-in and
// check-out marks came only from a block's wording ("hotel check-in") or a
// day-type preset, and a day that did two things (check out in Cairo, fly
// to Aswan, board the ship: ITN-S-2026-7466 day 3) was a plain "cruise day"
// with neither, so no hotel service was added, none was asked for, and the
// list offered none.
//
// Pure: the page, the completeness gate and the tests share it.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import type { AllRates, GridDay, SelectedItem } from '../types'
import { DAY_TYPE_DEFAULTS, DEFAULT_DAY_TYPE } from '../types'
import { isAboard } from './cruise-day-car'

export interface StayChange {
  checkOut: boolean
  /** The city the party leaves its hotel (or ship) in. */
  checkOutCity: string | null
  checkIn: boolean
  /** The city of tonight's hotel, or where the ship is boarded. */
  checkInCity: string | null
}

interface Night {
  kind: 'hotel' | 'ship'
  id: string | null
  city: string | null
  own: boolean
}

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()
/** Giza is Cairo for a hotel's city: the same desk, the same staff. */
const place = (s: string | null | undefined) => {
  const n = norm(s)
  return n === 'giza' ? 'cairo' : n
}
export const samePlace = (a: string | null | undefined, b: string | null | undefined) => !!place(a) && place(a) === place(b)

const picked = (day: GridDay, slotId: string) => day.slots.find(s => s.slotId === slotId)?.selectedItems ?? []

function nightOf(day: GridDay, rates: Pick<AllRates, 'accommodation'> | null): Night | null {
  if (!(day.overnight ?? DAY_TYPE_DEFAULTS[day.dayType ?? DEFAULT_DAY_TYPE].overnight)) return null
  if (isAboard(day)) {
    return { kind: 'ship', id: picked(day, 'cruise')[0]?.rateId ?? null, city: day.city || null, own: false }
  }
  const id = picked(day, 'accommodation')[0]?.rateId ?? day.ownHotel?.rateId ?? null
  const hotelCity = id ? rates?.accommodation.find(o => o.id === id)?.city : null
  return { kind: 'hotel', id, city: hotelCity || day.city || null, own: !!day.ownHotel }
}

/** Two nights in the same place: the same hotel when both are known, else the same city; days aboard are one ship. */
function sameNight(a: Night, b: Night): boolean {
  if (a.kind !== b.kind) return false
  if (a.id && b.id) return a.id === b.id
  if (a.kind === 'ship') return true
  return samePlace(a.city, b.city)
}

/** Each day's check-out and check-in, in the order of `days`. */
export function stayChanges(days: readonly GridDay[], rates: Pick<AllRates, 'accommodation'> | null): StayChange[] {
  const nights = days.map(d => nightOf(d, rates))
  return days.map((day, i) => {
    const last = i > 0 ? nights[i - 1] : null
    const tonight = nights[i]
    const moves = !!last && (!tonight || !sameNight(last, tonight))
    const checkOut = moves && !last!.own
    const checkIn = !!tonight && !tonight.own && (!last || !sameNight(last, tonight))
    return {
      checkOut,
      // The ship is left where it docks today, not where it was yesterday.
      checkOutCity: checkOut ? (last!.kind === 'ship' ? day.city || last!.city : last!.city) : null,
      checkIn,
      checkInCity: checkIn ? (tonight!.kind === 'ship' ? day.city || tonight!.city : tonight!.city) : null,
    }
  })
}

/** One day's change, found by its id. */
export function stayChangeFor(days: readonly GridDay[], day: GridDay, rates: Pick<AllRates, 'accommodation'> | null): StayChange {
  const i = days.findIndex(d => d.id === day.id)
  const none: StayChange = { checkOut: false, checkOutCity: null, checkIn: false, checkInCity: null }
  return i < 0 ? none : stayChanges(days, rates)[i]
}

const CHECK_OUT = /check-?\s*out/i
const CHECK_IN = /check-?\s*in/i
const FULL = /full\s*service/i

/**
 * The hotel services each change of stay needs, added where the day has none
 * of that kind: check-out assistance in the city left, check-in assistance in
 * the city arrived at, from the agency's own rates (its tier, or "all"; one
 * for that city first, else one for any city). What is already picked stays;
 * a "full service" line counts for both. Nothing is added for a night the
 * customer books themselves, nor when the package sells no hotels.
 */
export function fillStayServices(
  days: GridDay[],
  rates: Pick<AllRates, 'accommodation' | 'hotel_services'> | null,
  opts: { tier: string; sellsHotels: boolean },
  { t }: Words = ENGLISH,
): { days: GridDay[]; added: string[] } {
  if (!rates || !opts.sellsHotels) return { days, added: [] }
  const changes = stayChanges(days, rates)
  const added: string[] = []
  const options = rates.hotel_services.filter(o => !(o as { hotel_id?: string }).hotel_id && (o.category === opts.tier || o.category === 'all' || !o.category))
  const pick = (kind: RegExp, city: string | null) => {
    const of = options.filter(o => kind.test(o.name))
    return of.find(o => samePlace(o.city, city)) ?? of.find(o => !o.city) ?? null
  }
  const next = days.map((day, i) => {
    const c = changes[i]
    if (!c.checkOut && !c.checkIn) return day
    const slot = day.slots.find(s => s.slotId === 'hotel_services')
    if (!slot || slot.customAmount > 0) return day
    const items: SelectedItem[] = [...slot.selectedItems]
    const has = (kind: RegExp) => items.some(it => kind.test(it.name) || FULL.test(it.name))
    const want: Array<[RegExp, string | null, 'in' | 'out']> = []
    if (c.checkOut) want.push([CHECK_OUT, c.checkOutCity, 'out'])
    if (c.checkIn) want.push([CHECK_IN, c.checkInCity, 'in'])
    for (const [kind, city, end] of want) {
      if (has(kind)) continue
      const opt = pick(kind, city)
      if (!opt) continue
      items.push({ rateId: opt.id, name: opt.name, rateEur: opt.rateEur, rateNonEur: opt.rateNonEur,
        ...(opt.pricing_basis ? { pricingBasis: opt.pricing_basis, unitCapacity: opt.unit_capacity ?? null } : {}) })
      const at = { day: day.dayNumber, city: city ?? '' }
      added.push(end === 'out'
        ? (city ? t('Day {day}: check-out assistance in {city}', at) : t('Day {day}: check-out assistance', at))
        : (city ? t('Day {day}: check-in assistance in {city}', at) : t('Day {day}: check-in assistance', at)))
    }
    if (items.length === slot.selectedItems.length) return day
    return { ...day, slots: day.slots.map(s => (s === slot ? { ...s, selectedItems: items } : s)) }
  })
  return { days: next, added }
}
