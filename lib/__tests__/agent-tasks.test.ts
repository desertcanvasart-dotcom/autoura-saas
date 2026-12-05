import { describe, it, expect } from 'vitest'
import type { PoolClient } from 'pg'
import type { AgentContext } from '@/lib/agents/db'
import {
  patchTask, statusMoveAllowed, parseDeliverables, mergeDeliverables, parseChecklistChanges, MAX_DELIVERABLES,
} from '@/lib/agents/tasks'
import { V1_RESOURCES } from '@/lib/agents/resources'
import { AGENT_PRESETS } from '@/lib/agents/scopes'

// PATCH /api/v1/tasks/{id} (docs/integrations/SEATS-AND-TASKS.md, stage B).
// Migration 490 holds the same line in the database: agent-tasks-migration.test.ts.

const ID = '00000000-0000-4000-8000-0000000007a1'
const Q = '00000000-0000-4000-8000-000000000001'
const ctx: AgentContext = { tokenId: 't', tenantId: 'A', agentId: 'agent-1', agentName: 'Res agent', scopes: ['tasks:read', 'tasks:write'] }

interface Row { id: string; status: string | null; notes: string | null; checklist: unknown; deliverables: unknown }

function fakeTx(row: Row | null) {
  const calls: Array<{ sql: string; params: unknown[] }> = []
  const tx = {
    async query(sql: string, params: unknown[] = []) {
      calls.push({ sql, params })
      if (/^\s*select id, status, notes/.test(sql)) return { rows: row ? [row] : [] }
      if (/^\s*update public\.tasks/.test(sql)) {
        const cols = [...sql.matchAll(/"(\w+)" = \$(\d+)/g)].map(m => [m[1], params[Number(m[2]) - 1]])
        return { rows: [{ id: ID, ...Object.fromEntries(cols) }] }
      }
      if (/^\s*select id, title/.test(sql)) return { rows: [{ id: ID }] }
      throw new Error(`unexpected query: ${sql}`)
    },
  }
  return { tx: tx as unknown as PoolClient, calls }
}

const base = (o: Partial<Row> = {}): Row => ({ id: ID, status: 'todo', notes: null, checklist: null, deliverables: [], ...o })
const sent = (calls: Array<{ sql: string; params: unknown[] }>) => {
  const u = calls.find(c => c.sql.trim().startsWith('update'))
  if (!u) return null
  return Object.fromEntries([...u.sql.matchAll(/"(\w+)" = \$(\d+)/g)].map(m => [m[1], u.params[Number(m[2]) - 1]]))
}

describe('the rules', () => {
  it('status only moves forward', () => {
    expect(statusMoveAllowed('todo', 'in_progress')).toBe(true)
    expect(statusMoveAllowed(null, 'done')).toBe(true)
    expect(statusMoveAllowed('in_progress', 'done')).toBe(true)
    expect(statusMoveAllowed('done', 'in_progress')).toBe(false)
    expect(statusMoveAllowed('in_progress', 'todo')).toBe(false)
    expect(statusMoveAllowed('cancelled', 'done')).toBe(false)
  })

  it('deliverables are {type, id} links, deduplicated, at most ten', () => {
    expect(parseDeliverables([{ type: 'quote', id: Q.toUpperCase() }])).toEqual({ ok: true, items: [{ type: 'quote', id: Q }] })
    expect(parseDeliverables([{ type: 'invoice', id: Q }]).ok).toBe(false)
    expect(parseDeliverables([{ type: 'quote', id: 'x' }]).ok).toBe(false)
    expect(parseDeliverables([{ type: 'quote', id: Q, url: 'https://x' }]).ok).toBe(false)
    expect(parseDeliverables('quote').ok).toBe(false)
    expect(mergeDeliverables([{ type: 'quote', id: Q }], [{ type: 'quote', id: Q }, { type: 'booking', id: Q }]))
      .toEqual([{ type: 'quote', id: Q }, { type: 'booking', id: Q }])
    const ten = Array.from({ length: MAX_DELIVERABLES }, (_, i) => ({ type: 'quote' as const, id: `00000000-0000-4000-8000-00000000000${i}` }))
    expect(mergeDeliverables(ten, [{ type: 'booking', id: Q }])).toBeNull()
  })

  it('checklist changes are ticks and confirmations, never "cancelled"', () => {
    expect(parseChecklistChanges([{ key: 'h1', booked: true }, { key: 'h2', confirmation: 'ABC' }]).ok).toBe(true)
    expect(parseChecklistChanges([{ key: 'h1', cancelled: true }]).ok).toBe(false)
    expect(parseChecklistChanges([{ key: 'h1', booked: true, confirmation: 'x' }]).ok).toBe(false)
    expect(parseChecklistChanges([]).ok).toBe(false)
  })

  it('reads never return the task\'s internal notes; ready-made sets that work tasks carry both permissions', () => {
    expect(V1_RESOURCES.tasks.columns).not.toContain('notes')
    expect(AGENT_PRESETS.tour_operations.scopes).toEqual(expect.arrayContaining(['tasks:read', 'tasks:write']))
    expect(AGENT_PRESETS.customer_experience.scopes).toEqual(expect.arrayContaining(['tasks:read', 'tasks:write']))
  })
})

