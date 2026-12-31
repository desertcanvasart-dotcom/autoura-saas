import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import type { PoolClient } from 'pg'

// The enquiry agent, stage B (docs/plans/ENQUIRY-AGENT.md): a draft client
// quote from a saved day tour, for the customer of the agent's own task.

type Row = Record<string, unknown>
const s = vi.hoisted(() => ({ enquiry: null as unknown, sale: null as unknown }))
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => ({}), adminDb: () => ({}) }))
vi.mock('@/lib/enquiries/load', () => ({ loadEnquiries: async () => (s.enquiry ? [s.enquiry] : []) }))
vi.mock('@/lib/itineraries/default-cost-mode', () => ({ defaultCostMode: async () => 'auto' }))
vi.mock('@/lib/pricing/line-supplier-currency', () => ({ recordSupplierCurrency: async () => {} }))
vi.mock('@/lib/promotions/server', () => ({
  applySale: async (_d: unknown, _t: string, _trip: unknown, r: Row) => ({ refused: null, fields: { selling_price: r.selling_price, price_per_person: r.price_per_person, valid_until: r.valid_until, sale: null, ...(s.sale as Row ?? {}) } }),
}))

import { quoteEnquiry, tripLines } from '@/lib/agents/enquiry-quote'
import { engine } from '@/lib/agents/quotes'
import { itineraryServiceLines } from '@/lib/pricing/itinerary-completeness'
import { mapServicesToSlots } from '@/app/pricing-grid/lib/slot-mapping'
import { systemPrompt } from '@/lib/agents/runtime/run'
import { toolsFor } from '@/lib/agents/runtime/tools'

const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const ctx = { tenantId: U(1), agentId: U(9), agentName: 'Demo Agent', scopes: ['quotes:create'] } as never
const NOW = new Date('2026-12-17T12:00:00Z')
const body = { variation_id: U(3), travel_date: '2027-02-15', num_pax: 2 }
const line = (service_id: string, service_name: string, service_category: string, quantity: number, unit_cost: number) =>
  ({ service_id, service_name, service_category, rate_type: service_category, rate_source: 'x', quantity_mode: quantity > 1 ? 'per_pax' : 'fixed', quantity, unit_cost, line_total: unit_cost * quantity, is_optional: false, day_number: 1 })
