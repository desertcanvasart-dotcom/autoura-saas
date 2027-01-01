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

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { newAgentToken } from './tokens'
import { normaliseScopes, AGENT_PRESETS, type AgentScope } from './scopes'

/** D7 (2026-12-01): two agent seats per company, free, outside the people seats. */
export const MAX_AGENTS_PER_COMPANY = 2
/** Live (unrevoked, unexpired) tokens per agent: enough to rotate with overlap. */
export const MAX_LIVE_TOKENS_PER_AGENT = 3

export const AGENT_COLS = 'id, name, description, preset, status, created_at, updated_at, removed_at, runs_in_autoura, scopes, instructions, daily_run_limit'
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
    { success: false, error: msg('AI agents are not switched on for your company yet. Ask your Autoura administrator.') },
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
  if (!name || name.length > 80) return { ok: false, error: msg('Give the agent a name (up to 80 characters).') }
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
  // A removed agent stays listed with its activity (483) but no longer holds a seat.
  const { count } = await ctx.db.from('agents').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenantId).neq('status', 'removed')
  if ((count ?? 0) >= MAX_AGENTS_PER_COMPANY) {
    return { error: `Your company already has ${MAX_AGENTS_PER_COMPANY} AI agents, the most allowed for now. Remove one first.`, status: 409 }
  }

  const email = agentEmail()
  const { data: created, error: userErr } = await ctx.db.auth.admin.createUser({
    // Never mailed: the address only satisfies auth's "every user has an email",
    // and it is how the signup trigger knows this is an agent (migration 480).
    email,
    email_confirm: true,
    app_metadata: { kind: 'agent', tenant_id: ctx.tenantId },
    user_metadata: { full_name: input.name, kind: 'agent' },
    ban_duration: '876000h', // ~100 years: no sign-in, ever; /api/v1 doesn't use auth sessions
  })
  const agentId: string | undefined = created?.user?.id
  if (userErr || !agentId) return { error: `Could not create the agent's identity: ${userErr?.message ?? 'no user returned'}`, status: 500 }

  const undo = async () => {
    await ctx.db.from('agents').delete().eq('id', agentId)
    await ctx.db.auth.admin.deleteUser(agentId).catch(() => {})
  }

  // Belt and braces for 480: if the signup trigger still made this user a
  // company of its own, remove that company (it can only be the one carrying
  // this agent's own address) before going on. Otherwise the database would
  // treat the agent as working in that empty company.
  const stray = await removeStrayCompany(ctx.db, agentId, email)
  if (stray.error) { await undo(); return { error: stray.error, status: 500 } }

  const { error: memberErr } = await ctx.db.from('tenant_members').insert({
    tenant_id: ctx.tenantId, user_id: agentId, role: 'agent', status: 'active', invited_by: ctx.userId, joined_at: new Date().toISOString(),
  })
  if (memberErr) { await undo(); return { error: memberErr.message, status: 500 } }

  const { data: agent, error: agentErr } = await ctx.db.from('agents').insert({
    id: agentId, tenant_id: ctx.tenantId, name: input.name, description: input.description, preset: input.preset, scopes: input.scopes, created_by: ctx.userId,
  }).select(AGENT_COLS).single()
  if (agentErr) { await undo(); return { error: agentErr.message, status: 500 } }

  const issued = await issueToken(ctx, agentId, input.scopes)
  if ('error' in issued) { await undo(); return { error: issued.error, status: 500 } }
  return { agent, token: issued.token, tokenRow: issued.row }
}

export const AGENT_EMAIL_DOMAIN = 'agents.getautoura.net'

/** agent-<uuid>@agents.getautoura.net — the shape the signup trigger checks (480). */
export function agentEmail(): string {
  return `agent-${crypto.randomUUID()}@${AGENT_EMAIL_DOMAIN}`
}

/**
 * Remove a company the signup trigger made for this agent user, if any. Only a
 * company whose contact address is the agent's own minted address is removed:
 * nothing else can carry it. Returns how many were removed.
 */
export async function removeStrayCompany(db: Db, agentId: string, email: string): Promise<{ removed: number; error?: string }> {
  const { data: members, error } = await db.from('tenant_members').select('tenant_id').eq('user_id', agentId)
  if (error) return { removed: 0, error: error.message }
  if (!members?.length) return { removed: 0 }
  const ids = (members as Array<{ tenant_id: string }>).map(m => m.tenant_id)
  const { data: strays } = await db.from('tenants').select('id').in('id', ids).eq('contact_email', email)
  const strayIds = ((strays ?? []) as Array<{ id: string }>).map(t => t.id)
  if (strayIds.length !== ids.length) {
    return { removed: 0, error: msg('The new agent user already belongs to a company it should not. Nothing was created.') }
  }
  for (const id of strayIds) {
    const { error: delErr } = await db.from('tenants').delete().eq('id', id).eq('contact_email', email)
    if (delErr) return { removed: 0, error: `Could not remove the stray company the signup step made: ${delErr.message}` }
  }
  await db.from('user_profiles').delete().eq('id', agentId)
  console.warn(`[agents] removed ${strayIds.length} stray company made by the signup trigger for agent ${agentId}`)
  return { removed: strayIds.length }
}

