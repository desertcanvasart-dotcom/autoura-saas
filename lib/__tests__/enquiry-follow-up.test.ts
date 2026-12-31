import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import type { PoolClient } from 'pg'
import type { CaseFacts } from '@/lib/sales/stage'

// The enquiry agent, stage A (docs/plans/ENQUIRY-AGENT.md): when a request
// needs somebody, its one task, what the agent reads, and the approved
// WhatsApp follow-up it may propose.

type Row = Record<string, unknown>
const state = vi.hoisted(() => ({ rows: {} as Record<string, Record<string, unknown>[]>, broken: null as string | null, bells: [] as unknown[], sent: [] as unknown[] }))
function db() {
  const from = (t: string) => {
    let rows = state.rows[t] ?? []
    let change: Row | null = null
    const q: Row = {}
    const keep = (f: (r: Row) => boolean) => { rows = rows.filter(f); return q }
    const settle = () => {
      if (state.broken === t) return { data: null, error: { message: 'down' } }
      if (change) rows.forEach(r => Object.assign(r, change))
      return { data: rows, error: null }
    }
    Object.assign(q, {
      select: () => q, limit: () => q, or: () => q, range: async () => settle(),
      order: (c: string, o?: { ascending?: boolean }) => { if (o?.ascending === false) rows = [...rows].sort((a, b) => String(b[c]).localeCompare(String(a[c]))); return q },
      eq: (c: string, v: unknown) => keep(r => !(c in r) || r[c] === v), in: (c: string, v: unknown[]) => keep(r => v.includes(r[c])),
      gte: (c: string, v: string) => keep(r => Date.parse(String(r[c])) >= Date.parse(v)),
      update: (v: Row) => { change = v; return q },
      insert: (v: Row) => { const row = { id: `new-${(state.rows[t] ??= []).length}`, created_at: NOW.toISOString(), ...v }; state.rows[t].push(row); rows = [row]; return q },
      maybeSingle: async () => ({ ...settle(), data: state.broken === t ? null : rows[0] ?? null }), single: async () => ({ ...settle(), data: rows[0] ?? null }),
      then: (r: (v: unknown) => void) => r(settle()),
    })
    return q
  }
  return { from, rpc: (_n: string, a: Row) => { const q = from('cases') as { eq: (c: string, v: unknown) => unknown }; return a.p_case_id ? q.eq('id', a.p_case_id) : q } }
}
vi.mock('@/lib/supabase-server', () => ({ createAdminClient: () => db(), adminDb: () => db() }))
vi.mock('@/lib/notifications', () => ({ createNotification: async (n: unknown) => { state.bells.push(n) }, notifyTeam: async (n: unknown) => { state.bells.push(n) }, notifyUserOnce: async (n: unknown) => { state.bells.push(n) } }))
vi.mock('@/lib/whatsapp', () => ({ providerForTenant: async () => 'twilio', sendWhatsAppTemplate: async (m: unknown) => { state.sent.push(m); return { success: true, messageId: 'SM1' } } }))
vi.mock('@/lib/inbox/who-replied', () => ({ assignOnReply: async () => {} }))

import { enquiryStep, touches, type Clock, type Talk } from '@/lib/enquiries/step'
import { loadEnquiries, type Enquiry } from '@/lib/enquiries/load'
import { MAX_NEW_A_DAY, syncEnquiryTasks } from '@/lib/enquiries/tasks'
import { taskEnquiry } from '@/lib/agents/enquiry'
import { proposeIntent } from '@/lib/agents/intents'
import { followUpTarget } from '@/lib/whatsapp/follow-up'
import { approveIntent, requiredRole, type IntentRow } from '@/lib/approvals/decide'
import { approvalExecutors, approvalStore } from '@/lib/approvals/store'
import { toolsFor } from '@/lib/agents/runtime/tools'
import { systemPrompt } from '@/lib/agents/runtime/run'

