import { beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateGrandTotals } from '@/app/pricing-grid/lib/calculator'
import { ownHotelNights, removeHotels, withOwnHotels } from '@/app/pricing-grid/lib/own-hotels'
import { buildGuideRateIndex, computeThroughoutGuideExtras } from '@/app/pricing-grid/lib/throughout-guide'
import type { GridConfig, GridDay, SelectedItem } from '@/app/pricing-grid/types'
import { mainTripName, ownHotelsNote, readOwnHotels, withoutHotelsName } from '@/lib/quotes/own-hotels'
import { otherVersionBooking, toPair } from '@/lib/quotes/quote-pair'
import { coverIncluded, coverNotIncluded, type StoryService } from '@/lib/trip-page/story'
import { summariseQuotes } from '@/lib/dashboard-metrics'

// docs/plans/WITH-WITHOUT-HOTEL.md, stage A.

const sent = vi.hoisted(() => ({ email: [] as string[], whatsapp: [] as string[] }))
vi.mock('resend', () => ({ Resend: class { emails = { send: async (m: { html: string }) => { sent.email.push(m.html); return { data: { id: 'e' }, error: null } } } } }))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async (m: { body: string }) => { sent.whatsapp.push(m.body); return { success: true } } }))
vi.mock('@/lib/email-suppression', () => ({ suppressedAmong: async () => new Set() }))
vi.mock('@/lib/sender-tenant', () => ({ loadSenderTenant: async () => ({ company_name: 'Co' }) }))
vi.mock('@/lib/trip-page/one-link', () => ({ quoteBooking: async () => null, quoteLinkOpens: async () => true }))
vi.mock('@/lib/customer-page/host-check', () => ({ customerLinkBaseFor: async (_db: unknown, _t: string, base: string) => base }))
vi.mock('@/lib/customer-page/load-look', () => ({ loadCustomerLook: async () => ({ palette: { primary: '#123456' } }) }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async () => undefined }))
vi.mock('@/lib/quotes/quote-link', async original => ({
  ...(await original<object>()),
  ensureQuoteLink: async (_db: unknown, o: { quoteId: string }) => ({ ok: true, link: { token: `token-${o.quoteId}` } }),
}))

const item = (rateId: string, name: string, rate: number) => ({ rateId, name, rateEur: rate, rateNonEur: rate }) as SelectedItem
const day = (dayNumber: number, slots: Record<string, SelectedItem[]>, over: Partial<GridDay> = {}): GridDay => ({
  id: `d${dayNumber}`, dayNumber, title: `Day ${dayNumber}`, city: 'Cairo', description: '', isExpanded: false,
  slots: Object.entries(slots).map(([slotId, selectedItems]) => ({ slotId, selectedItems, customAmount: 0 })) as GridDay['slots'], ...over,
})
const config = { pax: 2, passport: 'eu', marginPercent: 0, withGuide: true, guideMode: 'throughout', currency: 'EUR' } as unknown as GridConfig
const hotels = [{ id: 'h1', name: 'Pyramids Park Resort', kind: 'hotel' as const }, { id: 'h2', name: 'Mena House', kind: 'hotel' as const }]
const trip = () => [
  day(1, { accommodation: [item('h1', 'Pyramids Park Resort', 50)], airport_services: [item('a', 'Meet', 10)], hotel_services: [item('p', 'Porter', 5)] },
    { description: 'Transfer to the Pyramids Park Resort. Lunch at Mena House.' }),
  day(2, { cruise: [item('c1', 'Ship', 100)], meals: [item('m', 'Lunch', 12)] }),
  day(3, { accommodation: [item('k', 'White Desert Camp', 30)] }),
]
const ids = (d: GridDay) => d.slots.flatMap(s => s.selectedItems.map(i => i.rateId))

