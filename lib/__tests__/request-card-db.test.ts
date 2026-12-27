import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// ============================================================================
// Migration 559 on the whole schema (every migration replayed): the request
// card, the chats waiting to be read, and what AI work costs.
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
const SQL = readFileSync(path.join(DIR, '559_request_card.sql'), 'utf8')
const ME = '00000000-0000-4000-8000-0000000000e1'
let db: PGlite
let T: string
let OTHER: string
let n = 0

const rows = async <R,>(q: string, p: unknown[] = []) => (await db.query<R>(q, p)).rows
const one = async <R,>(q: string, p: unknown[] = []) => (await rows<R>(q, p))[0]
const minutes = (d: Date) => Math.round((d.getTime() - Date.now()) / 60e3) + 0

const talk = async (tenant = T, at = new Date().toISOString()) => {
  const client = (await one<{ id: string }>(`insert into clients (tenant_id, first_name, last_name, phone, client_source, status) values ($1,'P',$2,$3,'whatsapp','lead') returning id`, [tenant, `${++n}`, `+1555${n}`])).id
  const id = (await one<{ id: string }>('insert into unified_conversations (tenant_id, client_id, last_inbound_at) values ($1,$2,$3) returning id', [tenant, client, at])).id
  return { id, client }
}
const writes = (id: string, at = new Date().toISOString()) => db.query('update unified_conversations set last_inbound_at = $2 where id = $1', [id, at])
type Wait = { due_at: Date; waiting_since: Date; tries: number }
const waiting = (id: string) => one<Wait>('select due_at, waiting_since, tries from chat_readings where conversation_id = $1', [id])
const request = async (client: string) => (await one<{ id: string }>('select id from sales_cases where client_id = $1', [client])).id
const card = (id: string) => one<{ details: Record<string, { value: unknown; quote: string | null; by: string }>; suggested: Record<string, { value: unknown }>; dismissed: Record<string, unknown> }>('select * from request_cards where case_id = $1', [id])
const read = (id: string, found: object, tenant = T) => db.query('select save_request_reading($1,$2,$3)', [tenant, id, JSON.stringify(found)])
const answer = (id: string, set: object, drop: string[] = [], passport: string | null = null, tenant = T) =>
  db.query('select answer_request_card($1,$2,$3,$4,$5,$6)', [tenant, id, JSON.stringify(set), drop, ME, passport])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '559').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
  T = (await one<{ id: string }>(`insert into tenants (company_name) values ('One Co') returning id`)).id
  OTHER = (await one<{ id: string }>(`insert into tenants (company_name) values ('Other Co') returning id`)).id
  await db.exec(SQL)
  await db.exec(SQL) // applied twice
  for (const t of [T, OTHER]) await db.query('insert into tenant_features (tenant_id) values ($1) on conflict do nothing', [t])
  await db.query('update tenant_features set reads_requests = true where tenant_id = $1', [T])
}, 120_000)

describe('which chats are read, and when', () => {
  it('a minute after they wrote, only where the company has it on', async () => {
    const mine = await talk()
    expect(minutes((await waiting(mine.id)).due_at)).toBe(1)
    expect(await waiting((await talk(OTHER)).id)).toBeUndefined()
  })
  it('five quick messages are one reading, and never later than ten minutes', async () => {
    const { id } = await talk()
    await db.query(`update chat_readings set due_at = now() + interval '10 seconds' where conversation_id = $1`, [id])
    await writes(id, new Date(Date.now() + 1000).toISOString())
    expect(minutes((await waiting(id)).due_at)).toBe(1)
    await db.query(`update chat_readings set waiting_since = now() - interval '20 minutes' where conversation_id = $1`, [id])
    await writes(id, new Date(Date.now() + 2000).toISOString())
    expect(minutes((await waiting(id)).due_at)).toBe(0)
  })
  it('not for old mail coming in with a sync, nor for our own messages', async () => {
    const { id } = await talk(T, new Date(Date.now() - 5 * 86400e3).toISOString())
    expect(await waiting(id)).toBeUndefined()
    await db.query('update unified_conversations set last_outbound_at = now() where id = $1', [id])
    expect(await waiting(id)).toBeUndefined()
  })
  it('one reader takes a chat; a message meanwhile keeps it on the list', async () => {
    const { id } = await talk()
    await db.query(`update chat_readings set due_at = now() - interval '1 second' where conversation_id = $1`, [id])
    const got = await rows<{ conversation_id: string; due_at: string; tries: number }>('select conversation_id, due_at::text, tries from claim_chat_readings(50)')
    const mine = got.find(g => g.conversation_id === id)!
    expect(mine.tries).toBe(1)
    expect((await rows<{ conversation_id: string }>('select * from claim_chat_readings(50)')).some(g => g.conversation_id === id)).toBe(false)
    await writes(id, new Date(Date.now() + 1000).toISOString())
    const done = (due: string) => db.query('delete from chat_readings where conversation_id = $1 and due_at = $2::timestamptz', [id, due])
    await done(mine.due_at)
    expect(await waiting(id)).toMatchObject({ tries: 0 })
    // Nobody wrote since: "done" takes it off.
    await done((await one<{ d: string }>('select due_at::text as d from chat_readings where conversation_id = $1', [id])).d)
    expect(await waiting(id)).toBeUndefined()
  })
})

