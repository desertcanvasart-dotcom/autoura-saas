import { describe, it, expect, afterEach } from 'vitest'
import fs from 'fs'
import path from 'path'
import { newAgentToken, bearerAgentToken, hashAgentToken, TOKEN_TTL_DAYS } from '@/lib/agents/tokens'
import { AGENT_SCOPES, AGENT_PRESETS, GRANTABLE_SCOPES, WRITE_SCOPES, normaliseScopes } from '@/lib/agents/scopes'
import { V1_RESOURCES, selectList, encodeCursor, decodeCursor, type V1Resource } from '@/lib/agents/resources'
import { PROPOSE_SCOPES } from '@/lib/agents/intents'
import { withAgent, __setAgentPoolForTests, statusFor } from '@/lib/agents/db'
import { validateCreate, MAX_AGENTS_PER_COMPANY, agentEmail, removeStrayCompany, setAgentScopes, removeAgent } from '@/lib/agents/admin'
import { checkRoleChange, checkActiveChange } from '@/lib/member-role'
import { SELF_AUTH_API_PREFIXES } from '@/middleware'

// ============================================================================
// Agent seats (Phase 2, read-only): tokens, permissions, what /api/v1 may
// return field by field, and the exact order withAgent talks to the database.
// docs/integrations/PLAN.md Part B. The SQL side is in
// agent-seats-migration.test.ts.
// ============================================================================

const root = process.cwd()
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) return ['node_modules', '.next', '.claude', '.git'].includes(e.name) ? [] : walk(p)
    return /\.(ts|tsx|mjs|js)$/.test(e.name) ? [p] : []
  })

describe('tokens', () => {
  it('look like aut_agent_<8>_<43>, are unique, and hash to what is stored', () => {
    const a = newAgentToken(new Date('2026-12-01T00:00:00Z'))
    const b = newAgentToken()
    expect(a.token).toMatch(/^aut_agent_[A-Za-z0-9-]{8}_[A-Za-z0-9_-]{43}$/)
    expect(a.token.startsWith(`aut_agent_${a.prefix}_`)).toBe(true)
    expect(a.token).not.toBe(b.token)
    expect(a.hash).toBe(hashAgentToken(a.token))
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/)
    expect(a.expiresAt.toISOString()).toBe(new Date(Date.parse('2026-12-01T00:00:00Z') + TOKEN_TTL_DAYS * 86_400_000).toISOString())
  })

  it('are read only from a well-formed Bearer header', () => {
    const { token } = newAgentToken()
    expect(bearerAgentToken(`Bearer ${token}`)).toBe(token)
    expect(bearerAgentToken(`bearer ${token} `)).toBe(token)
    expect(bearerAgentToken(token)).toBeNull()
    expect(bearerAgentToken(`Bearer ${token}x`)).toBeNull()
    expect(bearerAgentToken('Bearer eyJhbGciOi.some.jwt')).toBeNull()
    expect(bearerAgentToken(null)).toBeNull()
  })
})

describe('permissions', () => {
  it('every write permission is a Phase 3 one, and nothing grants a delete or a send', () => {
    for (const s of GRANTABLE_SCOPES) expect(s, s).toMatch(/:(read|write|draft|create|propose)$|^rates:cost:read$/)
    expect(Object.keys(AGENT_SCOPES).some(s => /delete|send|admin|settings|billing/.test(s))).toBe(false)
  })

  it('ready-made sets use only grantable permissions, and only Finance sees costs', () => {
    for (const [key, p] of Object.entries(AGENT_PRESETS)) {
      for (const s of p.scopes) expect(GRANTABLE_SCOPES, `${key} ${s}`).toContain(s)
      expect(p.scopes.includes('rates:cost:read' as never), key).toBe(key === 'finance_read')
    }
  })

  it('normaliseScopes: refuses unknown and not-yet-built permissions, dedupes, orders', () => {
    expect(normaliseScopes(['events:read', 'leads:read', 'leads:read'])).toEqual({ ok: true, scopes: ['leads:read', 'events:read'] })
    expect(normaliseScopes([]).ok).toBe(false)
    expect(normaliseScopes(['admin:*']).ok).toBe(false)
    expect(normaliseScopes(['quotes:write'])).toEqual({ ok: true, scopes: ['quotes:write'] })
    expect(normaliseScopes(['messages:send']).ok).toBe(false)
  })
})