const NOW = new Date('2026-12-17T12:00:00Z')
const ago = (days: number) => new Date(NOW.getTime() - days * 864e5).toISOString()
const clock: Clock = { now: NOW, today: '2026-12-17', timeZone: 'UTC', hours: { days: [0, 1, 2, 3, 4, 5, 6], start: '09:00', end: '18:00' } }
const facts = (over: Partial<CaseFacts> = {}): CaseFacts => ({
  id: 'case1', client_id: 'c1', client_name: 'Demo Person', opened_at: ago(10), source: 'whatsapp', assigned_to: null, first_reply_at: ago(9),
  manual_quote_amount: null, manual_quote_currency: null, manual_quoted_at: null, closed_as: null, closed_at: null, lost_reason: null, lost_note: null,
  conversation_id: 'u1', last_inbound_at: ago(9), awaiting_reply_since: null, booking: null, itinerary: null, quotes: [], enquiry: null, brief: null, ...over,
})
const talk = (over: Partial<Talk> = {}): Talk => ({ lastInbound: ago(9), ours: [], blocked: false, ...over })
const quote = (over: Row = {}) => ({ id: 'q', number: 'Q-1', status: 'sent', total: 100, currency: 'USD', travellers: 2, created_at: ago(5), sent_at: ago(4), viewed_at: null, declined_at: null, decline_reason: null, ...over }) as never

describe('when a request needs somebody', () => {
  const step = (f: Partial<CaseFacts>, t: Partial<Talk> = {}) => enquiryStep(facts(f), talk(t), clock)

  it('follows up 3 days after we wrote, again 7 days later, and never a third time', () => {
    expect(step({}, { ours: [ago(2.9)] })).toBeNull()
    expect(step({}, { ours: [ago(3.1)] })).toMatchObject({ do: 'follow_up', number: 1 })
    expect(step({}, { ours: [ago(8), ago(5)] })).toBeNull()
    expect(step({}, { lastInbound: ago(15), ours: [ago(14), ago(7.1)] })).toMatchObject({ do: 'follow_up', number: 2 })
    expect(step({}, { lastInbound: ago(20), ours: [ago(19), ago(15), ago(8)] })).toBeNull()
  })
  it('messages sent together count as one time', () => {
    expect(touches([ago(4), ago(4.1), ago(4.3)]).count).toBe(1)
    expect(touches([ago(4), ago(1)]).count).toBe(2)
  })
  it('a quote that went out counts as writing', () => {
    expect(step({ awaiting_reply_since: ago(9), quotes: [quote()] }, { ours: [ago(4)] })).toMatchObject({ do: 'follow_up', number: 1 })
  })
  it('answers someone who waited 8 working hours', () => {
    expect(step({ awaiting_reply_since: ago(0.1) })).toBeNull()
    expect(step({ awaiting_reply_since: ago(2) }, { lastInbound: ago(2) })).toMatchObject({ do: 'answer' })
    expect(step({ first_reply_at: null, opened_at: ago(2), last_inbound_at: ago(2) }, { lastInbound: ago(2) })).toMatchObject({ do: 'answer' })
  })
  it('leaves alone: 21 quiet days, blocked, booked, closed, a yes, a no', () => {
    const silent = { ours: [ago(4)] }
    expect(step({}, { lastInbound: ago(30), ours: [ago(22)] })).toBeNull()
    expect(step({ awaiting_reply_since: ago(25) }, { lastInbound: ago(25) })).toBeNull()
    expect(step({}, { ...silent, blocked: true })).toBeNull()
    expect(step({ closed_as: 'lost' }, silent)).toBeNull()
    expect(step({ booking: { status: 'pending_deposit', start_date: '2027-03-01', end_date: '2027-03-08' } as never }, silent)).toBeNull()
    expect(step({ quotes: [quote({ status: 'accepted' })] }, silent)).toBeNull()
    expect(step({ quotes: [quote({ declined_at: ago(3.5) })] }, silent)).toBeNull()
  })
})

describe('ready to price', () => {
  const asked = (over: Row = {}) => ({ id: 'q1', tour: 'Demo Day Tour', dates: { from: '2027-02-15' }, travellers: 2, adults: 2, children: 0, page: null, message: null, at: ago(1), ...over }) as never
  const step = (over: Row = {}, f: Partial<CaseFacts> = {}, saved = true) => enquiryStep(facts({ enquiry: asked(over), ...f }), talk({ lastInbound: null }), clock, saved)
  it('a saved day tour, one day and the adults are known', () => {
    expect(step()).toEqual({ do: 'quote', key: 'quote:q1', since: ago(1) })
    expect(step({ dates: { from: '2027-02-15', to: '2027-02-15' } })?.do).toBe('quote')
  })
  it('not when something is missing, children travel, or somebody priced it', () => {
    for (const over of [{ dates: { from: '2027-02-15', to: '2027-02-20' } }, { dates: { month: '2027-02' } }, { dates: { from: '2026-12-17' } }, { children: 1 }, { adults: null, travellers: null }, { tour: null }, { at: ago(8) }]) {
      expect(step(over)?.do, JSON.stringify(over)).not.toBe('quote')
    }
    expect(step({}, { quotes: [quote({ status: 'draft', sent_at: null })] })?.do).not.toBe('quote')
    expect(step({}, { manual_quoted_at: ago(0.5) })?.do).not.toBe('quote')
    expect(step({}, {}, false)?.do).not.toBe('quote')
  })
})

