import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// Migration 553 on a real Postgres (conversational CRM, phase 0b).
//
// Six tables let a person who belongs to two companies see — and change —
// both companies' rows at once, and let a deactivated member keep access.
// The tables are built here with the policies exactly as migrations 127, 128,
// 206, 123 (+ 242/243) and 267 left them; the leak is shown first, then 553
// is applied and the same people are asked again.

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const mig = read('553_six_tables_active_company.sql')

const PLAIN = ['tour_departures', 'departure_bookings', 'operator_capacity'] as const
const TABLES = [...PLAIN, 'email_signatures', 'exchange_rates', 'user_activity_daily'] as const

/** The CREATE POLICY statements a migration wrote for the six tables, verbatim. */
function oldPolicies(file: string): string[] {
  return [...read(file).matchAll(/CREATE POLICY[^;]+;/g)]
    .map(m => m[0])
    .filter(sql => TABLES.some(t => new RegExp(`\\bON\\s+(public\\.)?${t}\\b`).test(sql)))
}

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const BOTH = '00000000-0000-0000-0000-0000000000c1'     // owner of A and admin of B, both active
const ONLY_A = '00000000-0000-0000-0000-0000000000a1'   // an ordinary member of A
const ONLY_B = '00000000-0000-0000-0000-0000000000b1'   // an ordinary member of B
const OUTSIDER = '00000000-0000-0000-0000-0000000000d1' // a member of neither
const LEFT_A = '00000000-0000-0000-0000-0000000000a9'   // was an admin of A, deactivated

let db: PGlite

async function as<T = Record<string, unknown>>(user: string, sql: string, role = 'authenticated') {
  await db.exec(`set role ${role};
    select set_config('request.jwt.claim.sub', '${user}', false), set_config('request.jwt.claim.role', '${role}', false);`)
  try {
    return (await db.query<T>(sql)).rows
  } finally {
    await db.exec('reset role;')
  }
}

/** Which companies' rows this person can read in a table (shared rows aside). */
async function sees(user: string, table: string): Promise<string[]> {
  const rows = await as<{ tenant_id: string }>(user,
    `select distinct tenant_id from ${table} where tenant_id is not null order by 1`)
  return rows.map(r => r.tenant_id)
}

const workIn = (user: string, tenant: string) =>
  db.exec(`update user_profiles set active_tenant_id = '${tenant}' where id = '${user}'`)

