import { describe, it, expect } from 'vitest'
import {
  breakEvenPercent, couponProblem, coversDeparture, customerSale, markupLeft, normalizeCode, priceWithSale, promotionState, quoteSaleEnded, readPromotionInput, readQuoteSale,
  saleFields, saleLine, withoutSale, type Promotion, type SaleInput,
} from '../sale'
import { totalAfterSale, effectiveItineraryTotal } from '@/lib/itinerary-client-total'
import { mainFingerprint } from '@/lib/quotes/quote-variants'
import { quotePageState, priceFingerprint, toClientQuote } from '@/lib/quotes/quote-link'
import { itineraryBookingFacts } from '@/lib/bookings/booking-on-confirm'

const sale = (o: Partial<Promotion> = {}): Promotion => ({
  id: 'p1', name: 'Winter sale', kind: 'percent', value: 15, currency: null, starts_on: '2026-12-10', ends_on: '2026-12-20',
  travel_from: null, travel_to: null, started_at: '2026-12-09T10:00:00Z', stopped_at: null, code: null, all_tours: false, max_uses: null, ...o,
})
const couple: SaleInput & { valid_until: string | null } = {
  selling_price: 1000, price_per_person: 500, child_prices: null, num_travelers: 2, currency: 'EUR', total_cost: 770, season_percent: 0, valid_until: null,
}
const family = { ...couple, selling_price: 1250, child_prices: [{ age: 7, price: 250 }], num_travelers: 3, total_cost: 900 }

describe('when a sale is on', () => {
  it('both its days count, and only once it was started', () => {
    expect(['2026-12-09', '2026-12-10', '2026-12-20', '2026-12-21'].map(d => promotionState(sale(), d))).toEqual(['scheduled', 'live', 'live', 'ended'])
    expect(promotionState(sale({ started_at: null }), '2026-12-15')).toBe('draft')
    expect(promotionState(sale({ stopped_at: 'x' }), '2026-12-15')).toBe('stopped')
  })
  it('is for its travel dates; a trip with no date only for a sale on any', () => {
    const p = { travel_from: '2027-01-10', travel_to: '2027-02-28' }
    expect(['2027-01-09', '2027-01-10', '2027-02-28', '2027-03-01', null].map(d => coversDeparture(p, d))).toEqual([false, true, true, false, false])
    expect(coversDeparture({ travel_from: null, travel_to: null }, null)).toBe(true)
  })
})

describe('the price', () => {
  it('a percentage, and an amount per person', () => {
    expect(priceWithSale(couple, sale())).toEqual({ price: { selling_price: 850, price_per_person: 425, child_prices: null }, discount: 150 })
    expect(priceWithSale(couple, sale({ kind: 'fixed', value: 50, currency: 'EUR' }))).toEqual({ price: { selling_price: 900, price_per_person: 450, child_prices: null }, discount: 100 })
  })
  it('a child gets the same proportion, and the prices add up', () => {
    expect(priceWithSale(family, sale({ kind: 'fixed', value: 50, currency: 'EUR' }))).toEqual({
      price: { selling_price: 1125, price_per_person: 450, child_prices: [{ age: 7, price: 225 }] }, discount: 125,
    })
  })
  it('is in the currency\'s own units', () => {
    expect(priceWithSale({ ...couple, selling_price: 99_999, price_per_person: 50_000, total_cost: 1, currency: 'JPY' }, sale({ value: 33 })))
      .toMatchObject({ price: { selling_price: 66_999 }, discount: 33_000 })
  })
  it('never below cost, never in a peak season, never in another currency', () => {
    expect(priceWithSale(couple, sale({ value: 23 }))).toHaveProperty('price') // exactly at cost
    expect(priceWithSale(couple, sale({ value: 24 }))).toHaveProperty('refused')
    expect(priceWithSale(couple, sale({ kind: 'fixed', value: 600, currency: 'EUR' }))).toHaveProperty('refused')
    expect(priceWithSale({ ...couple, season_percent: 10 }, sale())).toHaveProperty('refused')
    expect(priceWithSale(couple, sale({ kind: 'fixed', value: 50, currency: 'USD' }))).toHaveProperty('refused')
  })
  it('two sales never add up: the better one for the customer', () => {
    const { fields } = saleFields(couple, [sale({ id: 'a', value: 5 }), sale({ id: 'b', kind: 'fixed', value: 60, currency: 'EUR' }), sale({ id: 'c', value: 50 })])
    expect(fields).toMatchObject({ selling_price: 880, sale: { promotion_id: 'b', discount: 120 } })
  })
  it('ends with the sale, or before when the quote does', () => {
    expect(saleFields(couple, [sale()]).fields.valid_until).toBe('2026-12-20')
    expect(saleFields({ ...couple, valid_until: '2027-01-31' }, [sale()]).fields.valid_until).toBe('2026-12-20')
    expect(saleFields({ ...couple, valid_until: '2026-12-15' }, [sale()]).fields.valid_until).toBe('2026-12-15')
  })
})

