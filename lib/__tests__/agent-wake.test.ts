import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'fs'

// Stage B (docs/integrations/RUNNING-AGENTS.md): agents wake on their own, and
// a hand-back rings the seat's backup person or the owners and admins.

vi.mock('@/lib/notifications', () => ({ createNotification: vi.fn(), notifyTeam: vi.fn(), bellSnippet: (t: string, n = 140) => (t.length > n ? t.slice(0, n - 1) + '…' : t) }))

import { wakeReason, agentsTick, __resetAgentsTick, MAX_CONCURRENT_RUNS, MAX_TRIES_PER_TICK } from '@/lib/agents/runtime/tick'
import { ringHandBack, handBackText } from '@/lib/agents/runtime/bell'
import { validateSeat } from '@/lib/seats/seats'

const NOW = new Date('2026-12-04T12:00:00Z')

describe('wakeReason', () => {
  it('a task the agent never ran wakes it', () => {
    expect(wakeReason(null, null, NOW)).toBe('task.assigned')
  })
  it('a running run waits; a run that ended today waits; a day later it follows up', () => {
    expect(wakeReason({ status: 'running', started_at: '2026-12-04T11:59:00Z', ended_at: null }, null, NOW)).toBeNull()
    expect(wakeReason({ status: 'finished', started_at: '2026-12-04T09:00:00Z', ended_at: '2026-12-04T09:02:00Z' }, null, NOW)).toBeNull()
    expect(wakeReason({ status: 'finished', started_at: '2026-12-03T11:00:00Z', ended_at: '2026-12-03T11:02:00Z' }, null, NOW)).toBe('follow_up')
  })
  it('a proposal decided after the last run wakes it sooner', () => {
    const last = { status: 'finished', started_at: '2026-12-04T09:00:00Z', ended_at: '2026-12-04T09:02:00Z' }
    expect(wakeReason(last, '2026-12-04T10:00:00Z', NOW)).toBe('follow_up')
    expect(wakeReason(last, '2026-12-04T08:00:00Z', NOW)).toBeNull()
  })
})

describe('wakeReason: a trip check', () => {
  const last = { status: 'finished', started_at: '2026-12-03T06:00:00Z', ended_at: '2026-12-03T06:05:00Z' }
  it('waits three days, not one, unless the morning job found something new', () => {
    expect(wakeReason(last, null, NOW, null, { wokenAt: null })).toBeNull()
    expect(wakeReason(last, null, new Date('2026-12-06T06:06:00Z'), null, { wokenAt: null })).toBe('follow_up')
    expect(wakeReason(last, null, NOW, null, { wokenAt: '2026-12-04T06:00:00Z' })).toBe('follow_up')
    expect(wakeReason(last, null, NOW, null, { wokenAt: '2026-12-02T06:00:00Z' })).toBeNull()
  })
})

describe('an enquiry waits like a trip check', () => {
  it('is in the tick', async () => {
    const { readFileSync } = await import('node:fs')
    expect(readFileSync('lib/agents/runtime/tick.ts', 'utf8')).toContain("t.service_type === 'enquiry'")
  })
})

describe('wakeReason: a supplier answered', () => {
  const last = { status: 'finished', started_at: '2026-12-04T09:00:00Z', ended_at: '2026-12-04T09:02:00Z' }
  it('wakes the agent for an answer since its last run began, even one that came in during it', () => {
    expect(wakeReason(last, null, NOW, '2026-12-04T10:00:00Z')).toBe('supplier.replied')
    expect(wakeReason(last, null, NOW, '2026-12-04T09:01:00Z')).toBe('supplier.replied')
    expect(wakeReason(last, null, NOW, '2026-12-04T08:00:00Z')).toBeNull()
    expect(wakeReason({ ...last, status: 'running', ended_at: null }, null, NOW, '2026-12-04T10:00:00Z')).toBeNull()
  })
})

