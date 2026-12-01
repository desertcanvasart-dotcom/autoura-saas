// ============================================
// withAgent — every /api/v1 request runs as the agent, never as the service
// ============================================
// docs/integrations/PLAN.md, "How a request runs as the agent". The web
// service connects as autoura_agent_api (AGENT_API_DATABASE_URL, the Supabase
// pooler in transaction mode). That role can do nothing by itself; per
// request:
//
//   1. agent_authenticate(sha256(token)) — live? whose? within the rate limit?
//   2. BEGIN READ ONLY  (Phase 2 has no writes; the database enforces it)
//   3. SET LOCAL ROLE authenticated
//   4. set_config('request.jwt.claims', {"sub": <agent>}, true)  — LOCAL
//   5. the handler's queries, under every existing row-level security policy
//   6. COMMIT (or ROLLBACK), then agent_record_activity(...)
//
// Nothing in 3–4 outlives the transaction, so a pooled connection never
// carries one agent's identity into the next request (verified on hosted
// Supabase, Phase 0, 2026-12-01). This is the ONLY module that may read
// AGENT_API_DATABASE_URL — a test enforces it.

import { Pool, type PoolClient } from 'pg'
import type { AgentScope } from './scopes'

export const RATE_PER_MINUTE = 120

export interface AgentContext {
  tokenId: string
  tenantId: string
  agentId: string
  scopes: AgentScope[]
}

export type AuthFailure = 'missing_token' | 'unknown_token' | 'revoked' | 'expired' | 'agent_suspended'
  | 'agents_disabled' | 'rate_limited' | 'missing_scope' | 'not_configured' | 'membership'

export interface HandlerResult {
  status: number
  body: unknown
  /** Ids the call returned or touched, for the activity log. */
  recordIds?: string[]
}

let pool: Pool | null = null

function agentPool(): Pool | null {
  if (pool) return pool
  const url = process.env.AGENT_API_DATABASE_URL
  if (!url) return null
  {
    pool = new Pool({
      connectionString: url,
      max: Number(process.env.AGENT_API_POOL_MAX) || 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      // The Supabase pooler presents a certificate the default store may not
      // chain; the connection is still encrypted. Same as scripts/ that use pg.
      ssl: /sslmode=disable/.test(url) ? undefined : { rejectUnauthorized: false },
    })
    pool.on('error', err => console.error('[agents] pool error:', err.message))
  }
  return pool
}

/** For tests: use this pool instead of AGENT_API_DATABASE_URL. */
export function __setAgentPoolForTests(p: Pool | null): void {
  pool = p
}

async function record(client: PoolClient, tokenId: string, method: string, route: string, scope: string | null, status: number, ids: string[] | undefined, ms: number) {
  try {
    await client.query('select agent_record_activity($1, $2, $3, $4, $5, $6, $7)', [tokenId, method, route, scope, status, ids?.length ? ids : null, ms])
  } catch (e) {
    console.error('[agents] activity not recorded:', (e as Error).message)
  }
}

export type AgentOutcome =
  | { kind: 'refused'; reason: AuthFailure }
  | { kind: 'done'; result: HandlerResult }
  | { kind: 'error'; message: string }

/**
 * Authenticate `token` for `scope` and run `fn` inside the agent's
 * transaction. Returns what happened; lib/agents/http.ts turns it into a
 * response.
 */
export async function withAgent(
  token: string | null,
  /** null: any live token (GET /api/v1/me). */
  scope: AgentScope | null,
  where: { method: string; route: string },
  fn: (tx: PoolClient, ctx: AgentContext) => Promise<HandlerResult>,
  hashOf: (t: string) => string,
): Promise<AgentOutcome> {
  if (!token) return { kind: 'refused', reason: 'missing_token' }
  const p = agentPool()
  if (!p) return { kind: 'refused', reason: 'not_configured' }

  const started = Date.now()
  const client = await p.connect()
  let broken = false
  try {
    const auth = (await client.query<{ ok: boolean; reason: string | null; token_id: string | null; tenant_id: string | null; agent_id: string | null; scopes: string[] | null }>(
      'select * from agent_authenticate($1, $2)', [hashOf(token), RATE_PER_MINUTE],
    )).rows[0]

    if (!auth?.ok) {
      const reason = (auth?.reason ?? 'unknown_token') as AuthFailure
      if (auth?.token_id) await record(client, auth.token_id, where.method, where.route, scope, statusFor(reason), undefined, Date.now() - started)
      return { kind: 'refused', reason }
    }
    const ctx: AgentContext = { tokenId: auth.token_id!, tenantId: auth.tenant_id!, agentId: auth.agent_id!, scopes: (auth.scopes ?? []) as AgentScope[] }

    if (scope !== null && !ctx.scopes.includes(scope)) {
      await record(client, ctx.tokenId, where.method, where.route, scope, 403, undefined, Date.now() - started)
      return { kind: 'refused', reason: 'missing_scope' }
    }

    let result: HandlerResult
    await client.query('BEGIN READ ONLY')
    try {
      await client.query('SET LOCAL ROLE authenticated')
      await client.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: ctx.agentId, role: 'authenticated' })])
      // The policies' own answer must be this token's company — otherwise the
      // membership is gone or points elsewhere, and nothing is served.
      const who = (await client.query<{ t: string | null }>('select get_user_tenant_id() as t')).rows[0]
      if (who?.t !== ctx.tenantId) {
        await client.query('ROLLBACK')
        await record(client, ctx.tokenId, where.method, where.route, scope, 403, undefined, Date.now() - started)
        return { kind: 'refused', reason: 'membership' }
      }
      result = await fn(client, ctx)
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK').catch(() => { broken = true })
      await record(client, ctx.tokenId, where.method, where.route, scope, 500, undefined, Date.now() - started)
      return { kind: 'error', message: (e as Error).message }
    }
    await record(client, ctx.tokenId, where.method, where.route, scope, result.status, result.recordIds, Date.now() - started)
    return { kind: 'done', result }
  } catch (e) {
    broken = true
    return { kind: 'error', message: (e as Error).message }
  } finally {
    // A connection whose state we can't vouch for is closed, not reused.
    client.release(broken ? true : undefined)
  }
}

export function statusFor(reason: AuthFailure): number {
  switch (reason) {
    case 'missing_token':
    case 'unknown_token':
    case 'revoked':
    case 'expired':
      return 401
    case 'rate_limited':
      return 429
    case 'not_configured':
      return 503
    default:
      return 403
  }
}
