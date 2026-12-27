import { describe, expect, it } from 'vitest'
import { requestQuoteStart } from '@/lib/request-card/quote-start'
import { quotesToBook } from '@/lib/sales/chat-request'
import type { CardEntries } from '@/lib/request-card/fields'
import type { QuoteFacts } from '@/lib/sales/stage'

const card = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }])) as unknown as CardEntries
const start = (details: object, suggested: object = {}, enquiry: unknown = null) =>
  requestQuoteStart({ clientId: 'c', details: card(details as never), suggested: card(suggested as never), enquiry: enquiry as never })

describe('"Quote this request": what the grid opens with', () => {
  it('the confirmed details, and only those', () => {
    const s = start({ start_date: '2027-03-01', end_date: '2027-03-08', adults: 2, children: 1, child_ages: [7], cities: ['Cairo'], interests: ['Nile cruise'] }, { nationality: 'Spain' })
    expect(s).toMatchObject({ clientId: 'c', startDate: '2027-03-01', pax: 3, childAges: [7], dayCount: 8, onlyCity: 'Cairo', nationality: null, interests: ['Nile cruise'] })
    expect(s.unconfirmed).toHaveLength(1)
    expect(s.requestText).not.toMatch(/Spain/)
  })

  it('children without adults do not say how many travel; missing ages stay unknown', () => {
    expect(start({ children: 2 }).pax).toBeNull()
    expect(start({ adults: 2, children: 2, child_ages: [7] }).childAges).toEqual([null, null])
  })

  it('nothing confirmed: the client only', () => {
    expect(start({})).toMatchObject({ clientId: 'c', pax: null, startDate: null, dayCount: null, requestText: null, enquiryId: null })
  })

  it('a website request keeps its tour; the card is newer on dates and travellers', () => {
    const enquiry = { enquiryId: 'e', reference: 'R', clientId: 'c', startDate: '2027-01-01', pax: 2, childAges: [], tourTitle: 'T', tour: { id: 't1' }, packageType: null, days: [{}] }
    expect(start({ start_date: '2027-02-02', days: 5 }, {}, enquiry)).toMatchObject({ enquiryId: 'e', startDate: '2027-02-02', pax: 2, tour: { id: 't1' }, dayCount: null })
  })
})

describe('the quotes a customer can say yes to', () => {
  const q = (id: string, status: string, total: number | null = 100) => ({ id, number: id, status, total, currency: 'EUR', travellers: 2 }) as QuoteFacts
  it('open and priced ones; once one is accepted, only that', () => {
    expect(quotesToBook([q('a', 'sent'), q('b', 'rejected'), q('c', 'draft', 0), q('d', 'viewed')]).map(x => x.id)).toEqual(['a', 'd'])
    expect(quotesToBook([q('a', 'sent'), q('b', 'accepted')])).toMatchObject([{ id: 'b', accepted: true }])
  })
})
