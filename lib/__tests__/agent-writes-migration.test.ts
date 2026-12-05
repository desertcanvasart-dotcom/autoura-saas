import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 481 on a real Postgres (PGlite), on top of 478–480: an agent
// writes only inside a transaction withAgent flagged; a manager-level write
// needs agent_manage too; a person is unaffected; idempotency keys claim,
// replay and refuse; the write budget; the payment wrapper checks its scope.
// ============================================================================

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const PERSON = '00000000-0000-4000-8000-0000000000a1'
const VIEWER = '00000000-0000-4000-8000-0000000000a2'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const AGENT_B = '00000000-0000-4000-8000-0000000000b9'
const TOKEN = '00000000-0000-4000-8000-00000000aa01'
const TOKEN_B = '00000000-0000-4000-8000-00000000bb01'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin noinherit; create role authenticated nologin noinherit; create role service_role nologin noinherit bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;

    create table tenants (id uuid primary key, company_name text, contact_email text);
    insert into tenants(id) values ('${A}'), ('${B}');
    create table user_profiles (id uuid primary key, email text, full_name text, company_name text, is_active boolean, active_tenant_id uuid, updated_at timestamptz);
    create table tenant_features (tenant_id uuid, primary_color text, secondary_color text, custom_settings jsonb, onboarding_completed boolean, onboarding_step int);
    create table tenant_members (id uuid primary key default gen_random_uuid(), tenant_id uuid not null, user_id uuid not null,
      role varchar(20) not null, status varchar(20) not null default 'active', joined_at timestamptz default now(),
      constraint tenant_members_role_check check (role in ('owner','admin','manager','member','viewer')));
    create function pending_invitation_tenant(text) returns uuid language sql as $$ select null::uuid $$;
    create function public.get_user_tenant_id() returns uuid language sql stable security definer set search_path = public as $$
      select m.tenant_id from tenant_members m where m.user_id = auth.uid() and m.status = 'active' order by m.joined_at limit 1 $$;
    grant execute on function public.get_user_tenant_id() to authenticated;
    -- the app's write checks as they are before 481
    create function public.member_can_write(p_tenant uuid) returns boolean language sql stable security definer set search_path = public as $$
      select exists (select 1 from tenant_members where user_id = auth.uid() and tenant_id = p_tenant and status = 'active'
        and role in ('owner', 'admin', 'manager', 'member')) $$;
    create function public.user_has_role(required_role varchar) returns boolean language plpgsql security definer as $$
      begin return exists (select 1 from tenant_members where user_id = auth.uid() and tenant_id = get_user_tenant_id() and status = 'active'
        and (role = required_role or role = 'owner' or role = 'admin')); end; $$;

    -- 478's source tables
    create table clients(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text, full_name text);
    create table b2c_quotes(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table b2b_quotes(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table bookings(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'pending_deposit');
    create table payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'completed');
    create table booking_payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'pending');
    create table invoice_payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null);
    create table invoices(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table communication_drafts(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, draft_body text);

    -- a stand-in for the payment function the wrapper calls
    create table payment_calls(tenant uuid, created_by uuid, amount numeric);
    create function generate_payment_number() returns varchar language sql as $$ select 'PAY-1'::varchar $$;
    create function record_booking_payment(p_booking_id uuid, p_tenant_id uuid, p_payment_number text, p_amount numeric, p_payment_type text,
      p_payment_method text, p_payment_date date, p_transaction_reference text, p_notes text, p_created_by uuid)
      returns table(payment_id uuid, payment_number text, new_total_paid numeric, new_balance_due numeric, new_status text)
      language plpgsql as $$ begin insert into payment_calls values (p_tenant_id, p_created_by, p_amount);
        return query select gen_random_uuid(), p_payment_number, p_amount, 0::numeric, 'confirmed'::text; end; $$;

    -- two tables guarded like the app's: any staff may write; a manager may update
    create table things(id serial primary key, tenant_id uuid not null, v text);
    alter table things enable row level security;
    grant select, insert, update on things to authenticated; grant usage on sequence things_id_seq to authenticated;
    create policy t_sel on things for select using (tenant_id = get_user_tenant_id());
    create policy t_ins on things for insert with check (tenant_id = get_user_tenant_id());
    create policy t_ins_r on things as restrictive for insert to authenticated with check (member_can_write(tenant_id));
    create table managed(id serial primary key, tenant_id uuid not null, v text);
    alter table managed enable row level security;
    grant select, insert on managed to authenticated; grant usage on sequence managed_id_seq to authenticated;
    create policy m_sel on managed for select using (tenant_id = get_user_tenant_id());
    create policy m_ins on managed for insert with check (tenant_id = get_user_tenant_id() and user_has_role('manager'));
    create policy m_ins_r on managed as restrictive for insert to authenticated with check (member_can_write(tenant_id));
  `)
  await db.exec(read('478_outbound_events.sql'))
  await db.exec(read('479_agent_seats.sql'))
  await db.exec(read('480_agent_signup_by_address.sql'))
  await db.exec(read('481_agent_writes.sql'))
  await db.exec(read('481_agent_writes.sql')) // replays cleanly
  await db.exec(`
    update tenants set agents_enabled = true;
    insert into tenant_members(tenant_id, user_id, role) values ('${A}', '${PERSON}', 'member'), ('${A}', '${VIEWER}', 'viewer'), ('${A}', '${AGENT}', 'agent'), ('${B}', '${AGENT_B}', 'agent');
    insert into agents(id, tenant_id, name) values ('${AGENT}', '${A}', 'CX A'), ('${AGENT_B}', '${B}', 'CX B');
    insert into agent_tokens(id, tenant_id, agent_id, prefix, token_hash, scopes, expires_at) values
      ('${TOKEN}', '${A}', '${AGENT}', 'aaaaaaaa', 'hash-a', array['leads:write','payments:write'], now() + interval '90 days'),
      ('${TOKEN_B}', '${B}', '${AGENT_B}', 'bbbbbbbb', 'hash-b', array['leads:write'], now() + interval '90 days');
  `)
}, 60_000)

/** Run `sql` as `user` with these claims, in a transaction that is rolled back. */
async function as(user: string, extra: Record<string, unknown>, sql: string, params: unknown[] = []): Promise<{ ok: true; rows: unknown[] } | { ok: false; error: string }> {
  await db.exec('begin')
  try {
    await db.exec('set local role authenticated')
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user, role: 'authenticated', ...extra })])
    const r = await db.query(sql, params)
    return { ok: true, rows: r.rows }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  } finally {
    await db.exec('rollback')
  }
}

const write = { agent_write: true, agent_scopes: ['leads:write', 'payments:write'] }

describe('481: who may write', () => {
  it('a person member writes as before; a viewer does not', async () => {
    expect((await as(PERSON, {}, `insert into things(tenant_id, v) values ('${A}', 'p')`)).ok).toBe(true)
    expect((await as(VIEWER, {}, `insert into things(tenant_id, v) values ('${A}', 'v')`)).ok).toBe(false)
  })

  it('an agent cannot write without the flag — even with write scopes in its claims', async () => {
    expect((await as(AGENT, {}, `insert into things(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(false)
    expect((await as(AGENT, { agent_scopes: ['leads:write'] }, `insert into things(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(false)
  })

  it('with the flag: its own company only', async () => {
    expect((await as(AGENT, write, `insert into things(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(true)
    expect((await as(AGENT, write, `insert into things(tenant_id, v) values ('${B}', 'x')`)).ok).toBe(false)
  })

  it('a manager-level write also needs agent_manage', async () => {
    expect((await as(AGENT, write, `insert into managed(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(false)
    expect((await as(AGENT, { ...write, agent_manage: true }, `insert into managed(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(true)
    // and a person member is still not a manager
    expect((await as(PERSON, { agent_write: true, agent_manage: true }, `insert into managed(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(false)
  })

  it("a person's claims can't turn on agent powers for a viewer", async () => {
    expect((await as(VIEWER, { agent_write: true, agent_manage: true }, `insert into things(tenant_id, v) values ('${A}', 'x')`)).ok).toBe(false)
  })

  it('agent_write_allowed: agent + flag + the scope', async () => {
    const allowed = async (user: string, extra: Record<string, unknown>, scope: string) => {
      const r = await as(user, extra, 'select agent_write_allowed($1) as ok', [scope])
      return r.ok ? (r.rows[0] as { ok: boolean }).ok : false
    }
    expect(await allowed(AGENT, write, 'payments:write')).toBe(true)
    expect(await allowed(AGENT, write, 'operations:write')).toBe(false)
    expect(await allowed(AGENT, { agent_scopes: ['payments:write'] }, 'payments:write')).toBe(false)
    expect(await allowed(PERSON, write, 'payments:write')).toBe(false)
  })
})

describe('481: idempotency keys', () => {
  it('new, then replay with the stored answer, then mismatch for a different request', async () => {
    await db.exec('begin')
    await db.exec('set local role authenticated')
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: AGENT, role: 'authenticated' })])
    const claim = async (key: string, hash: string) => (await db.query<{ state: string; status_code: number | null; response: unknown }>('select * from agent_idempotency_claim($1, $2, $3)', [TOKEN, key, hash])).rows[0]
    expect((await claim('k1', 'h1')).state).toBe('new')
    await db.query('select agent_idempotency_store($1, $2, $3, $4)', [TOKEN, 'k1', 201, JSON.stringify({ data: { id: 'x' } })])
    expect(await claim('k1', 'h1')).toEqual({ state: 'replay', status_code: 201, response: { data: { id: 'x' } } })
    expect((await claim('k1', 'other')).state).toBe('mismatch')
    await db.exec('rollback')
  })

  it("an agent can't claim with another agent's token, and a person can't at all", async () => {
    expect((await as(AGENT_B, {}, 'select * from agent_idempotency_claim($1, $2, $3)', [TOKEN, 'k', 'h'])).ok).toBe(false)
    expect((await as(PERSON, {}, 'select * from agent_idempotency_claim($1, $2, $3)', [TOKEN, 'k', 'h'])).ok).toBe(false)
  })

  it('the table is closed to the browser', async () => {
    expect((await db.query<{ ok: boolean }>(`select has_table_privilege('authenticated', 'agent_idempotency', 'select') as ok`)).rows[0].ok).toBe(false)
  })
})

describe('481: write budget and the name', () => {
  it('reads are never write-limited; writes stop at the hourly budget; the name comes back', async () => {
    await db.exec('delete from agent_activity')
    for (let i = 0; i < 3; i++) await db.query(`select agent_record_activity($1, 'POST', '/api/v1/leads', 'leads:write', 201)`, [TOKEN])
    const r = async (write: boolean, perHour: number) => (await db.query<{ ok: boolean; reason: string | null; agent_name: string | null }>('select * from agent_authenticate($1, 120, $2, $3)', ['hash-a', write, perHour])).rows[0]
    expect(await r(true, 3)).toMatchObject({ ok: false, reason: 'write_limited' })
    expect(await r(false, 3)).toMatchObject({ ok: true, agent_name: 'CX A' })
    expect(await r(true, 4)).toMatchObject({ ok: true })
    await db.exec('delete from agent_activity')
  })

  it('only the agent login role (and the service) may call the 4-argument authenticate', async () => {
    const can = async (role: string) => (await db.query<{ ok: boolean }>(`select has_function_privilege('${role}', 'agent_authenticate(text, integer, boolean, integer)', 'execute') as ok`)).rows[0].ok
    expect(await can('autoura_agent_api')).toBe(true)
    expect(await can('authenticated')).toBe(false)
  })
})

describe('481: recording a payment', () => {
  it('only with payments:write in a flagged write, and always for the agent\'s own company', async () => {
    const call = `select * from agent_record_booking_payment(gen_random_uuid(), 50, 'deposit', 'cash', current_date, null, null)`
    expect((await as(AGENT, { agent_write: true, agent_scopes: ['leads:write'] }, call)).ok).toBe(false)
    expect((await as(AGENT, {}, call)).ok).toBe(false)
    expect((await as(PERSON, write, call)).ok).toBe(false)
    await db.exec('begin')
    await db.exec('set local role authenticated')
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: AGENT, role: 'authenticated', ...write, agent_manage: true })])
    await db.query(call)
    await db.exec('reset role')
    const rows = (await db.query('select tenant, created_by, amount from payment_calls')).rows
    await db.exec('rollback')
    expect(rows).toEqual([{ tenant: A, created_by: AGENT, amount: '50' }])
  })
})

describe('481: drafts carry the agent', () => {
  it('communication_drafts has agent_id and agent_name', async () => {
    const cols = (await db.query<{ column_name: string }>(`select column_name from information_schema.columns where table_name = 'communication_drafts'`)).rows.map(r => r.column_name)
    expect(cols).toEqual(expect.arrayContaining(['agent_id', 'agent_name']))
  })
})
