import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { stageOf, type CaseFacts } from '../stage'

// ============================================================================
// Migration 507 on the whole schema (every migration replayed on PGlite, real
// message triggers included): cases open, join, close and reopen by themselves.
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
let db: PGlite
let T: string
let n = 0

const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()

interface Case { id: string; source: string; closed_as: string | null; booking_id: string | null; itinerary_id: string | null; first_reply_at: string | null; opened_at: Date; publish_enquiry_id: string | null; assigned_to: string | null }
const casesOf = (client: string) => rows<Case>('select * from sales_cases where client_id=$1 order by opened_at, created_at', [client])
const stage = async (caseId: string) => {
  const today = new Date().toISOString().slice(0, 10)
  const facts = await one<CaseFacts>(`select * from sales_board_cards($1, 'any', $2, null, $3)`, [T, today, caseId])
  return stageOf(facts, today)
}
const person = async (source = 'website', o: { status?: string; phone?: string; email?: string; at?: string } = {}) => {
  n++
  return (await one<{ id: string }>(
    `insert into clients (tenant_id, first_name, last_name, email, phone, whatsapp, client_source, status, created_at) values ($1,'P',$2,$3,$4,$4,$5,$6,$7) returning id`,
    [T, `${n}`, o.email ?? `p${n}@x.com`, o.phone ?? null, source, o.status ?? 'lead', o.at ?? new Date().toISOString()])).id
}
const thread = async (client: string | null, email = `t${++n}@x.com`) =>
  (await one<{ id: string }>('insert into unified_conversations (tenant_id, contact_email, client_id) values ($1,$2,$3) returning id', [T, email, client])).id
const mail = (conv: string, direction: 'inbound' | 'outbound', at = new Date().toISOString()) =>
  db.query(`insert into email_messages (tenant_id, unified_conversation_id, gmail_message_id, gmail_thread_id, from_email, to_email, subject, body_text, direction, sent_at)
            values ($1,$2,$3,$3,'a@x.com','b@x.com','s','hello',$4,$5)`, [T, conv, `g${++n}`, direction, at])
const form = (client: string, at = new Date().toISOString()) =>
  one<{ id: string }>(`insert into publish_enquiries (tenant_id, client_id, source, created_at) values ($1,$2,'web_form',$3) returning id`, [T, client, at])
const trip = async (client: string, o: { partner?: string } = {}) =>
  (await one<{ id: string }>(`insert into itineraries (tenant_id, client_id, itinerary_code, client_name, trip_name, start_date, end_date, partner_id) values ($1,$2,$3,'P','Trip','2099-01-01','2099-01-08',$4) returning id`,
    [T, client, `I${++n}`, o.partner ?? null])).id
const quote = async (client: string, itinerary: string | null = null) =>
  (await one<{ id: string }>(`insert into b2c_quotes (tenant_id, client_id, itinerary_id, quote_number, num_travelers, tier, total_cost, margin_percent, selling_price, price_per_person, currency, status)
    values ($1,$2,$3,$4,2,'standard',800,25,1000,500,'EUR','draft') returning id`, [T, client, itinerary, `Q${++n}`])).id
const book = async (client: string, o: { itinerary?: string; quote?: string } = {}) =>
  (await one<{ id: string }>(`insert into bookings (tenant_id, client_id, itinerary_id, quote_id, quote_type, booking_number, booking_date, trip_name, start_date, end_date, total_days, num_travelers, total_amount, currency, deposit_amount, total_paid, balance_due, status)
    values ($1,$2,$3,$4,$5,$6,current_date,'Trip','2099-01-01','2099-01-08',8,2,1000,'EUR',100,0,1000,'pending_deposit') returning id`,
    [T, client, o.itinerary ?? null, o.quote ?? null, o.quote ? 'b2c' : null, `B${++n}`])).id
const lose = (id: string, at = new Date().toISOString()) =>
  db.query(`update sales_cases set closed_as='lost', closed_at=$2, lost_reason='too_expensive', lost_note='over budget' where id=$1`, [id, at])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql')).sort()) {
    // The few that need Supabase itself are listed in migration-replay.test.ts.
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  T = (await one<{ id: string }>(`insert into tenants (company_name) values ('Board Co') returning id`)).id
}, 60_000)

