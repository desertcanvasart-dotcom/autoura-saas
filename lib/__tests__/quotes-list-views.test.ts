import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }))
vi.mock('@/components/vocabulary', () => ({ TierBadge: ({ tier }: { tier: string }) => tier }))

import { QuoteList, StatusTabs, type QuoteRow } from '@/components/quotes/QuoteListViews'
import { quoteMoney } from '@/lib/quotes/list-view'

const row: QuoteRow = {
  id: 'q1', href: '/quotes/b2c/q1', number: 'Q-1', status: 'draft', tier: 'standard', who: null, trip: 'Nile trip',
  startDate: '2027-01-12', createdAt: '2026-12-20T10:00:00Z', party: '2', price: 'EUR 100.00', each: 'EUR 50.00',
  priceNote: null, tags: ['Without hotels'], agent: 'Nour',
}
const words = { who: 'Client', noWho: 'No client', party: 'Travellers', price: 'Total', each: 'Per person' }
const show = (view: 'table' | 'cards' | 'compact', r: Partial<QuoteRow> = {}) =>
  renderToStaticMarkup(createElement(QuoteList, { rows: [{ ...row, ...r }], view, words, selected: new Set<string>(), onSelect: () => {}, selectAll: 'ALL' }))

describe('the quotes list', () => {
  it('prices always have two decimals; a missing one is not 0 or infinity', () => {
    expect(quoteMoney(406.6, 'EUR')).toBe('EUR 406.60')
    expect(quoteMoney('14913.04', 'USD')).toBe('USD 14,913.04')
    expect(quoteMoney(0, 'EUR')).toBe('EUR 0.00')
    for (const v of [null, undefined, '', 'x', Math.min()]) expect(quoteMoney(v, 'EUR')).toBeNull()
  })

  for (const view of ['table', 'cards', 'compact'] as const) {
    it(`${view}: opens the quote, can be ticked, and says what matters`, () => {
      const html = show(view)
      for (const t of ['href="/quotes/b2c/q1"', 'Select quote Q-1', 'ALL', 'No client', 'Nile trip', '12 Jan 2027', 'EUR 100.00', 'Draft']) expect(html).toContain(t)
      expect(show(view, { price: null })).toContain('No price')
    })
  }

  it('table and cards name the AI agent and the version', () => {
    for (const v of ['table', 'cards'] as const) for (const t of ['Drafted by Nour (AI agent)', 'Without hotels']) expect(show(v)).toContain(t)
  })

  it('each status is a button with its count, the open one pressed', () => {
    const html = renderToStaticMarkup(createElement(StatusTabs, { counts: { all: 3, draft: 2, sent: 1 }, value: 'draft', onChange: () => {} }))
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toMatch(/aria-pressed="true"[^>]*>Draft/)
  })
})
