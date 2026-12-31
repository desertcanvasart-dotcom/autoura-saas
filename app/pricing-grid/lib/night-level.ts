// ============================================
// The same trip with its hotels, or its ship, at another level
// ============================================
// docs/plans/QUOTE-VERSIONS.md, stage 2. Each night moves to the hotel of the
// new level in the same city, with the same rule as everywhere else: the only
// one, or the one marked preferred (lib/pricing/candidate-selection). Nothing
// is guessed: a night with no such hotel, or with several and none preferred,
// keeps the one it has and is named.
//
// Pure: the Quote Builder, the save route and the tests share it.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { inside } from '@/lib/quotes/variant-choices'
import { nearby } from '@/lib/maps/travel'
import { AMBIGUITY_NAMES_SHOWN, pickCandidate, type CandidatePick } from '@/lib/pricing/candidate-selection'
import { renameProperties, type NightProperty } from '@/lib/pricing/night-text'
import { nightDate, optionForNight } from '@/lib/rates/night-rates'
import type { GridDay, RateOption } from '../types'
import { dayList } from './grid-completeness'
import { optionItems } from './option-item'
import { isCamp } from './own-hotels'

/** A tier, by its key in the rates and the agency's word for it. */
export interface Level { key: string; label: string }
export type NightSlot = 'accommodation' | 'cruise'

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase()
const slotOf = (day: GridDay, slotId: string) => day.slots.find(s => s.slotId === slotId)
/** "Mena House Giza (deluxe | BB)" without the bracket. */
const shortName = (o: { name: string }) => o.name.replace(/\s*\([^()]*\)\s*$/, '')
const isPriced = (o: RateOption) => o.rateEur > 0 || o.rateNonEur > 0

/** The days with a hotel (or ship) in the price. A desert camp has no level. */
export const nightsOf = (days: readonly GridDay[], slotId: NightSlot): GridDay[] => days.filter(d => {
  const slot = slotOf(d, slotId)
  return !!slot && (slot.selectedItems.length > 0 || slot.customAmount > 0) && !slot.selectedItems.some(i => isCamp(i.name))
})

const optionOf = (day: GridDay, slotId: NightSlot, byId: Map<string, RateOption>) => byId.get(slotOf(day, slotId)?.selectedItems[0]?.rateId ?? '')

/** The nights that are not at `level`. A typed price, or a line not in the
 *  rates, counts: nothing says it is at it. */
export function daysNotAtLevel(days: readonly GridDay[], slotId: NightSlot, options: readonly RateOption[], level: string): number[] {
  const byId = new Map(options.map(o => [o.id, o]))
  return nightsOf(days, slotId)
    .filter(d => (slotOf(d, slotId)?.customAmount ?? 0) > 0 || optionOf(d, slotId, byId)?.tier !== level)
    .map(d => d.dayNumber)
}

