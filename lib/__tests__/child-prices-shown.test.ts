import { beforeEach, describe, expect, it, vi } from 'vitest'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { render } from '@react-email/render'
import type { NextRequest } from 'next/server'
import B2CQuoteEmail from '@/components/emails/B2CQuoteEmail'
import { confirmationText } from '@/lib/bookings/confirmation-message'
import { formatMoney } from '@/lib/currency-totals'
import { checkQuoteRowDeliverable } from '@/lib/pricing-guards'
import { priceB2cQuote, repriceFamilyQuote } from '@/lib/quotes/b2c-quote-price'
import { priceFingerprint, quotePageState, toClientQuote } from '@/lib/quotes/quote-link'
import { QUOTE_PAGE_COLUMNS } from '@/lib/quotes/quote-page-data'
import { bookingPartyText, partyText, quoteChildren, quotePartyText, quotePriceRows, rowPrice, tripPartyText } from '@/lib/quotes/quote-travellers'
import { bookingAdultPrice, computeAddTravellerReprice } from '@/lib/reprice-add-traveller'
import { asConfirmation, type BookedTripRow } from '@/lib/trip-page/booked'

// docs/plans/CHILD-PRICES.md, stage A part 2: what the customer is shown.

const db = vi.hoisted(() => ({ current: {} as Record<string, unknown>, update: null as Record<string, unknown> | null, season: 0 }))
vi.mock('@/lib/supabase-server', () => {
  const chain = (): Record<string, unknown> => {
    const q: Record<string, unknown> = {}
    q.select = () => q
    q.eq = () => q
    q.update = (patch: Record<string, unknown>) => { db.update = patch; return q }
    q.maybeSingle = async () => ({ data: db.current, error: null })
    q.single = async () => ({ data: { ...db.current, ...db.update }, error: null })
    return q
  }
  return {
    requireAuth: async () => ({ error: null, supabase: { from: chain }, tenant_id: 't1', role: 'admin', user: { id: 'u1' } }),
    createAuthenticatedClient: async () => ({ from: chain }),
    createAdminClient: () => ({ rpc: async () => ({ error: null }), from: chain }),
  }
})
vi.mock('@/lib/api-role-gate', async original => ({ ...(await original<object>()), gateRole: async () => null }))
vi.mock('@/lib/quotes/quote-season', () => ({ quoteSeasonFor: async () => ({ season_name: null, season_percent: db.season }) }))
const { PUT } = await import('@/app/api/quotes/b2c/[id]/route')
const { POST: fromItinerary } = await import('@/app/api/quotes/b2c/from-itinerary/route')
beforeEach(() => { db.current = {}; db.update = null; db.season = 0 })

const eur = (v: number) => formatMoney(v, 'EUR')
/** The plan's family: two adults and a child of 7. */
const family = {
  num_travelers: 3, selling_price: 1183, price_per_person: 442, child_prices: [{ age: 7, price: 299 }],
  currency: 'EUR', tier: 'standard', valid_until: '2027-01-31', status: 'sent',
}
const couple = { ...family, num_travelers: 2, selling_price: 884, child_prices: null }

describe('the travellers in words', () => {
  it('names the children and their ages', () => {
    expect(quotePartyText(family)).toBe('2 adults, 1 child (7)')
    expect(partyText(1, [4, 0])).toBe('1 adult, 2 children (4, under 1)')
    expect(partyText(2, [7, null])).toBe('2 adults, 2 children')
    expect(tripPartyText({ num_adults: 2, num_children: 2, child_ages: [4, 7] })).toBe('2 adults, 2 children (4, 7)')
    expect(tripPartyText({ num_adults: 2, num_children: 1, child_ages: null })).toBe('2 adults, 1 child')
  })
  it('says nothing new without children', () => {
    expect([quotePartyText(couple), quotePriceRows(couple), tripPartyText({ num_adults: 2, num_children: 0 })]).toEqual([null, null, null])
  })
  it('a booking whose numbers changed keeps its own number', () => {
    const trip = { num_adults: 2, num_children: 1, child_ages: [7] }
    expect(bookingPartyText(3, trip)).toBe('2 adults, 1 child (7)')
    expect(bookingPartyText(4, trip)).toBeNull()
  })
})

