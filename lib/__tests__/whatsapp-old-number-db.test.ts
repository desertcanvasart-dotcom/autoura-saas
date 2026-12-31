import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migration 558 on the whole schema: a hidden chat comes back when they write,
// and a company's old number stays its own.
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
const SQL = readFileSync(path.join(DIR, '558_whatsapp_old_number_and_hidden.sql'), 'utf8')
let db: PGlite
let A: string
let B: string
let missed: string
let handled: string
let n = 0

const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]
const chat = async () => (await one<{ id: string }>('insert into whatsapp_conversations (tenant_id, phone_number, status) values ($1,$2,$3) returning id', [A, `+1555000${++n}`, 'active'])).id
// Before or after a message is told by the clock, and two queries can fall in the same millisecond.
const tick = () => new Promise(r => setTimeout(r, 5))
const hide = async (id: string) => {
  await tick()
  await db.query('update whatsapp_conversations set is_hidden=true, hidden_at=now() where id=$1', [id])
  await tick()
}
const message = (id: string, direction: string) =>
  db.query(`insert into whatsapp_messages (tenant_id, conversation_id, message_sid, direction, message_body, status) values ($1,$2,$3,$4,'x','delivered')`, [A, id, `SM${++n}`, direction])
const put = (id: string) => one<{ is_hidden: boolean; hidden_at: Date | null; unread_count: number }>('select is_hidden, hidden_at, unread_count from whatsapp_conversations where id=$1', [id])
const number = (tenant: string, value: string | null) => db.query('update tenants set whatsapp_number=$1 where id=$2', [value, tenant])
const old = () => rows<{ number: string; tenant_id: string }>('select number, tenant_id from whatsapp_old_numbers order by number')

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '558').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  A = (await one<{ id: string }>(`insert into tenants (company_name) values ('One Co') returning id`)).id
  B = (await one<{ id: string }>(`insert into tenants (company_name) values ('Other Co') returning id`)).id
  missed = await chat(); await hide(missed)
  // Hidden a minute before: the two can otherwise share a millisecond.
  await db.query(`update whatsapp_conversations set hidden_at = now() - interval '1 minute' where id=$1`, [missed])
  await message(missed, 'inbound')
  handled = await chat(); await message(handled, 'inbound'); await hide(handled)
  await db.exec(SQL)
  await db.exec(SQL)
}, 120_000)

describe('a hidden chat', () => {
  it('that was written to since it was hidden is shown again; one that was not stays hidden', async () => {
    expect((await put(missed)).is_hidden).toBe(false)
    expect((await put(handled)).is_hidden).toBe(true)
  })
  it('comes back, unread, when they write; a message of ours does not bring it back', async () => {
    const id = await chat()
    await hide(id)
    await message(id, 'outbound')
    expect((await put(id)).is_hidden).toBe(true)
    await message(id, 'inbound')
    expect(await put(id)).toEqual({ is_hidden: false, hidden_at: null, unread_count: 1 })
  })
})

describe('an old number', () => {
  it('stays the company’s when it moves to a new one, also when the old one was removed first', async () => {
    await number(A, '+201500000001'); await number(A, null); await number(A, '+201500000002')
    await db.query(`update tenants set company_name='One Co.' where id=$1`, [A])
    expect(await old()).toEqual([{ number: '+201500000001', tenant_id: A }])
  })
  it('is nobody’s old number once another company, or the same one, has it', async () => {
    await number(B, '+201500000001')
    expect(await old()).toEqual([])
    await number(B, '+201500000003')
    await number(B, '+201500000001')
    expect(await old()).toEqual([{ number: '+201500000003', tenant_id: B }])
  })
  it('cannot be claimed by a signed-in user', async () => {
    for (const role of ['anon', 'authenticated']) for (const p of ['select', 'insert', 'update', 'delete']) {
      expect((await one<{ ok: boolean }>(`select has_table_privilege('${role}', 'whatsapp_old_numbers', '${p}') ok`)).ok, `${role} ${p}`).toBe(false)
    }
  })
})
