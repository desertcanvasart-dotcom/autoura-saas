import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 486 on a real Postgres (PGlite): linking a client to a WhatsApp
// conversation links its inbox conversation too (never over a different
// client, never across companies), and the ones that missed it are filled in.
// ============================================================================

const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/486_inbox_client_link.sql'), 'utf8')
const T = '00000000-0000-4000-8000-00000000000a'
const U = '00000000-0000-4000-8000-00000000000b'
const C1 = '00000000-0000-4000-8000-0000000000c1'
const C2 = '00000000-0000-4000-8000-0000000000c2'
const W_OLD = '00000000-0000-4000-8000-0000000000d1'
const W_NEW = '00000000-0000-4000-8000-0000000000d2'
const W_OTHER = '00000000-0000-4000-8000-0000000000d3'

let db: PGlite
const unifiedClient = async (wa: string) =>
  (await db.query<{ client_id: string | null }>('select client_id from unified_conversations where whatsapp_conversation_id = $1', [wa])).rows[0]?.client_id

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create table whatsapp_conversations (id uuid primary key, tenant_id uuid not null, client_id uuid);
    create table unified_conversations (id uuid primary key default gen_random_uuid(), tenant_id uuid not null,
      whatsapp_conversation_id uuid, client_id uuid, updated_at timestamptz);
    insert into whatsapp_conversations values ('${W_OLD}', '${T}', '${C1}'), ('${W_NEW}', '${T}', null), ('${W_OTHER}', '${T}', null);
    insert into unified_conversations (tenant_id, whatsapp_conversation_id, client_id) values
      ('${T}', '${W_OLD}', null),   -- missed its client before 486
      ('${T}', '${W_NEW}', null),
      ('${T}', '${W_OTHER}', '${C2}'), -- already names a client
      ('${U}', '${W_NEW}', null);   -- another company's row pointing at the same id: never touched
  `)
  await db.exec(sql)
})

describe('486 — inbox conversations keep their WhatsApp client', () => {
  it('fills in the conversations that missed their client', async () => {
    expect(await unifiedClient(W_OLD)).toBe(C1)
  })

  it('a client linked later reaches the inbox conversation, in that company only', async () => {
    await db.exec(`update whatsapp_conversations set client_id = '${C1}' where id = '${W_NEW}'`)
    const rows = (await db.query<{ tenant_id: string; client_id: string | null }>(
      'select tenant_id, client_id from unified_conversations where whatsapp_conversation_id = $1 order by tenant_id', [W_NEW])).rows
    expect(rows).toEqual([{ tenant_id: T, client_id: C1 }, { tenant_id: U, client_id: null }])
  })

  it('never replaces a different client already on the inbox conversation', async () => {
    await db.exec(`update whatsapp_conversations set client_id = '${C1}' where id = '${W_OTHER}'`)
    expect(await unifiedClient(W_OTHER)).toBe(C2)
  })

  it('follows a change of client it had copied', async () => {
    await db.exec(`update whatsapp_conversations set client_id = '${C2}' where id = '${W_NEW}'`)
    const r = await db.query<{ client_id: string }>('select client_id from unified_conversations where whatsapp_conversation_id = $1 and tenant_id = $2', [W_NEW, T])
    expect(r.rows[0].client_id).toBe(C2)
  })
})
