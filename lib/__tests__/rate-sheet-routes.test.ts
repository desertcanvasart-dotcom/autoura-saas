import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// The two routes of the rate sheet reader: reading (the AI's reply stood in
// for) and saving one rate. Made-up data.

type Row = Record<string, unknown>
const db = vi.hoisted(() => ({ role: 'manager', rows: {} as Record<string, Row[]>, writes: [] as Array<{ table: string; kind: string; data: Row }>, raced: false }))
const ai = vi.hoisted(() => ({ reply: {} as unknown, stop: 'end_turn', sent: null as Row | null }))

vi.mock('@/lib/supabase-server', () => {
  const from = (table: string) => {
    let rows = [...(db.rows[table] ?? [])], write: Row | null = null
    const q: Row = {}
    q.select = () => q
    q.order = () => q
    q.ilike = () => q
    q.eq = (k: string, v: unknown) => { rows = rows.filter(r => r[k] === v); return q }
    q.update = (d: Row) => { write = d; db.writes.push({ table, kind: 'update', data: d }); return q }
    q.insert = (d: Row) => { write = d; rows = [{ id: 'new-id' }]; db.writes.push({ table, kind: 'insert', data: d }); return q }
    q.maybeSingle = async () => ({ data: write && db.raced ? null : rows[0] ?? null, error: null })
    q.single = async () => ({ data: rows[0] ?? null, error: null })
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(ok)
    return q
  }
  return { requireAuth: async () => ({ error: null, supabase: { from }, tenant_id: 't1', role: db.role, user: { id: 'u1' } }) }
})
vi.mock('@/lib/api-role-gate', async original => {
  const real = await original<typeof import('@/lib/api-role-gate')>()
  return { ...real, gateRole: async (need: 'manage') => real.roleDenied(db.role, need) }
})
vi.mock('@/lib/ai-guard', async original => ({ ...(await original<object>()), aiBudgetDenied: async () => null }))
vi.mock('@/lib/ai/anthropic-client', async original => ({
  ...(await original<object>()),
  createMessageWithRetry: async (sent: Row) => { ai.sent = sent; return { stop_reason: ai.stop, content: [{ type: 'text', text: JSON.stringify(ai.reply) }] } },
}))
vi.mock('@/lib/rates/run-currency', () => ({ getTenantRunCurrency: async () => 'EUR' }))
vi.mock('@/lib/suppliers/resolve-property', () => ({ resolveRateProperty: async (_: unknown, a: { name: string }) => ({ property_id: 'ship-1', name: a.name }) }))
vi.mock('@/lib/vocabulary-server', () => ({
  loadVocabulary: async (_: unknown, kind: string) => (kind === 'tier' ? [{ key: 'deluxe', label: 'Deluxe' }] : kind === 'board_basis' ? [{ key: 'bb', label: 'Breakfast' }, { key: 'hb', label: 'Half board' }] : [{ key: 'standard', label: 'Standard' }]),
}))

const { POST: save } = await import('@/app/api/rates/cruises/from-sheet/route')
const { POST: saveHotel } = await import('@/app/api/rates/hotels/from-sheet/route')
const { POST: read } = await import('@/app/api/ai/parse-rate-sheet/route')

const rates = (ppd: number, more: Row = {}) => ({ ppd_eur: ppd, ppd_non_eur: ppd, single_supplement_eur: 50, single_supplement_non_eur: 50, ...more })
const winter = { name: 'Winter', from: '2027-10-01', to: '2028-04-30', rates: { ...rates(100), triple_reduction_eur: 5, triple_reduction_non_eur: 5, guide_rate_eur: 40 } }
const saved = { id: 'r1', tenant_id: 't1', updated_at: 'v1', rate_currency: 'USD', seasons: [winter] }
const peak = { name: 'Peak', from: '2027-12-20', to: '2028-01-05', rates: rates(150, { guide_rate_eur: 60 }) }
const call = async (body: unknown) => {
  const res = await save(new NextRequest('http://x/api', { method: 'POST', body: JSON.stringify(body) }))
  return { status: res.status, body: await res.json() }
}
const toSaved = (more: Row = {}) => ({ rate_id: 'r1', updated_at: 'v1', currency: 'USD', periods: [peak], offered: [], ...more })
const newRate = { supplier_id: 's1', ship_name: 'MS Nile Pearl', cabin_type: 'standard', tier: 'deluxe', ship_category: 'deluxe', nights: [4], embark_city: 'Luxor', disembark_city: 'Aswan', sailing_days: ['mon'] }
const periods = () => db.writes[0].data.seasons as Array<{ name: string; from: string; to: string; rates: Record<string, number> }>

