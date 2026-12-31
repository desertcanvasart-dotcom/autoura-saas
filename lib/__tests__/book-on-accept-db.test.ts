import { describe, it, expect, beforeAll } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// Migration 563 on the whole schema (every migration replayed).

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
const add = async (name: string) => {
  const id = (await db.query<{ id: string }>('insert into tenants (company_name) values ($1) returning id', [name])).rows[0].id
  await db.query('insert into tenant_features (tenant_id) values ($1) on conflict do nothing', [id])
  return id
}
const on = async (id: string) => (await db.query<{ book_on_accept: boolean }>('select book_on_accept from tenant_features where tenant_id = $1', [id])).rows[0].book_on_accept

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUBS)
  for (const file of readdirSync(DIR).filter(f => f.endsWith('.sql') && f < '563').sort()) {
    try { await db.exec(readFileSync(path.join(DIR, file), 'utf8')) } catch { await db.exec('ROLLBACK').catch(() => undefined) }
  }
}, 120_000)

describe('563: booking by itself on Accept', () => {
  it('on for every company, new ones too; off for the demo; a second run keeps a company’s choice', async () => {
    const [co, demo] = [await add('One Co'), await add('Nile & Dune Travel')]
    const sql = readFileSync(path.join(DIR, '563_book_on_accept.sql'), 'utf8')
    await db.exec(sql)
    expect([await on(co), await on(demo)]).toEqual([true, false])
    expect(await on(await add('New Co'))).toBe(true)
    await db.query('update tenant_features set book_on_accept = false where tenant_id = $1', [co])
    await db.exec(sql)
    expect(await on(co)).toBe(false)
  }, 60_000)
})
