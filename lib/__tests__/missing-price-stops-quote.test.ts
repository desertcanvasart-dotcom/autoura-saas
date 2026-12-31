import { beforeEach, describe, expect, it, vi } from 'vitest'

// docs/plans/WRONG-PRICES.md, part A: a client quote whose trip has a hotel or
// ship with no price is not sent, linked, made a PDF, accepted or booked.
// It happened: a ship with no price for the trip's date counted as 0, and the
// quote went out at the price of the water. Every name here is made up.

const bells = vi.hoisted(() => [] as Array<{ title: string; message: string; dedupe_key: string }>)
const sends = vi.hoisted(() => [] as string[])
vi.mock('resend', () => ({ Resend: class { emails = { send: async () => { sends.push('email'); return { data: { id: 'e' }, error: null } } } } }))
vi.mock('@/lib/whatsapp', async o => ({ ...(await o<object>()), sendWhatsAppMessage: async () => { sends.push('whatsapp'); return { success: true } } }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: async (n: { title: string; message: string; dedupe_key: string }) => { bells.push(n) } }))
vi.mock('@/lib/capacity/booking-capacity', () => ({ bookingCapacityProblems: async () => [], describeCapacityProblems: () => '' }))
vi.mock('@/lib/bookings/booking-suppliers', () => ({ syncBookingSuppliers: async () => ({ ok: true }) }))
vi.mock('@/lib/tenant-today', () => ({ tenantToday: async () => '2027-01-10' }))
vi.mock('@/lib/supabase-server', () => ({
  adminDb: () => db(), createAdminClient: () => db(),
  requireAuth: async () => ({ error: null, supabase: db(), user: { id: 'u' }, tenant_id: 't', role: 'member' }),
}))
vi.mock('@/lib/api-role-gate', async o => ({ ...(await o<object>()), gateRole: async () => null }))
vi.mock('@/lib/customer-page/host-check', () => ({ customerLinkBaseFor: async () => 'https://trips.example.test' }))
vi.mock('@/lib/document-identity', () => ({ loadDocumentIdentity: async () => ({}) }))

import { bookQuote } from '@/lib/bookings/book-quote'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { acceptQuote, recordQuoteView } from '@/lib/quotes/quote-page-actions'
import { priceFingerprint, type QuoteLinkRow } from '@/lib/quotes/quote-link'
import { sendQuoteEmail, sendQuoteWhatsApp } from '@/lib/quotes/send-quote'
import { createApprovalStoreQuote } from './_missing-price-helpers'

type Row = Record<string, unknown>
let tables: Record<string, Row[]> = {}
let broken: string | null = null

function db() {
  const from = (name: string) => {
    let rows = () => tables[name] ?? []
    let change: Row | null = null
    const fail = () => (broken === name ? { message: 'down' } : null)
    const run = () => { const found = rows(); if (change) found.forEach(r => Object.assign(r, change)); return found }
    const keep = (test: (r: Row) => boolean) => { const r = rows; rows = () => r().filter(test); return q }
    const q: Record<string, unknown> = {
      select: () => q, order: () => q, limit: () => q,
      eq: (k: string, v: unknown) => keep(x => x[k] === v),
      neq: (k: string, v: unknown) => keep(x => x[k] !== v),
      is: (k: string, v: unknown) => keep(x => (x[k] ?? null) === v),
      in: (k: string, v: unknown[]) => keep(x => v.includes(x[k])),
      ilike: () => keep(() => false),
      update: (c: Row) => { change = c; return q },
      insert: (c: Row) => { const row = { id: `${name}-new`, ...c }; (tables[name] ??= []).push(row); rows = () => [row]; return q },
      single: async () => { const [r] = run(); return r ? { data: r, error: null } : { data: null, error: { code: 'PGRST116', message: 'none' } } },
      maybeSingle: async () => ({ data: fail() ? null : run()[0] ?? null, error: fail() }),
      then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: fail() ? null : run(), error: fail() }).then(ok),
    }
    return q
  }
  return { from, rpc: async () => ({ data: 'BK-1', error: null }) } as never
}

const water = { service_type: 'other', service_name: 'Water', total_cost: 16, rate_eur: 0, client_price: null, notes: null, rate_table: null, rate_id: null }
const ship = { service_type: 'accommodation', service_name: 'MS Example', total_cost: 0, rate_eur: 0, client_price: null, notes: null, rate_table: 'nile_cruises', rate_id: 'ship-1' }
const freeSite = { service_type: 'entrance_fee', service_name: 'Open Market', total_cost: 0, rate_eur: 0, client_price: null, notes: null, rate_table: 'entrance_fees', rate_id: 'site-free' }
const guide = { service_type: 'guide', service_name: 'Guide', total_cost: 0, rate_eur: 0, client_price: null, notes: null, rate_table: 'guide_rates', rate_id: 'g' }

const lines = (...services: Row[]) => { tables.itinerary_days = [{ itinerary_id: 'i', day_number: 1, date: '2027-05-05', services }] }

