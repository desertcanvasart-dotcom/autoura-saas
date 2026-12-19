import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import type { GridDay, GridConfig, SlotValue, RateOption } from '@/app/pricing-grid/types'
import { SLOT_DEFINITIONS } from '@/app/pricing-grid/types'
import { buildGuideRateIndex, computeThroughoutGuideExtras } from '@/app/pricing-grid/lib/throughout-guide'
import { mapServicesToSlots } from '@/app/pricing-grid/lib/slot-mapping'
import { DAY_GUIDE_MEAL, guideMealNote, readGuideMealNote } from '@/app/pricing-grid/lib/guide-meals'
import { optionsOfEveryTier } from '@/app/pricing-grid/lib/rate-options'
import { samePlace } from '@/app/pricing-grid/lib/stay-changes'

// ============================================
// A paid meal for the guide, and the Giza hotels (2026-12-19)
// ============================================
// Some restaurants don't feed the guide: each meal picked can buy the
// guide's portion ("+ guide"), any guide, any group size, any day — a day
// tour too, which never takes a bed. And Steigenberger Pyramids (Giza,
// deluxe) could not be picked on a standard trip's Cairo night.

const emptySlots = (): SlotValue[] => SLOT_DEFINITIONS.map(def => ({ slotId: def.slotId, selectedItems: [], customAmount: 0 }))
function day(n: number, fills: Partial<Record<string, SlotValue['selectedItems']>>): GridDay {
  const slots = emptySlots()
  for (const [slotId, items] of Object.entries(fills)) slots.find(s => s.slotId === slotId)!.selectedItems = items!
  return { id: `d${n}`, dayNumber: n, title: `Day ${n}`, city: 'Cairo', description: '', isExpanded: false, slots }
}
const CONFIG: GridConfig = {
  pax: 5, passport: 'eu', tier: 'standard', clientType: 'b2c', withGuide: true, guideMode: 'spot',
  currency: 'EUR', marginPercent: 0, exchangeRate: null, startDate: '2027-03-12',
  clientName: '', clientEmail: '', clientPhone: '', tourName: '', nationality: '',
  itineraryId: null, itineraryCode: null, partnerId: null, partnerName: '', clientId: null,
}
const LUNCH = { rateId: 'm1', name: 'Lunch - Felfela (Cairo)', rateEur: 15, rateNonEur: 15 }
const GUIDE = { rateId: 'g1', name: 'English guide Cairo', rateEur: 60, rateNonEur: 60 }
const HOTEL: RateOption = { id: 'h1', name: 'Cairo Grand', rateEur: 55, rateNonEur: 60, guide_rate_eur: 18 }
const INDEX = buildGuideRateIndex({ accommodation: [HOTEL] })

