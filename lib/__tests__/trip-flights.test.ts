import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { NextRequest } from 'next/server'
import { cleanFlight, flightLine } from '@/lib/flights/flight'

describe('a flight as typed', () => {
  const ok = (b: object) => cleanFlight({ direction: 'arrival', ...b })
  it('is tidied', () => {
    expect(ok({ flight_number: ' ms 777 ', flight_date: '2027-03-21', flight_time: '14:30:00', airport: 'Cairo' })).toEqual({
      ok: true, direction: 'arrival', fields: { flight_number: 'MS777', flight_date: '2027-03-21', flight_time: '14:30', airport: 'Cairo', note: null },
    })
  })
  it('refuses what cannot be a flight, and takes an emptied form as "none"', () => {
    for (const bad of [{ flight_date: '2027-02-30' }, { flight_time: '25:00' }, { flight_number: '<b>' }, { direction: 'sideways', airport: 'X' }]) expect(ok(bad).ok).toBe(false)
    expect(cleanFlight(null).ok).toBe(false)
    expect(ok({ airport: '  ' })).toMatchObject({ ok: true, fields: null })
  })
  it('reads on one line', () => {
    expect(flightLine({ flight_number: 'MS777', flight_date: '2027-03-21', flight_time: '14:30:00', airport: 'Cairo', note: null })).toBe('MS777, 2027-03-21 14:30, Cairo')
  })
})

// ---------- The traveller's side ----------
type Row = Record<string, unknown>
let link: Row
let flights: Row[]
const bells: Row[] = []
function db() {
  const from = (table: string) => {
    let mode = 'read'
    const q: Record<string, unknown> = {}
    const rows = () => (table === 'booking_flights' ? flights : [])
    Object.assign(q, {
      select: () => q, eq: () => q, in: () => q, not: () => q, order: () => q,
      maybeSingle: async () => ({ data: table === 'booking_portal_links' ? link : { booking_number: 'BK-1', assigned_to: 's1' } }),
      upsert: (row: Row) => { flights = [...flights.filter(f => f.direction !== row.direction), row]; return q },
      delete: () => { mode = 'delete'; return q },
      then: (r: (v: unknown) => void) => {
        if (mode === 'delete') flights = []
        r({ error: null, data: table === 'tenant_members' ? [{ user_id: 'u1', role: 'agent' }, { user_id: 'boss', role: 'owner' }] : table === 'team_members' ? [{ id: 's1', user_id: 'u1' }] : rows() })
      },
    })
    return q
  }
  return { from }
}
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db() }))
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => ({ success: true }), getClientIdentifier: () => 'ip' }))
vi.mock('@/lib/notifications', () => ({ notifyUserOnce: async (n: Row) => { bells.push(n); return true } }))
vi.mock('@/lib/booking-portal', () => ({ isValidPortalToken: () => true, isPortalVerified: (_t: string, c?: string) => c === 'yes', portalLinkState: () => ({ usable: true }), portalVerifyCookieName: () => 'pv' }))

const call = async (method: 'GET' | 'PUT', body?: object, cookie = 'pv=yes') => {
  const route = await import('@/app/api/portal/[token]/flights/route')
  const res = await route[method](new NextRequest('http://x/', { method, headers: { cookie }, ...(body ? { body: JSON.stringify(body) } : {}) }), { params: Promise.resolve({ token: 't' }) })
  return { status: res.status, json: await res.json() }
}
const arrival = { direction: 'arrival', flight_number: 'MS777', flight_date: '2027-03-21', flight_time: '14:30', airport: 'Cairo' }

describe('the traveller fills in a flight', () => {
  beforeEach(() => { link = { tenant_id: 't', booking_id: 'b', passenger_id: null, form_locked: false }; flights = []; bells.length = 0 })

  it('it is saved, and the trip’s person is told once', async () => {
    const r = await call('PUT', arrival)
    expect(r.json.flights).toMatchObject([{ flight_number: 'MS777' }])
    expect(JSON.stringify(r.json)).not.toContain('entered_via')
    expect(flights[0]).toMatchObject({ entered_via: 'traveller', tenant_id: 't', booking_id: 'b' })
    await call('PUT', arrival)
    expect(bells).toHaveLength(1)
    expect(bells[0]).toMatchObject({ user_id: 'u1', title: 'BK-1: arrival flight added by the traveller' })
  })
  it('a change says what it was', async () => {
    await call('PUT', arrival)
    await call('PUT', { ...arrival, flight_time: '18:00' })
    expect(bells[1]).toMatchObject({ title: 'BK-1: arrival flight changed by the traveller', message: 'MS777, 2027-03-21 18:00, Cairo (was MS777, 2027-03-21 14:30, Cairo)' })
  })
  it('not without the door check, on one person’s private link, or once locked', async () => {
    expect((await call('PUT', arrival, 'pv=no')).status).toBe(404)
    link.passenger_id = 'p'
    expect((await call('GET')).status).toBe(404)
    link = { ...link, passenger_id: null, form_locked: true }
    expect((await call('PUT', arrival)).status).toBe(409)
    expect((await call('GET')).json.locked).toBe(true)
    expect(flights).toEqual([])
  })
})

it('migration 536 runs twice, keeps one flight per direction, and goes with the booking', async () => {
  const pg = new PGlite()
  await pg.exec(`create role anon; create role authenticated; create role service_role;
    create function get_user_tenant_id() returns uuid language sql as 'select null::uuid';
    create table tenants(id uuid primary key); create table bookings(id uuid primary key);
    insert into tenants values ('00000000-0000-4000-8000-000000000001'); insert into bookings values ('00000000-0000-4000-8000-000000000002');`)
  const sql = readFileSync('supabase/migrations/536_trip_flights_and_morning_bell.sql', 'utf8')
  await pg.exec(sql); await pg.exec(sql)
  const add = `insert into booking_flights(tenant_id, booking_id, direction, entered_via) values ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','arrival','office')`
  await pg.exec(add)
  await expect(pg.exec(add)).rejects.toThrow(/unique|duplicate/i)
  await pg.exec(`delete from bookings`)
  expect((await pg.query('select 1 from booking_flights')).rows).toHaveLength(0)
})