describe('taking it off', () => {
  it('gives back exactly the price and date there were', () => {
    for (const q of [couple, { ...family, valid_until: '2027-01-31' }]) {
      expect(withoutSale({ ...q, ...saleFields(q, [sale()]).fields })).toEqual({ ...q, sale: null })
    }
  })
  it('keeps an earlier date staff set meanwhile', () => {
    expect(withoutSale({ ...couple, ...saleFields(couple, [sale()]).fields, valid_until: '2026-12-12' }).valid_until).toBe('2026-12-12')
  })
  it('a quote with no sale, or one that cannot be read, is left as it is', () => {
    expect(withoutSale(couple)).toBe(couple)
    expect(readQuoteSale({ name: 'x' })).toBeNull()
    expect(readQuoteSale([])).toBeNull()
  })
})

describe('what reads the quote', () => {
  const quote = { ...couple, ...saleFields(couple, [sale()]).fields, status: 'sent', tier: 'standard' }
  it('the page closes the day after the sale, unless it was accepted', () => {
    const link = { accepted_at: null, declined_at: null, price_fingerprint: priceFingerprint(quote) }
    expect(quotePageState(link, quote, new Date('2026-12-20T20:00:00Z'))).toBe('open')
    expect(quotePageState(link, quote, new Date('2026-12-21T01:00:00Z'))).toBe('expired')
    expect(quoteSaleEnded(quote, '2026-12-20')).toBe(false)
    expect(quoteSaleEnded(quote, '2026-12-21')).toBe(true)
    expect(quoteSaleEnded({ ...quote, status: 'accepted' }, '2026-12-21')).toBe(false)
  })
  it('the customer sees the regular price and the amount off, never the cost', () => {
    const seen = toClientQuote(quote)
    expect(seen).toMatchObject({ totalPrice: 850, sale: { name: 'Winter sale', regularTotal: 1000, discount: 150, endsOn: '2026-12-20' } })
    expect(JSON.stringify(seen)).not.toContain('770')
    expect(saleLine(quote, (a, c) => `${c} ${a}`)).toBe('Winter sale: EUR 150 off the regular price of EUR 1000. Book by 20 December 2026 for this price.')
    expect(saleLine(couple, String)).toBeNull()
  })
  it('a sale on the main quote does not make its other versions out of date', () => {
    expect(mainFingerprint(quote)).toBe(mainFingerprint({ ...couple, tier: 'standard' }))
  })
})

describe('the trip\'s total: invoices, contracts, bookings', () => {
  it('is what the customer pays, until the sale ends or for good once accepted', () => {
    expect(totalAfterSale(1000, { discount: 150, until: '2026-12-20' }, '2026-12-20')).toBe(850)
    expect(totalAfterSale(1000, { discount: 150, until: '2026-12-20' }, '2026-12-21')).toBe(1000)
    expect(totalAfterSale(1000, { discount: 150, until: null }, '2030-01-01')).toBe(850)
    expect(totalAfterSale(1000, null)).toBe(1000)
    expect(totalAfterSale(100, { discount: 150 })).toBe(100)
    expect(effectiveItineraryTotal({ total_cost: 0, margin_percent: 25, sale: { discount: 150 } }, [{ total_cost: 800 }])).toBe(850)
  })
  it('and a booking made from the trip', () => {
    const trip = { start_date: '2027-01-01', end_date: '2027-01-02', num_adults: 2, selling_price: 1000, currency: 'EUR', sale: { discount: 150 } }
    expect(itineraryBookingFacts(trip)).toMatchObject({ ok: true, value: { total_amount: 850 } })
  })
})

