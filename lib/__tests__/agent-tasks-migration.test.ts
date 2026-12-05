import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 490 on a real Postgres (PGlite), on top of 457, 478–481, 483,
// 487–489: an agent sees and works only its own tasks (assigned to it, or
// nobody's task of a seat it holds), changes only status / notes / checklist /
// deliverables, moves status forward only, never creates or deletes a task.
// A proposal may name one of its tasks. task.assigned / task.completed events.
// ============================================================================

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const PERSON = '00000000-0000-4000-8000-0000000000a1'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const AGENT_2 = '00000000-0000-4000-8000-0000000000a8'
const AGENT_B = '00000000-0000-4000-8000-0000000000b9'
const DEPT = '00000000-0000-4000-8000-0000000000d1'
const TM = '00000000-0000-4000-8000-0000000000e1'
const SEAT = '00000000-0000-4000-8000-0000000005a1'
const SEAT_2 = '00000000-0000-4000-8000-0000000005a2'
const T_MINE = '00000000-0000-4000-8000-0000000007a1'
const T_SEAT = '00000000-0000-4000-8000-0000000007a2'
const T_PERSON = '00000000-0000-4000-8000-0000000007a3'
const T_OTHER = '00000000-0000-4000-8000-0000000007a4'
const T_SEAT_PERSON = '00000000-0000-4000-8000-0000000007a5'
const T_B = '00000000-0000-4000-8000-0000000007b1'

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

    -- departments, the staff directory and tasks with the app's columns
    create table departments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, name text not null);
    create table team_members(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, name text, user_id uuid, is_active boolean default true);
    create table tasks(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, title text, description text,
      due_date date, priority text, status varchar(20) default 'todo', assigned_to uuid references team_members(id) on delete set null,
      linked_type text, linked_id text, notes text, completed_at timestamptz, archived boolean default false, archived_at timestamptz,
      created_at timestamptz default now(), updated_at timestamptz default now(), department_id uuid, service_type text,
      generation_snapshot jsonb, checklist jsonb, created_by uuid);
    alter table tasks enable row level security;
    grant select, insert, update, delete on tasks to authenticated;
    create policy t_sel on tasks for select using (tenant_id = get_user_tenant_id());
    create policy t_ins on tasks for insert with check (tenant_id = get_user_tenant_id());
    create policy t_upd on tasks for update using (tenant_id = get_user_tenant_id());
    create policy t_del on tasks for delete using (tenant_id = get_user_tenant_id());
    create table client_followups(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, assigned_to uuid, created_by uuid);
  `)
  for (const f of ['457_staff_see_own_tasks.sql', '478_outbound_events.sql', '479_agent_seats.sql', '480_agent_signup_by_address.sql',
    '481_agent_writes.sql', '483_removed_agents_kept.sql', '487_action_intents.sql', '488_approvals_events.sql', '489_seats.sql']) {
    await db.exec(read(f))
  }
  await db.exec(read('490_agent_tasks.sql'))
  await db.exec(read('490_agent_tasks.sql')) // replays cleanly
  await db.exec(`
    update tenants set agents_enabled = true;
    insert into event_subscriptions(id, tenant_id, url, event_types, secret_ciphertext)
      values (gen_random_uuid(), '${A}', 'https://example.test/hook', array['task.assigned','task.completed'], 'x');
    insert into tenant_members(tenant_id, user_id, role) values
      ('${A}', '${PERSON}', 'owner'), ('${A}', '${AGENT}', 'agent'), ('${A}', '${AGENT_2}', 'agent'), ('${B}', '${AGENT_B}', 'agent');
    insert into departments(id, tenant_id, name) values ('${DEPT}', '${A}', 'Reservation');
    insert into team_members(id, tenant_id, name, user_id) values ('${TM}', '${A}', 'Person', '${PERSON}');
    insert into agents(id, tenant_id, name) values ('${AGENT}', '${A}', 'Res agent'), ('${AGENT_2}', '${A}', 'Other agent'), ('${AGENT_B}', '${B}', 'B agent');
    insert into seats(id, tenant_id, department_id, name, holder_agent_id) values
      ('${SEAT}', '${A}', '${DEPT}', 'Agent desk', '${AGENT}'), ('${SEAT_2}', '${A}', '${DEPT}', 'Other desk', '${AGENT_2}');
    insert into tasks(id, tenant_id, title, assigned_agent_id, seat_id, checklist) values
      ('${T_MINE}', '${A}', 'mine', '${AGENT}', '${SEAT}', '[{"key":"h1","booked":false}]');
    insert into tasks(id, tenant_id, title, seat_id) values ('${T_SEAT}', '${A}', 'seat, nobody''s', '${SEAT}');
    insert into tasks(id, tenant_id, title, assigned_to) values ('${T_PERSON}', '${A}', 'a person''s', '${TM}');
    insert into tasks(id, tenant_id, title, assigned_agent_id) values ('${T_OTHER}', '${A}', 'other agent''s', '${AGENT_2}');
    insert into tasks(id, tenant_id, title, assigned_to, seat_id) values ('${T_SEAT_PERSON}', '${A}', 'seat, a person''s', '${TM}', '${SEAT}');
    insert into tasks(id, tenant_id, title, assigned_agent_id) values ('${T_B}', '${B}', 'B''s', '${AGENT_B}');
  `)
}, 60_000)

/** Run `sql` as `user` with these claims, in a transaction that is rolled back. */
async function as(user: string, extra: Record<string, unknown>, sql: string): Promise<{ ok: true; rows: Record<string, unknown>[] } | { ok: false; error: string }> {
  await db.exec('begin')
  try {
    await db.exec('set local role authenticated')
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: user, role: 'authenticated', ...extra })])
    const all = await db.exec(sql)
    return { ok: true, rows: (all[all.length - 1]?.rows ?? []) as Record<string, unknown>[] }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  } finally {
    await db.exec('rollback')
  }
}

const WRITE = { agent_write: true, agent_scopes: ['tasks:read', 'tasks:write', 'quotes:propose'] }
const titles = (r: Awaited<ReturnType<typeof as>>) => (r as { rows: { title: string }[] }).rows.map(x => x.title).sort()

describe('490 what an agent reaches', () => {
  it('reads only its own tasks and nobody\'s tasks of its seat', async () => {
    expect(titles(await as(AGENT, {}, 'select title from tasks'))).toEqual(['mine', "seat, nobody's"])
    expect(titles(await as(AGENT_2, {}, 'select title from tasks'))).toEqual(["other agent's"])
    expect(titles(await as(AGENT_B, {}, 'select title from tasks'))).toEqual(["B's"])
  })

  it('people are untouched', async () => {
    expect(titles(await as(PERSON, {}, 'select title from tasks'))).toContain("other agent's")
    expect((await as(PERSON, {}, `update tasks set title = 'x' where id = '${T_PERSON}' returning id`)).ok).toBe(true)
  })

  it('changes nothing without tasks:write inside a write', async () => {
    const r = await as(AGENT, { agent_scopes: ['tasks:write'] }, `update tasks set status = 'in_progress' returning id`)
    expect(r).toEqual({ ok: true, rows: [] })
    const r2 = await as(AGENT, { agent_write: true, agent_scopes: ['tasks:read'] }, `update tasks set status = 'in_progress' returning id`)
    expect(r2).toEqual({ ok: true, rows: [] })
  })

  it('never reaches a person\'s or another agent\'s task, even with tasks:write', async () => {
    const r = await as(AGENT, WRITE, `update tasks set notes = 'x' where id in ('${T_PERSON}', '${T_OTHER}', '${T_SEAT_PERSON}', '${T_B}') returning id`)
    expect(r).toEqual({ ok: true, rows: [] })
  })

  it('never creates or deletes a task', async () => {
    expect(await as(AGENT, WRITE, `insert into tasks(tenant_id, title) values ('${A}', 'new')`)).toMatchObject({ ok: false, error: expect.stringMatching(/row-level security|permission denied/) })
    expect(await as(AGENT, WRITE, `delete from tasks returning id`)).toEqual({ ok: true, rows: [] })
  })
})

describe('490 what an agent may change', () => {
  it('status forward, notes, checklist and deliverables', async () => {
    const r = await as(AGENT, WRITE, `update tasks set status = 'in_progress', notes = 'on it', checklist = '[{"key":"h1","booked":true}]',
      deliverables = '[{"type":"quote","id":"00000000-0000-4000-8000-000000000001"}]' where id = '${T_MINE}' returning status, notes`)
    expect(r).toEqual({ ok: true, rows: [{ status: 'in_progress', notes: 'on it' }] })
  })

  it('finishing stamps the agent and the time', async () => {
    const r = await as(AGENT, WRITE, `update tasks set status = 'done' where id = '${T_MINE}' returning completed_by_agent_id, completed_at is not null as stamped`)
    expect(r).toEqual({ ok: true, rows: [{ completed_by_agent_id: AGENT, stamped: true }] })
  })

  it('working a nobody\'s seat task makes it the agent\'s', async () => {
    const r = await as(AGENT, WRITE, `update tasks set status = 'in_progress' where id = '${T_SEAT}' returning assigned_agent_id`)
    expect(r).toEqual({ ok: true, rows: [{ assigned_agent_id: AGENT }] })
  })

  it('never back, never cancelled', async () => {
    expect(await as(AGENT, WRITE, `update tasks set status = 'done' where id = '${T_MINE}'; update tasks set status = 'in_progress' where id = '${T_MINE}'`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/never back/) })
    expect(await as(AGENT, WRITE, `update tasks set status = 'cancelled' where id = '${T_MINE}'`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/never back/) })
  })

  it('nothing else: title, due date, assignee, seat, archive', async () => {
    for (const set of [`title = 'x'`, `due_date = '2027-01-01'`, `priority = 'high'`, `assigned_to = '${TM}'`, `seat_id = '${SEAT_2}'`, `archived = true`, `linked_id = 'x'`]) {
      expect(await as(AGENT, WRITE, `update tasks set ${set} where id = '${T_MINE}'`)).toMatchObject({ ok: false, error: expect.stringMatching(/only a task's status/) })
    }
  })

  it('gives a task to nobody else, and does not fake who finished it', async () => {
    expect(await as(AGENT, WRITE, `update tasks set assigned_agent_id = '${AGENT_2}' where id = '${T_MINE}'`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/only take a task for itself|row-level security/) })
    expect(await as(AGENT, WRITE, `update tasks set completed_by_agent_id = '${AGENT_2}' where id = '${T_MINE}'`))
      .toMatchObject({ ok: false, error: expect.stringMatching(/set by finishing/) })
  })
})

describe('490 a proposal for a task', () => {
  const ins = (task: string) => `insert into action_intents(tenant_id, agent_id, agent_name, kind, target_table, target_id, payload, preview, target_fingerprint, task_id)
    values ('${A}', '${AGENT}', 'Res agent', 'quote.send', 'b2c_quotes', gen_random_uuid(), '{}', '{}', 'fp', '${task}') returning task_id`

  it('names one of the agent\'s own tasks', async () => {
    expect(await as(AGENT, WRITE, ins(T_MINE))).toEqual({ ok: true, rows: [{ task_id: T_MINE }] })
    expect(await as(AGENT, WRITE, ins(T_OTHER))).toMatchObject({ ok: false, error: expect.stringMatching(/not one of this agent's tasks/) })
    expect(await as(AGENT, WRITE, ins(T_B))).toMatchObject({ ok: false, error: expect.stringMatching(/another company/) })
  })

  it('the task is fixed once proposed', async () => {
    // As the table owner (row security aside) with a signed-in caller: the trigger still refuses.
    await db.exec('begin')
    try {
      const r = await db.query<{ id: string }>(ins(T_MINE).replace('returning task_id', 'returning id'))
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: PERSON, role: 'authenticated' })])
      await expect(db.query(`update action_intents set task_id = '${T_PERSON}' where id = '${r.rows[0].id}'`)).rejects.toThrow(/set when proposing/)
    } finally {
      await db.exec('rollback')
    }
  })
})

describe('490 task events', () => {
  const events = async () => (await db.query<{ event_type: string; from_status: string | null; to_status: string | null }>(
    `select event_type, from_status, to_status from outbound_event_log where entity_table = 'tasks' order by id`)).rows

  it('assigned on a new task with someone on it, and when it moves; completed on done', async () => {
    await db.exec('begin')
    try {
      await db.exec(`delete from outbound_event_log`)
      await db.exec(`insert into tasks(id, tenant_id, title) values ('00000000-0000-4000-8000-0000000007c1', '${A}', 'nobody, no seat')`)
      expect(await events()).toEqual([])
      await db.exec(`update tasks set seat_id = '${SEAT}' where id = '00000000-0000-4000-8000-0000000007c1'`)
      await db.exec(`update tasks set assigned_to = '${TM}' where id = '00000000-0000-4000-8000-0000000007c1'`)
      await db.exec(`update tasks set title = 'renamed' where id = '00000000-0000-4000-8000-0000000007c1'`)
      await db.exec(`update tasks set status = 'done' where id = '00000000-0000-4000-8000-0000000007c1'`)
      await db.exec(`insert into tasks(tenant_id, title, assigned_agent_id) values ('${A}', 'for the agent', '${AGENT}')`)
      expect(await events()).toEqual([
        { event_type: 'task.assigned', from_status: null, to_status: 'seat' },
        { event_type: 'task.assigned', from_status: 'seat', to_status: 'person' },
        { event_type: 'task.completed', from_status: 'todo', to_status: 'done' },
        { event_type: 'task.assigned', from_status: null, to_status: 'agent' },
      ])
    } finally {
      await db.exec('rollback')
    }
  })
})
