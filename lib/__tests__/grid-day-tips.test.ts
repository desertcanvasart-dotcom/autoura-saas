import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
import { followTips, setTips, tipsForDays, tipsHere } from '@/app/pricing-grid/lib/day-tips'
import type { AllRates, GridDay, RateOption, SelectedItem } from '@/app/pricing-grid/types'

// An arrival day got no airport driver tip, and the list said "No options for
// this city": tips were offered by the wording of their names, and picked by
// the AI's guess (operator, 2026-12-15). They now follow the agency's tip sheet.

const tip = (id: string, role: string, context: string, unit: string, city?: string): RateOption =>
  ({ id, name: id, rateEur: 4, rateNonEur: 4, tip_role: role, tip_context: context, tip_unit: unit, city })
const car = (id: string, service_type: string, origin_city: string) =>
  ({ id, name: id, rateEur: 30, rateNonEur: 30, service_type, origin_city }) as RateOption

const rates = {
  tipping: [
    tip('TIP-DRIVER-AIRPORT-CAI', 'driver', 'airport', 'per_service', 'Cairo'),
    tip('TIP-DRIVER-AIRPORT-LUXOR', 'driver', 'airport', 'per_service', 'Luxor'),
    tip('REST-CAI', 'restaurant', 'restaurant', 'per_service', 'Cairo'),
    tip('REST-LXR', 'restaurant', 'restaurant', 'per_service', 'Luxor'),
    tip('FELUCCA', 'boat_crew', 'felucca', 'per_service', 'Cairo'),
  ],
  route: [car('AIR-CAI', 'airport_transfer', 'Cairo'), car('AIR-LXR', 'airport_transfer', 'Luxor'), car('TOUR-CAI', 'day_tour', 'Cairo')],
} as unknown as AllRates

const item = (rateId: string): SelectedItem => ({ rateId, name: rateId, rateEur: 1, rateNonEur: 1 })
const day = (n: number, city: string, picks: Record<string, string[]>, more: Partial<GridDay> = {}): GridDay => ({
  id: `d${n}`, dayNumber: n, title: '', city, description: '', isExpanded: false,
  slots: ['route', 'guide', 'airport_services', 'hotel_services', 'tipping', 'accommodation', 'entrance_fees', 'meals', 'cruise']
    .map(slotId => ({ slotId, customAmount: 0, selectedItems: (picks[slotId] ?? []).map(item) })),
  ...more,
})
const tips = (d: GridDay) => d.slots.find(s => s.slotId === 'tipping')!.selectedItems.map(i => i.rateId)

describe('a day is tipped by what happens on it', () => {
  it('arrival: the airport driver, in the city landed in', () => {
    expect(tips(setTips([day(1, 'Cairo', { route: ['AIR-CAI'] }, { dayType: 'arrival' })], rates)[0])).toEqual(['TIP-DRIVER-AIRPORT-CAI'])
  })
  it('a tour day with lunch: the restaurant, and not the airport driver the AI guessed', () => {
    const d = day(2, 'Cairo', { route: ['TOUR-CAI'], meals: ['L'], tipping: ['TIP-DRIVER-AIRPORT-CAI', 'REST-LXR'] })
    expect(tips(setTips([d], rates)[0])).toEqual(['REST-CAI'])
  })
  it('a flight between two cities: a driver in each', () => {
    expect(tips(setTips([day(3, 'Luxor', { route: ['AIR-CAI', 'AIR-LXR'] })], rates)[0]).sort())
      .toEqual(['TIP-DRIVER-AIRPORT-CAI', 'TIP-DRIVER-AIRPORT-LUXOR'])
  })
  it('met at the airport with no car of ours: no driver to tip', () => {
    expect(tips(setTips([day(1, 'Cairo', { airport_services: ['MEET'] })], rates)[0])).toEqual([])
  })
  it('two restaurant meals: two tips', () => {
    expect(tips(setTips([day(2, 'Cairo', { meals: ['L', 'D'] })], rates)[0])).toEqual(['REST-CAI', 'REST-CAI'])
  })
  it('Giza is served from Cairo', () => {
    expect(tips(setTips([day(2, 'Giza', { meals: ['L'] })], rates)[0])).toEqual(['REST-CAI'])
  })
  it('a tip the rule cannot count stays as read; a typed amount is left alone', () => {
    expect(tips(setTips([day(2, 'Cairo', { tipping: ['FELUCCA'] })], rates)[0])).toEqual(['FELUCCA'])
    const d = day(2, 'Cairo', { meals: ['L'] })
    d.slots.find(s => s.slotId === 'tipping')!.customAmount = 9
    expect(setTips([d], rates)[0]).toBe(d)
  })
  it('a sailing is tipped once, on its first night', () => {
    const r = { ...rates, tipping: [tip('CREW', 'boat_crew', 'cruise', 'per_cruise')] } as AllRates
    const due = tipsForDays([1, 2, 3].map(n => day(n, 'Luxor', { cruise: ['SHIP'] })), r)
    expect([1, 2, 3].map(n => due.get(`d${n}`)!.length)).toEqual([1, 0, 0])
  })
})