const RLS = /row-level security/

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
    grant usage on schema auth to authenticated, service_role;

    create table tenants(id uuid primary key);
    create table user_profiles(id uuid primary key, active_tenant_id uuid);
    create table tenant_members(user_id uuid, tenant_id uuid, role varchar, status text, joined_at timestamptz default now());
    insert into tenants values ('${A}'), ('${B}');
    insert into user_profiles(id) values ('${BOTH}'), ('${ONLY_A}'), ('${ONLY_B}'), ('${OUTSIDER}'), ('${LEFT_A}');
    insert into tenant_members(user_id, tenant_id, role, status, joined_at) values
      ('${BOTH}', '${A}', 'owner', 'active', '2026-01-01'),
      ('${BOTH}', '${B}', 'admin', 'active', '2026-02-01'),
      ('${ONLY_A}', '${A}', 'member', 'active', '2026-01-01'),
      ('${ONLY_B}', '${B}', 'member', 'active', '2026-01-01'),
      ('${LEFT_A}', '${A}', 'admin', 'inactive', '2026-01-01');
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
      create table ${t}(id serial primary key, tenant_id uuid references tenants(id), user_id uuid, note text);
      alter table ${t} enable row level security;
      grant all on ${t} to authenticated, service_role;
      grant usage on sequence ${t}_id_seq to authenticated, service_role;
    `)
  }
  for (const t of PLAIN) {
    await db.exec(`insert into ${t}(tenant_id, note) values ('${A}', 'of company A'), ('${B}', 'of company B');`)
  }
  await db.exec(`
    insert into email_signatures(tenant_id, user_id, note) values
      ('${A}', '${BOTH}', 'mine in A'), ('${B}', '${BOTH}', 'mine in B'),
      ('${A}', '${ONLY_A}', 'a colleague in A'), ('${A}', '${LEFT_A}', 'left A');
    insert into exchange_rates(tenant_id, note) values
      (null, 'shared'), ('${A}', 'of company A'), ('${B}', 'of company B');
    insert into user_activity_daily(tenant_id, user_id, note) values
      ('${A}', '${BOTH}', 'mine in A'), ('${B}', '${BOTH}', 'mine in B'),
      ('${A}', '${ONLY_A}', 'a colleague in A'), ('${B}', '${ONLY_B}', 'a colleague in B'),
      ('${A}', '${LEFT_A}', 'left A');
  `)

  const policies = [
    ...oldPolicies('127_create_operator_capacity.sql'),
    ...oldPolicies('128_create_tour_departures.sql'),
    ...oldPolicies('206_email_signatures.sql'),
    ...oldPolicies('123_exchange_rates_api_support.sql'),
    ...oldPolicies('267_activity_summary.sql'),
  ]
  // 4 (127), 4 + 4 (128), 4 (206), 3 (123), 2 (267).
  expect(policies).toHaveLength(21)
  for (const sql of policies) await db.exec(sql)
  // What 242 and 243 then did to exchange_rates, as production has it today.
  await db.exec(`
    alter policy "Users can view exchange rates" on exchange_rates to authenticated;
    alter policy "Admins can manage tenant exchange rates" on exchange_rates to authenticated;
    alter policy "Service role can manage system rates" on exchange_rates to service_role;
    create policy exchange_rates_service_role on exchange_rates for all to service_role using (true) with check (true);
  `)
}, 60_000)

describe('before 553: the leak', () => {
  it('a person in two companies sees both companies’ rows in every one of the six tables', async () => {
    await workIn(BOTH, A)
    for (const t of TABLES) expect(await sees(BOTH, t), t).toEqual([A, B])
  })

  it('and can change the company they are not working in', async () => {
    await workIn(BOTH, A)
    for (const t of [...PLAIN, 'exchange_rates']) {
      expect(await as(BOTH, `update ${t} set note = note where tenant_id = '${B}' returning tenant_id`), t)
        .toEqual([{ tenant_id: B }])
    }
  })

  it('a deactivated member still reads, and still manages the company’s exchange rates', async () => {
    for (const t of TABLES) expect(await sees(LEFT_A, t), t).toEqual([A])
    expect(await as(LEFT_A, `update exchange_rates set note = note where tenant_id = '${A}' returning tenant_id`))
      .toEqual([{ tenant_id: A }])
  })
})

describe('553_six_tables_active_company', () => {
  it('applies, and applies again', async () => {
    await db.exec(mig)
    await db.exec(mig)
    const { rows } = await db.query<{ tablename: string; n: number }>(
      `select tablename, count(*)::int n from pg_policies where tablename = any($1) group by 1 order by 1`, [[...TABLES]])
    expect(rows).toEqual([
      { tablename: 'departure_bookings', n: 4 },
      { tablename: 'email_signatures', n: 4 },
      { tablename: 'exchange_rates', n: 4 },       // read, admin write, and the two service-role ones
      { tablename: 'operator_capacity', n: 4 },
      { tablename: 'tour_departures', n: 4 },
      { tablename: 'user_activity_daily', n: 2 },  // read only, as before
    ])
  })

  it('every policy for people is on the active company; none is the old "any membership" rule', async () => {
    const { rows } = await db.query<{ policyname: string; rule: string }>(
      `select policyname, coalesce(qual, '') || ' ' || coalesce(with_check, '') as rule
         from pg_policies where tablename = any($1) and roles <> array['service_role']::name[]`, [[...TABLES]])
    expect(rows).toHaveLength(20)
    for (const r of rows) {
      expect(r.rule, r.policyname).toContain('get_user_tenant_id()')
      expect(r.rule, r.policyname).not.toMatch(/tenant_id IN \(\s*SELECT/i)
    }
  })

  it('the service-role policies on exchange_rates are untouched', async () => {
    const { rows } = await db.query<{ policyname: string }>(
      `select policyname from pg_policies where tablename = 'exchange_rates' and roles = array['service_role']::name[] order by 1`)
    expect(rows.map(r => r.policyname)).toEqual(['Service role can manage system rates', 'exchange_rates_service_role'])
    expect(await as(OUTSIDER, `update exchange_rates set note = 'shared' where tenant_id is null returning id`, 'service_role'))
      .toHaveLength(1)
  })

  it('a person in two companies sees only the company they are working in', async () => {
    await workIn(BOTH, A)
    for (const t of TABLES) expect(await sees(BOTH, t), t).toEqual([A])
    await workIn(BOTH, B)
    for (const t of TABLES) expect(await sees(BOTH, t), t).toEqual([B])
  })

  it('departures, their bookings and capacity: no insert, update or delete reaches the other company', async () => {
    await workIn(BOTH, A)
    for (const t of PLAIN) {
      await expect(as(BOTH, `insert into ${t}(tenant_id, note) values ('${B}', 'slipped in')`), t).rejects.toThrow(RLS)
      expect(await as(BOTH, `update ${t} set note = 'changed' where tenant_id = '${B}' returning id`), t).toEqual([])
      expect(await as(BOTH, `delete from ${t} where tenant_id = '${B}' returning id`), t).toEqual([])
      await expect(as(BOTH, `update ${t} set tenant_id = '${B}' where tenant_id = '${A}'`), t).rejects.toThrow(RLS)
      // Their own company still works, deleting included.
      expect(await as(BOTH, `insert into ${t}(tenant_id, note) values ('${A}', 'mine') returning tenant_id`), t)
        .toEqual([{ tenant_id: A }])
      expect(await as(BOTH, `update ${t} set note = 'edited' where note = 'mine' returning tenant_id`), t)
        .toEqual([{ tenant_id: A }])
      expect(await as(BOTH, `delete from ${t} where note = 'edited' returning tenant_id`), t).toEqual([{ tenant_id: A }])
    }
  })

  it('signatures stay personal: yours, in the company you are working in', async () => {
    await workIn(BOTH, A)
    expect(await as(BOTH, `select note from email_signatures order by 1`)).toEqual([{ note: 'mine in A' }])
    await expect(as(BOTH, `insert into email_signatures(tenant_id, user_id, note) values ('${B}', '${BOTH}', 'x')`))
      .rejects.toThrow(RLS)
    await expect(as(BOTH, `insert into email_signatures(tenant_id, user_id, note) values ('${A}', '${ONLY_A}', 'x')`))
      .rejects.toThrow(RLS)
    expect(await as(BOTH, `update email_signatures set note = 'x' where tenant_id = '${B}' returning id`)).toEqual([])
    expect(await as(BOTH, `delete from email_signatures where user_id = '${ONLY_A}' returning id`)).toEqual([])
    expect(await as(BOTH, `insert into email_signatures(tenant_id, user_id, note) values ('${A}', '${BOTH}', 'second') returning tenant_id`))
      .toEqual([{ tenant_id: A }])
    expect(await as(BOTH, `delete from email_signatures where note = 'second' returning tenant_id`)).toEqual([{ tenant_id: A }])
  })

  it('exchange rates: everyone reads the shared ones; a company’s own are read and written inside it', async () => {
    await workIn(BOTH, A)
    expect(await as(BOTH, `select note from exchange_rates order by 1`)).toEqual([{ note: 'of company A' }, { note: 'shared' }])
    expect(await as(OUTSIDER, `select note from exchange_rates`)).toEqual([{ note: 'shared' }])

    // An owner of A, working in A: cannot touch B's rate or the shared one.
    await expect(as(BOTH, `insert into exchange_rates(tenant_id, note) values ('${B}', 'x')`)).rejects.toThrow(RLS)
    await expect(as(BOTH, `insert into exchange_rates(tenant_id, note) values (null, 'x')`)).rejects.toThrow(RLS)
    expect(await as(BOTH, `update exchange_rates set note = 'x' where tenant_id = '${B}' returning id`)).toEqual([])
    expect(await as(BOTH, `update exchange_rates set note = 'x' where tenant_id is null returning id`)).toEqual([])
    expect(await as(BOTH, `delete from exchange_rates where tenant_id = '${B}' returning id`)).toEqual([])
    // Their own company's rate still works.
    expect(await as(BOTH, `update exchange_rates set note = 'of company A' where tenant_id = '${A}' returning tenant_id`))
      .toEqual([{ tenant_id: A }])

    // An ordinary member reads the company's rate and cannot change it — as before.
    expect(await sees(ONLY_A, 'exchange_rates')).toEqual([A])
    expect(await as(ONLY_A, `update exchange_rates set note = 'x' where tenant_id = '${A}' returning id`)).toEqual([])
    await expect(as(ONLY_A, `insert into exchange_rates(tenant_id, note) values ('${A}', 'x')`)).rejects.toThrow(RLS)
  })

  it('activity: your own rows, a manager’s team — in the active company only, and never written', async () => {
    await workIn(BOTH, A)
    expect(await as(BOTH, `select note from user_activity_daily order by 1`))
      .toEqual([{ note: 'a colleague in A' }, { note: 'left A' }, { note: 'mine in A' }])
    await workIn(BOTH, B)
    expect(await as(BOTH, `select note from user_activity_daily order by 1`))
      .toEqual([{ note: 'a colleague in B' }, { note: 'mine in B' }])
    expect(await as(ONLY_A, `select note from user_activity_daily`)).toEqual([{ note: 'a colleague in A' }])
    await expect(as(BOTH, `insert into user_activity_daily(tenant_id, user_id, note) values ('${B}', '${BOTH}', 'x')`))
      .rejects.toThrow(RLS)
    expect(await as(BOTH, `update user_activity_daily set note = 'x' returning id`)).toEqual([])
  })

  it('a person in neither company sees nothing of any company and writes nothing', async () => {
    for (const t of TABLES) {
      expect(await sees(OUTSIDER, t), t).toEqual([])
      await expect(as(OUTSIDER, `insert into ${t}(tenant_id, user_id, note) values ('${A}', '${OUTSIDER}', 'outsider')`), t)
        .rejects.toThrow(RLS)
      expect(await as(OUTSIDER, `update ${t} set note = 'outsider' returning id`), t).toEqual([])
    }
  })

  it('a deactivated member sees nothing and no longer manages the exchange rates', async () => {
    for (const t of TABLES) expect(await sees(LEFT_A, t), t).toEqual([])
    expect(await as(LEFT_A, `update exchange_rates set note = 'x' where tenant_id = '${A}' returning id`)).toEqual([])
  })

  it('a person in one company is unaffected', async () => {
    for (const t of [...PLAIN, 'exchange_rates']) expect(await sees(ONLY_A, t), t).toEqual([A])
    expect(await as(ONLY_A, `select note from email_signatures`)).toEqual([{ note: 'a colleague in A' }])
  })
})

describe('the code that touched these tables by id alone now names the company', () => {
  const src = (f: string) => fs.readFileSync(path.join(process.cwd(), f), 'utf8')

  it('deleting a departure counts only this company’s bookings', () => {
    expect(src('app/api/departures/[id]/route.ts'))
      .toMatch(/from\('departure_bookings'\)[\s\S]{0,160}\.eq\('departure_id', id\)\s*\.eq\('tenant_id', tenant_id\)/)
  })

  it('a company’s own exchange rate is changed and removed inside the company', () => {
    const currencies = src('app/api/settings/currencies/route.ts')
    expect(currencies).toContain(".delete().eq('id', existing.id).eq('tenant_id', tenant_id)")
    expect(currencies).toContain(".update(row).eq('id', existing.id).eq('tenant_id', tenant_id)")
    expect(src('app/api/exchange-rates/route.ts'))
      .toMatch(/\.update\(rateData\)\s*\.eq\('id', existing\.id\)\s*\.eq\('tenant_id', memberData\.tenant_id\)/)
  })

  it('freezing and re-pricing a trip keep only the shared rates and that company’s own', () => {
    // These two read the rate list and narrow it in code (ratesForTenant); the
    // database rule now narrows it too. A `tenant_id.is.null` query filter is
    // not used: catalog-scope.test.ts keeps that phrase out of app/ and lib/.
    expect(src('app/api/itineraries/[id]/reprice-fx/route.ts'))
      .toMatch(/from\('exchange_rates'\)[\s\S]{0,260}ratesForTenant\(allRates, tenant_id\)/)
    expect(src('app/api/itineraries/[id]/route.ts'))
      .toMatch(/from\('exchange_rates'\)[\s\S]{0,260}ratesForTenant\(fxAll, typeof row\.tenant_id === 'string' \? row\.tenant_id : null\)/)
  })

  it('a signature is edited as its owner, in the company', () => {
    expect(src('app/api/email/signatures/[id]/route.ts'))
      .toMatch(/\.update\(patch\)\s*\.eq\('id', id\)\s*\.eq\('tenant_id', tenant_id\)\s*\.eq\('user_id', user\.id\)/)
  })

  it('the Sawa departure mirror updates inside the company it looked the row up in', () => {
    expect(src('lib/departure-mirror.ts')).toContain(".update(row).eq('id', existing.id).eq('tenant_id', tenantId)")
  })
})
