import { describe, it, expect } from 'vitest'
import fs from 'fs'
import { approveIntent, checkDecidable, confirmSent, rejectIntent, requiredRole, type ApprovalStore, type Executors, type IntentRow, type Person } from '@/lib/approvals/decide'
import { quoteTarget, lineTarget, fpTime, fpMoney, type QuoteSnapshot, type LineSnapshot } from '@/lib/agents/intents'

// lib/approvals/decide.ts — a person approves or rejects an agent's proposal
// (docs/integrations/APPROVAL-QUEUE.md, stage B).

const T = '00000000-0000-4000-8000-00000000000a'
const NOW = new Date('2026-12-02T12:00:00Z')

const quote = (over: Partial<QuoteSnapshot> = {}): QuoteSnapshot => ({
  table: 'b2b_quotes', id: 'q1', quote_number: 'BQ-1', status: 'draft', updated_at: '2026-12-01 10:00:00.123456+00', selling_price: '1200.00',
  currency: 'USD', trip_name: 'Nile', services_snapshot: [], recipient_name: 'P', email: 'p@example.com', phone: '+447700900000', ...over,
})
const line = (over: Partial<LineSnapshot> = {}): LineSnapshot => ({
  id: 'l1', booking_id: 'b1', status: 'pending', resource_kind: 'supplier', updated_at: '2026-12-01 10:00:00+00', supplier_id: 's1',
  supplier_name: 'Boat', supplier_type: 'cruise', service_description: 'Cruise', service_date: '2027-01-10', service_time: null,
  email: 'boat@example.com', phone_raw: '+201001234567', operating_country: 'Egypt', ...over,
})

function intentFor(kind: 'quote.send' | 'supplier.request', channel: 'email' | 'whatsapp', over: Partial<IntentRow> = {}): IntentRow {
  const built = kind === 'quote.send' ? quoteTarget(quote(), channel) : lineTarget(line(), channel)
  if (!built.ok) throw new Error('fixture')
  return {
    id: 'i1', tenant_id: T, agent_id: 'a1', agent_name: 'CX', kind, target_table: built.target.targetTable, target_id: kind === 'quote.send' ? 'q1' : 'l1',
    payload: built.target.payload, preview: built.target.preview, target_fingerprint: built.target.fingerprint, reason: null,
    status: 'proposed', expires_at: '2026-12-09T12:00:00Z', result: null, ...over,
  }
}

function fakes(intent: IntentRow | null, now: { quote?: QuoteSnapshot | null; line?: LineSnapshot | null; claimWins?: boolean; expired?: boolean } = {}) {
  const log: string[] = []
  const parts: string[] = []
  const finished: Record<string, unknown>[] = []
  const claimed: Record<string, unknown>[] = []
  const store: ApprovalStore = {
    async getIntent() { return intent },
    async claim(_t, _id, to, decision) {
      claimed.push({ to, ...decision })
      return now.claimWins === false ? null : { ...intent!, status: to }
    },
    async finish(_t, _id, from, patch) { finished.push({ from, ...patch }) },
    // The re-read comes back through Supabase: ISO times and numbers, not Postgres text.
    async quote() { return now.quote === undefined ? quote({ updated_at: '2026-12-01T10:00:00.123456+00:00', selling_price: 1200 }) : now.quote },
    async line() { return now.line === undefined ? line({ updated_at: '2026-12-01T10:00:00+00:00' }) : now.line },
  }
  const run: Executors = {
    async expiredPrices(input) { return now.expired && !input.confirmed.includes('k1') ? { status: 422, json: { success: false, error: 'old', expired: [{ key: 'k1' }] } } : null },
    async sendQuote(channel, input) { log.push(`quote:${channel}:${input.to}:${input.allowIncomplete}`); parts.push(input.parts); return { ok: true, status: 200, json: { success: true } } },
    async emailSupplier(input) { log.push(`supplier:email:${input.to}`); return { ok: true, detail: { emailed: input.to } } },
    async prepareSupplierWhatsApp(input) { log.push(`supplier:wa:${input.to}`); return { ok: true, whatsapp_url: `https://wa.me/${input.to}`, message: 'm' } },
    async markSupplierSent() { log.push('supplier:sent'); return { ok: true, detail: { reminded: false } } },
  }
  return { store, run, log, parts, finished, claimed }
}

