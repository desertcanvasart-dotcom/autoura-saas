import { describe, it, expect } from 'vitest'
import type { PoolClient } from 'pg'
import type { AgentContext } from '@/lib/agents/db'
import type { AgentScope } from '@/lib/agents/scopes'
import {
  proposeIntent, cancelIntent, listIntents, quoteTarget, lineTarget, INTENT_KINDS, PROPOSE_SCOPES, MAX_OPEN_PER_COMPANY,
  type QuoteSnapshot, type LineSnapshot,
} from '@/lib/agents/intents'

// lib/agents/intents.ts — what an agent may propose (docs/integrations/APPROVAL-QUEUE.md).
// The database's own checks (487) are tested in action-intents-migration.test.ts.

const TENANT = '00000000-0000-4000-8000-00000000000a'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const QUOTE = '00000000-0000-4000-8000-0000000000c1'
const LINE = '00000000-0000-4000-8000-0000000000d1'

const ctx = (scopes: AgentScope[] = ['quotes:propose', 'suppliers:propose']): AgentContext =>
  ({ tokenId: 't', tenantId: TENANT, agentId: AGENT, agentName: 'CX', scopes })

const quote = (over: Partial<QuoteSnapshot> = {}): QuoteSnapshot => ({
  table: 'b2b_quotes', id: QUOTE, quote_number: 'BQ-1', status: 'draft', updated_at: '2026-12-01', selling_price: '1200',
  currency: 'USD', trip_name: 'Nile week', services_snapshot: [], recipient_name: 'Partner Co', email: 'p@example.com', phone: '+44 7700 900000', ...over,
})
const line = (over: Partial<LineSnapshot> = {}): LineSnapshot => ({
  id: LINE, booking_id: 'b1', status: 'pending', resource_kind: 'supplier', updated_at: '2026-12-01', supplier_id: 's1',
  supplier_name: 'Nile Boat', supplier_type: 'cruise', service_description: 'Cruise 4 nights', service_date: '2027-01-10', service_time: null,
  email: 'boat@example.com', phone_raw: '01001234567', operating_country: 'Egypt', ...over,
})

interface FakeOpts { quote?: Partial<QuoteSnapshot> | null; b2c?: boolean; line?: Partial<LineSnapshot> | null; open?: { id: string; agent_id: string } | null; count?: number }
function fakeTx(o: FakeOpts = {}) {
  const calls: { sql: string; params: unknown[] }[] = []
  const tx = {
    async query(sql: string, params: unknown[] = []) {
      calls.push({ sql, params })
      if (sql.includes('action_intents_expire_due')) return { rows: [{ action_intents_expire_due: 0 }] }
      if (sql.includes('from public.b2c_quotes')) return { rows: o.b2c && o.quote !== null ? [quote(o.quote ?? {})] : [] }
      if (sql.includes('from public.b2b_quotes')) return { rows: !o.b2c && o.quote !== null ? [quote(o.quote ?? {})] : [] }
      if (sql.includes('from public.booking_supplier_status')) return { rows: o.line === null ? [] : [line(o.line ?? {})] }
      if (sql.includes("status = 'proposed'") && sql.includes('kind = $2')) return { rows: o.open ? [o.open] : [] }
      if (sql.includes('count(*)')) return { rows: [{ n: o.count ?? 0 }] }
      if (sql.startsWith('insert into public.action_intents')) return { rows: [{ id: 'new-intent', status: 'proposed' }] }
      throw new Error(`unexpected query: ${sql}`)
    },
  }
  return { tx: tx as unknown as PoolClient, calls }
}
const inserted = (calls: { sql: string; params: unknown[] }[]) => calls.find(c => c.sql.startsWith('insert into public.action_intents'))
const code = (r: { body: unknown }) => (r.body as { error?: { code?: string } }).error?.code

describe('what can be proposed', () => {
  it('each kind is proposed with its own permission, and those are the routes\' permissions', () => {
    expect(INTENT_KINDS['quote.send'].scope).toBe('quotes:propose')
    expect(INTENT_KINDS['supplier.request'].scope).toBe('suppliers:propose')
    expect([...PROPOSE_SCOPES].sort()).toEqual(['messages:draft', 'quotes:propose', 'suppliers:propose'])
  })
})

