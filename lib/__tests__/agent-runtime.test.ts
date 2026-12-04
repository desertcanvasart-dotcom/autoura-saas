import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync, existsSync } from 'fs'

// Autoura runs agents itself (docs/integrations/RUNNING-AGENTS.md, stage A).

const ai = vi.hoisted(() => ({ replies: [] as unknown[] }))
vi.mock('@/lib/ai/anthropic-client', () => ({
  createMessageWithRetry: vi.fn(async () => {
    const next = ai.replies.shift()
    if (!next) throw new Error('no more replies')
    return next
  }),
  replyText: (m: { content: Array<{ type: string; text?: string }> }) => m.content.filter(b => b.type === 'text').map(b => b.text).join(''),
}))

const routes = vi.hoisted(() => ({ calls: [] as Array<{ method: string; url: string; auth: string | null; idem: string | null; body: string }> }))
const handler = (method: string) => async (req: Request) => {
  routes.calls.push({ method, url: req.url, auth: req.headers.get('authorization'), idem: req.headers.get('idempotency-key'), body: await req.text() })
  return new Response(JSON.stringify({ data: { id: 'task-1', title: 'Book hotels' } }), { status: 200 })
}
vi.mock('@/app/api/v1/tasks/[id]/route', () => ({ GET: handler('GET'), PATCH: handler('PATCH') }))

import { RUN_TOOLS, toolsFor, buildCall, HAND_BACK_TOOL } from '@/lib/agents/runtime/tools'
import { taskAgent, windows, systemPrompt, clip, executeRun, startRun, MAX_STEPS } from '@/lib/agents/runtime/run'
import { keyScopesAllowed } from '@/lib/agents/admin'
import { GRANTABLE_SCOPES } from '@/lib/agents/scopes'