describe('507: a request from first message to booking', () => {
  it('a form goes from New to Waiting for deposit without anyone moving it', async () => {
    const p = await person('website')
    const e = await form(p)
    const [c] = await casesOf(p)
    expect(c).toMatchObject({ source: 'website', publish_enquiry_id: e.id })
    expect(await stage(c.id)).toBe('new')

    const conv = await thread(p)
    await mail(conv, 'outbound', new Date(Date.now() + 1000).toISOString())
    expect(await stage(c.id)).toBe('in_conversation')

    const i = await trip(p)
    const q = await quote(p, i)
    expect(await stage(c.id)).toBe('in_conversation')
    await db.query(`update b2c_quotes set status='sent', sent_at=now() where id=$1`, [q])
    expect(await stage(c.id)).toBe('quoted')

    const b = await book(p, { itinerary: i, quote: q })
    await db.query(`update b2c_quotes set status='accepted' where id=$1`, [q]) // as the booking route does
    expect(await stage(c.id)).toBe('waiting_deposit')
    expect(await casesOf(p)).toMatchObject([{ id: c.id, booking_id: b, itinerary_id: i }])
  })

  it('a quote with no itinerary, accepted after its booking, opens nothing', async () => {
    const p = await person()
    const q = await quote(p)
    await book(p, { quote: q })
    await db.query(`update b2c_quotes set status='accepted' where id=$1`, [q])
    expect(await casesOf(p)).toHaveLength(1)
  })

  it('a lost request stays lost when they write again (556): a new one opens', async () => {
    const p = await person('email', { at: ago(90) })
    const [c] = await casesOf(p)
    await db.query('update sales_cases set opened_at=$2 where id=$1', [c.id, ago(90)])
    const conv = await thread(p)
    await mail(conv, 'inbound', ago(60))
    await lose(c.id, ago(30))
    await mail(conv, 'outbound', ago(20)) // our own goodbye opens nothing
    await mail(conv, 'inbound', ago(45)) // nor an older message synced late
    expect(await casesOf(p)).toMatchObject([{ id: c.id, closed_as: 'lost' }])
    await mail(conv, 'inbound', ago(1))
    expect(await casesOf(p)).toMatchObject([{ id: c.id, closed_as: 'lost' }, { closed_as: null }])
    expect(await rows('select event, detail, actor from sales_case_history where case_id=$1 order by created_at', [c.id])).toEqual([
      { event: 'lost', detail: { reason: 'too_expensive', note: 'over budget' }, actor: null },
    ])
  })

  it('"not an enquiry" stays closed to messages, and opens for a form', async () => {
    const p = await person('email')
    const [c] = await casesOf(p)
    await db.query(`update sales_cases set closed_as='not_enquiry', closed_at=$2 where id=$1`, [c.id, ago(30)])
    await mail(await thread(p), 'inbound')
    expect((await casesOf(p))[0].closed_as).toBe('not_enquiry')
    await form(p)
    expect(await casesOf(p)).toMatchObject([{ id: c.id, closed_as: null }])
  })
})

describe('515: why it was not an enquiry', () => {
  it('is one of four words, kept in the history; closing can be undone whole', async () => {
    const p = await person('whatsapp')
    const [c] = await casesOf(p)
    const close = (kind: string | null) => db.query(`update sales_cases set closed_as='not_enquiry', closed_at=now(), lost_reason=$2 where id=$1`, [c.id, kind])
    await expect(close('too_expensive')).rejects.toThrow(/sales_cases_closing/)
    await close('supplier')
    expect(await rows('select event, detail from sales_case_history where case_id=$1', [c.id])).toEqual([{ event: 'not_enquiry', detail: { reason: 'supplier' } }])
    await expect(db.query(`update sales_cases set closed_as=null, closed_at=null where id=$1`, [c.id])).rejects.toThrow(/sales_cases_closing/)
    await db.query(`update sales_cases set closed_as=null, closed_at=null, lost_reason=null where id=$1`, [c.id])
    await db.query(`delete from sales_case_history where case_id=$1 and event in ('lost','not_enquiry','reopened')`, [c.id])
    expect(await rows('select 1 from sales_case_history where case_id=$1', [c.id])).toEqual([])
    expect(await stage(c.id)).toBe('new')
  })
  it('a form opens a closed one again, whatever it was', async () => {
    const p = await person('email')
    const [c] = await casesOf(p)
    await db.query(`update sales_cases set closed_as='not_enquiry', closed_at=$2, lost_reason='spam' where id=$1`, [c.id, ago(30)])
    await form(p)
    expect(await casesOf(p)).toMatchObject([{ id: c.id, closed_as: null, lost_reason: null }])
  })
})