// A fake service-role client for the tick: rows by table, filters ignored
// except what the test needs; records inserts.
function tickDb(rows: Record<string, unknown[]>, counts: Record<string, number> = {}, single: Record<string, unknown> = {}) {
  const inserts: Array<{ table: string; value: unknown }> = []
  const queries: Array<{ table: string; f: string[] }> = []
  const from = (table: string) => {
    const q = { table, f: [] as string[] }
    queries.push(q)
    let head = false
    let op = 'select'
    const chain: Record<string, unknown> = {}
    const pass = (name: string) => (...a: unknown[]) => { q.f.push(`${name}:${JSON.stringify(a)}`); return chain }
    Object.assign(chain, {
      select: (_c?: string, o?: { head?: boolean }) => { head = Boolean(o?.head); return chain },
      insert: (v: unknown) => { op = 'insert'; inserts.push({ table, value: v }); return chain },
      update: () => { op = 'update'; return chain },
      eq: pass('eq'), in: pass('in'), is: pass('is'), or: pass('or'), not: pass('not'), gte: pass('gte'), lt: pass('lt'), order: pass('order'), limit: pass('limit'),
      maybeSingle: async () => ({ data: single[table] ?? null, error: null }),
      single: async () => ({ data: op === 'insert' && table === 'agent_task_runs' ? { id: `run-${inserts.length}` } : null, error: null }),
      then: (res: (v: unknown) => unknown) => res(head ? { count: counts[table] ?? 0, error: null } : { data: op === 'select' ? rows[table] ?? [] : null, error: null }),
    })
    return chain
  }
  return { db: { from }, inserts, queries }
}

const single = {
  tenants: { company_name: 'T2E', agents_enabled: true, agent_runs_enabled: true, agent_run_token_cap: 2000000 },
  tasks: { id: 't1', status: 'todo', archived: false, assigned_to: null, assigned_agent_id: 'A', seat_id: null },
  agents: { id: 'A', name: 'Res agent', status: 'active', runs_in_autoura: true, scopes: ['tasks:read', 'tasks:write'], instructions: null, daily_run_limit: 30 },
}

describe('agentsTick', () => {
  beforeEach(() => __resetAgentsTick())

  it('does nothing when no company runs agents, and is throttled', async () => {
    const f = tickDb({ tenants: [] })
    expect(await agentsTick(f.db, { now: NOW })).toEqual({ started: [], skipped: 'no company runs agents' })
    expect(await agentsTick(f.db, { now: new Date(NOW.getTime() + 1000) })).toEqual({ started: [], skipped: 'throttled' })
  })

  it('stays out when the cap of runs at once is reached', async () => {
    const f = tickDb({ tenants: [{ id: 'T' }] }, { agent_task_runs: MAX_CONCURRENT_RUNS })
    expect(await agentsTick(f.db, { now: NOW, force: true })).toEqual({ started: [], skipped: 'busy' })
  })

  it('starts a run for a never-run open task, without a person as its starter', async () => {
    const f = tickDb({
      tenants: [{ id: 'T' }], agents: [{ id: 'A' }], seats: [],
      tasks: [{ id: 't1', tenant_id: 'T', assigned_agent_id: 'A', seat_id: null, due_date: null, created_at: '2026-12-04T10:00:00Z' }],
      agent_task_runs: [], action_intents: [],
    }, {}, single)
    const r = await agentsTick(f.db, { now: NOW, force: true })
    expect(r.started).toHaveLength(1)
    const run = f.inserts.find(i => i.table === 'agent_task_runs')!.value
    expect(run).toMatchObject({ tenant_id: 'T', agent_id: 'A', task_id: 't1', trigger: 'task.assigned', started_by: null })
    // Only open tasks nobody handed back.
    const taskQuery = f.queries.find(q => q.table === 'tasks' && q.f.some(x => x.startsWith('in:["status"')))!
    expect(taskQuery.f).toEqual(expect.arrayContaining(['eq:["needs_person",false]', 'in:["status",["todo","in_progress"]]']))
  })

  it(`tries at most ${MAX_TRIES_PER_TICK} tasks a tick`, async () => {
    const tasks = Array.from({ length: 9 }, (_, i) => ({ id: `t${i}`, tenant_id: 'T', assigned_agent_id: 'A', seat_id: null, due_date: null, created_at: `2026-12-04T0${i}:00:00Z` }))
    const f = tickDb({ tenants: [{ id: 'T' }], agents: [{ id: 'A' }], seats: [], tasks, agent_task_runs: [], action_intents: [] }, {}, { ...single, agents: null })
    await agentsTick(f.db, { now: NOW, force: true })
    expect(f.queries.filter(q => q.table === 'agents').length).toBe(1 + MAX_TRIES_PER_TICK)
  })

  it('a task whose last run was today waits', async () => {
    const f = tickDb({
      tenants: [{ id: 'T' }], agents: [{ id: 'A' }], seats: [],
      tasks: [{ id: 't1', tenant_id: 'T', assigned_agent_id: 'A', seat_id: null, due_date: null, created_at: '2026-12-04T10:00:00Z' }],
      agent_task_runs: [{ task_id: 't1', agent_id: 'A', status: 'finished', started_at: '2026-12-04T11:00:00Z', ended_at: '2026-12-04T11:01:00Z' }],
      action_intents: [],
    }, {}, single)
    expect((await agentsTick(f.db, { now: NOW, force: true })).started).toEqual([])
    expect(f.inserts).toEqual([])
  })
})

