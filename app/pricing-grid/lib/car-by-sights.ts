// ============================================
// The sightseeing car of a day read by the AI, by its sights
// ============================================
// The reader picks a car by its name; the agency says which sights each car
// covers (Rates → Transportation). Where one covers all of the day's paid
// sights, that car is the day's. A day no car covers keeps what was read.
//
// Pure: the page and the tests share it.

import type { AllRates, GridDay } from '../types'
import { carCoveringSights } from '@/lib/day-blocks/grid-apply'
import { feeSights } from './cruise-day-car'
import { optionItems } from './option-item'
import { routeKey } from './option-filters'
import { routeCards } from '@/lib/pricing/route-vehicles'

const lower = (s: string) => s.trim().toLowerCase()

export function carsBySights(days: GridDay[], rates: AllRates, pax: number): GridDay[] {
  const byId = routeCards(rates.route)
  return days.map(day => {
    const slot = day.slots.find(s => s.slotId === 'route')
    const at = slot?.selectedItems.findIndex(i => !byId.get(i.rateId)?.on_request && ['day_tour', 'half_day'].includes(byId.get(i.rateId)?.service_type ?? '')) ?? -1
    if (!slot || at < 0) return day
    const now = byId.get(slot.selectedItems[at].rateId)!
    const sights = feeSights(day, rates)
    const covers = new Set((now.covers_sights ?? []).map(lower))
    if (sights.length === 0 || sights.every(s => covers.has(lower(s)))) return day
    const car = carCoveringSights(rates, pax, now.service_type as 'day_tour' | 'half_day', day.city, sights)
    if (!car || routeKey(car) === routeKey(now)) return day
    const selectedItems = slot.selectedItems.flatMap((item, i) => (i === at ? optionItems('route', car) : [item]))
    return { ...day, slots: day.slots.map(s => (s === slot ? { ...s, selectedItems } : s)) }
  })
}