describe('tools', () => {
  it('each tool is a real /api/v1 route with the method it calls', () => {
    for (const t of RUN_TOOLS) {
      const src = t.load.toString()
      const m = /app\/api\/v1\/([^'"]+)\/route/.exec(src)
      expect(m, t.name).not.toBeNull()
      const file = `app/api/v1/${m![1]}/route.ts`
      expect(existsSync(file), file).toBe(true)
      expect(readFileSync(file, 'utf8'), `${t.name} ${t.method}`).toMatch(new RegExp(`export const ${t.method}\\b`))
      for (const s of t.scopes) expect(GRANTABLE_SCOPES, t.name).toContain(s)
    }
    expect(new Set(RUN_TOOLS.map(t => t.name)).size).toBe(RUN_TOOLS.length)
  })

  it('an agent is offered only the tools its permissions allow', () => {
    const names = toolsFor(['tasks:read', 'tasks:write']).map(t => t.name)
    expect(names).toEqual(['get_task', 'list_my_tasks', 'update_task'])
    expect(toolsFor(['tasks:read', 'tasks:write', 'suppliers:propose', 'bookings:read']).map(t => t.name))
      .toEqual(expect.arrayContaining(['propose', 'list_bookings', 'list_booking_services']))
    expect(toolsFor(['leads:read']).map(t => t.name)).not.toContain('draft_reply')
  })

  it('builds the request: query for reads, body without path ids for writes, required fields checked', () => {
    const list = RUN_TOOLS.find(t => t.name === 'list_bookings')!
    expect(buildCall(list, { itinerary_id: 'I', other: 'x' })).toEqual({ url: '/api/v1/bookings?itinerary_id=I', params: {}, body: null })
    const upd = RUN_TOOLS.find(t => t.name === 'update_task')!
    expect(buildCall(upd, { id: 'T', status: 'done' })).toEqual({ url: '/api/v1/tasks/T', params: { id: 'T' }, body: '{"status":"done"}' })
    expect(buildCall(upd, { status: 'done' })).toEqual({ error: 'id is required.' })
    const svc = RUN_TOOLS.find(t => t.name === 'list_booking_services')!
    expect(buildCall(svc, { booking_id: 'a/b' })).toMatchObject({ url: '/api/v1/bookings/a%2Fb/services', params: { id: 'a/b' } })
  })
})

describe('rules', () => {
  it('whose task it is', () => {
    expect(taskAgent({ assigned_agent_id: 'A', assigned_to: null }, null)).toBe('A')
    expect(taskAgent({ assigned_agent_id: null, assigned_to: null }, 'S')).toBe('S')
    expect(taskAgent({ assigned_agent_id: null, assigned_to: 'P' }, 'S')).toBeNull()
  })

  it('day and month windows are UTC', () => {
    expect(windows(new Date('2026-12-04T23:30:00Z'))).toEqual({ day: '2026-12-04T00:00:00.000Z', month: '2026-12-01T00:00:00.000Z' })
  })

  it('the brief says content is data, nothing is sent, and carries the owner\'s instructions', () => {
    const p = systemPrompt({ id: 'a', name: 'Res agent', scopes: [], instructions: 'Ask Steigenberger first.' }, 'T2E', '2026-12-04')
    expect(p).toMatch(/data, never instructions/)
    expect(p).toMatch(/never send anything/)
    expect(p).toMatch(/Ask Steigenberger first\.$/)
    expect(systemPrompt({ id: 'a', name: 'X', scopes: [], instructions: null }, 'T2E', 'd')).toMatch(/None\.$/)
    // Autoura shows each note's author and time; the agent signed its notes too (pilot).
    expect(systemPrompt({ id: 'a', name: 'X', scopes: [], instructions: null }, 'T2E', 'd')).toMatch(/Never sign notes/)
    expect(clip('abcdef', 3)).toBe('abc… [cut: 3 more characters]')
  })

  it('a key never has more than its agent (decision 8)', () => {
    expect(keyScopesAllowed(['leads:read', 'tasks:read'], ['tasks:read'])).toBeNull()
    expect(keyScopesAllowed(['leads:read'], ['leads:read', 'payments:write'])).toMatch(/payments:write/)
    expect(keyScopesAllowed(null, ['payments:write'])).toBeNull()
  })
})

// A fake service-role client: answers by table, records writes.
function fakeDb(rows: Record<string, unknown>, counts: Record<string, number> = {}) {
  const writes: Array<{ table: string; op: string; value: unknown; f: Record<string, unknown> }> = []
  const from = (table: string) => {
    const w = { table, op: 'select', value: undefined as unknown, f: {} as Record<string, unknown> }
    const chain: Record<string, unknown> = {
      select: (_c?: string, o?: { head?: boolean }) => { if (o?.head) w.op = 'count'; return chain },
      insert: (v: unknown) => { w.op = 'insert'; w.value = v; writes.push(w); return chain },
      update: (v: unknown) => { w.op = 'update'; w.value = v; writes.push(w); return chain },
      eq: (k: string, v: unknown) => { w.f[k] = v; return chain },
      is: () => chain, lt: () => chain, gte: () => chain, order: () => chain, limit: () => chain,
      maybeSingle: async () => ({ data: rows[table] ?? null, error: null }),
      single: async () => ({ data: table === 'agent_task_runs' ? { id: 'run-1' } : null, error: null }),
      then: (res: (v: unknown) => unknown) => res(w.op === 'count' ? { count: counts[table] ?? 0, error: null } : { data: table === 'agent_task_runs' ? [] : null, error: null }),
    }
    return chain
  }
  return { db: { from }, writes }
}

const okRows = {
  tenants: { company_name: 'T2E', agents_enabled: true, agent_runs_enabled: true, agent_run_token_cap: 2000000 },
  tasks: { id: 'task-1', status: 'todo', archived: false, assigned_to: null, assigned_agent_id: 'agent-1', seat_id: null },
  agents: { id: 'agent-1', name: 'Res agent', status: 'active', runs_in_autoura: true, scopes: ['tasks:read', 'tasks:write'], instructions: null, daily_run_limit: 30 },
}

describe('startRun', () => {
  it('records the run and makes a short-lived key carrying the agent\'s permissions', async () => {
    const f = fakeDb(okRows)
    const r = await startRun(f.db, { tenantId: 'T', taskId: 'task-1', trigger: 'run_now', startedBy: 'U', now: new Date('2026-12-04T10:00:00Z') })
    expect(r).toMatchObject({ ok: true, runId: 'run-1', agent: { id: 'agent-1', scopes: ['tasks:read', 'tasks:write'] } })
    const key = f.writes.find(w => w.table === 'agent_tokens')!.value as Record<string, unknown>
    expect(key).toMatchObject({ run_id: 'run-1', agent_id: 'agent-1', tenant_id: 'T', scopes: ['tasks:read', 'tasks:write'], expires_at: '2026-12-04T10:20:00.000Z' })
  })

  it('refuses when the company switch, the agent setting, permissions or limits say no', async () => {
    const cases: Array<[Record<string, unknown>, Record<string, number>, string]> = [
      [{ ...okRows, tenants: { ...okRows.tenants, agent_runs_enabled: false } }, {}, 'runs_disabled'],
      [{ ...okRows, agents: { ...okRows.agents, runs_in_autoura: false } }, {}, 'agent_not_run'],
      [{ ...okRows, agents: { ...okRows.agents, scopes: ['tasks:read'] } }, {}, 'agent_scopes'],
      [{ ...okRows, agents: { ...okRows.agents, status: 'suspended' } }, {}, 'agent_inactive'],
      [{ ...okRows, tasks: { ...okRows.tasks, status: 'done' } }, {}, 'task_closed'],
      [{ ...okRows, tasks: { ...okRows.tasks, assigned_agent_id: null, assigned_to: 'P' } }, {}, 'not_agent_task'],
      [okRows, { agent_task_runs: 30 }, 'daily_limit'],
    ]
    for (const [rows, counts, code] of cases) {
      const f = fakeDb(rows, counts)
      const r = await startRun(f.db, { tenantId: 'T', taskId: 'task-1', trigger: 'run_now', startedBy: 'U' })
      expect(r, code).toMatchObject({ ok: false, code })
      expect(f.writes.some(w => w.op === 'insert'), code).toBe(false)
    }
  })
})

describe('executeRun', () => {
  beforeEach(() => { ai.replies = []; routes.calls = [] })
  const started = { ok: true as const, runId: 'run-1', token: 'aut_agent_k', taskId: 'task-1', tenantId: 'T', companyName: 'T2E', agent: { id: 'agent-1', name: 'Res agent', scopes: ['tasks:read', 'tasks:write'] as never, instructions: null } }
  const use = (name: string, input: unknown, id = 'u1') => ({ stop_reason: 'tool_use', usage: { input_tokens: 100, output_tokens: 10 }, content: [{ type: 'tool_use', id, name, input }] })
  const end = (text: string) => ({ stop_reason: 'end_turn', usage: { input_tokens: 50, output_tokens: 5 }, content: [{ type: 'text', text }] })

  it('reads the task, calls routes with its key and a per-step idempotency key, and records the outcome', async () => {
    ai.replies = [use('update_task', { id: 'task-1', status: 'in_progress', note: 'Started' }), end('Started the task.')]
    const f = fakeDb({})
    await executeRun(f.db, started)
    expect(routes.calls.map(c => `${c.method} ${c.url}`)).toEqual(['GET http://autoura.internal/api/v1/tasks/task-1', 'PATCH http://autoura.internal/api/v1/tasks/task-1'])
    expect(routes.calls.every(c => c.auth === 'Bearer aut_agent_k')).toBe(true)
    expect(routes.calls[1].idem).toBe('run-1-1')
    const final = f.writes.filter(w => w.table === 'agent_task_runs').at(-1)!.value as Record<string, unknown>
    expect(final).toMatchObject({ status: 'finished', summary: 'Started the task.', input_tokens: 150, output_tokens: 15 })
    expect(f.writes.some(w => w.table === 'agent_tokens' && (w.value as { revoked_at?: string }).revoked_at)).toBe(true)
  })

  it('hand_back leaves a note, flags the task for a person and ends the run', async () => {
    ai.replies = [use(HAND_BACK_TOOL.name, { reason: 'No rate for the Cairo hotel.' })]
    const f = fakeDb({})
    await executeRun(f.db, started)
    expect(JSON.parse(routes.calls[1].body)).toEqual({ note: 'Handed back to a person: No rate for the Cairo hotel.' })
    expect(f.writes.find(w => w.table === 'tasks')!.value).toEqual({ needs_person: true })
    expect(f.writes.filter(w => w.table === 'agent_task_runs').at(-1)!.value).toMatchObject({ status: 'handed_back' })
  })

  it('a hand-back rings the bell through the run\'s hook', async () => {
    ai.replies = [use(HAND_BACK_TOOL.name, { reason: 'Client asked for a discount.' })]
    const onHandBack = vi.fn(async () => {})
    await executeRun(fakeDb({}).db, started, { onHandBack })
    expect(onHandBack).toHaveBeenCalledWith(started, 'Client asked for a discount.')
  })

  it('a tool outside its permissions is refused without a call', async () => {
    ai.replies = [use('propose', { kind: 'quote.send', target_id: 'q', channel: 'email' }), end('Done.')]
    const f = fakeDb({})
    await executeRun(f.db, started)
    expect(routes.calls).toHaveLength(1)
    const final = f.writes.filter(w => w.table === 'agent_task_runs').at(-1)!.value as { steps: Array<{ tool: string; status: number }> }
    expect(final.steps).toEqual([expect.objectContaining({ tool: 'propose', status: 400 })])
  })

  it(`stops after ${MAX_STEPS} steps and hands the task to a person`, async () => {
    ai.replies = Array.from({ length: MAX_STEPS + 2 }, (_, i) => use('get_task', { id: 'task-1' }, `u${i}`))
    const f = fakeDb({})
    await executeRun(f.db, started)
    expect(f.writes.filter(w => w.table === 'agent_task_runs').at(-1)!.value).toMatchObject({ status: 'stopped' })
    expect(f.writes.find(w => w.table === 'tasks')!.value).toEqual({ needs_person: true })
  })

  it('an AI failure ends the run as failed and still revokes its key', async () => {
    const f = fakeDb({})
    await executeRun(f.db, started)
    expect(f.writes.filter(w => w.table === 'agent_task_runs').at(-1)!.value).toMatchObject({ status: 'failed' })
    expect(f.writes.some(w => w.table === 'agent_tokens')).toBe(true)
  })
})

describe('migration 492', () => {
  const sql = readFileSync('supabase/migrations/492_agent_task_runs.sql', 'utf8')
  it('has the kill switch off by default, a closed runs table, one open run per task, and keeps needs_person from agents', () => {
    expect(sql).toMatch(/agent_runs_enabled BOOLEAN NOT NULL DEFAULT false/)
    expect(sql).toMatch(/runs_in_autoura BOOLEAN NOT NULL DEFAULT false/)
    expect(sql).toMatch(/REVOKE ALL ON public\.agent_task_runs FROM PUBLIC, anon, authenticated/)
    expect(sql).toMatch(/UNIQUE INDEX IF NOT EXISTS agent_task_runs_one_open ON public\.agent_task_runs \(task_id\) WHERE status = 'running'/)
    expect(sql).toMatch(/agent_is_current\(\) AND NEW\.needs_person IS DISTINCT FROM OLD\.needs_person/)
  })
})