describe('reading the records', () => {
  beforeEach(() => {
    state.broken = null
    state.rows = {
      tenants: [{ id: 't', timezone: 'UTC', working_hours: null }], cases: [facts() as never], whatsapp_blocked_numbers: [],
      unified_conversations: [{ id: 'u1', client_id: 'c1', whatsapp_conversation_id: 'w1', contact_phone: '+15005550001', last_inbound_at: ago(9), last_outbound_at: ago(4) }],
      whatsapp_messages: [
        { id: 'a', conversation_id: 'w1', direction: 'outbound', sent_at: ago(10), created_at: ago(10), status: 'read' },
        { id: 'b', conversation_id: 'w1', direction: 'outbound', sent_at: ago(4), created_at: ago(4), status: 'read' },
        { id: 'c', conversation_id: 'w1', direction: 'outbound', sent_at: ago(1), created_at: ago(1), status: 'failed' },
      ], email_messages: [],
    }
  })
  it('counts only what reached them since they wrote', async () => {
    const [e] = await loadEnquiries(db() as never, 't', NOW)
    expect(e.talk.ours).toEqual([ago(4)])
    expect(e.step).toMatchObject({ do: 'follow_up', number: 1 })
  })
  it('a blocked number is left alone', async () => {
    state.rows.whatsapp_blocked_numbers = [{ phone_number: '+15005550001' }]
    expect((await loadEnquiries(db() as never, 't', NOW))[0].step).toBeNull()
  })
  it('somebody who asked us to stop is not followed up; a question of theirs since is answered', async () => {
    state.rows.clients = [{ id: 'c1', do_not_contact: true, do_not_contact_at: ago(5) }]
    expect((await loadEnquiries(db() as never, 't', NOW))[0].step).toBeNull()
    state.rows.clients[0].do_not_contact_at = ago(12)
    expect((await loadEnquiries(db() as never, 't', NOW))[0].step).toMatchObject({ do: 'follow_up' })
    // A new request on the website after that is writing to us too.
    state.rows.clients[0].do_not_contact_at = ago(5)
    state.rows.cases = [facts({ enquiry: { id: 'q9', tour: null, dates: null, travellers: null, adults: null, children: null, page: null, message: null, at: ago(2) } as never }) as never]
    expect((await loadEnquiries(db() as never, 't', NOW))[0].talk.stopped).toBe(false)
    state.broken = 'clients'
    await expect(loadEnquiries(db() as never, 't', NOW)).rejects.toThrow(/who asked us to stop: down/)
  })
  it('finds the one variation of the day tour a website request names', async () => {
    const at = ago(1)
    Object.assign(state.rows, {
      cases: [facts({ enquiry: { id: 'q1', tour: 'Demo Day Tour', dates: { from: '2027-02-15' }, travellers: 2, adults: 2, children: 0, page: null, message: null, at } }) as never],
      publish_enquiries: [{ id: 'q1', tour_template_id: 'tt' }], tour_templates: [{ id: 'tt', template_name: 'Demo Day Tour', is_active: true, duration_days: 1 }],
      tour_variations: [{ id: 'v1', template_id: 'tt', is_active: true }],
    })
    const load = async () => (await loadEnquiries(db() as never, 't', NOW))[0]
    expect(await load()).toMatchObject({ step: { do: 'quote' }, savedTour: { variation_id: 'v1' } })
    state.rows.tour_variations.push({ id: 'v2', template_id: 'tt', is_active: true })
    expect((await load()).savedTour).toBeNull()
    state.rows.tour_variations.pop()
    state.rows.tour_templates[0].duration_days = 8
    expect((await load()).savedTour).toBeNull()
  })
  it('stops when messages cannot be read, instead of guessing', async () => {
    state.broken = 'whatsapp_messages'
    await expect(loadEnquiries(db() as never, 't', NOW)).rejects.toThrow(/WhatsApp messages: down/)
  })
})

