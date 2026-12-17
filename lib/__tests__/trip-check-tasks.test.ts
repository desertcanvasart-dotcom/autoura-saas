import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import type { PoolClient } from 'pg'
import type { TripCheck } from '@/lib/trip-check/rules'

// Trip checker, stage C: one task per trip for the seat that chases, and what
// its agent reads (docs/plans/TRIP-CHECKER.md).

const state = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, broken: null as string | null, bells: [] as unknown[], facts: {} as Record<string, unknown> }))
function db() {
  return {
    from: (t: string) => {
      let rows = state.rows[t] ?? []
      let change: Record<string, unknown> | null = null
      const q: Record<string, unknown> = {}
      const keep = (f: (r: Record<string, unknown>) => boolean) => { rows = rows.filter(f); return q }
      const settle = () => {
        if (state.broken === t) return { data: null, error: { message: 'down' } }
        if (change) rows.forEach(r => Object.assign(r, change))
        return { data: rows, error: null }
      }
      Object.assign(q, {
        select: () => q, order: () => q, limit: () => q, or: () => q,
        eq: (c: string, v: unknown) => keep(r => !(c in r) || r[c] === v), in: (c: string, v: unknown[]) => keep(r => v.includes(r[c])),
        update: (v: Record<string, unknown>) => { change = v; return q },
        insert: (v: Record<string, unknown>) => { const row = { id: `new-${(state.rows[t] ??= []).length}`, ...v }; state.rows[t].push(row); rows = [row]; return q },
        range: async () => settle(), maybeSingle: async () => ({ data: rows[0] ?? null, error: null }), single: async () => ({ data: rows[0], error: null }),
        then: (r: (v: unknown) => void) => r(settle()),
      })
      return q
    },
  }
}
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db(), adminDb: () => db() }))
vi.mock('@/lib/notifications', () => ({ createNotification: async (n: unknown) => { state.bells.push(n) } }))
vi.mock('@/lib/tenant-today', () => ({ tenantToday: async () => '2027-03-01' }))
vi.mock('@/lib/trip-check/load', () => ({ TRIP_BOOKING_COLS: 'id', loadTripFacts: async (_d: unknown, b: { id: string }[]) => ({ facts: new Map([[b[0].id, state.facts]]), failed: [] }) }))
vi.mock('@/lib/trip-page/one-link', () => ({ openTripLinkForItinerary: async () => 'tok' }))
vi.mock('@/lib/customer-page/host-check', () => ({ customerLinkBaseFor: async () => 'https://trips.example.com' }))

import { syncTripTasks, toChase, tripTaskStep, type TripTask } from '@/lib/trip-check/tasks'
import { taskTripCheck } from '@/lib/agents/trip-check'
import { systemPrompt } from '@/lib/agents/runtime/run'
import { toolsFor } from '@/lib/agents/runtime/tools'

const check = (type: TripCheck['type'], s: TripCheck['state'] = 'due', count = 1, more: Record<string, unknown> = {}): TripCheck => ({ type, state: s, detail: { count, ...more }, href: '/x' })
const trip = { id: 'b1', booking_number: 'BK-1', trip_name: 'Nile', start_date: '2027-03-20' }
const NOW = '2027-03-01T06:00:00Z'
const task = (problems: object, over: Partial<TripTask> = {}): TripTask => ({ id: 'k1', linked_id: 'b1', status: 'todo', notes: null, generation_snapshot: { trip_check: problems }, ...over })

describe('what is chased', () => {
  it('only what writing to someone can settle, and never a deposit', () => {
    const all = [check('car_not_asked'), check('flights_missing', 'late'), check('supplier_declined', 'late'), check('traveller_needs'), check('guide_not_asked', 'later'), check('balance_due', 'due', 1, { deposit: true })]
    expect(toChase(all).map(c => c.type)).toEqual(['car_not_asked', 'flights_missing'])
  })
})

