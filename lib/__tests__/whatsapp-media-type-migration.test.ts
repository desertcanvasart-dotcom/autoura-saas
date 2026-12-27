import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// Migration 559 on a real Postgres (PGlite): a voice note from a company's own
// Meta number ("audio/ogg; codecs=opus") is stored, and unified_messages is
// the same view afterwards, with the same doors shut.

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const sql559 = read('559_whatsapp_media_type_text.sql')
const viewOf = (sql: string) => sql.slice(sql.search(/CREATE (OR REPLACE )?VIEW/)).split(';')[0]
const VOICE = 'audio/ogg; codecs=opus'
const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

let db: PGlite
const store = (type: string) => db.query(
  `insert into whatsapp_messages (conversation_id, direction, status, media_type) values ('00000000-0000-4000-8000-0000000000c1', 'inbound', 'delivered', $1)`, [type])
const columns = async () => (await db.query<{ column_name: string }>(
  `select column_name from information_schema.columns where table_name = 'unified_messages' order by ordinal_position`)).rows.map(r => r.column_name)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create table whatsapp_conversations (id uuid primary key, phone_number varchar(20));
    create table unified_conversations (id uuid primary key, whatsapp_conversation_id uuid);
    create table whatsapp_messages (id uuid primary key default gen_random_uuid(), tenant_id uuid, conversation_id uuid,
      message_text text, direction varchar(10), media_url text, media_type varchar(20), status varchar(20),
      sent_at timestamptz default now(), created_at timestamptz default now());
    create table email_messages (id uuid, tenant_id uuid, unified_conversation_id uuid, direction varchar(10), from_email text,
      to_email text, body_text text, snippet text, subject text, is_read boolean, sent_at timestamptz, created_at timestamptz);
    create table trip_messages (id uuid, tenant_id uuid, unified_conversation_id uuid, sender_name text, content text,
      direction text, is_read boolean, created_at timestamptz);
    insert into whatsapp_conversations values ('00000000-0000-4000-8000-0000000000c1', '+201000000000');
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    ${viewOf(read('292_trip_channel_db_integration.sql'))};
  `)
})

describe('migration 559', () => {
  it('stores the types Meta sends, keeps the old rows and the view, and can run twice', async () => {
    await expect(store(VOICE)).rejects.toThrow(/too long/)
    await store('image/jpeg')
    const before = await columns()

    await db.exec(sql559)
    await db.exec(sql559)
    await store(VOICE)
    await store(WORD)

    expect(await columns()).toEqual(before)
    const { rows } = await db.query<{ media_type: string }>('select media_type from unified_messages')
    expect(rows.map(r => r.media_type).sort()).toEqual([WORD, VOICE, 'image/jpeg'].sort())
  })

  it('leaves the view readable by the app only, and never past row security', async () => {
    const { rows } = await db.query(`select has_table_privilege('anon', 'unified_messages', 'select') as anon,
      has_table_privilege('authenticated', 'unified_messages', 'select') as app,
      has_table_privilege('service_role', 'unified_messages', 'select') as server,
      (select reloptions::text from pg_class where relname = 'unified_messages') as options`)
    expect(rows[0]).toEqual({ anon: false, app: true, server: true, options: '{security_invoker=true}' })
  })

  it('is the view of 292, word for word but for the empty type', () => {
    const plain = (v: string) => v.replace(/OR REPLACE |public\./g, '').replace(/character varying AS media_type/g, 'text AS media_type').replace(/\s+/g, ' ').trim()
    expect(plain(viewOf(sql559.slice(sql559.indexOf('CREATE VIEW'))))).toBe(plain(viewOf(read('292_trip_channel_db_integration.sql'))))
  })
})
