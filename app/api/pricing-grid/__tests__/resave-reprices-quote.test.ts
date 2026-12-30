import { describe, it, expect, vi, beforeEach } from 'vitest'

// ============================================================================
// Re-saving an itinerary from the Pricing Grid ("Update Itinerary").
// Live 2026-09-30: water added and saved, "price never changed". The save DID
// reprice the itinerary — but it also inserted a NEW draft B2C quote every
// time, so the quote the operator was working from kept the old price, and
// it stamped a fresh random ITN code (and status 'draft') over the
// itinerary on every save.
// ============================================================================

type Row = Record<string, unknown>
let tables: Record<string, Row[]>
let seq = 0
const adminRpc = vi.fn(async (fn: string, _args?: Row) => ({ data: fn === 'generate_b2c_quote_number' ? `Q-NEW-${++seq}` : null, error: null }))

interface Query {
  select: (columns?: string) => Query
  insert: (rows: Row | Row[]) => Query
  update: (patch: Row) => Query
  eq: (column: string, value: unknown) => Query
  in: (column: string, values: unknown[]) => Query
  is: (column: string, value: unknown) => Query
  ilike: (column: string, value: unknown) => Query
  order: (column: string, opts?: { ascending?: boolean }) => Query
  limit: (n: number) => Query
  single: () => Promise<{ data: Row | null; error: null }>
  maybeSingle: () => Promise<{ data: Row | null; error: null }>
  then: <T>(resolve: (r: { data: Row[]; error: null }) => T, reject?: (e: unknown) => T) => Promise<T>
}

function from(name: string) {
  let op: 'select' | 'insert' | 'update' = 'select'
  let payload: Row[] = []
  let patch: Row = {}
  let desc = false
  let max = Infinity
  const filters: Array<(r: Row) => boolean> = []
  const run = (): Row[] => {
    const all = (tables[name] ??= [])
    if (op === 'insert') {
      const rows = payload.map(r => ({ id: `${name}-${++seq}`, created_at: String(seq).padStart(4, '0'), ...r }))
      all.push(...rows)
      return rows
    }
    let rows = all.filter(r => filters.every(f => f(r)))
    if (op === 'update') rows.forEach(r => Object.assign(r, patch))
    if (desc) rows = [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    return rows.slice(0, max).map(r => ({ ...r }))
  }
  const q: Query = {
    select: () => q,
    insert: rows => ((op = 'insert'), (payload = Array.isArray(rows) ? rows : [rows]), q),
    update: p => ((op = 'update'), (patch = p), q),
    eq: (c, v) => (filters.push(r => r[c] === v), q),
    in: (c, vs) => (filters.push(r => vs.includes(r[c])), q),
    is: () => q,
    ilike: () => q,
    order: (_c, opts) => ((desc = opts?.ascending === false), q),
    limit: n => ((max = n), q),
    single: async () => ({ data: run()[0] ?? null, error: null }),
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    then: (res, rej) => Promise.resolve({ data: run(), error: null as null }).then(res, rej),
  }
  return q
}

const savedDays = vi.fn()
async function rpc(_fn?: string, args?: Row) {
  savedDays(args?.p_days)
  return { data: [{ days_inserted: 1, services_inserted: 1 }], error: null }
}

vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, status: 200, tenant_id: 't1', user: { id: 'u1' }, role: 'member', supabase: { from, rpc } }),
  createAdminClient: () => ({ rpc: adminRpc, from }),
}))
// No rates on file, unless a test gives some: each pick keeps the price it carries.
let gridRates: Row = {}
vi.mock('@/lib/pricing/grid-rates', () => ({ loadGridRates: async () => gridRates }))
vi.mock('@/lib/grid-client-link', () => ({
  resolveGridClient: async () => ({ clientId: null, how: 'none' }),
}))

