import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

const rpc = vi.fn(async (_f: string, _a: Record<string, unknown>) => ({ error: null as { message: string } | null }))
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => ({ rpc }) }))
import { aiCostOf, billTo, costOf, recordAiUsage } from '@/lib/ai/usage'
import * as models from '@/lib/ai/models'

beforeEach(() => rpc.mockClear())

describe('AI cost per company', () => {
  it('list prices, with the cache at its own', () => {
    expect(costOf('claude-sonnet-5', { input_tokens: 1e6, output_tokens: 1e5 })).toBeCloseTo(3)
    expect(costOf('claude-sonnet-5', { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 1e6, cache_creation_input_tokens: 1e6 })).toBeCloseTo(2.7)
    expect(costOf('never-heard-of', { input_tokens: 1e6, output_tokens: 1 })).toBe(0)
  })
  it('the models in use have a price', () => {
    for (const m of [models.CLAUDE_MODEL, models.AGENT_RUN_DEFAULT_MODEL]) expect(models.MODEL_PRICES[m], m).toBeDefined()
  })
  it('a call deep inside is on the company\'s bill, two companies at once stay apart, and none outside', async () => {
    const work = async () => { await new Promise(r => setTimeout(r, 1)); recordAiUsage('claude-sonnet-5', { input_tokens: 10, output_tokens: 1 }) }
    await Promise.all([billTo('a', 'Polish', work), billTo('b', 'Agent runs', work), work()])
    await vi.waitFor(() => expect(rpc).toHaveBeenCalledTimes(2))
    expect(rpc.mock.calls.map(c => [c[1].p_tenant_id, c[1].p_kind]).sort()).toEqual([['a', 'Polish'], ['b', 'Agent runs']])
  })
  it('a record that fails breaks nothing', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    rpc.mockResolvedValueOnce({ error: { message: 'no' } })
    billTo('a', 'Polish', () => recordAiUsage('claude-sonnet-5', { input_tokens: 1, output_tokens: 1 }))
    await vi.waitFor(() => expect(quiet).toHaveBeenCalled())
    quiet.mockRestore()
  })
  it('is shown per kind, dearest first', async () => {
    const q: Record<string, unknown> = { gte: async () => ({ data: [{ kind: 'A', calls: 1, cost_usd: '0.5' }, { kind: 'B', calls: 2, cost_usd: 2 }, { kind: 'A', calls: 1, cost_usd: 0.25 }], error: null }) }
    q.select = () => q; q.eq = () => q
    expect(await aiCostOf({ from: () => q }, 't', 30)).toEqual({ total: 2.75, kinds: [{ kind: 'B', calls: 2, cost: 2 }, { kind: 'A', calls: 2, cost: 0.75 }] })
  })
  it('every place that calls Claude names a company, there or where it is called from', () => {
    const files = execSync(`grep -rl "createMessageWithRetry(" lib app --include='*.ts' | grep -v __tests__`, { encoding: 'utf8' }).trim().split('\n')
    const without = files.filter(f => !readFileSync(f, 'utf8').includes('billTo(')).sort()
    // The client itself, and the one whose caller names it (lib/email/create-leads).
    expect(without).toEqual(['lib/ai/anthropic-client.ts', 'lib/email/email-leads.ts'])
  })
})
