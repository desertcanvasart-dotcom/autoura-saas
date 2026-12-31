// ============================================
// What the parser understood — read back, day by day
// ============================================
// A parse used to land straight in the grid: a wrong transfer or a hotel on
// the wrong tier showed only once someone opened each day's dropdowns. This
// writes the grid back as plain lines — "Transport: Cairo Airport Transfer
// (sedan)", "Hotel: Marriott Mena House (luxury | BB)" — so a misreading is
// seen in seconds, before pricing. Built from the grid as it stands, so it
// follows the day-block match and every edit after the parse.

import { isNoVehicle } from '@/lib/pricing/route-vehicles'
import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import type { AirportChoice } from '@/lib/package-types'
import { customAmountSold, soldItems } from './guide-rule'
import { SLOT_DEFINITIONS, type GridDay, type SelectedItem } from '../types'

/** "pick-up and drop-off", "drop-off", "none": as the itinerary format reads it. */
export const airportWords = (a: AirportChoice) => [a.pickup && 'pick-up', a.dropoff && 'drop-off'].filter(Boolean).join(' and ') || 'none'

export interface ReadbackDay {
  title: string
  lines: string[]
}

export interface ReadbackHeader {
  packageName?: string | null
  airport?: AirportChoice | null
  tier?: string | null
  pax?: number | null
  startDate?: string | null
  withGuide?: boolean
}

/** The slot names a person writes in an itinerary, not the grid's column titles. */
const WORD: Record<string, string> = {
  route: msg('Transport'),
  accommodation: msg('Hotel'),
  entrance_fees: msg('Entrances'),
}

const vehicleOf = (rateId: string) => {
  if (isNoVehicle(rateId)) return ''
  const sep = rateId.indexOf('__')
  return sep === -1 ? '' : rateId.slice(sep + 2).replace(/-[px]\d+$/, '').replace(/[-_]+/g, ' ')
}

const itemText = (slotId: string, it: SelectedItem) => {
  const vehicle = slotId === 'route' ? vehicleOf(it.rateId) : ''
  return vehicle && !it.name.toLowerCase().includes(vehicle) ? `${it.name} (${vehicle})` : it.name
}

/** With the guide switched off, the guide is not read back: it is not sold. */
export function readbackDays(days: GridDay[], withGuide = true, { t }: Words = ENGLISH): ReadbackDay[] {
  return days.map(day => {
    const lines: string[] = []
    for (const def of SLOT_DEFINITIONS) {
      const slot = day.slots.find(s => s.slotId === def.slotId)
      if (!slot || def.slotId === 'water') continue
      const word = t(WORD[def.slotId] ?? def.label)
      // The single supplement rides with the hotel; it is not a second hotel.
      const items = soldItems(slot, withGuide).filter(it => !it.rateId.endsWith('_supp'))
      if (items.length > 0) lines.push(`${word}: ${items.map(it => itemText(def.slotId, it)).join('; ')}`)
      else if (def.selectionMode === 'custom' && slot.customAmount > 0 && customAmountSold(def.slotId, withGuide)) lines.push(`${word}: ${t('amount entered')} (${slot.customAmount})`)
    }
    const city = day.city ? ` — ${day.city}` : ''
    return {
      title: `${t('Day {n}', { n: day.dayNumber })}${city}`,
      lines: lines.length > 0 ? lines : [t('Nothing selected')],
    }
  })
}

export function readbackText(days: GridDay[], header: ReadbackHeader = {}): string {
  const top = [
    header.packageName && `Package: ${header.packageName}`,
    header.airport && `Airport: ${airportWords(header.airport)}`,
    header.tier && `Tier: ${header.tier}`,
    header.pax && `Travellers: ${header.pax}`,
    header.startDate && `Start: ${header.startDate}`,
  ].filter(Boolean).join('\n')
  const body = readbackDays(days, header.withGuide ?? true).map(d => [d.title, ...d.lines].join('\n')).join('\n\n')
  return top ? `${top}\n\n${body}` : body
}