describe('507: one request at a time', () => {
  it('more messages, forms, trips and quotes join the request without a booking', async () => {
    const p = await person('whatsapp')
    await form(p); await form(p)
    await mail(await thread(p), 'inbound')
    await quote(p, await trip(p)); await quote(p, await trip(p))
    expect(await casesOf(p)).toHaveLength(1)
  })

  it('after a booking, messages belong to the trip; a new form or New request opens another', async () => {
    const p = await person('website')
    const b = await book(p)
    await mail(await thread(p), 'inbound')
    expect(await casesOf(p)).toHaveLength(1)
    await form(p, new Date(Date.now() + 1000).toISOString())
    const both = await casesOf(p)
    expect(both.map(c => c.booking_id)).toEqual([b, null])
    const { id } = await one<{ id: string }>(`select open_sales_case($1,$2,'request','direct',now()) as id`, [T, p])
    expect(id).toBe(both[1].id)
  })

  it('a quote belongs to the request of its trip, not to the other one', async () => {
    const p = await person()
    const i = await trip(p)
    const q = await quote(p, i)
    await db.query(`update b2c_quotes set status='sent', sent_at=now() where id=$1`, [q])
    await book(p, { itinerary: i })
    await form(p, new Date(Date.now() + 1000).toISOString())
    const [first, second] = await casesOf(p)
    const quotes = async (id: string) => (await one<CaseFacts>(`select * from sales_board_cards($1,'any',current_date,null,$2)`, [T, id])).quotes.map(x => x.id)
    expect(await quotes(first.id)).toEqual([q])
    expect(await quotes(second.id)).toEqual([])
    expect(await stage(second.id)).toBe('new')
  })

  it('a trip booked again takes the place of its cancelled booking', async () => {
    const p = await person()
    const i = await trip(p)
    const b1 = await book(p, { itinerary: i })
    await db.query(`update bookings set status='cancelled' where id=$1`, [b1])
    const [c] = await casesOf(p)
    expect(await stage(c.id)).toBe('cancelled')
    const b2 = await book(p, { itinerary: i, quote: await quote(p, i) })
    expect(await casesOf(p)).toMatchObject([{ id: c.id, booking_id: b2 }])
  })

  it('saving an old finished booking again leaves the new request alone', async () => {
    const p = await person()
    const b = await book(p)
    await db.query(`update bookings set status='completed' where id=$1`, [b])
    await db.query('delete from sales_cases where client_id=$1', [p]) // finished before the board existed
    await form(p)
    await db.query('update bookings set client_id=client_id, itinerary_id=itinerary_id, internal_notes=$2 where id=$1', [b, 'x'])
    expect(await casesOf(p)).toMatchObject([{ booking_id: null }])
  })

  it('deleting the booking leaves the request; deleting the client takes it', async () => {
    const p = await person()
    const b = await book(p)
    await db.query('delete from bookings where id=$1', [b])
    expect(await casesOf(p)).toMatchObject([{ booking_id: null }])
    await db.query('delete from clients where id=$1', [p])
    expect(await casesOf(p)).toEqual([])
  })
})