describe('Settings', () => {
  it('shows what is left of the markup, and where cost is reached', () => {
    expect(markupLeft(30, 10)).toBe(17)
    expect(breakEvenPercent(30)).toBe(23.07)
  })
  it('checks what was typed', () => {
    const ok = { name: ' Flash ', kind: 'percent', value: '12.5', starts_on: '2026-12-10', ends_on: '2026-12-11', travel_from: '', travel_to: '' }
    expect(readPromotionInput(ok)).toEqual({ input: { name: 'Flash', kind: 'percent', value: 12.5, currency: null, starts_on: '2026-12-10', ends_on: '2026-12-11', travel_from: null, travel_to: null, code: null, all_tours: false, max_uses: null } })
    for (const wrong of [{ name: ' ' }, { value: '' }, { value: 0 }, { value: -5 }, { value: 100 }, { kind: 'fixed', currency: '' }, { starts_on: '2026-02-30' },
      { ends_on: '' }, { ends_on: '2026-12-09' }, { travel_from: 'soon' }, { travel_from: '2027-02-01', travel_to: '2027-01-01' }]) {
      expect(readPromotionInput({ ...ok, ...wrong }), JSON.stringify(wrong)).toHaveProperty('error')
    }
  })
})

describe('coupons', () => {
  const coupon = (o: Partial<Promotion> = {}) => sale({ id: 'c1', name: 'News offer', code: 'NEWS10', value: 10, ...o })
  const check = { today: '2026-12-15', tourId: 'tour-a', departure: '2027-01-10', tours: ['tour-a'], uses: 0, usesByClient: 0 }

  it('a code is kept in capitals, without spaces', () => {
    expect([' news10 ', 'win ter-2', 'ab', 'x!y', ''].map(normalizeCode)).toEqual(['NEWS10', 'WINTER-2', null, null, null])
  })
  it('works on its tours, on its days and travel dates, until used up, once per customer', () => {
    expect(couponProblem(coupon(), check)).toBeNull()
    expect(couponProblem(coupon(), { ...check, today: '2026-12-09' })).toMatch(/not started/)
    expect(couponProblem(coupon(), { ...check, today: '2026-12-21' })).toMatch(/ended/)
    expect(couponProblem(coupon({ stopped_at: 'x' }), check)).toMatch(/ended/)
    expect(couponProblem(coupon(), { ...check, tourId: 'tour-b' })).toMatch(/not for this tour/)
    expect(couponProblem(coupon(), { ...check, tourId: null })).toMatch(/say which tour/)
    expect(couponProblem(coupon({ all_tours: true }), { ...check, tourId: null, tours: [] })).toBeNull()
    expect(couponProblem(coupon({ travel_to: '2027-01-01' }), check)).toMatch(/travel date/)
    expect(couponProblem(coupon({ max_uses: 3 }), { ...check, uses: 2 })).toBeNull()
    expect(couponProblem(coupon({ max_uses: 3 }), { ...check, uses: 3 })).toMatch(/used up/)
    expect(couponProblem(coupon(), { ...check, usesByClient: 1 })).toMatch(/already used/)
  })
  it('never adds to a sale: the better of the two', () => {
    const better = saleFields(couple, [sale({ value: 15 }), coupon({ value: 10 })]).fields.sale!
    expect([better.name, better.code]).toEqual(['Winter sale', null])
    const coupons = saleFields(couple, [sale({ value: 5 }), coupon({ value: 10 })]).fields.sale!
    expect([coupons.code, coupons.discount]).toEqual(['NEWS10', 100])
  })
  it('the same rules as a sale: never in a peak season or below cost', () => {
    expect(saleFields({ ...couple, season_percent: 10 }, [coupon()]).fields.sale).toBeNull()
    expect(saleFields(couple, [coupon({ value: 30 })]).fields.sale).toBeNull()
  })
  it('the customer sees the code it was given', () => {
    const { fields } = saleFields(couple, [coupon()])
    expect(customerSale(fields)!.name).toBe('News offer (code NEWS10)')
    expect(readQuoteSale(JSON.parse(JSON.stringify(fields.sale)))!.code).toBe('NEWS10')
    expect(readQuoteSale({ ...fields.sale, code: undefined })!.code).toBeNull()
  })
  it('Settings reads a coupon: a code, an optional limit, "all tours"', () => {
    const base = { name: 'N', kind: 'percent', value: 10, starts_on: '2026-12-10', ends_on: '2026-12-20' }
    expect(readPromotionInput({ ...base, coupon: true, code: ' news10', max_uses: '20', all_tours: true })).toEqual({
      input: expect.objectContaining({ code: 'NEWS10', max_uses: 20, all_tours: true }),
    })
    expect(readPromotionInput({ ...base, coupon: true, code: 'x' })).toEqual({ error: expect.stringMatching(/WINTER10/) })
    expect(readPromotionInput({ ...base, coupon: true, code: 'OK1', max_uses: '2.5' })).toEqual({ error: expect.stringMatching(/whole number/) })
    expect(readPromotionInput({ ...base, code: 'IGNORED', all_tours: true, max_uses: 4 })).toEqual({
      input: expect.objectContaining({ code: null, all_tours: false, max_uses: null }),
    })
  })
})
