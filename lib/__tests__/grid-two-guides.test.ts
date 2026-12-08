import { describe, it, expect } from 'vitest'
import { addSecondGuide, guideCitiesOfDay, secondGuideOptions, splitGuidePlace, withGuidePlace } from '@/app/pricing-grid/lib/two-guides'
import { alignGuideLanguage, majorityGuideLanguage } from '@/app/pricing-grid/lib/guide-language'
import { calculateDay } from '@/app/pricing-grid/lib/calculator'
import { mapServicesToSlots } from '@/app/pricing-grid/lib/slot-mapping'
import { parseStructuredItinerary } from '@/app/pricing-grid/lib/structured-itinerary'
import { readbackText } from '@/app/pricing-grid/lib/readback'
import { SLOT_DEFINITIONS, type AllRates, type GridConfig, type GridDay, type RateOption, type SelectedItem } from '@/app/pricing-grid/types'

const g = (id: string, cities: string[], language = 'English', rate = 40): RateOption =>
  ({ id, name: `${language} (egyptologist)`, rateEur: rate, rateNonEur: rate, city: cities[0], cities, language, category: 'egyptologist' } as RateOption)
const cairo = g('cai', ['Cairo'])
const aswan = g('asw', ['Aswan', 'Kom Ombo'], 'English', 45)
const luxor = g('lxr', ['Luxor'])
const cairoEs = g('cai-es', ['Cairo'], 'Spanish', 50)
const aswanEs = g('asw-es', ['Aswan', 'Kom Ombo'], 'Spanish', 55)
const guides = [cairo, aswan, luxor, cairoEs, aswanEs]
const item = (o: RateOption, name = o.name): SelectedItem => ({ rateId: o.id, name, rateEur: o.rateEur, rateNonEur: o.rateNonEur })

const day = (n: number, city: string, picked: SelectedItem[] = []): GridDay => ({
  id: `d${n}`, dayNumber: n, title: `Day ${n}`, city, description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: def.slotId === 'guide' ? picked : [], customAmount: 0 })),
})
const guidesOn = (d: GridDay) => d.slots.find(s => s.slotId === 'guide')!.selectedItems

describe('a second guide on one day', () => {
  // Philae in the morning, the Citadel in the afternoon.
  const days = [day(6, 'Aswan'), day(7, 'Cairo', [item(cairo)]), day(8, 'Cairo')]
  const cities = guideCitiesOfDay(days, 'd7')
  const two = addSecondGuide([item(cairo)], aswan, guides, cities)

  it('offers the other city first, never the guide already there', () => {
    expect(cities).toEqual(['Cairo', 'Aswan'])
    expect(secondGuideOptions(guides, item(cairo), cities).map(o => o.id)).toEqual(['asw', 'asw-es', 'cai-es'])
    expect(secondGuideOptions([cairo, luxor], item(cairo), cities).map(o => o.id)).toEqual(['lxr'])
  })

  it('names each with its city, once', () => {
    expect(two.map(i => i.name)).toEqual(['English (egyptologist) – Cairo', 'English (egyptologist) – Aswan'])
    expect(addSecondGuide([item(cairo, 'English Cairo')], aswan, guides, cities)[0].name).toBe('English Cairo')
    expect(splitGuidePlace(two[1].name)).toEqual({ name: 'English (egyptologist)', place: 'Aswan' })
    expect(withGuidePlace(two[1].name, 'Aswan')).toBe(two[1].name)
  })

  it('takes neither the same guide twice nor a third', () => {
    expect(addSecondGuide([item(cairo)], cairo, guides, cities)).toHaveLength(1)
    expect(addSecondGuide(two, luxor, guides, cities)).toBe(two)
  })

  it('charges both, once for the group', () => {
    const config = { pax: 3, passport: 'non_eu', withGuide: true, guideMode: 'spot' } as GridConfig
    expect(calculateDay(day(7, 'Cairo', two), config).groupTotal).toBe(85)
    expect(calculateDay(day(7, 'Cairo', two), { ...config, withGuide: false }).groupTotal).toBe(0)
  })

  it('a saved day opens with both', () => {
    const rows = two.map((i, n) => ({
      id: `s${n}`, service_type: 'guide', service_name: i.name, description: `[pricing-grid:guide] ${i.name}`,
      quantity: 1, rate_eur: 0, rate_non_eur: 0, unit_cost: i.rateEur, total_cost: i.rateEur, rate_id: i.rateId,
    }))
    expect(mapServicesToSlots(rows, 3).find(s => s.slotId === 'guide')!.selectedItems).toEqual(two)
  })

  it('a new language moves both and keeps their cities', () => {
    const r = alignGuideLanguage([day(7, 'Cairo', two)], guides, 'Spanish')
    expect(guidesOn(r.days[0]).map(i => [i.rateId, i.name])).toEqual([
      ['cai-es', 'Spanish (egyptologist) – Cairo'], ['asw-es', 'Spanish (egyptologist) – Aswan'],
    ])
    expect(r.changed).toEqual([7])
    expect(r.unmatched).toEqual([])
  })

  it('a city without the language keeps its guide, and the day says so', () => {
    const r = alignGuideLanguage([day(7, 'Cairo', two)], [cairo, aswan, cairoEs], 'Spanish')
    expect(guidesOn(r.days[0]).map(i => i.rateId)).toEqual(['cai-es', 'asw'])
    expect([r.changed, r.unmatched]).toEqual([[7], [7]])
  })

  it('never turns both into the same guide', () => {
    const both = g('both-es', ['Cairo', 'Aswan', 'Kom Ombo'], 'Spanish')
    const r = alignGuideLanguage([day(7, 'Cairo', two)], [cairo, aswan, both], 'Spanish')
    expect(guidesOn(r.days[0]).map(i => i.rateId)).toEqual(['both-es', 'asw'])
  })

  it('the second counts towards the trip language', () => {
    expect(majorityGuideLanguage([day(1, 'Cairo', [item(cairo)]), day(2, 'Cairo', [item(cairoEs), item(aswanEs)])], guides)).toBe('Spanish')
  })

  it('reads back from the trip as text', () => {
    const rates = { guide: guides } as unknown as AllRates
    const text = readbackText([day(7, 'Cairo', two)])
    const back = parseStructuredItinerary(text, rates, 3, () => 'x')
    expect(back.unmatched).toEqual([])
    expect(guidesOn(back.days[0]).map(i => [i.rateId, i.name])).toEqual(two.map(i => [i.rateId, i.name]))

    const three = parseStructuredItinerary(`${text}; English (egyptologist) – Luxor`, rates, 3, () => 'x')
    expect(guidesOn(three.days[0])).toHaveLength(2)
    expect(three.unmatched[0]).toContain('left out')
  })
})
