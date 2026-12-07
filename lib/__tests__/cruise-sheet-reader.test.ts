import { describe, expect, it } from 'vitest'
import { seasonForTravelDate, type RateSeason } from '@/lib/rates/rate-seasons'
import { cabinNameVariants, clashingRanges, matchShip, nightlyPrice, offersForRate, periodName, type CruiseSheet, type SheetPrice } from '@/lib/rates/sheet-reader/cruise-sheet'
import { comparePeriod, mergePeriods, periodKey, type AcceptedPeriod } from '@/lib/rates/sheet-reader/merge-periods'
import { figuresIn, sheetTooLong } from '@/lib/rates/sheet-reader/read-checks'
import { checkCruiseSheet } from '@/lib/rates/sheet-reader/read-cruise-sheet'
import { acceptedPeriods, figuresOf, needsChoice, tooManyPeriods } from '@/lib/rates/sheet-reader/plan-core'
import { planRates, startingLink, type SavedCruise } from '@/lib/rates/sheet-reader/cruise-plan'

// Made-up ships and prices; the layouts follow real suppliers' sheets.
const price = (p: Partial<SheetPrice>): SheetPrice => ({ period: 'p1', double: '', single: '', single_is: 'price', triple: '', triple_is: 'price', source: '', ...p })
const night = { unit: 'per_person', time: 'per_night' } as const

describe('what a printed price means per person per night', () => {
  it('a full single price becomes the extra, a triple price the saving', () => {
    expect(nightlyPrice(price({ double: '300', single: '510', triple: '295' }), night, 4)).toMatchObject({ ppd: 300, single: 210, triple: 5, problems: [] })
  })
  it('a suite priced per suite is shared by two, or three', () => {
    const n = nightlyPrice(price({ double: '1290', single: '1290', triple: '1720' }), { unit: 'per_cabin', time: 'per_night' }, 4)
    expect(n).toMatchObject({ ppd: 645, single: 645, triple: 71.67, problems: [] })
    expect(n.sums[0]).toBe('Double: 1290 ÷ 2 people = 645')
  })
  it('one person never pays more than two for the same suite', () => {
    const suite = { unit: 'per_cabin', time: 'per_night' } as const
    const n = nightlyPrice(price({ double: '1290', single: '1720' }), suite, 4)
    expect(n.single).toBeNull()
    expect(n.problems).toEqual([expect.stringContaining('move it to Triple')])
    expect(nightlyPrice(price({ double: '1290', single: '1720' }), suite, 4, 'hotel').problems[0]).toContain('whole room')
    expect(nightlyPrice(price({ double: '5160', single: '6880' }), { unit: 'per_cabin', time: 'per_cruise' }, 4).problems).toHaveLength(1)
    expect(nightlyPrice(price({ double: '1290', single: '1290' }), suite, 4)).toMatchObject({ single: 645, problems: [] })
  })
  it('a price for the whole cruise is divided by its nights', () => {
    expect(nightlyPrice(price({ double: '1120', single: '60', single_is: 'percent' }), { unit: 'per_person', time: 'per_cruise' }, 4)).toMatchObject({ ppd: 280, single: 168, triple: null })
    expect(nightlyPrice(price({ double: '1120', single: '400', single_is: 'supplement' }), { unit: 'per_person', time: 'per_cruise' }, 4).single).toBe(100)
    expect(nightlyPrice(price({ double: '1120', single: '1500' }), { unit: 'per_person', time: 'per_cruise' }, null).problems).toHaveLength(1)
  })
  it('nothing is guessed: no basis, no double, no single', () => {
    expect(nightlyPrice(price({ double: '300', single: '500' }), { unit: '', time: '' }, 4).problems).toHaveLength(2)
    expect(nightlyPrice(price({ single: '500' }), night, 4)).toMatchObject({ ppd: null })
    const noSingle = nightlyPrice(price({ double: '300' }), night, 4)
    expect(noSingle.single).toBeNull()
    expect(noSingle.problems).toHaveLength(1)
    expect(nightlyPrice(price({ double: '300', single_is: 'none' }), night, 4)).toMatchObject({ single: 0, problems: [] })
  })
  it('a single below the double, or a triple above it, is questioned', () => {
    expect(nightlyPrice(price({ double: '300', single: '120' }), night, 4).problems).toHaveLength(1)
    expect(nightlyPrice(price({ double: '300', single: '500', triple: '310' }), night, 4).problems).toHaveLength(1)
  })
})

