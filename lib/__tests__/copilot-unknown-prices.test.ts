import { describe, expect, it } from 'vitest'
import { moneyIn, ratesIn, readAmount, unknownPrices } from '@/lib/copilot-unknown-prices'

const RATES = `Tour: Cairo day (CAI-1)
Public rate, per person, EUR, lowest season: 2 pax 95 · 3 pax 82 · 5–6 pax 66
Date-specific (13 Mar 2027, 4 pax): 78`
const flagged = (text: string, extra = '') => unknownPrices(text, [...ratesIn(RATES), ...moneyIn(extra)])

describe('amounts in an AI reply', () => {
  it('reads the ways people write money', () => {
    expect(['1.200,50', '1,200.50', '1 200', '95', '66.5', '1.200'].map(readAmount)).toEqual([1200.5, 1200.5, 1200, 95, 66.5, 1200])
    expect(moneyIn('€95, 95 €, US$1,200, 300 EGP, LE 50, 80 euros').map(m => [m.amount, m.currency]))
      .toEqual([[95, 'EUR'], [95, 'EUR'], [1200, 'USD'], [300, 'EGP'], [50, 'EGP'], [80, 'EUR']])
    expect(moneyIn('€80–95 each').map(m => m.amount)).toEqual([80, 95])
  })

  it('dates, times, counts and phone numbers are not money', () => {
    expect(moneyIn('le 5 mars at 10:30, 4 people, 7 nights, +20 155 177 2258, 13 March 2027, 20%')).toEqual([])
  })

  it('a rate, the party’s total and a stated share of it are known', () => {
    expect(flagged('It is €95 per person, €190 for two.')).toEqual([])
    expect(flagged('€66 each, €396 for six; on 13 March €78, €312 in all.')).toEqual([])
    expect(flagged('€190 in total, with a 20% deposit (€38) and €152 later.')).toEqual([])
  })

  it('anything else is flagged, once, as written', () => {
    expect(flagged('It is €120 per person. Yes, €120.')).toEqual(['€120'])
    expect(flagged('We can do $95.')).toEqual(['$95'])
    expect(flagged('The €38 deposit')).toEqual(['€38'])
  })

  it('the company’s own words are a source', () => {
    expect(flagged('The visa is $25.')).toEqual(['$25'])
    expect(flagged('The visa is $25.', 'The visa costs 25 USD on arrival')).toEqual([])
  })

  it('no rates at all: every amount is flagged, and a reply without one is clean', () => {
    expect(unknownPrices('From €50', [])).toEqual(['€50'])
    expect(unknownPrices('We will send you a quote.', [])).toEqual([])
  })
})
