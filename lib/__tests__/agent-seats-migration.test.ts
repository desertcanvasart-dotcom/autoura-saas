import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 479 on a real Postgres (PGlite), on top of 478: the agent login
// role and its grant, the 'agent' membership role, agent_authenticate's every
// refusal, the activity log, /v1/events' row-level security, events being
// recorded for a company that only has an agent, and the signup trigger not
// turning an agent's auth user into a company. docs/integrations/PLAN.md B.
//
// What PGlite can't show (it runs as a superuser, so SET ROLE always works)
// was checked on hosted Supabase in Phase 0 (2026-12-01): the agent login
// can't switch to postgres / service_role / anon, and nothing leaks between
// pooled transactions.
// ============================================================================

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const M478 = read('478_outbound_events.sql')
const M479 = read('479_agent_seats.sql')
const M480 = read('480_agent_signup_by_address.sql')

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const OWNER_A = '00000000-0000-4000-8000-0000000000a1'
const AGENT_A = '00000000-0000-4000-8000-0000000000a9'
const AGENT_B = '00000000-0000-4000-8000-0000000000b9'
const TOKEN_A = '00000000-0000-4000-8000-00000000aa01'
const TOKEN_B = '00000000-0000-4000-8000-00000000bb01'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin noinherit; create role authenticated nologin noinherit; create role service_role nologin noinherit bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text,
      raw_app_meta_data jsonb default '{}'::jsonb, raw_user_meta_data jsonb default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
        (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;

    create table tenants (id uuid primary key default gen_random_uuid(), company_name text, contact_email text);
    insert into tenants(id, company_name) values ('${A}', 'A'), ('${B}', 'B');
    create table user_profiles (id uuid primary key, email text, full_name text, company_name text, is_active boolean,
      active_tenant_id uuid, updated_at timestamptz);
    create table tenant_features (tenant_id uuid, primary_color text, secondary_color text, custom_settings jsonb,
      onboarding_completed boolean, onboarding_step int);
    create table tenant_members (id uuid primary key default gen_random_uuid(), tenant_id uuid not null references tenants(id),
      user_id uuid not null, role varchar(20) not null default 'member', status varchar(20) not null default 'active',
      joined_at timestamptz default now(),
      constraint tenant_members_role_check check (role in ('owner','admin','manager','member','viewer')));
    create function pending_invitation_tenant(text) returns uuid language sql as $$ select null::uuid $$;

    -- 414's rule, verbatim in substance
    create function public.get_user_tenant_id() returns uuid language sql stable security definer set search_path = public as $$
      select m.tenant_id from public.tenant_members m left join public.user_profiles p on p.id = m.user_id
       where m.user_id = auth.uid() and m.status = 'active'
       order by (m.tenant_id is not distinct from p.active_tenant_id) desc, m.joined_at asc nulls last, m.tenant_id asc limit 1 $$;
    grant execute on function public.get_user_tenant_id() to authenticated;

    -- 478 needs its source tables to exist
    create table clients(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text, full_name text);
    create table b2c_quotes(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table b2b_quotes(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table bookings(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'pending_deposit');
    create table payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'completed');
    create table booking_payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'pending');
    create table invoice_payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null);
    create table invoices(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
  `)
  await db.exec(M478)
  await db.exec(M479)
  await db.exec(M479) // replays cleanly
  await db.exec(M480)
  await db.exec(M480)

  await db.exec(`
    insert into tenant_members(tenant_id, user_id, role) values
      ('${A}', '${OWNER_A}', 'owner'), ('${A}', '${AGENT_A}', 'agent'), ('${B}', '${AGENT_B}', 'agent');
    insert into agents(id, tenant_id, name) values ('${AGENT_A}', '${A}', 'CX A'), ('${AGENT_B}', '${B}', 'CX B');
    insert into agent_tokens(id, tenant_id, agent_id, prefix, token_hash, scopes, expires_at) values
      ('${TOKEN_A}', '${A}', '${AGENT_A}', 'aaaaaaaa', 'hash-a', array['leads:read','events:read'], now() + interval '90 days'),
      ('${TOKEN_B}', '${B}', '${AGENT_B}', 'bbbbbbbb', 'hash-b', array['leads:read'], now() + interval '90 days');
  `)
}, 60_000)

beforeEach(async () => {
  await db.exec(`
    update tenants set agents_enabled = true;
    update agents set status = 'active';
    update tenant_members set status = 'active';
    update agent_tokens set revoked_at = null, expires_at = now() + interval '90 days', last_used_at = null;
    delete from agent_activity;
  `)
})

const auth = async (hash: string, perMinute = 120) =>
  (await db.query<{ ok: boolean; reason: string | null; tenant_id: string | null; agent_id: string | null; scopes: string[] | null }>(
    'select * from agent_authenticate($1, $2)', [hash, perMinute])).rows[0]

describe('479 roles', () => {
  it('creates autoura_agent_api as a NOINHERIT login with no powers of its own', async () => {
    const r = (await db.query<{ rolcanlogin: boolean; rolinherit: boolean; rolsuper: boolean; rolbypassrls: boolean; rolcreaterole: boolean }>(
      `select rolcanlogin, rolinherit, rolsuper, rolbypassrls, rolcreaterole from pg_roles where rolname = 'autoura_agent_api'`)).rows[0]
    expect(r).toEqual({ rolcanlogin: true, rolinherit: false, rolsuper: false, rolbypassrls: false, rolcreaterole: false })
  })

  it('may only SET ROLE authenticated, never inherit it, and is a member of nothing else', async () => {
    const { rows } = await db.query<{ role: string; inherit_option: boolean; set_option: boolean; admin_option: boolean }>(`
      select r.rolname as role, m.inherit_option, m.set_option, m.admin_option from pg_auth_members m
        join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where u.rolname = 'autoura_agent_api'`)
    expect(rows).toEqual([{ role: 'authenticated', inherit_option: false, set_option: true, admin_option: false }])
  })

  it('can run agent_authenticate and agent_record_activity, and nothing else of 479', async () => {
    const can = async (fn: string) => (await db.query<{ ok: boolean }>(`select has_function_privilege('autoura_agent_api', '${fn}', 'execute') as ok`)).rows[0].ok
    expect(await can('agent_authenticate(text, integer)')).toBe(true)
    expect(await can('agent_record_activity(uuid, text, text, text, integer, text[], integer)')).toBe(true)
    expect(await can('agent_prune_activity(integer)')).toBe(false)
    const table = async (t: string) => (await db.query<{ ok: boolean }>(`select has_table_privilege('autoura_agent_api', '${t}', 'select') as ok`)).rows[0].ok
    expect(await table('agent_tokens')).toBe(false)
    expect(await table('agents')).toBe(false)
  })

  it('nobody in the browser can run agent_authenticate or read the agent tables', async () => {
    for (const r of ['anon', 'authenticated']) {
      expect((await db.query<{ ok: boolean }>(`select has_function_privilege('${r}', 'agent_authenticate(text, integer)', 'execute') as ok`)).rows[0].ok, r).toBe(false)
      for (const t of ['agents', 'agent_tokens', 'agent_activity']) {
        expect((await db.query<{ ok: boolean }>(`select has_table_privilege('${r}', '${t}', 'select') as ok`)).rows[0].ok, `${r} ${t}`).toBe(false)
      }
    }
  })

  it("tenant_members accepts 'agent' and still refuses nonsense", async () => {
    await expect(db.exec(`insert into tenant_members(tenant_id, user_id, role) values ('${B}', gen_random_uuid(), 'agent')`)).resolves.toBeDefined()
    await expect(db.exec(`insert into tenant_members(tenant_id, user_id, role) values ('${B}', gen_random_uuid(), 'root')`)).rejects.toThrow()
  })
})

describe('agent_authenticate', () => {
  it('a live token: ok, its company, agent and scopes, and last_used_at stamped', async () => {
    const r = await auth('hash-a')
    expect(r).toMatchObject({ ok: true, reason: null, tenant_id: A, agent_id: AGENT_A, scopes: ['leads:read', 'events:read'] })
    const used = (await db.query<{ last_used_at: string | null }>(`select last_used_at from agent_tokens where id = '${TOKEN_A}'`)).rows[0]
    expect(used.last_used_at).not.toBeNull()
  })

  it.each([
    ['unknown', `select 1`, 'nope', 'unknown_token'],
    ['revoked', `update agent_tokens set revoked_at = now() where id = '${TOKEN_A}'`, 'hash-a', 'revoked'],
    ['expired', `update agent_tokens set expires_at = now() - interval '1 second' where id = '${TOKEN_A}'`, 'hash-a', 'expired'],
    ['suspended agent', `update agents set status = 'suspended' where id = '${AGENT_A}'`, 'hash-a', 'agent_suspended'],
    ['membership not active', `update tenant_members set status = 'suspended' where user_id = '${AGENT_A}'`, 'hash-a', 'agent_suspended'],
    ['company not switched on', `update tenants set agents_enabled = false where id = '${A}'`, 'hash-a', 'agents_disabled'],
  ])('refuses: %s', async (_label, setup, hash, reason) => {
    await db.exec(setup)
    const r = await auth(hash)
    expect(r.ok).toBe(false)
    expect(r.reason).toBe(reason)
    expect(r.scopes).toBeNull()
  })

  it('rate-limits per token, counting the last minute of activity', async () => {
    for (let i = 0; i < 3; i++) await db.query(`select agent_record_activity($1, 'GET', '/api/v1/leads', 'leads:read', 200)`, [TOKEN_A])
    expect((await auth('hash-a', 3)).reason).toBe('rate_limited')
    expect((await auth('hash-a', 4)).ok).toBe(true)
    expect((await auth('hash-b', 3)).ok).toBe(true) // another token is not slowed
  })
})

describe('agent_record_activity', () => {
  it('takes the company and agent from the token, never the caller', async () => {
    await db.query(`select agent_record_activity($1, 'GET', '/api/v1/quotes/x', 'quotes:read', 200, array['q1','q2'], 12)`, [TOKEN_B])
    const r = (await db.query(`select tenant_id, agent_id, method, route, scope, status, record_ids, duration_ms from agent_activity`)).rows
    expect(r).toEqual([{ tenant_id: B, agent_id: AGENT_B, method: 'GET', route: '/api/v1/quotes/x', scope: 'quotes:read', status: 200, record_ids: ['q1', 'q2'], duration_ms: 12 }])
  })

  it('prunes past the keep window', async () => {
    await db.query(`select agent_record_activity($1, 'GET', '/a', null, 200)`, [TOKEN_A])
    await db.exec(`update agent_activity set at = now() - interval '91 days'`)
    await db.query(`select agent_record_activity($1, 'GET', '/b', null, 200)`, [TOKEN_A])
    expect((await db.query<{ n: number }>(`select agent_prune_activity(90) as n`)).rows[0].n).toBe(1)
    expect((await db.query(`select route from agent_activity`)).rows).toEqual([{ route: '/b' }])
  })
})

describe('events for agents (/api/v1/events)', () => {
  it('a company with only an events:read agent token is watched; a leads-only one is not', async () => {
    const watched = async (c: string) => (await db.query<{ w: boolean }>(`select events_is_watched('${c}') as w`)).rows[0].w
    expect(await watched(A)).toBe(true)
    expect(await watched(B)).toBe(false)
    await db.exec(`update tenants set agents_enabled = false where id = '${A}'`)
    expect(await watched(A)).toBe(false)
  })

  it('the trigger records a new lead for that company', async () => {
    await db.exec(`delete from outbound_event_log; insert into clients(tenant_id, status) values ('${A}', null), ('${B}', null)`)
    const rows = (await db.query<{ company_id: string; event_type: string }>(`select company_id, event_type from outbound_event_log`)).rows
    expect(rows).toEqual([{ company_id: A, event_type: 'lead.created' }])
  })

  it("an agent reads only its own company's BUILT events; a person reads none", async () => {
    await db.exec(`
      delete from outbound_event_log;
      insert into outbound_event_log(company_id, event_type, entity_table, entity_id, source, payload, built_at) values
        ('${A}', 'lead.created', 'clients', gen_random_uuid(), 'trigger', '{"id":"evt_a"}', now()),
        ('${A}', 'lead.created', 'clients', gen_random_uuid(), 'trigger', null, null),
        ('${B}', 'lead.created', 'clients', gen_random_uuid(), 'trigger', '{"id":"evt_b"}', now());
    `)
    const as = async (user: string) => {
      await db.exec('begin')
      await db.exec('set local role authenticated')
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user, role: 'authenticated' })])
      const r = (await db.query<{ payload: { id: string } }>(`select payload from outbound_event_log order by id`)).rows
      await db.exec('rollback')
      return r.map(x => x.payload.id)
    }
    expect(await as(AGENT_A)).toEqual(['evt_a'])
    expect(await as(AGENT_B)).toEqual(['evt_b'])
    expect(await as(OWNER_A)).toEqual([])
  })

  it('claims set with is_local=true are gone after the transaction', async () => {
    await db.exec('begin')
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: AGENT_A })])
    await db.exec('commit')
    expect((await db.query<{ c: string | null }>(`select nullif(current_setting('request.jwt.claims', true), '') as c`)).rows[0].c).toBeNull()
  })
})

describe('signup trigger', () => {
  it("an agent's auth user makes no company, membership or profile; a real signup still does", async () => {
    await db.exec(`create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user_signup()`)
    const before = (await db.query<{ n: number }>(`select count(*)::int n from tenants`)).rows[0].n
    await db.exec(`insert into auth.users(id, email, raw_app_meta_data) values (gen_random_uuid(), 'agent-x@agents.getautoura.net', '{"kind":"agent"}')`)
    expect((await db.query<{ n: number }>(`select count(*)::int n from tenants`)).rows[0].n).toBe(before)
    expect((await db.query<{ n: number }>(`select count(*)::int n from user_profiles where email like 'agent-%'`)).rows[0].n).toBe(0)
    await db.exec(`insert into auth.users(id, email) values (gen_random_uuid(), 'person@example.com')`)
    expect((await db.query<{ n: number }>(`select count(*)::int n from tenants`)).rows[0].n).toBe(before + 1)
  })

  it('480: recognises an agent by its address alone, as hosted auth inserts it (app_metadata comes later)', async () => {
    const before = (await db.query<{ n: number }>(`select count(*)::int n from tenants`)).rows[0].n
    // What Supabase's admin createUser really inserts: provider metadata only.
    await db.exec(`insert into auth.users(id, email, raw_app_meta_data) values
      (gen_random_uuid(), 'agent-1c93d034-ad5c-49b6-9f0e-16d51a73889b@agents.getautoura.net', '{"provider":"email","providers":["email"]}')`)
    expect((await db.query<{ n: number }>(`select count(*)::int n from tenants`)).rows[0].n).toBe(before)
    // Look-alikes are ordinary signups.
    await db.exec(`insert into auth.users(id, email) values (gen_random_uuid(), 'agent-x@agents.getautoura.net.evil.com')`)
    await db.exec(`insert into auth.users(id, email) values (gen_random_uuid(), 'someone@agents.getautoura.net')`)
    expect((await db.query<{ n: number }>(`select count(*)::int n from tenants`)).rows[0].n).toBe(before + 2)
  })
})
