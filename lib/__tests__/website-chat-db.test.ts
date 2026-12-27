import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migration 565 on the whole schema (every migration replayed): the website
// chat in the inbox.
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
const SQL = readFileSync(path.join(DIR, '565_website_chat.sql'), 'utf8')
let db: PGlite
let T: string
let n = 0
const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]

/** A visitor known by their email, and their chat; `seen` seconds ago on the page. */
const chat = async (seen: number | null = 0) => {
  const email = `visitor${++n}@example.com`
  const client = (await one<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, email, client_source, status) values ($1,'V',$2,$3,'concierge','lead') returning id`, [T, `${n}`, email])).id
  const conv = (await one<{ id: string }>('select find_or_create_unified_conversation($1,$2,null,$3) id', [T, email, `V ${n}`])).id
  const id = (await one<{ id: string }>(`insert into website_chats (tenant_id, site_conversation_id, unified_conversation_id, visitor_email, last_seen_at)
    values ($1,$2,$3,$4, now() - make_interval(secs => $5::int)) returning id`, [T, `site-${n}`, conv, email, seen])).id
  return { id, conv, client, email }
}
const say = (c: { id: string }, author: 'visitor' | 'ai' | 'team', minutesAgo: number, text = author) => one<{ id: string }>(
  `insert into website_chat_messages (tenant_id, chat_id, site_message_id, author, content, created_at)
   values ($1,$2,$3,$4,$5, now() - make_interval(mins => $6::int)) returning id`, [T, c.id, author === 'team' ? null : `m${++n}`, author, text, minutesAgo])
const talk = (c: { conv: string }) => one<Record<string, unknown>>('select total_messages t, unread_messages u, last_message_channel ch, awaiting_reply_since is not null waits, last_outbound_at is not null answered, last_message_preview p from unified_conversations where id = $1', [c.conv])
const claim = (id: string | null) => rows<{ id: string; visitor_email: string }>('select * from claim_away_replies($1)', [id])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '565').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  T = (await one<{ id: string }>(`insert into tenants (company_name) values ('One Co') returning id`)).id
  // Production has no such rule (checked 2026-12-28); the replay of the old files leaves one.
  await db.exec('ALTER TABLE clients DROP CONSTRAINT IF EXISTS clients_client_source_check')
  await db.exec(SQL)
  await db.exec(SQL) // safe to run twice
}, 180_000)

describe('the website chat in the inbox', () => {
  it('counts the messages, and waits for a person though the AI answered', async () => {
    const c = await chat()
    await say(c, 'visitor', 5, 'Hello'); await say(c, 'ai', 4, 'Hi, I am the concierge')
    expect(await talk(c)).toEqual({ t: 2, u: 1, ch: 'website', waits: true, answered: false, p: 'Hi, I am the concierge' })
    await say(c, 'team', 3, 'Nour here')
    expect(await talk(c)).toMatchObject({ t: 3, u: 1, waits: false, answered: true, p: 'Nour here' })
    await db.query('update website_chat_messages set is_read = true where chat_id = $1 and author = $2', [c.id, 'visitor'])
    expect(await talk(c)).toMatchObject({ u: 0 })
  })

  it('opens a request filed under AI Concierge, answered only by a person', async () => {
    const c = await chat()
    await say(c, 'visitor', 5); await say(c, 'ai', 4)
    const cases = () => rows<{ source: string; replied: boolean }>('select source, first_reply_at is not null replied from sales_cases where client_id = $1', [c.client])
    expect(await cases()).toEqual([{ source: 'concierge', replied: false }])
    await db.query('update sales_cases set opened_at = now() - interval \'6 minutes\' where client_id = $1', [c.client])
    await say(c, 'team', 1)
    expect(await cases()).toEqual([{ source: 'concierge', replied: true }])
  })

  it('files a customer who comes back through the chat under AI Concierge too', async () => {
    const c = await chat()
    await db.query(`update clients set created_at = now() - interval '1 year', client_source = 'direct' where id = $1`, [c.client])
    await db.query('delete from sales_cases where client_id = $1', [c.client])
    await say(c, 'visitor', 1)
    expect(await rows('select source from sales_cases where client_id = $1', [c.client])).toEqual([{ source: 'concierge' }])
  })

  it('keeps the same message once', async () => {
    const c = await chat()
    const add = () => db.query(`insert into website_chat_messages (tenant_id, chat_id, site_message_id, author, content) values ($1,$2,'same','visitor','x') on conflict (chat_id, site_message_id) do nothing`, [T, c.id])
    await add(); await add()
    expect(await talk(c)).toMatchObject({ t: 1 })
  })
})

describe('an answer to somebody who has left', () => {
  it('is given out once, and only when they are away', async () => {
    const here = await chat(5)
    const a = await say(here, 'team', 0)
    expect(await claim(a.id)).toEqual([])
    const left = await chat(60)
    const b = await say(left, 'team', 0)
    expect(await claim(b.id)).toMatchObject([{ id: b.id, visitor_email: left.email }])
    expect(await claim(b.id)).toEqual([])
  })

  it('is found by the timer after a minute, unless the website has it', async () => {
    const left = await chat(120)
    const waiting = await say(left, 'team', 2)
    const got = await say(left, 'team', 2)
    await db.query('update website_chat_messages set delivered_at = now() where id = $1', [got.id])
    const fresh = await say(left, 'team', 0)
    const ids = (await claim(null)).map(r => r.id)
    expect(ids).toContain(waiting.id)
    expect(ids).not.toContain(got.id)
    expect(ids).not.toContain(fresh.id)
  })

  it('goes out after five minutes even when the page is open and does not take it', async () => {
    const m = await say(await chat(0), 'team', 6)
    expect((await claim(null)).map(r => r.id)).toContain(m.id)
  })
})

describe('who may do what', () => {
  const may = (role: string, table: string, right: string) => one<{ ok: boolean }>('select has_table_privilege($1,$2,$3) ok', [role, table, right]).then(r => r.ok)
  it('lets staff read, and change only whether it was read', async () => {
    for (const t of ['website_chats', 'website_chat_messages']) {
      expect(await may('authenticated', t, 'SELECT')).toBe(true)
      expect(await may('authenticated', t, 'INSERT')).toBe(false)
      expect(await may('authenticated', t, 'UPDATE')).toBe(false)
      expect(await may('authenticated', t, 'DELETE')).toBe(false)
      expect(await may('anon', t, 'SELECT')).toBe(false)
    }
    expect((await one<{ ok: boolean }>(`select has_column_privilege('authenticated','website_chat_messages','is_read','UPDATE') ok`)).ok).toBe(true)
    expect((await one<{ ok: boolean }>(`select has_function_privilege('authenticated','claim_away_replies(uuid,integer)','EXECUTE') ok`)).ok).toBe(false)
    expect(await may('anon', 'unified_messages', 'SELECT')).toBe(false)
  })
})