describe('quoteTarget', () => {
  it('sends to the partner on file; the preview shows the price and what is unpriced', () => {
    const r = quoteTarget(quote({ services_snapshot: [{ unpriced: true, service_name: 'Guide' }] }), 'email')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.target.payload).toEqual({ quote_type: 'b2b', quote_id: QUOTE, channel: 'email', recipient: 'p@example.com' })
    expect(r.target.preview).toMatchObject({ selling_price: 1200, currency: 'USD', complete: false, unpriced_services: 1, recipient: 'p@example.com' })
  })

  it('refuses a quote that is accepted or cancelled, or whose recipient has no address for the channel', () => {
    for (const status of ['accepted', 'rejected', 'expired', 'cancelled']) expect(quoteTarget(quote({ status }), 'email')).toMatchObject({ ok: false, code: 'not_sendable' })
    expect(quoteTarget(quote({ email: '  ' }), 'email')).toMatchObject({ ok: false, code: 'no_recipient' })
    expect(quoteTarget(quote({ phone: null }), 'whatsapp')).toMatchObject({ ok: false, code: 'no_recipient' })
  })

  it('the fingerprint changes when the price, status, recipient or record changes', () => {
    const fp = (q: Partial<QuoteSnapshot>) => { const r = quoteTarget(quote(q), 'email'); return r.ok ? r.target.fingerprint : '' }
    const base = fp({})
    for (const change of [{ selling_price: 1300 }, { status: 'sent' }, { email: 'q@example.com' }, { updated_at: '2026-12-02' }, { currency: 'EUR' }]) {
      expect(fp(change), JSON.stringify(change)).not.toBe(base)
    }
  })
})

describe('lineTarget', () => {
  it('asks the supplier on file; WhatsApp uses the number as the request route would', () => {
    const r = lineTarget(line(), 'whatsapp')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.target.payload).toEqual({ booking_id: 'b1', line_id: LINE, channel: 'whatsapp', recipient: '201001234567', reminder: false })
    expect(r.target.preview).toMatchObject({ supplier_name: 'Nile Boat', reminder: false })
  })

  it('a line already asked becomes a reminder', () => {
    const r = lineTarget(line({ status: 'requested' }), 'email')
    expect(r.ok && r.target.payload.reminder).toBe(true)
  })

  it('refuses own-team lines, answered lines, lines with nobody chosen, and missing contacts', () => {
    expect(lineTarget(line({ resource_kind: 'own' }), 'email')).toMatchObject({ ok: false, code: 'own_team' })
    expect(lineTarget(line({ status: 'confirmed' }), 'email')).toMatchObject({ ok: false, code: 'answered' })
    expect(lineTarget(line({ supplier_id: null, supplier_name: '' }), 'email')).toMatchObject({ ok: false, code: 'no_supplier' })
    expect(lineTarget(line({ email: null }), 'email')).toMatchObject({ ok: false, code: 'no_recipient' })
    expect(lineTarget(line({ phone_raw: null }), 'whatsapp')).toMatchObject({ ok: false, code: 'no_recipient' })
  })
})

