import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { PoolClient } from 'pg'

vi.mock('@/lib/b2b/price-variation', () => ({ priceVariation: vi.fn() }))

import { parseQuoteRequest, engineBody, priceView, createQuote, priceQuote, engine } from '@/lib/agents/quotes'
import type { AgentContext } from '@/lib/agents/db'
import type { PriceCalculationResult } from '@/lib/b2b/price-variation'

// ============================================================================
// POST /api/v1/quotes(/price): an agent prices one of its company's tours with
// the company's own engine, rates and margin, and saves a DRAFT quote marked
// with the agent. It never picks the margin, and sees costs only with
// rates:cost:read.
// ============================================================================

const T = '00000000-0000-4000-8000-00000000000a'
const AGENT = '00000000-0000-4000-8000-0000000000a1'
const VAR = '00000000-0000-4000-8000-0000000000c1'
const PARTNER = '00000000-0000-4000-8000-0000000000d1'
const CLIENT = '00000000-0000-4000-8000-0000000000e1'
const NOW = new Date('2026-12-02T10:00:00Z')

const ctx = (scopes: string[] = ['quotes:create']): AgentContext =>
  ({ tokenId: 'tok', tenantId: T, agentId: AGENT, agentName: 'Sales bot', scopes: scopes as AgentContext['scopes'] })

const good = { variation_id: VAR, num_pax: 4, travel_date: '2027-03-10' }

function result(over: Partial<PriceCalculationResult> = {}): PriceCalculationResult {
  return {
    variation_id: VAR, variation_name: 'Private', template_name: 'Cairo Classic', num_pax: 4, travel_date: '2027-03-10',
    season: 'high', is_eur_passport: true, tour_leader_included: false,
    services: [
      { service_id: 's1', service_name: 'Giza entry', service_category: 'entrance', rate_type: null, rate_source: 'rates', quantity_mode: 'pp', quantity: 4, unit_cost: 25, line_total: 100, is_optional: false, day_number: 1 },
    ],
    optional_services: [
      { service_id: '00000000-0000-4000-8000-0000000000f1', service_name: 'Sound and light', service_category: 'activity', rate_type: null, rate_source: 'rates', quantity_mode: 'pp', quantity: 4, unit_cost: 10, line_total: 40, is_optional: true, day_number: 1, is_selected: true, selling_price: 60 },
    ],
    subtotal_cost: 140, optional_total: 40, total_cost: 140, tour_leader_cost: 0, margin_percent: 20, margin_amount: 28,
    selling_price: 168, price_per_person: 42, single_supplement: 15, currency: 'USD',
    pax_pricing_table: [], complete: true, holes: [],
    ...over,
  }
}

interface Call { sql: string; params: unknown[] }

/** A transaction that answers by what the SQL asks for. */
function fakeTx(over: { variation?: object | null; partner?: boolean; client?: object | null; margin?: number | null } = {}) {
  const calls: Call[] = []
  const tx = {
    calls,
    query: async (sql: string, params: unknown[] = []) => {
      calls.push({ sql, params })
      if (/from public\.tour_variations/.test(sql)) {
        const v = over.variation === undefined ? { variation_name: 'Private', template_name: 'Cairo Classic', is_active: true } : over.variation
        return { rows: v ? [v] : [] }
      }
      if (/from public\.b2b_partners/.test(sql)) return { rows: over.partner === false ? [] : [{ '?column?': 1 }] }
      if (/from public\.tenants/.test(sql)) return { rows: [{ default_margin_percent: over.margin === undefined ? 20 : over.margin }] }
      if (/from public\.clients/.test(sql)) {
        const c = over.client === undefined ? { full_name: 'Ana Ruiz', email: 'ana@example.com', phone: null, whatsapp: '+34600000000', nationality: 'ES' } : over.client
        return { rows: c ? [c] : [] }
      }
      if (/generate_b2b_quote_number/.test(sql)) return { rows: [{ n: 'B2B-2026-0042' }] }
      if (/insert into public\.b2b_quotes/.test(sql)) {
        return { rows: [{ id: 'q1', quote_number: params[1], status: params[2], source: params[3], agent_name: 'Sales bot', valid_until: '2027-01-01', created_at: NOW.toISOString() }] }
      }
      throw new Error(`unexpected SQL: ${sql}`)
    },
  }
  return tx as unknown as PoolClient & { calls: Call[] }
}