describe('one task per request', () => {
  const seat = { id: 's1', tenant_id: 't', department_id: 'd', holder_member_id: null, holder_agent_id: 'a1', takes_enquiries: true }
  const enquiry = (n: number, over: Partial<Enquiry> = {}): Enquiry => ({
    facts: facts({ id: `case${n}`, client_id: `c${n}` }), talk: talk({ ours: [ago(4)] }), conversations: [], step: { do: 'follow_up', key: `follow_up:1:${n}`, number: 1, since: ago(4 + n / 100) }, ...over })
  const go = (list: Enquiry[]) => syncEnquiryTasks(db() as never, 't', list, NOW)
  beforeEach(() => { state.rows = { tasks: [], seats: [seat] }; state.broken = null; state.bells = [] })

  it('opens it once, for the holder of the seat, and closes it when a message goes or they write', async () => {
    expect(await go([enquiry(1)])).toEqual({ opened: 1, closed: 0, failed: 0 })
    expect(await go([enquiry(1)])).toEqual({ opened: 0, closed: 0, failed: 0 })
    expect(state.rows.tasks).toHaveLength(1)
    expect(state.rows.tasks[0]).toMatchObject({ title: 'Follow up Demo Person', assigned_agent_id: 'a1', assigned_to: null, linked_type: 'client', linked_id: 'c1', service_type: 'enquiry' })
    expect(await go([enquiry(1, { step: null })])).toMatchObject({ closed: 1 })
    expect(state.rows.tasks[0]).toMatchObject({ status: 'done', notes: expect.stringContaining('A message went to the customer') })
  })
  it('a task somebody closed stays closed, until the next follow-up is due', async () => {
    await go([enquiry(1)])
    state.rows.tasks[0].status = 'done'
    expect((await go([enquiry(1)])).opened).toBe(0)
    expect((await go([enquiry(1, { step: { do: 'follow_up', key: 'follow_up:2:1', number: 2, since: ago(7.5) } })])).opened).toBe(1)
  })
  it('something else now: the same task, and its agent is woken', async () => {
    await go([enquiry(1)])
    await go([enquiry(1, { step: { do: 'answer', key: 'answer:9', since: ago(1) } })])
    expect(state.rows.tasks).toHaveLength(1)
    expect(state.rows.tasks[0]).toMatchObject({ title: 'Answer Demo Person', woken_at: NOW.toISOString(), needs_person: false })
  })
  it(`at most ${MAX_NEW_A_DAY} new ones a day, those who wait for us first`, async () => {
    const list = Array.from({ length: 14 }, (_, i) => enquiry(i + 1))
    list[13].step = { do: 'answer', key: 'answer:1', since: ago(6) }
    expect((await go(list)).opened).toBe(MAX_NEW_A_DAY)
    expect(state.rows.tasks[0].title).toBe('Answer Demo Person')
    expect((await go(list)).opened).toBe(0)
  })
  it('opens nothing without a seat or a holder; a person hears about theirs', async () => {
    state.rows.seats = []
    expect((await go([enquiry(1)])).opened).toBe(0)
    state.rows.seats = [{ ...seat, holder_agent_id: null }]
    expect((await go([enquiry(1)])).opened).toBe(0)
    state.rows.seats = [{ ...seat, holder_agent_id: null, holder_member_id: 'm1' }]
    await go([enquiry(1)])
    expect(state.rows.tasks[0]).toMatchObject({ assigned_to: 'm1', assigned_agent_id: null })
    expect(state.bells).toHaveLength(1)
  })
  it('no seat, alerts on: the person who has the request, else open to all and the owner is told', async () => {
    Object.assign(state.rows, { seats: [], team_members: [{ id: 'm1', tenant_id: 't', is_active: true }, { id: 'gone', tenant_id: 't', is_active: false }] })
    const list = [
      enquiry(1, { facts: facts({ id: 'case1', client_id: 'c1', assigned_to: 'm1' }) }),
      enquiry(2, { conversations: [{ id: 'u2', assigned_team_member_id: 'm1' }] as never }),
      enquiry(3), enquiry(4, { facts: facts({ id: 'case4', client_id: 'c4', assigned_to: 'gone' }) })]
    expect((await syncEnquiryTasks(db() as never, 't', list, NOW, true)).opened).toBe(4)
    expect(Object.fromEntries(state.rows.tasks.map(t => [t.linked_id, t.assigned_to]))).toEqual({ c1: 'm1', c2: 'm1', c3: null, c4: null })
    expect(state.rows.tasks[0]).toMatchObject({ seat_id: null, department_id: null, assigned_agent_id: null })
    expect(state.bells.filter(b => (b as Row).team_member_id === 'm1')).toHaveLength(2)
    expect(state.bells.filter(b => String((b as Row).roles) === 'owner')).toHaveLength(2)
    expect((await syncEnquiryTasks(db() as never, 't', list, NOW, true)).opened).toBe(0)
  })
  it('alerts on, and an agent in the seat: the agent, as before', async () => {
    await syncEnquiryTasks(db() as never, 't', [enquiry(1, { facts: facts({ client_id: 'c1', assigned_to: 'm1' }) })], NOW, true)
    expect(state.rows.tasks[0]).toMatchObject({ assigned_agent_id: 'a1', assigned_to: null, seat_id: 's1' })
    expect(state.bells).toHaveLength(0)
  })
})