describe('one trip, one task', () => {
  it('opens for something to chase, and says what', () => {
    const s = tripTaskStep(trip, [check('car_not_asked', 'late', 2)], undefined, undefined, NOW)
    expect(s).toMatchObject({ do: 'open', fields: { title: 'Trip check: Nile, BK-1', priority: 'high', due_date: '2027-03-20' } })
    expect((s as { fields: { description: string } }).fields.description).toContain('- 2 car services not asked yet (late)')
  })
  it('an open task is kept up to date, and its agent woken only for something new', () => {
    const was = { car_not_asked: { state: 'due', count: 2 } }
    expect((tripTaskStep(trip, [check('car_not_asked', 'due', 1)], task(was), undefined, NOW) as { fields: object }).fields).not.toHaveProperty('woken_at')
    expect(tripTaskStep(trip, [check('car_not_asked', 'late', 2)], task(was), undefined, NOW)).toMatchObject({ do: 'update', id: 'k1', fields: { woken_at: NOW, needs_person: false } })
  })
  it('a task someone closed stays closed until something new comes up', () => {
    const closed = task({ car_not_asked: { state: 'due', count: 2 } }, { status: 'done' })
    expect(tripTaskStep(trip, [check('car_not_asked', 'due', 2)], undefined, closed, NOW)).toEqual({ do: 'nothing' })
    expect(tripTaskStep(trip, [check('car_not_asked', 'due', 2), check('flights_missing')], undefined, closed, NOW).do).toBe('open')
  })
  it('closes when nothing is left to chase', () => {
    expect(tripTaskStep(trip, [check('supplier_declined', 'late')], task({}), undefined, NOW)).toEqual({ do: 'close', id: 'k1' })
    expect(tripTaskStep(trip, [], undefined, undefined, NOW)).toEqual({ do: 'nothing' })
  })
})

describe('the morning job’s part', () => {
  const seat = { id: 's1', tenant_id: 't', department_id: 'd', holder_member_id: null, holder_agent_id: 'a1', takes_trip_checks: true }
  beforeEach(() => { state.rows = { tasks: [], seats: [seat] }; state.broken = null; state.bells = [] })
  const go = (checks: TripCheck[]) => syncTripTasks(db() as never, 't', [{ booking: trip, checks }])

  it('gives the seat’s agent one task, however often it runs, and closes it when solved', async () => {
    expect(await go([check('car_not_asked')])).toEqual({ opened: 1, closed: 0, failed: 0 })
    expect(await go([check('car_not_asked')])).toEqual({ opened: 0, closed: 0, failed: 0 })
    expect(state.rows.tasks).toHaveLength(1)
    expect(state.rows.tasks[0]).toMatchObject({ assigned_agent_id: 'a1', assigned_to: null, seat_id: 's1', linked_type: 'booking', linked_id: 'b1', service_type: 'trip_check' })
    expect(await go([])).toMatchObject({ closed: 1 })
    expect(state.rows.tasks[0]).toMatchObject({ status: 'done', notes: expect.stringContaining('closed it') })
    expect(state.bells).toEqual([])
  })
  it('a person in the seat gets the task and hears about it', async () => {
    state.rows.seats = [{ ...seat, holder_member_id: 'm1', holder_agent_id: null }]
    await go([check('car_not_asked')])
    expect(state.rows.tasks[0]).toMatchObject({ assigned_to: 'm1', assigned_agent_id: null })
    expect(state.bells).toHaveLength(1)
  })
  it('opens nothing without a seat, or with nobody in it', async () => {
    state.rows.seats = []
    expect((await go([check('car_not_asked')])).opened).toBe(0)
    state.rows.seats = [{ ...seat, holder_agent_id: null }]
    expect((await go([check('car_not_asked')])).opened).toBe(0)
  })
  it('closes the task of a trip that was cancelled or is over', async () => {
    await go([check('car_not_asked')])
    expect(await syncTripTasks(db() as never, 't', [])).toMatchObject({ closed: 1 })
    expect(state.rows.tasks[0].status).toBe('cancelled')
  })
  it('says so when the tasks cannot be read', async () => {
    state.broken = 'tasks'
    await expect(go([check('car_not_asked')])).rejects.toThrow('down')
  })
})

// ---------- What the agent reads ----------
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const ctx = (scopes: string[]) => ({ tenantId: 't', agentId: U(9), agentName: 'Chaser', scopes }) as never
function tx(o: { task?: object | null; conversation?: object } = {}) {
  return { query: async (sql: string, p: unknown[]) => {
    if (sql.includes('from public.tasks')) return { rows: o.task === null ? [] : [o.task ?? { linked_type: 'booking', linked_id: U(1) }] }
    if (sql.includes('from public.action_intents')) return { rows: [{ id: 'i', kind: 'supplier.request', target_id: U(3), status: 'proposed', created_at: NOW, decided_at: null, decision_note: null }] }
    if (sql.includes('booking_supplier_status')) return { rows: [{ id: p[0], booking_id: U(1), status: 'pending', supplier_id: 's', supplier_name: 'Nile Cars', supplier_type: 'transport', service_description: 'Airport pickup', service_date: '2027-03-20', service_time: null, email: 'cars@example.com', phone_raw: null, operating_country: 'EG' }] }
    if (sql.includes('unified_conversations')) return { rows: o.conversation ? [o.conversation] : [] }
    throw new Error(sql)
  } } as unknown as PoolClient
}

