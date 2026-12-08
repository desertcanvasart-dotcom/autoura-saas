import { describe, it, expect } from 'vitest'
import fs from 'fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import { approvalsTick, bellText, approvalsBellKey, APPROVER_ROLES } from '@/lib/approvals/tick'
import { SETTINGS_NAV, SETTINGS_LINK } from '@/lib/nav/config'

// lib/approvals/tick.ts — the bell for new proposals and the 7-day expiry,
// on the events worker's tick (docs/integrations/APPROVAL-QUEUE.md, stage C).

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'

function fakeAdmin(rows: Array<{ id: string; tenant_id: string; agent_name: string | null; preview: object; created_at: string }>, waiting: Record<string, number>) {
  const stamped: string[][] = []
  const db = {
    async rpc(name: string) { return name === 'action_intents_expire_due' ? { data: 2, error: null } : { data: null, error: { message: 'no' } } },
    from() {
      let mode: 'select' | 'count' | 'update' = 'select'
      let tenant = ''
      let ids: string[] = []
      const q: Record<string, unknown> = {
        select(_c: string, o?: { head?: boolean }) { mode = o?.head ? 'count' : 'select'; return q },
        update() { mode = 'update'; return q },
        eq(k: string, v: string) { if (k === 'tenant_id') tenant = v; return q },
        is() { return q },
        in(_k: string, v: string[]) { ids = v; return q },
        order() { return q },
        limit() { return q },
        then(res: (v: unknown) => void) {
          if (mode === 'count') return res({ count: waiting[tenant] ?? 0, error: null })
          if (mode === 'update') { stamped.push(ids); return res({ error: null }) }
          return res({ data: rows, error: null })
        },
      }
      return q
    },
  }
  return { db: db as unknown as SupabaseClient, stamped }
}

describe('approvalsTick', () => {
  it('rings one bell per company, says the newest and the count, stamps what it rang for', async () => {
    const { db, stamped } = fakeAdmin([
      { id: 'i1', tenant_id: A, agent_name: 'CX', preview: { what: 'Send quote BQ-1 by email' }, created_at: '1' },
      { id: 'i2', tenant_id: A, agent_name: 'CX', preview: { what: 'Ask Nile Boat about Cruise by WhatsApp' }, created_at: '2' },
      { id: 'i3', tenant_id: B, agent_name: null, preview: {}, created_at: '3' },
    ], { [A]: 3, [B]: 1 })
    const rang: Array<Record<string, unknown>> = []
    const r = await approvalsTick(db, { notify: async (x) => { rang.push(x) } })
    expect(r).toEqual({ expired: 2, notified: 3 })
    expect(rang).toEqual([
      { tenant_id: A, dedupe_key: approvalsBellKey(A), type: 'approval', link: '/settings/approvals', roles: APPROVER_ROLES,
        title: '3 proposals waiting for approval', message: 'CX proposes: Ask Nile Boat about Cruise by WhatsApp' },
      { tenant_id: B, dedupe_key: approvalsBellKey(B), type: 'approval', link: '/settings/approvals', roles: APPROVER_ROLES,
        title: '1 proposal waiting for approval', message: 'An AI agent proposes: an action' },
    ])
    expect(stamped).toEqual([['i1', 'i2'], ['i3']])
  })

  it('a bell that fails is not stamped, so the next tick tries again', async () => {
    const { db, stamped } = fakeAdmin([{ id: 'i1', tenant_id: A, agent_name: 'CX', preview: {}, created_at: '1' }], { [A]: 1 })
    const r = await approvalsTick(db, { notify: async () => { throw new Error('push down') } })
    expect(r.notified).toBe(0)
    expect(stamped).toEqual([])
  })

  it('viewers are not rung: they can\'t approve anything', () => {
    expect(APPROVER_ROLES).not.toContain('viewer')
    expect(bellText({ id: 'x', tenant_id: A, agent_name: ' ', preview: null }, 1).message).toBe('An AI agent proposes: an action')
  })
})

describe('wiring', () => {
  const src = (f: string) => fs.readFileSync(f, 'utf8')
  it('the events tick runs it, and its failure never stops the events', () => {
    const tick = src('app/api/cron/events-tick/route.ts')
    expect(tick).toMatch(/approvalsTick\(admin\)\.catch\(/)
    expect(tick.indexOf('runEventsCycle(')).toBeLessThan(tick.indexOf('approvalsTick(admin)'))
  })

  it('Approvals is in Settings with its count, also shown on the Settings link; the page is for staff; deciding clears the bell when the queue empties', () => {
    const item = SETTINGS_NAV.flatMap(g => g.items).find(x => x.href === '/settings/approvals')
    expect(item?.badge).toBe('approvals')
    expect(SETTINGS_LINK.badge).toBe('approvals')
    expect(src('middleware.ts')).toContain("'/settings/approvals': ['admin', 'manager', 'member']")
    expect(src('app/api/badges/route.ts')).toContain("from('action_intents')")
    for (const f of ['app/api/approvals/[id]/approve/route.ts', 'app/api/approvals/[id]/reject/route.ts']) expect(src(f), f).toContain('await s.settled()')
  })
})
