// ============================================
// Settings › Agents — what an admin may do with agent seats
// ============================================
// Owner/admin only. The agent tables are closed to the browser (479), so these
// routes use the service role and ALWAYS filter by the caller's own company.
// A token leaves the server exactly once, in the answer that made it.
//
// An agent seat is three things made together and removed together:
//   * an auth user — no password, banned from signing in, app_metadata.kind =
//     'agent' (so the signup trigger doesn't make it a company of its own);
//   * a tenant_members row with role 'agent' (what row-level security reads);
//   * an agents row (name, status), plus its tokens.

import { NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { newAgentToken } from './tokens'
import { normaliseScopes, AGENT_PRESETS, type AgentScope } from './scopes'

/** D7 (2026-12-01): two agent seats per company, free, outside the people seats. */
export const MAX_AGENTS_PER_COMPANY = 2
/** Live (unrevoked, unexpired) tokens per agent: enough to rotate with overlap. */
export const MAX_LIVE_TOKENS_PER_AGENT = 3

export const AGENT_COLS = 'id, name, description, preset, status, created_at, updated_at'
export const TOKEN_COLS = 'id, agent_id, prefix, scopes, expires_at, last_used_at, revoked_at, created_at'

type Db = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  auth: { admin: any }
}

export type AgentAdmin = { tenantId: string; userId: string; db: Db; enabled: boolean }

export async function agentAdmin(): Promise<AgentAdmin | NextResponse> {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'admin')
  if (denied) return denied
  const db = createAdminClient() as never as Db
  const { data } = await db.from('tenants').select('agents_enabled').eq('id', auth.tenant_id).maybeSingle()
  return { tenantId: auth.tenant_id, userId: auth.user.id, db, enabled: Boolean(data?.agents_enabled) }
}

export function notEnabled(): NextResponse {
  return NextResponse.json(
    { success: false, error: 'AI agents are not switched on for your company yet. Ask your Autoura administrator.' },
    { status: 403 },
  )
}

export function bad(error: string, status = 400): NextResponse {
  return NextResponse.json({ success: false, error }, { status })
}

export type CreateInput = { name: string; description: string | null; preset: string | null; scopes: AgentScope[] }

export function validateCreate(body: unknown): { ok: true; value: CreateInput } | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null) return { ok: false, error: 'Send a JSON object.' }
  const b = body as Record<string, unknown>
  const name = typeof b.name === 'string' ? b.name.trim() : ''
  if (!name || name.length > 80) return { ok: false, error: 'Give the agent a name (up to 80 characters).' }
  const description = typeof b.description === 'string' && b.description.trim() ? b.description.trim().slice(0, 300) : null
  const preset = typeof b.preset === 'string' && b.preset in AGENT_PRESETS ? b.preset : null
  const scopes = normaliseScopes(b.scopes ?? (preset ? AGENT_PRESETS[preset as keyof typeof AGENT_PRESETS].scopes : undefined))
  if (!scopes.ok) return scopes
  return { ok: true, value: { name, description, preset, scopes: scopes.scopes } }
}

/** Make a token row for an agent; returns the one-time token text. */
export async function issueToken(ctx: AgentAdmin, agentId: string, scopes: AgentScope[]): Promise<{ token: string; row: unknown } | { error: string }> {
  const t = newAgentToken()
  const { data, error } = await ctx.db.from('agent_tokens').insert({
    tenant_id: ctx.tenantId, agent_id: agentId, prefix: t.prefix, token_hash: t.hash, scopes,
    expires_at: t.expiresAt.toISOString(), created_by: ctx.userId,
  }).select(TOKEN_COLS).single()
  if (error) return { error: error.message }
  return { token: t.token, row: data }
}

