import { describe, it, expect } from 'vitest'
import { isMine, mineFilter, deliverableLink, parseDeliverables } from '@/lib/tasks/my-tasks'
import { mainNavFor, settingsNavFor } from '@/lib/nav/config'
import { jumpEntriesFor } from '@/components/nav/CommandPalette'

// Seats and tasks, stage C (docs/integrations/SEATS-AND-TASKS.md).

const TM = '00000000-0000-4000-8000-0000000000e1'
const SEAT = '00000000-0000-4000-8000-0000000005a1'
const me = { team_member_id: TM, seat_ids: [SEAT] }

describe('My tasks', () => {
  it('mine, and every task nobody has; not an agent\'s or a colleague\'s', () => {
    expect(isMine({ assigned_to: TM }, me)).toBe(true)
    expect(isMine({ assigned_to: null, seat_id: SEAT }, me)).toBe(true)
    // Unassigned, with no seat or another person's seat: still in sight.
    expect(isMine({ assigned_to: null, seat_id: null }, me)).toBe(true)
    expect(isMine({ assigned_to: null, seat_id: 'other-seat' }, { team_member_id: TM, seat_ids: [] })).toBe(true)
    expect(isMine({ assigned_to: null, assigned_agent_id: 'a', seat_id: SEAT }, me)).toBe(false)
    expect(isMine({ assigned_to: 'other', seat_id: SEAT }, me)).toBe(false)
  })

  it('the database filter says the same', () => {
    expect(mineFilter(me)).toBe(`assigned_to.eq.${TM},and(assigned_to.is.null,assigned_agent_id.is.null)`)
    expect(mineFilter({ team_member_id: TM, seat_ids: [] })).toBe(mineFilter(me))
  })

  it('deliverables open where they live; junk is dropped', () => {
    expect(deliverableLink({ type: 'quote', id: 'q', quote_kind: 'b2b' }).href).toBe('/quotes/b2b/q')
    expect(deliverableLink({ type: 'quote', id: 'q' }).href).toBe('/quotes/b2c/q')
    expect(deliverableLink({ type: 'itinerary', id: 'i' }).href).toBe('/itineraries/i')
    expect(deliverableLink({ type: 'intent', id: 'x' })).toEqual({ label: 'Proposal', href: '/settings/approvals' })
    expect(deliverableLink({ type: 'document', id: 'd' }).href).toBeNull()
    expect(parseDeliverables([{ type: 'quote', id: 'q' }, { type: 'nope', id: 'x' }, 'x', null])).toEqual([{ type: 'quote', id: 'q' }])
    expect(parseDeliverables(null)).toEqual([])
  })
})

// My Company is set up once, so it lives in Settings only (operator, 2026-12-08).
describe('My Company is in Settings, not the main sidebar', () => {
  const MINE = ['/settings/approvals', '/settings/seats', '/settings/agents', '/settings/departments']
  const inSettings = (role: 'admin' | 'member') =>
    settingsNavFor(role).flatMap(g => g.items.map(i => i.href)).filter(h => MINE.includes(h))

  it('no role has any of it in the main sidebar', () => {
    for (const role of ['admin', 'manager', 'member', 'viewer'] as const) {
      const main = mainNavFor(role, { sales_board: true })
      expect(main.map(s => s.key)).not.toContain('my-company')
      for (const h of MINE) expect(main.flatMap(s => s.items).map(i => i.href)).not.toContain(h)
    }
  })

  it('admins have all of it in Settings; staff only Approvals', () => {
    expect(inSettings('admin').sort()).toEqual([...MINE].sort())
    expect(inSettings('member')).toEqual(['/settings/approvals'])
  })

  it('⌘K lists Approvals once', () => {
    expect(jumpEntriesFor('member').filter(e => e.href === '/settings/approvals')).toHaveLength(1)
  })
})
