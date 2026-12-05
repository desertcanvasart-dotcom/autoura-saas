import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 487 on a real Postgres (PGlite), on top of 478–481: an agent may
// propose (with the kind's permission, for its own company, stamped with
// itself), read its own proposals and withdraw them — nothing else. People
// read the company's queue. One open proposal per target; overdue ones expire.
// ============================================================================

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const PERSON = '00000000-0000-4000-8000-0000000000a1'
const VIEWER = '00000000-0000-4000-8000-0000000000a2'
const AGENT = '00000000-0000-4000-8000-0000000000a9'
const AGENT_B = '00000000-0000-4000-8000-0000000000b9'
const AGENT_2 = '00000000-0000-4000-8000-0000000000a8'
const TOKEN = '00000000-0000-4000-8000-00000000aa01'
const TOKEN_B = '00000000-0000-4000-8000-00000000bb01'
const Q1 = '00000000-0000-4000-8000-0000000000c1'
const Q2 = '00000000-0000-4000-8000-0000000000c2'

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
  await db.exec(read('487_action_intents.sql'))
  await db.exec(read('487_action_intents.sql')) // replays cleanly
  await db.exec(read('488_approvals_events.sql'))
  await db.exec(read('488_approvals_events.sql')) // replays cleanly
  await db.exec(`insert into event_subscriptions(id, tenant_id, url, event_types, secret_ciphertext)
    values (gen_random_uuid(), '${A}', 'https://example.test/hook', array['intent.proposed','intent.decided'], 'x')`)
  await db.exec(`
    update tenants set agents_enabled = true;
    insert into tenant_members(tenant_id, user_id, role) values ('${A}', '${PERSON}', 'member'), ('${A}', '${VIEWER}', 'viewer'), ('${A}', '${AGENT}', 'agent'), ('${B}', '${AGENT_B}', 'agent');
    insert into tenant_members(tenant_id, user_id, role) values ('${A}', '${AGENT_2}', 'agent');
    insert into agents(id, tenant_id, name) values ('${AGENT}', '${A}', 'CX A'), ('${AGENT_B}', '${B}', 'CX B'), ('${AGENT_2}', '${A}', 'CX 2');
    insert into agent_tokens(id, tenant_id, agent_id, prefix, token_hash, scopes, expires_at) values
      ('${TOKEN}', '${A}', '${AGENT}', 'aaaaaaaa', 'hash-a', array['quotes:propose','suppliers:propose'], now() + interval '90 days'),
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


const propose = { agent_write: true, agent_scopes: ['quotes:propose', 'suppliers:propose'] }
const ins = (tenant: string, agent: string, kind = 'quote.send', target = Q1, extra = '') =>
  `insert into action_intents(tenant_id, agent_id, agent_name, kind, target_table, target_id, payload, preview, target_fingerprint${extra ? ', ' + extra.split('=')[0] : ''})
   values ('${tenant}', '${agent}', 'CX', '${kind}', '${kind === 'quote.send' ? 'b2c_quotes' : 'booking_supplier_status'}', '${target}', '{}', '{}', 'fp'${extra ? ', ' + extra.split('=')[1] : ''}) returning id`

/** Insert a proposal as the database owner (no checks), return its id. */
async function seed(sql: string): Promise<string> {
  const r = await db.query<{ id: string }>(sql)
  return r.rows[0].id
}

describe('487: proposing', () => {
  it('an agent with the kind\'s permission proposes for its own company, as itself', async () => {
    expect((await as(AGENT, propose, ins(A, AGENT))).ok).toBe(true)
    expect((await as(AGENT, propose, ins(A, AGENT, 'supplier.request'))).ok).toBe(true)
  })

  it('not without the write flag, not without the kind\'s permission', async () => {
    expect((await as(AGENT, { agent_scopes: ['quotes:propose'] }, ins(A, AGENT))).ok).toBe(false)
    expect((await as(AGENT, { agent_write: true, agent_scopes: ['suppliers:propose'] }, ins(A, AGENT))).ok).toBe(false)
    expect((await as(AGENT, { agent_write: true, agent_scopes: ['quotes:propose'] }, ins(A, AGENT, 'supplier.request'))).ok).toBe(false)
  })

  it('not for another company, not in another agent\'s name, not already decided', async () => {
    expect((await as(AGENT, propose, ins(B, AGENT))).ok).toBe(false)
    expect((await as(AGENT, propose, ins(A, AGENT_2))).ok).toBe(false)
    expect((await as(AGENT, propose, ins(A, AGENT, 'quote.send', Q1, "status='approved'"))).ok).toBe(false)
    expect((await as(AGENT, propose, ins(A, AGENT, 'quote.send', Q1, `decided_by='${PERSON}'`))).ok).toBe(false)
    expect((await as(AGENT, propose, ins(A, AGENT, 'quote.send', Q1, "edited=true"))).ok).toBe(false)
    expect((await as(AGENT, propose, ins(A, AGENT, 'quote.send', Q1, "expires_at=now() + interval '30 days'"))).ok).toBe(false)
  })

  it('a person cannot propose (only agents do)', async () => {
    expect((await as(PERSON, {}, ins(A, PERSON))).ok).toBe(false)
  })

  it('a kind outside the list is refused by the table', async () => {
    const r = await as(AGENT, propose, ins(A, AGENT).replace("'quote.send'", "'payment.refund'"))
    expect(r.ok).toBe(false)
  })

  it('one open proposal per target and kind', async () => {
    await db.exec('begin')
    try {
      await db.query(ins(A, AGENT, 'quote.send', Q2))
      await expect(db.query(ins(A, AGENT_2, 'quote.send', Q2))).rejects.toThrow(/action_intents_one_open/)
    } finally { await db.exec('rollback') }
  })
})

describe('487: reading and withdrawing', () => {
  let mine: string, other: string, decided: string
  beforeAll(async () => {
    mine = await seed(ins(A, AGENT, 'quote.send', '00000000-0000-4000-8000-0000000000d1'))
    other = await seed(ins(A, AGENT_2, 'quote.send', '00000000-0000-4000-8000-0000000000d2'))
    decided = await seed(ins(A, AGENT, 'quote.send', '00000000-0000-4000-8000-0000000000d3', "status='rejected'"))
    await seed(ins(B, AGENT_B, 'quote.send', '00000000-0000-4000-8000-0000000000d4'))
  })

  it('an agent reads only its own; a person (even a viewer) reads the company\'s queue', async () => {
    const a = await as(AGENT, propose, 'select id from action_intents order by created_at')
    expect(a.ok && a.rows.map(r => (r as { id: string }).id).sort()).toEqual([mine, decided].sort())
    const p = await as(VIEWER, {}, 'select tenant_id from action_intents')
    expect(p.ok && p.rows.length).toBe(3)
    expect(p.ok && p.rows.every(r => (r as { tenant_id: string }).tenant_id === A)).toBe(true)
  })

  it('an agent withdraws its own open proposal — to cancelled, and nothing else changes', async () => {
    const r = await as(AGENT, propose, `update action_intents set status = 'cancelled' where id = '${mine}' returning status`)
    expect(r.ok && r.rows).toEqual([{ status: 'cancelled' }])
  })

  it('it cannot approve, edit or touch the payload, and cannot withdraw another\'s or a decided one', async () => {
    expect(await as(AGENT, propose, `update action_intents set status = 'approved' where id = '${mine}' returning id`)).toMatchObject({ ok: false })
    expect(await as(AGENT, propose, `update action_intents set status = 'cancelled', payload = '{"recipient":"x"}' where id = '${mine}' returning id`)).toMatchObject({ ok: false })
    const o = await as(AGENT, propose, `update action_intents set status = 'cancelled' where id = '${other}' returning id`)
    expect(o.ok && o.rows).toEqual([])
    const d = await as(AGENT, propose, `update action_intents set status = 'cancelled' where id = '${decided}' returning id`)
    expect(d.ok && d.rows).toEqual([])
  })

  it('a person cannot decide by writing the table directly (that is the app\'s routes, stage B)', async () => {
    const r = await as(PERSON, {}, `update action_intents set status = 'approved' where id = '${other}' returning id`)
    expect(r.ok ? r.rows : []).toEqual([])
  })
})

describe('487: expiry', () => {
  it('moves only overdue open proposals to expired', async () => {
    await db.exec('begin')
    try {
      const due = await seed(ins(A, AGENT, 'supplier.request', '00000000-0000-4000-8000-0000000000e1', "expires_at=now() - interval '1 minute'"))
      const fresh = await seed(ins(A, AGENT, 'supplier.request', '00000000-0000-4000-8000-0000000000e2'))
      const oldDone = await seed(ins(A, AGENT, 'supplier.request', '00000000-0000-4000-8000-0000000000e3', "expires_at=now() - interval '1 minute'"))
      await db.query(`update action_intents set status = 'rejected' where id = '${oldDone}'`)
      await db.exec('set local role authenticated')
      await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: AGENT, role: 'authenticated', ...propose })])
      const n = await db.query<{ n: number }>('select action_intents_expire_due() as n')
      expect(n.rows[0].n).toBe(1)
      await db.exec('reset role')
      const rows = await db.query<{ id: string; status: string }>(`select id, status from action_intents where id in ('${due}', '${fresh}', '${oldDone}')`)
      const by = Object.fromEntries(rows.rows.map(r => [r.id, r.status]))
      expect(by).toEqual({ [due]: 'expired', [fresh]: 'proposed', [oldDone]: 'rejected' })
    } finally { await db.exec('rollback') }
  })
})

describe('488: the bell stamp and the two events', () => {
  const evs = async () => (await db.query<{ event_type: string; from_status: string | null; to_status: string | null; company_id: string }>(
    `select event_type, from_status, to_status, company_id from outbound_event_log where entity_table = 'action_intents' order by id`)).rows

  it('an agent\'s proposal is intent.proposed; each status move is intent.decided', async () => {
    await db.exec('begin')
    try {
      await db.exec('delete from outbound_event_log')
      const id = await seed(ins(A, AGENT, 'quote.send', '00000000-0000-4000-8000-0000000000f1'))
      await db.query(`update action_intents set status = 'approved' where id = $1`, [id])
      await db.query(`update action_intents set status = 'executed' where id = $1`, [id])
      await db.query(`update action_intents set notified_at = now() where id = $1`, [id]) // not a status move
      expect(await evs()).toEqual([
        { event_type: 'intent.proposed', from_status: null, to_status: 'proposed', company_id: A },
        { event_type: 'intent.decided', from_status: 'proposed', to_status: 'approved', company_id: A },
        { event_type: 'intent.decided', from_status: 'approved', to_status: 'executed', company_id: A },
      ])
    } finally { await db.exec('rollback') }
  })

  it('a company nobody listens to gets no events', async () => {
    await db.exec('begin')
    try {
      await db.exec('delete from outbound_event_log')
      await seed(ins(B, AGENT_B, 'quote.send', '00000000-0000-4000-8000-0000000000f2'))
      expect(await evs()).toEqual([])
    } finally { await db.exec('rollback') }
  })

  it('an agent can\'t set the bell stamp, nor touch it when withdrawing', async () => {
    expect((await as(AGENT, propose, ins(A, AGENT, 'quote.send', Q1, 'notified_at=now()'))).ok).toBe(false)
    const id = await seed(ins(A, AGENT, 'quote.send', '00000000-0000-4000-8000-0000000000f3'))
    expect(await as(AGENT, propose, `update action_intents set status = 'cancelled', notified_at = now() where id = '${id}' returning id`)).toMatchObject({ ok: false })
    expect((await as(AGENT, propose, `update action_intents set status = 'cancelled' where id = '${id}' returning id`)).ok).toBe(true)
  })
})
