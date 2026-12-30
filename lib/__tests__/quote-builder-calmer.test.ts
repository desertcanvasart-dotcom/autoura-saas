import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import SlotRow from '@/app/pricing-grid/components/SlotRow'
import GridSummary from '@/app/pricing-grid/components/GridSummary'
import { SLOT_DEFINITIONS, type RateOption, type SelectedItem } from '@/app/pricing-grid/types'
import { getCurrencySymbol } from '@/lib/currency'

const sym = getCurrencySymbol('EUR')

// The calmer Quote Builder (owner, 2026-12-30): a day reads like a bill, what
// changes a line waits on that line, and one price bar says the price once.

const def = (id: string) => SLOT_DEFINITIONS.find(d => d.slotId === id)!
const opt = (id: string, name: string, rate: number): RateOption => ({ id, name, rateEur: rate, rateNonEur: rate, city: 'Luxor' })
const item = (id: string, name: string, rate: number, more: Partial<SelectedItem> = {}): SelectedItem => ({ rateId: id, name, rateEur: rate, rateNonEur: rate, ...more })
const row = (slotId: string, items: SelectedItem[], options: RateOption[], more = {}) => renderToStaticMarkup(createElement(SlotRow, {
  definition: def(slotId), value: { slotId, selectedItems: items, customAmount: 0 }, options, allOptions: options, passport: 'non_eu', onChange: () => {}, ...more,
}))
const src = (p: string) => readFileSync(`app/pricing-grid/${p}`, 'utf8')

describe('a service line', () => {
  const tickets = [opt('a', 'Temple A', 10), opt('b', 'Temple B', 5)]
  it('says each price when there are several, and the sum once', () => {
    const html = row('entrance_fees', [item('a', 'Temple A', 10), item('b', 'Temple B', 5)], tickets)
    for (const t of ['Temple A', `${sym}10.00`, 'Temple B', `${sym}5.00`, `${sym}15.00`]) expect(html).toContain(t)
    expect(html).toContain('aria-label="Remove Temple A"')
  })
  it('says the price of a single pick once', () => {
    expect(row('entrance_fees', [item('a', 'Temple A', 10)], tickets).split(`${sym}10.00`)).toHaveLength(2)
  })
  it('keeps the actions reachable by keyboard and on a phone', () => {
    const html = row('entrance_fees', [item('a', 'Temple A', 10)], tickets)
    expect(html).toContain('group-focus-within:opacity-100')
    expect(html).toContain('[@media(hover:none)]:opacity-100')
  })
  it('never hides them on a line with nothing picked', () => {
    expect(row('entrance_fees', [], tickets)).not.toContain('opacity-0')
  })
  it('takes off either of two guides', () => {
    const guides = [opt('g1', 'Guide one', 50), opt('g2', 'Guide two', 60)]
    const html = row('guide', [item('g1', 'Guide one', 50), item('g2', 'Guide two', 60)], guides)
    expect(html).toContain('aria-label="Remove Guide one"')
    expect(html).toContain('aria-label="Remove Guide two"')
  })
  it('shows a hotel\u2019s single supplement but does not offer to take it off', () => {
    const html = row('accommodation', [item('h', 'Hotel', 60), item('h~s', 'Single supplement', 20)], [opt('h', 'Hotel', 60)])
    expect(html).toContain('Single supplement')
    expect(html).not.toContain('aria-label="Remove Single supplement"')
    expect(html).toContain(`${sym}80.00`)
  })
  it('opens the list of a service just added', () => {
    expect(row('entrance_fees', [], tickets, { startOpen: true })).toContain('placeholder="Search…"')
  })
  it('closes after the press, not before it: the click below was lost', () => {
    expect(src('components/SlotRow.tsx')).toContain("document.addEventListener('pointerup', onUp, { once: true })")
  })
})

describe('the one price bar', () => {
  const totals = { costPerPerson: 100, totalCost: 200, marginAmount: 60, sellingPricePerPerson: 130, sellingPriceTotal: 260 }
  const config = { pax: 2, currency: 'EUR', exchangeRate: 1, clientType: 'b2c', marginPercent: 30, childAges: [], tier: 'standard', passport: 'eu' }
  it('has every amount the two strips had', () => {
    const html = renderToStaticMarkup(createElement(GridSummary, { totals, config, onSave: () => {} } as never))
    for (const t of ['260.00', '130.00', '200.00', '100.00', '60.00', 'Markup 30%']) expect(html).toContain(t)
    expect(src('components/GridHeader.tsx')).not.toContain('Live Quote')
  })
  it('leaves the top of the page to the day buttons', () => {
    expect(src('page.tsx')).not.toContain('sm:sticky top-0 z-[25]')
  })
})