describe('what the agent reads for its task', () => {
  beforeEach(() => {
    state.rows = { bookings: [{ id: U(1), status: 'confirmed', start_date: '2027-03-20', end_date: '2027-03-28', num_travelers: 2, itinerary_id: 'it', client_id: 'c', booking_number: 'BK-1', trip_name: 'Nile' }] }
    state.facts = {
      travellers: [{ id: 'p1', passport_number: 'SECRET-PASSPORT', medical_conditions: 'SECRET-ILLNESS' }, { id: 'p2' }], flights: [], resources: [], clashes: [],
      itinerary: { assigned_guide_id: null, assigned_vehicle_id: null },
      lines: [{ id: U(3), status: 'pending', supplier_type: 'transport', service_date: '2027-03-20', service_time: null, pickup_location: null }],
    }
  })
  const read = async (scopes: string[], o = {}) => { const r = await taskTripCheck(tx(o), ctx(scopes), U(5)); return { status: r.status, data: (r.body as { data: never }).data as never, text: JSON.stringify(r.body) } }
  const all = ['bookings:read', 'messages:draft']
  const conversation = { id: U(7), whatsapp_conversation_id: U(8), last_inbound_at: NOW, last_outbound_at: null }

  it('the service behind a check, what it already proposed, and where to write', async () => {
    const r = await read(all, { conversation })
    expect(r.data).toMatchObject({ traveller: { can_write: true, conversation_id: U(7), channel: 'whatsapp', trip_page: 'https://trips.example.com/q/tok' } })
    const car = (r.data as { to_chase: { check: string; services?: object[] }[] }).to_chase.find(c => c.check === 'car_not_asked')!
    expect(car.services).toEqual([expect.objectContaining({ line_id: U(3), supplier: 'Nile Cars', has_email: true, your_proposals: [expect.objectContaining({ status: 'proposed' })] })])
  })
  it('never an address, a passport or an illness', async () => {
    const { text } = await read(all, { conversation })
    for (const secret of ['cars@example.com', 'SECRET-PASSPORT', 'SECRET-ILLNESS']) expect(text).not.toContain(secret)
    expect(text).toContain('diet, mobility or medical needs')
  })
  it('without a conversation or the permission to draft, the traveller is for a person', async () => {
    expect((await read(all)).data).toMatchObject({ traveller: { can_write: false } })
    expect((await read(['bookings:read'], { conversation })).data).toMatchObject({ traveller: { can_write: false } })
  })
  it('only its own task, and only one made from a booking', async () => {
    expect((await read(all, { task: null })).status).toBe(404)
    expect((await read(all, { task: { linked_type: 'itinerary', linked_id: U(1) } })).status).toBe(409)
  })
  it('the tool and its rules come with the permission to read bookings', () => {
    expect(toolsFor(['bookings:read']).map(t => t.name)).toContain('get_trip_check')
    expect(toolsFor(['tasks:read']).map(t => t.name)).not.toContain('get_trip_check')
    const prompt = (scopes: string[]) => systemPrompt({ id: 'a', name: 'A', scopes: scopes as never, instructions: null }, 'Co', '2027-03-01')
    expect(prompt(['bookings:read'])).toContain('Never propose again what still waits for approval')
    expect(prompt(['tasks:read'])).not.toContain('trip_check')
  })
})

it('migration 537 runs twice; one seat per company and one open task per booking', async () => {
  const pg = new PGlite()
  await pg.exec(`create table seats(id serial, tenant_id int); create table tasks(id serial, linked_id int, linked_type text, service_type text, status text default 'todo', archived boolean);`)
  const sql = readFileSync('supabase/migrations/537_trip_check_tasks.sql', 'utf8')
  await pg.exec(sql); await pg.exec(sql)
  await pg.exec(`insert into seats(tenant_id, takes_trip_checks) values (1, true), (1, false), (2, true)`)
  await expect(pg.exec(`insert into seats(tenant_id, takes_trip_checks) values (1, true)`)).rejects.toThrow(/seats_one_trip_check_per_company/)
  const add = `insert into tasks(linked_id, linked_type, service_type) values (1, 'booking', 'trip_check')`
  await pg.exec(add)
  await expect(pg.exec(add)).rejects.toThrow(/tasks_one_open_trip_check/)
  await pg.exec(`update tasks set status = 'done'`)
  await pg.exec(add)
})