const manager: Person = { id: 'u1', name: 'Mona', role: 'manager', tenantId: T }
const member: Person = { id: 'u2', name: 'Sam', role: 'member', tenantId: T }
const viewer: Person = { id: 'u3', name: 'Vi', role: 'viewer', tenantId: T }

describe('fingerprints agree across the two ways a record is read', () => {
  it('times and money', () => {
    expect(fpTime('2026-12-01 10:00:00.123456+00')).toBe(fpTime('2026-12-01T10:00:00.123456+00:00'))
    expect(fpTime('2026-12-01 12:00:00+02')).toBe(fpTime('2026-12-01T10:00:00Z'))
    expect(fpTime('2026-12-01 10:00:00.1+00')).not.toBe(fpTime('2026-12-01 10:00:00.2+00'))
    expect(fpMoney('1200.00')).toBe(fpMoney(1200))
  })
})

describe('prices used outside their dates', () => {
  it('ask the approver before the proposal is claimed, then it goes', async () => {
    const intent = intentFor('quote.send', 'email')
    const f = fakes(intent, { expired: true })
    expect(await approveIntent(f.store, f.run, manager, intent, {}, NOW)).toMatchObject({ status: 422, body: { code: 'expired_prices', expired: [{ key: 'k1' }] } })
    expect([f.log, f.claimed, f.finished]).toEqual([[], [], []])
    expect((await approveIntent(f.store, f.run, manager, intent, { confirm_expired: ['k1'] }, NOW)).status).toBe(200)
    expect(f.log).toHaveLength(1)
  })
})

describe('who may decide', () => {
  it('the role the Send button needs: b2b quotes and supplier requests are managers\', b2c quotes any staff', () => {
    expect(requiredRole(intentFor('quote.send', 'email'))).toBe('manage')
    expect(requiredRole({ kind: 'quote.send', payload: { quote_type: 'b2c' } })).toBe('staff')
    expect(requiredRole(intentFor('supplier.request', 'email'))).toBe('manage')
  })

  it('refuses someone who couldn\'t do it themselves, a decided or missing proposal, and expires an overdue one', async () => {
    expect(await checkDecidable(fakes(intentFor('quote.send', 'email')).store, member, 'i1', NOW)).toMatchObject({ ok: false, outcome: { status: 403 } })
    expect(await checkDecidable(fakes(intentFor('quote.send', 'email')).store, viewer, 'i1', NOW)).toMatchObject({ ok: false, outcome: { status: 403 } })
    expect(await checkDecidable(fakes(intentFor('quote.send', 'email', { status: 'rejected' })).store, manager, 'i1', NOW)).toMatchObject({ ok: false, outcome: { status: 409 } })
    expect(await checkDecidable(fakes(null).store, manager, 'i1', NOW)).toMatchObject({ ok: false, outcome: { status: 404 } })
    const old = fakes(intentFor('quote.send', 'email', { expires_at: '2026-12-01T00:00:00Z' }))
    expect(await checkDecidable(old.store, manager, 'i1', NOW)).toMatchObject({ ok: false, outcome: { body: { code: 'expired' } } })
    expect(old.finished).toEqual([{ from: 'proposed', status: 'expired' }])
    expect(await checkDecidable(fakes(intentFor('quote.send', 'email')).store, manager, 'i1', NOW)).toMatchObject({ ok: true })
  })
})