// ---------- The agent and its proposal ----------
const U = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const ctx = (scopes = ['messages:read', 'messages:draft']) => ({ tenantId: 't', agentId: U(9), agentName: 'Follower', scopes }) as never
const SID = `HX${'a'.repeat(32)}`
function live() {
  state.sent = []
  state.broken = null
  state.rows = {
    tenants: [{ id: 't', timezone: 'UTC', working_hours: null }],
    whatsapp_templates: [['en', 'Hello {{1}}, are you still thinking about Egypt?'], ['es', 'Hola {{1}}']].map(([language, body]) => ({ purpose: 'follow_up', language, body, fields: ['first_name'], content_sid: SID, status: 'approved' })),
    whatsapp_consent_events: [],
    cases: [facts({ id: U(4) }) as never], whatsapp_blocked_numbers: [], clients: [{ id: 'c1', preferred_language: 'Spanish' }],
    unified_conversations: [{ id: U(7), client_id: 'c1', whatsapp_conversation_id: U(8), contact_phone: '+15005550001', last_inbound_at: rel(9), last_outbound_at: rel(4) }],
    whatsapp_conversations: [{ id: U(8), phone_number: '15005550001', client_name: 'Demo Person', client_id: 'c1' }],
    whatsapp_messages: [
      { id: 'i', conversation_id: U(8), direction: 'inbound', sent_at: rel(9), created_at: rel(9), status: 'received' },
      { id: 'o', conversation_id: U(8), direction: 'outbound', sent_at: rel(4), created_at: rel(4), status: 'read' }],
    email_messages: [], communication_threads: [], communication_drafts: [],
  }
}
/** These read the real clock. */
const rel = (days: number) => new Date(Date.now() - days * 864e5).toISOString()
function tx(o: { task?: object | null } = {}) {
  const inserted: unknown[][] = []
  return { inserted, query: async (sql: string, p: unknown[]) => {
    if (sql.includes('from public.tasks')) return { rows: o.task === null ? [] : [o.task ?? { service_type: 'enquiry', linked_id: 'c1', generation_snapshot: { enquiry: { case_id: U(4), key: 'k' } } }] }
    if (sql.includes('from public.whatsapp_conversations')) return { rows: [{ ok: 1 }] }
    if (sql.startsWith('insert into public.action_intents')) { inserted.push(p); return { rows: [{ id: U(6) }] } }
    if (sql.includes('count(*)')) return { rows: [{ n: 0 }] }
    return { rows: [] }
  } } as unknown as PoolClient & { inserted: unknown[][] }
}