describe('the prices', () => {
  it('one for each kind of traveller, adding up to the total', () => {
    const rows = quotePriceRows(family)!
    expect(rows).toEqual([{ label: 'Each adult', count: 2, price: 442 }, { label: 'Child (7)', count: 1, price: 299 }])
    expect(rows.reduce((sum, r) => sum + r.count * r.price, 0)).toBe(family.selling_price)
  })
  it('puts equal children together, and a free child is Free', () => {
    const rows = quotePriceRows({ num_travelers: 4, price_per_person: 442, child_prices: [{ age: 7, price: 299 }, { age: 7, price: 299 }, { age: 3, price: 0 }] })!
    expect(rows.map(r => `${r.label} × ${r.count}: ${rowPrice(r, String)}`)).toEqual(['Adult × 1: 442', 'Each child (7) × 2: 299', 'Child (3) × 1: Free'])
  })
  it('never shows half a family: a broken list counts as none', () => {
    for (const child_prices of [[{ age: 7, price: 'x' }], [{ age: 7, price: -1 }], [null], [{ age: 1, price: 1 }, { age: 1, price: 1 }, { age: 1, price: 1 }], {}, 'x']) {
      expect(quoteChildren({ ...family, child_prices })).toEqual([])
      expect(checkQuoteRowDeliverable({ ...family, child_prices }, 'b2c').ok).toBe(false)
    }
  })
})

