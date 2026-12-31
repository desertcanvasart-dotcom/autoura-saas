// ============================================
// The version without hotels: what goes, what stays
// ============================================
// docs/plans/WITH-WITHOUT-HOTEL.md. Hotel nights and hotel services go, typed
// amounts included. The ship, sleeper trains, camps, cars, airport transfers,
// lunches and dinners stay. By SLOT, never by service type: the save types a
// ship 'accommodation' too.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { writeOwnHotel, type NightProperty } from '@/lib/pricing/night-text'
import { readOwnHotels, type OwnHotelNight } from '@/lib/quotes/own-hotels'
import type { GridDay, SlotValue } from '../types'
import { dayList } from './grid-completeness'

// Rates have no property type for a desert camp: its name says it.
export const isCamp = (name: string) => /\bcamps?\b/i.test(name)
const slotOf = (day: GridDay, id: string) => day.slots.find(s => s.slotId === id)
const isFilled = (slot: SlotValue | undefined) => !!slot && (slot.selectedItems.length > 0 || slot.customAmount > 0)

export interface WithoutHotels {
  days: GridDay[]
  /** Hotel nights taken out; 0 = there is no version to make. */
  nights: number
  /** What staff should check before saving. */
  notes: string[]
}

export function removeHotels(days: GridDay[], catalog: readonly NightProperty[], words: Words = ENGLISH): WithoutHotels {
  const { t, tn } = words
  const gone = new Set<string>()
  const camps: number[] = []
  let nights = 0
  let services = 0
  const stripped = days.map(day => {
    const hotel = slotOf(day, 'accommodation')
    const camp = !!hotel?.selectedItems.some(i => isCamp(i.name))
    if (camp) camps.push(day.dayNumber)
    const goes = isFilled(hotel) && !camp
    if (goes) {
      nights++
      for (const i of hotel!.selectedItems) gone.add(i.rateId)
    }
    const extras = isFilled(slotOf(day, 'hotel_services'))
    if (extras) services++
    if (!goes && !extras) return day
    return {
      ...day,
      slots: day.slots.map(s => ((goes && s.slotId === 'accommodation') || s.slotId === 'hotel_services'
        ? { slotId: s.slotId, selectedItems: [], customAmount: 0 }
        : s)),
      ...(goes ? { ownHotel: { rateId: hotel!.selectedItems[0]?.rateId ?? null } } : {}),
    }
  })
  const written = writeOwnHotel(stripped, catalog, gone)
  return {
    days: written.days,
    nights,
    notes: [
      t('Taken out: {list}. Everything else is as in the main quote.', {
        list: tn(nights, { one: '{count} hotel night', other: '{count} hotel nights' })
          + (services ? tn(services, { one: ', and the hotel services on {count} day', other: ', and the hotel services on {count} days' }) : ''),
      }),
      t('The cars are the same. If you know where the customer is staying, check that the transfers still fit.'),
      ...(camps.length ? [`${dayList(camps, words)}: ${t('the camp stays in the price.')}`] : []),
      ...(written.changed.length ? [`${dayList(written.changed, words)}: ${t('the text named the hotel and now says "your hotel". Read it again, as it may still describe that hotel.')}`] : []),
    ],
  }
}

/** Puts the stored nights back on a reopened trip's days. */
export function withOwnHotels(days: GridDay[], raw: unknown): GridDay[] {
  const byDay = new Map(readOwnHotels(raw).map(n => [n.day, n]))
  return days.map(d => (byDay.has(d.dayNumber) ? { ...d, ownHotel: { rateId: byDay.get(d.dayNumber)!.rate_id } } : d))
}

/** The nights the save records as the customer's own; null when there are none, or staff put a hotel back on each. */
export function ownHotelNights(days: readonly GridDay[], cityOf: (dayNumber: number) => string | null | undefined): OwnHotelNight[] | null {
  const nights = days
    .filter(d => d.ownHotel && !isFilled(slotOf(d, 'accommodation')) && !isFilled(slotOf(d, 'cruise')))
    .map(d => ({ day: d.dayNumber, rate_id: d.ownHotel?.rateId ?? null, city: cityOf(d.dayNumber) ?? null }))
  return nights.length ? nights : null
}
