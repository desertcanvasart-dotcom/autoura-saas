import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migrations 555 and 556 on the whole schema (every migration replayed): who
// somebody is, joining two records, and which trip request a chat is about.
// ============================================================================

const DIR = path.join(process.cwd(), 'supabase/migrations')
const STUBS = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT, raw_user_meta_data JSONB, banned_until TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$SELECT 'authenticated'$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$SELECT '{}'::jsonb$$;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (id TEXT PRIMARY KEY, name TEXT, public BOOLEAN DEFAULT false);
CREATE TABLE storage.objects (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id TEXT, name TEXT, owner UUID);
CREATE SCHEMA extensions;
`
const BY = '00000000-0000-4000-8000-000000000001'
let db: PGlite
let T: string
let OTHER: string
let n = 0

const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]
const daysAgo = (d: number) => new Date(Date.now() - d * 864e5).toISOString()
const day = (d: number) => daysAgo(d).slice(0, 10)

const person = async (o: Record<string, unknown> = {}, tenant = T) => {
  n++
  const row = { tenant_id: tenant, first_name: 'P', last_name: `${n}`, client_source: 'whatsapp', status: 'lead', ...o }
  const cols = Object.keys(row)
  return (await one<{ id: string }>(`insert into clients (${cols}) values (${cols.map((_, i) => `$${i + 1}`)}) returning id`, Object.values(row))).id
}
const find = (email: string | null, phone: string | null, tenant = T) =>
  rows<{ id: string }>('select id from client_matches($1,$2,$3)', [tenant, email, phone]).then(r => r.map(x => x.id))
const door = (email: string | null, phone: string | null, fresh: object) =>
  one<{ id: string; created: boolean }>('select * from find_or_create_client($1,$2,$3,$4::jsonb)', [T, email, phone, JSON.stringify(fresh)])
const merge = (keep: string, gone: string, tenant = T) => one<{ id: string }>('select merge_clients($1,$2,$3,$4) as id', [tenant, keep, gone, BY])
const thread = async (client: string | null, email = `t${++n}@x.com`) =>
  (await one<{ id: string }>('insert into unified_conversations (tenant_id, contact_email, client_id) values ($1,$2,$3) returning id', [T, email, client])).id
const mail = async (conv: string, direction: 'inbound' | 'outbound', at = new Date().toISOString()) => {
  await db.query(`insert into email_messages (tenant_id, unified_conversation_id, gmail_message_id, gmail_thread_id, from_email, to_email, subject, body_text, direction, sent_at)
                  values ($1,$2,$3,$3,'a@x.com','b@x.com','s','hello',$4,$5)`, [T, conv, `g${++n}`, direction, at])
}
const requestAt = async (conv: string, at: string | Date) => (await one<{ id: string | null }>('select request_of_message($1,$2) as id', [conv, at])).id
const current = (conv: string) => requestAt(conv, 'infinity')
interface Case { id: string; closed_as: string | null; booking_id: string | null; first_reply_at: Date | null }
const casesOf = (client: string) => rows<Case>('select * from sales_cases where client_id=$1 order by opened_at, created_at', [client])
const book = async (client: string, end: string, status = 'confirmed') =>
  (await one<{ id: string }>(`insert into bookings (tenant_id, client_id, booking_number, booking_date, trip_name, start_date, end_date, total_days, num_travelers, total_amount, currency, deposit_amount, total_paid, balance_due, status)
    values ($1,$2,$3,current_date,'Trip',$4::date - 7,$4,8,2,1000,'EUR',100,0,1000,$5) returning id`, [T, client, `B${++n}`, end, status])).id
const lose = (id: string, at = new Date().toISOString()) =>
  db.query(`update sales_cases set closed_as='lost', closed_at=$2, lost_reason='too_expensive' where id=$1`, [id, at])
const move = (conv: string, to: string, tenant = T) => db.query('select move_conversation_request($1,$2,$3,$4)', [tenant, conv, to, BY])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql')).sort()) {
    const sql = readFileSync(path.join(DIR, file), 'utf8')
    // The two under test must apply; the few that need Supabase itself are listed in migration-replay.test.ts.
    if (/^55[56]_/.test(file)) await db.exec(sql)
    else try { await db.exec(sql) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  T = (await one<{ id: string }>(`insert into tenants (company_name) values ('One Co') returning id`)).id
  OTHER = (await one<{ id: string }>(`insert into tenants (company_name) values ('Other Co') returning id`)).id
}, 90_000)

describe('555: who is this?', () => {
  it('finds a client by email in any case, and by phone or WhatsApp however it is written', async () => {
    const p = await person({ email: ' Anna@Example.com ', phone: '+20 100-111 2222', whatsapp: '447700900111' })
    expect(await find('anna@example.COM', null)).toEqual([p])
    expect(await find(null, '201001112222')).toEqual([p])
    expect(await find('someone@else.com', '+44 7700 900111')).toEqual([p])
    expect(await find('', '')).toEqual([])
    expect(await find(null, '12345')).toEqual([]) // too short to be a number
    expect(await find('anna@example.com', null, OTHER)).toEqual([]) // another company's
  })

  it('email decides before phone, then the oldest record', async () => {
    const byPhone = await person({ phone: '+201002223333', created_at: daysAgo(50) })
    const byEmail = await person({ email: 'b@pair.com', phone: '+201009990000' })
    expect(await find('b@pair.com', '+201002223333')).toEqual([byEmail, byPhone])
    expect((await one<{ id: string | null }>(`select client_for_contact($1,'b@pair.com','+201002223333') as id`, [T])).id).toBe(null)
  })

  it('files somebody once: the second message finds the first one\'s client', async () => {
    const fresh = { first_name: 'New', last_name: 'One', full_name: 'New One', phone: '+34600111222', client_source: 'whatsapp', status: 'lead' }
    const a = await door(null, '+34600111222', fresh)
    const b = await door(null, '34 600 111 222', fresh)
    expect([a.created, b.created]).toEqual([true, false])
    expect(b.id).toBe(a.id)
    // What was not given keeps the table's default, and the company cannot be chosen from outside.
    const c = await door('x@y.com', null, { first_name: 'X', last_name: 'Y', email: 'x@y.com', tenant_id: OTHER, special_interests: ['diving'] })
    expect(await one('select tenant_id, client_type, special_interests from clients where id=$1', [c.id])).toEqual({ tenant_id: T, client_type: 'individual', special_interests: ['diving'] })
  })
})

describe('555: joining two records of one person', () => {
  it('moves everything, fills what was missing, and the old address still finds them', async () => {
    const keep = await person({ email: 'keep@m.com', phone: '+4915111', notes: 'A', status: 'lead', nationality: 'Unknown' })
    const gone = await person({ email: 'gone@m.com', phone: '+4915199887766', whatsapp: '+4915199887766', notes: 'B', status: 'active', nationality: 'German', do_not_contact: true })
    const conv = await thread(gone, 'gone@m.com')
    await mail(conv, 'inbound')
    const [goneCase] = await casesOf(gone)
    const trip = await book(gone, day(-30))
    await db.query(`insert into client_notes (tenant_id, client_id, note_text) values ($1,$2,'hi')`, [T, gone])
    const before = await rows('select id from sales_cases where client_id = any($1)', [[keep, gone]])

    const { id } = await merge(keep, gone)

    expect(await rows('select 1 from clients where id=$1', [gone])).toEqual([])
    expect(await one('select email, phone, whatsapp, nationality, notes, status, do_not_contact, total_bookings_count from clients where id=$1', [keep])).toEqual({
      email: 'keep@m.com', phone: '+4915111', whatsapp: '+4915199887766', nationality: 'German', notes: 'A\n\nB', status: 'active', do_not_contact: true, total_bookings_count: 1 })
    expect((await one<{ client_id: string }>('select client_id from bookings where id=$1', [trip])).client_id).toBe(keep)
    expect(await rows('select 1 from client_notes where client_id=$1', [keep])).toHaveLength(1)
    // No request is opened, closed or lost by it, and the chat keeps its own.
    expect(await rows('select id from sales_cases where client_id=$1', [keep])).toHaveLength(before.length)
    expect(await current(conv)).toBe(goneCase.id)
    expect(await find('GONE@m.com', null)).toEqual([keep])
    const log = await one<{ moved: Record<string, number>; removed_record: { id: string }; merged_by: string }>('select * from client_merges where id=$1', [id])
    expect(log.moved).toMatchObject({ bookings: 1, sales_cases: 1, unified_conversations: 1, client_notes: 1 })
    expect(log.removed_record.id).toBe(gone)
    expect(log.merged_by).toBe(BY)

    // Merged again: the first address follows.
    const last = await person({ email: 'last@m.com' })
    await merge(last, keep)
    expect(await find('gone@m.com', null)).toEqual([last])
  })

  it('keeps one set of preferences', async () => {
    const [a, b] = [await person(), await person()]
    for (const c of [a, b]) await db.query('insert into client_preferences (tenant_id, client_id) values ($1,$2)', [T, c])
    await merge(a, b)
    expect(await rows('select client_id from client_preferences where client_id = any($1)', [[a, b]])).toEqual([{ client_id: a }])
  })

  it('refuses the same record, another company\'s, and the browser', async () => {
    const mine = await person()
    const theirs = await person({}, OTHER)
    await expect(merge(mine, mine)).rejects.toThrow(/merge_same_client/)
    await expect(merge(mine, theirs)).rejects.toThrow(/merge_client_not_found/)
    expect(await one(`select has_function_privilege('authenticated','merge_clients(uuid,uuid,uuid,uuid)','execute') m,
      has_function_privilege('authenticated','move_conversation_request(uuid,uuid,uuid,uuid)','execute') v,
      has_table_privilege('authenticated','client_merges','insert') i, has_table_privilege('anon','client_merges','select') a`)).toEqual({ m: false, v: false, i: false, a: false })
  })

  it('every table that points at a client is moved, also one added later', async () => {
    // Columns that hold a client without a key are named in merge_clients.
    const loose = await rows<{ c: string }>(`select c.table_name || '.' || c.column_name as c from information_schema.columns c
      join information_schema.tables x using (table_schema, table_name)
      where c.table_schema='public' and x.table_type='BASE TABLE' and c.data_type='uuid' and c.column_name ~ '(^|_)client_id$'
        and not exists (select 1 from pg_constraint k join pg_attribute a on a.attrelid=k.conrelid and a.attnum=k.conkey[1]
                         where k.contype='f' and k.confrelid='clients'::regclass and k.conrelid=format('public.%I', c.table_name)::regclass and a.attname=c.column_name)
      order by 1`)
    expect(loose.map(r => r.c)).toEqual(['client_merges.removed_client_id', 'clients.referred_by_client_id', 'template_send_log.client_id', 'tour_promotion_uses.client_id'])
  })

  it('lists people who share an email or a number, until someone says they are two people', async () => {
    const a = await person({ email: 'Same@dup.com' })
    const b = await person({ email: 'same@dup.com', phone: '+33611222333' })
    const c = await person({ whatsapp: '33611222333' })
    const pairs = async () => (await rows<{ client_a: string; client_b: string; same_email: boolean; same_phone: boolean }>('select * from duplicate_clients($1)', [T]))
      .filter(p => [a, b, c].includes(p.client_a)).map(p => [[p.client_a, p.client_b].sort().join(), p.same_email, p.same_phone])
    const key = (x: string, y: string) => [x, y].sort().join()
    expect((await pairs()).sort()).toEqual([[key(a, b), true, false], [key(b, c), false, true]].sort())
    const [lo, hi] = [b, c].sort()
    await db.query('insert into client_not_duplicates (tenant_id, client_a, client_b) values ($1,$2,$3)', [T, lo, hi])
    expect(await pairs()).toEqual([[key(a, b), true, false]])
  })
})

describe('556: which request a message is about', () => {
  /** A client whose first request is `days` old, with its first message. */
  const talk = async (days: number) => {
    const p = await person({ created_at: daysAgo(days) })
    const conv = await thread(p)
    await db.query('update sales_cases set opened_at=$2 where client_id=$1', [p, daysAgo(days)])
    await db.query('update conversation_requests set from_at=$2 where conversation_id=$1', [conv, daysAgo(days)])
    await mail(conv, 'inbound', daysAgo(days - 0.01))
    const [first] = await casesOf(p)
    return { p, conv, first }
  }

  it('an open request keeps its messages', async () => {
    const { p, conv, first } = await talk(40)
    await mail(conv, 'inbound')
    expect(await casesOf(p)).toHaveLength(1)
    expect(await current(conv)).toBe(first.id)
  })

  it('60 days of silence opens a new one; our own message in between does not count as silence', async () => {
    const quiet = await talk(70)
    await mail(quiet.conv, 'inbound')
    const cases = await casesOf(quiet.p)
    expect(cases).toHaveLength(2)
    expect(await current(quiet.conv)).toBe(cases[1].id)
    expect(await requestAt(quiet.conv, daysAgo(65))).toBe(quiet.first.id) // the old messages stay

    const written = await talk(70)
    await mail(written.conv, 'outbound', daysAgo(20))
    await mail(written.conv, 'inbound')
    expect(await casesOf(written.p)).toHaveLength(1)
  })

  it('a booked trip keeps its messages until it ends, then a new request opens', async () => {
    const { p, conv, first } = await talk(100)
    const b = await book(p, day(-10))
    await mail(conv, 'inbound', daysAgo(0.5)) // "what time is pickup?"
    expect(await casesOf(p)).toHaveLength(1)
    expect(await current(conv)).toBe(first.id)
    await db.query('update bookings set start_date=$2, end_date=$3 where id=$1', [b, day(12), day(5)])
    await mail(conv, 'inbound')
    const cases = await casesOf(p)
    expect(cases.map(c => c.booking_id)).toEqual([b, null])
    expect(await current(conv)).toBe(cases[1].id)
  })

  it.each(['lost', 'cancelled'])('%s: the next message opens a new request', async how => {
    const { p, conv, first } = await talk(10)
    if (how === 'lost') await lose(first.id, daysAgo(2))
    else await book(p, day(-10), 'cancelled')
    await mail(conv, 'inbound')
    const cases = await casesOf(p)
    expect(cases).toHaveLength(2)
    expect(cases[0].closed_as).toBe(how === 'lost' ? 'lost' : null)
    await mail(conv, 'inbound', new Date(Date.now() + 1000).toISOString())
    expect(await casesOf(p)).toHaveLength(2) // once
  })

  it('"not an enquiry" opens nothing', async () => {
    const { p, conv, first } = await talk(10)
    await db.query(`update sales_cases set closed_as='not_enquiry', closed_at=$2 where id=$1`, [first.id, daysAgo(2)])
    await mail(conv, 'inbound')
    expect(await casesOf(p)).toHaveLength(1)
  })

  it('a form after a lost request is a new one; a new quote reopens it', async () => {
    const { p, first } = await talk(10)
    await lose(first.id, daysAgo(2))
    await db.query(`insert into publish_enquiries (tenant_id, client_id, source) values ($1,$2,'web_form')`, [T, p])
    expect((await casesOf(p)).map(c => c.closed_as)).toEqual(['lost', null])
    const other = await talk(10)
    await lose(other.first.id, daysAgo(2))
    await db.query(`insert into b2c_quotes (tenant_id, client_id, quote_number, num_travelers, tier, total_cost, margin_percent, selling_price, price_per_person, currency, status)
      values ($1,$2,$3,2,'standard',800,25,1000,500,'EUR','draft')`, [T, other.p, `Q${++n}`])
    expect(await casesOf(other.p)).toMatchObject([{ id: other.first.id, closed_as: null }])
  })

  it('one person has one request on WhatsApp and email', async () => {
    const { p, conv, first } = await talk(10)
    await lose(first.id, daysAgo(2))
    const second = await thread(p)
    await mail(conv, 'inbound')
    await mail(second, 'inbound')
    const cases = await casesOf(p)
    expect(cases).toHaveLength(2)
    expect([await current(conv), await current(second)]).toEqual([cases[1].id, cases[1].id])
  })

  it('a reply counts for the request it was about', async () => {
    const { p, conv, first } = await talk(10)
    await mail(conv, 'outbound', daysAgo(9))
    await lose(first.id, daysAgo(2))
    await mail(conv, 'inbound', daysAgo(1))
    const read = async () => (await casesOf(p)).map(c => c.first_reply_at !== null)
    expect(await read()).toEqual([true, false])
    await mail(conv, 'outbound')
    expect(await read()).toEqual([true, true])
  })

  it('moved back by a person: the chat stays there, and the empty request goes', async () => {
    const { p, conv, first } = await talk(100)
    const b = await book(p, day(5), 'completed')
    await mail(conv, 'inbound', daysAgo(0.5)) // "thank you, it was wonderful"
    expect(await casesOf(p)).toHaveLength(2)
    await move(conv, first.id)
    expect(await casesOf(p)).toMatchObject([{ id: first.id, booking_id: b }])
    await mail(conv, 'inbound')
    expect(await casesOf(p)).toHaveLength(1)
    expect(await current(conv)).toBe(first.id)
  })

  it('moving keeps a request that has something in it, reopens a lost one, and refuses a stranger\'s', async () => {
    const { p, conv, first } = await talk(10)
    await lose(first.id, daysAgo(2))
    await db.query(`insert into publish_enquiries (tenant_id, client_id, source) values ($1,$2,'web_form')`, [T, p])
    await move(conv, first.id)
    expect((await casesOf(p)).map(c => c.closed_as)).toEqual([null, null])
    expect(await current(conv)).toBe(first.id)
    const stranger = await talk(5)
    await expect(move(conv, stranger.first.id)).rejects.toThrow(/request_not_found/)
    await expect(move(conv, first.id, OTHER)).rejects.toThrow(/request_not_found/)
  })

  it('the board shows who is waiting on the request the chat is about', async () => {
    const { p, conv, first } = await talk(10)
    await lose(first.id, daysAgo(2))
    await mail(conv, 'inbound')
    const second = (await casesOf(p))[1]
    const card = (id: string) => one<{ conversation_id: string; awaiting_reply_since: Date | null }>(`select * from sales_board_cards($1,'any',current_date,null,$2)`, [T, id])
    expect((await card(first.id)).awaiting_reply_since).toBe(null)
    expect((await card(second.id)).awaiting_reply_since).not.toBe(null)
    expect((await card(first.id)).conversation_id).toBe(conv)
  })

  it('a conversation given to another client leaves the old requests', async () => {
    const { conv } = await talk(10)
    const q = await person()
    await db.query('update unified_conversations set client_id=$2 where id=$1', [conv, q])
    expect(await current(conv)).toBe((await casesOf(q))[0].id)
    await db.query('update unified_conversations set client_id=null where id=$1', [conv])
    expect(await current(conv)).toBe(null)
  })
})