describe('the card', () => {
  it('what is read is suggested; confirming keeps it, with who and the words', async () => {
    const { client } = await talk()
    const id = await request(client)
    await read(id, { adults: { value: 4, quote: 'we are four' }, cities: { value: ['Cairo', 'Luxor'], quote: 'Cairo and Luxor' } })
    expect(await card(id)).toMatchObject({ details: {}, suggested: { adults: { value: 4 } } })
    await answer(id, { adults: 4 })
    const c = await card(id)
    expect(c.details.adults).toMatchObject({ value: 4, by: ME, quote: 'we are four' })
    expect(Object.keys(c.suggested)).toEqual(['cities'])
  })
  it('a later message never changes what is confirmed; it is suggested beside it', async () => {
    const { client } = await talk()
    const id = await request(client)
    await answer(id, { adults: 2, cities: ['Cairo', 'Luxor'] })
    await read(id, { adults: { value: 5, quote: 'now five' }, cities: { value: ['Luxor', 'Cairo'], quote: 'x' } })
    const c = await card(id)
    expect(c.details.adults.value).toBe(2)
    expect(c.suggested).toEqual({ adults: { value: 5, quote: 'now five' } })
  })
  it('a value turned down or corrected is not suggested again; another one is', async () => {
    const { client } = await talk()
    const id = await request(client)
    await read(id, { adults: { value: 4, quote: 'a' }, budget: { value: '3000 USD', quote: 'b' } })
    await answer(id, { budget: '2000 USD' }, ['adults'])
    await read(id, { adults: { value: 4, quote: 'a' }, budget: { value: '3000 USD', quote: 'b' } })
    expect((await card(id)).suggested).toEqual({})
    await read(id, { adults: { value: 6, quote: 'c' } })
    expect((await card(id)).suggested.adults.value).toBe(6)
  })
  it('a confirmed nationality and language go on the client; a suggested one does not', async () => {
    const { client } = await talk()
    const id = await request(client)
    const who = () => one<{ nationality: string | null; passport_type: string | null; preferred_language: string | null }>('select nationality, passport_type, preferred_language from clients where id = $1', [client])
    const before = await who()
    await read(id, { nationality: { value: 'Spanish', quote: 'somos españoles' } })
    expect(await who()).toEqual(before)
    await answer(id, { nationality: 'Spanish', language: 'Spanish' }, [], 'euro_passport')
    expect(await who()).toEqual({ nationality: 'Spanish', passport_type: 'euro_passport', preferred_language: 'Spanish' })
    await answer(id, { nationality: null })
    expect((await card(id)).details.nationality).toBeUndefined()
  })
  it('another company can neither fill nor answer it', async () => {
    const id = await request((await talk()).client)
    await expect(read(id, {}, OTHER)).rejects.toThrow('request_not_found')
    await expect(answer(id, { adults: 1 }, [], null, OTHER)).rejects.toThrow('request_not_found')
  })
})

describe('AI cost', () => {
  it('adds up per company, day, kind and model', async () => {
    for (let i = 0; i < 2; i++) await db.query('select add_ai_usage($1,$2,$3,$4,$5,$6)', [T, 'Request cards', 'm', 1000, 100, 0.003])
    expect(await one('select calls, input_tokens, output_tokens, cost_usd::float as cost from ai_usage_days where tenant_id = $1', [T])).toEqual({ calls: 2, input_tokens: 2000, output_tokens: 200, cost: 0.006 })
  })
  it('staff can read the card and nothing else', async () => {
    const can = (t: string, what: string) => one<{ ok: boolean }>('select has_table_privilege($1, $2, $3) as ok', ['authenticated', t, what]).then(r => r.ok)
    expect(await can('request_cards', 'select')).toBe(true)
    for (const [t, w] of [['request_cards', 'update'], ['chat_readings', 'select'], ['ai_usage_days', 'select']]) expect(await can(t, w)).toBe(false)
  })
})
