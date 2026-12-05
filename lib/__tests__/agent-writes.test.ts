import { describe, it, expect, afterEach } from 'vitest'
import { withAgent, __setAgentPoolForTests } from '@/lib/agents/db'
import { v1Write } from '@/lib/agents/http'
import { pgClient } from '@/lib/agents/pg-query'
import { createLead, addNote, setStage, updateClient, setQuoteStatus, recordPayment, transitionService, draftReply, AGENT_CLIENT_FIELDS } from '@/lib/agents/writes'
import { newAgentToken } from '@/lib/agents/tokens'

// ============================================================================
// Agent writes (Phase 3): the write transaction, idempotency keys, the
// adapter's write SQL, and every handler's refusals. The SQL side (flags,
// keys, payment wrapper) is in agent-writes-migration.test.ts.
// ============================================================================

const T = '00000000-0000-4000-8000-00000000000a'
const AG = '00000000-0000-4000-8000-0000000000a9'
const TK = '00000000-0000-4000-8000-0000000000aa'
const ID = '00000000-0000-4000-8000-000000000001'
const ctx = { tokenId: TK, tenantId: T, agentId: AG, agentName: 'CX', scopes: [] }

type Q = { text: string; values?: unknown[] }
function fakePool(scopes: string[], idem: Record<string, unknown> = { state: 'new', status_code: null, response: null }) {
  const log: Q[] = []
  const client = {
    query: async (text: string, values?: unknown[]) => {
      log.push({ text, values })
      if (text.startsWith('select * from agent_authenticate')) return { rows: [{ ok: true, token_id: TK, tenant_id: T, agent_id: AG, scopes, agent_name: 'CX' }] }
      if (text.includes('get_user_tenant_id()')) return { rows: [{ t: T }] }
      if (text.startsWith('select * from agent_idempotency_claim')) return { rows: [idem] }
      return { rows: [] }
    },
    release: () => {},
  }
  return { pool: { connect: async () => client } as never, log, texts: () => log.map(q => q.text.split('\n')[0].trim()) }
}