describe('507: who is on the board', () => {
  it('an email lead asked when they wrote, not when the sync filed them', async () => {
    const conv = await thread(null, 'synced@x.com')
    await mail(conv, 'inbound', ago(180))
    await mail(conv, 'outbound', ago(120))
    const p = await person('email', { email: 'Synced@x.com' })
    const [c] = await casesOf(p)
    expect(c.source).toBe('email')
    expect(Math.round((Date.now() - new Date(c.opened_at).getTime()) / 60000)).toBe(180)
    expect(await stage(c.id)).toBe('in_conversation')
  })

  it('an old lead with no request gets one when they write today, not from old mail', async () => {
    const p = await person('website')
    await db.query('delete from sales_cases where client_id=$1', [p])
    await db.query(`update clients set created_at = now() - interval '200 days' where id=$1`, [p])
    const conv = await thread(p)
    await mail(conv, 'inbound', ago(60 * 24 * 100))
    expect(await casesOf(p)).toEqual([])
    await mail(conv, 'inbound', ago(5))
    expect(await casesOf(p)).toMatchObject([{ source: 'email', closed_as: null }])
  })

  it('customers added by hand, blocked people, blocked numbers and partner trips have none', async () => {
    expect(await casesOf(await person('direct', { status: 'active' }))).toEqual([])
    const blocked = await person('direct', { status: 'blocked' })
    await form(blocked)
    expect(await casesOf(blocked)).toEqual([])
    await db.query(`insert into whatsapp_blocked_numbers (tenant_id, phone_number) values ($1, '+201001234567')`, [T])
    expect(await casesOf(await person('whatsapp', { phone: '+20 100 123 4567' }))).toEqual([])
    const partner = (await one<{ id: string }>(`insert into b2b_partners (tenant_id, company_name, partner_code) values ($1,'Agency','AG1') returning id`, [T])).id
    const p = await person('direct', { status: 'active' })
    await quote(p, await trip(p, { partner }))
    expect(await casesOf(p)).toEqual([])
  })

  it('a WhatsApp reply that failed is not a reply', async () => {
    const p = await person('whatsapp', { phone: '+447700900555' })
    const wa = (await one<{ id: string }>(`insert into whatsapp_conversations (tenant_id, phone_number, client_id) values ($1,'+447700900555',$2) returning id`, [T, p])).id
    const m = (await one<{ id: string }>(`insert into whatsapp_messages (tenant_id, conversation_id, message_text, direction, status, sent_at) values ($1,$2,'hi','outbound','sent', now() + interval '1 second') returning id`, [T, wa])).id
    const [c] = await casesOf(p)
    expect(c.first_reply_at).not.toBe(null)
    await db.query(`update whatsapp_messages set status='failed' where id=$1`, [m])
    expect((await casesOf(p))[0].first_reply_at).toBe(null)
  })
})

describe('507: safety', () => {
  it('a fault in the board never stops a lead being saved, and the nightly check repairs it', async () => {
    await db.exec('alter table sales_cases rename column source to source_x')
    const p = await person('website')
    await db.exec('alter table sales_cases rename column source_x to source')
    expect(await casesOf(p)).toEqual([])
    expect((await one<{ n: number }>('select fill_sales_cases() as n')).n).toBe(1)
    expect(await casesOf(p)).toHaveLength(1)
    expect((await one<{ n: number }>('select fill_sales_cases() as n')).n).toBe(0)
  })

  it('fills the last 60 days, and anyone older with a live booking', async () => {
    const old = await person('website', { at: ago(60 * 24 * 90) })
    const booked = await person('website', { at: ago(60 * 24 * 90) })
    await trip(booked)
    const b = await book(booked)
    const recent = await person('website', { at: ago(60 * 24 * 30) })
    await db.exec('delete from sales_cases')
    await db.query('select fill_sales_cases()')
    expect(await casesOf(old)).toEqual([])
    expect(await casesOf(booked)).toMatchObject([{ booking_id: b, source: 'website' }])
    expect(await casesOf(recent)).toHaveLength(1)
  })

  it('a case closed as lost needs a reason; the browser can read and not write', async () => {
    const [c] = await casesOf(await person())
    await expect(db.query(`update sales_cases set closed_as='lost', closed_at=now() where id=$1`, [c.id])).rejects.toThrow(/sales_cases_closing/)
    const can = await one<Record<string, boolean>>(`select has_table_privilege('authenticated','sales_cases','select') r, has_table_privilege('authenticated','sales_cases','update') w,
      has_table_privilege('anon','sales_cases','select') a, has_function_privilege('authenticated','open_sales_case(uuid,uuid,text,text,timestamptz,uuid)','execute') f`)
    expect(can).toEqual({ r: true, w: false, a: false, f: false })
  })

  it('every company has its own list of reasons', async () => {
    expect((await rows<{ label: string }>(`select label from tenant_vocabularies where tenant_id=$1 and kind='lost_reason' order by rank`, [T])).map(r => r.label)).toEqual([
      'Too expensive', 'No reply from the customer', 'Booked elsewhere', 'Dates not available', 'Not travelling now', "We don't offer it", 'Other',
    ])
  })
})