describe('the guide\u2019s meal', () => {
  it('a day guide eats free unless the meal is ticked', () => {
    expect(computeThroughoutGuideExtras([day(1, { guide: [GUIDE], meals: [LUNCH] })], CONFIG, INDEX).extras).toEqual([])
  })

  it('ticked: one portion at the meal\u2019s price, for a group of 5, on a day tour with no bed', () => {
    const r = computeThroughoutGuideExtras([day(1, { guide: [GUIDE], meals: [{ ...LUNCH, guideMeal: true }] })], CONFIG, INDEX)
    expect(r.extras).toEqual([{ dayNumber: 1, kind: 'meal', label: 'Guide — meal (Lunch - Felfela (Cairo))', amountEur: 15, dayGuide: true }])
    expect(r.unpricedBedDays).toEqual([])
    expect(r.totalEur).toBe(15)
  })

  it('two guides that day: two portions', () => {
    const r = computeThroughoutGuideExtras([day(1, { guide: [GUIDE, { ...GUIDE, rateId: 'g2' }], meals: [{ ...LUNCH, guideMeal: true }] })], CONFIG, INDEX)
    expect(r.extras[0]).toMatchObject({ label: 'Guide — meal ×2 (Lunch - Felfela (Cairo))', amountEur: 30 })
  })

  it('travelling guide, 3 guests or fewer: on by default (as before), and can be taken off', () => {
    const cfg = { ...CONFIG, pax: 2, guideMode: 'throughout' as const }
    const on = computeThroughoutGuideExtras([day(1, { accommodation: [{ rateId: 'h1', name: 'Cairo Grand', rateEur: 55, rateNonEur: 60 }], meals: [LUNCH] })], cfg, INDEX)
    expect(on.extras.map(e => e.kind)).toEqual(['bed', 'meal'])
    expect(on.extras[1]).toEqual({ dayNumber: 1, kind: 'meal', label: 'Throughout Guide — meal (Lunch - Felfela (Cairo))', amountEur: 15 })
    const off = computeThroughoutGuideExtras([day(1, { meals: [{ ...LUNCH, guideMeal: false }] })], cfg, INDEX)
    expect(off.extras).toEqual([])
  })

  it('travelling guide, 5 guests: off by default, on when ticked', () => {
    const cfg = { ...CONFIG, guideMode: 'throughout' as const }
    expect(computeThroughoutGuideExtras([day(1, { meals: [LUNCH] })], cfg, INDEX).extras).toEqual([])
    expect(computeThroughoutGuideExtras([day(1, { meals: [{ ...LUNCH, guideMeal: true }] })], cfg, INDEX).extras[0].amountEur).toBe(15)
  })

  it('the tick is saved on the meal line and read back on reload', () => {
    expect(guideMealNote({})).toBe('')
    expect(guideMealNote({ guideMeal: true })).toBe(' |guide_meal:1')
    const slots = mapServicesToSlots([
      { service_type: 'meal', service_name: LUNCH.name, unit_cost: 15, quantity: 5, description: `[pricing-grid:meals] ${LUNCH.name}${guideMealNote({ guideMeal: true })} |rate_id:m1~lunch` },
      { service_type: 'meal', service_name: 'Dinner', unit_cost: 20, quantity: 5, description: `[pricing-grid:meals] Dinner${guideMealNote({ guideMeal: false })}` },
    ] as never, 5)
    const meals = slots.find(s => s.slotId === 'meals')!.selectedItems
    expect(meals[0]).toMatchObject({ rateId: 'm1~lunch', guideMeal: true })
    expect(meals[1].guideMeal).toBe(false)
    expect(readGuideMealNote('[pricing-grid:meals] Lunch')).toBeUndefined()
  })

  it('the guide\u2019s meal line is never read back as a meal, and a day guide\u2019s does not turn the trip into "throughout"', () => {
    const slots = mapServicesToSlots([
      { service_type: 'meal', service_name: 'Guide — meal (Lunch)', unit_cost: 15, quantity: 1, description: `[pricing-grid:throughout_guide] ${DAY_GUIDE_MEAL}` },
    ] as never, 5)
    expect(slots.find(s => s.slotId === 'meals')!.selectedItems).toEqual([])
    const save = readFileSync('app/api/pricing-grid/save/route.ts', 'utf8')
    expect(save).toContain('dayGuide ? DAY_GUIDE_MEAL : kind')
    expect(save).toContain("slot.slotId === 'meals' ? guideMealNote(item) : ''}${idNote}")
    const page = readFileSync('app/pricing-grid/page.tsx', 'utf8')
    expect(page).toContain("!d.includes(DAY_GUIDE_MEAL)")
  })
})

describe('Giza hotels and restaurants on a Cairo day; hotels of every tier', () => {
  it('Giza is Cairo', () => {
    expect(samePlace('cairo', 'Giza')).toBe(true)
    expect(samePlace('luxor', 'Giza')).toBe(false)
  })

  it('the hotel and restaurant lists match by place, and the hotel search looks in every tier', () => {
    const src = readFileSync('app/pricing-grid/components/DayRow.tsx', 'utf8')
    expect(src).toContain('return allOptions.filter(o => samePlace(accCity, o.city))')
    expect(src).toContain('return allOptions.filter(o => places.some(p => samePlace(p, o.city)))')
    expect(src).toContain(": slotId === 'accommodation' ? optionsOfEveryTier(rates, slotId)")
    const pyramids: RateOption = { id: 'sp', name: 'Steigenberger Hotel pyramids Giza (deluxe | bb)', rateEur: 250, rateNonEur: 250, city: 'Giza', tier: 'deluxe' }
    const pool = optionsOfEveryTier({ accommodation: [HOTEL], accommodation_other_tiers: [pyramids] }, 'accommodation')
    expect(pool.map(o => o.id)).toEqual(['h1', 'sp'])
  })

  it('each meal has a "Guide\u2019s meal" line, and only the \u00d7 takes a pick off', () => {
    const src = readFileSync('app/pricing-grid/components/SlotRow.tsx', 'utf8')
    expect(src).toContain('guideMeal: !on')
    expect(src).toContain('Guide&rsquo;s meal:')
    // The tag itself no longer removes on click: only its × button does.
    expect(src).not.toMatch(/<span[^>]*onClick=\{\(\) => onChange\(\{ \.\.\.value, selectedItems: value\.selectedItems\.filter/)
    expect(src).toMatch(/<button type="button" onClick=\{remove\} aria-label=/)
    expect(readFileSync('app/pricing-grid/components/DayRow.tsx', 'utf8')).toContain("guideMealDefault={def.slotId === 'meals'")
  })
})