describe('withAgent — a write', () => {
  afterEach(() => __setAgentPoolForTests(null))
  const where = { method: 'POST', route: '/api/v1/leads' }
  const key = { key: 'k1', hash: 'h1' }

  it('opens a writable transaction, vouches for the write in the claims, claims the key, runs, stores the answer', async () => {
    const f = fakePool(['leads:write'])
    __setAgentPoolForTests(f.pool)
    const out = await withAgent('t', 'leads:write', where, async tx => { await tx.query('insert -- handler'); return { status: 201, body: { data: { id: 'x' } } } }, h => h, key)
    expect(out).toEqual({ kind: 'done', result: { status: 201, body: { data: { id: 'x' } } } })
    expect(f.texts()).toEqual([
      'select * from agent_authenticate($1, $2, $3, $4)',
      'BEGIN',
      'SET LOCAL ROLE authenticated',
      `select set_config('request.jwt.claims', $1, true)`,
      'select get_user_tenant_id() as t',
      'select * from agent_idempotency_claim($1, $2, $3)',
      'SAVEPOINT agent_handler',
      'insert -- handler',
      'select agent_idempotency_store($1, $2, $3, $4)',
      'COMMIT',
      'select agent_record_activity($1, $2, $3, $4, $5, $6, $7)',
    ])
    expect(f.log[0].values?.slice(2)).toEqual([true, 300])
    expect(JSON.parse(String(f.log[3].values?.[0]))).toEqual({ sub: AG, role: 'authenticated', agent_scopes: ['leads:write'], agent_write: true })
    expect(f.log[5].values).toEqual([TK, 'k1', 'h1'])
    expect(f.log[8].values).toEqual([TK, 'k1', 201, JSON.stringify({ data: { id: 'x' } })])
  })

  it('payments and operations also carry agent_manage; other writes never do', async () => {
    for (const [scope, manage] of [['payments:write', true], ['operations:write', true], ['messages:draft', false]] as const) {
      const f = fakePool([scope])
      __setAgentPoolForTests(f.pool)
      await withAgent('t', scope, where, async () => ({ status: 200, body: null }), h => h, key)
      expect(JSON.parse(String(f.log[3].values?.[0])).agent_manage === true, scope).toBe(manage)
    }
  })

  it('a refusal from the handler undoes what it wrote, but the key remembers the answer', async () => {
    const f = fakePool(['leads:write'])
    __setAgentPoolForTests(f.pool)
    await withAgent('t', 'leads:write', where, async tx => { await tx.query('insert -- half'); return { status: 409, body: { error: { code: 'x' } } } }, h => h, key)
    const t = f.texts()
    expect(t.indexOf('ROLLBACK TO SAVEPOINT agent_handler')).toBeGreaterThan(t.indexOf('insert -- half'))
    expect(t.indexOf('select agent_idempotency_store($1, $2, $3, $4)')).toBeGreaterThan(t.indexOf('ROLLBACK TO SAVEPOINT agent_handler'))
    expect(t).toContain('COMMIT')
  })

  it('a replay returns the stored answer without running the handler', async () => {
    const f = fakePool(['leads:write'], { state: 'replay', status_code: 201, response: { data: { id: 'first' } } })
    __setAgentPoolForTests(f.pool)
    let ran = false
    const out = await withAgent('t', 'leads:write', where, async () => { ran = true; return { status: 201, body: null } }, h => h, key)
    expect(ran).toBe(false)
    expect(out).toEqual({ kind: 'done', result: { status: 201, body: { data: { id: 'first' } }, replayed: true } })
    expect(f.texts()).toContain('ROLLBACK')
  })

  it('the same key with a different request is refused (409) and nothing runs', async () => {
    const f = fakePool(['leads:write'], { state: 'mismatch', status_code: null, response: null })
    __setAgentPoolForTests(f.pool)
    let ran = false
    const out = await withAgent('t', 'leads:write', where, async () => { ran = true; return { status: 201, body: null } }, h => h, key)
    expect(ran).toBe(false)
    expect(out.kind === 'done' && out.result.status).toBe(409)
  })

  it('a read stays read-only and never claims a key', async () => {
    const f = fakePool(['leads:read'])
    __setAgentPoolForTests(f.pool)
    await withAgent('t', 'leads:read', { method: 'GET', route: '/api/v1/leads' }, async () => ({ status: 200, body: null }), h => h)
    expect(f.texts()).toContain('BEGIN READ ONLY')
    expect(f.texts().some(x => x.includes('idempotency'))).toBe(false)
    expect(JSON.parse(String(f.log[3].values?.[0])).agent_write).toBeUndefined()
  })
})

describe('v1Write — what a write request must carry', () => {
  afterEach(() => __setAgentPoolForTests(null))
  const handler = v1Write('leads:write', async () => ({ status: 201, body: { ok: true } }))
  const call = (headers: Record<string, string>, body?: string) =>
    handler(new Request('https://x/api/v1/leads', { method: 'POST', headers, body }), { params: Promise.resolve({}) as never })
  const { token } = newAgentToken()
  const auth = { authorization: `Bearer ${token}` }

  it('no Idempotency-Key: 400 before any database work', async () => {
    const f = fakePool(['leads:write'])
    __setAgentPoolForTests(f.pool)
    const res = await call(auth, '{"first_name":"A"}')
    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('missing_idempotency_key')
    expect(f.log).toEqual([])
  })

  it('a body that is not a JSON object: 400', async () => {
    for (const body of ['[1]', 'nope', '"x"']) {
      const res = await call({ ...auth, 'idempotency-key': 'k' }, body)
      expect(res.status, body).toBe(400)
    }
  })

  it('the key and the request hash reach the database; a different body hashes differently', async () => {
    const f1 = fakePool(['leads:write']); __setAgentPoolForTests(f1.pool)
    expect((await call({ ...auth, 'idempotency-key': 'k' }, '{"first_name":"A"}')).status).toBe(201)
    const f2 = fakePool(['leads:write']); __setAgentPoolForTests(f2.pool)
    await call({ ...auth, 'idempotency-key': 'k' }, '{"first_name":"B"}')
    const claim = (f: ReturnType<typeof fakePool>) => f.log.find(q => q.text.includes('idempotency_claim'))!.values!
    expect(claim(f1)[1]).toBe('k')
    expect(claim(f1)[2]).not.toBe(claim(f2)[2])
  })

  it('a replay is flagged on the response', async () => {
    const f = fakePool(['leads:write'], { state: 'replay', status_code: 201, response: { ok: 'stored' } })
    __setAgentPoolForTests(f.pool)
    const res = await call({ ...auth, 'idempotency-key': 'k' }, '{}')
    expect(res.headers.get('idempotent-replayed')).toBe('true')
    expect(await res.json()).toEqual({ ok: 'stored' })
  })
})