const sheet = (over: Partial<CruiseSheet> = {}): CruiseSheet => ({
  supplier: 'River Co', currency: 'USD', currency_source: '', passport_source: '',
  periods: [
    { id: 'p1', label: 'Winter', ranges: [{ from: '2027-10-01', to: '2027-12-23' }, { from: '2028-01-03', to: '2028-04-30' }], guide: '75', guide_currency: 'USD', source: '' },
    { id: 'p2', label: 'Peak', ranges: [{ from: '2027-12-24', to: '2028-01-02' }], guide: '2400', guide_currency: 'EGP', source: '' },
  ],
  lines: [{ ship: 'M/S Nile Pearl', cabin: 'Classic Cabin (lower deck)', nights: [3, 4], passport: '', unit: 'per_person', time: 'per_night', basis_source: '',
    prices: [price({ double: '300', single: '510', source: 'DBL 300 SGL 510' }), price({ period: 'p2', double: '400', single: '680' })] }],
  sailings: [], notes: [], unclear: [], ...over,
})
const usd = { currency: 'USD', passport: 'all' } as const

describe('the dated prices a sheet offers a rate', () => {
  it('one price for several date ranges is one period each', () => {
    const s = sheet()
    const o = offersForRate(s, s.lines, [4], usd)
    expect(o.map(x => [x.from, x.rates.ppd_eur, x.rates.ppd_non_eur])).toEqual([['2027-10-01', 300, 300], ['2027-12-24', 400, 400], ['2028-01-03', 300, 300]])
  })
  it('a guide price in another currency is not taken', () => {
    const s = sheet()
    const [winter, peak] = offersForRate(s, s.lines, [4], usd)
    expect(winter.rates.guide_rate_eur).toBe(75)
    expect(peak.rates).not.toHaveProperty('guide_rate_eur')
  })
  it('passports are asked; a printed one wins and the two sides join', () => {
    const s = sheet()
    expect(offersForRate(s, s.lines, [4], { currency: 'USD', passport: '' })[0].problems).toHaveLength(1)
    expect(offersForRate(s, s.lines, [4], { currency: 'USD', passport: 'eu' })[0].rates).not.toHaveProperty('ppd_non_eur')
    const both = [{ ...s.lines[0], passport: 'eu' as const }, { ...s.lines[0], passport: 'non_eu' as const, prices: [price({ double: '350', single: '600' })] }]
    expect(offersForRate(s, both, [4], { currency: 'USD', passport: '' })[0]).toMatchObject({ rates: { ppd_eur: 300, ppd_non_eur: 350 }, problems: [] })
  })
  it('only for the lengths the sheet names, and two prices for the same dates are a problem', () => {
    const s = sheet()
    expect(offersForRate(s, s.lines, [7], usd)).toEqual([])
    expect(offersForRate(s, [s.lines[0], { ...s.lines[0], prices: [price({ double: '310', single: '510' })] }], [4], usd)[0].problems).toHaveLength(1)
  })
})

const season = (from: string, to: string, ppd: number, extra = {}): RateSeason => ({ name: `${from}`, from, to, rates: { ppd_eur: ppd, guide_rate_eur: 80, ...extra } })
const take = (from: string, to: string, ppd: number): AcceptedPeriod => ({ from, to, name: 'sheet', rates: { ppd_eur: ppd } })
const keys = (a: AcceptedPeriod[]) => new Set(a.map(periodKey))