const services = [
  line('day1-transport', 'Hotel and tour car', 'transportation', 1, 40), line('day1-guide', 'English Speaking Guide', 'guide', 1, 30), line('day1-tip-0', 'Guide tip', 'tips', 1, 10),
  line(`entrance-${U(7)}`, 'Demo Museum', 'entrance', 2, 10), line(`entrance-${U(8)}`, 'Free Street', 'entrance', 2, 0), line('water-all-days', 'Bottled Water', 'water', 2, 1), line('day1-lunch', 'Lunch', 'meal', 2, 9),
]
const price = (over: Row = {}) => ({ variation_id: U(3), variation_name: 'Private', template_name: 'Demo Day', num_pax: 2, travel_date: '2027-02-15', is_eur_passport: true, services, optional_services: [], total_cost: 120, margin_percent: 25, margin_amount: 30, selling_price: 165, price_per_person: 82.5, season_name: 'Peak', season_percent: 10, season_premium: 15, currency: 'EUR', complete: true, holes: [], warnings: ['Check the day.'], ...over })
const enquiry = (f: Row = {}, t: Row = {}) => ({
  facts: { id: 'case', client_id: U(4), opened_at: '2026-12-16T09:00:00Z', closed_as: null, booking: null, itinerary: null, quotes: [], enquiry: { children: 0 }, plan: null, manual_quoted_at: null, conversation_id: null, last_inbound_at: null, first_reply_at: null, ...f },
  talk: { lastInbound: null, ours: [], blocked: false, ...t }, conversations: [], step: null, savedTour: null,
})
const tour = { id: U(5), template_name: 'Demo Day Tour', duration_days: 1, cities_covered: ['Cairo'], tier: 'standard', min_pax: null, max_pax: null, template_active: true, itinerary: [{ title: 'A day in Cairo', city: 'Cairo', description: 'The day.', attractions: ['Demo Museum', 'Free Street'] }] }
function tx(o: { open?: Row; tour?: Row | null; task?: Row } = {}) {
  const wrote: Record<string, Row> = {}
  return { wrote, query: async (sql: string, p: unknown[]) => {
    const into = sql.match(/^insert into public\.(\w+) \((.+?)\) values/)
    if (into) { const row = Object.fromEntries(into[2].replace(/"/g, '').split(', ').map((c, i) => [c, p[i]])); wrote[into[1]] = row; return { rows: [{ id: into[1] === 'itineraries' ? U(6) : U(2), ...row }] } }
    if (sql.includes('save_pricing_grid_days')) { wrote.days = JSON.parse(p[1] as string); return { rows: [] } }
    if (sql.includes('from public.tasks')) return { rows: [o.task ?? { service_type: 'enquiry', linked_id: U(4), generation_snapshot: { enquiry: { case_id: 'case' } } }] }
    if (sql.includes('from public.b2c_quotes')) return { rows: o.open ? [o.open] : [] }
    if (sql.includes('t.duration_days')) return { rows: o.tour === null ? [] : [{ ...tour, ...o.tour }] }
    if (sql.includes('from public.tour_variations')) return { rows: [{ variation_name: 'Private', template_name: 'Demo Day Tour', is_active: true }] }
    if (sql.includes('from public.tenants')) return { rows: [{ default_margin_percent: 25, markup_by_type: null }] }
    if (sql.includes('from public.clients')) return { rows: [{ full_name: 'Demo Person', email: 'demo@example.com', phone: null, whatsapp: '+15005550001', nationality: null }] }
    if (sql.includes('generate_b2c_quote_number')) return { rows: [{ n: 'B2C-2026-0001' }] }
    return { rows: [] }
  } } as unknown as PoolClient & { wrote: Record<string, Row> }
}
const asked: Row[] = []
const priceAs = (f: (b: Row) => Row) => { engine.price = (async (_t: string, b: Row) => { asked.push(b); return { status: 200, body: { data: price(f(b)) } } }) as never }
beforeEach(() => { s.enquiry = enquiry(); s.sale = null; asked.length = 0; priceAs(b => ({ is_eur_passport: b.is_eur_passport })) })
const run = async (t = tx(), b: Row = body) => { const r = await quoteEnquiry(t, ctx, U(5), b, NOW); return { t, status: r.status, code: (r.body as { error?: { code: string } }).error?.code, data: (r.body as { data?: Row }).data } }

describe('the draft quote', () => {
  it('is a client quote on a trip of its own, at the engine\'s price, for the enquiry\'s customer', async () => {
    const r = await run()
    expect(r.status).toBe(201)
    expect(r.data).toMatchObject({ quote_type: 'b2c', quote_number: 'B2C-2026-0001', status: 'draft', selling_price: 165 })
    expect(r.t.wrote.b2c_quotes).toMatchObject({
      client_id: U(4), itinerary_id: U(6), num_travelers: 2, total_cost: 120, selling_price: 165, price_per_person: 82.5, season_premium: 15,
      agent_id: U(9), agent_name: 'Demo Agent', valid_until: '2027-01-16', internal_notes: expect.stringContaining('Check the day.'),
    })
    // The trip is without the season's premium, as the Quote Builder keeps it.
    expect(r.t.wrote.itineraries).toMatchObject({ client_id: U(4), selling_price: 150, profit: 30, package_type: 'day-trips', status: 'draft', tour_template_id: U(5), start_date: '2027-02-15', end_date: '2027-02-15', client_phone: '+15005550001' })
    expect(r.t.wrote.days).toMatchObject([{ day_number: 1, title: 'A day in Cairo', city: 'Cairo', attractions: ['Demo Museum', 'Free Street'], lunch_included: true, hotel_included: false }])
  })
  it('takes the sale that is on, and does not outlive the travel day', async () => {
    s.sale = { selling_price: 150, price_per_person: 75, sale: { name: 'Demo sale' } }
    expect((await run()).data).toMatchObject({ selling_price: 150, on_sale: true })
    priceAs(() => ({ travel_date: '2026-12-20' }))
    expect((await run(tx(), { ...body, travel_date: '2026-12-20' })).t.wrote.b2c_quotes.valid_until).toBe('2026-12-20')
  })
  it('its lines add up, none looks unpriced, and the Quote Builder opens each in its own row', () => {
    const lines = tripLines(price() as never, null)
    expect(lines.reduce((a, l) => a + Number(l.total_cost), 0)).toBe(120)
    expect(itineraryServiceLines([{ services: lines as never }]).some(l => l.unpriced)).toBe(false)
    expect(lines.find(l => l.service_name === 'Demo Museum')).toMatchObject({ rate_table: 'entrance_fees', rate_id: U(7), service_type: 'entrance_fee' })
    const used = mapServicesToSlots(lines.map((l, i) => ({ id: String(i), rate_eur: 0, rate_non_eur: 0, ...l })) as never, 2).filter(x => x.selectedItems.length)
    expect(used.map(x => x.slotId).sort()).toEqual(['entrance_fees', 'guide', 'meals', 'route', 'tipping', 'water'])
  })
  it('a markup by type goes on each line', () => {
    const lines = tripLines(price() as never, { general: 25, byType: { guide: 40 } } as never)
    expect(lines.find(l => l.service_type === 'guide')!.markup_percent).toBe(40)
    expect(lines.find(l => l.service_type === 'meal')!.markup_percent).toBe(25)
  })
})

describe('EU or non-EU prices', () => {
  const note = 'Nationality not known'
  it('nobody said: the dearer one, and the draft says so', async () => {
    priceAs(b => ({ is_eur_passport: b.is_eur_passport, selling_price: b.is_eur_passport ? 165 : 180 }))
    const r = await run()
    expect(r.data).toMatchObject({ selling_price: 180 })
    expect(r.t.wrote.itineraries).toMatchObject({ is_euro_passport: false })
    expect(r.t.wrote.b2c_quotes.internal_notes).toContain(`${note}: priced at the higher, non-EU rates`)
  })
  it('said by the agent, or the same price either way: no note', async () => {
    expect((await run()).t.wrote.b2c_quotes.internal_notes).not.toContain(note)
    priceAs(b => ({ is_eur_passport: b.is_eur_passport, selling_price: b.is_eur_passport ? 165 : 180 }))
    const r = await run(tx(), { ...body, is_eur_passport: true })
    expect(r.data).toMatchObject({ selling_price: 165 })
    expect(r.t.wrote.b2c_quotes.internal_notes).not.toContain(note)
  })
})

describe('it refuses, and saves nothing', () => {
  const refused = async (code: string, t = tx(), b: Row = body) => { const r = await run(t, b); expect(r.code).toBe(code); expect(t.wrote).toEqual({}) }
  it('when the request is not its own, closed, blocked or booked', async () => {
    await refused('no_enquiry', tx({ task: { service_type: 'trip_check', linked_id: 'x', generation_snapshot: {} } }))
    s.enquiry = null; await refused('closed')
    s.enquiry = enquiry({}, { blocked: true }); await refused('closed')
    s.enquiry = enquiry({ closed_as: 'lost' }); await refused('closed')
  })
  it('when there is a quote already, also one made a second ago', async () => {
    await refused('already_quoted', tx({ open: { quote_number: 'B2C-1', status: 'draft' } }))
    s.enquiry = enquiry({ manual_quoted_at: '2026-12-16T10:00:00Z' }); await refused('already_quoted')
  })
  it('for children, longer trips, tours switched off and the wrong group size', async () => {
    await refused('not_a_day_tour', tx({ tour: { duration_days: 8 } }))
    await refused('inactive', tx({ tour: { template_active: false } }))
    await refused('group_size', tx({ tour: { min_pax: 4 } }))
    await refused('not_found', tx({ tour: null }))
    s.enquiry = enquiry({ enquiry: { children: 1 } }); await refused('children')
  })
  it('when a rate is missing', async () => {
    priceAs(() => ({ complete: false, holes: [{ message: 'No guide rate' }] })); await refused('incomplete')
  })
  it('a price, a markup, a client or a partner from the agent', async () => {
    for (const k of ['selling_price', 'margin_percent', 'client_id', 'partner_id', 'allow_incomplete']) await refused('unknown_field', tx(), { ...body, [k]: 1 })
    await refused('invalid', tx(), { ...body, travel_date: '2020-01-01' })
  })
})

it('the tool and its rules need Make draft quotes', () => {
  expect(toolsFor(['quotes:create']).map(t => t.name)).toContain('create_enquiry_quote')
  const prompt = (scopes: string[]) => systemPrompt({ id: 'a', name: 'A', scopes: scopes as never, instructions: null }, 'Co', '2026-12-17')
  expect(prompt(['messages:read', 'messages:draft', 'quotes:create'])).toContain('create_enquiry_quote once')
  expect(prompt(['messages:read', 'messages:draft'])).not.toContain('create_enquiry_quote')
})

it('migration 539 runs twice, and a removed agent leaves its name on the quote', async () => {
  const pg = new PGlite()
  await pg.exec('create table agents(id uuid primary key); create table b2c_quotes(id serial);')
  const sql = readFileSync('supabase/migrations/539_agent_client_quotes.sql', 'utf8')
  await pg.exec(sql); await pg.exec(sql)
  await pg.exec(`insert into agents values ('${U(9)}'); insert into b2c_quotes(agent_id, agent_name) values ('${U(9)}', 'Demo Agent'); delete from agents;`)
  expect((await pg.query('select agent_id, agent_name from b2c_quotes')).rows).toEqual([{ agent_id: null, agent_name: 'Demo Agent' }])
})
