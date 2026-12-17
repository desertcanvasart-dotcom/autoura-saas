import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { PoolClient } from 'pg'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { RateRow, RateTarget } from '@/lib/rate-requests/core'

// The hotel agent (docs/plans/AGENT-RATE-REQUESTS.md, stages B and C): what it
// may propose, what a person approves, and that no email leaves before that.

const T = '00000000-0000-4000-8000-00000000000a', AGENT = '00000000-0000-4000-8000-0000000000a9'
const TASK = '00000000-0000-4000-8000-0000000000b1', TRIP = '00000000-0000-4000-8000-0000000000b2', REQ = '00000000-0000-4000-8000-0000000000b3'
const OWN = '00000000-0000-4000-8000-0000000000c1', ALT = '00000000-0000-4000-8000-0000000000c2', LINE = '00000000-0000-4000-8000-0000000000d1'

const mail = vi.hoisted(() => ({ sent: [] as Array<{ to: string; subject: string; html: string; replyTo?: string }>, ok: true }))
vi.mock('@/lib/email-send', () => ({ sendMail: async (m: { to: string; subject: string; html: string }) => { mail.sent.push(m); return mail.ok ? { success: true } : { success: false, error: 'down' } } }))
vi.mock('@/lib/notifications', () => ({ notifyUserOnce: vi.fn(async () => {}), bellSnippet: (t: string) => t ?? '' }))
const store = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/lib/supabase-server', () => ({ adminDb: () => store.db, createAdminClient: () => store.db, requireAuth: async () => ({ error: 'no', status: 401 }) }))
const trip = vi.hoisted(() => ({ rows: [] as unknown[], alts: [] as unknown[] }))
vi.mock('@/lib/rate-requests/server', () => ({
  loadRateRows: async () => ({ trip: { id: 'trip', itinerary_code: 'TE-1042', start_date: '2027-03-12', guests: 2 }, rows: trip.rows }),
  alternativesFor: async () => trip.alts,
  templateFor: async (_d: unknown, _t: unknown, kind: 'hotel' | 'cruise') => (await import('@/lib/rate-requests/core')).DEFAULT_TEMPLATES[kind],
  senderFor: async (_d: unknown, _t: unknown, u: { name?: string } | null) => ({ sender: { agent_name: u?.name ?? 'Mona', company_name: 'Demo Travel', company_phone: '+20 100' }, replyTo: 'office@example.com', mailboxConnected: true, tenant: {} }),
}))

import { proposeIntent, cleanMessage, lineNoticeTarget, type LineSnapshot } from '@/lib/agents/intents'
import { namesClient, rateFollowUpTarget, rateRequestTarget, stayKey } from '@/lib/agents/rate-intents'
import { readSummary, rateRequestDetail } from '@/lib/agents/rate-requests'
import { approveIntent, previewIntent, requiredRole, type ApprovalStore, type Executors, type IntentRow, type Person } from '@/lib/approvals/decide'
import { supplierMail } from '@/lib/approvals/supplier-mail'
import { followUp, matchRateReplies } from '@/lib/rate-requests/send'
import { systemPrompt } from '@/lib/agents/runtime/run'
import { toolsFor } from '@/lib/agents/runtime/tools'
import type { AgentContext } from '@/lib/agents/db'