describe('pgClient writes', () => {
  const rec = () => {
    const log: Q[] = []
    return { db: pgClient({ query: async (text: string, values: unknown[]) => { log.push({ text, values }); return { rows: [{ id: 1 }] } } } as never), log }
  }
  it('insert: every row, missing columns take their default, returning on request', async () => {
    const r = rec()
    await r.db.from('expenses').insert([{ a: 1, b: { x: 1 } }, { a: 2 }]).select('id').single()
    expect(r.log[0].text).toBe('insert into public."expenses" ("a", "b") values ($1, $2), ($3, default) returning "id"')
    expect(r.log[0].values).toEqual([1, '{"x":1}', 2])
  })
  it('update: WHERE placeholders first, then the SET ones; select() returns every column', async () => {
    const r = rec()
    await r.db.from('booking_supplier_status').update({ status: 'done' }).eq('id', 'x').eq('status', 'accepted').select().maybeSingle()
    expect(r.log[0].text).toBe('update public."booking_supplier_status" set "status" = $3 where "id" = $1 and "status" = $2 returning *')
    expect(r.log[0].values).toEqual(['x', 'accepted', 'done'])
  })
  it('delete and update refuse to touch every row; is() and neq() filter', async () => {
    const r = rec()
    expect(() => r.db.from('expenses').delete().sql()).toThrow()
    expect(() => r.db.from('expenses').update({ a: 1 }).sql()).toThrow()
    await r.db.from('service_booking_links').update({ revoked_at: 'now' }).eq('service_booking_id', 'x').is('revoked_at', null)
    expect(r.log[0].text).toContain('"revoked_at" is null')
    await r.db.from('expenses').delete().eq('id', 'x').neq('status', 'paid')
    expect(r.log[1].text).toBe('delete from public."expenses" where "id" = $1 and "status" is distinct from $2')
  })
})

// ---------- handlers: refusals happen before any write ----------

function fakeTx(answers: Array<[RegExp, unknown[]]> = []) {
  const log: Q[] = []
  return {
    tx: {
      query: async (text: string, values?: unknown[]) => {
        log.push({ text, values })
        for (const [re, rows] of answers) if (re.test(text)) return { rows }
        return { rows: [] }
      },
    } as never,
    log,
    wrote: () => log.some(q => /^\s*(insert|update|delete)/i.test(q.text) || /agent_record_booking_payment/.test(q.text)),
  }
}

