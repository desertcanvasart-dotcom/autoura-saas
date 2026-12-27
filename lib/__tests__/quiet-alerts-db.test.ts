import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migration 561 on the whole schema (every migration replayed): alerts on for
// every company but the demo one, and which WhatsApp customers are waiting.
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
let OTHER: string
let n = 0
const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]
const ago = (hours: number) => new Date(Date.now() - hours * 36e5).toISOString()

/** A WhatsApp chat: hours ago of each message, negative = ours. */
async function chat(said: number[], tenant = T) {
  const phone = `+1555000${++n}`
  const client = (await one<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, phone, client_source, status) values ($1,'Demo',$2,$3,'whatsapp','lead') returning id`, [tenant, `P${n}`, phone])).id
  const wa = (await one<{ id: string }>('insert into whatsapp_conversations (tenant_id, client_id, phone_number) values ($1,$2,$3) returning id', [tenant, client, phone])).id
  for (const s of said) await db.query(`insert into whatsapp_messages (tenant_id, conversation_id, direction, message_body, status, sent_at, message_sid) values ($1,$2,$3,'x','delivered',$4,$5)`, [tenant, wa, s < 0 ? 'outbound' : 'inbound', ago(Math.abs(s)), `SM${n}-${s}`])
  const found = await one<{ id: string }>('select id from unified_conversations where whatsapp_conversation_id = $1', [wa])
  const id = found?.id ?? (await one<{ id: string }>('insert into unified_conversations (tenant_id, client_id, whatsapp_conversation_id, contact_phone) values ($1,$2,$3,$4) returning id', [tenant, client, wa, phone])).id
  await db.query('update unified_conversations set client_id = $2 where id = $1', [id, client])
  await db.query('select update_unified_conversation_stats($1)', [id])
  return { id, wa, client, phone }
}
type Closing = { conversation_id: string; waiting_since: Date; last_inbound_at: Date; name: string; assigned_to: string | null }
const closing = async (id: string, tenant = T) => (await rows<Closing>('select * from whatsapp_windows_closing($1, now())', [tenant])).find(r => r.conversation_id === id)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '561').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  const company = async (name: string) => {
    const id = (await one<{ id: string }>('insert into tenants (company_name) values ($1) returning id', [name])).id
    await db.query('insert into tenant_features (tenant_id) values ($1) on conflict do nothing', [id])
    return id
  }
  T = await company('One Co')
  OTHER = await company('Nile & Dune Travel')
  const SQL = readFileSync(path.join(DIR, '561_quiet_alerts.sql'), 'utf8')
  await db.exec(SQL)
  await db.query('update tenant_features set quiet_alerts = false where tenant_id = $1', [T])
  await db.exec(SQL) // applied twice: a company that switched it off stays off
}, 120_000)

describe('the switch', () => {
  it('on for everyone and for new companies, off for the demo company', async () => {
    const of = async (id: string) => (await one<{ quiet_alerts: boolean }>('select quiet_alerts from tenant_features where tenant_id = $1', [id])).quiet_alerts
    expect(await of(OTHER)).toBe(false)
    expect(await of(T)).toBe(false)
    const fresh = (await one<{ id: string }>(`insert into tenants (company_name) values ('New Co') returning id`)).id
    await db.query('insert into tenant_features (tenant_id) values ($1) on conflict do nothing', [fresh])
    expect(await of(fresh)).toBe(true)
  })
})

describe('who is waiting on WhatsApp', () => {
  it('somebody unanswered, from the last message for the window and the first for the wait', async () => {
    const { id } = await chat([30, -29, 10, 5])
    const c = (await closing(id))!
    expect(Math.round((Date.now() - c.waiting_since.getTime()) / 36e5)).toBe(10)
    expect(Math.round((Date.now() - c.last_inbound_at.getTime()) / 36e5)).toBe(5)
    expect(c.name).toContain('Demo')
    expect(await closing(id, OTHER)).toBeUndefined()
  })
  it('not when answered, closed already, or warned about', async () => {
    expect(await closing((await chat([10, -9])).id)).toBeUndefined()
    expect(await closing((await chat([25])).id)).toBeUndefined()
    const { id } = await chat([10])
    const c = (await closing(id))!
    await db.query('insert into whatsapp_window_alerts (conversation_id, waiting_since, tenant_id) select id, awaiting_reply_since, tenant_id from unified_conversations where id = $1', [id])
    expect(c && await closing(id)).toBeUndefined()
  })
  it('not when answered by email since', async () => {
    const { id, client } = await chat([10])
    await db.query('insert into unified_conversations (tenant_id, client_id, last_outbound_at) values ($1,$2,$3)', [T, client, ago(2)])
    expect(await closing(id)).toBeUndefined()
  })
  it('not a hidden chat, a blocked number, or somebody who said STOP', async () => {
    const [a, b, c] = [await chat([10]), await chat([10]), await chat([10])]
    await db.query('update whatsapp_conversations set is_hidden = true where id = $1', [a.wa])
    await db.query('insert into whatsapp_blocked_numbers (tenant_id, phone_number) values ($1,$2)', [T, b.phone])
    await db.query(`insert into whatsapp_consent_events (tenant_id, phone_number, kind, source, happened_at) values ($1,$2,'opt_out','customer_message',now())`, [T, c.phone])
    for (const x of [a, b, c]) expect(await closing(x.id)).toBeUndefined()
  })
  it('not somebody marked as no enquiry; a person who has the request is named', async () => {
    const { id, client } = await chat([10])
    const kase = (await one<{ id: string }>('select id from sales_cases where client_id = $1', [client])).id
    expect(kase).toBeTruthy()
    const staff = (await one<{ id: string }>(`insert into team_members (tenant_id, name, email, role) values ($1,'Demo Staff','staff@example.com','agent') returning id`, [T])).id
    await db.query('update sales_cases set assigned_to = $2 where id = $1', [kase, staff])
    expect((await closing(id))!.assigned_to).toBe(staff)
    await db.query(`update sales_cases set closed_as = 'not_enquiry', closed_at = now() where id = $1`, [kase])
    expect(await closing(id)).toBeUndefined()
  })
  it('the notes and the question are closed to people signed in', async () => {
    const can = await one<Record<string, boolean>>(`select has_table_privilege('authenticated','whatsapp_window_alerts','select') t, has_function_privilege('authenticated','whatsapp_windows_closing(uuid,timestamptz)','execute') f, has_function_privilege('service_role','whatsapp_windows_closing(uuid,timestamptz)','execute') s`)
    expect(can).toEqual({ t: false, f: false, s: true })
  })
})