describe('what the agent reads', () => {
  beforeEach(live)
  const read = async (o = {}) => { const r = await taskEnquiry(tx(o), ctx(), U(5)); return { status: r.status, data: (r.body as { data: Row }).data } }

  it('after 24 hours on WhatsApp: the approved message, in their language first', async () => {
    const r = await read()
    expect(r.data).toMatchObject({ to_do: 'follow_up', follow_up_number: 1, write: { how: 'propose', kind: 'whatsapp.follow_up', target_id: U(8), conversation_id: U(7) } })
    expect((r.data.write as { templates: unknown[] }).templates[0]).toEqual({ language: 'es', text: 'Hola Demo' })
  })
  it('a customer with email gets a draft in that conversation', async () => {
    Object.assign(state.rows.unified_conversations[0], { whatsapp_conversation_id: null })
    state.rows.email_messages = [{ id: 'e', unified_conversation_id: U(7), direction: 'outbound', sent_at: rel(4), created_at: rel(4) }]
    expect((await read()).data.write).toEqual({ how: 'draft_reply', conversation_id: U(7), channel: 'email' })
  })
  it('no approved message, or never heard from: a person', async () => {
    state.rows.whatsapp_templates.forEach(t => { t.status = 'paused' })
    expect((await read()).data.write).toMatchObject({ how: 'person', why: expect.stringContaining('approved') })
  })
  it('nothing to do once they wrote', async () => {
    Object.assign(state.rows.unified_conversations[0], { last_inbound_at: rel(0.01) })
    expect((await read()).data.to_do).toBe('nothing')
  })
  it('says when a draft already waits', async () => {
    state.rows.communication_threads = [{ id: 'th' }]
    state.rows.communication_drafts = [{ thread_id: 'th', agent_id: null, status: 'pending', created_at: rel(1), draft_body: 'x' }]
    expect((await read()).data.drafts_waiting).toMatchObject([{ by: 'Copilot' }])
  })
  it('only its own enquiry task', async () => {
    expect((await read({ task: null })).status).toBe(404)
    expect((await read({ task: { service_type: 'trip_check', linked_id: 'x', generation_snapshot: {} } })).status).toBe(409)
  })
  it('the tool and its rules come with the messages permissions', () => {
    expect(toolsFor(['messages:read']).map(t => t.name)).toContain('get_enquiry')
    const prompt = (scopes: string[]) => systemPrompt({ id: 'a', name: 'A', scopes: scopes as never, instructions: null }, 'Co', '2026-12-17')
    expect(prompt(['messages:read', 'messages:draft'])).toContain('Never offer a discount')
    expect(prompt(['messages:read'])).not.toContain('get_enquiry')
  })
})

