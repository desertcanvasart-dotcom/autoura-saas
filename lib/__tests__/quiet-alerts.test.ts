import { describe, it, expect, beforeEach, vi } from 'vitest'
import { DEFAULT_WORKING_HOURS } from '@/lib/sales/working-hours'

// CONVERSATIONAL-CRM.md, phase 4: the warning before a WhatsApp window closes,
// and the bell when a supplier's cost was not saved.

const h = vi.hoisted(() => {
  const s = { bells: [] as Record<string, unknown>[], down: false, expense: { ok: true } as object }
  return Object.assign(s, { ring: (who: string) => async (n: object) => { if (s.down) throw new Error('down'); s.bells.push({ who, ...n }) } })
})
vi.mock('@/lib/notifications', () => ({ createNotification: h.ring('staff'), notifyTeam: h.ring('team'), notifyUserOnce: h.ring('login') }))
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/bookings/supplier-expense', () => ({ syncSupplierExpense: async () => h.expense }))
vi.mock('@/lib/bookings/service-booking-events', () => ({ recordServiceBookingEvent: async () => ({ ok: true }) }))

import { warnAt, warnClosingWindows } from '@/lib/enquiries/whatsapp-window'
import { transitionServiceBooking } from '@/lib/bookings/service-booking-transition'

const CAIRO = 'Africa/Cairo' // UTC+2 in December
const at = (wrote: string, hours = DEFAULT_WORKING_HOURS) => warnAt(new Date(wrote), hours, CAIRO).toISOString()

describe('when to warn', () => {
  it('4 hours before the window closes, in working hours', () => {
    expect(at('2026-12-21T15:00:00Z')).toBe('2026-12-22T11:00:00.000Z')
  })
  it('outside them: an hour before the office closes', () => {
    // Wrote 10:00 in Cairo: 4 hours before is 06:00.
    expect(at('2026-12-21T08:00:00Z')).toBe('2026-12-21T15:00:00.000Z')
    // Wrote 23:00: 4 hours before is 19:00 the next day.
    expect(at('2026-12-21T21:00:00Z')).toBe('2026-12-22T15:00:00.000Z')
  })
  it('a day off after they wrote: before it, or as soon as they write; never open: 4 hours before', () => {
    const noFriday = { ...DEFAULT_WORKING_HOURS, days: [0, 1, 2, 3, 4, 6] }
    // Thursday 24 December, 14:00, 17:30 and 20:00 in Cairo.
    expect(at('2026-12-24T12:00:00Z', noFriday)).toBe('2026-12-24T15:00:00.000Z')
    expect(at('2026-12-24T15:30:00Z', noFriday)).toBe('2026-12-24T15:30:00.000Z')
    expect(at('2026-12-24T18:00:00Z', noFriday)).toBe('2026-12-25T14:00:00.000Z')
  })
})

describe('the warning', () => {
  const now = new Date('2026-12-22T12:00:00Z')
  const row = (over = {}) => ({ conversation_id: 'u1', waiting_since: '2026-12-21T14:00:00Z', last_inbound_at: '2026-12-21T15:00:00Z', name: 'Demo Person', assigned_to: null, ...over })
  let due: object[]
  let team: Record<string, unknown>[]
  let claimed: Set<string>
  const db = () => ({
    rpc: async () => ({ data: due, error: null }),
    from: (t: string) => {
      if (t === 'whatsapp_window_alerts') return {
        insert: async (r: { conversation_id: string }) => claimed.has(r.conversation_id) ? { error: { code: '23505', message: 'dup' } } : (claimed.add(r.conversation_id), { error: null }),
        delete: () => ({ match: async (r: { conversation_id: string }) => { claimed.delete(r.conversation_id); return { error: null } } }),
      }
      let rows = team
      const q = { select: () => q, eq: (c: string, v: unknown) => { rows = rows.filter(r => r[c] === v); return q }, in: async (c: string, v: unknown[]) => ({ data: rows.filter(r => v.includes(r[c])), error: null }), maybeSingle: async () => ({ data: rows[0] ?? null, error: null }) }
      return q
    },
  })
  const go = () => warnClosingWindows(db() as never, 't', { now, timeZone: CAIRO, hours: DEFAULT_WORKING_HOURS })
  beforeEach(() => {
    h.bells = []; h.down = false; due = [row()]; claimed = new Set()
    team = [{ id: 'm1', tenant_id: 't', is_active: true, user_id: 'login1' }, { id: 'm2', tenant_id: 't', is_active: true, user_id: null }, { id: 'gone', tenant_id: 't', is_active: false, user_id: 'x' }]
  })

  it('goes to the owner, once, and says until when', async () => {
    expect(await go()).toEqual({ warned: 1, failed: 0 })
    expect(h.bells[0]).toMatchObject({ who: 'team', roles: ['owner'], title: 'Demo Person is waiting on WhatsApp', message: expect.stringMatching(/Tuesday.*17:00/), link: '/inbox?channel=all&id=u1' })
    expect(await go()).toEqual({ warned: 0, failed: 0 })
  })
  it('goes to the person who has it: their login, else their staff bell; not to somebody who left', async () => {
    due = [row({ assigned_to: 'm1' }), row({ conversation_id: 'u2', assigned_to: 'm2' }), row({ conversation_id: 'u3', assigned_to: 'gone' })]
    await go()
    expect(h.bells.map(b => [b.who, b.user_id ?? b.team_member_id ?? 'owner'])).toEqual([['login', 'login1'], ['staff', 'm2'], ['team', 'owner']])
  })
  it('not before its time', async () => {
    due = [row({ last_inbound_at: '2026-12-21T16:30:00Z' })]
    expect((await go()).warned).toBe(0)
    expect(claimed.size).toBe(0)
  })
  it('a bell that fails is tried again', async () => {
    h.down = true
    expect(await go()).toEqual({ warned: 0, failed: 1 })
    h.down = false
    expect((await go()).warned).toBe(1)
  })
})

describe('a supplier accepts and the cost is not saved', () => {
  const db = () => {
    const row = { id: 'l1', status: 'requested', resource_kind: 'supplier', supplier_name: 'Demo Cars', service_description: 'Airport transfer' }
    const q: Record<string, unknown> = {}
    Object.assign(q, { select: () => q, eq: () => q, update: () => q, maybeSingle: async () => ({ data: row, error: null }) })
    return { from: () => q }
  }
  const accept = (actor: string) => transitionServiceBooking(db() as never, 't', { id: 'l1', bookingId: 'b1', to: 'accepted', actor: actor as never, channel: 'link' as never })
  beforeEach(() => { h.bells = []; h.down = false; h.expense = { ok: false, error: 'down' } })

  it('the office is told, and the answer still stands', async () => {
    expect((await accept('supplier')).ok).toBe(true)
    expect(h.bells[0]).toMatchObject({ who: 'team', tenant_id: 't', title: 'Cost not saved: Demo Cars', link: '/bookings/b1?tab=suppliers&line=l1' })
    h.down = true
    expect((await accept('supplier')).ok).toBe(true)
  })
  it('not when it was saved, nor when a person did it: their screen says so', async () => {
    await accept('operator')
    h.expense = { ok: true, action: 'create', expense: null }
    await accept('supplier')
    expect(h.bells).toHaveLength(0)
  })
})