describe('leads:write and clients:write', () => {
  it('a lead needs a first name; unknown or forbidden fields are refused', async () => {
    for (const body of [{}, { first_name: 'A', passport_type: 'normal' }, { first_name: 'A', internal_notes: 'x' }, { first_name: 'A', status: 'blocked' }]) {
      const f = fakeTx()
      const r = await createLead(f.tx, ctx, body)
      expect(r.status, JSON.stringify(body)).toBe(400)
      expect(f.wrote()).toBe(false)
    }
  })

  it('an email that is already a client: 409 with its id, nothing written', async () => {
    const f = fakeTx([[/lower\(email\)/, [{ id: 'existing' }]]])
    const r = await createLead(f.tx, ctx, { first_name: 'A', email: 'a@b.co' })
    expect(r.status).toBe(409)
    expect((r.body as { error: { client_id: string } }).error.client_id).toBe('existing')
    expect(f.wrote()).toBe(false)
  })

  it('a new lead is a lead, stamped with the agent, and its note goes in as an internal note', async () => {
    const f = fakeTx([[/insert into public.clients/, [{ id: 'new' }]]])
    const r = await createLead(f.tx, ctx, { first_name: 'Ana', last_name: 'B', lead_source: 'website', note: 'Wants Nile cruise' })
    expect(r.status).toBe(201)
    const ins = f.log.find(q => q.text.includes('insert into public.clients'))!
    const cols = ins.text.slice(ins.text.indexOf('(') + 1, ins.text.indexOf(')')).split(', ').map(c => c.replace(/"/g, ''))
    const row = Object.fromEntries(cols.map((c, i) => [c, ins.values![i]]))
    expect(row).toMatchObject({ status: 'lead', tenant_id: T, created_by: AG, full_name: 'Ana B', lead_source: 'website' })
    expect(f.log.some(q => q.text.includes('insert into public.client_notes') && q.values?.includes('Wants Nile cruise'))).toBe(true)
  })

  it('stage: never to or from blocked', async () => {
    expect((await setStage(fakeTx().tx, ctx, ID, { stage: 'blocked' })).status).toBe(400)
    const f = fakeTx([[/select id, status from public.clients/, [{ id: ID, status: 'blocked' }]]])
    expect((await setStage(f.tx, ctx, ID, { stage: 'active' })).status).toBe(409)
    expect(f.wrote()).toBe(false)
  })

  it('notes: a type from the list, on a client of the company', async () => {
    expect((await addNote(fakeTx().tx, ctx, ID, { note: 'x', note_type: 'gossip' })).status).toBe(400)
    expect((await addNote(fakeTx().tx, ctx, ID, { note: 'x' })).status).toBe(404)
  })

  it('client edits: only the allowed fields', async () => {
    expect(AGENT_CLIENT_FIELDS).not.toContain('internal_notes' as never)
    expect(AGENT_CLIENT_FIELDS).not.toContain('date_of_birth' as never)
    expect((await updateClient(fakeTx().tx, ctx, ID, { vip_status: true })).status).toBe(400)
    expect((await updateClient(fakeTx().tx, ctx, ID, {})).status).toBe(400)
  })
})

describe('quotes:write', () => {
  it('only expired or rejected; never sent or accepted', async () => {
    for (const status of ['sent', 'accepted', 'draft']) expect((await setQuoteStatus(fakeTx().tx, ctx, ID, { status })).status, status).toBe(400)
  })
  it('an accepted quote cannot be rejected; a sent one can', async () => {
    const accepted = fakeTx([[/from public.b2c_quotes/, [{ status: 'accepted' }]]])
    expect((await setQuoteStatus(accepted.tx, ctx, ID, { status: 'rejected' })).status).toBe(409)
    expect(accepted.wrote()).toBe(false)
    const sent = fakeTx([[/select status from public.b2c_quotes/, [{ status: 'sent' }]], [/update public.b2c_quotes/, [{ id: ID, status: 'rejected' }]]])
    const r = await setQuoteStatus(sent.tx, ctx, ID, { status: 'rejected' })
    expect(r.status).toBe(200)
    expect(sent.log.find(q => q.text.trim().startsWith('update public.b2c_quotes'))!.values).toEqual(['rejected', AG, ID, T])
  })
})

describe('payments:write and operations:write', () => {
  it('payment input is checked before anything runs', async () => {
    for (const body of [{ amount: 0 }, { amount: -5 }, { amount: 'x' }, { amount: 10, payment_type: 'gift' }, { amount: 10, payment_date: '1/1/26' }, { amount: 10, currency: 'USD' }]) {
      const f = fakeTx()
      expect((await recordPayment(f.tx, ctx, ID, body)).status, JSON.stringify(body)).toBe(400)
      expect(f.wrote()).toBe(false)
    }
  })
  it("the database's refusal (over the balance) becomes a 409", async () => {
    const tx = { query: async (text: string) => { if (text.includes('agent_record_booking_payment')) throw Object.assign(new Error('Payment exceeds the balance due (10)'), { code: '23514' }); return { rows: [] } } }
    expect((await recordPayment(tx as never, ctx, ID, { amount: 99 })).status).toBe(409)
  })
  it('a service line moves only to a known status', async () => {
    expect((await transitionService(fakeTx().tx, ctx, ID, ID, { to: 'teleported' })).status).toBe(400)
    expect((await transitionService(fakeTx().tx, ctx, 'x', ID, { to: 'done' })).status).toBe(400)
  })
})

describe('messages:draft', () => {
  it('needs a body and an existing conversation; never sends', async () => {
    expect((await draftReply(fakeTx().tx, ctx, ID, {})).status).toBe(400)
    expect((await draftReply(fakeTx().tx, ctx, ID, { body: 'x', send: true })).status).toBe(400)
    expect((await draftReply(fakeTx().tx, ctx, ID, { body: 'Hello' })).status).toBe(404)
  })
})
