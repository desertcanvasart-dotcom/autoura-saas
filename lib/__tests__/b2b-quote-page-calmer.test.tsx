// The B2B quote page's price list: one line per group size, and a size with no
// price says so instead of showing 0.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import PricingTable from '@/components/quotes/PricingTable'

const html = (table: Parameters<typeof PricingTable>[0]['pricingTable'], leader = false) =>
  renderToStaticMarkup(<PricingTable pricingTable={table} currency="EUR" tourLeaderIncluded={leader} />)

describe('the price list by group size', () => {
  it('lists every size, smallest first, with two decimals', () => {
    const out = html({ '10': { pp: 700.5, total: 7005 }, '2': { pp: 1000, total: 2000 } })
    expect(out.indexOf('EUR 1,000.00')).toBeGreaterThan(0)
    expect(out.indexOf('EUR 1,000.00')).toBeLessThan(out.indexOf('EUR 700.50'))
    expect(out).toContain('30% less per person at 10 than at 2')
  })
  it('a size on request shows no amount and is left out of the comparison', () => {
    const out = html({ '2': { pp: 1000, total: 2000 }, '30': { pp: 0, total: 0, on_request: true } })
    expect(out).toContain('On request')
    expect(out).not.toContain('EUR 0.00')
    expect(out).not.toContain('less per person')
  })
  it('no prices at all is said', () => {
    expect(html({})).toContain('No pricing data available')
  })
  it('the tour leader is named', () => {
    expect(html({ '2': { pp: 1000, total: 2000 } }, true)).toContain('one tour leader free of charge')
  })
})