describe('approving a quote', () => {
  it('sends exactly what was proposed, as the person, and records it', async () => {
    const f = fakes(intentFor('quote.send', 'email'))
    const r = await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), { note: 'ok' }, NOW)
    expect(r.status).toBe(200)
    expect(f.log).toEqual(['quote:email:p@example.com:false'])
    expect(f.claimed[0]).toMatchObject({ to: 'approved', decided_by: 'u1', decided_by_name: 'Mona', decision_note: 'ok', edited: false })
    expect(f.finished.at(-1)).toMatchObject({ from: 'approved', status: 'executed' })
  })

  it('nothing is sent when the quote changed since it was proposed — the proposal fails', async () => {
    for (const changed of [quote({ selling_price: 1300 }), quote({ email: 'new@example.com' }), quote({ status: 'accepted' }), null]) {
      const f = fakes(intentFor('quote.send', 'email'), { quote: changed })
      const r = await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), {}, NOW)
      expect(r.status).toBe(409)
      expect(f.log).toEqual([])
      expect(f.claimed).toEqual([])
      expect(f.finished[0]).toMatchObject({ from: 'proposed', status: 'failed' })
    }
  })

  it('switching the channel sends to the number on file and is recorded as the one edit', async () => {
    const f = fakes(intentFor('quote.send', 'email'))
    const r = await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), { channel: 'whatsapp' }, NOW)
    expect(r.status).toBe(200)
    expect(f.log).toEqual(['quote:whatsapp:+447700900000:false'])
    expect(f.claimed[0]).toMatchObject({ edited: true, edit_diff: { channel: { from: 'email', to: 'whatsapp' } } })
  })

  it('an unknown channel is refused', async () => {
    const f = fakes(intentFor('quote.send', 'email'))
    expect((await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), { channel: 'sms' }, NOW)).status).toBe(400)
  })

  it('a quote with unpriced services waits for "send anyway" — still proposed, so it can be approved again', async () => {
    const gaps = [{ unpriced: true, service_name: 'Guide' }]
    const intent = (() => { const b = quoteTarget(quote({ services_snapshot: gaps }), 'email'); if (!b.ok) throw 0; return { ...intentFor('quote.send', 'email'), payload: b.target.payload, preview: b.target.preview, target_fingerprint: b.target.fingerprint } })()
    const f = fakes(intent, { quote: quote({ updated_at: '2026-12-01T10:00:00.123456+00:00', selling_price: 1200, services_snapshot: gaps }) })
    const r = await approveIntent(f.store, f.run, manager, intent, {}, NOW)
    expect(r.status).toBe(422)
    expect(f.claimed).toEqual([])
    expect(f.finished).toEqual([])
    const again = await approveIntent(f.store, f.run, manager, intent, { allow_incomplete: true }, NOW)
    expect(again.status).toBe(200)
    expect(f.log).toEqual(['quote:email:p@example.com:true'])
  })

  it('two people approving at once: only the one who claims it sends', async () => {
    const f = fakes(intentFor('quote.send', 'email'), { claimWins: false })
    const r = await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), {}, NOW)
    expect(r.status).toBe(409)
    expect(f.log).toEqual([])
  })

  it('a send that fails marks the proposal failed with the reason', async () => {
    const f = fakes(intentFor('quote.send', 'email'))
    f.run.sendQuote = async () => ({ ok: false, status: 422, json: { success: false, error: 'Not sent: bounced before' } })
    const r = await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), {}, NOW)
    expect(r.status).toBe(422)
    expect(f.finished.at(-1)).toMatchObject({ status: 'failed', error: 'Not sent: bounced before' })
    f.run.sendQuote = async () => { throw new Error('Resend down') }
    const t = await approveIntent(f.store, f.run, manager, intentFor('quote.send', 'email'), {}, NOW)
    expect(t.status).toBe(500)
    expect(f.finished.at(-1)).toMatchObject({ status: 'failed', error: 'Resend down' })
  })
})

describe('approving a supplier request', () => {
  it('by email: sent now, done', async () => {
    const f = fakes(intentFor('supplier.request', 'email'))
    const r = await approveIntent(f.store, f.run, manager, intentFor('supplier.request', 'email'), {}, NOW)
    expect(r.status).toBe(200)
    expect(f.log).toEqual(['supplier:email:boat@example.com'])
    expect(f.finished.at(-1)).toMatchObject({ status: 'executed' })
  })

  it('by WhatsApp: the chat is ready in the person\'s own WhatsApp; done when they say it went', async () => {
    const intent = intentFor('supplier.request', 'whatsapp')
    const f = fakes(intent)
    const r = await approveIntent(f.store, f.run, manager, intent, {}, NOW)
    expect(r).toMatchObject({ status: 200, body: { status: 'approved', whatsapp_url: 'https://wa.me/201001234567' } })
    expect(f.finished.at(-1)).toMatchObject({ status: 'approved' })

    const approved = { ...intent, status: 'approved', result: { ran: intent.payload, whatsapp_url: 'x' } }
    const g = fakes(approved)
    expect((await confirmSent(g.store, g.run, manager, 'i1', NOW)).status).toBe(200)
    expect(g.log).toEqual(['supplier:sent'])
    expect(g.finished.at(-1)).toMatchObject({ from: 'approved', status: 'executed' })
    // Only that state waits to be marked sent; and only someone who could ask the supplier.
    expect((await confirmSent(fakes(intent).store, g.run, manager, 'i1', NOW)).status).toBe(409)
    expect((await confirmSent(fakes(approved).store, g.run, member, 'i1', NOW)).status).toBe(403)
  })

  it('nothing is sent when the line was answered or the supplier changed', async () => {
    for (const changed of [line({ status: 'confirmed' }), line({ supplier_id: 's2' }), line({ email: 'other@example.com' })]) {
      const f = fakes(intentFor('supplier.request', 'email'), { line: changed })
      expect((await approveIntent(f.store, f.run, manager, intentFor('supplier.request', 'email'), {}, NOW)).status).toBe(409)
      expect(f.log).toEqual([])
    }
  })
})

