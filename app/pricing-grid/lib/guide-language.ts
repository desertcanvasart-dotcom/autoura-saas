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
import { splitGuidePlace, withGuidePlace } from './two-guides'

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

/** The guide in `language` that stands in for `current`: same city and kind,
 *  else same city. Null when the city has no guide in that language. */
export function counterpart(current: RateOption, language: string, guides: RateOption[]): RateOption | null {
  const here = citiesOf(current).map(norm)
  const sameCity = (g: RateOption) => {
    const there = citiesOf(g).map(norm)
    return here.length === 0 ? there.length === 0 : here.every(c => there.includes(c))
  }
  const inLang = guides.filter(g => speaks(g, language) && sameCity(g))
  return inLang.find(g => norm(g.category) === norm(current.category)) ?? inLang[0] ?? null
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
      const swap = counterpart(current, language, guides.filter(g => !others.has(g.id)))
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
