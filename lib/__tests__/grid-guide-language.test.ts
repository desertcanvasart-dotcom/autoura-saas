import { describe, it, expect } from 'vitest'
import { alignGuideLanguage, daysNotInLanguage, guideLanguages, majorityGuideLanguage } from '@/app/pricing-grid/lib/guide-language'
import { SLOT_DEFINITIONS, type GridDay, type RateOption } from '@/app/pricing-grid/types'

const g = (id: string, city: string, language: string, category = 'Egyptologist', rate = 50): RateOption =>
  ({ id, name: `${language} (${category})`, rateEur: rate, rateNonEur: rate, city, language, category } as RateOption)
const guides = [
  g('cai-en', 'Cairo', 'English'), g('cai-es', 'Cairo', 'Spanish', 'Egyptologist', 55),
  g('cai-es-a', 'Cairo', 'Spanish', 'Assistant', 20), g('cai-en-a', 'Cairo', 'English', 'Assistant', 18),
  g('lxr-en', 'Luxor', 'English'), g('lxr-es', 'Luxor', 'Spanish'),
  g('asw-en', 'Aswan', 'English'),
]
const day = (n: number, guideId: string | null): GridDay => ({
  id: `d${n}`, dayNumber: n, title: `Day ${n}`, city: '', description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(def => ({
    slotId: def.slotId,
    selectedItems: def.slotId === 'guide' && guideId ? [{ rateId: guideId, name: guideId, rateEur: 1, rateNonEur: 1 }] : [],
    customAmount: 0,
  })),
})
const guideOn = (d: GridDay) => d.slots.find(s => s.slotId === 'guide')!.selectedItems[0]?.rateId

describe('one guide language for the trip', () => {
  // The reported trip: Spanish on some days, English on others.
  const mixed = [day(1, null), day(2, 'cai-es'), day(3, 'cai-en'), day(4, 'lxr-es'), day(5, 'asw-en')]

  it('the languages on offer, and the one most days have', () => {
    expect(guideLanguages(guides)).toEqual(['English', 'Spanish'])
    expect(majorityGuideLanguage(mixed, guides)).toBe('Spanish')
    expect(majorityGuideLanguage([day(1, null)], guides)).toBeNull()
  })

  it('moves every day to the language, same city and kind; a city without one keeps its guide', () => {
    const r = alignGuideLanguage(mixed, guides, 'Spanish')
    expect(r.days.map(guideOn)).toEqual([undefined, 'cai-es', 'cai-es', 'lxr-es', 'asw-en'])
    expect(r.changed).toEqual([3])
    expect(r.unmatched).toEqual([5])
    expect(r.days[2].slots.find(s => s.slotId === 'guide')!.selectedItems[0]).toMatchObject({ rateId: 'cai-es', rateEur: 55 })
  })

  it('an assistant stays an assistant', () => {
    const r = alignGuideLanguage([day(1, 'cai-es-a')], guides, 'English')
    expect(r.days.map(guideOn)).toEqual(['cai-en-a'])
  })

  it('nothing to move: the same days back', () => {
    const days = [day(1, 'cai-en')]
    expect(alignGuideLanguage(days, guides, 'English').days).toBe(days)
  })

  describe('the guide is replaced where they work that day', () => {
    const many = (id: string, language: string, cities: string[]) => ({ ...g(id, cities[0], language), cities })
    const en = many('en', 'English', ['Cairo', 'Fayoum', 'Beni Suef'])
    const ja = many('ja', 'Japanese', ['Cairo', 'Luxor'])
    const on = (n: number, city: string, id: string) => ({ ...day(n, id), city })

    it('a guide who covers the day’s city is enough, whatever else the first one covers', () => {
      const r = alignGuideLanguage([on(1, 'Cairo', 'en'), on(2, 'Giza', 'en'), on(3, 'Fayoum', 'en')], [en, ja], 'Japanese')
      expect(r.days.map(guideOn)).toEqual(['ja', 'ja', 'en'])
      expect(r.unmatched).toEqual([3])
      expect(daysNotInLanguage(r.days, [en, ja], 'Japanese')).toEqual([3])
    })

    it('a guide from the city the day leaves is replaced there', () => {
      const asw = many('asw', 'English', ['Aswan'])
      const days = [on(1, 'Aswan', 'asw'), on(2, 'Cairo', 'asw')]
      const r = alignGuideLanguage(days, [asw, ja, many('es', 'Spanish', ['Cairo']), many('es-asw', 'Spanish', ['Aswan'])], 'Spanish')
      expect(r.days.map(guideOn)).toEqual(['es-asw', 'es-asw'])
    })

    it('a price for any city stands in only when the city has none of its own', () => {
      const any = { ...g('any', '', 'Japanese'), cities: [] }
      expect(alignGuideLanguage([on(1, 'Cairo', 'en')], [en, any, ja], 'Japanese').days.map(guideOn)).toEqual(['ja'])
      expect(alignGuideLanguage([on(1, 'Fayoum', 'en')], [en, any, ja], 'Japanese').days.map(guideOn)).toEqual(['any'])
    })
  })
})