describe('agentsTick: answers to rate requests', () => {
  beforeEach(() => __resetAgentsTick())
  const base = {
    tenants: [{ id: 'T' }], agents: [{ id: 'A' }], seats: [],
    tasks: [{ id: 't1', tenant_id: 'T', assigned_agent_id: 'A', seat_id: null, due_date: null, created_at: '2026-12-04T10:00:00Z' }],
    agent_task_runs: [{ task_id: 't1', agent_id: 'A', status: 'finished', started_at: '2026-12-04T11:00:00Z', ended_at: '2026-12-04T11:01:00Z' }], action_intents: [],
  }
  it('an answer to its own request wakes it; one to another agent\'s does not', async () => {
    const f = tickDb({ ...base, rate_requests: [{ task_id: 't1', agent_id: 'A', last_reply_at: '2026-12-04T11:30:00Z' }] }, {}, single)
    expect((await agentsTick(f.db, { now: NOW, force: true })).started).toHaveLength(1)
    expect(f.inserts.find(i => i.table === 'agent_task_runs')!.value).toMatchObject({ trigger: 'supplier.replied' })
    const g = tickDb({ ...base, rate_requests: [{ task_id: 't1', agent_id: 'OTHER', last_reply_at: '2026-12-04T11:30:00Z' }] }, {}, single)
    expect((await agentsTick(g.db, { now: NOW, force: true })).started).toEqual([])
  })
})

describe('hand-back bell', () => {
  const started = { ok: true as const, runId: 'run-1', token: 'k', taskId: 't1', tenantId: 'T', companyName: 'T2E', agent: { id: 'A', name: 'Res agent', scopes: [], instructions: null } }
  const db = (seatBackup: string | null) => ({
    from: (table: string) => {
      const chain: Record<string, unknown> = {}
      Object.assign(chain, {
        select: () => chain, eq: () => chain,
        maybeSingle: async () => ({ data: table === 'tasks' ? { title: 'Book hotels for TE-1042', seat_id: 'S' } : { backup_member_id: seatBackup }, error: null }),
      })
      return chain
    },
  })

  it('the seat\'s backup person hears it', async () => {
    const deps = { notifyMember: vi.fn(async () => null), notifyTeam: vi.fn(async () => {}) }
    expect(await ringHandBack(db('M1'), started, 'No rate for the Cairo hotel.', deps)).toBe('backup')
    expect(deps.notifyMember).toHaveBeenCalledWith(expect.objectContaining({ team_member_id: 'M1', related_task_id: 't1', title: 'Res agent handed back: Book hotels for TE-1042' }))
    expect(deps.notifyTeam).not.toHaveBeenCalled()
  })

  it('with no backup, owners and admins hear it, once per run', async () => {
    const deps = { notifyMember: vi.fn(async () => null), notifyTeam: vi.fn(async () => {}) }
    expect(await ringHandBack(db(null), started, 'No rate.', deps)).toBe('team')
    expect(deps.notifyTeam).toHaveBeenCalledWith(expect.objectContaining({ tenant_id: 'T', roles: ['owner', 'admin'], dedupe_key: 'agent-handback:run-1', type: 'agent_handback' }))
  })

  it('long titles and reasons are cut for the bell', () => {
    const t = handBackText('X', 'a'.repeat(200), 'b'.repeat(500))
    expect(t.title.length).toBeLessThan(100)
    expect(t.message.length).toBeLessThanOrEqual(240)
  })
})

describe('seat backup person', () => {
  it('is a team member id or none', () => {
    expect(validateSeat({ backup_member_id: '00000000-0000-4000-8000-000000000001' }, false)).toEqual({ ok: true, value: { backup_member_id: '00000000-0000-4000-8000-000000000001' } })
    expect(validateSeat({ backup_member_id: null }, false)).toEqual({ ok: true, value: { backup_member_id: null } })
    expect(validateSeat({ backup_member_id: 'x' }, false).ok).toBe(false)
  })
  it('migration 493 keeps the backup inside the company', () => {
    const sql = readFileSync('supabase/migrations/493_seat_backup_person.sql', 'utf8')
    expect(sql).toMatch(/backup_member_id UUID REFERENCES public\.team_members\(id\) ON DELETE SET NULL/)
    expect(sql).toMatch(/m\.tenant_id = NEW\.tenant_id/)
  })
})