describe('taking the hotels out', () => {
  it('hotel nights and hotel services go; the ship, airport, meals and camp stay', () => {
    const r = removeHotels(trip(), hotels)
    expect(r.nights).toBe(1)
    expect(r.days.map(ids)).toEqual([['a'], ['c1', 'm'], ['k']])
    expect(r.days.map(d => !!d.ownHotel)).toEqual([true, false, false])
    const solo = { ...config, guideMode: 'spot' } as GridConfig
    const price = (days: GridDay[]) => calculateGrandTotals(days, solo).sellingPriceTotal
    expect(price(trip()) - price(r.days)).toBeGreaterThanOrEqual(100)
  })

  it('the text says "your hotel", and only for the hotel taken out', () => {
    const r = removeHotels(trip(), hotels)
    expect(r.days[0].description).toBe('Transfer to your hotel. Lunch at Mena House.')
    expect(r.notes.join(' ')).toMatch(/Day 1: the text named the hotel/)
  })

  it('Rates may have the city in the name where the text does not; a sight is never renamed', () => {
    const days = (id: string, name: string, description: string) => removeHotels([day(1, { accommodation: [item(id, name, 50)] }, { description })], [{ id, name, kind: 'hotel' }]).days[0].description
    expect(days('x', 'Pyramids Park Resort Cairo', 'Return to the Pyramids Park Resort, your base in Giza.')).toBe('Return to your hotel, your base in Giza.')
    expect(days('x', 'Pyramids Hotel Cairo', 'Visit the Pyramids.')).toBe('Visit the Pyramids.')
  })

  it("the travelling guide's bed stays in the price", () => {
    const index = buildGuideRateIndex({ accommodation: [{ id: 'h1', guide_rate_eur: 20 } as never] })
    const beds = (days: GridDay[]) => computeThroughoutGuideExtras(days, config, index).extras.filter(e => e.kind === 'bed').map(e => e.amountEur)
    expect(beds(removeHotels(trip(), hotels).days)).toEqual(beds(trip()))
    expect(beds(trip())).toEqual([20])
  })

  it('stored and reopened the same; a hotel put back is no longer their own', () => {
    const { days } = removeHotels(trip(), hotels)
    const stored = ownHotelNights(days, () => 'Giza')
    expect(stored).toEqual([{ day: 1, rate_id: 'h1', city: 'Giza' }])
    expect(withOwnHotels(days.map(d => ({ ...d, ownHotel: undefined })), stored)[0].ownHotel).toEqual({ rateId: 'h1' })
    expect(ownHotelNights(trip().map(d => ({ ...d, ownHotel: { rateId: 'h1' } })), () => 'Giza')).toBeNull()
  })
})

describe('what the customer reads', () => {
  const nights = readOwnHotels([{ day: 1, rate_id: 'h1', city: 'Giza' }, { day: 2, city: 'Giza' }, { day: 5, city: 'Aswan' }, { day: 'x' }, null])
  it('the pick-up cities once each; nothing on any other trip', () => {
    expect(ownHotelsNote(nights)).toBe('Pick-up from your hotel in Giza and Aswan. The price may change if it is outside the usual area.')
    expect(ownHotelsNote(readOwnHotels(null))).toBeNull()
    expect(mainTripName(withoutHotelsName('Nile'))).toBe('Nile')
    expect(withoutHotelsName(withoutHotelsName('Nile'))).toBe('Nile (without hotels)')
  })

  it('a ship is not a hotel in "what is included"', () => {
    const ship = [{ dayNumber: 2, type: 'accommodation', kind: 'cruise', name: 'Ship' }] as unknown as StoryService[]
    expect(coverIncluded([], ship, [], [1]).map(i => i.heading)).not.toContain('Hotels')
    expect(coverNotIncluded([], ownHotelsNote(nights))[0].heading).toBe('Hotels')
    expect(coverNotIncluded([]).map(i => i.heading)).not.toContain('Hotels')
  })
})

