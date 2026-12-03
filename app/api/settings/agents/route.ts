// Settings › Agents: list the company's AI agents, create one (its token is
// returned once). lib/agents/admin.ts; docs/integrations/PLAN.md Part B.
import { NextResponse } from 'next/server'
import { agentAdmin, notEnabled, bad, validateCreate, createAgent, AGENT_COLS, TOKEN_COLS, MAX_AGENTS_PER_COMPANY } from '@/lib/agents/admin'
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
  const byAgent = new Map<string, unknown[]>()
  for (const t of (tokens ?? []) as Array<{ agent_id: string }>) byAgent.set(t.agent_id, [...(byAgent.get(t.agent_id) ?? []), t])
  return NextResponse.json({
    success: true,
    data: { enabled: true, agents: ((agents ?? []) as Array<{ id: string }>).map(a => ({ ...a, tokens: byAgent.get(a.id) ?? [] })), ...catalogue },
  })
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
