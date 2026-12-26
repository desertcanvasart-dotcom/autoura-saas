import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// Migration 550 on a real Postgres (conversational CRM audit, X2).
//
// Five Copilot tables let a person who belongs to two companies see both
// companies' rows at once, and let a deactivated member keep reading. The
// tables are built here with the policies exactly as migrations 203, 205 and
// 023 wrote them; the leak is shown first, then 550 is applied and the same
// people are asked again.

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const mig = read('550_copilot_tables_active_company.sql')

const TABLES = ['communication_threads', 'communication_inbox', 'communication_drafts', 'copilot_knowledge', 'scheduled_sends'] as const

/** The CREATE POLICY statements a migration wrote for the five tables, verbatim. */
function oldPolicies(file: string): string[] {
  return [...read(file).matchAll(/CREATE POLICY[^;]+;/g)]
    .map(m => m[0])
    .filter(sql => TABLES.some(t => new RegExp(`\\bON\\s+(public\\.)?${t}\\b`).test(sql)))
}

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const BOTH = '00000000-0000-0000-0000-0000000000c1'     // an active member of A and of B
const ONLY_A = '00000000-0000-0000-0000-0000000000a1'
const OUTSIDER = '00000000-0000-0000-0000-0000000000d1' // a member of neither
const LEFT_A = '00000000-0000-0000-0000-0000000000a9'   // deactivated in A

let db: PGlite

async function as<T = Record<string, unknown>>(user: string, sql: string) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role;')
  }
}

/** Which companies' rows this person can read in a table. */
async function sees(user: string, table: string): Promise<string[]> {
  const rows = await as<{ tenant_id: string }>(user, `select distinct tenant_id from ${table} order by 1`)
  return rows.map(r => r.tenant_id)
}