describe('proposeIntent', () => {
  const body = { kind: 'quote.send', target_id: QUOTE, channel: 'email', reason: 'Client asked for the price today.' }

  it('stores what will run, the preview and the agent\'s reason, stamped with the agent', async () => {
    const { tx, calls } = fakeTx()
    const r = await proposeIntent(tx, ctx(), body)
    expect(r.status).toBe(201)
    const ins = inserted(calls)!
    expect(ins.params.slice(0, 6)).toEqual([TENANT, AGENT, 'CX', 'quote.send', 'b2b_quotes', QUOTE])
    expect(JSON.parse(ins.params[6] as string)).toMatchObject({ recipient: 'p@example.com', channel: 'email' })
    expect(ins.params[9]).toBe('Client asked for the price today.')
    expect(calls[0].sql).toContain('action_intents_expire_due')
  })

  it('finds a B2C quote too', async () => {
    const { tx, calls } = fakeTx({ b2c: true, quote: { table: 'b2c_quotes' } })
    expect((await proposeIntent(tx, ctx(), body)).status).toBe(201)
    expect(inserted(calls)!.params[4]).toBe('b2c_quotes')
  })

  it('the agent cannot name a recipient or anything else', async () => {
    const { tx, calls } = fakeTx()
    const r = await proposeIntent(tx, ctx(), { ...body, recipient: 'attacker@example.com' })
    expect(r.status).toBe(400)
    expect(code(r)).toBe('unknown_field')
    expect(inserted(calls)).toBeUndefined()
  })

  it('needs the kind\'s own permission', async () => {
    const { tx } = fakeTx()
    const r = await proposeIntent(tx, ctx(['suppliers:propose']), body)
    expect(r.status).toBe(403)
  })

  it('checks kind, id, channel and reason', async () => {
    for (const bad of [{ kind: 'payment.refund' }, { target_id: 'nope' }, { channel: 'sms' }, { reason: 'x'.repeat(501) }, { reason: 5 }]) {
      const { tx } = fakeTx()
      expect((await proposeIntent(tx, ctx(), { ...body, ...bad })).status, JSON.stringify(bad)).toBe(400)
    }
  })

  it('404 for a record outside the company; 409 when the record can\'t be sent', async () => {
    expect((await proposeIntent(fakeTx({ quote: null }).tx, ctx(), body)).status).toBe(404)
    expect((await proposeIntent(fakeTx({ quote: { status: 'accepted' } }).tx, ctx(), body)).status).toBe(409)
    expect((await proposeIntent(fakeTx({ line: { resource_kind: 'own' } }).tx, ctx(), { kind: 'supplier.request', target_id: LINE, channel: 'email' })).status).toBe(409)
  })

  it('one open proposal per record: the agent learns its own id, not another agent\'s', async () => {
    const mine = await proposeIntent(fakeTx({ open: { id: 'i1', agent_id: AGENT } }).tx, ctx(), body)
    expect(mine.status).toBe(409)
    expect((mine.body as { error: { intent_id: string | null } }).error.intent_id).toBe('i1')
    const theirs = await proposeIntent(fakeTx({ open: { id: 'i2', agent_id: 'other' } }).tx, ctx(), body)
    expect((theirs.body as { error: { intent_id: string | null } }).error.intent_id).toBeNull()
  })

  it(`stops at ${MAX_OPEN_PER_COMPANY} open proposals in the company`, async () => {
    const r = await proposeIntent(fakeTx({ count: MAX_OPEN_PER_COMPANY }).tx, ctx(), body)
    expect(r.status).toBe(429)
  })
})

describe('listIntents / cancelIntent', () => {
  it('lists only this agent\'s, and checks the status filter', async () => {
    const calls: unknown[][] = []
    const tx = { async query(_s: string, p: unknown[]) { calls.push(p); return { rows: [] } } } as unknown as PoolClient
    expect((await listIntents(tx, ctx(), new URL('http://x/api/v1/intents?status=proposed'))).status).toBe(200)
    expect(calls[0]).toEqual([TENANT, AGENT, 50, 'proposed'])
    expect((await listIntents(tx, ctx(), new URL('http://x/api/v1/intents?status=whatever'))).status).toBe(400)
  })

  it('withdraws only a proposal still waiting', async () => {
    const tx = (status: string | null) => ({
      async query(sql: string) {
        if (sql.startsWith('select status')) return { rows: status ? [{ status }] : [] }
        return { rows: [{ id: QUOTE, status: 'cancelled' }] }
      },
    }) as unknown as PoolClient
    expect((await cancelIntent(tx('proposed'), ctx(), QUOTE, {})).status).toBe(200)
    expect((await cancelIntent(tx('approved'), ctx(), QUOTE, {})).status).toBe(409)
    expect((await cancelIntent(tx(null), ctx(), QUOTE, {})).status).toBe(404)
    expect((await cancelIntent(tx('proposed'), ctx(), QUOTE, { status: 'approved' })).status).toBe(400)
  })
})
