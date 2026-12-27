// ============================================
// What each company's AI work costs (migration 559)
// ============================================
// The platform's own keys pay for every company, and nothing said for whom.
// billTo names the company and the kind of work; every call made inside it,
// however deep, is added to that company's day (ai_usage_days). A call outside
// any billTo is not recorded. Recording never slows or breaks the work.

import { AsyncLocalStorage } from 'node:async_hooks'
import { MODEL_PRICES } from './models'

interface Bill { tenantId: string; kind: string }
const current = new AsyncLocalStorage<Bill>()

/** Runs `work`; the AI calls in it are the company's, under `kind` (shown to the platform team as it is). */
export function billTo<T>(tenantId: string | null | undefined, kind: string, work: () => T): T {
  return tenantId ? current.run({ tenantId, kind }, work) : work()
}

export interface TokenUse {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

/** USD from list prices; 0 for a model without one. Cache writes cost 1.25 of input, reads a tenth. */
export function costOf(model: string, use: TokenUse): number {
  const price = MODEL_PRICES[model]
  if (!price) return 0
  const input = use.input_tokens + (use.cache_creation_input_tokens ?? 0) * 1.25 + (use.cache_read_input_tokens ?? 0) * 0.1
  return (input * price.input + use.output_tokens * price.output) / 1_000_000
}

export function recordAiUsage(model: string, use: TokenUse | null | undefined): void {
  const bill = current.getStore()
  if (!bill || !use) return
  void save(bill, model, use).catch(e => console.error('AI usage not recorded:', e instanceof Error ? e.message : e))
}

async function save(bill: Bill, model: string, use: TokenUse): Promise<void> {
  const { createAdminClient } = await import('@/lib/supabase-server')
  const { error } = await createAdminClient().rpc('add_ai_usage', {
    p_tenant_id: bill.tenantId, p_kind: bill.kind, p_model: model,
    p_input: use.input_tokens + (use.cache_creation_input_tokens ?? 0) + (use.cache_read_input_tokens ?? 0),
    p_output: use.output_tokens, p_cost: costOf(model, use),
  })
  if (error) throw new Error(error.message)
}

export interface AiCost { total: number; kinds: Array<{ kind: string; calls: number; cost: number }> }

/** A company's AI cost over the last days, dearest first; null when it could not be read. */
export async function aiCostOf(admin: { from: (t: 'ai_usage_days') => any }, tenantId: string, days: number, now = new Date()): Promise<AiCost | null> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const since = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10)
  const { data, error } = await admin.from('ai_usage_days').select('kind, calls, cost_usd').eq('tenant_id', tenantId).gte('day', since)
  if (error) return null
  const kinds = new Map<string, { kind: string; calls: number; cost: number }>()
  for (const r of data as Array<{ kind: string; calls: number; cost_usd: number | string }>) {
    const k = kinds.get(r.kind) ?? { kind: r.kind, calls: 0, cost: 0 }
    kinds.set(r.kind, { ...k, calls: k.calls + r.calls, cost: k.cost + Number(r.cost_usd) })
  }
  const list = [...kinds.values()].sort((a, b) => b.cost - a.cost)
  return { total: list.reduce((n, k) => n + k.cost, 0), kinds: list }
}
