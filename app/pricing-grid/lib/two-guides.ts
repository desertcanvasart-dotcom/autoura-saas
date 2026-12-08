// ============================================
// A second guide on one day
// ============================================
// A day that starts in one city and ends in another needs a guide in each:
// Philae with an Aswan guide, then the flight and the Citadel with a Cairo
// one. The day held one guide, so the other was typed into "Other (Group)" as
// an amount nobody could recognise when booking (operator, 2026-12-08).
//
// Every guide option reads "English (egyptologist)", so on a day with two,
// each carries its city: "English (egyptologist) – Aswan". The booking, the
// task and the guide's assignment all show that name.
//
// Pure: SlotRow, DayRow, guide-language.ts, structured-itinerary.ts and the
// tests share it.

import type { GridDay, RateOption, SelectedItem } from '../types'
import { inCity, optionCities } from './option-filters'
import { optionItems } from './option-item'

export const MAX_GUIDES = 2

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()
const PLACE = /\s+–\s+([^–]+)$/

/** "English (egyptologist) – Aswan" → its name and its city. */
export function splitGuidePlace(name: string): { name: string; place: string | null } {
  const m = name.match(PLACE)
  return m ? { name: name.slice(0, m.index).trim(), place: m[1].trim() } : { name, place: null }
}

/** The guide's name with its city, unless the name already says it. */
export const withGuidePlace = (name: string, place: string | null | undefined): string =>
  !place || norm(name).includes(norm(place)) ? name : `${name} – ${place}`

/** The cities a day touches: its own, then where it came from and where it goes next. */
export function guideCitiesOfDay(days: GridDay[], dayId: string): string[] {
  const i = days.findIndex(d => d.id === dayId)
  const out: string[] = []
  for (const d of i < 0 ? [] : [days[i], days[i - 1], days[i + 1]]) {
    const city = d?.city?.trim()
    if (city && !out.some(c => norm(c) === norm(city))) out.push(city)
  }
  return out
}

/** The guides offered as the second: those of the day's cities, the ones the
 *  first does not cover at the top; every guide when there is none. */
export function secondGuideOptions(guides: RateOption[], first: SelectedItem | undefined, cities: string[]): RateOption[] {
  const rest = guides.filter(g => g.id !== first?.rateId)
  const firstOpt = guides.find(g => g.id === first?.rateId)
  const here = rest.filter(g => optionCities(g).length === 0 || cities.some(c => inCity(g, c)))
  const elsewhere = (g: RateOption) => cities.some(c => inCity(g, c) && !(firstOpt && inCity(firstOpt, c)))
  return here.length ? [...here.filter(elsewhere), ...here.filter(g => !elsewhere(g))] : rest
}

/** The day's guides with `opt` added as the second, each named with its city. */
export function addSecondGuide(items: SelectedItem[], opt: RateOption, guides: RateOption[], cities: string[]): SelectedItem[] {
  const first = items[0]
  const [added] = optionItems('guide', opt)
  if (!first) return [added]
  if (items.length >= MAX_GUIDES || first.rateId === opt.id) return items

  const firstOpt = guides.find(g => g.id === first.rateId)
  const cityOf = (g: RateOption | undefined, not?: string | null) =>
    g ? cities.find(c => inCity(g, c) && norm(c) !== norm(not)) ?? cities.find(c => inCity(g, c)) ?? optionCities(g)[0] ?? null : null
  const firstPlace = splitGuidePlace(first.name).place ?? cityOf(firstOpt)
  return [
    { ...first, name: withGuidePlace(first.name, firstPlace) },
    { ...added, name: withGuidePlace(added.name, cityOf(opt, firstPlace)) },
  ]
}
