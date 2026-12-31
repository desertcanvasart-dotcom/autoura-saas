// ============================================
// A stay across two price periods, in words
// ============================================
// Each night is priced at its own date (lib/rates/night-rates). Where that
// gives one hotel or ship two prices in one stay, or none for a night, the
// Quote Builder says so: the figures would look like a mistake otherwise.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { nightDate, priceOn } from '@/lib/rates/night-rates'
import type { AllRates, GridDay, PassportType, RateOption } from '../types'
import { dayList } from './grid-completeness'
import { optionsOfEveryTier } from './rate-options'
import { isStaySlot } from './single-supplement'

export interface StayPeriod { days: number[]; from: string; to: string; price: number; period: string | null }
export interface StayNotes {
  /** Stays with more than one price. */
  crossing: Array<{ name: string; parts: StayPeriod[] }>
  /** Nights no period covers: they have no price. */
  gaps: Array<{ name: string; days: number[]; dates: string[] }>
}

const shortName = (o: { name: string }) => o.name.replace(/\s*\([^()]*\)\s*$/, '')

export function stayNotes(days: readonly GridDay[], rates: Partial<AllRates>, startDate: string | null | undefined, passport: PassportType): StayNotes {
  const options = new Map<string, RateOption>()
  for (const slotId of ['accommodation', 'cruise']) {
    for (const o of [...optionsOfEveryTier(rates, slotId), ...((rates as Record<string, RateOption[] | undefined>)[`${slotId}_other_tiers`] ?? [])]) options.set(o.id, o)
  }
  const stays: Array<{ id: string; opt: RateOption; parts: StayPeriod[]; last: number }> = []
  const gaps = new Map<string, { name: string; days: number[]; dates: string[] }>()

  for (const day of days) {
    const date = nightDate(startDate, day.dayNumber)
    if (!date) break
    for (const slot of day.slots) {
      if (!isStaySlot(slot.slotId) || slot.customAmount > 0) continue
      const opt = options.get(slot.selectedItems[0]?.rateId ?? '')
      if (!opt) continue
      const price = priceOn(opt, date)
      if (price === undefined) continue
      if (price === null) {
        const gap = gaps.get(opt.id) ?? { name: shortName(opt), days: [], dates: [] }
        gap.days.push(day.dayNumber)
        gap.dates.push(date)
        gaps.set(opt.id, gap)
        continue
      }
      const amount = passport === 'eu' ? price.rateEur : price.rateNonEur
      let stay = stays.find(s => s.id === opt.id && s.last === day.dayNumber - 1)
      if (!stay) stays.push(stay = { id: opt.id, opt, parts: [], last: 0 })
      stay.last = day.dayNumber
      const part = stay.parts[stay.parts.length - 1]
      if (part && part.price === amount) {
        part.days.push(day.dayNumber)
        part.to = date
      } else {
        stay.parts.push({ days: [day.dayNumber], from: date, to: date, price: amount, period: price.name ?? null })
      }
    }
  }
  return {
    crossing: stays.filter(s => s.parts.length > 1).map(s => ({ name: shortName(s.opt), parts: s.parts })),
    gaps: [...gaps.values()],
  }
}

/** "Days 1 and 2: 90.00 (Winter)". */
export const partText = (p: StayPeriod, money: (n: number) => string, words: Words = ENGLISH): string =>
  `${dayList(p.days, words)}: ${money(p.price)}${p.period ? ` (${p.period})` : ''}`
