// ============================================
// A ship with the sightseeing included, on the grid's days
// ============================================
// When such a ship comes onto a day, that day's tickets, guide and
// sightseeing car are taken off: they are in the ship's price
// (lib/pricing/ship-sightseeing). Only then: a visit staff add afterwards is
// a true extra and stays, and a saved quote opens as it was saved.
//
// Pure: the page, another version of a quote and the tests share it.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import type { GridDay, RateOption, SelectedItem } from '../types'
import { isSightseeingCar, shipCoversMessage } from '@/lib/pricing/ship-sightseeing'
import { routeCards } from '@/lib/pricing/route-vehicles'
import { optionsOfEveryTier } from './rate-options'
import { dayList } from './grid-completeness'

/** `guideThroughout`: our own guide travels the whole trip and stays charged. */
export interface CoverOptions { guideThroughout?: boolean }
export interface ShipRates { cruise?: RateOption[]; cruise_other_tiers?: RateOption[]; route?: RateOption[] }

const itemsOf = (day: GridDay, slotId: string): SelectedItem[] => day.slots.find(s => s.slotId === slotId)?.selectedItems ?? []
const shipId = (day: GridDay | undefined) => (day ? itemsOf(day, 'cruise')[0]?.rateId : undefined)
const shortName = (name: string) => name.replace(/\s*\(.*\)\s*$/, '').trim() || name

/** The day's ship when its price includes the sightseeing, by name; else null. */
export function coveringShip(day: GridDay, rates: ShipRates | null): string | null {
  const item = itemsOf(day, 'cruise')[0]
  if (!item || !rates) return null
  const covers = optionsOfEveryTier(rates, 'cruise').some(o => o.id === item.rateId && o.sightseeing_included === true)
  return covers ? shortName(item.name) : null
}

/** What the ship covers and this day still charges: in words. */
export function chargedBesideShip(day: GridDay, rates: ShipRates | null, opts: CoverOptions = {}): { slotIds: string[]; words: string[] } {
  const none = { slotIds: [], words: [] }
  if (!coveringShip(day, rates)) return none
  const cards = routeCards(rates?.route ?? [])
  const typed = (slotId: string) => (day.slots.find(s => s.slotId === slotId)?.customAmount ?? 0) > 0
  const found: Array<[string, string]> = []
  if (itemsOf(day, 'entrance_fees').length || typed('entrance_fees')) found.push(['entrance_fees', msg('the tickets')])
  if (!opts.guideThroughout && (itemsOf(day, 'guide').length || typed('guide'))) found.push(['guide', msg('the guide')])
  if (itemsOf(day, 'route').some(i => forVisits(i, cards))) found.push(['route', msg('the sightseeing car')])
  return { slotIds: found.map(f => f[0]), words: found.map(f => f[1]) }
}

function forVisits(item: SelectedItem, cards: ReturnType<typeof routeCards<RateOption>>): boolean {
  const card = cards.get(item.rateId) as (RateOption & { covers_sights?: string[] | null }) | undefined
  return isSightseeingCar(card?.service_type ?? item.serviceType, card?.covers_sights)
}

/**
 * The days with what their ship covers taken off, and a line saying what went.
 * `only`: just these days (by id); the others keep everything they have.
 */
export function coverShipDays(days: GridDay[], rates: ShipRates | null, opts: CoverOptions = {}, only?: ReadonlySet<string>, words: Words = ENGLISH): { days: GridDay[]; notes: string[] } {
  if (!rates) return { days, notes: [] }
  const cards = routeCards(rates.route ?? [])
  const said = new Map<string, number[]>()
  const out = days.map(day => {
    if (only && !only.has(day.id)) return day
    const ship = coveringShip(day, rates)
    const { slotIds, words: takenOut } = chargedBesideShip(day, rates, opts)
    if (!ship || slotIds.length === 0) return day
    const text = shipCoversMessage(ship, takenOut, words)
    said.set(text, [...(said.get(text) ?? []), day.dayNumber])
    return {
      ...day,
      slots: day.slots.map(s => !slotIds.includes(s.slotId) ? s
        : s.slotId === 'route' ? { ...s, selectedItems: s.selectedItems.filter(i => !forVisits(i, cards)) }
        : { slotId: s.slotId, selectedItems: [], customAmount: 0 }),
    }
  })
  return { days: said.size ? out : days, notes: [...said].map(([text, on]) => `${dayList(on, words)}: ${text}`) }
}

/** The same, for the days whose ship this change brought. */
export function coverNewShips(before: readonly GridDay[], after: GridDay[], rates: ShipRates | null, opts: CoverOptions = {}, words: Words = ENGLISH): { days: GridDay[]; notes: string[] } {
  const was = new Map(before.map(d => [d.id, d]))
  return coverShipDays(after, rates, opts, new Set(after.filter(d => shipId(d) && shipId(d) !== shipId(was.get(d.id))).map(d => d.id)), words)
}