describe('proposing the approved WhatsApp message', () => {
  beforeEach(live)
  const body = { kind: 'whatsapp.follow_up', target_id: U(8), task_id: U(5), language: 'en', reason: 'Silent for 4 days' }
  const code = (r: { body: unknown }) => (r.body as { error?: { code: string } }).error?.code

  it('the app fills in the number and the words', async () => {
    const t = tx()
    expect((await proposeIntent(t, ctx(), body)).status).toBe(201)
    expect(JSON.parse(t.inserted[0][6] as string)).toEqual({ conversation_id: U(8), channel: 'whatsapp', recipient: '+15005550001', language: 'en' })
    expect(JSON.parse(t.inserted[0][7] as string)).toMatchObject({ message: 'Hello Demo, are you still thinking about Egypt?', inbox_id: U(7) })
    expect(state.sent).toEqual([])
  })
  it('not its own words, nor without a language, the permission or a template', async () => {
    expect((await proposeIntent(tx(), ctx(), { ...body, message: 'Hi' })).status).toBe(400)
    expect((await proposeIntent(tx(), ctx(), { ...body, language: 'xx' })).status).toBe(400)
    expect((await proposeIntent(tx(), ctx(['messages:read']), body)).status).toBe(403)
    expect(code(await proposeIntent(tx(), ctx(), { ...body, language: 'ja' }))).toBe('no_template')
  })
  it('not while a normal message can go, nor to a blocked number', async () => {
    state.rows.whatsapp_messages[0].created_at = rel(0.1)
    expect(code(await proposeIntent(tx(), ctx(), body))).toBe('window_open')
    live()
    state.rows.whatsapp_blocked_numbers = [{ phone_number: '+15005550001' }]
    expect(code(await proposeIntent(tx(), ctx(), body))).toBe('blocked')
  })
  it('not to somebody who asked to stop, until they write again', async () => {
    const said = (kind: string, days: number) => ({ tenant_id: 't', phone_number: '+15005550001', kind, happened_at: rel(days), created_at: rel(days) })
    state.rows.whatsapp_consent_events = [said('opt_in', 20), said('opt_out', 9)]
    expect(code(await proposeIntent(tx(), ctx(), body))).toBe('stopped')
    state.rows.whatsapp_consent_events.push(said('opt_in', 5))
    expect((await proposeIntent(tx(), ctx(), body)).status).toBe(201)
  })

  const intent = async (): Promise<IntentRow> => {
    const b = await followUpTarget(db() as never, 't', U(8), 'en')
    if (!b.ok) throw new Error(b.message)
    const row = { id: U(6), tenant_id: 't', agent_id: U(9), agent_name: 'F', kind: 'whatsapp.follow_up', target_table: 'whatsapp_conversations', target_id: U(8), payload: b.target.payload, preview: b.target.preview, target_fingerprint: b.target.fingerprint, reason: null, status: 'proposed', expires_at: rel(-5), result: null }
    state.rows.action_intents = [row]
    return row
  }
  const person = { id: 'u1', name: 'Demo', role: 'member', tenantId: 't' }
  const run = () => approvalExecutors(db() as never, db() as never, { tenantId: 't', userId: 'u1', userLabel: null }, 'https://app.example.com', { id: 'u1' } as never)

  it('any staff member may approve; it goes once and is kept in the conversation', async () => {
    const i = await intent()
    expect(requiredRole(i)).toBe('staff')
    const r = await approveIntent(approvalStore(db() as never), run(), person, i, {})
    expect(r).toMatchObject({ status: 200, body: { status: 'executed' } })
    expect(state.sent).toEqual([expect.objectContaining({ to: '+15005550001', text: 'Hello Demo, are you still thinking about Egypt?' })])
    expect(state.rows.whatsapp_messages.at(-1)).toMatchObject({ direction: 'outbound', sent_by: 'u1', metadata: { template: 'follow_up' } })
  })
  it('not sent when they, or a colleague, wrote in the meantime', async () => {
    for (const direction of ['inbound', 'outbound']) {
      live()
      const i = await intent()
      state.rows.whatsapp_messages.push({ id: 'n', conversation_id: U(8), direction, created_at: rel(2), sent_at: rel(2), status: 'x' })
      expect(await approveIntent(approvalStore(db() as never), run(), person, i, {})).toMatchObject({ status: 409, body: { code: 'changed' } })
      expect(state.sent).toEqual([])
    }
  })
  it('has no text to edit', async () => {
    expect((await approveIntent(approvalStore(db() as never), run(), person, await intent(), { message: 'Other words' })).status).toBe(400)
  })
})

it('migration 538 runs twice; one seat per company, one open task per customer, and the new proposal', async () => {
  const pg = new PGlite()
  await pg.exec(`create table seats(id serial, tenant_id int); create table tasks(id serial, linked_id int, linked_type text, service_type text, status text default 'todo', archived boolean); create table action_intents(kind text, target_table text);`)
  const sql = readFileSync('supabase/migrations/538_enquiry_follow_up.sql', 'utf8')
  await pg.exec(sql); await pg.exec(sql)
  await pg.exec(`insert into seats(tenant_id, takes_enquiries) values (1, true), (1, false), (2, true)`)
  await expect(pg.exec(`insert into seats(tenant_id, takes_enquiries) values (1, true)`)).rejects.toThrow(/seats_one_enquiry_per_company/)
  const add = `insert into tasks(linked_id, linked_type, service_type) values (1, 'client', 'enquiry')`
  await pg.exec(add)
  await expect(pg.exec(add)).rejects.toThrow(/tasks_one_open_enquiry/)
  await pg.exec(`update tasks set status = 'done'`); await pg.exec(add)
  await pg.exec(`insert into action_intents values ('whatsapp.follow_up', 'whatsapp_conversations'), ('quote.send', 'b2c_quotes')`)
  await expect(pg.exec(`insert into action_intents values ('other', 'b2c_quotes')`)).rejects.toThrow()
  const scope = async (k: string) => (await pg.query<{ s: string }>(`select action_intent_scope('${k}') s`)).rows[0].s
  expect([await scope('whatsapp.follow_up'), await scope('quote.send'), await scope('rate.reply')]).toEqual(['messages:draft', 'quotes:propose', 'suppliers:propose'])
})