describe('a change moves only its own tip', () => {
  it('a block laid on the day brings its tip', () => {
    const before = day(1, 'Cairo', {}), after = day(1, 'Cairo', { route: ['AIR-CAI'] })
    expect(tips(followTips([before], [after], rates)[0])).toEqual(['TIP-DRIVER-AIRPORT-CAI'])
  })
  it('the car taken off takes its tip, and a tip added by hand stays', () => {
    const before = day(1, 'Cairo', { route: ['AIR-CAI'], tipping: ['TIP-DRIVER-AIRPORT-CAI', 'FELUCCA'] })
    const after = day(1, 'Cairo', { tipping: ['TIP-DRIVER-AIRPORT-CAI', 'FELUCCA'] })
    expect(tips(followTips([before], [after], rates)[0])).toEqual(['FELUCCA'])
  })
  it('a tip removed by hand does not come back when something else changes', () => {
    const before = day(1, 'Cairo', { route: ['AIR-CAI'] }), after = day(1, 'Cairo', { route: ['AIR-CAI'], meals: ['L'] })
    expect(tips(followTips([before], [after], rates)[0])).toEqual(['REST-CAI'])
  })
})

describe('the list offers the tips of the day’s cities, whatever their names say', () => {
  it('by city', () => {
    expect(tipsHere(rates.tipping, ['cairo']).map(t => t.id)).toEqual(['TIP-DRIVER-AIRPORT-CAI', 'REST-CAI', 'FELUCCA'])
    expect(tipsHere([...rates.tipping, tip('ANY', 'guide', 'day_tour', 'per_day')], ['aswan']).map(t => t.id)).toEqual(['ANY'])
  })
})

describe('the Quote Builder uses them', () => {
  const src = (p: string) => readFileSync(`app/pricing-grid/${p}`, 'utf8')
  it('on a read trip, a block, the airport ticks and a change by hand', () => {
    expect(src('page.tsx')).toContain('setTips(stays.days, rates, guideLanguage)')
    expect(src('page.tsx').match(/followTips\(/g)!.length).toBeGreaterThanOrEqual(6)
  })
  it('an open list closes on a click outside and on Escape', () => {
    expect(src('components/SlotRow.tsx')).toContain("addEventListener('pointerdown', onDown)")
    expect(src('components/SlotRow.tsx')).toContain("e.key === 'Escape'")
  })
})

// The owner tips Japanese-speaking guides only, $30 a day (2026-12-15).
describe('a tip for one guide language', () => {
  const guide = (id: string, languages: string[]) => ({ id, name: id, rateEur: 50, rateNonEur: 50, city: 'Cairo', language: languages[0], languages }) as RateOption
  const withGuides = {
    ...rates,
    tipping: [...rates.tipping, { ...tip('TIP-GUIDE-JA', 'guide', 'day_tour', 'per_day'), tip_language: 'Japanese' }],
    guide: [guide('EN', ['English']), guide('JA', ['Japanese']), guide('BOTH', ['English', 'Japanese'])],
  } as unknown as AllRates
  it('a Japanese-speaking guide is tipped; another guide, or no guide, is not', () => {
    const of = (picks: Record<string, string[]>) => tips(setTips([day(1, 'Cairo', picks)], withGuides)[0])
    expect(of({ guide: ['JA'] })).toEqual(['TIP-GUIDE-JA'])
    expect(of({ guide: ['EN'] })).toEqual([])
    expect(of({ entrance_fees: ['F'] })).toEqual([])
  })
  it('one price for several languages follows the trip\'s language', () => {
    const d = [day(1, 'Cairo', { guide: ['BOTH'] })]
    expect(tips(setTips(d, withGuides, 'Japanese')[0])).toEqual(['TIP-GUIDE-JA'])
    expect(tips(setTips(d, withGuides, 'English')[0])).toEqual([])
  })
  it('changing the guide\'s language brings the tip and takes it away', () => {
    const en = day(1, 'Cairo', { guide: ['EN'] }), ja = day(1, 'Cairo', { guide: ['JA'] })
    const tipped = followTips([en], [ja], withGuides, 'Japanese', 'English')
    expect(tips(tipped[0])).toEqual(['TIP-GUIDE-JA'])
    expect(tips(followTips(tipped, [day(1, 'Cairo', { guide: ['EN'], tipping: ['TIP-GUIDE-JA'] })], withGuides, 'English', 'Japanese')[0])).toEqual([])
  })
})
