import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { morningBell, newsSince, problemsOf } from '@/lib/trip-check/morning'
import type { TripCheck } from '@/lib/trip-check/rules'

const check = (type: TripCheck['type'], state: TripCheck['state'], count = 1): TripCheck => ({ type, state, detail: { count }, href: '/x' })

describe('what is news', () => {
  it('a new problem, one that became late, one that grew', () => {
    const before = problemsOf([check('car_not_asked', 'due', 2), check('guide_not_asked', 'due')])
    const types = (c: TripCheck[]) => newsSince(before, c).map(x => x.type)
    expect(types([check('car_not_asked', 'due', 2), check('guide_not_asked', 'due')])).toEqual([])
    expect(types([check('car_not_asked', 'due', 1)])).toEqual([])
    expect(types([check('car_not_asked', 'late', 2)])).toEqual(['car_not_asked'])
    expect(types([check('car_not_asked', 'due', 3)])).toEqual(['car_not_asked'])
    expect(types([check('no_guide', 'due'), check('supplier_declined', 'late'), check('balance_due', 'later'), check('flights_missing', 'ok')])).toEqual(['supplier_declined', 'no_guide'])
  })
  it('a problem that was solved and returns is news again', () => {
    expect(newsSince(problemsOf([check('no_guide', 'ok')]), [check('no_guide', 'due')])).toHaveLength(1)
  })
})

describe('one bell', () => {
  it('names the trip and opens it', () => {
    expect(morningBell([{ bookingId: 'b1', label: 'Nile, BK-1', news: [check('no_guide', 'late'), check('car_not_asked', 'due', 3), check('guide_not_asked', 'due')] }])).toEqual({
      title: 'Trip check: 3 things to do, 1 late', message: 'Nile, BK-1: No guide assigned; 3 car services not asked yet; and 1 more', link: '/bookings/b1',
    })
  })
  it('with many trips stays short, late ones first', () => {
    const b = morningBell(['a', 'b', 'c', 'd'].map(id => ({ bookingId: id, label: id, news: [check('no_guide', id === 'd' ? 'late' : 'due')] })))
    expect(b.message.split('\n')).toEqual(['d: No guide assigned', 'a: No guide assigned', 'b: No guide assigned', 'And 1 more trip'])
    expect(b.link).toBe('/dashboard')
  })
})

// ---------- The job ----------
type Row = Record<string, unknown>
let tables: Record<string, Row[]>
let broken: string | null
let bellFails: boolean
const bells: Row[] = []
function db() {
  return {
    from: (t: string) => {
      let rows = tables[t] ?? []
      const q: Record<string, unknown> = {}
      const answer = () => (broken === t ? { data: null, error: { message: 'down' } } : { data: rows, error: null })
      const keep = (f: (r: Row) => boolean) => { rows = rows.filter(f); return q }
      Object.assign(q, {
        select: () => q, order: () => q, gte: (c: string, v: string) => keep(r => String(r[c]) >= v),
        in: (c: string, v: unknown[]) => keep(r => v.includes(r[c])), eq: (c: string, v: unknown) => keep(r => !(c in r) || r[c] === v), not: () => q,
        is: (c: string, v: unknown) => keep(r => (r[c] ?? null) === v),
        maybeSingle: async () => ({ data: null, error: null }),
        range: async () => answer(),
        upsert: async (v: Row[]) => { tables[t] = v; return { error: null } },
        then: (r: (v: unknown) => void) => r(answer()),
      })
      return q
    },
  }
}
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db() }))
vi.mock('@/lib/support/job-runs', () => ({ withJobRun: (_n: string, _d: unknown, h: unknown) => h }))
vi.mock('@/lib/support/probe-auth', () => ({ bearerMatches: (h: string | null) => h === 'Bearer s' }))
vi.mock('@/lib/notifications', () => ({ notifyUserOnce: async (n: Row) => { if (bellFails) throw new Error('bell down'); bells.push(n); return true } }))

const soon = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10)
const booking = (id: string, over: Row = {}): Row => ({ id, tenant_id: 't1', status: 'pending_deposit', start_date: soon(60), end_date: soon(68), balance_due: 100, payment_deadline: soon(5), booking_number: `BK-${id}`, trip_name: 'Nile', assigned_to: null, ...over })
const run = async (auth = 'Bearer s') => {
  const { GET } = await import('@/app/api/cron/trip-check/route')
  const res = await GET(new NextRequest('http://x/', { headers: { authorization: auth } }))
  return { status: res.status, json: await res.json() }
}

describe('the morning job', () => {
  beforeEach(() => {
    bells.length = 0; broken = null; bellFails = false
    tables = {
      bookings: [booking('1', { assigned_to: 's1' }), booking('2'), booking('3')],
      tenant_members: [{ user_id: 'u1', role: 'agent', status: 'active' }, { user_id: 'boss', role: 'owner', status: 'active' }],
      team_members: [{ id: 's1', user_id: 'u1' }],
    }
  })
  it('rings the trip’s person, or the managers once for all the rest; and not again the next day', async () => {
    expect((await run()).json).toMatchObject({ success: true, trips: 3, told: 2 })
    expect(bells.map(b => b.user_id).sort()).toEqual(['boss', 'u1'])
    expect(String(bells.find(b => b.user_id === 'boss')!.message).split('\n')).toHaveLength(2)
    bells.length = 0
    expect((await run()).json).toMatchObject({ told: 0 })
    expect(bells).toEqual([])
  })
  it('leaves out what was marked not needed', async () => {
    const { attentionFingerprint, attentionKey, tripCheckItem } = await import('@/lib/dashboard/attention')
    const { tripChecks } = await import('@/lib/trip-check/rules')
    tables.bookings = [booking('2')]
    const b = tables.bookings[0] as never
    const item = tripCheckItem(tripChecks(b, {} as never, soon(0))[0], b)
    tables.dashboard_attention_dismissals = [{ item_key: attentionKey(item), fingerprint: attentionFingerprint(item) }]
    expect((await run()).json).toMatchObject({ told: 0 })
  })
  it('remembers nothing when something could not be read, or a bell failed', async () => {
    broken = 'booking_passengers'
    expect((await run()).json).toMatchObject({ success: false, told: 0, failures: ['t1: could not read travellers'] })
    broken = null; bellFails = true
    expect((await run()).json.success).toBe(false)
    expect(tables.trip_check_states).toBeUndefined()
  })
  it('needs the job’s secret', async () => { expect((await run('')).status).toBe(401) })
})
