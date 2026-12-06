import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { figuresOf, formatWait, summariseReplies, weekStartOf, type ReplyRow } from '@/lib/reports/reply-times'
import { validateExternalEnquiry } from '@/lib/publish/external-enquiry'

// ============================================================================
// Migration 506 on a real Postgres (PGlite): conversations and clients find
// each other whichever comes first; lead_reply_times() says who was answered.
// ============================================================================

const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/506_conversation_links_and_reply_times.sql'), 'utf8')
const T = '00000000-0000-4000-8000-00000000000a'
const U = '00000000-0000-4000-8000-00000000000b'
let db: PGlite

const one = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows[0]
const addClient = async (f: { email?: string; phone?: string; whatsapp?: string; tenant?: string; source?: string; status?: string; at?: string; name?: string }) =>
  (await one<{ id: string }>(
    `insert into clients (tenant_id, full_name, email, phone, whatsapp, client_source, status, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
    [f.tenant ?? T, f.name ?? 'X', f.email ?? null, f.phone ?? null, f.whatsapp ?? null, f.source ?? 'direct', f.status ?? 'lead', f.at ?? '2026-12-01T00:00:00Z'])).id
const addConv = async (f: { email?: string; phone?: string; tenant?: string; client?: string }) =>
  one<{ id: string; client_id: string | null }>(
    `insert into unified_conversations (tenant_id, contact_email, contact_phone, client_id) values ($1,$2,$3,$4) returning id, client_id`,
    [f.tenant ?? T, f.email ?? null, f.phone ?? null, f.client ?? null])
const linkOf = async (id: string) => (await one<{ client_id: string | null }>('select client_id from unified_conversations where id=$1', [id])).client_id
const say = (conv: string, direction: string, at: string, channel = 'email', status = 'read') =>
  db.query(`insert into unified_messages (unified_conversation_id, channel, direction, status, message_at) values ($1,$2,$3,$4,$5)`, [conv, channel, direction, status, at])

let missed: string, missedClient: string
beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table clients (id uuid primary key default gen_random_uuid(), tenant_id uuid not null, full_name varchar, email varchar,
      phone varchar, whatsapp varchar, client_source varchar, status varchar, notes text, created_at timestamptz);
    create table unified_conversations (id uuid primary key default gen_random_uuid(), tenant_id uuid not null,
      contact_email varchar, contact_phone varchar, client_id uuid, status text);
    create table unified_messages (unified_conversation_id uuid, channel text, direction varchar, status text, message_at timestamptz);
    create table publish_enquiries (id serial, tenant_id uuid, client_id uuid, landing_url text, created_at timestamptz);
    create table concierge_briefs (id serial, tenant_id uuid, client_id uuid, received_at timestamptz);
  `)
  missedClient = await addClient({ email: 'missed@x.com' })
  missed = (await addConv({ email: 'missed@x.com' })).id
  await db.exec(sql)
  await db.exec(sql) // safe to run twice
})

describe('506: a conversation and its client find each other', () => {
  it('fills in the conversations that missed their client', async () => {
    expect(await linkOf(missed)).toBe(missedClient)
  })

  it('a conversation opened after the client takes them, whatever the capitals', async () => {
    const c = await addClient({ email: 'Anna.Web@Example.com' })
    expect((await addConv({ email: 'anna.web@example.com' })).client_id).toBe(c)
  })

  it('a client filed after the conversation takes it, by phone digits', async () => {
    const conv = await addConv({ phone: '+447700900111' })
    expect(conv.client_id).toBe(null)
    const c = await addClient({ whatsapp: '+44 7700 900-111' })
    expect(await linkOf(conv.id)).toBe(c)
  })

  it('links nobody when two clients match', async () => {
    await addClient({ email: 'shared@x.com' })
    const c2 = await addClient({ email: 'shared@x.com' })
    const conv = await addConv({ email: 'shared@x.com' })
    expect(conv.client_id).toBe(null)
    await db.query(`update clients set email='own@x.com' where id=$1`, [c2])
    expect(await linkOf(conv.id)).toBe(null)
  })

  it('never crosses companies, matches blanks or short numbers, or replaces a client', async () => {
    const other = await addClient({ email: 'co@x.com', tenant: U })
    expect((await addConv({ email: 'co@x.com' })).client_id).toBe(null)
    await addClient({ email: '', phone: '12345' })
    expect((await addConv({ email: '', phone: '12345' })).client_id).toBe(null)
    const kept = await addConv({ email: 'kept@x.com', client: other })
    await addClient({ email: 'kept@x.com' })
    expect(await linkOf(kept.id)).toBe(other)
  })

  it('a link removed by hand stays removed when the client or conversation is saved', async () => {
    const c = await addClient({ email: 'hand@x.com' })
    const conv = await addConv({ email: 'hand@x.com' })
    await db.query('update unified_conversations set client_id=null where id=$1', [conv.id])
    await db.query(`update clients set email='hand@x.com', notes='n' where id=$1`, [c])
    await db.query(`update unified_conversations set contact_email='hand@x.com', status='active' where id=$1`, [conv.id])
    expect(await linkOf(conv.id)).toBe(null)
  })

  it('a corrected email finds the conversation', async () => {
    const c = await addClient({ email: 'typo@x.con' })
    const conv = await addConv({ email: 'typo@x.com' })
    await db.query(`update clients set email='typo@x.com' where id=$1`, [c])
    expect(await linkOf(conv.id)).toBe(c)
  })
})

