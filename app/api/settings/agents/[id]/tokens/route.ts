// Settings › Agents: make a new token for an agent (shown once).
import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { agentAdmin, notEnabled, bad, issueToken, MAX_LIVE_TOKENS_PER_AGENT, keyScopesAllowed } from '@/lib/agents/admin'
import { normaliseScopes } from '@/lib/agents/scopes'

export const dynamic = 'force-dynamic'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const { id } = await params
  const { data: agent } = await ctx.db.from('agents').select('id, scopes').eq('id', id).eq('tenant_id', ctx.tenantId).neq('status', 'removed').maybeSingle()
  if (!agent) return bad(msg('No such agent.'), 404)
  const body = (await req.json().catch(() => null)) as { scopes?: unknown } | null
  const scopes = normaliseScopes(body?.scopes)
  if (!scopes.ok) return bad(scopes.error)
  const tooMuch = keyScopesAllowed(agent.scopes, scopes.scopes)
  if (tooMuch) return bad(tooMuch, 409)
  if (!agent.scopes?.length) await ctx.db.from('agents').update({ scopes: scopes.scopes }).eq('id', id).eq('tenant_id', ctx.tenantId)
  const { count } = await ctx.db.from('agent_tokens').select('id', { count: 'exact', head: true })
    .eq('agent_id', id).eq('tenant_id', ctx.tenantId).is('run_id', null).is('revoked_at', null).gt('expires_at', new Date().toISOString())
  if ((count ?? 0) >= MAX_LIVE_TOKENS_PER_AGENT) return bad(`This agent already has ${MAX_LIVE_TOKENS_PER_AGENT} live tokens. Revoke one first.`, 409)
  const issued = await issueToken(ctx, id, scopes.scopes)
  if ('error' in issued) return bad(issued.error, 500)
  return NextResponse.json({ success: true, data: { token: issued.token, token_row: issued.row } }, { status: 201 })
}
