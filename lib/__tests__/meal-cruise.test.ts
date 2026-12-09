import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { MEAL_CRUISE, titleSaysAboard } from '@/lib/pricing/meal-cruise'
import { cleanRequestItems } from '@/lib/requests/checklist'

// ITN-S-2026-9303 (2026-12-09): day 3's title ended "Sunset Nile Dinner
// Cruise", so the grid took a Cairo touring day for a day on a ship and hid
// its restaurants, hotel and experiences; the parser and the request list
// both sorted the dinner cruise as a cruise and priced no meal.

describe('a dinner cruise is a meal, not a day aboard', () => {
  it('a touring day ending with a dinner or sunset cruise is not aboard', () => {
    for (const t of [
      'Full Day Cairo Tour - Museum, Markets & Sunset Nile Dinner Cruise',
      'Cairo by night: dinner cruise on the Nile',
      'Luxor West Bank and a sunset felucca',
      'Old Cairo and a Nile lunch cruise',
      'Evening Nile cruise with dinner and show',
      'Cruise dinner and belly dance in Cairo',
    ]) expect(titleSaysAboard(t), t).toBe(false)
  })

  it('a day on a Nile cruise ship still is', () => {
    for (const t of [
      'Nile Cruise - Edfu and Kom Ombo',
      'Sailing to Esna',
      'Aswan Sightseeing - Cruise',
      'On board: Kom Ombo temple',
      'Cruising to Edfu, sunset felucca at Aswan',
      'Embark the cruise in Luxor, dinner cruise style buffet on board',
    ]) expect(titleSaysAboard(t), t).toBe(true)
  })

  it('a day that says nothing of a ship is not aboard', () => {
    expect(titleSaysAboard('Full Day Giza Tour')).toBe(false)
    expect(titleSaysAboard(null)).toBe(false)
  })

  it('names the meal cruises and nothing else', () => {
    expect(MEAL_CRUISE.test('Nile Dinner Cruise — Buffet')).toBe(true)
    expect(MEAL_CRUISE.test('Nile Maxim Dinner Cruise')).toBe(true)
    expect(MEAL_CRUISE.test('4-night Nile cruise Luxor to Aswan')).toBe(false)
    expect(MEAL_CRUISE.test('3 night cruise from Aswan')).toBe(false)
  })
})

describe('the request list', () => {
  it('a dinner cruise the reading called a cruise becomes a meal', () => {
    const [item] = cleanRequestItems([{ kind: 'cruise', label: 'Sunset Nile dinner cruise', quote: '24 full day tour with sunset nile dinner cruise', day: 3, names: ['Nile Dinner Cruise'] }])
    expect(item.kind).toBe('meal')
    expect(item.day).toBe(3)
  })

  it('a real cruise stays a cruise', () => {
    const [item] = cleanRequestItems([{ kind: 'cruise', label: '4-night Nile cruise', quote: 'a nile cruise from luxor to aswan', day: 2, names: [] }])
    expect(item.kind).toBe('cruise')
  })
})

describe('where the rule is used', () => {
  const src = (p: string) => readFileSync(p, 'utf8')

  it('the grid decides a day aboard by the shared rule', () => {
    const s = src('app/pricing-grid/components/DayRow.tsx')
    expect(s).toMatch(/const isCruiseDay = isAboard\(day\) \|\| titleSaysAboard\(/)
    expect(s).not.toMatch(/\/cruise\|sailing\|on board\/i\.test\(day\.title/)
  })

  it('the parser and the request reading are told', () => {
    expect(src('app/api/pricing-grid/parse/route.ts')).toMatch(/dinner, lunch or sunset cruise[^\n]*is a MEAL/)
    expect(src('lib/ai/request-reading.ts')).toMatch(/dinner, lunch or sunset cruise[^\n]*is a meal, not a cruise/)
  })
})