/**
 * Revoke every token, remove the membership and the agent's login, and mark
 * the agent removed. The row stays (migration 483) so Settings can still show
 * what it did; agent_authenticate refuses it, and agent_prune_activity drops
 * it once its activity has aged out.
 */
export async function removeAgent(ctx: AgentAdmin, agentId: string): Promise<{ ok: true } | { error: string; status: number }> {
  const { data: agent } = await ctx.db.from('agents').select('id').eq('id', agentId).eq('tenant_id', ctx.tenantId).neq('status', 'removed').maybeSingle()
  if (!agent) return { error: msg('No such agent.'), status: 404 }
  const now = new Date().toISOString()
  await ctx.db.from('agent_tokens').update({ revoked_at: now }).eq('agent_id', agentId).eq('tenant_id', ctx.tenantId).is('revoked_at', null)
  await ctx.db.from('tenant_members').delete().eq('user_id', agentId).eq('tenant_id', ctx.tenantId).eq('role', 'agent')
  // An agent made before migration 494 also got a staff row; switch it off so
  // the removed agent stops showing up as a person.
  await ctx.db.from('team_members').update({ is_active: false }).eq('user_id', agentId).eq('tenant_id', ctx.tenantId)
  const { error } = await ctx.db.from('agents').update({ status: 'removed', removed_at: now, removed_by: ctx.userId, updated_at: now })
    .eq('id', agentId).eq('tenant_id', ctx.tenantId)
  if (error) return { error: error.message, status: 500 }
  await ctx.db.auth.admin.deleteUser(agentId).catch(() => {})
  return { ok: true }
}

/**
 * Change an agent's permissions without removing it. They live on the agent
 * (agents.scopes, migration 492: what Autoura's runs use) and on each token,
 * so this saves them on the agent and rewrites every LIVE token (not revoked,
 * not expired); agent_authenticate reads them on every call, so the change
 * holds from the agent's next call. Revoked and expired tokens keep the
 * scopes they had: they are history. The ready-made set is kept only while
 * the scopes still match it exactly.
 */
export async function setAgentScopes(
  ctx: AgentAdmin, agentId: string, rawScopes: unknown, rawPreset: unknown,
): Promise<{ ok: true; scopes: AgentScope[]; tokens: number } | { error: string; status: number }> {
  const scopes = normaliseScopes(rawScopes)
  if (!scopes.ok) return { error: scopes.error, status: 400 }
  const { data: agent } = await ctx.db.from('agents').select('id').eq('id', agentId).eq('tenant_id', ctx.tenantId).neq('status', 'removed').maybeSingle()
  if (!agent) return { error: msg('No such agent.'), status: 404 }

  const { data: updated, error } = await ctx.db.from('agent_tokens').update({ scopes: scopes.scopes })
    .eq('agent_id', agentId).eq('tenant_id', ctx.tenantId).is('revoked_at', null).gt('expires_at', new Date().toISOString())
    .select('id')
  if (error) return { error: error.message, status: 500 }
  const n = Array.isArray(updated) ? updated.length : 0

  const preset = typeof rawPreset === 'string' && rawPreset in AGENT_PRESETS ? rawPreset as keyof typeof AGENT_PRESETS : null
  const sameAsPreset = preset !== null && sameScopes(AGENT_PRESETS[preset].scopes, scopes.scopes)
  await ctx.db.from('agents').update({ scopes: scopes.scopes, preset: sameAsPreset ? preset : null, updated_at: new Date().toISOString() })
    .eq('id', agentId).eq('tenant_id', ctx.tenantId)
  return { ok: true, scopes: scopes.scopes, tokens: n }
}

/**
 * Decision 8 (RUNNING-AGENTS.md): a key never has more than its agent. An
 * agent with no saved permissions yet (made before 492, no live key) takes
 * the key's.
 */
export function keyScopesAllowed(agentScopes: readonly string[] | null, keyScopes: readonly string[]): string | null {
  if (!agentScopes?.length) return null
  const extra = keyScopes.filter(s => !agentScopes.includes(s))
  return extra.length ? `A key can't have permissions its agent doesn't (${extra.join(', ')}). Change the agent's permissions first.` : null
}

function sameScopes(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every(s => b.includes(s))
}

/** Suspend or resume: the agent row and its membership move together. */
export async function setAgentStatus(ctx: AgentAdmin, agentId: string, status: 'active' | 'suspended'): Promise<{ ok: true } | { error: string; status: number }> {
  const { data, error } = await ctx.db.from('agents').update({ status, updated_at: new Date().toISOString() })
    .eq('id', agentId).eq('tenant_id', ctx.tenantId).neq('status', 'removed').select('id').maybeSingle()
  if (error) return { error: error.message, status: 500 }
  if (!data) return { error: msg('No such agent.'), status: 404 }
  await ctx.db.from('tenant_members').update({ status }).eq('user_id', agentId).eq('tenant_id', ctx.tenantId).eq('role', 'agent')
  return { ok: true }
}
