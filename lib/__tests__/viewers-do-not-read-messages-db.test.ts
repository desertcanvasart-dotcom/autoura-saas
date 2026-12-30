import { describe, it, expect, beforeAll } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { migration, people, schemaBefore, type Role } from './_access-db'

// ============================================================================
// Migration 571 on the whole schema: a viewer's own login reads no email,
// chat or note. Invented companies, people and words.
// ============================================================================

const FILE = '571_viewers_do_not_read_messages.sql'
const POLICY = 'Viewers do not read messages or notes'
const ROLES: Role[] = ['owner', 'admin', 'manager', 'member', 'viewer', 'agent']
const LISTED = [...new Set(migration(FILE).split('ARRAY[')[1].split('];')[0].replace(/--.*$/gm, '').match(/'(\w+)'/g)!.map(t => t.slice(1, -1)))]

/** What a viewer must not read, and one real column of each. */
const PRIVATE: Array<[table: string, column: string]> = [
  ['email_messages', 'subject'], ['unified_conversations', 'contact_email'], ['whatsapp_messages', 'message_body'],
  ['whatsapp_conversations', 'phone_number'], ['website_chat_messages', 'content'], ['trip_messages', 'content'],
  ['communication_inbox', 'message_body'], ['client_notes', 'id'], ['clients', 'internal_notes'], ['bookings', 'internal_notes'],
  ['tour_departures', 'internal_notes'],
]

let db: PGlite
let p: ReturnType<typeof people>
let A: string, B: string
const at: Record<string, string> = {}
let made = 0

beforeAll(async () => {
  db = await schemaBefore('571')
  p = people(db)
  A = await p.company('Alpha Co'); B = await p.company('Beta Co')
  for (const role of ROLES) at[role] = await p.login(A, role)
  await db.exec(`SET session_replication_role = replica`)
  for (const t of [A, B]) for (const [table, column] of PRIVATE) await fill(table, column, t)
  await db.exec(`SET session_replication_role = origin`)
}, 180_000)

async function fill(table: string, column: string, tenant: string) {
  const cols = (await db.query<{ n: string; t: string; need: boolean }>(
    `select column_name n, data_type t, (is_nullable = 'NO' and column_default is null) need from information_schema.columns where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER'`, [table])).rows
  const use = cols.filter(c => c.need || c.n === column || c.n === 'tenant_id')
  const value = (c: { n: string; t: string }) => c.n === 'tenant_id' ? tenant
    : /uuid/.test(c.t) ? crypto.randomUUID() : /numeric|int|double/.test(c.t) ? 7
      : /date|time/.test(c.t) ? '2027-01-01' : /bool/.test(c.t) ? true : /json/.test(c.t) ? '{}' : /ARRAY/.test(c.t) ? '{}' : `made-up-${++made}`
  const checks = (await db.query<{ c: string }>(`select conname c from pg_constraint where conrelid = ('public.' || $1)::regclass and contype = 'c'`, [table])).rows
  for (const { c } of checks) await db.exec(`ALTER TABLE public.${table} DROP CONSTRAINT "${c}"`)
  await db.query(`insert into ${table} (${use.map(c => c.n).join(',')}) values (${use.map((_, i) => `$${i + 1}`).join(',')})`, use.map(value))
}

const reads = async (who: string, table: string, column: string) => {
  const r = await p.as<{ v: unknown }>(who, `select ${column} v from ${table} where ${column} is not null`)
  if (r.code) throw new Error(`${table}: ${r.code}`)
  return r.rows.length
}
/** One at a time: the login is a setting of the one connection they share. */
const everyone = async () => {
  const seen: Record<string, Record<string, number>> = {}
  for (const role of ROLES) { seen[role] = {}; for (const [t, c] of PRIVATE) seen[role][t] = await reads(at[role], t, c) }
  return seen
}

describe('viewers and messages', () => {
  let before: Record<string, Record<string, number>>
  it('before 571: a viewer reads them all', async () => {
    before = await everyone()
    expect(before.viewer).toEqual(Object.fromEntries(PRIVATE.map(([t]) => [t, 1])))
  })
  it('after 571, applied twice: a viewer reads none; every other role reads what it read', async () => {
    await db.exec(migration(FILE)); await db.exec(migration(FILE))
    const after = await everyone()
    expect(Object.entries(after.viewer).filter(([, n]) => n > 0)).toEqual([])
    for (const role of ROLES.filter(r => r !== 'viewer')) expect([role, after[role]]).toEqual([role, before[role]])
    expect(after.member).toEqual(Object.fromEntries(PRIVATE.map(([t]) => [t, 1])))
  })
  it('the view over the chats follows', async () => {
    expect((await p.as(at.viewer, 'select 1 from unified_messages')).rows).toEqual([])
  })
  it('every table it lists exists, has a company column and got the rule', async () => {
    const got = (await db.query<{ t: string }>(`select tablename t from pg_policies where policyname = '${POLICY}'`)).rows.map(r => r.t).sort()
    expect(got).toEqual([...LISTED].sort())
  })
  it('nobody reads another company', async () => {
    for (const role of ROLES) for (const [table] of PRIVATE) expect((await p.as(at[role], `select 1 from ${table} where tenant_id = $1`, [B])).rows).toEqual([])
  })
  it('the server still reads everything', async () => {
    await db.exec('SET ROLE service_role')
    const n = (await db.query('select 1 from email_messages')).rows.length
    await db.exec('RESET ROLE')
    expect(n).toBe(2)
  })
  it('no table with the text of a message or a customer note is left open', async () => {
    const FINE = new Set(['email_client_links', 'email_signatures', 'message_templates', 'scheduled_emails', 'support_messages', 'whatsapp_templates',
      // error text of a person's own mailbox
      'email_sync_state',
      'email_rules', 'whatsapp_held_messages'])
    const open = (await db.query<{ t: string }>(`
      select distinct k.relname t from pg_class k where k.relnamespace = 'public'::regnamespace and k.relkind = 'r'
        and k.relname ~ '(message|conversation|communication|client_note|email|chat)'
        and exists (select 1 from information_schema.columns c where c.table_schema='public' and c.table_name = k.relname and c.column_name ~ '(^|_)(notes?|snippet|transcript|body|message|text|content|summary)$')
        and exists (select 1 from pg_policies y where y.tablename = k.relname and y.permissive = 'PERMISSIVE' and y.cmd in ('SELECT','ALL') and not y.roles = '{service_role}')
        and not exists (select 1 from pg_policies y where y.tablename = k.relname and y.policyname like 'Viewers do not read%') order by 1`)).rows.map(r => r.t)
    expect(open.filter(t => !FINE.has(t))).toEqual([])
  })
  it('the way back restores what a viewer read', async () => {
    const undo = migration(FILE).split('-- UNDO')[1].split('-- =====')[0].split('\n').slice(1).map(l => l.replace(/^--/, '')).join('\n')
    await db.exec('BEGIN'); await db.exec(undo)
    expect(await reads(at.viewer, 'email_messages', 'subject')).toBe(1)
    await db.exec('ROLLBACK')
    expect(await reads(at.viewer, 'email_messages', 'subject')).toBe(0)
  })
})