beforeEach(() => {
  db.role = 'manager'; db.writes = []; db.raced = false
  db.rows = { nile_cruises: [saved], suppliers: [{ id: 's1', tenant_id: 't1' }] }
  ai.stop = 'end_turn'; ai.sent = null
})

describe('saving to a rate that exists', () => {
  it('adds the dates and leaves the saved period whole', async () => {
    expect((await call(toSaved())).status).toBe(200)
    expect(periods().map(p => [p.name, p.from, p.to, p.rates.ppd_eur])).toEqual([['Winter', '2027-10-01', '2028-04-30', 100], ['Peak', '2027-12-20', '2028-01-05', 150]])
  })
  it('updates the same dates and keeps a figure the sheet does not give', async () => {
    await call(toSaved({ periods: [{ ...winter, rates: rates(110) }] }))
    expect(periods()).toHaveLength(1)
    expect(periods()[0].rates).toMatchObject({ ppd_eur: 110, guide_rate_eur: 40, triple_reduction_eur: 5 })
  })
  it('refuses a rate changed since it was compared, before or during the save', async () => {
    expect(await call(toSaved({ updated_at: 'v0' }))).toMatchObject({ status: 409, body: { stale: true } })
    expect(db.writes).toEqual([])
    db.raced = true
    expect((await call(toSaved())).status).toBe(409)
  })
  it('refuses another currency, also when the rate uses the company\'s', async () => {
    expect((await call(toSaved({ currency: 'EUR' }))).status).toBe(409)
    db.rows.nile_cruises = [{ ...saved, rate_currency: null }]
    expect((await call(toSaved())).status).toBe(409)
    expect(db.writes).toEqual([])
  })
  it('refuses another company\'s rate', async () => {
    db.rows.nile_cruises = [{ ...saved, tenant_id: 't2' }]
    expect((await call(toSaved())).status).toBe(404)
  })
  it('refuses more periods than a rate holds', async () => {
    const many = Array.from({ length: 24 }, (_, i) => ({ ...peak, from: `2028-06-${String(i + 1).padStart(2, '0')}`, to: `2028-06-${String(i + 1).padStart(2, '0')}` }))
    expect((await call(toSaved({ periods: many }))).status).toBe(400)
    expect(db.writes).toEqual([])
  })
  it('non-EU prices alone: fine beside a saved EU price, refused on new dates', async () => {
    const non = { ppd_non_eur: 90, single_supplement_non_eur: 40 }
    await call(toSaved({ periods: [{ ...winter, rates: non }] }))
    expect(periods()[0].rates).toMatchObject({ ppd_eur: 100, ppd_non_eur: 90 })
    db.writes = []
    expect((await call(toSaved({ periods: [{ ...peak, rates: non }] }))).status).toBe(400)
    expect(db.writes).toEqual([])
  })
})

describe('what is never saved', () => {
  it('bad dates, prices, unknown fields, a missing single extra, nothing at all', async () => {
    const bad = [
      [], [{ ...peak, from: '2027-02-30' }], [{ ...peak, to: '2027-01-01' }], [peak, peak],
      [{ ...peak, rates: rates(0) }], [{ ...peak, rates: rates(-5) }], [{ ...peak, rates: { ppd_eur: '150', single_supplement_eur: 5 } }],
      [{ ...peak, rates: { ppd_eur: 150 } }], [{ ...peak, rates: { ...rates(150), tenant_id: 5 } }],
    ]
    for (const p of bad) expect((await call(toSaved({ periods: p }))).status, JSON.stringify(p)).toBe(400)
    expect(db.writes).toEqual([])
  })
  it('anything from someone who may not manage rates', async () => {
    db.role = 'agent'
    expect((await call(toSaved())).status).toBe(403)
    expect(db.writes).toEqual([])
  })
})

