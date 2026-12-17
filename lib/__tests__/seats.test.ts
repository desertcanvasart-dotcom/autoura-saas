import { describe, it, expect } from 'vitest'
import fs from 'fs'
import {
  assigneeColumns, generatedAssignee, holderColumns, holderOf, parseHolder, sameHolder, seatWriteError, validateSeat,
} from '@/lib/seats/seats'
import { SETTINGS_NAV } from '@/lib/nav/config'

// lib/seats/seats.ts — My Company step 5, stage A (docs/integrations/SEATS-AND-TASKS.md).

const P = '11111111-1111-4111-8111-111111111111'
const G = '22222222-2222-4222-8222-222222222222'
const D = '33333333-3333-4333-8333-333333333333'
const D2 = '44444444-4444-4444-8444-444444444444'

describe('holders', () => {
  it('a seat holds a person, an agent or nobody', () => {
    expect(holderOf({ holder_member_id: P, holder_agent_id: null })).toEqual({ kind: 'person', id: P })
    expect(holderOf({ holder_member_id: null, holder_agent_id: G })).toEqual({ kind: 'agent', id: G })
    expect(holderOf({ holder_member_id: null, holder_agent_id: null })).toEqual({ kind: 'vacant' })
    expect(holderColumns({ kind: 'agent', id: G })).toEqual({ holder_member_id: null, holder_agent_id: G })
    expect(assigneeColumns({ kind: 'person', id: P })).toEqual({ assigned_to: P, assigned_agent_id: null })
    expect(assigneeColumns({ kind: 'vacant' })).toEqual({ assigned_to: null, assigned_agent_id: null })
    expect(sameHolder({ kind: 'person', id: P }, { kind: 'person', id: P })).toBe(true)
    expect(sameHolder({ kind: 'person', id: P }, { kind: 'agent', id: P })).toBe(false)
    expect(sameHolder({ kind: 'vacant' }, { kind: 'vacant' })).toBe(true)
  })
  it('reads what the form sends, and refuses anything else', () => {
    expect(parseHolder(null)).toEqual({ ok: true, holder: { kind: 'vacant' } })
    expect(parseHolder({ kind: 'vacant' })).toEqual({ ok: true, holder: { kind: 'vacant' } })
    expect(parseHolder({ kind: 'agent', id: G })).toEqual({ ok: true, holder: { kind: 'agent', id: G } })
    expect(parseHolder({ kind: 'robot', id: G }).ok).toBe(false)
    expect(parseHolder({ kind: 'person', id: 'not-a-uuid' }).ok).toBe(false)
    expect(parseHolder('person').ok).toBe(false)
  })
})

describe('validateSeat', () => {
  it('a new seat needs a department and a name', () => {
    expect(validateSeat({ name: 'Desk' }, true)).toMatchObject({ ok: false, error: /department/ })
    expect(validateSeat({ department_id: D, name: '  ' }, true)).toMatchObject({ ok: false, error: /name/ })
    expect(validateSeat({ department_id: D, name: '  Reservations   desk ' }, true)).toEqual({ ok: true, value: { department_id: D, name: 'Reservations desk' } })
  })
  it('a change carries only what was sent', () => {
    expect(validateSeat({ takes_generated: true }, false)).toEqual({ ok: true, value: { takes_generated: true } })
    expect(validateSeat({ description: '  ' }, false)).toEqual({ ok: true, value: { description: null } })
    expect(validateSeat({ holder: { kind: 'person', id: P } }, false)).toEqual({ ok: true, value: { holder: { kind: 'person', id: P } } })
    expect(validateSeat({ name: 'x'.repeat(81) }, false).ok).toBe(false)
    expect(validateSeat({ takes_generated: 'yes' }, false).ok).toBe(false)
    expect(validateSeat({ takes_trip_checks: true }, false)).toEqual({ ok: true, value: { takes_trip_checks: true } })
    expect(validateSeat({ takes_trip_checks: 1 }, false).ok).toBe(false)
    expect(validateSeat({ sort_order: 1.5 }, false).ok).toBe(false)
    expect(validateSeat('seat', false).ok).toBe(false)
  })
  it('database refusals read as words', () => {
    expect(seatWriteError('duplicate key value violates unique constraint "seats_name_per_department"')).toMatch(/already has a seat/)
    expect(seatWriteError('… "seats_one_generated_per_department"')).toMatch(/already takes its generated tasks/)
    expect(seatWriteError('seat holder belongs to another company')).toMatch(/not one of your company/)
  })
})

describe('generatedAssignee — who a generated task goes to', () => {
  const seats = [
    { id: 'seat-p', department_id: D, holder_member_id: P, holder_agent_id: null },
    { id: 'seat-a', department_id: D2, holder_member_id: null, holder_agent_id: G },
  ]
  it('nobody picked: the seat\'s holder, person or agent, with the seat', () => {
    expect(generatedAssignee(D, { seats })).toEqual({ assigned_to: P, assigned_agent_id: null, seat_id: 'seat-p' })
    expect(generatedAssignee(D2, { seats })).toEqual({ assigned_to: null, assigned_agent_id: G, seat_id: 'seat-a' })
  })
  it('someone picked in the dialog wins over the seat; the task still belongs to the seat', () => {
    expect(generatedAssignee(D2, { seats, picked: P })).toEqual({ assigned_to: P, assigned_agent_id: null, seat_id: 'seat-a' })
  })
  it('a task that already has someone keeps them, and keeps its seat', () => {
    expect(generatedAssignee(D, { seats, picked: 'x', current: { assigned_to: null, assigned_agent_id: G, seat_id: 'old' } }))
      .toEqual({ assigned_to: null, assigned_agent_id: G, seat_id: 'old' })
  })
  it('a task nobody has takes the seat\'s holder on regenerate', () => {
    expect(generatedAssignee(D, { seats, current: { assigned_to: null, assigned_agent_id: null, seat_id: null } }))
      .toEqual({ assigned_to: P, assigned_agent_id: null, seat_id: 'seat-p' })
  })
  it('no seat, nobody picked: nobody, as before seats', () => {
    expect(generatedAssignee('other', { seats })).toEqual({ assigned_to: null, assigned_agent_id: null, seat_id: null })
    expect(generatedAssignee('other', { seats: [] , picked: P })).toEqual({ assigned_to: P, assigned_agent_id: null, seat_id: null })
  })
})

describe('wiring', () => {
  const src = (f: string) => fs.readFileSync(f, 'utf8')
  it('the generator assigns through generatedAssignee and reads the seats', () => {
    const g = src('app/api/itineraries/[id]/generate-tasks/route.ts')
    expect(g).toContain('generatedAssignee(')
    expect(g).toContain(".eq('takes_generated', true)")
    expect(g).not.toMatch(/assigned_to: assigneeFor\(/)
  })
  it('Seats sits after Departments in Settings, for owners and admins; every route checks the switch', () => {
    const org = SETTINGS_NAV.find(s => s.key === 'team')!.items
    const i = org.findIndex(x => x.href === '/settings/seats')
    expect(org[i - 1]?.href).toBe('/settings/departments')
    expect(org[i].adminOnly).toBe(true)
    for (const f of ['app/api/settings/seats/route.ts', 'app/api/settings/seats/[id]/route.ts']) {
      const s = src(f)
      expect(s, f).toContain('seatAdmin()')
      expect((s.match(/if \(!ctx\.enabled\)/g) ?? []).length, f).toBeGreaterThanOrEqual(2)
    }
  })
})