describe('the pair', () => {
  const main = { id: 'm', quote_number: 'Q-1', status: 'sent', selling_price: 1000, price_per_person: 500, currency: 'EUR', num_travelers: 2, tier: 'standard', itinerary_id: 'i', valid_until: '2027-01-01', itineraries: { start_date: '2027-02-01', end_date: '2027-02-05' } }
  const version = { ...main, id: 'w', status: 'draft', main_fingerprint: toPair(main, null).fingerprint, without_hotels_of: 'm' }
  it('out of date when the price or the dates change, not when the validity does', () => {
    expect(toPair(main, version).outOfDate).toBe(false)
    expect(toPair({ ...main, valid_until: '2027-03-01' }, version).outOfDate).toBe(false)
    expect(toPair({ ...main, selling_price: 1100 }, version).outOfDate).toBe(true)
    expect(toPair({ ...main, itineraries: { ...main.itineraries, start_date: '2027-02-02' } }, version).outOfDate).toBe(true)
  })
  it('only an open customer quote can have one', () => {
    expect(toPair(main, null).canMake).toBe(true)
    expect(toPair({ ...main, status: 'accepted' }, null).canMake).toBe(false)
    expect(toPair({ ...main, itineraries: { partner_id: 'p' } }, null).canMake).toBe(false)
  })
  it('the dashboard waits for one answer', () => {
    const row = (id: string, without_hotels_of: string | null) => ({ id, without_hotels_of, status: 'sent', sent_at: null, valid_until: null })
    expect(summariseQuotes([row('m', null), row('w', 'm')] as never, new Date('2026-12-07') as never).awaitingCount).toBe(1)
    expect(summariseQuotes([row('w', 'm')] as never, new Date('2026-12-07') as never).awaitingCount).toBe(1)
  })
})

// ---------- Against a small in-memory database ----------
type Row = Record<string, unknown>
let tables: Record<string, Row[]>
let refuse: string | null
const db = {
  from(name: string) {
    let patch: Row | null = null
    const keep: Array<(r: Row) => boolean> = []
    const run = () => {
      if (patch && refuse && name === 'b2c_quotes' && patch.status === 'accepted') return { data: null, error: { message: refuse } }
      const found = (tables[name] ??= []).filter(r => keep.every(f => f(r)))
      if (patch) found.forEach(r => Object.assign(r, patch))
      return { data: found, error: null }
    }
    const one = async () => { const r = run(); return { data: r.data?.[0] ?? null, error: r.error } }
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q,
      update: (p: Row) => ((patch = p), q),
      eq: (c: string, v: unknown) => (keep.push(r => r[c] === v), q),
      neq: (c: string, v: unknown) => (keep.push(r => r[c] !== v), q),
      in: (c: string, v: unknown[]) => (keep.push(r => v.includes(r[c])), q),
      is: (c: string, v: unknown) => (keep.push(r => (r[c] ?? null) === v), q),
      single: one, maybeSingle: one,
      then: (ok: (r: unknown) => unknown, no?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, no),
    }
    return q
  },
} as never

beforeEach(() => {
  refuse = null
  const q = { tenant_id: 't', selling_price: 10, currency: 'EUR', num_travelers: 2, tier: 'standard' }
  tables = {
    b2c_quotes: [
      { ...q, id: 'm', quote_number: 'Q-1', status: 'accepted', itinerary_id: 'im', without_hotels_of: null },
      { ...q, id: 'w', quote_number: 'Q-2', status: 'sent', itinerary_id: 'iw', without_hotels_of: 'm' },
    ],
    quote_links: [{ id: 'l', tenant_id: 't', quote_id: 'w' }],
    bookings: [{ id: 'b', tenant_id: 't', booking_number: 'B-1', itinerary_id: 'im', status: 'confirmed' }],
  }
})