const link = () => tables.quote_links[0] as unknown as QuoteLinkRow
const quote = () => tables.b2c_quotes[0]

beforeEach(() => {
  bells.length = 0; sends.length = 0; broken = null
  const q: Row = {
    id: 'q', tenant_id: 't', status: 'sent', quote_number: 'Q-1', itinerary_id: 'i', client_id: 'c', currency: 'EUR', tier: 'standard',
    selling_price: 20, price_per_person: 5, total_cost: 16, num_travelers: 4, valid_until: '2027-12-31',
    clients: { full_name: 'Test Person', email: 'person@example.test', phone: '+10000000000' },
    itineraries: { trip_name: 'Test trip', start_date: '2027-05-05', end_date: '2027-05-07', total_days: 3 },
  }
  tables = {
    tenants: [{ id: 't', deposit_percent: 10 }],
    tenant_features: [{ tenant_id: 't', book_on_accept: true }],
    b2c_quotes: [q],
    itineraries: [{ id: 'i', tenant_id: 't', trip_name: 'Test trip', start_date: '2027-05-05', end_date: '2027-05-07', total_days: 3 }],
    entrance_fees: [
      { id: 'site-free', tenant_id: 't', eur_rate: 0, non_eur_rate: 0 },
      { id: 'site-blank', tenant_id: 't', eur_rate: null, non_eur_rate: null },
    ],
    bookings: [],
    quote_links: [{ id: 'l', quote_id: 'q', tenant_id: 't', token: 'x', price_fingerprint: priceFingerprint(q), expires_at: '2028-01-01', hide_price: false, view_count: 0 }],
  }
  lines(water, ship)
})

const gapsOf = async () => {
  const r = await loadItineraryCompleteness(db(), 'i', 't')
  if (!r.ok) throw new Error('not read')
  return r.completeness.gaps
}
const now = new Date('2027-01-10T10:00:00Z')

describe('which lines stop a quote', () => {
  it('a ship or hotel picked from the rates with no price, with its date', async () => {
    const gaps = await gapsOf()
    expect(gaps).toHaveLength(1)
    expect(gaps[0]).toMatchObject({ name: 'MS Example', day: 1, date: '2027-05-05', blocks: true })
  })

  it('a site whose ticket is stored as 0 is free, not missing; a blank ticket is missing', async () => {
    lines(water, freeSite)
    expect(await gapsOf()).toEqual([])
    lines(water, { ...freeSite, rate_id: 'site-blank' })
    expect((await gapsOf())[0]).toMatchObject({ name: 'Open Market' })
  })

  it('other missing prices, and a stay typed by hand, only ask', async () => {
    lines(guide, { ...ship, rate_table: null, rate_id: null, service_name: 'Own flat' })
    const gaps = await gapsOf()
    expect(gaps).toHaveLength(2)
    expect(gaps.some(g => g.blocks)).toBe(false)
  })

  it('a booked trip is not stopped; a cancelled booking does not count', async () => {
    tables.bookings = [{ id: 'b', tenant_id: 't', itinerary_id: 'i', status: 'confirmed' }]
    expect((await gapsOf())[0].blocks).toBeUndefined()
    tables.bookings[0].status = 'cancelled'
    expect((await gapsOf())[0].blocks).toBe(true)
  })
})

describe('sending', () => {
  const input = { tenantId: 't', type: 'b2c' as const, id: 'q', appBase: 'https://app.example.test', parts: 'page' as const }
  for (const [name, send] of [['email', sendQuoteEmail], ['WhatsApp', sendQuoteWhatsApp]] as const) {
    it(`${name}: refused, even with "send anyway", and names the night`, async () => {
      for (const allowIncomplete of [false, true]) {
        const r = await send(db(), { ...input, allowIncomplete })
        expect(r.status).toBe(422)
        expect(r.json.error).toMatch(/MS Example.*5 May 2027/)
        // No `gaps`: the screens offer "send anyway" when they see them.
        expect(r.json.gaps).toBeUndefined()
      }
      expect(sends).toEqual([])
      expect(quote().status).toBe('sent')
    })

    it(`${name}: another missing price is asked about first`, async () => {
      lines(water, guide)
      const r = await send(db(), { ...input, allowIncomplete: false })
      expect(r.status).toBe(422)
      expect(r.json.gaps).toHaveLength(1)
      expect(sends).toEqual([])
    })

    it(`${name}: refused when the lines cannot be read`, async () => {
      broken = 'itinerary_days'
      expect((await send(db(), { ...input, allowIncomplete: true })).status).toBe(503)
      expect(sends).toEqual([])
    })
  }
})