/** Create the auth user, membership, agent row and first token — or none of them. */
export async function createAgent(ctx: AgentAdmin, input: CreateInput): Promise<{ agent: unknown; token: string; tokenRow: unknown } | { error: string; status: number }> {
  const { count } = await ctx.db.from('agents').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenantId)
  if ((count ?? 0) >= MAX_AGENTS_PER_COMPANY) {
    return { error: `Your company already has ${MAX_AGENTS_PER_COMPANY} AI agents, the most allowed for now. Remove one first.`, status: 409 }
  }

  const { data: created, error: userErr } = await ctx.db.auth.admin.createUser({
    // Never mailed: the address only satisfies auth's "every user has an email".
    email: `agent-${crypto.randomUUID()}@agents.getautoura.net`,
    email_confirm: true,
    app_metadata: { kind: 'agent', tenant_id: ctx.tenantId },
    user_metadata: { full_name: input.name },
    ban_duration: '876000h', // ~100 years: no sign-in, ever; /api/v1 doesn't use auth sessions
  })
  const agentId: string | undefined = created?.user?.id
  if (userErr || !agentId) return { error: `Could not create the agent's identity: ${userErr?.message ?? 'no user returned'}`, status: 500 }

  const undo = async () => {
    await ctx.db.from('agents').delete().eq('id', agentId)
    await ctx.db.auth.admin.deleteUser(agentId).catch(() => {})
  }

  const { error: memberErr } = await ctx.db.from('tenant_members').insert({
    tenant_id: ctx.tenantId, user_id: agentId, role: 'agent', status: 'active', invited_by: ctx.userId, joined_at: new Date().toISOString(),
  })
  if (memberErr) { await undo(); return { error: memberErr.message, status: 500 } }

  const { data: agent, error: agentErr } = await ctx.db.from('agents').insert({
    id: agentId, tenant_id: ctx.tenantId, name: input.name, description: input.description, preset: input.preset, created_by: ctx.userId,
  }).select(AGENT_COLS).single()
  if (agentErr) { await undo(); return { error: agentErr.message, status: 500 } }

  const issued = await issueToken(ctx, agentId, input.scopes)
  if ('error' in issued) { await undo(); return { error: issued.error, status: 500 } }
  return { agent, token: issued.token, tokenRow: issued.row }
}

/** Revoke every token, then remove the membership, the agent and its auth user. */
export async function removeAgent(ctx: AgentAdmin, agentId: string): Promise<{ ok: true } | { error: string; status: number }> {
  const { data: agent } = await ctx.db.from('agents').select('id').eq('id', agentId).eq('tenant_id', ctx.tenantId).maybeSingle()
  if (!agent) return { error: 'No such agent.', status: 404 }
  const now = new Date().toISOString()
  await ctx.db.from('agent_tokens').update({ revoked_at: now }).eq('agent_id', agentId).eq('tenant_id', ctx.tenantId).is('revoked_at', null)
  await ctx.db.from('tenant_members').delete().eq('user_id', agentId).eq('tenant_id', ctx.tenantId).eq('role', 'agent')
  const { error } = await ctx.db.from('agents').delete().eq('id', agentId).eq('tenant_id', ctx.tenantId)
  if (error) return { error: error.message, status: 500 }
  await ctx.db.auth.admin.deleteUser(agentId).catch(() => {})
  return { ok: true }
}

/** Suspend or resume: the agent row and its membership move together. */
export async function setAgentStatus(ctx: AgentAdmin, agentId: string, status: 'active' | 'suspended'): Promise<{ ok: true } | { error: string; status: number }> {
  const { data, error } = await ctx.db.from('agents').update({ status, updated_at: new Date().toISOString() })
    .eq('id', agentId).eq('tenant_id', ctx.tenantId).select('id').maybeSingle()
  if (error) return { error: error.message, status: 500 }
  if (!data) return { error: 'No such agent.', status: 404 }
  await ctx.db.from('tenant_members').update({ status }).eq('user_id', agentId).eq('tenant_id', ctx.tenantId).eq('role', 'agent')
  return { ok: true }
}
