import { describe, expect, it } from 'vitest'
import { NextResponse } from 'next/server'
import { keepWaiting } from '@/lib/keep-waiting'
import { checkHotelSheet } from '@/lib/rates/sheet-reader/read-hotel-sheet'
import { hotelsOn, nightPeriods, planHotels, roomsOf, startingHotelLink, wrongDays, type HotelLink, type HotelSheet, type SavedHotel } from '@/lib/rates/sheet-reader/hotel-plan'

// Made-up hotels and prices; the layouts follow real suppliers' sheets.
type Row = Record<string, unknown>
const period = (p: Row = {}) => ({ id: 'p1', label: 'Low', ranges: [{ from: '2027-05-01', to: '2027-09-30' }], last_day: 'night', days: '', guide: '', guide_currency: '', source: '', ...p })
const line = (l: Row = {}) => ({
  hotel: 'Palm Court Hotel Luxor', city: 'Luxor', room: 'Garden', board: 'bb', passport: '', unit: 'per_person', time: 'per_night', nights: 0,
  basis_source: '', where: 'page 1', single_is: 'price', triple_is: 'price', prices: [{ period: 'p1', double: '80.00', single: '120.00', triple: '77' }], ...l,
})
const read = (r: Row = {}, message?: string) =>
  checkHotelSheet({ supplier: 'Palm', currency: 'USD', currency_source: '', passport_source: '', periods: [period()], lines: [line()], notes: [], unclear: [], ...r }, message)!
const saved = (r: Partial<SavedHotel> = {}): SavedHotel => ({ id: 'h1', property_name: 'Palm Court', city: 'Luxor', board_basis: 'bb', tier: 'deluxe', rate_currency: 'USD', updated_at: 'v1', supplier_id: 's1', is_active: true, seasons: [], ...r })
const plan = (sheet: HotelSheet, rates: SavedHotel[], patch: Partial<HotelLink> = {}, zones: never[] | Row[] = []) => planHotels({
  sheet, rates, zones: zones as never[], companyCurrency: 'EUR', boardLabel: b => b.toUpperCase(), answers: { currency: 'USD', passport: 'all' },
  links: Object.fromEntries(hotelsOn(sheet).map(h => [h, { ...startingHotelLink(sheet, h, rates, ['Cairo', 'Luxor']), ...patch }])),
})

describe('what a hotel sheet says', () => {
  it('full single and triple prices become an extra and a saving', () => {
    const [r] = plan(read(), [saved()])
    expect(r).toMatchObject({ name: 'Palm Court', room: 'Garden', blocked: null })
    expect(r.periods[0].offer).toMatchObject({ from: '2027-05-01', to: '2027-09-30', problems: [], rates: { ppd_eur: 80, single_supplement_eur: 40, triple_reduction_eur: 3, ppd_non_eur: 80 } })
  })
  it('a percentage single and a triple reduction', () => {
    const [r] = plan(read({ lines: [line({ single_is: 'percent', triple_is: 'reduction', prices: [{ period: 'p1', double: '70', single: '70', triple: '2' }] })] }), [saved()])
    expect(r.periods[0].offer.rates).toMatchObject({ ppd_eur: 70, single_supplement_eur: 49, triple_reduction_eur: 2 })
  })
  it('a price per room for the whole stay', () => {
    const stay = (nights: number) => plan(read({ lines: [line({ unit: 'per_room', time: 'per_stay', nights, prices: [{ period: 'p1', double: '600', single: '450', triple: '' }] })] }), [saved()])[0].periods[0].offer
    expect(stay(3).rates).toMatchObject({ ppd_eur: 100, single_supplement_eur: 50 })
    expect(stay(0).problems).toEqual(['Enter how many nights this price is for.'])
  })
  it('an offer for a stay ends the night before departure; a season does not', () => {
    const stay = { ranges: [{ from: '2027-02-24', to: '2027-02-26' }] }
    expect(nightPeriods(read({ periods: [period({ ...stay, last_day: 'departure' })] }).periods)[0].ranges).toEqual([{ from: '2027-02-24', to: '2027-02-25' }])
    expect(nightPeriods(read({ periods: [period(stay)] }).periods)[0].ranges).toEqual(stay.ranges)
    expect(plan(read({ periods: [period({ ...stay, last_day: 'departure' })] }), [saved()])[0].periods[0].offer.to).toBe('2027-02-25')
  })
  it('a printed number of days is checked against the dates', () => {
    const days = (d: string) => wrongDays(read({ periods: [period({ days: d })] }).periods[0])
    expect([days('153'), days('152'), days('')]).toEqual([null, null, null])
    expect(days('123')).toBe('The sheet says 123 days, and these dates are 153.')
  })
  it('a week read into the wrong season stops both seasons until corrected or confirmed', () => {
    const r = (from: string, to: string) => ({ from, to })
    const easter = r('2027-04-02', '2027-04-08')
    const sheet = read({
      periods: [period({ id: 'a', label: 'A', days: '30', ranges: [r('2027-11-01', '2027-11-30')] }),
        period({ id: 'b', label: 'B', days: '63', ranges: [r('2027-01-02', '2027-03-05'), easter] }),
        period({ id: 'c', label: 'C', days: '14', last_day: 'night', ranges: [r('2027-12-26', '2028-01-01')] })],
      lines: [line({ prices: ['a', 'b', 'c'].map(p => ({ period: p, double: '80', single: '120', triple: '' })) })],
    })
    const stopped = (s: HotelSheet) => plan(s, [saved()])[0].periods.filter(p => p.offer.problems.length).map(p => p.offer.from)
    expect(stopped(sheet)).toEqual(['2027-01-02', '2027-04-02', '2027-12-26'])
    const [a, b, c] = sheet.periods
    expect(stopped({ ...sheet, periods: [a, { ...b, ranges: [b.ranges[0]] }, { ...c, ranges: [...c.ranges, easter] }] })).toEqual([])
    expect(stopped({ ...sheet, periods: [a, { ...b, datesConfirmed: true }, { ...c, datesConfirmed: true }] })).toEqual([])
  })
  it('an end before its start blocks those dates', () => {
    const [r] = plan(read({ periods: [period({ ranges: [{ from: '2027-12-24', to: '2027-01-04' }] })] }), [saved()])
    expect(r.periods[0].offer.problems).toEqual(['The end date is before the start date.'])
  })
  it('a figure that is not in the pasted message is emptied', () => {
    const got = read({}, 'Garden 80 in dbl, sgl 120')
    expect(got.lines[0].prices[0]).toMatchObject({ double: '80.00', single: '120.00', triple: '' })
    expect(got.unclear[0]).toContain('77')
  })
})

