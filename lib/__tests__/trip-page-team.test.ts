import { describe, it, expect } from 'vitest'
import { peopleOnly, withYouToday, waHref, telHref, TEAM_LABEL } from '@/lib/trip-page/team-view'
import { loadTripTeam } from '@/lib/trip-page/team'
import type { ClientTeamMember } from '@/lib/itinerary-share'

const m = (over: Partial<ClientTeamMember>): ClientTeamMember => ({
  type: 'guide', name: 'Amr', driverName: null, phone: null, whatsapp: null, photoUrl: null, startDate: '2027-03-21', endDate: '2027-03-23', ...over,
})

describe('who is with you', () => {
  it('people only, guide before driver, then by date', () => {
    const got = peopleOnly([m({ type: 'hotel', name: 'Hotel' }), m({ type: 'vehicle', name: 'Van' }), m({ name: 'Late', startDate: '2027-03-25' }), m({ name: 'Early' })])
    expect(got.map(x => x.name)).toEqual(['Early', 'Late', 'Van'])
    expect(TEAM_LABEL.vehicle).toBe('Your driver')
  })
  it('with you today: first and last day included', () => {
    expect(withYouToday(m({}), '2027-03-20')).toBe(false)
    expect(withYouToday(m({}), '2027-03-21')).toBe(true)
    expect(withYouToday(m({}), '2027-03-23')).toBe(true)
    expect(withYouToday(m({}), '2027-03-24')).toBe(false)
  })
  it('a local Egyptian number gets the country code; none without a country', () => {
    expect(waHref('01001234567', 'Egypt')).toBe('https://wa.me/201001234567')
    expect(waHref('01001234567', null)).toBeNull()
    expect(telHref('01001234567', 'Egypt')).toBe('tel:+201001234567')
    expect(waHref(null, 'EG')).toBeNull()
  })
})

describe('loadTripTeam', () => {
  function fakeDb() {
    const calls: Array<{ table: string; cols?: string; eqs: Array<[string, unknown]> }> = []
    const data: Record<string, unknown[]> = {
      itinerary_resources: [{ id: 'r1', resource_type: 'guide', resource_id: 'g1', resource_name: 'Amr', start_date: '2027-03-21', end_date: null }],
      trip_events: [],
      suppliers: [{ id: 'g1', name: 'Amr Said', phone: '01001234567', contact_phone: null, whatsapp: null }],
      guides: [],
    }
    const db = {
      from(table: string) {
        const c: { table: string; cols?: string; eqs: Array<[string, unknown]> } = { table, eqs: [] }
        calls.push(c)
        const q: Record<string, unknown> = {
          select(cols: string) { c.cols = cols; return q },
          eq(col: string, v: unknown) { c.eqs.push([col, v]); return q },
          in() { return q },
          order() { return q },
          limit() { return q },
          then(res: (v: unknown) => unknown) { return Promise.resolve({ data: data[table] ?? [] }).then(res) },
        }
        return q
      },
    }
    return { db, calls }
  }
  it('confirmed assignments only, never costs or notes, contacts from this company only', async () => {
    const { db, calls } = fakeDb()
    const got = await loadTripTeam(db, 't1', 'it1')
    const res = calls.find(c => c.table === 'itinerary_resources')!
    expect(res.eqs).toContainEqual(['status', 'confirmed'])
    expect(res.cols).not.toMatch(/cost|notes/)
    expect(calls.find(c => c.table === 'trip_events')!.cols).not.toMatch(/note|actor/)
    expect(calls.find(c => c.table === 'suppliers')!.eqs).toContainEqual(['tenant_id', 't1'])
    expect(got.team).toHaveLength(1)
    expect(got.team[0]).toMatchObject({ type: 'guide', phone: '01001234567' })
  })
})

describe('live updates name the driver, as the team card does', () => {
  it('a vehicle\'s update says its driver; others keep their name', async () => {
    const { toClientTripEvents } = await import('@/lib/itinerary-share')
    const res = [{ id: 'r1', resource_name: 'Minivan' }, { id: 'r2', resource_name: 'Samir' }]
    const ev = [{ event_kind: 'picked_up', occurred_at: '2026-12-10T08:15:00Z', itinerary_resource_id: 'r1' }, { event_kind: 'arrived', occurred_at: '2026-12-10T09:40:00Z', itinerary_resource_id: 'r2' }]
    expect(toClientTripEvents(ev, res).map(e => e.teamMemberName)).toEqual(['Samir', 'Minivan'])
    expect(toClientTripEvents(ev, res, new Map([['r1', 'Hany Saleh']])).map(e => e.teamMemberName)).toEqual(['Samir', 'Hany Saleh'])
  })
})