describe('a new rate', () => {
  it('is created in the sheet\'s currency with its cruise and cabin', async () => {
    expect(await call({ currency: 'USD', periods: [peak], new_rate: newRate })).toMatchObject({ status: 201, body: { data: { created: true, ship_name: 'MS Nile Pearl' } } })
    expect(db.writes[0]).toMatchObject({ table: 'nile_cruises', kind: 'insert', data: { tenant_id: 't1', rate_currency: 'USD', duration_nights: [4], cabin_type: 'standard', tier: 'deluxe', embark_city: 'Luxor', property_id: 'ship-1', sailing_days: ['mon'] } })
  })
  it('is refused when it exists, and without its supplier, cabin, tier or length', async () => {
    db.rows.nile_cruises = [{ id: 'r2', tenant_id: 't1', supplier_id: 's1', is_active: true, ship_name: 'ms nile pearl', cabin_type: 'standard', embark_city: 'Luxor', disembark_city: 'Aswan', duration_nights: [4] }]
    expect(await call({ currency: 'USD', periods: [peak], new_rate: newRate })).toMatchObject({ status: 409, body: { stale: true } })
    for (const [patch, status] of [[{ cabin_type: 'Palace' }, 400], [{ tier: '' }, 400], [{ nights: [3, 4] }, 400], [{ supplier_id: 's9' }, 404]] as const) {
      expect((await call({ currency: 'USD', periods: [peak], new_rate: { ...newRate, ...patch } })).status, JSON.stringify(patch)).toBe(status)
    }
    expect(db.writes).toEqual([])
  })
})

describe('a hotel rate', () => {
  const send = async (body: unknown) => {
    const res = await saveHotel(new NextRequest('http://x/api', { method: 'POST', body: JSON.stringify(body) }))
    return { status: res.status, body: await res.json() }
  }
  const toHotel = (more: Row = {}) => toSaved({ board_basis: 'bb', ...more })
  const newHotel = { supplier_id: 's1', property_name: 'Palm Court', city: 'Luxor', zone: 'west_bank', tier: 'deluxe', room: 'Garden view' }
  const add = (patch: Row = {}) => send({ currency: 'USD', periods: [peak], board_basis: 'hb', new_rate: { ...newHotel, ...patch } })
  beforeEach(() => {
    db.rows = {
      accommodation_rates: [{ ...saved, board_basis: 'BB' }], suppliers: [{ id: 's1', tenant_id: 't1', name: 'Palm Hotels' }],
      city_zones: [{ id: 'z1', tenant_id: 't1', city: 'Luxor', key: 'west_bank', label: 'West Bank', is_default: false, rank: 1 }],
    }
  })

  it('gets the new dates beside its own', async () => {
    expect((await send(toHotel())).status).toBe(200)
    expect(db.writes[0].table).toBe('accommodation_rates')
    expect(periods().map(p => p.name)).toEqual(['Winter', 'Peak'])
    expect(db.writes[0].data).toMatchObject({ low_season_from: '2027-10-01' })
    expect(db.writes[0].data).not.toHaveProperty('board_basis')
  })
  it('refuses another meal plan, one not on the list, a change since, and other people', async () => {
    expect((await send(toHotel({ board_basis: 'hb' }))).status).toBe(409)
    expect((await send(toHotel({ board_basis: 'feast' }))).status).toBe(400)
    expect((await send(toHotel({ updated_at: 'v0' }))).body.stale).toBe(true)
    db.role = 'agent'
    expect((await send(toHotel())).status).toBe(403)
    expect(db.writes).toEqual([])
  })
  it('is created with its city, area, meals, and the room it is for', async () => {
    expect((await add()).status).toBe(201)
    expect(db.writes[0]).toMatchObject({ table: 'accommodation_rates', kind: 'insert', data: {
      tenant_id: 't1', property_name: 'Palm Court', supplier_name: 'Palm Hotels', city: 'Luxor', zone: 'west_bank', board_basis: 'hb', tier: 'deluxe', rate_currency: 'USD',
      notes: 'Prices are for: Garden view', ppd_eur: 150, double_rate_eur: 300, single_rate_eur: 200, service_code: 'ACC-LUX-PALM-COURT',
    } })
  })
  it('is not created twice, or without its city, area, tier or supplier', async () => {
    for (const [patch, status] of [[{ city: '' }, 400], [{ zone: '' }, 400], [{ tier: 'x' }, 400], [{ supplier_id: 's9' }, 404]] as const) expect((await add(patch)).status, JSON.stringify(patch)).toBe(status)
    db.rows.accommodation_rates = [{ id: 'h2', tenant_id: 't1', supplier_id: 's1', is_active: true, property_name: 'palm court', city: 'luxor' }]
    expect(await add()).toMatchObject({ status: 409, body: { stale: true } })
    expect(db.writes).toEqual([])
  })
})

