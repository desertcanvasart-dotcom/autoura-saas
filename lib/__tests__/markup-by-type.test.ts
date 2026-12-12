import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import {
  cleanMarkupByType, markupAdjustment, markupFor, markupTypeOfSlot, overallMarkup, readMarkupRules,
} from '@/lib/pricing/markup'
import { resolveMarginPercent } from '@/lib/pricing/resolve-margin'
import { itineraryClientTotal } from '@/lib/itinerary-client-total'
import { quotedMargin } from '@/lib/itineraries/margin'
import { calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { SLOT_DEFINITIONS, type GridConfig, type GridDay } from '@/app/pricing-grid/types'

// docs/plans/PARTNER-PRICING.md, section 2: two travellers; hotels 600, car and
// guide 300, tickets 100; hotels at 15%, car and guide at 30%, tickets at 0%.
const item = (rate: number) => ({ rateId: 'r', name: 'x', rateEur: rate, rateNonEur: rate })
const day = {
  id: 'd', dayNumber: 1, title: '', city: '', description: '', isExpanded: false,
  slots: SLOT_DEFINITIONS.map(d => ({
    slotId: d.slotId, customAmount: 0,
    selectedItems: d.slotId === 'accommodation' ? [item(300)]
      : d.slotId === 'route' ? [item(200)]
      : d.slotId === 'guide' ? [item(100)]
      : d.slotId === 'entrance_fees' ? [item(50)] : [],
  })),
} as unknown as GridDay
const config = { pax: 2, passport: 'eu', withGuide: true, marginPercent: 30 } as unknown as GridConfig
const byType = { stay: 15, tickets: 0 }

describe('the plan\'s example', () => {
  it('sells at 1,180 in the Quote Builder', () => {
    expect(calculateGrandTotals([day], { ...config, markupByType: byType })).toEqual({
      costPerPerson: 500, totalCost: 1000, marginAmount: 180, sellingPricePerPerson: 590, sellingPriceTotal: 1180,
    })
  })
  it('and as a saved trip, whose overall markup is 18%', () => {
    const lines = [
      { total_cost: 600, markup_percent: 15 }, { total_cost: 200, markup_percent: 30 },
      { total_cost: 100, markup_percent: 30 }, { total_cost: 100, markup_percent: 0 },
    ]
    expect(overallMarkup(1000, 1180, 30)).toBe(18)
    expect(itineraryClientTotal(lines, 18)).toBe(1180)
    expect(quotedMargin(lines, 18)).toMatchObject({ supplierCost: 1000, clientPrice: 1180, percent: 18 })
  })
})

describe('with no types set', () => {
  it('the price is the one markup\'s, to the cent', () => {
    const before = calculateGrandTotals([day], config)
    expect(before.sellingPriceTotal).toBe(1300)
    expect(calculateGrandTotals([day], { ...config, markupByType: null })).toEqual(before)
    expect(calculateGrandTotals([day], { ...config, markupByType: { stay: 30, guide: 30 } })).toEqual(before)
  })
  it('a line without its own markup follows the trip, and a typed price still wins', () => {
    expect(itineraryClientTotal([{ total_cost: 100 }, { total_cost: 100, markup_percent: null }], 30)).toBe(260)
    expect(itineraryClientTotal([{ total_cost: 100, client_price: 500, markup_percent: 10 }], 30)).toBe(500)
  })
})

describe('the rules', () => {
  it('0% is a markup; an unset type uses the general one', () => {
    expect(markupFor('tickets', 30, byType)).toBe(0)
    expect(markupFor('meals', 30, byType)).toBe(30)
    expect(markupAdjustment({ tickets: 100, meals: 100 }, 30, byType)).toBe(-30)
  })
  it('every slot has a type', () => {
    expect(Object.fromEntries(SLOT_DEFINITIONS.map(d => [d.slotId, markupTypeOfSlot(d.slotId)]))).toEqual({
      route: 'transport', guide: 'guide', airport_services: 'other', hotel_services: 'other', tipping: 'other',
      boat_rides: 'activities', other_group: 'other', accommodation: 'stay', entrance_fees: 'tickets',
      flights: 'flights', experiences: 'activities', meals: 'meals', water: 'other', cruise: 'cruise', other_pp: 'other',
    })
    expect(markupTypeOfSlot('constructor')).toBe('other')
  })
  it('only known types and real percentages are kept', () => {
    expect(cleanMarkupByType({ stay: '15', guide: -5, meals: 500, flights: '', tickets: null, other: true, hack: 10 })).toEqual({ stay: 15 })
    expect(cleanMarkupByType({})).toBeNull()
    expect(cleanMarkupByType([10])).toBeNull()
    expect(readMarkupRules({ general: 30, byType: { stay: 15 } })).toEqual({ general: 30, byType: { stay: 15 } })
    expect(readMarkupRules({ byType: { stay: 15 } })).toBeNull()
    expect(readMarkupRules(null)).toBeNull()
  })
})

describe('a partner with no margin', () => {
  it('gets the company\'s markup; one agreed with them wins, 0% included', () => {
    expect(resolveMarginPercent({ partnerDefault: null, tenantDefault: 30 }).marginPercent).toBe(30)
    expect(resolveMarginPercent({ partnerDefault: 0, tenantDefault: 30 })).toEqual({ marginPercent: 0, source: 'partner' })
    expect(resolveMarginPercent({ explicit: 12, partnerDefault: 20, tenantDefault: 30 }).marginPercent).toBe(12)
  })
})

describe('every query that prices a trip\'s lines', () => {
  it('reads the line\'s own markup beside its client price', () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap(f => {
      const p = path.join(dir, f)
      if (statSync(p).isDirectory()) return f === '__tests__' || f === 'node_modules' ? [] : files(p)
      return /\.tsx?$/.test(f) ? [p] : []
    })
    const missing = ['app', 'lib', 'components'].flatMap(files).flatMap(p =>
      (readFileSync(p, 'utf8').match(/['"`][^'"`]*\btotal_cost, client_price\b[^'"`]*['"`]/g) ?? [])
        .filter(q => !q.includes('markup_percent')).map(q => `${p}: ${q}`))
    expect(missing).toEqual([])
  })
})