describe('sending', () => {
  it('lets a family quote through, and still refuses one that does not add up', () => {
    expect(checkQuoteRowDeliverable(family, 'b2c').ok).toBe(true)
    expect(checkQuoteRowDeliverable({ ...family, selling_price: 1326 }, 'b2c').ok).toBe(false)
    expect(checkQuoteRowDeliverable({ ...family, selling_price: 884, child_prices: [{ age: 3, price: 0 }] }, 'b2c').ok).toBe(true)
    expect(checkQuoteRowDeliverable(couple, 'b2c').ok).toBe(true)
  })
  it('links already sent still match; a changed child price does not', () => {
    const old = '884.00|442.00|EUR|2|standard|2027-01-31'
    expect(priceFingerprint(couple)).toBe(old)
    expect(priceFingerprint({ ...couple, child_prices: undefined })).toBe(old)
    const link = { accepted_at: null, declined_at: null, price_fingerprint: priceFingerprint(family) }
    const now = new Date('2026-12-07')
    expect(quotePageState(link, family, now)).toBe('open')
    expect(quotePageState(link, { ...family, child_prices: [{ age: 8, price: 299 }] }, now)).toBe('updated')
  })
  it('everything that makes or checks a link reads the child prices', () => {
    expect(QUOTE_PAGE_COLUMNS).toContain('child_prices')
    for (const f of ['app/api/bookings/[id]/portal-link/route.ts', 'lib/quotes/trip-quote.ts', 'app/api/quotes/[type]/[id]/page-link/route.ts']) {
      expect(readFileSync(f, 'utf8'), f).toMatch(/selling_price, price_per_person, child_prices/)
    }
  })
  it('the quote page gets the party and the prices', () => {
    expect(toClientQuote(family)).toMatchObject({ party: '2 adults, 1 child (7)', childAges: [7], totalPrice: 1183 })
    expect(toClientQuote(couple)).toMatchObject({ party: null, priceRows: null, pricePerPerson: 442 })
  })
  it('the email shows each price, and reads as before without children', async () => {
    const email = async (q: typeof family | typeof couple) => (await render(createElement(B2CQuoteEmail, {
      clientName: 'A', quoteNumber: 'Q', tripName: 'T', startDate: null, duration: 5, numTravelers: q.num_travelers,
      pricePerPerson: q.price_per_person, party: quotePartyText(q), priceRows: quotePriceRows(q), totalPrice: q.selling_price, currency: 'EUR',
    }))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
    const withChild = await email(family)
    for (const t of ['2 adults, 1 child (7)', `Each adult ${eur(442)}`, `Child (7) ${eur(299)}`, eur(1183)]) expect(withChild).toContain(t)
    expect(withChild).not.toContain('Price Per Person')
    const without = await email(couple)
    for (const t of ['2 people', `Price Per Person ${eur(442)}`, eur(884)]) expect(without).toContain(t)
  })
})

describe('editing a family quote', () => {
  const saved = { ...family, total_cost: 946.4, margin_percent: 25, status: 'draft', quote_number: 'Q-1' }
  const put = (body: unknown) => PUT({ json: async () => body } as unknown as NextRequest, { params: Promise.resolve({ id: 'q1' }) })
  const adds = (q: Record<string, unknown>) => quotePriceRows({ num_travelers: 3, ...q })!.reduce((sum, r) => sum + r.count * r.price, 0)

  it('a new markup moves every price in proportion, and they add up', async () => {
    db.current = saved
    expect((await put({ num_travelers: 3, total_cost: 946.4, margin_percent: 30 })).status).toBe(200)
    expect(db.update).toMatchObject({ margin_percent: 30, price_per_person: 459.68, child_prices: [{ age: 7, price: 310.96 }] })
    expect(adds(db.update!)).toBeCloseTo(db.update!.selling_price as number, 6)
    expect(Math.abs((db.update!.selling_price as number) - 946.4 * 1.3)).toBeLessThan(0.03)
  })
  it('the season is added once', () => {
    const input = { totalCost: 946.4, marginPercent: 25, travelers: 3, currency: 'EUR', seasonPercent: 10 }
    const price = repriceFamilyQuote({ ...saved, children: quoteChildren(saved) }, input)!
    expect(Math.abs(price.selling_price - priceB2cQuote(input).selling_price)).toBeLessThan(0.03)
    expect(price.season_premium).toBeCloseTo(118.3, 1)
  })
  it('notes alone leave every price alone', async () => {
    db.current = saved
    await put({ num_travelers: 3, total_cost: 946.4, margin_percent: 25, currency: 'EUR', client_notes: 'Hi' })
    for (const k of ['selling_price', 'price_per_person', 'child_prices']) expect(db.update).not.toHaveProperty(k)
  })
  it('refuses another number of travellers; a quote without children takes it', async () => {
    db.current = saved
    expect((await put({ num_travelers: 4 })).status).toBe(400)
    expect(db.update).toBeNull()
    db.current = { ...saved, ...couple, status: 'draft' }
    expect((await put({ num_travelers: 4 })).status).toBe(200)
    expect(db.update!.child_prices).toBeNull()
  })
  // Owner, 2026-12-30: a price the customer has changes only when staff say so.
  it('a sent quote asks first; an accepted one never changes; notes are free', async () => {
    const dearer = { num_travelers: 3, total_cost: 946.4, margin_percent: 30 }
    for (const status of ['sent', 'viewed']) {
      db.update = null
      db.current = { ...saved, status }
      const res = await put(dearer)
      expect(res.status).toBe(409)
      expect(await res.json()).toMatchObject({ reason: 'sent', number: 'Q-1' })
      expect(db.update).toBeNull()
      expect((await put({ client_notes: 'Hi' })).status).toBe(200)
      expect((await put({ ...dearer, update_sent: true })).status).toBe(200)
      expect(db.update).toMatchObject({ margin_percent: 30 })
    }
    db.update = null
    db.current = { ...saved, status: 'accepted' }
    expect((await put({ ...dearer, update_sent: true })).status).toBe(409)
    expect(db.update).toBeNull()
  })
  it('another number of travellers on a trip is priced in the Quote Builder, never divided', async () => {
    db.update = null
    db.current = { ...saved, ...couple, status: 'draft', itinerary_id: 'i1' }
    const res = await put({ num_travelers: 4 })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('Quote Builder')
    expect(db.update).toBeNull()
  })
  it('a quote is not made by splitting a family trip equally', async () => {
    db.current = { id: 'i1', child_ages: [7], itinerary_services: [] }
    const res = await fromItinerary({ json: async () => ({ itinerary_id: 'i1', num_travelers: 3, tier: 'standard', margin_percent: 25 }) } as unknown as NextRequest)
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('Quote Builder')
  })
})

describe('the booking', () => {
  const booking = { booking_number: 'BK-1', num_travelers: 3, currency: 'EUR', total_amount: 1183, balance_due: 1183 }
  it('confirmation and trip page name the travellers', () => {
    expect(confirmationText({ ...booking, itineraries: { num_adults: 2, num_children: 1, child_ages: [7] } }, 'Atlas')).toContain('Travellers: 2 adults, 1 child (7)')
    expect(confirmationText({ ...booking, itineraries: { num_adults: 3, num_children: 0 } }, 'Atlas')).toContain('Travellers: 3\n')
    expect(confirmationText(asConfirmation(booking as unknown as BookedTripRow, toClientQuote(family)), 'Atlas')).toContain('Travellers: 2 adults, 1 child (7)')
  })
  it('one more adult pays the adult price', () => {
    const adultPrice = bookingAdultPrice({ base: 1183, travellers: 3 }, { child_ages: [7] }, family)
    expect(adultPrice).toBe(442)
    expect(computeAddTravellerReprice({ oldTotal: 1183, oldPax: 3, addedPax: 1, depositPercent: 10, oldBalanceDue: 1183, currency: 'EUR', adultPrice }))
      .toMatchObject({ method: 'per_person', newTotal: 1625, delta: 442, newBalanceDue: 1625 })
    // And again after that one was added.
    expect(bookingAdultPrice({ base: 1625, travellers: 4 }, null, family)).toBe(442)
  })
  it('is left to staff when the price agreed is not the quote\'s, or there is no quote', () => {
    expect(bookingAdultPrice({ base: 1100, travellers: 3 }, null, family)).toBeNull()
    expect(bookingAdultPrice({ base: 1183, travellers: 3 }, { child_ages: [7] }, null)).toBeNull()
    expect(bookingAdultPrice({ base: 884, travellers: 2 }, { child_ages: null }, couple)).toBeUndefined()
    expect(computeAddTravellerReprice({ oldTotal: 1100, oldPax: 3, addedPax: 1, depositPercent: 10, oldBalanceDue: 0, adultPrice: null }).method).toBe('manual')
  })
})

// A total divided by the travellers, or a price multiplied by them, is wrong
// for a family. A new place must use lib/quotes/quote-travellers, then be added.
describe('no new place splits a price equally', () => {
  it('in customer quotes, bookings, documents and messages', () => {
    const files = execSync("git ls-files --cached --others --exclude-standard app/quotes/b2c app/quotes/_views/B2CQuotesView.tsx app/q app/share app/portal app/bookings app/documents app/api/quotes app/api/bookings app/api/whatsapp lib/quotes lib/bookings lib/trip-page lib/pdf-generator.ts lib/contract-pdf-generator.ts lib/contract-facts.ts lib/reprice-add-traveller.ts components/pdf/B2CQuotePDF.tsx components/emails/B2CQuoteEmail.tsx", { encoding: 'utf8' })
      .split('\n').filter(f => /\.tsx?$/.test(f) && !f.includes('__tests__') && !f.includes('/b2b/'))
    const who = '(?:num_?travell?ers|numTravell?ers|travell?ers|totalPax|oldPax|pax)'
    const splits = new RegExp(`[\\w)] [/*] (?:\\w+\\.)*${who}\\b|(?:per person|/ person) × `, 'i')
    const found = files.filter(f => readFileSync(f, 'utf8').split('\n').some(l => !/^\s*(\/\/|\*|\{?\/\*)/.test(l) && splits.test(l)))
    expect(found.sort()).toEqual([
      'app/documents/contract/[id]/page.tsx',
      'app/quotes/_views/B2CQuotesView.tsx',
      'lib/pdf-generator.ts',
      'lib/quotes/b2c-quote-price.ts',
      'lib/reprice-add-traveller.ts',
    ])
    for (const f of found.filter(f => f !== 'lib/quotes/b2c-quote-price.ts')) expect(readFileSync(f, 'utf8'), f).toContain('@/lib/quotes/quote-travellers')
  })
})