/** The level most of its nights are at now, to tell the main quote apart; null when the rates do not say. */
export function usualLevel(days: readonly GridDay[], slotId: NightSlot, options: readonly RateOption[]): string | null {
  const byId = new Map(options.map(o => [o.id, o]))
  const counts = new Map<string, number>()
  for (const d of nightsOf(days, slotId)) {
    const tier = optionOf(d, slotId, byId)?.tier
    if (tier) counts.set(tier, (counts.get(tier) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
}

const pick = (pool: RateOption[]) => pickCandidate(pool, shortName, o => o.starred === true)

function hotelAt(day: GridDay, now: RateOption | undefined, pool: RateOption[]): CandidatePick<RateOption> {
  // The hotel's own city, not the day's: a day in Alexandria sleeps in Cairo.
  const city = now?.city || day.city
  const inCity = pool.filter(o => norm(o.city) === norm(city))
  const there = inCity.length ? inCity : pool.filter(o => nearby(o.city, city))
  // The same hotel, when it is sold at both levels.
  const same = now ? there.filter(o => norm(shortName(o)) === norm(shortName(now))) : []
  const found = pick(same.length ? same : there)
  if (found.kind !== 'ambiguous') return found
  // Several and none preferred: the only one with the same board is the like for like.
  const sameBoard = now ? (same.length ? same : there).filter(o => o.board_basis === now.board_basis) : []
  return sameBoard.length === 1 ? pick(sameBoard) : found
}

type Ship = RateOption & { origin_city?: string; destination_city?: string; duration_nights?: unknown }
const sails = (o: Ship, nights: number) => [o.duration_nights].flat().map(Number).includes(nights)

function shipAt(now: Ship | undefined, nights: number, pool: Ship[]): CandidatePick<RateOption> {
  if (!now) return { kind: 'none' }
  const route = pool.filter(o => norm(o.origin_city) === norm(now.origin_city) && norm(o.destination_city) === norm(now.destination_city) && sails(o, nights))
  const cabin = route.filter(o => norm(o.category) === norm(now.category))
  return pick(cabin.length ? cabin : route)
}

/** How many nights in a row, with this one, are on the same ship. */
function sailingNights(days: readonly GridDay[], day: GridDay): number {
  const shipOn = (n: number) => slotOf(days.find(d => d.dayNumber === n) ?? ({ slots: [] } as unknown as GridDay), 'cruise')?.selectedItems[0]?.rateId
  const ship = shipOn(day.dayNumber)
  let from = day.dayNumber, to = day.dayNumber
  while (ship && shipOn(from - 1) === ship) from--
  while (ship && shipOn(to + 1) === ship) to++
  return to - from + 1
}

export interface LevelChange {
  days: GridDay[]
  /** The nights moved to the new level. */
  changed: number[]
  /** The nights where staff can still choose one: there are several. */
  toChoose: number[]
  notes: string[]
}

export function changeLevel(days: GridDay[], slotId: NightSlot, level: Level, options: RateOption[], properties: readonly NightProperty[], startDate?: string | null, words: Words = ENGLISH): LevelChange {
  const { t } = words
  const byId = new Map(options.map(o => [o.id, o]))
  const ship = slotId === 'cruise'
  // The new level's, at the price of that night; one with none is not offered.
  const poolOn = (dayNumber: number) => options.filter(o => o.tier === level.key).map(o => optionForNight(o, nightDate(startDate, dayNumber))).filter(isPriced)
  const moved = new Map<number, RateOption>()
  const renamed = new Map<string, string>()
  /** Nights with the same news, said once. */
  const said = new Map<string, number[]>()
  const say = (text: string, day: number) => said.set(text, [...(said.get(text) ?? []), day])
  const toChoose: number[] = []

  for (const dayNumber of daysNotAtLevel(days, slotId, options, level.key)) {
    const day = days.find(d => d.dayNumber === dayNumber)!
    const item = slotOf(day, slotId)!.selectedItems[0]
    const now = item ? byId.get(item.rateId) : undefined
    const pool = poolOn(dayNumber)
    const found = slotId === 'cruise' ? shipAt(now, sailingNights(days, day), pool) : hotelAt(day, now, pool)
    if (found.kind === 'one') {
      const to = found.row
      moved.set(dayNumber, to)
      if (item) renamed.set(item.rateId, to.id)
      say(item ? t('{name} is now {other}.', { name: shortName(item), other: shortName(to) })
        : ship ? t('the typed ship price is now {name}.', { name: shortName(to) }) : t('the typed hotel price is now {name}.', { name: shortName(to) }), dayNumber)
      if (now?.board_basis && to.board_basis && now.board_basis !== to.board_basis) {
        say(t('the board is {board}, not {other}. Check the meals.', { board: to.board_basis, other: now.board_basis }), dayNumber)
      }
      if (slotId === 'cruise' && !!now?.sightseeing_included !== !!to.sightseeing_included) {
        // One that does include them takes them off the day, said below.
        if (!to.sightseeing_included) say(t('the new ship’s price does not include the visits. Add the tickets, the guide and the car.'), dayNumber)
      }
    } else if (found.kind === 'ambiguous') {
      toChoose.push(dayNumber)
      const names = found.names.join(', ') + (found.count > AMBIGUITY_NAMES_SHOWN ? ', …' : '')
      say(ship
        ? t('there are several {level} ships ({names}) and no single one is marked preferred, so the ship is the same as in the main quote. Choose one.', { level: inside(t, level.label), names })
        : t('there are several {level} hotels ({names}) and no single one is marked preferred, so the hotel is the same as in the main quote. Choose one.', { level: inside(t, level.label), names }), dayNumber)
    } else {
      say(ship
        ? t('no {level} ship found for the same sailing with a price for these dates, so the ship is the same as in the main quote. Choose another, or keep it when you save: the customer is told.', { level: inside(t, level.label) })
        : t('no {level} hotel found in {city} with a price for these dates, so the hotel is the same as in the main quote. Choose another, or keep it when you save: the customer is told.', { level: inside(t, level.label), city: now?.city || day.city || t('this city') }), dayNumber)
    }
  }

  const withNights = days.map(day => {
    const to = moved.get(day.dayNumber)
    if (!to) return day
    const before = slotOf(day, slotId)?.selectedItems[0]?.rateId
    return {
      ...day,
      slots: day.slots.map(s => {
        if (s.slotId === slotId) return { slotId: s.slotId, selectedItems: optionItems(slotId, to), customAmount: 0 }
        // A view or a floor was the other hotel's (lib/rates/hotel-supplements).
        const extras = s.slotId === 'hotel_services' && before ? s.selectedItems.filter(i => i.rateId.startsWith(`${before}__rsupp_`)) : []
        if (extras.length === 0) return s
        say(t('{names} taken out with the hotel.', { names: extras.map(i => i.name).join(', ') }), day.dayNumber)
        return { ...s, selectedItems: s.selectedItems.filter(i => !extras.includes(i)) }
      }),
    }
  })
  const written = renameProperties(withNights, properties, renamed)
  return {
    days: written.days,
    changed: [...moved.keys()],
    toChoose,
    notes: [
      ...[...said].map(([text, on]) => `${dayList(on, words)}: ${text}`),
      ...(written.changed.length ? [`${dayList(written.changed, words)}: ${ship ? t('the text has the new ship’s name. Read it again, as it may still describe the other ship.') : t('the text has the new hotel’s name. Read it again, as it may still describe the other hotel.')}`] : []),
      ...(slotId === 'accommodation' && moved.size ? [t('The cars are the same. Check that the transfers still fit the new hotels.')] : []),
    ],
  }
}
