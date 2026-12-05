// Settings › Agents: list the company's AI agents, create one (its token is
// returned once). lib/agents/admin.ts; docs/integrations/PLAN.md Part B.
import { NextResponse } from 'next/server'
import { agentAdmin, notEnabled, bad, validateCreate, createAgent, AGENT_COLS, TOKEN_COLS, MAX_AGENTS_PER_COMPANY, type AgentAdmin } from '@/lib/agents/admin'
import { windows } from '@/lib/agents/runtime/run'
import { AGENT_SCOPES, AGENT_PRESETS, GRANTABLE_SCOPES } from '@/lib/agents/scopes'

export const dynamic = 'force-dynamic'

export async function GET() {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  const catalogue = {
    scopes: GRANTABLE_SCOPES.map(s => ({ scope: s, label: AGENT_SCOPES[s].label, detail: AGENT_SCOPES[s].detail })),
    presets: Object.entries(AGENT_PRESETS).map(([key, p]) => ({ key, label: p.label, detail: p.detail, scopes: p.scopes })),
    max_agents: MAX_AGENTS_PER_COMPANY,
  }
  if (!ctx.enabled) return NextResponse.json({ success: true, data: { enabled: false, agents: [], ...catalogue } })

  const [{ data: agents, error }, { data: tokens }] = await Promise.all([
    ctx.db.from('agents').select(AGENT_COLS).eq('tenant_id', ctx.tenantId).order('created_at'),
    ctx.db.from('agent_tokens').select(TOKEN_COLS).eq('tenant_id', ctx.tenantId).is('run_id', null).order('created_at', { ascending: false }),
  ])
  if (error) return bad(error.message, 500)
  const runs = await runsSummary(ctx)
  const byAgent = new Map<string, unknown[]>()
  for (const t of (tokens ?? []) as Array<{ agent_id: string }>) byAgent.set(t.agent_id, [...(byAgent.get(t.agent_id) ?? []), t])
  return NextResponse.json({
    success: true,
    data: {
      enabled: true,
      agents: ((agents ?? []) as Array<{ id: string }>).map(a => ({ ...a, tokens: byAgent.get(a.id) ?? [], month: runs.perAgent[a.id] ?? { runs: 0, tokens: 0 } })),
      runs: { enabled: runs.enabled, token_cap: runs.cap, tokens_this_month: runs.used },
      ...catalogue,
    },
  })
}

/** Running agents in Autoura (RUNNING-AGENTS.md): the company switch, its cap and this month's use. */
async function runsSummary(ctx: AgentAdmin) {
  const [{ data: t }, { data: rows }] = await Promise.all([
    ctx.db.from('tenants').select('agent_runs_enabled, agent_run_token_cap').eq('id', ctx.tenantId).maybeSingle(),
    ctx.db.from('agent_task_runs').select('agent_id, input_tokens, output_tokens').eq('tenant_id', ctx.tenantId).gte('started_at', windows(new Date()).month),
  ])
  const perAgent: Record<string, { runs: number; tokens: number }> = {}
  let used = 0
  for (const r of (rows ?? []) as Array<{ agent_id: string; input_tokens: number; output_tokens: number }>) {
    const n = r.input_tokens + r.output_tokens
    used += n
    const a = (perAgent[r.agent_id] ??= { runs: 0, tokens: 0 })
    a.runs++
    a.tokens += n
  }
  return { enabled: Boolean(t?.agent_runs_enabled), cap: Number(t?.agent_run_token_cap ?? 0), used, perAgent }
}

/** The company's switch for agents Autoura runs: off stops every run at once. */
export async function PATCH(req: Request) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const body = (await req.json().catch(() => null)) as { runs_enabled?: unknown } | null
  if (typeof body?.runs_enabled !== 'boolean') return bad('runs_enabled is true or false.')
  const { error } = await ctx.db.from('tenants').update({ agent_runs_enabled: body.runs_enabled }).eq('id', ctx.tenantId)
  if (error) return bad(error.message, 500)
  return NextResponse.json({ success: true, data: { runs_enabled: body.runs_enabled } })
}

export async function POST(req: Request) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const v = validateCreate(await req.json().catch(() => null))
  if (!v.ok) return bad(v.error)
  const made = await createAgent(ctx, v.value)
  if ('error' in made) return bad(made.error, made.status)
  return NextResponse.json({ success: true, data: { agent: made.agent, token: made.token, token_row: made.tokenRow } }, { status: 201 })
}
