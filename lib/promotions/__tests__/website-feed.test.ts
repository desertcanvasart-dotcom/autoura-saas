import { describe, it, expect } from 'vitest'
import { startOfDay, websiteCoupon, websiteSales, type CouponRow, type SaleRow } from '@/lib/promotions/website-feed'

// Stage 2: what the company's own website is told about the sales on today.

const tour = (id: string, code: string | null = `T-${id}`) => ({ id, code, name: `Tour ${id}` })
const sale = (o: Partial<SaleRow>): SaleRow => ({
  id: 's1', name: 'Winter sale', kind: 'percent', value: 10, currency: null,
  starts_on: '2027-01-10', ends_on: '2027-01-31', travel_from: null, travel_to: null,
  started_at: '2027-01-01T08:00:00Z', stopped_at: null, code: null, all_tours: false, max_uses: null, tours: [tour('a')], ...o,
})
const run = (rows: SaleRow[], markups = [30]) => websiteSales(rows, { today: '2027-01-15', timeZone: 'Africa/Cairo', markups })

describe('the sales the website gets', () => {
  it('a live sale, with its tours by code and the moments it starts and ends in the company clock', () => {
    const out = run([sale({})])
    expect(out.sales).toHaveLength(1)
    expect(out.sales[0]).toMatchObject({
      name: 'Winter sale', kind: 'percent', value: 10, tours: [{ code: 'T-a', name: 'Tour a' }],
      startsAt: '2027-01-09T22:00:00.000Z', endsAt: '2027-01-31T22:00:00.000Z', minPrice: null,
    })
  })

  it('drafts, scheduled, ended and stopped sales are not sent', () => {
    expect(run([
      sale({ id: 'd', started_at: null }),
      sale({ id: 'f', starts_on: '2027-01-20' }),
      sale({ id: 'e', ends_on: '2027-01-14' }),
      sale({ id: 'x', stopped_at: '2027-01-12T10:00:00Z' }),
    ]).sales).toEqual([])
  })

  it('never below cost: a percentage over the lowest markup allows is held back, with the reason', () => {
    const out = run([sale({ value: 25 })], [30])
    expect(out.sales).toEqual([])
    expect(out.withheld[0].reason).toMatch(/below cost/)
    // A lower markup on one type of service decides.
    expect(run([sale({ value: 20 })], [30, 15]).sales).toEqual([])
    expect(run([sale({ value: 20 })], [30]).sales).toHaveLength(1)
  })

  it('a fixed amount carries the lowest price it may come off', () => {
    const [s] = run([sale({ kind: 'fixed', value: 30, currency: 'EUR' })], [30]).sales
    // 30 off at a 30% markup: the price must be at least 30 / (30/130) = 130.
    expect(s).toMatchObject({ currency: 'EUR', minPrice: 130 })
    expect(run([sale({ kind: 'fixed', value: 30, currency: 'EUR' })], [30, 0]).sales).toEqual([])
  })

  it('a fair "was" price: a tour in another sale in the 30 days before is left out', () => {
    const earlier = sale({ id: 'old', name: 'Autumn sale', starts_on: '2026-12-01', ends_on: '2026-12-20', tours: [tour('a')] })
    const out = run([sale({ tours: [tour('a'), tour('b')] }), earlier])
    expect(out.sales[0].tours.map(t => t.code)).toEqual(['T-b'])
    expect(out.withheld).toEqual([expect.objectContaining({ tour: 'T-a', reason: expect.stringMatching(/Autumn sale/) })])
    // Ended 31 days before: fine.
    expect(run([sale({}), { ...earlier, ends_on: '2026-12-09' }]).sales[0].tours).toHaveLength(1)
    // Stopped early: its last day is the day it was stopped.
    expect(run([sale({}), { ...earlier, ends_on: '2027-01-05', stopped_at: '2026-12-05T09:00:00Z' }]).sales[0].tours).toHaveLength(1)
    // Never started: never ran.
    expect(run([sale({}), { ...earlier, started_at: null }]).sales[0].tours).toHaveLength(1)
  })

  it('a tour with no code cannot be found by the website', () => {
    const out = run([sale({ tours: [tour('a', null)] })])
    expect(out.sales).toEqual([])
    expect(out.withheld[0].reason).toMatch(/no code/)
  })
})

describe('startOfDay', () => {
  it('midnight in the zone, across a clock change', () => {
    expect(startOfDay('2027-01-10', 'Africa/Cairo')).toBe('2027-01-09T22:00:00.000Z')
    expect(startOfDay('2027-07-10', 'Africa/Cairo')).toBe('2027-07-09T21:00:00.000Z')
    expect(startOfDay('2027-01-10', 'UTC')).toBe('2027-01-10T00:00:00.000Z')
    expect(startOfDay('2027-01-10', 'Asia/Tokyo')).toBe('2027-01-09T15:00:00.000Z')
  })
})

describe('a coupon code typed on the website', () => {
  const coupon = (o: Partial<CouponRow> = {}): CouponRow => ({
    id: 'c1', name: 'News offer', kind: 'percent', value: 10, currency: null, starts_on: '2027-01-10', ends_on: '2027-01-31',
    travel_from: '2027-02-01', travel_to: '2027-03-31', started_at: '2027-01-01T08:00:00Z', stopped_at: null,
    code: 'NEWS10', all_tours: false, max_uses: null, tourCodes: ['T-a'], uses: 0, ...o,
  })
  const ask = (c: CouponRow | null, o: Partial<{ tourCodes: string[]; date: string | null; markups: number[] }> = {}) =>
    websiteCoupon(c, { today: '2027-01-15', markups: [30], tourCodes: ['T-x', 'T-a'], date: '2027-02-10', ...o })

  it('works: the discount and its dates, nothing else', () => {
    expect(ask(coupon())).toEqual({
      valid: true, code: 'NEWS10', name: 'News offer', kind: 'percent', value: 10, currency: null,
      endsOn: '2027-01-31', travelFrom: '2027-02-01', travelTo: '2027-03-31', minPrice: null,
    })
    expect(ask(coupon({ kind: 'fixed', value: 30, currency: 'EUR' }))).toMatchObject({ valid: true, currency: 'EUR', minPrice: 130 })
  })
  it('says why not, without telling what other codes there are', () => {
    expect(ask(null)).toEqual({ valid: false, reason: 'unknown' })
    expect(ask(coupon({ starts_on: '2027-01-20' }))).toEqual({ valid: false, reason: 'not_on' })
    expect(ask(coupon({ stopped_at: '2027-01-12T00:00:00Z' }))).toEqual({ valid: false, reason: 'not_on' })
    expect(ask(coupon(), { tourCodes: ['T-x'] })).toEqual({ valid: false, reason: 'tour' })
    expect(ask(coupon({ all_tours: true, tourCodes: [] }), { tourCodes: ['T-x'] })).toMatchObject({ valid: true })
    expect(ask(coupon(), { date: '2027-04-01' })).toEqual({ valid: false, reason: 'date' })
    expect(ask(coupon(), { date: null })).toMatchObject({ valid: true })
    expect(ask(coupon({ max_uses: 2, uses: 2 }))).toEqual({ valid: false, reason: 'used_up' })
  })
  it('one that would go below cost at the lowest markup is unknown to the site', () => {
    expect(ask(coupon({ value: 25 }))).toEqual({ valid: false, reason: 'unknown' })
    expect(ask(coupon({ kind: 'fixed', value: 5, currency: 'EUR' }), { markups: [30, 0] })).toEqual({ valid: false, reason: 'unknown' })
  })
})