type Row = Record<string, unknown>
/** A small in-memory stand-in for the service client: eq / neq / in / gte filters, insert, update. */
function memory(tables: Record<string, Row[]>) {
  const writes: Array<{ table: string; op: string; value: Row }> = []
  const from = (table: string) => {
    let rows = [...(tables[table] ?? [])]
    let patch: Row | null = null
    const done = () => { if (patch) { for (const r of rows) Object.assign(r, patch); writes.push({ table, op: 'update', value: patch }); patch = null } return { data: rows, error: null } }
    const q: Record<string, unknown> = {}
    Object.assign(q, {
      select: () => q, order: () => q, limit: () => q, gte: () => q,
      eq: (c: string, v: unknown) => { rows = rows.filter(r => r[c] === v); return q },
      neq: (c: string, v: unknown) => { rows = rows.filter(r => r[c] !== v); return q },
      update: (v: Row) => { patch = v; return q },
      insert: (v: Row) => { const r = { id: 'new', ...v }; (tables[table] ??= []).push(r); rows = [r]; writes.push({ table, op: 'insert', value: v }); return q },
      maybeSingle: async () => ({ data: done().data[0] ?? null, error: null }),
      single: async () => ({ data: done().data[0] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown) => ok(done()),
    })
    return q
  }
  return { db: { from } as unknown as SupabaseClient, writes, tables }
}

const target = (over: Partial<RateTarget> = {}): RateTarget => ({ rate_table: 'accommodation_rates', rate_id: OWN, supplier_id: 's1', name: 'Nile View Hotel', email: 'res@nileview.example', edit_link: '/rates/hotels', room_type: null, board: null, ...over })
const row = (over: Partial<RateRow> = {}): RateRow => ({
  key: 'hotel:own:2027-03-12', kind: 'hotel', label: 'Nile View Hotel (bb)', city: 'Aswan', rate_table: 'accommodation_rates', rate_id: OWN, tier: 'standard',
  details: { check_in: '2027-03-12', check_out: '2027-03-15', nights: 3, guests: 2, room_details: '1 double room', meal_plan: 'Bed and breakfast' }, target: target(), ...over,
})
const request = (over: Row = {}): Row => ({
  id: REQ, tenant_id: T, task_id: TASK, itinerary_id: TRIP, row_key: row().key, rate_id: OWN, supplier_name: 'Nile View Hotel', recipient_email: 'res@nileview.example',
  reference: 'RQ-ABCDE', status: 'answered', reply_due_at: '2026-12-01T00:00:00Z', reminded_at: null, subject: 'Availability [RQ-ABCDE]', body: 'Dear team', created_by: 'u1',
  replies: [{ message_id: 'm1', snippet: 'We have rooms' }], messages: [], is_alternative: false, sent_at: '2026-12-01T00:00:00Z', ...over,
})

const ctx: AgentContext = { tokenId: 't', tenantId: T, agentId: AGENT, agentName: 'Desk agent', scopes: ['suppliers:propose', 'tasks:read', 'tasks:write'] } as never
function agentTx(o: { task?: Row | null; reach?: boolean } = {}) {
  const inserts: unknown[][] = []
  const tx = { async query(sql: string, params: unknown[] = []) {
    if (sql.includes('expire_due')) return { rows: [] }
    if (sql.startsWith('select 1 from public.tasks') || sql.startsWith('select linked_type')) return { rows: o.task === null ? [] : [o.task ?? { linked_type: 'itinerary', linked_id: TRIP }] }
    if (sql.includes('from public.rate_requests r')) return { rows: o.reach === false ? [] : [{ itinerary_id: TRIP }] }
    if (sql.includes('count(*)')) return { rows: [{ n: 0 }] }
    if (sql.includes('kind = $2')) return { rows: [] }
    if (sql.startsWith('insert into public.action_intents')) { inserts.push(params); return { rows: [{ id: 'i1' }] } }
    throw new Error(`unexpected: ${sql}`)
  } }
  return { tx: tx as unknown as PoolClient, inserts }
}
const code = (r: { body: unknown }) => (r.body as { error?: { code?: string } }).error?.code

beforeEach(() => { mail.sent = []; mail.ok = true; trip.rows = [row()]; trip.alts = [target({ rate_id: ALT, name: 'Cataract Inn', email: 'res@cataract.example' })]; store.db = memory({ itineraries: [{ id: TRIP, tenant_id: T, client_name: 'Yuki Tanaka' }] }).db })

describe('proposing a rate request', () => {
  const ask = { kind: 'rate.request', task_id: TASK, target_id: OWN, row_key: row().key }

  it('the app fills in the address, dates, guests and rooms; nothing is sent', async () => {
    const f = agentTx()
    const r = await proposeIntent(f.tx, ctx, ask)
    expect(r.status).toBe(201)
    const payload = JSON.parse(f.inserts[0][6] as string)
    expect(payload).toMatchObject({ channel: 'email', recipient: 'res@nileview.example', details: row().details, is_alternative: false, reference: expect.stringMatching(/^RQ-/) })
    expect(f.inserts[0][11]).toBe(stayKey(TRIP, row().key))
    expect(mail.sent).toEqual([])
  })

  it('the agent can\'t set an address, dates or wording', async () => {
    for (const extra of [{ recipient: 'x@evil.example' }, { details: {} }, { check_in: '2027-01-01' }]) expect((await proposeIntent(agentTx().tx, ctx, { ...ask, ...extra })).status).toBe(400)
    expect((await proposeIntent(agentTx().tx, ctx, { ...ask, message: 'Hi' })).status).toBe(400)
  })

  it('only for its own task, a stay of that trip, and a hotel of that stay', async () => {
    expect((await proposeIntent(agentTx({ task: null }).tx, ctx, ask)).status).toBe(404)
    expect(code(await proposeIntent(agentTx({ task: { linked_type: 'client', linked_id: 'x' } }).tx, ctx, ask))).toBe('no_trip')
    expect(code(await proposeIntent(agentTx().tx, ctx, { ...ask, row_key: 'other' }))).toBe('no_stay')
    expect(code(await proposeIntent(agentTx().tx, ctx, { ...ask, target_id: LINE }))).toBe('not_for_stay')
    expect((await proposeIntent(agentTx().tx, ctx, { ...ask, task_id: undefined })).status).toBe(400)
    expect((await proposeIntent(agentTx().tx, { ...ctx, scopes: ['tasks:read'] } as never, ask)).status).toBe(403)
  })

  it('not without an email on file, nor twice for the same stay', async () => {
    trip.rows = [row({ target: target({ email: null }) })]
    expect(code(await proposeIntent(agentTx().tx, ctx, ask))).toBe('no_recipient')
    trip.rows = [row()]
    store.db = memory({ rate_requests: [request({ status: 'declined' })] }).db
    expect(code(await proposeIntent(agentTx().tx, ctx, ask))).toBe('already_asked')
    store.db = memory({ rate_requests: [request({ status: 'cancelled' })] }).db
    expect((await proposeIntent(agentTx().tx, ctx, ask)).status).toBe(201)
  })

  it('at most 3 alternatives per stay, counting those sent and those waiting', async () => {
    const alt = { ...ask, target_id: ALT }
    expect((await proposeIntent(agentTx().tx, ctx, alt)).status).toBe(201)
    store.db = memory({
      rate_requests: [request({ rate_id: 'a1', is_alternative: true }), request({ rate_id: 'a2', is_alternative: true })],
      action_intents: [{ tenant_id: T, kind: 'rate.request', status: 'proposed', target_key: stayKey(TRIP, row().key), target_id: 'a3', payload: { is_alternative: true } }],
    }).db
    expect(code(await proposeIntent(agentTx().tx, ctx, alt))).toBe('enough_alternatives')
  })
})

describe('proposing a reminder or a reply', () => {
  it('a reminder only once the time is up, and only once', async () => {
    const now = new Date('2026-12-02T00:00:00Z')
    const built = (over: Row) => rateFollowUpTarget(memory({ rate_requests: [request({ replies: [], ...over })] }).db, T, 'rate.remind', REQ, { message: null, expectsAnswer: true }, now)
    expect(await built({ status: 'sent' })).toMatchObject({ ok: true })
    expect(await built({ status: 'sent', reply_due_at: '2026-12-03T00:00:00Z' })).toMatchObject({ ok: false, code: 'not_due' })
    expect(await built({ status: 'no_reply', reminded_at: '2026-12-01T00:00:00Z' })).toMatchObject({ ok: false, code: 'already_reminded' })
    expect(await built({ status: 'answered' })).toMatchObject({ ok: false, code: 'not_due' })
  })

  it('a reply only to a hotel that answered, never with the client\'s name, only on its own tasks', async () => {
    store.db = memory({ itineraries: [{ id: TRIP, tenant_id: T, client_name: 'Yuki Tanaka' }], rate_requests: [request()] }).db
    const say = (message: string, o = {}) => proposeIntent(agentTx(o).tx, ctx, { kind: 'rate.reply', target_id: REQ, message, task_id: TASK })
    expect((await say('Two guests, one double room.')).status).toBe(201)
    expect(code(await say('The room is for Ms Tanaka.'))).toBe('client_name')
    expect(code(await say('Hello', { reach: false }))).toBe('not_found')
    expect((await say('')).status).toBe(400)
    store.db = memory({ rate_requests: [request({ replies: [] })] }).db
    expect(code(await say('Hello'))).toBe('no_answer_yet')
  })

  it('names and words are checked plainly', () => {
    expect(namesClient('For YUKI  TANAKA, please', 'Yuki Tanaka')).toBe(true)
    expect(namesClient('A double room, please', 'Yuki Tanaka')).toBe(false)
    expect(namesClient('Best regards', null)).toBe(false)
    expect(cleanMessage('Dear {{supplier_name}}').ok).toBe(false)
    expect(cleanMessage('x'.repeat(3001)).ok).toBe(false)
  })
})

describe('writing about a booked service', () => {
  const line = (over: Partial<LineSnapshot> = {}): LineSnapshot => ({
    id: LINE, booking_id: 'b1', status: 'confirmed', resource_kind: 'supplier', updated_at: '2026-12-01', supplier_id: 's1', supplier_name: 'Nile View', supplier_type: 'hotel',
    service_description: '2 nights', service_date: '2027-03-12', service_time: null, email: 'res@nileview.example', phone_raw: null, operating_country: 'Egypt', requested_at: '2026-12-01', ...over,
  })
  it('"no longer needed" only for a line a person cancelled after it was asked', () => {
    expect(lineNoticeTarget('supplier.cancel', line(), null)).toMatchObject({ ok: false, code: 'not_cancelled' })
    expect(lineNoticeTarget('supplier.cancel', line({ status: 'cancelled', requested_at: null }), null)).toMatchObject({ ok: false, code: 'not_cancelled' })
    expect(lineNoticeTarget('supplier.cancel', line({ status: 'cancelled' }), null)).toMatchObject({ ok: true })
  })
  it('a message needs an address and is not for your own team', () => {
    expect(lineNoticeTarget('supplier.message', line(), 'Hello')).toMatchObject({ ok: true, target: { payload: { message: 'Hello', recipient: 'res@nileview.example' } } })
    expect(lineNoticeTarget('supplier.message', line({ email: null }), 'Hello')).toMatchObject({ ok: false, code: 'no_recipient' })
    expect(lineNoticeTarget('supplier.message', line({ resource_kind: 'own' }), 'Hello')).toMatchObject({ ok: false, code: 'own_team' })
  })
})

describe('a person approves', () => {
  const staff: Person = { id: 'u1', name: 'Mona', role: 'member', tenantId: T }
  async function setup(kind: 'rate.request' | 'rate.reply', requests: Row[] = []) {
    const m = memory({ rate_requests: requests, itineraries: [{ id: TRIP, tenant_id: T, start_date: '2027-03-12' }] })
    const build = (reference?: string) => kind === 'rate.request'
      ? rateRequestTarget(m.db, T, { taskId: TASK, itineraryId: TRIP, rowKey: row().key, rateId: OWN, reference })
      : rateFollowUpTarget(m.db, T, 'rate.reply', REQ, { message: 'Two guests.', expectsAnswer: true })
    const built = await build('RQ-ABCDE')
    if (!built.ok) throw new Error(built.message)
    const t = built.target
    const intent: IntentRow = { id: 'i1', tenant_id: T, agent_id: AGENT, agent_name: 'Desk agent', kind, target_table: t.targetTable, target_id: kind === 'rate.request' ? OWN : REQ, payload: t.payload, preview: t.preview, target_fingerprint: t.fingerprint, reason: null, status: 'proposed', expires_at: '2099-01-01', result: null, task_id: TASK }
    const finished: Row[] = [], claims: Row[] = []
    const s = {
      getIntent: async () => intent, claim: async (_t: string, _i: string, to: string, d: object) => { claims.push({ to, ...d }); return intent },
      finish: async (_t: string, _i: string, from: string, p: object) => { finished.push({ from, ...p }) }, rate: () => build(String(t.payload.reference)),
    } as unknown as ApprovalStore
    const run = { supplierMail: (i: IntentRow, p: Row) => supplierMail({ admin: m.db, userDb: m.db, actor: { tenantId: T, userId: 'u1', userLabel: null }, user: { id: 'u1', name: 'Mona' } as never }, i, p) } as unknown as Executors
    return { m, intent, s, run, finished, claims }
  }

  it('any staff member may, as with "Ask for rates"; a message about a booking needs a manager', () => {
    expect(requiredRole({ kind: 'rate.request', payload: {} })).toBe('staff')
    expect(requiredRole({ kind: 'supplier.message', payload: {} })).toBe('manage')
  })

  it('the email shown is the email sent, signed by them, and recorded as the agent\'s request', async () => {
    const x = await setup('rate.request')
    const shown = await previewIntent(x.s, x.run, staff, x.intent, {})
    expect(mail.sent).toEqual([]); expect(x.claims).toEqual([]); expect(x.m.writes).toEqual([])
    const [email] = shown.body.preview as Array<{ to: string; subject: string; html: string }>
    expect((await approveIntent(x.s, x.run, staff, x.intent, {})).status).toBe(200)
    expect(mail.sent).toHaveLength(1)
    expect(mail.sent[0]).toMatchObject(email)
    expect(email.subject).toContain('[RQ-ABCDE]')
    expect(email.html).toContain('Mona')
    expect(x.m.writes.find(w => w.op === 'insert')!.value).toMatchObject({ reference: 'RQ-ABCDE', agent_id: AGENT, created_by: 'u1', task_id: TASK, status: 'sent' })
    expect(x.finished.at(-1)).toMatchObject({ status: 'executed' })
  })

  it('nothing goes when the trip changed or someone asked meanwhile', async () => {
    const x = await setup('rate.request')
    trip.rows = [row({ details: { ...row().details, guests: 4 } })]
    expect((await approveIntent(x.s, x.run, staff, x.intent, {})).status).toBe(409)
    const y = await (trip.rows = [row()], setup('rate.request'))
    y.m.tables.rate_requests.push(request())
    expect((await approveIntent(y.s, y.run, staff, y.intent, {})).status).toBe(409)
    expect(mail.sent).toEqual([])
  })

  it('the approver may change the agent\'s own words, and that is recorded; company wording can\'t be changed here', async () => {
    const x = await setup('rate.reply', [request()])
    expect((await approveIntent(x.s, x.run, staff, x.intent, { message: 'Two adults, one double.' })).status).toBe(200)
    expect(mail.sent[0].html).toContain('Two adults, one double.')
    expect(mail.sent[0].subject).toBe('Re: Availability [RQ-ABCDE]')
    expect(x.claims[0]).toMatchObject({ edited: true, edit_diff: { message: { from: 'Two guests.', to: 'Two adults, one double.' } } })
    expect(x.m.tables.rate_requests[0]).toMatchObject({ status: 'sent', messages: [{ body: 'Two adults, one double.', sent_by: 'u1' }] })
    const y = await setup('rate.request')
    expect((await approveIntent(y.s, y.run, staff, y.intent, { message: 'Hi' })).status).toBe(400)
  })

  it('a new answer makes a waiting reply out of date', async () => {
    const x = await setup('rate.reply', [request()])
    ;(x.m.tables.rate_requests[0].replies as unknown[]).push({ message_id: 'm2' })
    expect((await approveIntent(x.s, x.run, staff, x.intent, {})).status).toBe(409)
    expect(mail.sent).toEqual([])
  })

  it('a failed send says so and records no request', async () => {
    const x = await setup('rate.request')
    mail.ok = false
    expect((await approveIntent(x.s, x.run, staff, x.intent, {})).status).toBe(502)
    expect(x.m.writes.some(w => w.op === 'insert')).toBe(false)
    expect(x.finished.at(-1)).toMatchObject({ status: 'failed' })
  })
})

describe('answers', () => {
  it('a thank-you does not start the clock again', async () => {
    const m = memory({ rate_requests: [request()] })
    const ready = await followUp(m.db, T, null, REQ, { message: 'Thank you.', expectsAnswer: false })
    if (!ready.ok) throw new Error(ready.error)
    expect(mail.sent).toEqual([])
    expect(await ready.send()).toMatchObject({ ok: true })
    expect(m.tables.rate_requests[0].status).toBe('answered')
  })

  it('a matched reply is stamped with when it was matched, which wakes the agent', async () => {
    const m = memory({ rate_requests: [request({ status: 'sent', replies: [] })] })
    expect(await matchRateReplies(m.db, T, [{ messageId: 'm9', subject: 'Re: [RQ-ABCDE]', fromEmail: 'a@b.example', snippet: 'Yes', inbound: true, receivedAt: '2020-01-01T00:00:00Z' }])).toBe(1)
    expect(Date.now() - Date.parse(String(m.tables.rate_requests[0].last_reply_at))).toBeLessThan(60_000)
  })

  it('the agent reads the new words of an answer, not the quoted request', async () => {
    const tx = { query: async (sql: string) => sql.includes('email_messages')
      ? { rows: [{ gmail_message_id: 'm1', body_text: 'EUR 90 per night.\n\nOn Mon, 1 Dec 2026 Demo wrote:\n> Dear team', attachments: [{ filename: 'rates.pdf' }] }] }
      : { rows: [{ ...request(), reply_due_at: new Date('2026-12-01'), details: {}, agent_summary: null }] } } as unknown as PoolClient
    const r = await rateRequestDetail(tx, ctx, REQ)
    expect((r.body as { data: { answers: unknown[] } }).data.answers).toEqual([{ received_at: null, supplier_wrote: 'EUR 90 per night.', attached_files: ['rates.pdf'] }])
  })

  it('a summary keeps only known, short fields', () => {
    expect(readSummary({ availability: 'available', price: ' EUR 90 ' })).toEqual({ ok: true, summary: { availability: 'available', price: 'EUR 90' } })
    expect(readSummary({ availability: 'yes' }).ok).toBe(false)
    expect(readSummary({ availability: 'available', status: 'cancelled' }).ok).toBe(false)
    expect(readSummary({ availability: 'available', price: 'x'.repeat(301) }).ok).toBe(false)
  })
})

describe('the agent\'s run', () => {
  it('offers the hotel tools and rules only with the permission to propose supplier emails', () => {
    const names = (s: string[]) => toolsFor(s).map(t => t.name)
    expect(names(['suppliers:propose'])).toEqual(expect.arrayContaining(['propose', 'get_rate_requests', 'read_rate_answers', 'summarise_rate_answer']))
    expect(names(['tasks:read', 'tasks:write'])).not.toContain('get_rate_requests')
    const prompt = (scopes: string[]) => systemPrompt({ id: 'a', name: 'X', scopes: scopes as never, instructions: null }, 'Demo', '2026-12-17')
    expect(prompt(['suppliers:propose'])).toContain('Never accept a price')
    expect(prompt(['tasks:read'])).not.toContain('Never accept a price')
  })
})
