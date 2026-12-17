import { describe, it, expect, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { loadTripFacts } from '@/lib/trip-check/load'

type Row = Record<string, unknown>
/** Just enough of a query: in, eq, gte, order, range. */
function db(tables: Record<string, Row[] | Error>): SupabaseClient {
  const query = (table: string) => {
    let rows = tables[table]
    const keep = (f: (r: Row) => boolean) => { if (Array.isArray(rows)) rows = rows.filter(f); return q }
    const q: Record<string, unknown> = {
      select: () => q, order: () => q,
      in: (c: string, v: unknown[]) => keep(r => v.includes(r[c])),
      eq: (c: string, v: unknown) => keep(r => r[c] === v),
      gte: (c: string, v: string) => keep(r => String(r[c]) >= v),
      range: async () => (rows instanceof Error ? { data: null, error: { message: rows.message } } : { data: rows, error: null }),
    }
    return q
  }
  return { from: query } as unknown as SupabaseClient
}
const res = (id: string, itinerary_id: string, date: string, over: Row = {}): Row => ({
  id, itinerary_id, resource_type: 'guide', resource_id: 'g1', resource_name: 'Sara', start_date: date, end_date: date, status: 'confirmed',
  itineraries: { itinerary_code: itinerary_id.toUpperCase(), status: 'confirmed' }, ...over,
})
const tables = {
  booking_passengers: [{ id: 'p', booking_id: 'b1' }], booking_supplier_status: [{ id: 'l', booking_id: 'b2' }],
  booking_flights: [{ id: 'f', booking_id: 'b1', direction: 'arrival' }],
  itineraries: [{ id: 'i1', assigned_guide_id: 'g', assigned_vehicle_id: null }], itinerary_resources: [] as Row[],
}
const bookings = [{ id: 'b1', itinerary_id: 'i1' }, { id: 'b2', itinerary_id: null }]

describe('loading the facts', () => {
  it('gives each booking its own rows', async () => {
    const { facts, failed } = await loadTripFacts(db(tables), bookings, '2026-09-01')
    expect(failed).toEqual([])
    expect(facts.get('b1')).toMatchObject({ travellers: [{ id: 'p' }], flights: [{ direction: 'arrival' }], lines: [], itinerary: { assigned_guide_id: 'g' } })
    expect(facts.get('b2')).toMatchObject({ travellers: [], lines: [{ id: 'l' }], itinerary: null })
  })
  it('finds the same guide on another live trip the same day', async () => {
    const clash = async (other: Row) => (await loadTripFacts(db({ ...tables, itinerary_resources: [res('a', 'i1', '2026-09-10'), other] }), bookings, '2026-09-01')).facts.get('b1')!.clashes
    expect(await clash(res('b', 'i9', '2026-09-10'))).toMatchObject([{ name: 'Sara', trip: 'I9' }])
    expect(await clash(res('b', 'i9', '2026-09-11'))).toEqual([])
    expect(await clash(res('b', 'i1', '2026-09-10'))).toEqual([])
    expect(await clash(res('b', 'i9', '2026-09-10', { itineraries: { itinerary_code: 'X', status: 'cancelled' } }))).toEqual([])
  })
  it('a read that fails is unknown, and said so', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { facts, failed } = await loadTripFacts(db({ ...tables, booking_passengers: new Error('down') }), bookings, '2026-09-01')
    expect(facts.get('b1')!.travellers).toBeNull()
    expect(failed).toEqual(['travellers'])
    log.mockRestore()
  })
})