describe('reading', () => {
  const sheet = {
    supplier: 'Pearl', currency: 'USD', currency_source: 'usd', passport_source: '', sailings: [], notes: [], unclear: [],
    periods: [{ id: 'p1', label: 'Winter', ranges: [{ from: '2027-10-01', to: '2028-04-30' }], guide: '', guide_currency: '', source: '' }],
    lines: [{ ship: 'Pearl', cabin: 'Standard', nights: [4], passport: '', unit: 'per_person', time: 'per_night', basis_source: '', prices: [{ period: 'p1', double: '280', single: '60', single_is: 'percent', triple: '', triple_is: 'price', source: '' }] }],
  }
  const send = async (parts: Record<string, string | File>) => {
    const form = new FormData()
    for (const [k, v] of Object.entries(parts)) form.append(k, v)
    const res = await read(new NextRequest('http://x/api', { method: 'POST', body: form }))
    return { status: res.status, body: await res.json() }
  }
  beforeEach(() => { ai.reply = sheet })

  it('returns a message\'s prices, and empties one the message does not hold', async () => {
    expect((await send({ text: '280 usd in dbl, sgl 60%' })).body.data.lines[0].prices[0]).toMatchObject({ double: '280', single: '60' })
    const wrong = await send({ text: '208 usd in dbl, sgl 60%' })
    expect(wrong.body.data.lines[0].prices[0].double).toBe('')
    expect(wrong.body.data.unclear[0]).toContain('280')
  })
  it('reads hotels with their own form', async () => {
    ai.reply = { ...sheet, periods: [{ ...sheet.periods[0], last_day: 'night', days: '' }], lines: [{ hotel: 'Palm Court', city: 'Luxor', room: 'Garden', board: 'bb', passport: '', unit: 'per_person', time: 'per_night', nights: 0, basis_source: '', where: '', single_is: 'percent', triple_is: 'price', prices: [{ period: 'p1', double: '80', single: '70', triple: '' }] }] }
    const got = await send({ kind: 'hotel', text: '80 usd in dbl, sgl 70%' })
    expect(got.body.data.lines[0]).toMatchObject({ hotel: 'Palm Court', board: 'bb', prices: [{ double: '80', single: '70', single_is: 'percent' }] })
    expect(String(ai.sent?.system)).toContain('hotel prices')
    expect((await send({ kind: 'boat', text: '80' })).status).toBe(400)
  })
  it('sends a PDF as a document, and nothing about the company', async () => {
    expect((await send({ file: new File(['%PDF-1.4 x'], 'a.pdf', { type: 'application/pdf' }) })).status).toBe(200)
    expect(JSON.stringify(ai.sent)).toContain('application/pdf')
    expect(JSON.stringify(ai.sent)).not.toContain('t1"')
  })
  it('refuses other files before any AI call', async () => {
    expect((await send({ file: new File(['hello'], 'a.txt', { type: 'text/plain' }) })).status).toBe(415)
    expect((await send({ file: new File(['not a pdf'], 'a.pdf', { type: 'application/pdf' }) })).status).toBe(415)
    expect((await send({})).status).toBe(400)
    expect((await send({ text: 'x'.repeat(20_001) })).status).toBe(413)
    expect(ai.sent).toBeNull()
  })
  it('never shows part of a sheet, or an empty one', async () => {
    ai.stop = 'max_tokens'
    expect((await send({ text: '280 60' })).status).toBe(422)
    ai.stop = 'end_turn'
    ai.reply = { ...sheet, lines: Array.from({ length: 201 }, () => sheet.lines[0]) }
    expect((await send({ text: '280 60' })).status).toBe(422)
    ai.reply = { ...sheet, lines: [] }
    expect((await send({ text: '280 60' })).status).toBe(422)
  })
  it('is for managers and above', async () => {
    db.role = 'agent'
    expect((await send({ text: '280 60' })).status).toBe(403)
    expect(ai.sent).toBeNull()
  })
})