describe('506: lead_reply_times', () => {
  const times = async (from = '2026-11-01T00:00:00Z') => new Map((await db.query<{ client_id: string; asked_at: Date; replied_at: Date | null }>(
    'select * from lead_reply_times($1,$2)', [T, from])).rows.map(r => [r.client_id, r]))

  it('a website lead counts from the form, not from an older message', async () => {
    const c = await addClient({ email: 'w@x.com', source: 'website' })
    await db.query(`insert into publish_enquiries (tenant_id, client_id, created_at) values ($1,$2,'2026-12-01T10:00:00Z')`, [T, c])
    const { id } = await addConv({ email: 'w@x.com' })
    await say(id, 'outbound', '2026-12-01T08:00:00Z')
    await say(id, 'inbound', '2026-12-01T10:05:00Z')
    await say(id, 'outbound', '2026-12-01T13:00:00Z')
    const r = (await times()).get(c)!
    expect(r.asked_at.toISOString()).toBe('2026-12-01T10:00:00.000Z')
    expect(r.replied_at!.toISOString()).toBe('2026-12-01T13:00:00.000Z')
  })

  it('a WhatsApp message that failed is not an answer', async () => {
    const c = await addClient({ phone: '+201000000001', source: 'whatsapp' })
    const { id } = await addConv({ phone: '+201000000001' })
    await say(id, 'inbound', '2026-12-02T10:00:00Z', 'whatsapp')
    await say(id, 'outbound', '2026-12-02T10:10:00Z', 'whatsapp', 'failed')
    expect((await times()).get(c)!.replied_at).toBe(null)
  })

  it('leaves out people we wrote to first, blocked people, other sources and older leads', async () => {
    const first = await addClient({ email: 'first@x.com', source: 'email' })
    const conv = await addConv({ email: 'first@x.com' })
    await say(conv.id, 'outbound', '2026-12-01T08:00:00Z')
    await say(conv.id, 'inbound', '2026-12-01T09:00:00Z')
    const ids: string[] = [first]
    for (const f of [{ source: 'email', status: 'blocked' }, { source: 'direct' }, { source: 'email', at: '2026-09-01T00:00:00Z' }]) {
      const email = `o${ids.length}@x.com`
      ids.push(await addClient({ email, ...f }))
      await say((await addConv({ email })).id, 'inbound', f.at ?? '2026-12-01T09:00:00Z')
    }
    const t = await times()
    for (const id of ids) expect(t.has(id)).toBe(false)
  })
})

describe('reply figures', () => {
  const now = new Date('2026-12-07T12:00:00Z') // a Monday
  const row = (asked: string, replied: string | null, source = 'website'): ReplyRow => ({ client_id: asked, client_name: null, source, asked_at: asked, replied_at: replied })

  it('the middle time, and the share answered within two hours', () => {
    const f = figuresOf([
      row('2026-12-01T10:00:00Z', '2026-12-01T10:30:00Z'),
      row('2026-12-01T10:00:00Z', '2026-12-01T13:30:00Z'),
      row('2026-12-01T10:00:00Z', null),
      row('2026-12-07T11:50:00Z', null), // ten minutes ago: not late yet
    ], now)
    expect(f).toEqual({ leads: 4, answered: 2, unanswered: 2, medianMinutes: 120, fastPercent: 33 })
  })

  it('no leads: no invented zero', () => {
    expect(figuresOf([], now)).toMatchObject({ leads: 0, medianMinutes: null, fastPercent: null })
  })

  it('every week of the range, newest first, and who waits', () => {
    const s = summariseReplies([row('2026-12-06T23:00:00Z', null), row('2026-11-25T10:00:00Z', null, 'email')], new Date('2026-11-24T00:00:00Z'), now)
    expect(s.byWeek.map(w => [w.weekStart, w.leads])).toEqual([['2026-12-07', 0], ['2026-11-30', 1], ['2026-11-23', 1]])
    expect(s.waiting.map(w => w.source)).toEqual(['website', 'email'])
    expect(weekStartOf(new Date('2026-12-06T23:00:00Z'))).toBe('2026-11-30')
  })

  it('reads as people say it', () => {
    expect([null, 0.2, 40, 210, 3000].map(formatWait)).toEqual(['—', '1 min', '40 min', '3.5 h', '2.1 days'])
  })
})

describe('where a website enquiry came from', () => {
  it('keeps the first page and the referring site', () => {
    const v = validateExternalEnquiry({ brand: 'travel2egypt', reference: 'T2E-ABCD', email: 'a@b.co', landing_page: '/guide', referrer_domain: 'ChatGPT.com' })
    expect(v.ok && [v.enquiry.firstPage, v.enquiry.referrerDomain]).toEqual(['/guide', 'chatgpt.com'])
  })
})