describe('517: every version of a trip is one sale', () => {
  const set = (id: string, status: string) => db.query('update b2c_quotes set status=$2 where id=$1', [id, status])
  const status = async (id: string) => (await one<{ status: string }>('select status from b2c_quotes where id=$1', [id])).status
  const linkAs = (version: string, main: string | null, choices: object | null) =>
    db.query('update b2c_quotes set variant_of=$2, variant_choices=coalesce($3::jsonb, variant_choices) where id=$1', [version, main, choices && JSON.stringify(choices)])
  const link = (version: string, main: string) => linkAs(version, main, { restaurants: { except: [] } })
  const groupOf = async () => {
    const p = await person()
    const main = await quote(p, await trip(p))
    const versions = [await quote(p, await trip(p)), await quote(p, await trip(p)), await quote(p, await trip(p))]
    for (const v of versions) await link(v, main)
    return { p, main, versions, all: [main, ...versions] }
  }

  it.each([0, 1, 2, 3])('accepting quote %i of the four closes the other three, and no other can be accepted', async chosen => {
    const { all } = await groupOf()
    for (const id of all.slice(1)) await set(id, 'sent')
    await set(all[chosen], 'accepted')
    for (const id of all) expect(await status(id)).toBe(id === all[chosen] ? 'accepted' : 'expired')
    for (const id of all) if (id !== all[chosen]) await expect(set(id, 'accepted')).rejects.toThrow(/already accepted/)
  })

  it('one the customer declined stays declined; a quote on its own is accepted as before', async () => {
    const { main, versions } = await groupOf()
    await set(versions[0], 'rejected')
    await set(main, 'accepted')
    expect(await Promise.all(versions.map(status))).toEqual(['rejected', 'expired', 'expired'])
    const alone = await quote(await person())
    await set(alone, 'accepted')
    expect(await status(alone)).toBe('accepted')
  })

  it('three at most, no version of a version, no other company, and never without saying what is different', async () => {
    const { p, main, versions } = await groupOf()
    const extra = await quote(p)
    await expect(link(extra, main)).rejects.toThrow(/three other versions at most/)
    await expect(link(extra, versions[0])).rejects.toThrow(/cannot be the main quote/)
    await expect(link(main, extra)).rejects.toThrow(/cannot be the main quote/)
    await expect(link(extra, extra)).rejects.toThrow(/cannot be the main quote/)
    await expect(linkAs(extra, await quote(p), null)).rejects.toThrow(/what is different/)
    const t2 = (await one<{ id: string }>(`insert into tenants (company_name) values ('Other Co') returning id`)).id
    const theirs = await quote(p)
    await db.query('update b2c_quotes set tenant_id=$2, client_id=null, itinerary_id=null where id=$1', [theirs, t2])
    await expect(link(extra, theirs)).rejects.toThrow(/cannot be the main quote/)
    // One let go makes room, and keeps what was different about it.
    await linkAs(versions[0], null, null)
    await link(extra, main)
    expect((await one<{ variant_choices: object }>('select variant_choices from b2c_quotes where id=$1', [versions[0]])).variant_choices).toEqual({ restaurants: { except: [] } })
  })

  it('a version can be saved again when the group is full', async () => {
    const { main, versions } = await groupOf()
    await linkAs(versions[2], main, { guide: { language: 'Spanish', main: 'English', except: [2] } })
  })

  it('deleting the main quote leaves the versions on their own', async () => {
    const { main, versions } = await groupOf()
    await db.query('delete from b2c_quotes where id=$1', [main])
    expect((await rows<{ variant_of: string | null }>('select variant_of from b2c_quotes where id = any($1)', [versions])).map(r => r.variant_of)).toEqual([null, null, null])
  })

  it('the app as it was before 517 still links, replaces and reads its one version', async () => {
    const p = await person()
    const main = await quote(p, await trip(p))
    const [a, b] = [await quote(p, await trip(p)), await quote(p, await trip(p))]
    const old = (version: string, to: string | null) => db.query('update b2c_quotes set without_hotels_of=$2 where id=$1', [version, to])
    const read = (id: string) => one<{ variant_of: string | null; without_hotels_of: string | null; variant_choices: object | null }>('select variant_of, without_hotels_of, variant_choices from b2c_quotes where id=$1', [id])
    await old(a, main)
    expect(await read(a)).toEqual({ variant_of: main, without_hotels_of: main, variant_choices: { hotels: 'without' } })
    await old(a, null)
    expect(await read(a)).toMatchObject({ variant_of: null, without_hotels_of: null })
    await old(b, main)
    // The new app lets it go: the old link goes too.
    await linkAs(b, null, null)
    expect(await read(b)).toMatchObject({ variant_of: null, without_hotels_of: null })
    await link(b, main)
    expect(await read(b)).toMatchObject({ variant_of: main, without_hotels_of: null })
  })

  it('all the quotes sit on one case, and the board can tell them apart', async () => {
    const { p, main, versions } = await groupOf()
    const cases = await casesOf(p)
    expect(cases).toHaveLength(1)
    const card = await one<CaseFacts>(`select * from sales_board_cards($1, 'any', current_date, null, $2)`, [T, cases[0].id])
    expect(card.quotes.map(q => [q.id, q.variant_of]).sort()).toEqual([[main, null], ...versions.map(v => [v, main])].sort())
    expect(card.quotes.find(q => q.id === versions[0])?.variant_choices).toEqual({ restaurants: { except: [] } })
  })
})