const workIn = (user: string, tenant: string) =>
  db.exec(`update user_profiles set active_tenant_id = '${tenant}' where id = '${user}'`)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;

    create table tenants(id uuid primary key);
    create table user_profiles(id uuid primary key, active_tenant_id uuid);
    create table tenant_members(user_id uuid, tenant_id uuid, role text, status text, joined_at timestamptz default now());
    insert into tenants values ('${A}'), ('${B}');
    insert into user_profiles(id) values ('${BOTH}'), ('${ONLY_A}'), ('${OUTSIDER}'), ('${LEFT_A}');
    insert into tenant_members(user_id, tenant_id, role, status, joined_at) values
      ('${BOTH}', '${A}', 'member', 'active', '2026-01-01'),
      ('${BOTH}', '${B}', 'member', 'active', '2026-02-01'),
      ('${ONLY_A}', '${A}', 'member', 'active', '2026-01-01'),
      ('${LEFT_A}', '${A}', 'member', 'inactive', '2026-01-01');
    grant select on tenant_members to authenticated;

    -- The app's rule for "the company you are working in", as production has it.
    create function get_user_tenant_id() returns uuid language sql stable security definer set search_path to 'public' as $$
      select m.tenant_id
        from public.tenant_members m
        left join public.user_profiles p on p.id = m.user_id
       where m.user_id = auth.uid() and m.status = 'active'
       order by (m.tenant_id is not distinct from p.active_tenant_id) desc, m.joined_at asc nulls last, m.tenant_id asc
       limit 1
    $$;
    grant execute on function get_user_tenant_id() to authenticated;
  `)

  for (const t of TABLES) {
    await db.exec(`
      create table ${t}(id serial primary key, tenant_id uuid not null references tenants(id), note text);
      alter table ${t} enable row level security;
      grant all on ${t} to authenticated;
      grant usage on sequence ${t}_id_seq to authenticated;
      insert into ${t}(tenant_id, note) values ('${A}', 'of company A'), ('${B}', 'of company B');
    `)
  }
  const policies = [
    ...oldPolicies('203_communication_copilot.sql'),
    ...oldPolicies('205_copilot_knowledge_vector.sql'),
    ...oldPolicies('023_add_scheduled_sends.sql'),
  ]
  // 3 + 3 + 3 (203), 4 (205), 4 (023).
  expect(policies).toHaveLength(17)
  for (const sql of policies) await db.exec(sql)
}, 60_000)

describe('before 550: the leak', () => {
  it('a person in two companies sees both companies’ rows in every one of the five tables', async () => {
    await workIn(BOTH, A)
    for (const t of TABLES) expect(await sees(BOTH, t), t).toEqual([A, B])
  })

  it('a deactivated member still reads them', async () => {
    for (const t of TABLES) expect(await sees(LEFT_A, t), t).toEqual([A])
  })
})

describe('550_copilot_tables_active_company', () => {
  it('applies, and applies again', async () => {
    await db.exec(mig)
    await db.exec(mig)
    const { rows } = await db.query<{ tablename: string; n: number }>(
      `select tablename, count(*)::int n from pg_policies where tablename = any($1) group by 1 order by 1`, [[...TABLES]])
    // Select, insert, update on all five; delete only where it existed before.
    expect(rows).toEqual([
      { tablename: 'communication_drafts', n: 3 },
      { tablename: 'communication_inbox', n: 3 },
      { tablename: 'communication_threads', n: 3 },
      { tablename: 'copilot_knowledge', n: 4 },
      { tablename: 'scheduled_sends', n: 4 },
    ])
  })

  it('no policy on the five tables still reads tenant_members directly', async () => {
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int n from pg_policies where tablename = any($1)
        and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'tenant_members'`, [[...TABLES]])
    expect(rows[0].n).toBe(0)
  })

  it('a person in two companies sees only the company they are working in', async () => {
    await workIn(BOTH, A)
    for (const t of TABLES) expect(await sees(BOTH, t), t).toEqual([A])
    await workIn(BOTH, B)
    for (const t of TABLES) expect(await sees(BOTH, t), t).toEqual([B])
  })

  it('they write only to that company: no insert, update or delete reaches the other', async () => {
    await workIn(BOTH, A)
    for (const t of TABLES) {
      await expect(as(BOTH, `insert into ${t}(tenant_id, note) values ('${B}', 'slipped in')`), t)
        .rejects.toThrow(/row-level security/)
      expect(await as(BOTH, `update ${t} set note = 'changed' where tenant_id = '${B}' returning id`), t).toEqual([])
      expect(await as(BOTH, `delete from ${t} where tenant_id = '${B}' returning id`), t).toEqual([])
      // A row cannot be moved into the other company either.
      await expect(as(BOTH, `update ${t} set tenant_id = '${B}' where tenant_id = '${A}'`), t)
        .rejects.toThrow(/row-level security/)
      // Their own company still works.
      expect(await as(BOTH, `insert into ${t}(tenant_id, note) values ('${A}', 'mine') returning tenant_id`), t)
        .toEqual([{ tenant_id: A }])
      expect(await as(BOTH, `update ${t} set note = 'edited' where note = 'mine' returning tenant_id`), t)
        .toEqual([{ tenant_id: A }])
    }
    const { rows } = await db.query<{ n: number }>(
      `select count(*)::int n from communication_drafts where tenant_id = '${B}' and note = 'of company B'`)
    expect(rows[0].n).toBe(1)
  })

  it('deleting stays as it was: knowledge and scheduled sends only', async () => {
    await workIn(BOTH, A)
    for (const t of ['copilot_knowledge', 'scheduled_sends']) {
      expect(await as(BOTH, `delete from ${t} where note = 'edited' returning tenant_id`), t).toEqual([{ tenant_id: A }])
    }
    for (const t of ['communication_threads', 'communication_inbox', 'communication_drafts']) {
      expect(await as(BOTH, `delete from ${t} where note = 'edited' returning id`), t).toEqual([])
    }
  })

  it('a person in neither company sees nothing and writes nothing', async () => {
    for (const t of TABLES) {
      expect(await sees(OUTSIDER, t), t).toEqual([])
      await expect(as(OUTSIDER, `insert into ${t}(tenant_id, note) values ('${A}', 'outsider')`), t)
        .rejects.toThrow(/row-level security/)
      expect(await as(OUTSIDER, `update ${t} set note = 'outsider' returning id`), t).toEqual([])
    }
  })

  it('a deactivated member sees nothing', async () => {
    for (const t of TABLES) expect(await sees(LEFT_A, t), t).toEqual([])
  })

  it('a person in one company is unaffected', async () => {
    for (const t of TABLES) expect(await sees(ONLY_A, t), t).toEqual([A])
  })
})

describe('the screens that listed these tables with no company of their own', () => {
  const src = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8')
  const count = (text: string, needle: string) => text.split(needle).length - 1

  it('the Copilot queue names the company on all three queries', () => {
    const route = src('app/api/copilot/threads/route.ts')
    expect(route).toContain('const auth = await requireAuth()')
    expect(count(route, ".eq('tenant_id', tenant_id)")).toBe(3)
    expect(route).not.toContain('createAuthenticatedClient')
  })

  it('a thread, its messages and its drafts are read inside the company', () => {
    const route = src('app/api/copilot/threads/[id]/route.ts')
    expect(route).toContain('const auth = await requireAuth()')
    expect(count(route, ".eq('tenant_id', tenant_id)")).toBe(3)
  })

  it('the dashboard’s "needs a reply" list names the company', () => {
    expect(src('app/api/dashboard/route.ts')).toMatch(/from\('communication_inbox'\)[\s\S]{0,260}\.eq\('tenant_id', auth\.tenant_id\)/)
  })
})