const water = (days = 1) => Array.from({ length: days }, (_, i) => ({
  id: `d${i + 1}`, dayNumber: i + 1, title: 'Cairo', city: 'Cairo', description: '',
  slots: [
    { slotId: 'entrance_fees', selectedItems: [{ rateId: 'e1', name: 'Pyramids', rateEur: 10, rateNonEur: 10 }], customAmount: 0 },
    { slotId: 'water', selectedItems: [{ rateId: 'water-standard', name: 'Water', rateEur: 2, rateNonEur: 2 }], customAmount: 0 },
  ],
}))

async function save(config: Row, days = water(), extra: Row = {}) {
  const { POST } = await import('@/app/api/pricing-grid/save/route')
  const res = await POST(new Request('http://x', {
    method: 'POST',
    body: JSON.stringify({
      config: {
        clientType: 'b2c', pax: 2, passport: 'eu', withGuide: true, marginPercent: 25, currency: 'EUR',
        startDate: '2026-11-01', clientName: 'Smith', tourName: 'Cairo', tier: 'standard', ...config,
      },
      days,
      ...extra,
    }),
  }) as never)
  return { status: res.status, ...(await res.json()) }
}

beforeEach(() => {
  seq = 100
  gridRates = {}
  adminRpc.mockClear()
  savedDays.mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  tables = {
    itineraries: [{
      id: 'it1', tenant_id: 't1', itinerary_code: 'ITN-S-2026-6476', status: 'confirmed',
      notes: 'Client asked for a quiet hotel', trip_name: 'Cairo Classic', total_cost: 30,
    }],
    b2c_quotes: [
      { id: 'q-old', itinerary_id: 'it1', quote_number: 'Q-1', status: 'rejected', selling_price: 10, created_at: '0001' },
      { id: 'q1', itinerary_id: 'it1', quote_number: 'Q-2', status: 'draft', selling_price: 30, created_at: '0002' },
    ],
  }
})

const itinerary = () => tables.itineraries[0]
const quote = (id: string) => tables.b2c_quotes.find(q => q.id === id)!

describe('Update Itinerary from the Pricing Grid', () => {
  it("reprices the itinerary's open quote instead of adding a new one", async () => {
    // (Pyramids 10 + water 2) × 2 pax = 24 cost → 30 at 25%; two days → 60.
    const body = await save({ itineraryId: 'it1' }, water(2))
    expect(body.success).toBe(true)
    expect(body.quoteAction).toBe('updated')
    expect(body).toMatchObject({ quoteId: 'q1', quoteNumber: 'Q-2', previousSellingTotal: 30, sellingTotal: 60 })
    expect(tables.b2c_quotes).toHaveLength(2)
    expect(quote('q1')).toMatchObject({ selling_price: 60, total_cost: 48, price_per_person: 30, margin_percent: 25, num_travelers: 2 })
    // The closed quote is left alone.
    expect(quote('q-old').selling_price).toBe(10)
  })

  it('records a version of the repriced quote', async () => {
    await save({ itineraryId: 'it1' })
    expect(adminRpc).toHaveBeenCalledWith('create_b2c_quote_version', {
      p_quote_id: 'q1', p_changed_by: 'u1', p_change_reason: 'Repriced from the Pricing Grid',
    })
    expect(adminRpc).not.toHaveBeenCalledWith('generate_b2c_quote_number')
  })

  it("keeps the itinerary's code, status and notes", async () => {
    const body = await save({ itineraryId: 'it1' })
    expect(body.itineraryCode).toBe('ITN-S-2026-6476')
    expect(itinerary()).toMatchObject({
      itinerary_code: 'ITN-S-2026-6476', status: 'confirmed', notes: 'Client asked for a quiet hotel',
      trip_name: 'Cairo', total_cost: 30,
    })
  })

  it('an accepted quote keeps its agreed price — the new price goes on a new draft', async () => {
    quote('q1').status = 'accepted'
    const body = await save({ itineraryId: 'it1' }, water(2))
    expect(body.quoteAction).toBe('created')
    expect(quote('q1').selling_price).toBe(30)
    const created = tables.b2c_quotes.find(q => q.id === body.quoteId)!
    expect(created).toMatchObject({ itinerary_id: 'it1', status: 'draft', selling_price: 60 })
  })

  it('a deleted itinerary is said plainly, nothing is written, and it saves as new', async () => {
    const before = tables.b2c_quotes.length
    const body = await save({ itineraryId: 'gone' })
    expect(body).toMatchObject({ status: 404, success: false, tripGone: true })
    expect(body.error).toMatch(/was deleted/)
    expect(tables.itineraries).toHaveLength(1)
    expect(tables.b2c_quotes).toHaveLength(before)
    const again = await save({ itineraryId: null })
    expect(again.success).toBe(true)
    expect(tables.itineraries).toHaveLength(2)
  })

  it('a first save creates the itinerary and its quote', async () => {
    const body = await save({})
    expect(body.quoteAction).toBe('created')
    expect(body.itineraryCode).toMatch(/^ITN-S-\d{4}-\d{4}$/)
    expect(tables.b2c_quotes.filter(q => q.itinerary_id === body.itineraryId)).toHaveLength(1)
  })
})

