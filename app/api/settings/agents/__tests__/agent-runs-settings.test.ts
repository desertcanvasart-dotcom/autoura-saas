import { describe, it, expect, vi, beforeEach } from 'vitest'

// Stage C (docs/integrations/RUNNING-AGENTS.md): the company switch, this
// month's AI use, and an agent's runs, on Settings › AI agents.

const state = vi.hoisted(() => ({ writes: [] as Array<{ table: string; value: unknown; f: Record<string, unknown> }>, rows: {} as Record<string, unknown[]>, single: {} as Record<string, unknown> }))

function db() {
  const from = (table: string) => {
    const w = { table, value: undefined as unknown, f: {} as Record<string, unknown> }
    let op = 'select'
    const chain: Record<string, unknown> = {}
    Object.assign(chain, {
      select: () => chain, order: () => chain, limit: () => chain, gte: () => chain, is: () => chain, neq: () => chain,
      in: (k: string, v: unknown) => { w.f[`${k} in`] = v; return chain },
      eq: (k: string, v: unknown) => { w.f[k] = v; return chain },
      update: (v: unknown) => { op = 'update'; w.value = v; state.writes.push(w); return chain },
      maybeSingle: async () => ({ data: state.single[table] ?? null, error: null }),
      then: (res: (v: unknown) => unknown) => res({ data: op === 'select' ? state.rows[table] ?? [] : null, error: null }),
    })
    return chain
  }
  return { from, auth: { admin: {} } }
}

vi.mock('@/lib/agents/admin', async orig => {
  const real = await orig<typeof import('@/lib/agents/admin')>()
  return { ...real, agentAdmin: vi.fn(async () => ({ tenantId: 'T', userId: 'U', enabled: true, db: db() })) }
})

import { GET, PATCH } from '../route'
import { GET as RUNS } from '../[id]/runs/route'

beforeEach(() => { state.writes = []; state.rows = {}; state.single = {} })

describe('company switch', () => {
  it('only true or false, and only for the caller\'s company', async () => {
    const bad = await PATCH(new Request('http://x', { method: 'PATCH', body: JSON.stringify({ runs_enabled: 'yes' }) }))
    expect(bad.status).toBe(400)
    expect(state.writes).toEqual([])
    const ok = await PATCH(new Request('http://x', { method: 'PATCH', body: JSON.stringify({ runs_enabled: false }) }))
    expect(ok.status).toBe(200)
    expect(state.writes).toEqual([{ table: 'tenants', value: { agent_runs_enabled: false }, f: { id: 'T' } }])
  })
})

describe('list', () => {
  it('adds the switch, the allowance and this month\'s use, per agent and in all', async () => {
    state.single.tenants = { agent_runs_enabled: true, agent_run_token_cap: 2000000 }
    state.rows.agents = [{ id: 'A' }, { id: 'B' }]
    state.rows.agent_task_runs = [
      { agent_id: 'A', input_tokens: 1000, output_tokens: 100 },
      { agent_id: 'A', input_tokens: 500, output_tokens: 50 },
    ]
    const json = await (await GET()).json()
    expect(json.data.runs).toEqual({ enabled: true, token_cap: 2000000, tokens_this_month: 1650 })
    expect(json.data.agents.map((a: { month: unknown }) => a.month)).toEqual([{ runs: 2, tokens: 1650 }, { runs: 0, tokens: 0 }])
  })
})

describe('an agent\'s runs', () => {
  it('come with their task titles, from the caller\'s company only', async () => {
    state.rows.agent_task_runs = [{ id: 'r1', task_id: 't1', steps: [] }, { id: 'r2', task_id: null, steps: [] }]
    state.rows.tasks = [{ id: 't1', title: 'Book hotels' }]
    const json = await (await RUNS(new Request('http://x'), { params: Promise.resolve({ id: 'A' }) })).json()
    expect(json.data.runs.map((r: { task_title: string | null }) => r.task_title)).toEqual(['Book hotels', null])
  })
})
