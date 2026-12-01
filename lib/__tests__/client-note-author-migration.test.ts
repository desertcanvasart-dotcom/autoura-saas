import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 482 on a real Postgres (PGlite): a client note records who wrote
// it and keeps their name, even after that author's login is deleted (as
// removing an AI agent does). A signed-in caller cannot claim or change
// authorship.
// ============================================================================

const sql482 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/482_client_note_author.sql'), 'utf8')
const T = '00000000-0000-4000-8000-00000000000a'
const PERSON = '00000000-0000-4000-8000-0000000000a1'
const NO_NAME = '00000000-0000-4000-8000-0000000000a2'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const CLIENT = '00000000-0000-4000-8000-0000000000c1'

let db: PGlite

const as = async (uid: string | null) =>
  db.query(`select set_config('request.jwt.claims', $1, false)`, [uid ? JSON.stringify({ sub: uid }) : ''])

const insertNote = async (text: string, createdBy: string | null = null) =>
  (await db.query<{ id: string; created_by: string | null; created_by_name: string | null }>(
    `insert into client_notes (tenant_id, client_id, note_text, created_by) values ($1, $2, $3, $4) returning id, created_by, created_by_name`,
    [T, CLIENT, text, createdBy])).rows[0]

const note = async (id: string) =>
  (await db.query<{ created_by: string | null; created_by_name: string | null; note_text: string }>(
    'select created_by, created_by_name, note_text from client_notes where id = $1', [id])).rows[0]

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    create table user_profiles (id uuid primary key, email text, full_name text);
    create table agents (id uuid primary key, tenant_id uuid, name text not null);
    create table client_notes (
      id uuid primary key default gen_random_uuid(), tenant_id uuid not null, client_id uuid not null,
      note_text text not null, note_type text default 'general', is_internal boolean default true,
      created_by uuid references auth.users(id) on delete set null,
      created_at timestamptz default now(), updated_at timestamptz default now());

    insert into auth.users values ('${PERSON}', 'sara@example.com'), ('${NO_NAME}', 'ops@example.com'), ('${AGENT}', 'agent-x@agents.getautoura.net');
    insert into user_profiles values ('${PERSON}', 'sara@example.com', 'Sara Adel'), ('${NO_NAME}', 'ops@example.com', '');
    insert into agents values ('${AGENT}', '${T}', 'CX agent');
  `)
  // An agent note written before 482 (created_by set, no name yet): the backfill names it.
  await db.query(`insert into client_notes (tenant_id, client_id, note_text, created_by) values ($1, $2, 'before 482', $3)`, [T, CLIENT, AGENT])
  await db.exec(sql482)
})

describe('482 — a client note keeps its author', () => {
  it('backfills the name on notes that already had an author', async () => {
    const r = await db.query<{ created_by_name: string }>(`select created_by_name from client_notes where note_text = 'before 482'`)
    expect(r.rows[0].created_by_name).toBe('CX agent')
  })

  it("a person's note records them and their name, though the browser sent no author", async () => {
    await as(PERSON)
    expect(await insertNote('from the client page')).toMatchObject({ created_by: PERSON, created_by_name: 'Sara Adel' })
  })

  it('a signed-in caller cannot claim someone else wrote it', async () => {
    await as(PERSON)
    expect(await insertNote('forged', AGENT)).toMatchObject({ created_by: PERSON, created_by_name: 'Sara Adel' })
  })

  it("a profile with no full name falls back to the email", async () => {
    await as(NO_NAME)
    expect((await insertNote('no name')).created_by_name).toBe('ops@example.com')
  })

  it("an agent's note carries the agent's name", async () => {
    await as(AGENT)
    expect(await insertNote('from /api/v1', AGENT)).toMatchObject({ created_by: AGENT, created_by_name: 'CX agent' })
  })

  it('editing a note cannot change its author', async () => {
    await as(AGENT)
    const n = await insertNote('to edit', AGENT)
    await as(PERSON)
    await db.query(`update client_notes set note_text = 'edited', created_by = $2, created_by_name = 'Someone else' where id = $1`, [n.id, PERSON])
    expect(await note(n.id)).toEqual({ note_text: 'edited', created_by: AGENT, created_by_name: 'CX agent' })
  })

  it("removing the agent (its login deleted) keeps its notes' author name", async () => {
    await as(AGENT)
    const n = await insertNote('kept', AGENT)
    await as(null) // the admin API deletes the login with no signed-in caller
    await db.query('delete from agents where id = $1', [AGENT])
    await db.query('delete from auth.users where id = $1', [AGENT])
    expect(await note(n.id)).toMatchObject({ created_by: null, created_by_name: 'CX agent' })
  })

  it('server writers with no caller keep what they send', async () => {
    await as(null)
    expect(await insertNote('website enquiry')).toMatchObject({ created_by: null, created_by_name: null })
    expect((await insertNote('by a named user', PERSON)).created_by_name).toBe('Sara Adel')
  })
})