const insertRow = (tx: { calls: Call[] }) => {
  const call = tx.calls.find(c => /insert into public\.b2b_quotes/.test(c.sql))!
  const cols = call.sql.match(/\(([^)]*)\) values/)![1].split(', ').map(c => c.replace(/"/g, ''))
  return Object.fromEntries(cols.map((c, i) => [c, call.params[i]]))
}

let priceSpy: ReturnType<typeof vi.fn>
beforeEach(() => {
  priceSpy = vi.fn(async () => ({ status: 200, body: { success: true, data: result() } }))
  engine.price = priceSpy as unknown as typeof engine.price
})

describe('parseQuoteRequest', () => {
  it('accepts a tour, a group and a date', () => {
    const r = parseQuoteRequest(good, false, NOW)
    expect(r.ok).toBe(true)
  })

  it('never lets the agent set the margin or a price', () => {
    for (const k of ['margin_percent', 'selling_price', 'total_cost']) {
      const r = parseQuoteRequest({ ...good, [k]: 5 }, true, NOW)
      expect(r).toMatchObject({ ok: false, code: 'unknown_field' })
    }
  })

  it('refuses a bad group, a past or impossible date, and unknown guide options', () => {
    expect(parseQuoteRequest({ ...good, num_pax: 0 }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, num_pax: 2.5 }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, travel_date: '2026-12-01' }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, travel_date: '2027-02-30' }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, guide_grade: 'junior' }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, guide_mode: 'sometimes' }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, variation_id: 'x' }, false, NOW).ok).toBe(false)
  })

  it('takes client and validity fields only when saving', () => {
    expect(parseQuoteRequest({ ...good, client_id: CLIENT }, false, NOW).ok).toBe(false)
    expect(parseQuoteRequest({ ...good, client_id: CLIENT, valid_days: 14 }, true, NOW).ok).toBe(true)
  })
})

describe('engineBody', () => {
  it("prices with the company's margin and the agent's choices", () => {
    const p = parseQuoteRequest({ ...good, partner_id: PARTNER, guide_grade: 'senior', is_eur_passport: false }, false, NOW)
    if (!p.ok) throw new Error(p.error)
    expect(engineBody(p.req, 18)).toEqual({
      variation_id: VAR, num_pax: 4, travel_date: '2027-03-10', is_eur_passport: false, margin_percent: 18,
      partner_id: PARTNER, tour_leader_included: false, guide_grade: 'senior',
    })
  })
})

describe('priceView', () => {
  it('shows selling prices only, without rates:cost:read', () => {
    const v = priceView(result(), { costs: false, rateSheet: false, tripName: 'Cairo Classic — Private' })
    expect(v).toMatchObject({ selling_price: 168, price_per_person: 42, currency: 'USD', complete: true })
    const text = JSON.stringify(v)
    for (const k of ['total_cost', 'margin', 'unit_cost', 'line_total', 'single_supplement', 'tour_leader_cost']) expect(text).not.toContain(k)
  })

  it('adds costs and margin with rates:cost:read', () => {
    const v = priceView(result(), { costs: true, rateSheet: false, tripName: null })
    expect(v).toMatchObject({ total_cost: 140, margin_percent: 20, margin_amount: 28 })
    expect((v.services as Array<Record<string, unknown>>)[0]).toMatchObject({ unit_cost: 25, line_total: 100 })
  })
})