describe('what /api/v1 returns', () => {
  const types = fs.readFileSync(path.join(root, 'types/database.types.ts'), 'utf8')
  const rowColumns = (table: string): Set<string> => {
    const start = types.indexOf(`      ${table}: {\n        Row: {`)
    expect(start, `${table} in database.types.ts`).toBeGreaterThan(-1)
    const body = types.slice(start, types.indexOf('        Insert: {', start))
    return new Set([...body.matchAll(/^ {10}([a-z_0-9]+)\??:/gm)].map(m => m[1]))
  }

  it('every column it names exists on its table', () => {
    for (const [key, r] of Object.entries(V1_RESOURCES) as Array<[string, V1Resource]>) {
      const cols = rowColumns(r.table)
      for (const c of [...r.columns, ...(r.costColumns ?? []), ...(r.extra?.columns ?? []), ...(r.filters ?? []), 'tenant_id', 'created_at', 'id']) {
        expect(cols.has(c), `${key}.${c}`).toBe(true)
      }
    }
  })

  const NEVER = ['date_of_birth', 'passport_type', 'internal_notes', 'transaction_reference', 'account_last4', 'bank_name',
    'notes', 'client_email', 'client_phone', 'cost_breakdown_internal', 'tenant_id', 'created_by', 'pdf_url']
  it('never returns passports, birth dates, internal notes, bank details, or tenant ids', () => {
    for (const [key, r] of Object.entries(V1_RESOURCES) as Array<[string, V1Resource]>) {
      const all = [...r.columns, ...(r.costColumns ?? []), ...(r.extra?.columns ?? [])]
      for (const c of NEVER) expect(all, `${key} must not return ${c}`).not.toContain(c)
    }
  })

  const COSTY = /cost|margin|^ppd_|^pp_|^fixed_|pricing_table|single_supplement|season_p/
  it('cost and margin columns only appear with rates:cost:read', () => {
    for (const [key, r] of Object.entries(V1_RESOURCES) as Array<[string, V1Resource]>) {
      for (const c of [...r.columns, ...(r.extra?.columns ?? [])]) expect(COSTY.test(c), `${key}.${c} is a cost column`).toBe(false)
      const without = selectList(r, ['quotes:read', 'bookings:read', 'clients:read'])
      for (const c of r.costColumns ?? []) {
        expect(without, `${key}.${c} without the permission`).not.toContain(`"${c}"`)
        expect(selectList(r, ['rates:cost:read']), `${key}.${c} with it`).toContain(`"${c}"`)
      }
    }
  })

  it('a lead shows contact details only to a token that may read clients', () => {
    const lead = V1_RESOURCES.leads
    expect(selectList(lead, ['leads:read'])).not.toContain('"email"')
    expect(selectList(lead, ['leads:read'])).not.toContain('"phone"')
    expect(selectList(lead, ['leads:read', 'clients:read'])).toContain('"email"')
  })

  it('cursors round-trip, and junk is refused', () => {
    const c = encodeCursor({ created_at: new Date('2026-12-01T10:00:00Z'), id: '06e2091e-b689-4f2c-8f50-23d2209e2f6c' })!
    expect(decodeCursor(c)).toEqual({ at: '2026-12-01T10:00:00.000Z', id: '06e2091e-b689-4f2c-8f50-23d2209e2f6c' })
    expect(decodeCursor('not-a-cursor')).toBeNull()
    expect(decodeCursor(Buffer.from("2026-12-01|x' or 1=1").toString('base64url'))).toBeNull()
  })
})

