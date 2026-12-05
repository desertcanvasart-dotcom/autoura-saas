import { describe, it, expect } from 'vitest'
import { isMine, mineFilter, deliverableLink, parseDeliverables } from '@/lib/tasks/my-tasks'
import { mainNavFor, sectionItems, featureAllows } from '@/lib/nav/config'
import { jumpEntriesFor } from '@/components/nav/CommandPalette'

// Seats and tasks, stage C (docs/integrations/SEATS-AND-TASKS.md).

const TM = '00000000-0000-4000-8000-0000000000e1'
const SEAT = '00000000-0000-4000-8000-0000000005a1'
const me = { team_member_id: TM, seat_ids: [SEAT] }

describe('My tasks', () => {
  it('mine, and nobody\'s tasks of my seats; not an agent\'s or a colleague\'s on my seat', () => {
    expect(isMine({ assigned_to: TM }, me)).toBe(true)
    expect(isMine({ assigned_to: null, seat_id: SEAT }, me)).toBe(true)
    expect(isMine({ assigned_to: null, assigned_agent_id: 'a', seat_id: SEAT }, me)).toBe(false)
    expect(isMine({ assigned_to: 'other', seat_id: SEAT }, me)).toBe(false)
    expect(isMine({ assigned_to: null, seat_id: null }, me)).toBe(false)
  })

  it('the database filter says the same', () => {
    expect(mineFilter(me)).toBe(`assigned_to.eq.${TM},and(assigned_to.is.null,assigned_agent_id.is.null,seat_id.in.(${SEAT}))`)
    expect(mineFilter({ team_member_id: TM, seat_ids: [] })).toBe(`assigned_to.eq.${TM}`)
  })

  it('deliverables open where they live; junk is dropped', () => {
    expect(deliverableLink({ type: 'quote', id: 'q', quote_kind: 'b2b' }).href).toBe('/quotes/b2b/q')
    expect(deliverableLink({ type: 'quote', id: 'q' }).href).toBe('/quotes/b2c/q')
    expect(deliverableLink({ type: 'itinerary', id: 'i' }).href).toBe('/itineraries/i')
    expect(deliverableLink({ type: 'intent', id: 'x' })).toEqual({ label: 'Proposal', href: '/approvals' })
    expect(deliverableLink({ type: 'document', id: 'd' }).href).toBeNull()
    expect(parseDeliverables([{ type: 'quote', id: 'q' }, { type: 'nope', id: 'x' }, 'x', null])).toEqual([{ type: 'quote', id: 'q' }])
    expect(parseDeliverables(null)).toEqual([])
  })
})

describe('the My Company sidebar group', () => {
  const labels = (role: 'admin' | 'member', on: boolean, key: string) =>
    mainNavFor(role, { my_company: on }).find(s => s.key === key)?.items.map(i => i.label) ?? []

  it('only where it is switched on; Approvals moves into it', () => {
    expect(labels('admin', false, 'my-company')).toEqual([])
    expect(labels('admin', false, 'communicate')).toContain('Approvals')
    expect(labels('admin', true, 'my-company')).toEqual(['Approvals', 'Seats', 'AI agents'])
    expect(labels('admin', true, 'communicate')).not.toContain('Approvals')
  })

  it('staff see Approvals there, not Seats', () => {
    expect(labels('member', true, 'my-company')).toEqual(['Approvals'])
  })

  it('every link appears once, on or off', () => {
    for (const on of [false, true]) {
      const hrefs = mainNavFor('admin', { my_company: on }).flatMap(sectionItems).map(i => i.href)
      expect(hrefs.filter(h => h === '/approvals')).toHaveLength(1)
    }
    expect(featureAllows({ feature: 'my_company' }, {})).toBe(false)
    expect(featureAllows({ hiddenWith: 'my_company' }, { my_company: true })).toBe(false)
  })

  it('⌘K lists Approvals once', () => {
    expect(jumpEntriesFor('admin').filter(e => e.href === '/approvals')).toHaveLength(1)
  })
})