describe('new dates beside the saved ones', () => {
  const saved = [season('2026-10-01', '2027-04-30', 100), season('2026-12-20', '2027-01-05', 200)]
  it('next season is added and this one stays', () => {
    const a = [take('2027-10-01', '2028-04-30', 120)]
    expect(comparePeriod(saved, a[0], keys(a)).status).toBe('new')
    expect(mergePeriods(saved, a, keys(a)).slice(0, 2)).toEqual(saved)
  })
  it('the same dates are updated and keep what the sheet does not give', () => {
    const a = [take('2026-12-20', '2027-01-05', 210)]
    expect(comparePeriod(saved, a[0], keys(a)).status).toBe('changed')
    expect(mergePeriods(saved, a, keys(a))[1].rates).toEqual({ ppd_eur: 210, guide_rate_eur: 80 })
    expect(comparePeriod(saved, take('2026-12-20', '2027-01-05', 200), keys(a)).status).toBe('same')
  })
  it('a price for a few nights waits for a choice, then leaves the season around it whole', () => {
    const a = [take('2027-02-08', '2027-02-11', 90)]
    expect(comparePeriod(saved, a[0], keys(a))).toMatchObject({ status: 'overlap', overlaps: [saved[0]] })
    const after = mergePeriods(saved, a, keys(a))
    expect(after).toHaveLength(3)
    expect(comparePeriod(after, a[0], keys(a)).status).toBe('same')
  })
  it('a saved period keeps the dates the new price does not cover', () => {
    const a = [take('2027-04-01', '2027-06-30', 90)]
    expect(mergePeriods(saved, a, keys(a)).find(s => s.from === '2026-10-01')?.to).toBe('2027-03-31')
  })
  it('a shorter saved period inside is asked about, since it would set the price', () => {
    const a = [take('2026-10-01', '2027-04-30', 130)]
    expect(comparePeriod(saved, a[0], keys(a))).toMatchObject({ status: 'overlap', overlaps: [saved[1]] })
  })
  it('every day: the sheet where it speaks, the saved price everywhere else', () => {
    let seed = 7
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    const day = (i: number) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)
    const make = (base: number) => {
      const out = new Map<string, RateSeason>()
      for (let k = 1 + rnd(4); k > 0; k--) { const f = rnd(50), s = season(day(f), day(f + rnd(25)), base + k); out.set(periodKey(s), s) }
      return [...out.values()]
    }
    const span = (s: { from: string; to: string }) => Date.parse(s.to) - Date.parse(s.from)
    for (let round = 0; round < 400; round++) {
      const before = make(100), offers = make(500)
      const after = mergePeriods(before, offers, keys(offers))
      for (let i = 0; i < 80; i++) {
        const d = day(i), hit = offers.filter(o => d >= o.from && d <= o.to)
        const got = seasonForTravelDate(after, d)?.rates.ppd_eur
        if (hit.length) {
          const shortest = Math.min(...hit.map(span))
          expect(hit.filter(o => span(o) === shortest).map(o => o.rates.ppd_eur), `round ${round} ${d}`).toContain(got)
        } else {
          // A cut may change which of two saved periods is shorter; the price
          // is always one the rate held for that day.
          const held = before.filter(s => d >= s.from && d <= s.to).map(s => s.rates.ppd_eur)
          if (held.length) expect(held, `round ${round} ${d}`).toContain(got); else expect(got).toBeUndefined()
        }
      }
    }
  })
})

describe('checking what the AI returned', () => {
  it('drops dates and figures that are not real, and says so', () => {
    const s = checkCruiseSheet({ ...sheet(), currency: 'XYZ', periods: [{ id: 'p1', label: 'Winter', ranges: [{ from: '2027-02-30', to: '2027-03-31' }], guide: '', guide_currency: '' }],
      lines: [{ ...sheet().lines[0], unit: 'weekly', prices: [price({ double: 'on request', single: '$1,510.50' }), price({ period: 'nope', double: '1' })] }] })!
    expect(s.currency).toBe('')
    expect(s.periods[0].ranges).toEqual([{ from: '', to: '2027-03-31' }])
    expect(s.lines[0]).toMatchObject({ unit: '', prices: [{ double: '', single: '1510.50' }] })
    expect(s.lines[0].prices).toHaveLength(1)
    expect(s.unclear.join()).toContain('on request')
  })
  it('a figure must be in the pasted message', () => {
    const s = checkCruiseSheet(sheet(), 'Winter 300 usd, SGL 510. Peak 400, sgl 690. Guide 75')!
    expect(s.lines[0].prices[0]).toMatchObject({ double: '300', single: '510' })
    expect(s.lines[0].prices[1].single).toBe('')
    expect(s.unclear.join()).toContain('680')
  })
  it('reads figures however they are written', () => {
    const f = figuresIn('1,120 usd / 2.900 / 1.290,50 / 99.5 / ٢٤٠٠')
    for (const n of [1120, 2900, 1290.5, 99.5, 2400]) expect(f.has(n), String(n)).toBe(true)
  })
  it('more than it keeps is refused, not cut', () => {
    expect(sheetTooLong({ lines: Array(201).fill({}) })).toBe(true)
    expect(sheetTooLong(sheet())).toBe(false)
    expect(checkCruiseSheet(null)).toBeNull()
  })
})

