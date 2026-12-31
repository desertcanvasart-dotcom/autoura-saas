import { describe, it, expect, vi, beforeEach } from 'vitest'

// Approving more travellers on a booking: a vehicle that no longer seats them
// is shown to staff first, and changed only when they say so. Made-up figures.

type Row = Record<string, unknown>
let tables: Record<string, Row[]>
const writes: Array<[string, Row]> = []

function from(name: string) {
  let patch: Row | null = null
  const filters: Array<(r: Row) => boolean> = []
  const rows = () => {
    const hit = (tables[name] ?? []).filter(r => filters.every(f => f(r)))
    if (patch) for (const r of hit) { Object.assign(r, patch); writes.push([name, patch]) }
    return hit
  }
  const q = {
    select: () => q, eq: (c: string, v: unknown) => (filters.push(r => r[c] === undefined || r[c] === v), q), in: () => q,
    update: (p: Row) => ((patch = p), q),
    insert: async (p: Row | Row[]) => { writes.push([name, { rows: p }]); return { error: null } },
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    then: <T>(done: (r: { data: Row[]; error: null }) => T) => Promise.resolve({ data: rows(), error: null as null }).then(done),
  }
  return q
}
vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, status: 200, tenant_id: 't1', user: { id: 'u1' }, role: 'manager', supabase: { from } }),
  createAdminClient: () => ({ from }),
}))
const option = (tier: string, name: string, min: number, max: number, price: number) => ({ id: `r1__${tier}`, name, rateEur: price, rateNonEur: price, capacity_min: min, capacity_max: max })
vi.mock('@/lib/pricing/grid-rates', () => ({ loadGridRates: async () => ({ route: [option('car', 'Car', 1, 2, 50), option('van', 'Van', 3, 8, 90)] }) }))
import { POST } from '@/app/api/bookings/[id]/change-requests/[cid]/route'

const approve = async (extra: Row = {}) => {
  const res = await POST(new Request('http://x', { method: 'POST', body: JSON.stringify({ action: 'approve', ...extra }) }), { params: Promise.resolve({ id: 'b1', cid: 'c1' }) })
  return { ...(await res.json()), status: res.status }
}
beforeEach(() => {
  writes.length = 0
  tables = {
    bookings: [{ id: 'b1', num_travelers: 2, total_amount: 400, balance_due: 400, currency: 'EUR', itinerary_id: 'i1', itineraries: { tier: 'standard', start_date: '2027-02-01', currency: 'EUR' } }],
    booking_change_requests: [{ id: 'c1', booking_id: 'b1', requested_count: 1, status: 'pending' }],
    itinerary_days: [{ id: 'd1', day_number: 1 }],
    itinerary_services: [
      { id: 's1', itinerary_day_id: 'd1', service_name: 'Car', description: '[pricing-grid:route] Car |rate_id:r1__car', total_cost: 45, unit_cost: 45 },
      { id: 's2', itinerary_day_id: 'd1', service_name: 'Hotel', description: '[pricing-grid:accommodation] Hotel', total_cost: 200 },
    ],
  }
})
const line = () => tables.itinerary_services[0]

describe('approving an added traveller', () => {
  it('one over the car: asks, and writes nothing', async () => {
    expect(await approve()).toMatchObject({ status: 409, reason: 'vehicles', people: 3, changes: [{ dayNumber: 1, from: 'Car', oldCost: 45, to: { name: 'Van', cost: 90 } }] })
    expect(writes).toEqual([])
  })
  it('told to change it: the van and its cost, and nothing else of the trip', async () => {
    expect(await approve({ vehicles: 'change' })).toMatchObject({ status: 200, vehiclesChanged: 1 })
    expect(line()).toMatchObject({ service_name: 'Van', total_cost: 90, unit_cost: 90, description: '[pricing-grid:route] Van |rate_id:r1__van' })
    expect(tables.itinerary_services[1].total_cost).toBe(200)
    expect(tables.bookings[0]).toMatchObject({ num_travelers: 3, total_amount: 600 })
  })
  it('told to keep it: the agreed cost stays', async () => {
    expect((await approve({ vehicles: 'keep' })).status).toBe(200)
    expect(line()).toMatchObject({ service_name: 'Car', total_cost: 45 })
  })
  it('a van that seats them all is not asked about, and keeps its agreed cost', async () => {
    Object.assign(line(), { service_name: 'Van', description: '[pricing-grid:route] Van |rate_id:r1__van', total_cost: 80 })
    expect((await approve()).status).toBe(200)
    expect(line().total_cost).toBe(80)
  })
})
