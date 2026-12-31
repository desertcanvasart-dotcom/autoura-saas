import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migration 557 on the whole schema (every migration replayed): who asked to
// stop, what a send must know, templates, and the monthly count.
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
const SQL = readFileSync(path.join(DIR, '557_whatsapp_rules.sql'), 'utf8')
const SID = `HX${'a'.repeat(32)}`
let db: PGlite
let T: string
let OTHER: string
let n = 0

const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]
const ago = (hours: number) => new Date(Date.now() - hours * 3600e3).toISOString()

const chat = async (phone: string, tenant = T) => {
  const client = (await one<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, phone, client_source, status) values ($1,'P',$2,$3,'whatsapp','lead') returning id`, [tenant, `${++n}`, phone])).id
  const id = (await one<{ id: string }>('insert into whatsapp_conversations (tenant_id, phone_number, client_id) values ($1,$2,$3) returning id', [tenant, phone, client])).id
  return { id, client }
}
const message = async (conv: string, at: string, o: { tenant?: string; direction?: string; sid?: string } = {}) => {
  const sid = o.sid ?? `SM${++n}`
  await db.query(`insert into whatsapp_messages (tenant_id, conversation_id, message_sid, direction, message_body, status, sent_at) values ($1,$2,$3,$4,'x','delivered',$5)`,
    [o.tenant ?? T, conv, sid, o.direction ?? 'inbound', at])
  return sid
}
const note = async (sid: string, stop = false, words: string | null = null, tenant = T) =>
  (await one<{ r: string }>('select note_whatsapp_consent($1,$2,$3,$4) as r', [tenant, sid, stop, words])).r
const stateOf = (phone: string, tenant = T) =>
  one<{ last_inbound_at: Date | null; stopped_at: Date | null }>('select * from whatsapp_send_state($1,$2)', [tenant, phone])

let before: { stranger: string; client: string }
beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '557').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  const settings = { theme: 'teal', whatsapp_templates: { follow_up: { en: { contentSid: SID, body: 'Hello {{1}}' }, es: { meta: { name: 'hola', language: 'es' }, body: 'Hola' }, ja: { body: 'no id' } } } }
  T = (await one<{ id: string }>(`insert into tenants (company_name, settings) values ('One Co', $1) returning id`, [JSON.stringify(settings)])).id
  OTHER = (await one<{ id: string }>(`insert into tenants (company_name) values ('Other Co') returning id`)).id
  const old = await chat('+15550001')
  await message(old.id, ago(900), { sid: 'OLD1' })
  await message(old.id, ago(800), { sid: 'OLD2' })
  before = { stranger: '+15550001', client: old.client }
  await db.exec(SQL)
  await db.exec(SQL) // applied twice, nothing doubles
}, 120_000)

describe('what was there before', () => {
  it('everybody who wrote has agreed, with the date of their first message, once', async () => {
    const all = await rows<{ kind: string; message_sid: string; client_id: string }>('select kind, message_sid, client_id from whatsapp_consent_events where phone_number=$1', [before.stranger])
    expect(all).toEqual([{ kind: 'opt_in', message_sid: 'OLD1', client_id: before.client }])
  })
  it('the follow-ups a company had saved are in the table, and its settings are as they were', async () => {
    expect(await rows('select purpose, language, body, fields, content_sid, meta_name, status from whatsapp_templates where tenant_id=$1 order by language', [T])).toEqual([
      { purpose: 'follow_up', language: 'en', body: 'Hello {{1}}', fields: ['first_name'], content_sid: SID, meta_name: null, status: 'approved' },
      { purpose: 'follow_up', language: 'es', body: 'Hola', fields: [], content_sid: null, meta_name: 'hola', status: 'approved' },
    ])
    expect((await one<{ settings: { theme: string; whatsapp_templates: object } }>('select settings from tenants where id=$1', [T])).settings).toMatchObject({ theme: 'teal', whatsapp_templates: { follow_up: {} } })
  })
})

describe('STOP', () => {
  it('stops once, marks the client, and ends when they write again', async () => {
    const c = await chat('+15550002')
    expect(await note(await message(c.id, ago(30)))).toBe('first')
    expect(await note(await message(c.id, ago(29)))).toBe('same')
    const stop = await message(c.id, ago(5))
    expect(await note(stop, true, 'Stop')).toBe('stopped')
    expect(await note(stop, true, 'Stop')).toBe('same') // the provider brings it twice
    expect((await stateOf('+15550002')).stopped_at).toBeInstanceOf(Date)
    const client = await one<{ do_not_contact: boolean; do_not_contact_at: Date }>('select do_not_contact, do_not_contact_at from clients where id=$1', [c.client])
    expect(client.do_not_contact).toBe(true)
    expect(client.do_not_contact_at).toBeInstanceOf(Date)
    expect(await note(await message(c.id, ago(4)), true, 'stop')).toBe('same') // already stopped: not told again
    expect(await note(await message(c.id, ago(1)))).toBe('resumed')
    expect((await stateOf('+15550002')).stopped_at).toBeNull()
    // Offers by email stay off: a question does not ask for them.
    expect((await one<{ d: boolean }>('select do_not_contact d from clients where id=$1', [c.client])).d).toBe(true)
    expect((await rows<{ kind: string; words: string | null }>(`select kind, words from whatsapp_consent_events where phone_number='+15550002' order by happened_at`)))
      .toEqual([{ kind: 'opt_in', words: null }, { kind: 'opt_out', words: 'Stop' }, { kind: 'opt_in', words: null }])
  })

  it('a message older than the STOP, delivered late, does not lift it', async () => {
    const c = await chat('+15550003')
    await note(await message(c.id, ago(3)), true, 'STOP')
    expect(await note(await message(c.id, ago(6)))).toBe('same')
    expect((await stateOf('+15550003')).stopped_at).not.toBeNull()
  })

  it('is for one company only; ours to them, an unknown message and another company’s say nothing', async () => {
    const a = await chat('+15550004')
    const b = await chat('+15550004', OTHER)
    await message(b.id, ago(2), { tenant: OTHER, sid: 'THEIRS' })
    await note(await message(a.id, ago(2)), true, 'STOP')
    expect((await stateOf('+15550004', OTHER)).stopped_at).toBeNull()
    expect(await note('THEIRS')).toBe('same')
    expect(await note('NOPE', true, 'STOP')).toBe('same')
    expect(await note(await message(a.id, ago(1), { direction: 'outbound' }))).toBe('same')
    expect((await stateOf('+15550004')).stopped_at).not.toBeNull()
  })

  it('only the server records it; nobody changes the history', async () => {
    const can = (role: string, what: string) => one<{ ok: boolean }>(`select ${what.replace('ROLE', role)} as ok`).then(r => r.ok)
    const fn = `has_function_privilege('ROLE', 'note_whatsapp_consent(uuid,text,boolean,text)', 'execute')`
    expect(await can('authenticated', fn)).toBe(false)
    expect(await can('anon', fn)).toBe(false)
    expect(await can('service_role', fn)).toBe(true)
    for (const p of ['insert', 'update', 'delete']) {
      expect(await can('authenticated', `has_table_privilege('ROLE', 'whatsapp_consent_events', '${p}')`), p).toBe(false)
      expect(await can('authenticated', `has_table_privilege('ROLE', 'whatsapp_templates', '${p}')`), p).toBe(false)
    }
    expect(await can('anon', `has_table_privilege('ROLE', 'whatsapp_consent_events', 'select')`)).toBe(false)
  })
})

describe('before a message', () => {
  it('says when they last wrote, by whichever number format; ours do not count', async () => {
    const c = await chat('+15550005')
    const at = ago(20)
    await message(c.id, ago(50)); await message(c.id, at); await message(c.id, ago(1), { direction: 'outbound' })
    for (const typed of ['+15550005', '15550005', '+1 555 0005']) expect((await stateOf(typed)).last_inbound_at?.toISOString()).toBe(at)
  })
  it('always one row: a number that never wrote is neither open nor stopped', async () => {
    expect(await rows('select * from whatsapp_send_state($1,$2)', [T, '+19990000'])).toEqual([{ last_inbound_at: null, elsewhere_at: null, stopped_at: null }])
  })
})

describe('a company that sends from a new number, while its old one still receives', () => {
  const from = (phone: string, number: string | null, meta: boolean | null) =>
    one<{ last_inbound_at: Date | null; elsewhere_at: Date | null; stopped_at: Date | null }>('select * from whatsapp_send_state($1,$2,$3,$4)', [T, phone, number, meta])
  it('a message to the old number opens nothing on the new one', async () => {
    const c = await chat('+15550006')
    const at = ago(1)
    await db.query('update whatsapp_messages set business_number=$1 where message_sid=$2', ['+20150000001', await message(c.id, at)])
    const now = await from('+15550006', '+20150000002', true)
    expect([now.last_inbound_at, now.elsewhere_at?.toISOString()]).toEqual([null, at])
    expect((await from('+15550006', '+20150000001', false)).last_inbound_at?.toISOString()).toBe(at)
    const here = ago(0.5)
    await db.query('update whatsapp_messages set business_number=$1 where message_sid=$2', ['+20150000002', await message(c.id, here, { sid: 'wamid.new' })])
    expect((await from('+15550006', '+20150000002', true)).last_inbound_at?.toISOString()).toBe(here)
  })
  it('one stored before numbers were kept is told by its id', async () => {
    const c = await chat('+15550007')
    await message(c.id, ago(3), { sid: 'SMold' })
    expect((await from('+15550007', '+20150000002', true)).last_inbound_at).toBeNull()
    expect((await from('+15550007', '+20150000001', false)).last_inbound_at).not.toBeNull()
    await message(c.id, ago(2), { sid: 'wamid.old' })
    expect((await from('+15550007', '+20150000002', true)).last_inbound_at).not.toBeNull()
  })
  it('STOP to either number holds for both', async () => {
    const c = await chat('+15550008')
    expect(await note(await message(c.id, ago(1), { sid: 'SMstop' }), true, 'STOP')).toBe('stopped')
    expect((await from('+15550008', '+20150000002', true)).stopped_at).not.toBeNull()
  })
})

describe('templates', () => {
  const add = (o: Record<string, unknown>) => {
    const row = { tenant_id: OTHER, purpose: 'quote_ready', language: 'en', body: 'Hi', content_sid: SID, ...o }
    return db.query(`insert into whatsapp_templates (${Object.keys(row)}) values (${Object.keys(row).map((_, i) => `$${i + 1}`)})`, Object.values(row))
  }
  it('one per purpose and language, with an id, for a purpose we know', async () => {
    await add({})
    await expect(add({})).rejects.toThrow(/unique/)
    await expect(add({ language: 'fr', content_sid: null })).rejects.toThrow(/check/)
    await expect(add({ language: 'fr', content_sid: null, meta_name: 'x' })).rejects.toThrow(/check/)
    await expect(add({ language: 'fr', purpose: 'spam' })).rejects.toThrow(/check/)
  })
})

it('counts a company’s month by kind and category; the ones WhatsApp refused apart', async () => {
  const sent = (o: Record<string, unknown>) => {
    const row = { tenant_id: T, message_sid: `OUT${++n}`, to_number: '+1', status: 'sent', kind: 'reply', category: 'service', ...o }
    return db.query(`insert into whatsapp_outbound (${Object.keys(row)}) values (${Object.keys(row).map((_, i) => `$${i + 1}`)})`, Object.values(row))
  }
  await sent({}); await sent({ status: 'delivered' }); await sent({ status: 'failed' })
  await sent({ kind: 'template', category: 'utility', billable: true })
  await sent({ created_at: '2026-01-15T00:00:00Z' })
  await sent({ tenant_id: OTHER })
  const month = new Date().toISOString().slice(0, 7) + '-01'
  const got = await rows<Record<string, unknown>>('select kind, category, sent::int, charged::int, failed::int from whatsapp_usage_by_month($1,$2)', [T, month])
  expect(got).toEqual([
    { kind: 'reply', category: 'service', sent: 2, charged: 0, failed: 1 },
    { kind: 'template', category: 'utility', sent: 1, charged: 1, failed: 0 },
  ])
})