describe('529: the request\'s trip plan', () => {
  const planFor = async (client: string, status: string, options = '[]') =>
    (await one<{ id: string }>(`insert into trip_plans (tenant_id, kind, name, status, client_id, days, options) values ($1,'plan','Egypt',$2,$3,'[]'::jsonb,$4::jsonb) returning id`,
      [T, status, client, options])).id

  it('a plan sent puts the card in Plan sent; the quote sent after it moves it on', async () => {
    const p = await person('whatsapp')
    const [c] = await casesOf(p)
    const conv = await thread(p)
    await mail(conv, 'outbound', new Date(Date.now() + 1000).toISOString())
    expect(await stage(c.id)).toBe('in_conversation')
    const tp = await planFor(p, 'draft', '[{"label":"Train","days":[]}]')
    expect(await stage(c.id)).toBe('in_conversation')
    await db.query(`update trip_plans set status='sent' where id=$1`, [tp])
    expect(await stage(c.id)).toBe('plan_sent')
    const facts = await one<CaseFacts>(`select * from sales_board_cards($1, 'any', current_date, null, $2)`, [T, c.id])
    expect(facts.plan).toMatchObject({ id: tp, name: 'Egypt', status: 'sent', options: 2 })
    const q = await quote(p)
    await db.query(`update b2c_quotes set status='sent', sent_at=now() where id=$1`, [q])
    expect(await stage(c.id)).toBe('quoted')
  })

  it('an archived plan, or another person\'s, is not this request\'s', async () => {
    const p = await person('whatsapp')
    const [c] = await casesOf(p)
    await planFor(p, 'archived')
    await planFor(await person(), 'sent')
    expect((await one<CaseFacts>(`select * from sales_board_cards($1, 'any', current_date, null, $2)`, [T, c.id])).plan).toBeNull()
  })

  it('three options at most, and the chosen one must be there', async () => {
    const p = await person()
    await expect(planFor(p, 'draft', '[{},{},{}]')).rejects.toThrow(/options_shape/)
    const tp = await planFor(p, 'draft', '[{}]')
    await expect(db.query('update trip_plans set chosen_option=2 where id=$1', [tp])).rejects.toThrow(/chosen_option_range/)
    await db.query('update trip_plans set chosen_option=1 where id=$1', [tp])
  })
})