describe('POST /api/v1/quotes/price', () => {
  it("prices through the engine for the token's company, with its margin", async () => {
    const tx = fakeTx({ margin: 18 })
    const out = await priceQuote(tx, ctx(), good)
    expect(out.status).toBe(200)
    expect(priceSpy).toHaveBeenCalledWith(T, expect.objectContaining({ variation_id: VAR, margin_percent: 18 }))
    expect((out.body as { data: Record<string, unknown> }).data).toMatchObject({ trip_name: 'Cairo Classic — Private', selling_price: 168 })
    expect(tx.calls.some(c => /insert/.test(c.sql))).toBe(false)
  })

  it('refuses a tour of another company before pricing it', async () => {
    const out = await priceQuote(fakeTx({ variation: null }), ctx(), good)
    expect(out.status).toBe(404)
    expect(priceSpy).not.toHaveBeenCalled()
  })

  it("refuses a partner that isn't the company's", async () => {
    const out = await priceQuote(fakeTx({ partner: false }), ctx(), { ...good, partner_id: PARTNER })
    expect(out.status).toBe(404)
    expect(priceSpy).not.toHaveBeenCalled()
  })

  it('says so when there are no rates to price from', async () => {
    priceSpy.mockResolvedValueOnce({ status: 200, body: { data: result({ total_cost: 0, selling_price: 0 }) } })
    const out = await priceQuote(fakeTx(), ctx(), good)
    expect(out).toMatchObject({ status: 422, body: { error: { code: 'not_priced' } } })
  })
})

describe('POST /api/v1/quotes', () => {
  it('saves a draft quote marked with the agent', async () => {
    const tx = fakeTx()
    const out = await createQuote(tx, ctx(), { ...good, client_id: CLIENT, notes: 'From WhatsApp' }, NOW)
    expect(out.status).toBe(201)
    expect(out.recordIds).toEqual(['q1'])
    const row = insertRow(tx)
    expect(row).toMatchObject({
      tenant_id: T, status: 'draft', source: 'agent', quote_number: 'B2B-2026-0042',
      created_by: AGENT, agent_id: AGENT, agent_name: 'Sales bot',
      selling_price: 168, price_per_person: 42, margin_percent: 20, currency: 'USD',
      trip_name: 'Cairo Classic — Private', client_name: 'Ana Ruiz', client_phone: '+34600000000',
      valid_until: '2027-01-01', notes: 'From WhatsApp', guide_mode: null,
    })
    // the chosen optional travels with the quote
    expect(JSON.parse(row.services_snapshot as string).map((s: { service_id: string }) => s.service_id)).toEqual(['s1', '00000000-0000-4000-8000-0000000000f1'])
    // the answer has no costs without rates:cost:read
    expect(JSON.stringify(out.body)).not.toContain('total_cost')
  })

  it('refuses an incomplete price unless told to keep it', async () => {
    priceSpy.mockResolvedValue({ status: 200, body: { data: result({ complete: false, holes: [{ message: 'No hotel rate' }] }) } })
    const refused = await createQuote(fakeTx(), ctx(), good, NOW)
    expect(refused).toMatchObject({ status: 422, body: { error: { code: 'incomplete', holes: ['No hotel rate'] } } })
    const kept = await createQuote(fakeTx(), ctx(), { ...good, allow_incomplete: true }, NOW)
    expect(kept.status).toBe(201)
  })

  it("refuses a client that isn't the company's", async () => {
    const out = await createQuote(fakeTx({ client: null }), ctx(), { ...good, client_id: CLIENT }, NOW)
    expect(out.status).toBe(404)
  })

  it('fails the whole call when the engine breaks, so nothing is saved', async () => {
    priceSpy.mockResolvedValueOnce({ status: 500, body: { error: 'boom' } })
    await expect(createQuote(fakeTx(), ctx(), good, NOW)).rejects.toThrow(/pricing engine/)
  })
})
