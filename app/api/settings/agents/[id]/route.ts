// Settings › Agents: suspend / resume / rename an agent, change its
// permissions (every live token, from its next call), or remove it.
import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { agentAdmin, notEnabled, bad, removeAgent, setAgentStatus, setAgentScopes } from '@/lib/agents/admin'

export const dynamic = 'force-dynamic'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  if (!ctx.enabled) return notEnabled()
  const { id } = await params
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return bad('Send a JSON object.')

  if (body.status !== undefined) {
    if (body.status !== 'active' && body.status !== 'suspended') return bad('status is active or suspended.')
    const r = await setAgentStatus(ctx, id, body.status)
    if ('error' in r) return bad(r.error, r.status)
  }
  let changed: { scopes: string[]; tokens: number } | null = null
  if (body.scopes !== undefined) {
    const r = await setAgentScopes(ctx, id, body.scopes, body.preset)
    if ('error' in r) return bad(r.error, r.status)
    changed = { scopes: r.scopes, tokens: r.tokens }
  }
  const patch: Record<string, unknown> = {}
  if (typeof body.name === 'string') {
    const name = body.name.trim()
    if (!name || name.length > 80) return bad(msg('Give the agent a name (up to 80 characters).'))
    patch.name = name
  }
  // Running in Autoura (migration 492, RUNNING-AGENTS.md).
  if (body.runs_in_autoura !== undefined) {
    if (typeof body.runs_in_autoura !== 'boolean') return bad('runs_in_autoura is true or false.')
    patch.runs_in_autoura = body.runs_in_autoura
  }
  if (body.instructions !== undefined) {
    if (body.instructions !== null && typeof body.instructions !== 'string') return bad('instructions is text.')
    const text = typeof body.instructions === 'string' ? body.instructions.trim() : ''
    if (text.length > 4000) return bad(msg('Instructions are up to 4,000 characters.'))
    patch.instructions = text || null
  }
  if (body.daily_run_limit !== undefined) {
    const n = Number(body.daily_run_limit)
    if (!Number.isInteger(n) || n < 1 || n > 200) return bad('daily_run_limit is a whole number from 1 to 200.')
    patch.daily_run_limit = n
  }
  if (body.description !== undefined) patch.description = typeof body.description === 'string' && body.description.trim() ? body.description.trim().slice(0, 300) : null
  if (Object.keys(patch).length) {
    const { data, error } = await ctx.db.from('agents').update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id).eq('tenant_id', ctx.tenantId).neq('status', 'removed').select('id').maybeSingle()
    if (error) return bad(error.message, 500)
    if (!data) return bad(msg('No such agent.'), 404)
  }
  return NextResponse.json({ success: true, data: changed ? { scopes: changed.scopes, tokens_updated: changed.tokens } : null })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await agentAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const r = await removeAgent(ctx, id)
  if ('error' in r) return bad(r.error, r.status)
  return NextResponse.json({ success: true })
}
