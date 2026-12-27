import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migration 564 on the whole schema (every migration replayed): somebody who
// writes on WhatsApp without a phone number.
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
const SQL = readFileSync(path.join(DIR, '564_whatsapp_user_ids.sql'), 'utf8')
let db: PGlite
let T: string
let OTHER: string
let n = 0
const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]

const id = () => `EG.1349120865530274${String(++n).padStart(4, '0')}`
const chat = async (address: string, o: { userId?: string; tenant?: string; phone?: string | null } = {}) => {
  const tenant = o.tenant ?? T
  const client = (await one<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, phone, client_source, status) values ($1,'P',$2,$3,'whatsapp','lead') returning id`, [tenant, `${++n}`, o.phone ?? null])).id
  const conv = (await one<{ id: string }>('insert into whatsapp_conversations (tenant_id, phone_number, client_id, client_name, wa_user_id) values ($1,$2,$3,$4,$5) returning id', [tenant, address, client, 'P', o.userId ?? null])).id
  return { id: conv, client }
}
const wrote = async (conv: string) => {
  const sid = `wamid.${++n}`
  await db.query(`insert into whatsapp_messages (tenant_id, conversation_id, message_sid, direction, message_body, status, sent_at, business_number) values ($1,$2,$3,'inbound','x','delivered',now(),'+201551770918')`, [T, conv, sid])
  return sid
}
const note = (sid: string, stop: boolean) => db.query('select note_whatsapp_consent($1,$2,$3,$4)', [T, sid, stop, stop ? 'STOP' : null])
const state = (to: string) => one<{ last_inbound_at: Date | null; stopped_at: Date | null }>(`select * from whatsapp_send_state($1,$2,'+201551770918',true)`, [T, to])
const sender = async (userId: string, phone: string | null = null, tenant = T) =>
  (await one<{ s: string }>('select whatsapp_sender($1,$2,$3) s', [tenant, userId, phone])).s

let before: { conv: string; client: string }
beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '564').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  T = (await one<{ id: string }>(`insert into tenants (company_name) values ('One Co') returning id`)).id
  OTHER = (await one<{ id: string }>(`insert into tenants (company_name) values ('Other Co') returning id`)).id
  const client = (await one<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, phone, client_source, status) values ($1,'Old','One','+201009999999','whatsapp','lead') returning id`, [T])).id
  const conv = (await one<{ id: string }>(`insert into whatsapp_conversations (tenant_id, phone_number, client_id) values ($1,'+201009999999',$2) returning id`, [T, client])).id
  before = { conv, client }
  await db.exec(SQL)
  await db.exec(SQL) // safe to run twice
}, 180_000)

describe('somebody who writes without a phone number', () => {
  it('gets a chat in the inbox, and can be answered for 24 hours', async () => {
    const who = id()
    expect(await sender(who)).toBe(who)
    const c = await chat(who, { userId: who })
    await note(await wrote(c.id), false)
    expect(await one('select contact_phone, client_id from unified_conversations where whatsapp_conversation_id = $1', [c.id])).toEqual({ contact_phone: who, client_id: c.client })
    const s = await state(who)
    expect(s.last_inbound_at).not.toBeNull()
    expect(s.stopped_at).toBeNull()
  })
  it('takes the longest ID WhatsApp may give', async () => {
    const who = `EG.${'a1'.repeat(64)}`
    const c = await chat(who, { userId: who })
    expect((await one<{ p: string }>('select phone_number p from whatsapp_conversations where id = $1', [c.id])).p).toBe(who)
  })
  it('its digits are never read as a phone number', async () => {
    expect((await one<{ d: string | null }>(`select contact_digits('EG.201009999999') d`)).d).toBeNull()
    expect(await rows(`select * from client_matches($1, null, 'EG.201009999999')`, [T])).toEqual([])
    expect((await state('EG.201009999999')).last_inbound_at).toBeNull()
  })
  it('the number that comes later goes to the same chat, its client, STOP and block', async () => {
    const who = id()
    const c = await chat(who, { userId: who })
    await note(await wrote(c.id), true)
    await db.query('insert into whatsapp_blocked_numbers (tenant_id, phone_number) values ($1,$2)', [T, who])
    expect(await sender(who, '+201001112223')).toBe('+201001112223')
    expect(await one('select phone_number, wa_user_id from whatsapp_conversations where id = $1', [c.id])).toEqual({ phone_number: '+201001112223', wa_user_id: who })
    expect(await one('select contact_phone from unified_conversations where whatsapp_conversation_id = $1', [c.id])).toEqual({ contact_phone: '+201001112223' })
    expect(await one('select phone from clients where id = $1', [c.client])).toEqual({ phone: '+201001112223' })
    expect((await state('+201001112223')).stopped_at).not.toBeNull()
    expect(await rows('select phone_number from whatsapp_blocked_numbers where tenant_id = $1', [T])).toEqual([{ phone_number: '+201001112223' }])
    // And without it again: still that chat.
    expect(await sender(who)).toBe('+201001112223')
  })
  it('a number somebody typed on the client is kept', async () => {
    const who = id()
    const c = await chat(who, { userId: who, phone: '+441234567890' })
    await sender(who, '+201001112224')
    expect(await one('select phone from clients where id = $1', [c.client])).toEqual({ phone: '+441234567890' })
  })
})

describe('somebody whose number is known', () => {
  it('is remembered by their ID, so a message without the number finds the chat', async () => {
    const who = id()
    expect(await sender(who, '201009999999')).toBe('+201009999999')
    expect(await one('select wa_user_id from whatsapp_conversations where id = $1', [before.conv])).toEqual({ wa_user_id: who })
    expect(await sender(who)).toBe('+201009999999')
  })
  it('with two chats, the one with the number is used and nothing is lost', async () => {
    const who = id()
    const old = await chat(who, { userId: who })
    const real = await chat('+201005556667', { phone: '+201005556667' })
    expect(await sender(who, '+201005556667')).toBe('+201005556667')
    expect(await sender(who)).toBe('+201005556667')
    expect(await rows('select id from whatsapp_conversations where id = any($1)', [[old.id, real.id]])).toHaveLength(2)
    expect(await one('select phone from clients where id = $1', [old.client])).toEqual({ phone: '+201005556667' })
  })
  it('one company never learns it from another', async () => {
    const who = id()
    await sender(who, '+201009999999')
    expect(await sender(who, null, OTHER)).toBe(who)
  })
  it('signed-in users cannot ask', async () => {
    expect((await one<{ ok: boolean }>(`select has_function_privilege('authenticated','whatsapp_sender(uuid,text,text)','execute') ok`)).ok).toBe(false)
  })
})