describe('patchTask', () => {
  it('refuses anything but status, note, checklist and deliverables', async () => {
    const { tx, calls } = fakeTx(base())
    for (const body of [{ title: 'x' }, { due_date: '2027-01-01' }, { assigned_to: Q }, { status: 'done', seat_id: Q }]) {
      expect((await patchTask(tx, ctx, ID, body)).status).toBe(400)
    }
    expect((await patchTask(tx, ctx, ID, {})).status).toBe(400)
    expect(calls).toEqual([])
  })

  it('404 when the task is not among the agent\'s (row security returned nothing)', async () => {
    const { tx } = fakeTx(null)
    expect((await patchTask(tx, ctx, ID, { status: 'in_progress' })).status).toBe(404)
  })

  it('moves the status forward and refuses going back or cancelling', async () => {
    const ok = fakeTx(base())
    expect((await patchTask(ok.tx, ctx, ID, { status: 'in_progress' })).status).toBe(200)
    expect(sent(ok.calls)).toMatchObject({ status: 'in_progress' })

    expect((await patchTask(fakeTx(base({ status: 'done' })).tx, ctx, ID, { status: 'in_progress' })).status).toBe(409)
    expect((await patchTask(fakeTx(base()).tx, ctx, ID, { status: 'cancelled' })).status).toBe(400)
    expect((await patchTask(fakeTx(base()).tx, ctx, ID, { status: 'todo' })).status).toBe(400)
  })

  it('a note is appended, signed with the agent\'s name', async () => {
    const { tx, calls } = fakeTx(base({ notes: 'Call the hotel first.' }))
    expect((await patchTask(tx, ctx, ID, { note: '  Booked, ref 123  ' })).status).toBe(200)
    expect(String(sent(calls)?.notes)).toMatch(/^Call the hotel first\.\n\nRes agent \(\d{4}-\d\d-\d\d \d\d:\d\d UTC\): Booked, ref 123$/)
    expect((await patchTask(fakeTx(base()).tx, ctx, ID, { note: '' })).status).toBe(400)
  })

  it('deliverables are added to the ones there', async () => {
    const { tx, calls } = fakeTx(base({ deliverables: [{ type: 'quote', id: Q }] }))
    await patchTask(tx, ctx, ID, { deliverables: [{ type: 'intent', id: ID }] })
    expect(JSON.parse(String(sent(calls)?.deliverables))).toEqual([{ type: 'quote', id: Q }, { type: 'intent', id: ID }])
  })

  it('ticks move a checklist task on; finishing ticks every row', async () => {
    const rows = [{ key: 'h1', booked: false, confirmation: null, booked_at: null }, { key: 'h2', booked: false, confirmation: null, booked_at: null }]
    const one = fakeTx(base({ checklist: rows }))
    await patchTask(one.tx, ctx, ID, { checklist: [{ key: 'h1', booked: true }] })
    expect(sent(one.calls)).toMatchObject({ status: 'in_progress' })

    const all = fakeTx(base({ checklist: rows }))
    await patchTask(all.tx, ctx, ID, { status: 'done' })
    const s = sent(all.calls)
    expect(s?.status).toBe('done')
    expect(JSON.parse(String(s?.checklist)).every((r: { booked: boolean }) => r.booked)).toBe(true)

    expect((await patchTask(fakeTx(base({ checklist: rows })).tx, ctx, ID, { checklist: [{ key: 'nope', booked: true }] })).status).toBe(400)
    expect((await patchTask(fakeTx(base()).tx, ctx, ID, { checklist: [{ key: 'h1', booked: true }] })).status).toBe(409)
  })

  it('a row that left the itinerary blocks finishing — a person cancels it', async () => {
    const rows = [{ key: 'h1', booked: true, confirmation: null, booked_at: null, removed: true }]
    expect((await patchTask(fakeTx(base({ checklist: rows })).tx, ctx, ID, { status: 'done' })).status).toBe(409)
  })
})