describe('one sale, one booking', () => {
  it("finds the other version's booking, and not its own or a cancelled one", async () => {
    expect(await otherVersionBooking(db, 't', 'iw')).toMatchObject({ booking_number: 'B-1' })
    expect(await otherVersionBooking(db, 't', 'im')).toBeNull()
    tables.bookings[0].status = 'cancelled'
    expect(await otherVersionBooking(db, 't', 'iw')).toBeNull()
  })

  it('a refused acceptance tells the customer and leaves the link unanswered', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    refuse = 'Quote Q-1 is already accepted'
    const { acceptQuote } = await import('@/lib/quotes/quote-page-actions')
    const link = { ...tables.quote_links[0], expires_at: '2099-01-01', price_fingerprint: null } as never
    const r = await acceptQuote(db, link, 'Ana')
    expect(r).toMatchObject({ ok: false, status: 409, error: expect.stringContaining('other version') })
    expect(tables.quote_links[0].accepted_at ?? null).toBeNull()
  })
})

describe('both prices in one message', () => {
  const quoteRow = (id: string, over: Row) => ({
    tenant_id: 't', id, status: 'draft', num_travelers: 2, tier: 'standard', currency: 'EUR', total_cost: 800, margin_percent: 25, services_snapshot: null,
    clients: { full_name: 'Ana', email: 'ana@example.com', phone: '+447700900000' }, ...over,
  })
  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 'test')
    sent.email.length = 0
    sent.whatsapp.length = 0
    const main = quoteRow('m', { quote_number: 'Q-1', selling_price: 1000, price_per_person: 500, without_hotels_of: null, itinerary_id: 'im', itineraries: { trip_name: 'Nile' } })
    tables.b2c_quotes = [main, quoteRow('w', {
      quote_number: 'Q-2', selling_price: 750, price_per_person: 375, total_cost: 600, without_hotels_of: 'm', itinerary_id: 'iw', main_fingerprint: toPair(main, null).fingerprint,
      itineraries: { trip_name: 'Nile (without hotels)', own_hotels: [{ day: 1, rate_id: null, city: 'Giza' }] },
    })]
  })
  const input = (over: Row = {}) => ({ tenantId: 't', type: 'b2c', id: 'm', parts: 'page', bothPrices: true, allowIncomplete: false, appBase: 'https://app.test', ...over }) as never
  const load = () => import('@/lib/quotes/send-quote')

  it('each price has its own link, with hotels first, and both quotes are marked sent', async () => {
    const { sendQuoteEmail, sendQuoteWhatsApp } = await load()
    expect((await sendQuoteEmail(db, input())).json).toMatchObject({ success: true })
    expect((await sendQuoteWhatsApp(db, input())).json).toMatchObject({ success: true })
    for (const text of [sent.email[0], sent.whatsapp[0]]) {
      const at = ['1,000', '/q/token-m', '750', '/q/token-w'].map(x => text.indexOf(x))
      expect(at.every(i => i >= 0)).toBe(true)
      expect(text.indexOf('1,000')).toBeLessThan(text.indexOf('750'))
      expect(text).toContain('Pick-up from your hotel in Giza')
    }
    expect(tables.b2c_quotes.map(q => q.status)).toEqual(['sent', 'sent'])
  })

  it('one price alone stays as it was, and the version alone says hotels are not included', async () => {
    const { sendQuoteWhatsApp } = await load()
    await sendQuoteWhatsApp(db, input({ bothPrices: false }))
    expect(sent.whatsapp[0]).toContain('TOTAL PRICE')
    expect(sent.whatsapp[0]).not.toMatch(/without hotels|not included/i)
    expect(tables.b2c_quotes[1].status).toBe('draft')
    await sendQuoteWhatsApp(db, input({ bothPrices: false, id: 'w' }))
    expect(sent.whatsapp[1]).toContain('Hotels are not included')
  })

  it('sends nothing when the version is out of date, closed, or would go as a PDF only', async () => {
    const { sendQuoteEmail } = await load()
    expect((await sendQuoteEmail(db, input({ parts: 'pdf' }))).status).toBe(400)
    tables.b2c_quotes[1].main_fingerprint = 'old'
    expect((await sendQuoteEmail(db, input())).status).toBe(409)
    tables.b2c_quotes[1].status = 'expired'
    expect((await sendQuoteEmail(db, input())).status).toBe(409)
    expect(sent.email).toEqual([])
    expect(tables.b2c_quotes[0].status).toBe('draft')
  })
})
