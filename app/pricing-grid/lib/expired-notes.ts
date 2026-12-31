// ============================================
// The grid's prices used outside their dates
// ============================================
// The same rule the send asks by (lib/pricing/expired-prices), on what is
// picked now, so staff see it while they price.

import { ENGLISH, type TripWords } from '@/lib/i18n/core'
import type { GridDay, RateOption } from '../types'
import { nightDate } from '@/lib/rates/night-rates'
import { validityNote } from '@/lib/pricing/expired-prices'

/** The slots priced from a dated list. */
export const DATED_SLOTS = ['guide', 'meals', 'entrance_fees', 'boat_rides', 'experiences'] as const

export interface ExpiredNote { dayNumber: number; name: string; note: string }

export const optionNote = (o: Pick<RateOption, 'valid_from' | 'valid_to'> | undefined, date: string | null | undefined, words: TripWords = ENGLISH): string | null =>
  o ? validityNote({ from: o.valid_from ?? null, to: o.valid_to ?? null }, date, words) : null

export function expiredNotes(days: readonly GridDay[], rates: Partial<Record<(typeof DATED_SLOTS)[number], RateOption[]>>, startDate: string | null | undefined, withGuide = true, words: TripWords = ENGLISH): ExpiredNote[] {
  const out: ExpiredNote[] = []
  for (const slotId of DATED_SLOTS) {
    if (slotId === 'guide' && !withGuide) continue
    const byId = new Map((rates[slotId] ?? []).map(o => [o.id, o]))
    for (const day of days) {
      const date = nightDate(startDate, day.dayNumber)
      for (const item of day.slots.find(s => s.slotId === slotId)?.selectedItems ?? []) {
        const note = optionNote(byId.get(item.rateId), date, words)
        if (note) out.push({ dayNumber: day.dayNumber, name: item.name, note })
      }
    }
  }
  return out.sort((a, b) => a.dayNumber - b.dayNumber)
}
