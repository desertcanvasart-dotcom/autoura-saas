import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 489 on a real Postgres (PGlite), on top of 457 and 478–481: seats
// in departments held by a person or an agent, tasks with a seat and an agent
// assignee, staff reaching the tasks of seats they hold, and a removed agent
// leaving its seats and open tasks.
// ============================================================================

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const STAFF = '00000000-0000-4000-8000-0000000000a1'
const OWNER = '00000000-0000-4000-8000-0000000000a2'
const OTHER_STAFF = '00000000-0000-4000-8000-0000000000a3'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const AGENT_B = '00000000-0000-4000-8000-0000000000b9'
const DEPT = '00000000-0000-4000-8000-0000000000d1'
const DEPT_B = '00000000-0000-4000-8000-0000000000d2'
const TM_STAFF = '00000000-0000-4000-8000-0000000000e1'
const TM_OTHER = '00000000-0000-4000-8000-0000000000e2'
const TM_B = '00000000-0000-4000-8000-0000000000e3'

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
    create table payment_calls(tenant uuid, created_by uuid, amount numeric);
    create function generate_payment_number() returns varchar language sql as $$ select 'PAY-1'::varchar $$;
    create function record_booking_payment(p_booking_id uuid, p_tenant_id uuid, p_payment_number text, p_amount numeric, p_payment_type text,
      p_payment_method text, p_payment_date date, p_transaction_reference text, p_notes text, p_created_by uuid)
      returns table(payment_id uuid, payment_number text, new_total_paid numeric, new_balance_due numeric, new_status text)
      language plpgsql as $$ begin insert into payment_calls values (p_tenant_id, p_created_by, p_amount);
        return query select gen_random_uuid(), p_payment_number, p_amount, 0::numeric, 'confirmed'::text; end; $$;

    -- departments, the staff directory and tasks as the app has them
    create table departments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, name text not null);
    create table team_members(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, name text, user_id uuid, is_active boolean default true);
    create table tasks(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, title text,
      status varchar(20) default 'todo', assigned_to uuid references team_members(id) on delete set null,
      updated_at timestamptz default now());
    alter table tasks enable row level security;
    grant select, insert, update, delete on tasks to authenticated;
    create policy t_sel on tasks for select using (tenant_id = get_user_tenant_id());
    create policy t_upd on tasks for update using (tenant_id = get_user_tenant_id());
    create table client_followups(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, assigned_to uuid, created_by uuid);
  `)
  await db.exec(read('457_staff_see_own_tasks.sql'))
  await db.exec(read('478_outbound_events.sql'))
  await db.exec(read('479_agent_seats.sql'))
  await db.exec(read('480_agent_signup_by_address.sql'))
  await db.exec(read('481_agent_writes.sql'))
  await db.exec(read('483_removed_agents_kept.sql'))
  await db.exec(read('489_seats.sql'))
  await db.exec(read('489_seats.sql')) // replays cleanly
  await db.exec(read('491_task_agent_guard_definer.sql'))
  await db.exec(`
    insert into tenant_members(tenant_id, user_id, role) values
      ('${A}', '${STAFF}', 'member'), ('${A}', '${OWNER}', 'owner'), ('${A}', '${OTHER_STAFF}', 'member'), ('${A}', '${AGENT}', 'agent'), ('${B}', '${AGENT_B}', 'agent');
    insert into departments(id, tenant_id, name) values ('${DEPT}', '${A}', 'Reservation'), ('${DEPT_B}', '${B}', 'Reservation');
    insert into team_members(id, tenant_id, name, user_id) values ('${TM_STAFF}', '${A}', 'Staff', '${STAFF}'), ('${TM_OTHER}', '${A}', 'Other', '${OTHER_STAFF}'), ('${TM_B}', '${B}', 'B person', null);
    insert into agents(id, tenant_id, name) values ('${AGENT}', '${A}', 'Res agent'), ('${AGENT_B}', '${B}', 'B agent');
  `)
}, 60_000)

async function as(user: string, sql: string): Promise<{ ok: true; rows: Record<string, unknown>[] } | { ok: false; error: string }> {
  await db.exec('begin')
  try {
    await db.exec('set local role authenticated')
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user, role: 'authenticated' })])
    const r = await db.query<Record<string, unknown>>(sql)
    return { ok: true, rows: r.rows }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  } finally {
    await db.exec('rollback')
  }
}

/** As the database owner, inside a rolled-back transaction. */
async function owner(sql: string): Promise<{ ok: true; rows: Record<string, unknown>[] } | { ok: false; error: string }> {
  await db.exec('begin')
  try {
    const all = await db.exec(sql)
    return { ok: true, rows: (all[all.length - 1]?.rows ?? []) as Record<string, unknown>[] }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  } finally {
    await db.exec('rollback')
  }
}

const seat = (fields: string, values: string) => `insert into seats(tenant_id, department_id, name${fields ? ', ' + fields : ''}) values ('${A}', '${DEPT}', 'Desk'${values ? ', ' + values : ''}) returning id`

describe('489 seats', () => {
  it('a seat holds a person or an agent of its own company, never both, never a removed agent', async () => {
    expect((await owner(seat('holder_member_id', `'${TM_STAFF}'`))).ok).toBe(true)
    expect((await owner(seat('holder_agent_id', `'${AGENT}'`))).ok).toBe(true)
    expect(await owner(seat('holder_member_id, holder_agent_id', `'${TM_STAFF}', '${AGENT}'`))).toMatchObject({ ok: false, error: expect.stringMatching(/seats_one_holder/) })
    expect(await owner(seat('holder_member_id', `'${TM_B}'`))).toMatchObject({ ok: false, error: expect.stringMatching(/another company/) })
    expect(await owner(seat('holder_agent_id', `'${AGENT_B}'`))).toMatchObject({ ok: false, error: expect.stringMatching(/not an agent of this company/) })
    expect(await owner(`insert into seats(tenant_id, department_id, name) values ('${A}', '${DEPT_B}', 'X')`)).toMatchObject({ ok: false, error: expect.stringMatching(/another company/) })
  })

  it('one seat per department takes the generated tasks; names are unique in a department', async () => {
    expect(await owner(`${seat('takes_generated', 'true')}; insert into seats(tenant_id, department_id, name, takes_generated) values ('${A}', '${DEPT}', 'Desk 2', true)`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/seats_one_generated_per_department/) })
    expect(await owner(`${seat('', '')}; insert into seats(tenant_id, department_id, name) values ('${A}', '${DEPT}', ' desk ')`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/seats_name_per_department/) })
  })

  it('the browser reads its own company\'s seats and writes none', async () => {
    await db.exec(`insert into seats(id, tenant_id, department_id, name) values ('00000000-0000-4000-8000-0000000005a1', '${A}', '${DEPT}', 'Kept')`)
    const mine = await as(STAFF, 'select name from seats')
    expect(mine).toEqual({ ok: true, rows: [{ name: 'Kept' }] })
    expect((await as(AGENT_B, 'select name from seats')) as { rows: unknown[] }).toMatchObject({ rows: [] })
    expect(await as(OWNER, `insert into seats(tenant_id, department_id, name) values ('${A}', '${DEPT}', 'Mine')`)).toMatchObject({ ok: false, error: expect.stringMatching(/permission denied/) })
    expect(await as(OWNER, `update seats set name = 'Renamed'`)).toMatchObject({ ok: false, error: expect.stringMatching(/permission denied/) })
    await db.exec(`delete from seats`)
  })
})

describe('489 tasks', () => {
  it('a person can give a task to the company\'s agent (491: the guard reads agents as its owner)', async () => {
    await db.exec(`insert into tasks(id, tenant_id, title) values ('00000000-0000-4000-8000-0000000007f1', '${A}', 'to give')`)
    const mine = await as(OWNER, `update tasks set assigned_agent_id = '${AGENT}' where id = '00000000-0000-4000-8000-0000000007f1' returning assigned_agent_id`)
    expect(mine).toEqual({ ok: true, rows: [{ assigned_agent_id: AGENT }] })
    expect(await as(OWNER, `update tasks set assigned_agent_id = '${AGENT_B}' where id = '00000000-0000-4000-8000-0000000007f1'`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/not an agent of this company/) })
    await db.exec(`delete from tasks where id = '00000000-0000-4000-8000-0000000007f1'`)
  })

  it('a task has a person or an agent; deliverables are a short list', async () => {
    expect(await owner(`insert into tasks(tenant_id, assigned_to, assigned_agent_id) values ('${A}', '${TM_STAFF}', '${AGENT}')`)).toMatchObject({ ok: false, error: expect.stringMatching(/tasks_one_assignee/) })
    expect(await owner(`insert into tasks(tenant_id, assigned_agent_id) values ('${A}', '${AGENT_B}')`)).toMatchObject({ ok: false, error: expect.stringMatching(/not an agent of this company/) })
    expect(await owner(`insert into tasks(tenant_id, deliverables) values ('${A}', (select jsonb_agg(i) from generate_series(1, 11) i))`)).toMatchObject({ ok: false, error: expect.stringMatching(/tasks_deliverables_shape/) })
    expect(await owner(`insert into tasks(tenant_id, deliverables) values ('${A}', '{}')`)).toMatchObject({ ok: false, error: expect.stringMatching(/tasks_deliverables_shape/) })
    expect((await owner(`insert into tasks(tenant_id, deliverables) values ('${A}', '[{"type":"quote","id":"x"}]')`)).ok).toBe(true)
  })

  it('staff see their own, nobody\'s, and their seat\'s tasks; not an agent\'s or a colleague\'s', async () => {
    await db.exec(`
      insert into seats(id, tenant_id, department_id, name, holder_member_id) values ('00000000-0000-4000-8000-0000000005b1', '${A}', '${DEPT}', 'Res desk', '${TM_STAFF}');
      insert into tasks(tenant_id, title, assigned_to) values ('${A}', 'mine', '${TM_STAFF}'), ('${A}', 'colleague', '${TM_OTHER}');
      insert into tasks(tenant_id, title) values ('${A}', 'nobody');
      insert into tasks(tenant_id, title, assigned_agent_id) values ('${A}', 'agent', '${AGENT}');
      insert into tasks(tenant_id, title, assigned_to, seat_id) values ('${A}', 'seat colleague', '${TM_OTHER}', '00000000-0000-4000-8000-0000000005b1');
    `)
    const titles = async (u: string) => ((await as(u, 'select title from tasks order by title')) as { rows: { title: string }[] }).rows.map(r => r.title)
    expect(await titles(STAFF)).toEqual(['mine', 'nobody', 'seat colleague'])
    expect(await titles(OTHER_STAFF)).toEqual(['colleague', 'nobody', 'seat colleague'])
    expect(await titles(OWNER)).toEqual(['agent', 'colleague', 'mine', 'nobody', 'seat colleague'])
    // and change only those
    const touched = await as(STAFF, `update tasks set title = title || '!' returning title`)
    expect((touched as { rows: { title: string }[] }).rows.map(r => r.title).sort()).toEqual(['mine!', 'nobody!', 'seat colleague!'])
    await db.exec(`delete from tasks; delete from seats`)
  })

  it('removing an agent vacates its seats and hands its open tasks back; done ones keep it', async () => {
    await db.exec(`
      insert into seats(id, tenant_id, department_id, name, holder_agent_id) values ('00000000-0000-4000-8000-0000000005c1', '${A}', '${DEPT}', 'Agent desk', '${AGENT}');
      insert into tasks(tenant_id, title, assigned_agent_id, seat_id, status) values
        ('${A}', 'open', '${AGENT}', '00000000-0000-4000-8000-0000000005c1', 'todo'),
        ('${A}', 'done', '${AGENT}', '00000000-0000-4000-8000-0000000005c1', 'done');
      update agents set status = 'removed', removed_at = now() where id = '${AGENT}';
    `)
    expect((await db.query(`select holder_agent_id from seats`)).rows).toEqual([{ holder_agent_id: null }])
    expect((await db.query(`select title, assigned_agent_id, seat_id is not null as kept_seat from tasks order by title`)).rows).toEqual([
      { title: 'done', assigned_agent_id: AGENT, kept_seat: true },
      { title: 'open', assigned_agent_id: null, kept_seat: true },
    ])
    // a removed agent can't be given a seat or a task again
    expect(await owner(seat('holder_agent_id', `'${AGENT}'`))).toMatchObject({ ok: false, error: expect.stringMatching(/not an agent of this company/) })
    // its done task can still be edited (the agent isn't re-checked when unchanged)
    expect((await owner(`update tasks set title = 'done!' where title = 'done'`)).ok).toBe(true)
  })

  it('the switch is off for every company until set', async () => {
    expect((await db.query(`select bool_or(my_company_enabled) as any from tenants`)).rows).toEqual([{ any: false }])
  })
})