describe('the page link and the PDF', () => {
  const params = { params: Promise.resolve({ type: 'b2c', id: 'q', token: 'a'.repeat(32) }) }
  const post = (url: string, body: object = {}) => new Request(url, { method: 'POST', body: JSON.stringify(body) }) as never

  it('the priced link is refused; the link without a price is not', async () => {
    const { POST } = await import('@/app/api/quotes/[type]/[id]/page-link/route')
    expect((await POST(post('https://app.example.test/x', { allow_incomplete: true }), params)).status).toBe(422)
    expect((await POST(post('https://app.example.test/x', { noPrice: true }), params)).status).toBe(200)
  })

  it('both staff PDFs are refused', async () => {
    const save = await import('@/app/api/quotes/b2c/[id]/generate-pdf/route')
    expect((await save.POST(post('https://app.example.test/x?allow_incomplete=true'), params)).status).toBe(422)
    const read = await import('@/app/api/quotes/[type]/[id]/pdf/route')
    const { NextRequest } = await import('next/server')
    expect((await read.GET(new NextRequest('https://app.example.test/x?allow_incomplete=true'), params)).status).toBe(422)
  })
})

describe('the customer', () => {
  it('cannot accept; nothing changes and the team is told', async () => {
    const r = await acceptQuote(db(), link(), 'Test Person', now)
    expect(r).toMatchObject({ ok: false, status: 409 })
    expect(quote().status).toBe('sent')
    expect(tables.quote_links[0].accepted_at).toBeUndefined()
    expect(tables.bookings).toHaveLength(0)
    expect(bells[0].message).toMatch(/MS Example/)
  })

  it('cannot accept while the lines cannot be read', async () => {
    broken = 'itinerary_days'
    expect(await acceptQuote(db(), link(), 'Test Person', now)).toMatchObject({ ok: false, status: 503 })
    expect(quote().status).toBe('sent')
  })

  it('opening it tells the team the price is missing', async () => {
    await recordQuoteView(db(), link(), now)
    expect(bells.some(b => /no price/i.test(`${b.title} ${b.message}`))).toBe(true)
  })

  it('accepts a complete quote as before, free sites included', async () => {
    lines(water, freeSite)
    expect(await acceptQuote(db(), link(), 'Test Person', now)).toEqual({ ok: true })
    expect(tables.bookings).toHaveLength(1)
  })

  it('accepts a quote sent with another price missing, and staff book it', async () => {
    lines(water, guide)
    expect(await acceptQuote(db(), link(), 'Test Person', now)).toEqual({ ok: true })
    expect(quote().status).toBe('accepted')
    expect(tables.bookings).toHaveLength(0)
    expect(bells[0].title).toMatch(/not booked yet/)
  })
})

describe('booking', () => {
  const book = (over: object = {}) => bookQuote(db(), { tenant_id: 't', quote_id: 'q', quote_type: 'b2c', userId: 'u', role: 'owner', saidYes: true, ...over })

  it('is refused for a ship with no price, even "as it is"', async () => {
    const r = await book({ allowIncomplete: true })
    expect(r.status).toBe(422)
    expect(r.json.gaps).toBeUndefined()
    expect(tables.bookings).toHaveLength(0)
    expect(quote().status).toBe('sent')
  })

  it('asks about another missing price, and books it when staff say so', async () => {
    lines(water, guide)
    expect((await book()).json.gaps).toHaveLength(1)
    expect((await book({ allowIncomplete: true })).status).toBe(200)
  })

  it('a trip already booked still answers with its booking', async () => {
    tables.bookings = [{ id: 'b0', tenant_id: 't', itinerary_id: 'i', quote_type: null, booking_number: 'BK-0', status: 'confirmed' }]
    expect((await book()).json).toMatchObject({ success: false, booking_id: 'b0' })
  })
})

describe('an agent\'s proposal to send it', () => {
  it('shows the missing price to the person who approves', async () => {
    const gaps = await createApprovalStoreQuote(db())
    expect(gaps[0]).toMatchObject({ name: 'MS Example', blocks: true })
  })
})

describe('approving a proposal', () => {
  const intent = async () => {
    const { quoteTarget } = await import('@/lib/agents/intents')
    const { approvalStore } = await import('@/lib/approvals/store')
    const store = approvalStore(db())
    const built = quoteTarget((await store.quote('t', 'b2c_quotes', 'q'))!, 'email')
    if (!built.ok) throw new Error(built.message)
    return { store, row: { id: 'a', tenant_id: 't', kind: 'quote.send', target_table: 'b2c_quotes', target_id: 'q', payload: built.target.payload, preview: built.target.preview, target_fingerprint: built.target.fingerprint, status: 'proposed', expires_at: '2028-01-01', agent_name: 'Agent' } }
  }

  it('is refused for a ship with no price, whoever says "anyway"', async () => {
    const { approveIntent } = await import('@/lib/approvals/decide')
    const { store, row } = await intent()
    const sent: unknown[] = []
    const run = { sendQuote: async () => { sent.push(1); return { ok: true } } }
    const r = await approveIntent(store, run as never, { id: 'u', name: 'U', role: 'owner', tenantId: 't' }, row as never, { allow_incomplete: true }, now)
    expect(r).toMatchObject({ status: 422, body: { code: 'missing_price' } })
    expect(sent).toEqual([])
  })
})