describe('another version of a quote', () => {
  const of = { quoteId: 'q1', number: 'Q-2', fingerprint: 'as-seen', total: 30, currency: 'EUR', choices: { hotels: 'without' } as Row }
  const ownNight = () => water().map(d => ({ ...d, ownHotel: { rateId: null } }))
  beforeEach(() => { for (const q of tables.b2c_quotes) Object.assign(q, { tenant_id: 't1', variant_of: null }) })

  it('is its own trip and quote, linked to the main one, which stays as it was', async () => {
    const before = JSON.stringify([itinerary(), quote('q1')])
    const body = await save({ variantOf: of }, ownNight())
    expect(body).toMatchObject({ success: true, quoteAction: 'created' })
    expect(body.itineraryId).not.toBe('it1')
    expect(quote(body.quoteId)).toMatchObject({ variant_of: 'q1', variant_choices: { hotels: 'without' }, main_fingerprint: 'as-seen', itinerary_id: body.itineraryId, selling_price: 30 })
    expect(tables.itineraries.find(i => i.id === body.itineraryId)!.own_hotels).toMatchObject([{ day: 1, rate_id: null }])
    expect(JSON.stringify([itinerary(), quote('q1')])).toBe(before)
  })

  it('a tab opened before versions had choices still saves the one without hotels', async () => {
    const { choices: _choices, ...old } = of
    const body = await save({ withoutHotelsOf: old }, ownNight())
    expect(quote(body.quoteId)).toMatchObject({ variant_of: 'q1', variant_choices: { hotels: 'without' } })
  })

  it('made again goes over the same trip and quote', async () => {
    const first = await save({ variantOf: of }, ownNight())
    const again = await save({ variantOf: { ...of, fingerprint: 'newer' }, itineraryId: first.itineraryId }, ownNight())
    expect(again).toMatchObject({ quoteAction: 'updated', quoteId: first.quoteId })
    expect(quote(first.quoteId).main_fingerprint).toBe('newer')
  })

  it('refuses the same version twice, the main trip itself and a closed main quote, and writes nothing', async () => {
    await save({ variantOf: of }, ownNight())
    const size = () => [tables.itineraries.length, tables.b2c_quotes.length]
    const before = size()
    expect((await save({ variantOf: of }, ownNight())).status).toBe(409)
    expect((await save({ variantOf: of, itineraryId: 'it1' }, ownNight())).status).toBe(409)
    expect((await save({ variantOf: { ...of, choices: {} } }, ownNight())).status).toBe(409)
    quote('q1').status = 'accepted'
    expect((await save({ variantOf: of }, ownNight())).status).toBe(409)
    expect(size()).toEqual(before)
  })

  it('three others at most; a closed one gives up its place', async () => {
    const es = (language: string) => ({ ...of, choices: { guide: { language } } })
    const made = [await save({ variantOf: of }), await save({ variantOf: es('Spanish') }), await save({ variantOf: es('French') })]
    expect(made.every(m => m.success)).toBe(true)
    expect(await save({ variantOf: es('German') })).toMatchObject({ status: 409, error: expect.stringContaining('already has 3') })
    quote(made[1].quoteId).status = 'rejected'
    expect((await save({ variantOf: es('German') })).success).toBe(true)
    expect(quote(made[1].quoteId)).toMatchObject({ variant_of: null, variant_choices: { guide: { language: 'Spanish' } } })
  })

  it('on another date: the date saved is the version, the same date with nothing else is refused', async () => {
    // The mock reads no joins: the main quote's trip, as the select names it.
    quote('q1').itineraries = { start_date: '2026-11-01' }
    const later = { ...of, choices: { dates: { start: '2026-11-08', main: '2026-11-01' } } }
    const same = await save({ variantOf: later, startDate: '2026-11-01' })
    expect(same).toMatchObject({ status: 409, error: expect.stringContaining('same day as Q-2') })
    // Changed again in the Quote Builder before the save: that date is the version's.
    const body = await save({ variantOf: later, startDate: '2026-11-15' })
    expect(quote(body.quoteId).variant_choices).toEqual({ dates: { start: '2026-11-15', main: '2026-11-01' } })
    expect(tables.itineraries.find(i => i.id === body.itineraryId)!.start_date).toBe('2026-11-15')
  })

  describe('in another guide language', () => {
    const es = { ...of, choices: { guide: { language: 'Spanish', main: 'English' } } }
    const withGuides = (...guideIds: string[]) => guideIds.map((rateId, i) => ({
      ...water()[0], id: `d${i + 1}`, dayNumber: i + 1,
      slots: [...water()[0].slots, { slotId: 'guide', selectedItems: [{ rateId, name: rateId, rateEur: 50, rateNonEur: 50 }], customAmount: 0 }],
    }))
    beforeEach(() => {
      gridRates = { guide: [{ id: 'en', name: 'English', language: 'English', rateEur: 50, rateNonEur: 50 }, { id: 'es', name: 'Spanish', language: 'Spanish', rateEur: 70, rateNonEur: 70 }] }
    })

    it('a day whose guide does not speak it is saved only when staff agreed, and recorded', async () => {
      const refused = await save({ variantOf: es }, withGuides('es', 'en'))
      expect(refused).toMatchObject({ status: 409, error: expect.stringContaining('Day 2') })
      expect(tables.itineraries).toHaveLength(1)
      const body = await save({ variantOf: es, keptGuideDays: [2] }, withGuides('es', 'en'))
      expect(quote(body.quoteId).variant_choices).toEqual({ guide: { language: 'Spanish', main: 'English', except: [2] } })
      expect(tables.itineraries.find(i => i.id === body.itineraryId)!.language).toBe('Spanish')
      // Edited later: the record follows the days.
      await save({ itineraryId: body.itineraryId }, withGuides('es', 'es'))
      expect(quote(body.quoteId)).toMatchObject({ variant_of: 'q1', main_fingerprint: 'as-seen', variant_choices: { guide: { except: [] } } })
    })

    it('what it shares with the main quote keeps its price; only the change is at today’s rate', async () => {
      const { loadQuoteGroup } = await import('@/lib/quotes/quote-variants')
      itinerary().start_date = '2026-11-01'
      tables.itinerary_days = [{ id: 'x1', itinerary_id: 'it1', day_number: 1 }]
      tables.itinerary_services = [
        { id: 's1', itinerary_day_id: 'x1', service_type: 'entrance', service_name: 'Pyramids', quantity: 2, unit_cost: 10, rate_id: 'e1', description: '[pricing-grid:entrance_fees] Pyramids', supplier_currency: 'EGP', supplier_cost_original: 500, exchange_rate_used: 0.02 },
        { id: 's2', itinerary_day_id: 'x1', service_type: 'guide', service_name: 'en', quantity: 1, unit_cost: 50, rate_id: 'en', description: '[pricing-grid:guide] en' },
      ]
      // The exchange rate moved since: every rate is dearer today.
      gridRates = { ...gridRates, entrance_fees: [{ id: 'e1', name: 'Pyramids', rateEur: 13, rateNonEur: 13 }] }
      const { fingerprint } = (await loadQuoteGroup({ from } as never, 't1', 'q1'))!
      // (10 + water 2) × 2 + guide 70 = 94, + 25%.
      const body = await save({ variantOf: { ...es, fingerprint } }, withGuides('es'))
      expect(body.sellingTotal).toBe(117.5)
      expect(body.warnings?.join(' ') ?? '').not.toContain('Pyramids')
      const line = (savedDays.mock.lastCall![0] as Array<{ services: Row[] }>)[0].services.find(l => l.service_name === 'Pyramids')
      expect(line).toMatchObject({ unit_cost: 10, supplier_currency: 'EGP', supplier_cost_original: 500, exchange_rate_used: 0.02 })
      // Saved again, it still does. Once the main quote changes, today's rates.
      expect((await save({ itineraryId: body.itineraryId }, withGuides('es'))).sellingTotal).toBe(117.5)
      quote('q1').selling_price = 31
      expect((await save({ itineraryId: body.itineraryId }, withGuides('es'))).sellingTotal).toBe(125)
    })
  })

  it('any other trip records no nights of its own', async () => {
    await save({ itineraryId: 'it1' })
    expect(itinerary().own_hotels).toBeNull()
    expect(quote('q1').variant_choices).toBeUndefined()
  })
})