describe('rejecting', () => {
  it('records the person and their note; refuses if someone else already decided', async () => {
    const f = fakes(intentFor('quote.send', 'email'))
    expect((await rejectIntent(f.store, manager, intentFor('quote.send', 'email'), { note: 'Wrong client' }, NOW)).status).toBe(200)
    expect(f.claimed[0]).toMatchObject({ to: 'rejected', decided_by: 'u1', decision_note: 'Wrong client' })
    const g = fakes(intentFor('quote.send', 'email'), { claimWins: false })
    expect((await rejectIntent(g.store, manager, intentFor('quote.send', 'email'), {}, NOW)).status).toBe(409)
  })
})

describe('routes', () => {
  const src = (f: string) => fs.readFileSync(f, 'utf8')
  it('approving a quote applies the Send buttons\' limits; every decision checks first', () => {
    const approve = src('app/api/approvals/[id]/approve/route.ts')
    expect(approve).toContain('checkDecidable(')
    expect(approve).toMatch(/sendGuard\(channel === 'email' \? 'email' : 'messaging'\)/)
    expect(approve.indexOf('checkDecidable(')).toBeLessThan(approve.indexOf('approveIntent('))
    expect(src('app/api/approvals/[id]/reject/route.ts')).toContain('checkDecidable(')
  })

  it('the Send buttons and approvals run the same code', () => {
    expect(src('app/api/quotes/[type]/[id]/send/route.ts')).toContain('sendQuoteEmail(')
    expect(src('app/api/quotes/[type]/[id]/send-whatsapp/route.ts')).toContain('sendQuoteWhatsApp(')
    const store = src('lib/approvals/store.ts')
    expect(store).toContain('sendQuoteEmail')
    expect(store).toContain('emailRequest(userDb')
    expect(store).toContain('markRequestSent(userDb')
  })
})

describe('what an approved quote send carries (migration 498)', () => {
  const b2cQuote = quote({ table: 'b2c_quotes' })
  const b2c = (channel: 'email' | 'whatsapp', payload: Record<string, unknown> = {}): IntentRow => {
    const built = quoteTarget(b2cQuote, channel)
    if (!built.ok) throw new Error('fixture')
    return {
      ...intentFor('quote.send', channel), target_table: 'b2c_quotes',
      payload: { ...built.target.payload, ...payload }, preview: built.target.preview, target_fingerprint: built.target.fingerprint,
    }
  }
  const store = (i: IntentRow) => fakes(i, { quote: quote({ table: 'b2c_quotes', updated_at: '2026-12-01T10:00:00.123456+00:00', selling_price: 1200 }) })

  it('the channel default when nobody chose: both by email, the page by WhatsApp', async () => {
    for (const [channel, parts] of [['email', 'both'], ['whatsapp', 'page']] as const) {
      const i = b2c(channel)
      const f = store(i)
      const r = await approveIntent(f.store, f.run, manager, i, {}, NOW)
      expect(r.status).toBe(200)
      expect(f.parts).toEqual([parts])
    }
  })

  it("the agent's choice, then the approver's, recorded as an edit", async () => {
    const i = b2c('email', { parts: 'pdf' })
    let f = store(i)
    await approveIntent(f.store, f.run, manager, i, {}, NOW)
    expect(f.parts).toEqual(['pdf'])
    f = store(i)
    await approveIntent(f.store, f.run, manager, i, { parts: 'page' }, NOW)
    expect(f.parts).toEqual(['page'])
    expect(f.claimed[0]).toMatchObject({ edited: true, edit_diff: { parts: { from: 'pdf', to: 'page' } } })
  })

  it('a partner rate sheet is always the PDF, and nonsense is refused', async () => {
    const i = intentFor('quote.send', 'whatsapp')
    const f = fakes(i)
    await approveIntent(f.store, f.run, manager, i, { parts: 'page' }, NOW)
    expect(f.parts).toEqual(['pdf'])
    expect((await approveIntent(fakes(i).store, fakes(i).run, manager, i, { parts: 'fax' }, NOW)).status).toBe(400)
  })
})