describe('linking to the company\'s own rates', () => {
  const rate = (over: Partial<SavedCruise>): SavedCruise => ({ id: 'r4', ship_name: 'MS NILE PEARL', cabin_type: 'classic', embark_city: 'Luxor', disembark_city: 'Aswan', duration_nights: [4], rate_currency: 'USD', updated_at: 'x', supplier_id: 's', is_active: true, tier: 'deluxe', ship_category: 'deluxe', seasons: [season('2026-10-01', '2027-04-30', 250)], ...over })
  const rates = [rate({}), rate({ id: 'r3', duration_nights: 3, embark_city: 'Aswan', disembark_city: 'Luxor' }), rate({ id: 'r7', duration_nights: 7, disembark_city: 'Luxor' })]
  const ship = 'M/S Nile Pearl', cabins = { [`${ship}|Classic Cabin (lower deck)`]: 'classic' }
  const plan = (over: object = {}) => planRates({ sheet: sheet(), links: { [ship]: startingLink(sheet(), ship, rates) }, cabins, rates, answers: usd, companyCurrency: 'EUR', ...over })

  it('finds the ship however it is written, and never picks between two', () => {
    expect(matchShip('M/S Nile Pearl', ['MS NILE PEARL', 'Nile Star'])).toBe('MS NILE PEARL')
    expect(matchShip('Mövenpick MS Lotus', ['MOVENPICK LOTUS'])).toBe('MOVENPICK LOTUS')
    expect(matchShip('Pearl', ['MS Pearl', 'Pearl Cruise'])).toBe('')
    expect(cabinNameVariants('Classic Cabin (Water Level deck)')).toContain('Classic')
  })
  it('ticks the saved cruises the sheet names, and no others', () => {
    expect(plan().map(p => p.rate?.id).sort()).toEqual(['r3', 'r4'])
    const silent = sheet({ lines: [{ ...sheet().lines[0], nights: [] }] })
    expect(startingLink(silent, ship, rates).sailings).toEqual([])
  })
  it('refuses another currency; a rate with none is in the company\'s', () => {
    expect(plan({ rates: [rate({ rate_currency: null })] })[0].blocked).toContain('EUR')
    expect(plan()[0].blocked).toBeNull()
  })
  it('a cabin not in the rates is a new rate', () => {
    const p = plan({ cabins: { [`${ship}|Classic Cabin (lower deck)`]: 'suite' } })
    expect(p.every(x => x.rate === null && x.periods.every(d => d.compared.status === 'new'))).toBe(true)
  })
  it('saves new dates, not past ones, and waits on an overlap', () => {
    const [p] = plan()
    expect(acceptedPeriods(p, {}, '2026-12-07')).toHaveLength(3)
    expect(acceptedPeriods(p, {}, '2028-01-10')).toHaveLength(1)
    const [o] = plan({ rates: [rate({ seasons: [season('2027-11-01', '2028-02-01', 250)] })] })
    expect(o.periods.every(x => needsChoice(x, {}))).toBe(true)
    expect(acceptedPeriods(o, {}, '2026-12-07')).toEqual([])
    expect(acceptedPeriods(o, { [o.periods[0].key]: true }, '2026-12-07')).toHaveLength(1)
  })
  it('says when a rate would hold too many periods', () => {
    const many = Array.from({ length: 23 }, (_, i) => season(`2025-01-${String(i + 1).padStart(2, '0')}`, `2025-01-${String(i + 1).padStart(2, '0')}`, 1))
    expect(tooManyPeriods(plan({ rates: [rate({ seasons: many })] })[0], {}, '2026-12-07')).toContain('at most 24')
  })
})

describe('what the person is told', () => {
  const p = (id: string, label: string, ...ranges: string[][]) => ({ id, label, ranges: ranges.map(([from, to]) => ({ from, to })), guide: '', guide_currency: '', source: '' })
  it('a season without a name is called by its own dates', () => {
    const r = { from: '2027-12-24', to: '2027-12-30' }
    expect(periodName('Peak', r)).toBe('Peak')
    expect(periodName('', r)).toBe('24 Dec 2027 – 30 Dec 2027')
    expect(periodName('24/12/2027-30/12/2027, 10/04/2028-20/04/2028', r)).toBe('24 Dec 2027 – 30 Dec 2027')
  })
  it('a misprinted year that covers other seasons is pointed at once', () => {
    const found = clashingRanges([p('a', 'Season 1', ['2023-09-01', '2023-09-20'], ['2023-04-25', '2024-08-11']), p('b', 'Season 2', ['2023-12-21', '2024-01-03']), p('c', 'Season 3', ['2023-10-21', '2023-11-22'], ['2024-09-12', '2024-09-30'])])
    expect(found).toEqual([{ name: 'Season 1', dates: '25 Apr 2023 – 11 Aug 2024', others: ['Season 2, 21 Dec 2023 – 3 Jan 2024', 'Season 3, 21 Oct 2023 – 22 Nov 2023'] }])
    expect(clashingRanges([p('a', 'A', ['2027-01-01', '2027-01-31']), p('b', 'B', ['2027-02-01', '2027-02-28'])])).toEqual([])
  })
  it('an empty saved non-EU price counts as the EU one', () => {
    const saved = [{ ...season('2027-01-01', '2027-01-31', 100), rates: { ppd_eur: 100, ppd_non_eur: 0 } }]
    const offer = { from: '2027-01-01', to: '2027-01-31', name: 'x', rates: { ppd_eur: 100, ppd_non_eur: 100 }, sums: [], source: '', problems: [] }
    expect(comparePeriod(saved, offer, keys([offer])).status).toBe('same')
    const dearer = { ...offer, rates: { ppd_eur: 120, ppd_non_eur: 120 } }
    expect(figuresOf({ key: 'k', offer: dearer, compared: comparePeriod(saved, dearer, keys([dearer])) })).toEqual([{ label: 'Per person', now: 120, before: 100 }])
  })
})