describe('the /api/v1 surface', () => {
  /** POSTs that only read (they run in a READ ONLY transaction). */
  const READ_POSTS = ['app/api/v1/quotes/price/route.ts']
  const v1Dir = path.join(root, 'app/api/v1')
  const routes = walk(v1Dir).filter(f => f.endsWith('route.ts'))

  it('is open in the middleware only because every handler checks the agent token', () => {
    expect(SELF_AUTH_API_PREFIXES).toContain('/api/v1/')
    expect(routes.length).toBeGreaterThanOrEqual(12)
    for (const f of routes) {
      const src = fs.readFileSync(f, 'utf8')
      const exported = [...src.matchAll(/export (?:const|async function) (GET|POST|PUT|PATCH|DELETE)\b/g)].map(m => m[1])
      expect(exported.length, f).toBeGreaterThan(0)
      // Every read is built by v1(<scope>, …), every write by v1Write(<scope>, …).
      // A price is asked for with a POST body but saves nothing: a read.
      const readPost = READ_POSTS.some(r => f.endsWith(r))
      for (const m of exported) expect(src, `${f} ${m}`).toMatch(new RegExp(`export const ${m} = ${m === 'GET' || readPost ? 'v1' : 'v1Write'}(<[^>]*>)?\\(`))
      expect(src, f).not.toMatch(/createAdminClient|adminDb|SERVICE_ROLE|requireAuth/)
    }
  })

  it('no route deletes anything, and every write names a write permission', () => {
    for (const f of routes) {
      const src = fs.readFileSync(f, 'utf8')
      expect(src, f).not.toMatch(/export const (PUT|DELETE)\b/)
      for (const m of src.matchAll(/v1Write(?:<[^>]*>)?\('([^']+)'/g)) expect(WRITE_SCOPES, `${f} ${m[1]}`).toContain(m[1])
      // The only other form: the proposal routes, which take any propose permission.
      for (const m of src.matchAll(/v1Write(?:<[^>]*>)?\(([^',]+),/g)) expect(m[1].trim(), f).toBe('PROPOSE_SCOPES')
    }
    for (const s of PROPOSE_SCOPES) expect(WRITE_SCOPES, s).toContain(s)
  })

  it("only lib/agents/quotes.ts reaches the pricing engine (it reads rates with the server's own client)", () => {
    const users = walk(path.join(root, 'lib/agents')).concat(routes)
      .filter(f => /b2b\/price-variation/.test(fs.readFileSync(f, 'utf8')))
      .map(f => path.relative(root, f))
    expect(users).toEqual(['lib/agents/quotes.ts'])
  })

  it('only lib/agents/db.ts reads AGENT_API_DATABASE_URL', () => {
    const users = walk(path.join(root, 'lib')).concat(walk(path.join(root, 'app')), walk(path.join(root, 'scripts')))
      .filter(f => !f.includes('__tests__') && fs.readFileSync(f, 'utf8').includes('AGENT_API_DATABASE_URL'))
      .map(f => path.relative(root, f))
    expect(users).toEqual(['lib/agents/db.ts'])
  })

  it('withAgent never uses a session-level setting', () => {
    const src = fs.readFileSync(path.join(root, 'lib/agents/db.ts'), 'utf8')
    expect(src).toContain(`set_config('request.jwt.claims', $1, true)`)
    expect(src).not.toMatch(/set_config\([^)]*false\)/)
    expect(src).not.toMatch(/['"`]SET ROLE/)
    expect(src).toContain('SET LOCAL ROLE authenticated')
  })
})

// ---------- withAgent against a fake pool: the order of every statement ----------

type Q = { text: string; values?: unknown[] }
function fakePool(opts: { auth?: Record<string, unknown> | null; tenant?: string | null; failOn?: RegExp; idem?: Record<string, unknown> }) {
  const log: Q[] = []
  let released: unknown = 'not released'
  const client = {
    query: async (text: string, values?: unknown[]) => {
      log.push({ text, values })
      if (opts.failOn?.test(text)) throw new Error('boom')
      if (text.startsWith('select * from agent_authenticate')) return { rows: opts.auth ? [opts.auth] : [] }
      if (text.startsWith('select * from agent_idempotency_claim')) return { rows: [opts.idem ?? { state: 'new', status_code: null, response: null }] }
      if (text.includes('get_user_tenant_id()')) return { rows: [{ t: opts.tenant ?? null }] }
      return { rows: [] }
    },
    release: (err?: unknown) => { released = err },
  }
  return { pool: { connect: async () => client } as never, log, released: () => released }
}

const T = '00000000-0000-4000-8000-00000000000a'
const AG = '00000000-0000-4000-8000-0000000000a9'
const TK = '00000000-0000-4000-8000-0000000000aa'
const live = { ok: true, reason: null, token_id: TK, tenant_id: T, agent_id: AG, scopes: ['leads:read', 'events:read'], agent_name: 'CX' }
const where = { method: 'GET', route: '/api/v1/leads' }

describe('withAgent', () => {
  afterEach(() => __setAgentPoolForTests(null))

  it('authenticates, then runs the handler read-only as the agent, then logs the call', async () => {
    const f = fakePool({ auth: live, tenant: T })
    __setAgentPoolForTests(f.pool)
    const out = await withAgent('aut_agent_x', 'leads:read', where, async (tx, ctx) => {
      await tx.query('select 1 -- handler')
      expect(ctx).toEqual({ tokenId: TK, tenantId: T, agentId: AG, agentName: 'CX', scopes: ['leads:read', 'events:read'] })
      return { status: 200, body: { data: [] }, recordIds: ['r1'] }
    }, () => 'HASH')
    expect(out).toEqual({ kind: 'done', result: { status: 200, body: { data: [] }, recordIds: ['r1'] } })
    expect(f.log.map(q => q.text.split('\n')[0].trim())).toEqual([
      'select * from agent_authenticate($1, $2, $3, $4)',
      'BEGIN READ ONLY',
      'SET LOCAL ROLE authenticated',
      `select set_config('request.jwt.claims', $1, true)`,
      'select get_user_tenant_id() as t',
      'select 1 -- handler',
      'COMMIT',
      'select agent_record_activity($1, $2, $3, $4, $5, $6, $7)',
    ])
    expect(f.log[0].values?.[0]).toBe('HASH')
    expect(JSON.parse(String(f.log[3].values?.[0]))).toEqual({ sub: AG, role: 'authenticated', agent_scopes: ['leads:read', 'events:read'] })
    expect(f.log[0].values?.slice(2)).toEqual([false, 300])
    expect(f.log[7].values).toEqual([TK, 'GET', '/api/v1/leads', 'leads:read', 200, ['r1'], expect.any(Number)])
    expect(f.released()).toBeUndefined()
  })

  it('no token, unknown token: refused before any transaction, nothing logged for an unknown token', async () => {
    expect(await withAgent(null, 'leads:read', where, async () => ({ status: 200, body: null }), h => h)).toEqual({ kind: 'refused', reason: 'missing_token' })
    const f = fakePool({ auth: { ok: false, reason: 'unknown_token', token_id: null } })
    __setAgentPoolForTests(f.pool)
    expect(await withAgent('t', 'leads:read', where, async () => ({ status: 200, body: null }), h => h)).toEqual({ kind: 'refused', reason: 'unknown_token' })
    expect(f.log.map(q => q.text)).toEqual(['select * from agent_authenticate($1, $2, $3, $4)'])
  })

  it('a revoked token is refused and the attempt is logged', async () => {
    const f = fakePool({ auth: { ok: false, reason: 'revoked', token_id: TK } })
    __setAgentPoolForTests(f.pool)
    expect(await withAgent('t', 'leads:read', where, async () => ({ status: 200, body: null }), h => h)).toEqual({ kind: 'refused', reason: 'revoked' })
    expect(f.log[1].text).toContain('agent_record_activity')
    expect(f.log[1].values?.[4]).toBe(401)
  })

  it('a permission the token lacks is refused (403) without opening a transaction', async () => {
    const f = fakePool({ auth: live, tenant: T })
    __setAgentPoolForTests(f.pool)
    expect(await withAgent('t', 'payments:read', where, async () => ({ status: 200, body: null }), h => h)).toEqual({ kind: 'refused', reason: 'missing_scope' })
    expect(f.log.some(q => q.text.startsWith('BEGIN'))).toBe(false)
    expect(f.log[1].values?.[4]).toBe(403)
  })

  it('if the policies say another company (or none), nothing is served', async () => {
    const f = fakePool({ auth: live, tenant: null })
    __setAgentPoolForTests(f.pool)
    let ran = false
    expect(await withAgent('t', 'leads:read', where, async () => { ran = true; return { status: 200, body: null } }, h => h)).toEqual({ kind: 'refused', reason: 'membership' })
    expect(ran).toBe(false)
    expect(f.log.map(q => q.text)).toContain('ROLLBACK')
  })

  it('a handler error rolls back, logs a 500, and returns the connection', async () => {
    const f = fakePool({ auth: live, tenant: T, failOn: /-- explode/ })
    __setAgentPoolForTests(f.pool)
    const out = await withAgent('t', 'leads:read', where, async tx => { await tx.query('select 1 -- explode'); return { status: 200, body: null } }, h => h)
    expect(out.kind).toBe('error')
    const texts = f.log.map(q => q.text)
    expect(texts).toContain('ROLLBACK')
    expect(texts).not.toContain('COMMIT')
    expect(f.log[f.log.length - 1].values?.[4]).toBe(500)
  })

  it('maps refusals to HTTP statuses', () => {
    expect(statusFor('expired')).toBe(401)
    expect(statusFor('missing_scope')).toBe(403)
    expect(statusFor('agents_disabled')).toBe(403)
    expect(statusFor('rate_limited')).toBe(429)
    expect(statusFor('not_configured')).toBe(503)
  })

  it('with no AGENT_API_DATABASE_URL the API says it is not set up', async () => {
    const saved = process.env.AGENT_API_DATABASE_URL
    delete process.env.AGENT_API_DATABASE_URL
    expect(await withAgent('t', 'leads:read', where, async () => ({ status: 200, body: null }), h => h)).toEqual({ kind: 'refused', reason: 'not_configured' })
    if (saved !== undefined) process.env.AGENT_API_DATABASE_URL = saved
  })
})

describe('Settings › Agents', () => {
  it('two agents per company (D7)', () => expect(MAX_AGENTS_PER_COMPANY).toBe(2))

  it("an agent's address is the shape migration 480's trigger recognises", () => {
    const sql = fs.readFileSync(path.join(root, 'supabase/migrations/480_agent_signup_by_address.sql'), 'utf8')
    const like = /LIKE '([^']+)'/.exec(sql)![1]
    const re = new RegExp('^' + like.replace(/[.]/g, '\\.').replace(/%/g, '.*') + '$')
    for (let i = 0; i < 5; i++) expect(agentEmail()).toMatch(re)
  })

  describe('removeStrayCompany (if the signup trigger still made a company)', () => {
    const fakeDb = (members: string[], tenants: Array<{ id: string; contact_email: string }>) => {
      const deleted: string[] = []
      const q = (table: string) => {
        const f: Record<string, unknown> = {}
        const chain = {
          select: () => chain,
          eq: (k: string, v: unknown) => { f[k] = v; return chain },
          in: (k: string, v: unknown) => { f[k] = v; return chain },
          delete: () => { f.__delete = true; return chain },
          then: (res: (v: unknown) => unknown) => {
            if (f.__delete) { deleted.push(`${table}:${String(f.id)}`); return res({ error: null }) }
            if (table === 'tenant_members') return res({ data: members.map(t => ({ tenant_id: t })), error: null })
            const ids = f.id as string[]
            return res({ data: tenants.filter(t => ids.includes(t.id) && t.contact_email === f.contact_email).map(t => ({ id: t.id })), error: null })
          },
        }
        return chain
      }
      return { db: { from: q, auth: { admin: {} } } as never, deleted }
    }
    const EMAIL = 'agent-1@agents.getautoura.net'

    it('nothing to do for a clean user', async () => {
      const f = fakeDb([], [])
      expect(await removeStrayCompany(f.db, 'u', EMAIL)).toEqual({ removed: 0 })
    })

    it("removes only the company carrying the agent's own address", async () => {
      const f = fakeDb(['stray'], [{ id: 'stray', contact_email: EMAIL }])
      expect(await removeStrayCompany(f.db, 'u', EMAIL)).toEqual({ removed: 1 })
      expect(f.deleted).toEqual(['tenants:stray', 'user_profiles:u'])
    })

    it('refuses, and deletes nothing, if the user belongs to any other company', async () => {
      const f = fakeDb(['stray', 'real'], [{ id: 'stray', contact_email: EMAIL }, { id: 'real', contact_email: 'office@t2e.com' }])
      const r = await removeStrayCompany(f.db, 'u', EMAIL)
      expect(r.error).toBeTruthy()
      expect(f.deleted).toEqual([])
    })
  })

  describe('setAgentScopes (change permissions without removing the agent)', () => {
    type Call = { table: string; op: string; patch?: unknown; f: Record<string, unknown> }
    const fake = (opts: { agentExists?: boolean; liveTokens?: number }) => {
      const calls: Call[] = []
      const from = (table: string) => {
        const c: Call = { table, op: 'select', f: {} }
        calls.push(c)
        const chain: Record<string, unknown> = {
          select: () => chain,
          update: (patch: unknown) => { c.op = 'update'; c.patch = patch; return chain },
          eq: (k: string, v: unknown) => { c.f[k] = v; return chain },
          is: (k: string, v: unknown) => { c.f[`${k} is`] = v; return chain },
          gt: (k: string, v: unknown) => { c.f[`${k} >`] = v; return chain },
          neq: (k: string, v: unknown) => { c.f[`${k} !=`] = v; return chain },
          maybeSingle: async () => ({ data: opts.agentExists === false ? null : { id: 'A' }, error: null }),
          then: (res: (v: unknown) => unknown) => res(table === 'agent_tokens'
            ? { data: Array.from({ length: opts.liveTokens ?? 1 }, (_, i) => ({ id: `t${i}` })), error: null }
            : { data: null, error: null }),
        }
        return chain
      }
      return { ctx: { tenantId: 'T', userId: 'U', enabled: true, db: { from, auth: { admin: {} } } } as never, calls }
    }

    it('rewrites only the live tokens of this agent in this company, and keeps a matching set', async () => {
      const f = fake({ liveTokens: 2 })
      const r = await setAgentScopes(f.ctx, 'A', ['operations:write', 'suppliers:propose', 'tasks:write', 'bookings:read', 'events:read', 'tasks:read'], 'tour_operations')
      expect(r).toEqual({ ok: true, scopes: ['bookings:read', 'events:read', 'tasks:read', 'suppliers:propose', 'operations:write', 'tasks:write'], tokens: 2 })
      const tok = f.calls.find(c => c.table === 'agent_tokens')!
      expect(tok.op).toBe('update')
      expect(tok.patch).toEqual({ scopes: ['bookings:read', 'events:read', 'tasks:read', 'suppliers:propose', 'operations:write', 'tasks:write'] })
      expect(tok.f).toMatchObject({ agent_id: 'A', tenant_id: 'T', 'revoked_at is': null })
      expect(tok.f['expires_at >']).toBeTruthy()
      const agent = f.calls.filter(c => c.table === 'agents').find(c => c.op === 'update')!
      expect((agent.patch as { preset: string | null }).preset).toBe('tour_operations')
      expect((agent.patch as { scopes: string[] }).scopes).toEqual(['bookings:read', 'events:read', 'tasks:read', 'suppliers:propose', 'operations:write', 'tasks:write'])
      expect(agent.f).toMatchObject({ id: 'A', tenant_id: 'T' })
    })

    it('a changed set is no longer the ready-made one', async () => {
      const f = fake({})
      await setAgentScopes(f.ctx, 'A', ['bookings:read', 'events:read'], 'tour_operations')
      const agent = f.calls.filter(c => c.table === 'agents').find(c => c.op === 'update')!
      expect((agent.patch as { preset: string | null }).preset).toBeNull()
    })

    it('refuses unknown or empty permissions, and touches nothing', async () => {
      for (const bad of [['messages:send'], [], 'leads:read']) {
        const f = fake({})
        const r = await setAgentScopes(f.ctx, 'A', bad, null)
        expect(r).toMatchObject({ status: 400 })
        expect(f.calls).toEqual([])
      }
    })

    it("another company's agent is not found", async () => {
      const f = fake({ agentExists: false })
      expect(await setAgentScopes(f.ctx, 'A', ['leads:read'], null)).toMatchObject({ status: 404 })
      expect(f.calls.some(c => c.op === 'update')).toBe(false)
    })

    it('with no live token the agent still gets its permissions (they live on the agent, 492)', async () => {
      const f = fake({ liveTokens: 0 })
      const r = await setAgentScopes(f.ctx, 'A', ['leads:read'], null)
      expect(r).toEqual({ ok: true, scopes: ['leads:read'], tokens: 0 })
      const agent = f.calls.filter(c => c.table === 'agents').find(c => c.op === 'update')!
      expect((agent.patch as { scopes: string[] }).scopes).toEqual(['leads:read'])
    })
  })

  describe('removeAgent keeps the agent listed with its activity (483)', () => {
    const fake = (exists = true) => {
      const calls: Array<{ table: string; op: string; patch?: unknown; f: Record<string, unknown> }> = []
      const deletedUsers: string[] = []
      const from = (table: string) => {
        const c = { table, op: 'select', patch: undefined as unknown, f: {} as Record<string, unknown> }
        calls.push(c)
        const chain: Record<string, unknown> = {
          select: () => chain,
          update: (patch: unknown) => { c.op = 'update'; c.patch = patch; return chain },
          delete: () => { c.op = 'delete'; return chain },
          eq: (k: string, v: unknown) => { c.f[k] = v; return chain },
          neq: (k: string, v: unknown) => { c.f[`${k} !=`] = v; return chain },
          is: (k: string, v: unknown) => { c.f[`${k} is`] = v; return chain },
          maybeSingle: async () => ({ data: exists ? { id: 'A' } : null, error: null }),
          then: (res: (v: unknown) => unknown) => res({ data: null, error: null }),
        }
        return chain
      }
      const ctx = { tenantId: 'T', userId: 'ADMIN', enabled: true, db: { from, auth: { admin: { deleteUser: async (id: string) => { deletedUsers.push(id) } } } } } as never
      return { ctx, calls, deletedUsers }
    }

    it('revokes tokens, ends the membership and login, and marks the row removed instead of deleting it', async () => {
      const f = fake()
      expect(await removeAgent(f.ctx, 'A')).toEqual({ ok: true })
      expect(f.calls.find(c => c.table === 'agent_tokens')).toMatchObject({ op: 'update', f: { agent_id: 'A', tenant_id: 'T', 'revoked_at is': null } })
      expect(f.calls.find(c => c.table === 'tenant_members')).toMatchObject({ op: 'delete', f: { user_id: 'A', tenant_id: 'T', role: 'agent' } })
      const agentWrites = f.calls.filter(c => c.table === 'agents' && c.op !== 'select')
      expect(agentWrites).toHaveLength(1)
      expect(agentWrites[0]).toMatchObject({ op: 'update', patch: { status: 'removed', removed_by: 'ADMIN' }, f: { id: 'A', tenant_id: 'T' } })
      expect((agentWrites[0].patch as { removed_at: string }).removed_at).toBeTruthy()
      expect(f.deletedUsers).toEqual(['A'])
    })

    it('an agent already removed, or in another company, is not found', async () => {
      const f = fake(false)
      expect(await removeAgent(f.ctx, 'A')).toMatchObject({ status: 404 })
      expect(f.calls.some(c => c.op !== 'select')).toBe(false)
      expect(f.calls[0].f).toMatchObject({ 'status !=': 'removed' })
    })
  })

  it('validateCreate: needs a name and grantable permissions; a preset fills them', () => {
    expect(validateCreate({ name: '', scopes: ['leads:read'] }).ok).toBe(false)
    expect(validateCreate({ name: 'CX', scopes: ['messages:send'] }).ok).toBe(false)
    expect(validateCreate({ name: ' CX ', preset: 'tour_operations' })).toEqual({
      ok: true, value: { name: 'CX', description: null, preset: 'tour_operations', scopes: ['bookings:read', 'events:read', 'tasks:read', 'suppliers:propose', 'operations:write', 'tasks:write'] },
    })
  })

  it('the Team screens cannot turn a person into an agent or touch an agent', () => {
    const base = { callerId: 'a', callerRole: 'owner', targetId: 'b' }
    expect(checkRoleChange({ ...base, targetRole: 'member', newRole: 'agent' }).ok).toBe(false)
    expect(checkRoleChange({ ...base, targetRole: 'agent', newRole: 'member' }).ok).toBe(false)
    expect(checkActiveChange({ ...base, targetRole: 'agent' }).ok).toBe(false)
    expect(checkRoleChange({ ...base, targetRole: 'member', newRole: 'viewer' }).ok).toBe(true)
  })

  it('agents never count toward people seats', async () => {
    const { countStructural } = await import('@/lib/usage-limits')
    const calls: Array<[string, unknown[]]> = []
    const chain: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'neq', 'in']) chain[m] = (...a: unknown[]) => { calls.push([m, a]); return chain }
    chain.then = (resolve: (v: unknown) => unknown) => resolve({ count: 3, error: null })
    await countStructural({ from: () => chain }, 'T', 'seats')
    expect(calls).toContainEqual(['neq', ['role', 'agent']])
  })

  it('the app refuses an agent a browser session', () => {
    const src = fs.readFileSync(path.join(root, 'lib/supabase-server.ts'), 'utf8')
    expect(src).toMatch(/role === 'agent'\)\s*\{\s*return \{ error: 'Agents use \/api\/v1', status: 403/)
  })
})

// ---------- rates:read and finance:read ----------

describe('pgClient — the PostgREST-shaped builder finance reads through', async () => {
  const { pgClient } = await import('@/lib/agents/pg-query')
  const recorder = () => {
    const log: Array<{ text: string; values: unknown[] }> = []
    let active = 0, maxActive = 0
    const tx = {
      query: async (text: string, values: unknown[]) => {
        active++; maxActive = Math.max(maxActive, active)
        await new Promise(r => setTimeout(r, 5))
        log.push({ text, values }); active--
        return { rows: [{ ok: 1 }] }
      },
    }
    return { db: pgClient(tx as never), log, maxActive: () => maxActive }
  }

  it('builds one parameterised SELECT, values never spliced into SQL', async () => {
    const r = recorder()
    const res = await r.db.from('invoices').select('itinerary_id, total_amount').in('itinerary_id', ['a', "b'; drop table x;--"]).eq('status', 'paid').order('id', { ascending: true }).range(1000, 1999)
    expect(res).toEqual({ data: [{ ok: 1 }], error: null })
    expect(r.log[0].text).toBe('select "itinerary_id", "total_amount" from public."invoices" where "itinerary_id"::text = any($1::text[]) and "status" = $2 order by "id" asc limit 1000 offset 1000')
    expect(r.log[0].values).toEqual([['a', "b'; drop table x;--"], 'paid'])
  })

  it('refuses select *, embedded resources and odd names', () => {
    const r = recorder()
    expect(() => r.db.from('expenses').select('*')).toThrow()
    expect(() => r.db.from('booking_extras').select('title, bookings!inner(itinerary_id)')).toThrow()
    expect(() => r.db.from('invoices; drop').select('id')).toThrow()
    expect(() => r.db.from('invoices').select('id').eq('x or 1=1', 1)).toThrow()
  })

  it('an empty IN matches nothing; maybeSingle; and Promise.all never overlaps queries on one connection', async () => {
    const r = recorder()
    await r.db.from('invoices').select('id').in('itinerary_id', [])
    expect(r.log[0].text).toContain('where false')
    expect((await r.db.from('tenants').select('default_currency').eq('id', 'x').maybeSingle()).data).toEqual({ ok: 1 })
    await Promise.all([1, 2, 3, 4].map(() => r.db.from('expenses').select('id').limit(1)))
    expect(r.maxActive()).toBe(1)
  })
})

describe('payables ageing — the rules of GET /api/accounts-payable', async () => {
  const { ageing } = await import('@/lib/agents/finance')
  const today = new Date('2026-12-01T10:00:00Z')
  const row = (expense_date: string, invoice_due: string | null = null) => ({ id: 'e', expense_date, invoice_due, invoice_number: invoice_due ? 'SI-1' : null })

  it('without a supplier invoice, due 14 days after the cost', () => {
    expect(ageing(row('2026-11-25'), today)).toMatchObject({ due_date: '2026-12-09', days_past_due: -8, aging_bucket: 'current', is_overdue: false, days_outstanding: 6, due_from_supplier_invoice: null })
  })
  it('a supplier invoice due date wins', () => {
    expect(ageing(row('2026-11-25', '2026-11-26'), today)).toMatchObject({ due_date: '2026-11-26', days_past_due: 5, aging_bucket: '30', is_overdue: true, due_from_supplier_invoice: 'SI-1' })
  })
  it.each([['2026-10-15', '60'], ['2026-09-01', '90plus'], ['2026-11-10', '30']])('%s → %s', (d, bucket) => {
    expect(ageing(row(d), today).aging_bucket).toBe(bucket)
  })
  it('never returns the internal join columns', () => {
    const a = ageing(row('2026-11-25', '2026-11-26'), today) as Record<string, unknown>
    expect('invoice_due' in a || 'invoice_number' in a).toBe(false)
  })
})

describe('rates and finance permissions', () => {
  it('are grantable now; Customer Experience can read sell prices, only Finance reads finance', () => {
    expect(GRANTABLE_SCOPES).toEqual(expect.arrayContaining(['rates:read', 'finance:read']))
    expect(AGENT_PRESETS.customer_experience.scopes).toContain('rates:read')
    for (const [key, p] of Object.entries(AGENT_PRESETS)) expect((p.scopes as readonly string[]).includes('finance:read'), key).toBe(key === 'finance_read')
  })

  it('the finance routes and the rate routes each require their permission', () => {
    for (const f of walk(path.join(root, 'app/api/v1/finance')).filter(x => x.endsWith('route.ts'))) expect(fs.readFileSync(f, 'utf8'), f).toMatch(/v1(<[^>]*>)?\('finance:read'/)
    for (const f of walk(path.join(root, 'app/api/v1/rates')).filter(x => x.endsWith('route.ts'))) expect(fs.readFileSync(f, 'utf8'), f).toMatch(/v1(<[^>]*>)?\('rates:read'/)
  })
})
