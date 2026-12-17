import { beforeEach, describe, it, expect, vi } from 'vitest'
import { bookedPerWeek, bookedTotals, citiesOf } from '@/lib/reports/analytics'
import { customersToWrite, type Talked } from '@/lib/sales/follow-ups'

// Reports > Analytics: what it counts, and that a failed read is never a 0.

const state = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, broken: '', filters: [] as string[] }))
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({
    error: null, tenant_id: 'T', role: 'admin',
    supabase: { from: (t: string) => {
      const tests: Array<(r: Record<string, unknown>) => boolean> = []
      const q: Record<string, unknown> = { select: () => q, order: () => q,
        eq: (k: string, v: unknown) => { state.filters.push(`${t}.${k}=${v}`); return q },
        gte: (k: string, v: string) => { tests.push(r => String(r[k]) >= v); return q },
        in: (k: string, v: unknown[]) => { tests.push(r => v.includes(r[k])); return q },
        range: async () => state.broken === t ? { data: null, error: { message: 'down' } } : { data: (state.rows[t] ?? []).filter(r => tests.every(f => f(r))), error: null } }
      return q
    } },
  }),
}))
vi.mock('@/lib/fx-report', async original => ({
  ...(await original<typeof import('@/lib/fx-report')>()),
  loadFxContext: async (_: unknown, o: { reportingCurrency: string }) => ({ reportingCurrency: o.reportingCurrency, fxIndex: new Map(), liveRate: () => null, historyAvailable: true }),
}))
import { GET } from '@/app/api/analytics/route'

const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString()
const trip = (id: string, status: string, days: number, over = {}) => ({ id, status, created_at: ago(days), currency: 'EUR', total_cost: 100, sale: null, margin_percent: 0, itinerary_code: id, client_name: `Client ${id}`, trip_name: null, ...over })
const read = async (range = '30d') => {
  const res = await GET({ nextUrl: new URL(`http://x/api/analytics?range=${range}`) } as never)
  return { status: res.status, json: await res.json() }
}

beforeEach(() => { state.rows = {}; state.broken = ''; state.filters = [] })

describe('GET /api/analytics', () => {
  it('counts a trip in the period it was booked, not the one it was started in', async () => {
    state.rows = {
      itineraries: [trip('old', 'confirmed', 200), trip('new', 'confirmed', 3), trip('before', 'confirmed', 40), trip('draft', 'draft', 2), trip('off', 'cancelled', 2)],
      bookings: [{ itinerary_id: 'old', created_at: ago(5) }, { itinerary_id: 'old', created_at: ago(1) }],
    }
    const { json } = await read()
    expect(json.data.booked).toEqual({ total: 200, trips: 2, average: 100, previous: 100 })
    expect(json.data.weeks.reduce((n: number, w: { trips: number }) => n + w.trips, 0)).toBe(2)
  })
  it('uses the price the trip page shows, with the trip\'s own margin', async () => {
    state.rows = { itineraries: [trip('a', 'confirmed', 3, { total_cost: 0, margin_percent: 10 })], itinerary_services: [{ itinerary_id: 'a', total_cost: 100, client_price: null, markup_percent: null }] }
    expect((await read()).json.data.booked.total).toBeCloseTo(110)
  })
  it('a sent quote is waiting, not a booking', async () => {
    state.rows = { itineraries: [trip('q2', 'sent', 2), trip('q1', 'sent', 9), trip('q0', 'sent', 45)] }
    const { json } = await read()
    expect(json.data.booked).toMatchObject({ trips: 0, total: 0, previous: null })
    expect(json.data.quotesWaiting.map((q: { id: string }) => q.id)).toEqual(['q1', 'q2'])
  })
  it('money that cannot be converted is left out and said', async () => {
    state.rows = { itineraries: [trip('a', 'confirmed', 3), trip('b', 'confirmed', 3), trip('c', 'confirmed', 3, { currency: 'EGP' })] }
    const { json } = await read()
    expect(json.data.booked).toMatchObject({ total: 200, trips: 3, average: 100 })
    expect(json.data.currency).toMatchObject({ complete: false, excluded_trips: 1 })
  })
  it('reads only the company\'s own rows, and a failed read is an error', async () => {
    state.rows = { itineraries: [trip('a', 'confirmed', 3)] }
    await read()
    for (const t of ['itineraries', 'bookings', 'itinerary_services', 'itinerary_days']) expect(state.filters).toContain(`${t}.tenant_id=T`)
    for (const t of ['itineraries', 'bookings', 'itinerary_services', 'itinerary_days']) {
      state.broken = t
      expect((await read()).status, t).toBe(500)
    }
  })
})

it('every week is there, also the empty ones', () => {
  const w = bookedPerWeek([{ amount: 50, bookedAt: '2026-12-16T10:00:00Z' }, { amount: 25, bookedAt: '2026-12-14T00:00:00Z' }], new Date('2026-11-18T00:00:00Z'), new Date('2026-12-17T00:00:00Z'))
  expect(w.map(x => x.weekStart)).toEqual(['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'])
  expect(w[4]).toMatchObject({ amount: 75, trips: 2 })
})

it('cities: once a trip, "Edfu / Kom Ombo" is two', () => {
  const d = (itinerary_id: string, city: string | null) => ({ itinerary_id, city })
  expect(citiesOf([d('1', 'Cairo'), d('1', 'cairo '), d('2', 'Cairo'), d('2', 'Edfu / Kom Ombo'), d('2', null)]))
    .toEqual([{ city: 'Cairo', trips: 2 }, { city: 'Edfu', trips: 1 }, { city: 'Kom Ombo', trips: 1 }])
})

it('nothing booked before: no comparison instead of 100%', () => {
  expect(bookedTotals([{ amount: 10, bookedAt: '' }], 1, []).previous).toBeNull()
})

it('who to write to: still silent, open, and nobody wrote again', () => {
  const now = new Date()
  const at = (days: number) => now.getTime() - days * 864e5
  const t = (us: number[], them: number[], over: Partial<Talked> = {}): Talked => ({ events: [...us.map(d => ({ at: at(d), us: true })), ...them.map(d => ({ at: at(d), us: false }))], bookedAt: null, closedAt: null, byAgent: [], ...over })
  const cases = ['silent', 'longer', 'followed', 'came back late', 'closed', 'booked'].map(n => ({ client_id: n, client_name: n }))
  const talks = [t([5], [6]), t([9], [10]), t([9, 5], [10]), t([25], [26, 2]), t([9], [10], { closedAt: at(1) }), t([9], [10], { bookedAt: at(1) })]
  expect(customersToWrite(cases, talks, new Date(at(30)), now).map(c => c.name)).toEqual(['longer', 'silent'])
})
