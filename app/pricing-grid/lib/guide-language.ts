// ============================================
// One guide language for the whole trip
// ============================================
// A trip's guide picks were made day by day — by the AI reading the text,
// and by the day blocks, which took the first guide listed for the day's city
// — and nothing held them to one language: the same itinerary came out with
// a Spanish guide on some days and an English guide on others (operator,
// 2026-10-10). The grid now carries the trip's guide language (GridConfig.
// guideLanguage): set in the header, or taken from the guides most days
// already have. Every pick follows it, and changing it moves each day's guide
// to the same kind of guide in the same city, in that language.
//
// Pure: page.tsx, grid-apply.ts and the tests share it.

import type { GridDay, RateOption, SelectedItem } from '../types'
import { guideCitiesOfDay, splitGuidePlace, withGuidePlace } from './two-guides'

const norm = (s: string | null | undefined) => String(s ?? '').trim().toLowerCase()

/** Every language a guide price speaks (one price may cover several, 463). */
const languagesOf = (g: RateOption): string[] =>
  (g.languages?.length ? g.languages : [g.language]).map(l => String(l ?? '').trim()).filter(Boolean)
const speaks = (g: RateOption, language: string) => languagesOf(g).some(l => norm(l) === norm(language))
/** Every city a guide price covers; empty = any city. */
const citiesOf = (g: RateOption): string[] => (g.cities?.length ? g.cities : [g.city]).map(c => String(c ?? '').trim()).filter(Boolean)

/** The languages the agency has guides in, A→Z. */
export function guideLanguages(guides: RateOption[]): string[] {
  return [...new Set(guides.flatMap(languagesOf))].sort((a, b) => a.localeCompare(b))
}

/** The days with a guide who does not speak `language`. A line that is not in
 *  the rates, or has no language, counts: nothing says it is in it. */
export function daysNotInLanguage(days: GridDay[], guides: RateOption[], language: string): number[] {
  const byId = new Map(guides.map(g => [g.id, g]))
  return days.filter(d => {
    const slot = d.slots.find(s => s.slotId === 'guide')
    return (slot?.customAmount ?? 0) > 0 || guideItems(d).some(i => {
      const g = byId.get(i.rateId)
      return !g || !speaks(g, language)
    })
  }).map(d => d.dayNumber)
}

/** The day's guides: one, or two on a day in two cities (two-guides.ts). */
const guideItems = (day: GridDay): SelectedItem[] =>
  day.slots.find(s => s.slotId === 'guide')?.selectedItems ?? []

/** The language most of the trip's guides speak (the first-seen on a tie), or null. */
export function majorityGuideLanguage(days: GridDay[], guides: RateOption[]): string | null {
  const byId = new Map(guides.map(g => [g.id, g]))
  const counts = new Map<string, number>()
  for (const day of days) {
    for (const item of guideItems(day)) {
      const guide = byId.get(item.rateId)
      for (const lang of guide ? languagesOf(guide) : []) counts.set(lang, (counts.get(lang) ?? 0) + 1)
    }
  }
  let best: string | null = null
  for (const [lang, n] of counts) if (best === null || n > (counts.get(best) ?? 0)) best = lang
  return best
}

/** Of `pool`, the guides in `language` first — the whole pool when none is. */
export function preferLanguage(pool: RateOption[], language: string | null | undefined): RateOption[] {
  if (!language) return pool
  const inLang = pool.filter(g => speaks(g, language))
  return inLang.length ? inLang : pool
}

/** Giza is Cairo's guide, as everywhere else (lib/guides/guide-language). */
const cityKey = (c: string) => (norm(c) === 'giza' ? 'cairo' : norm(c))
const covers = (g: RateOption, city: string) => citiesOf(g).some(c => cityKey(c) === cityKey(city))

/** Where `current` works on the day: the place its line names (a day with two
 *  guides), else the first of the day's cities it covers. */
function workPlace(current: RateOption, item: SelectedItem, cities: string[]): string | null {
  return splitGuidePlace(item.name).place ?? cities.find(c => covers(current, c)) ?? null
}

/** The guide in `language` that stands in for `current`: same kind if there is
 *  one. `place` is where they work that day: covering it is enough. A guide
 *  priced for Cairo and Fayoum was only ever replaced by one covering both,
 *  so a Cairo day kept its guide although the city had one (2026-12-08).
 *  With no place known, all of the current guide's cities. */
export function counterpart(current: RateOption, language: string, guides: RateOption[], place: string | null = null): RateOption | null {
  const here = citiesOf(current)
  const inLang = guides.filter(g => speaks(g, language))
  const there = inLang.filter(g => (place ? covers(g, place) : here.length > 0 && here.every(c => covers(g, c))))
  // A price with no city is for any city.
  const pool = there.length ? there : inLang.filter(g => citiesOf(g).length === 0)
  return pool.find(g => norm(g.category) === norm(current.category)) ?? pool[0] ?? null
}

export interface LanguageAlignment {
  days: GridDay[]
  /** Days whose guide moved to the language. */
  changed: number[]
  /** Days whose city has no guide in the language: left as they were. */
  unmatched: number[]
}

/** Every day's guide in `language`. A guide not in the rate list (a custom
 *  line) or already in the language is left alone. */
export function alignGuideLanguage(days: GridDay[], guides: RateOption[], language: string): LanguageAlignment {
  const byId = new Map(guides.map(g => [g.id, g]))
  const changed: number[] = []
  const unmatched: number[] = []
  const next = days.map(day => {
    let moved = false
    let left = false
    const items = [...guideItems(day)]
    items.forEach((item, i) => {
      const current = byId.get(item.rateId)
      if (!current || languagesOf(current).length === 0 || speaks(current, language)) return
      // Never the day's other guide a second time.
      const others = new Set(items.filter((_, n) => n !== i).map(o => o.rateId))
      const swap = counterpart(current, language, guides.filter(g => !others.has(g.id)), workPlace(current, item, guideCitiesOfDay(days, day.id)))
      if (!swap) {
        left = true
        return
      }
      moved = true
      items[i] = {
        rateId: swap.id,
        name: withGuidePlace(swap.name, splitGuidePlace(item.name).place),
        rateEur: swap.rateEur,
        rateNonEur: swap.rateNonEur,
        ...(swap.pricing_basis ? { pricingBasis: swap.pricing_basis, unitCapacity: swap.unit_capacity ?? null } : {}),
      }
    })
    if (left) unmatched.push(day.dayNumber)
    if (!moved) return day
    changed.push(day.dayNumber)
    return {
      ...day,
      slots: day.slots.map(s => (s.slotId === 'guide' ? { ...s, selectedItems: items, customAmount: 0 } : s)),
    }
  })
  return { days: changed.length ? next : days, changed, unmatched }
}