// Owner, 2026-12-30: a sent quote changes only when staff say so, and a booked
// trip keeps the costs it was booked with.
describe('saving a trip again after it was sent or booked', () => {
  const before = () => structuredClone(tables)

  it.each(['sent', 'viewed'])('a %s quote: nothing is written until staff choose', async status => {
    quote('q1').status = status
    tables.bookings ??= []
    const was = before()
    const body = await save({ itineraryId: 'it1' }, water(2))
    expect(body).toMatchObject({ status: 409, success: false, reason: 'sent', number: 'Q-2', quoteId: 'q1' })
    expect(tables).toEqual(was)
    expect(savedDays).not.toHaveBeenCalled()
  })

  it('told to change it, the quote sent is repriced', async () => {
    quote('q1').status = 'sent'
    const body = await save({ itineraryId: 'it1' }, water(2), { updateSent: true })
    expect(body).toMatchObject({ success: true, quoteId: 'q1', quoteAction: 'updated' })
    expect(quote('q1').selling_price).toBe(60)
  })

  it('a new version is its own trip and quote; the one sent is untouched', async () => {
    quote('q1').status = 'sent'
    const [trip, sent] = structuredClone([itinerary(), quote('q1')])
    const body = await save({ itineraryId: null }, water(2), { newVersionOf: 'q1' })
    expect(body.success).toBe(true)
    expect(body.itineraryId).not.toBe('it1')
    expect(body.quoteId).not.toBe('q1')
    expect([itinerary(), quote('q1')]).toEqual([trip, sent])
  })

  it.each([undefined, true])('a booked trip is never saved over (updateSent: %s)', async updateSent => {
    tables.bookings = [{ tenant_id: 't1', itinerary_id: 'it1', booking_number: 'BK-9', status: 'confirmed' }]
    tables.bookings ??= []
    const was = before()
    const body = await save({ itineraryId: 'it1' }, water(2), { updateSent })
    expect(body).toMatchObject({ status: 409, reason: 'booked', number: 'BK-9' })
    expect(tables).toEqual(was)
    expect(savedDays).not.toHaveBeenCalled()
  })

  it('a cancelled booking protects nothing', async () => {
    tables.bookings = [{ tenant_id: 't1', itinerary_id: 'it1', booking_number: 'BK-9', status: 'cancelled' }]
    expect((await save({ itineraryId: 'it1' })).success).toBe(true)
  })
})