describe('one room per hotel', () => {
  const two = () => read({ lines: [line(), line({ room: 'Nile view', prices: [{ period: 'p1', double: '110', single: '160', triple: '' }] }), line({ board: 'hb', prices: [{ period: 'p1', double: '95', single: '135', triple: '' }] })] })

  it('is the person\'s choice when there are several, and nothing is saved before it', () => {
    const sheet = two()
    expect(roomsOf(sheet, 'Palm Court Hotel Luxor').map(r => r.key)).toEqual(['Garden|bb', 'Nile view|bb', 'Garden|hb'])
    expect(startingHotelLink(sheet, 'Palm Court Hotel Luxor', [saved()], []).room).toBe('')
    expect(plan(sheet, [saved()])).toEqual([])
    expect(plan(sheet, [saved()], { room: 'Nile view|bb', board: 'bb' })[0].periods[0].offer.rates.ppd_eur).toBe(110)
  })
  it('EU and non-EU prices of one room are saved together', () => {
    const [r] = plan(read({ lines: [line({ passport: 'eu' }), line({ passport: 'non_eu', prices: [{ period: 'p1', double: '90', single: '130', triple: '' }] })] }), [saved()])
    expect(r.periods).toHaveLength(1)
    expect(r.periods[0].offer.rates).toMatchObject({ ppd_eur: 80, ppd_non_eur: 90 })
  })
  it('another meal plan never goes into a saved rate', () => {
    expect(plan(two(), [saved()], { room: 'Garden|hb', board: 'hb' })[0].blocked).toContain('Your rate is BB and these prices are HB')
    expect(plan(two(), [saved({ board_basis: null })], { room: 'Garden|bb', board: 'bb' })[0].blocked).toBeNull()
    expect(plan(read({ lines: [line({ board: '' })] }), [saved()])[0].blocked).toBe('Choose the meal plan of these prices.')
  })
})

describe('which saved hotel', () => {
  const link = (name: string, rates: SavedHotel[]) => startingHotelLink(read({ lines: [line({ hotel: name })] }), name, rates, ['Cairo', 'Luxor'])
  it('is found without "Hotel" or its own city in the name', () => {
    expect(link('Palm Court Hotel Luxor', [saved()]).rateId).toBe('h1')
    expect(link('PALM COURT', [saved({ property_name: 'Palm Court Luxor' })]).rateId).toBe('h1')
  })
  it('is never the one in another city, an old one, or one of two', () => {
    expect(link('Palm Court Cairo', [saved()]).rateId).toBe('')
    expect(link('Palm Court', [saved({ is_active: false })]).rateId).toBe('')
    expect(link('Palm Court', [saved(), saved({ id: 'h2' })]).rateId).toBe('')
  })
  it('two printed hotels cannot share one rate', () => {
    const sheet = read({ lines: [line(), line({ hotel: 'Palm Beach' })] })
    expect(plan(sheet, [saved()], { rateId: 'h1' }).map(r => r.blocked)).toEqual(Array(2).fill('Palm Court Hotel Luxor and Palm Beach are both linked to this rate. Link only one of them.'))
  })
  it('a new one needs its city, area and tier', () => {
    const zones = [{ id: 'z', city: 'Luxor', key: 'west_bank', label: 'West Bank', is_default: false, rank: 1 }]
    const add = (l: Partial<HotelLink>) => plan(read(), [], { isNew: true, ...l }, zones)[0].blocked
    expect(add({ city: '' })).toContain('city')
    expect(add({ tier: 'deluxe' })).toContain('area')
    expect(add({ zone: 'west_bank' })).toContain('tier')
    expect(add({ zone: 'west_bank', tier: 'deluxe' })).toBeNull()
  })
  it('a rate in another currency is left alone', () => {
    expect(plan(read(), [saved({ rate_currency: null })])[0].blocked).toContain('EUR')
  })
})

describe('an answer that takes minutes', () => {
  const later = (ms: number, body: object, status = 200) => new Promise<NextResponse>(ok => setTimeout(() => ok(NextResponse.json(body, { status })), ms))
  it('keeps its status when it comes soon', async () => {
    expect((await keepWaiting(later(1, { success: false }, 422), 200)).status).toBe(422)
  })
  it('is the same JSON after the spaces that keep the connection open', async () => {
    const res = await keepWaiting(later(60, { success: true, data: [1] }), 5, 10)
    const body = await res.text()
    expect(body).toMatch(/^ {2,}\{/)
    expect(JSON.parse(body)).toEqual({ success: true, data: [1] })
  })
})
