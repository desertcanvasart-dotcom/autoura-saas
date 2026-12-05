import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import { EVENT_CATALOGUE, TRIGGER_TABLES, type EventType } from '@/lib/events/catalogue'

// ============================================================================
// Migration 478 on a real Postgres (PGlite): the thin triggers write exactly
// the events the catalogue says they do, for watched companies only, never
// under app.suppress_events, and never block the write they observe; the
// worker's claim / fan-out / finish / prune functions behave.
// docs/integrations/PLAN.md, Part A.
// ============================================================================

const MIG478 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/478_outbound_events.sql'), 'utf8')
const MIG485 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/485_more_events.sql'), 'utf8')
const MIG488 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/488_approvals_events.sql'), 'utf8')
const MIG490 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/490_agent_tasks.sql'), 'utf8')
/** The trigger as it stands: 485 replaces 478's function; 488 and 490 add action_intents' and tasks' own (tested in action-intents-migration.test.ts and agent-tasks-migration.test.ts). */
const MIG = MIG478 + '\n' + MIG485 + '\n' + MIG488 + '\n' + MIG490
const OWN_TRIGGER_TABLES = ['action_intents', 'tasks']
const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const SUB_A = '00000000-0000-4000-8000-0000000005a1'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create table tenants(id uuid primary key);
    insert into tenants values ('${A}'), ('${B}');
    create table clients(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text, full_name text);
    create table b2c_quotes(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table b2b_quotes(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    create table bookings(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'pending_deposit');
    create table payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'completed');
    create table booking_payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'pending');
    create table invoice_payments(id uuid primary key default gen_random_uuid(), tenant_id uuid not null);
    create table invoices(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text not null default 'draft');
    -- 485
    create table whatsapp_messages(id uuid primary key default gen_random_uuid(), tenant_id uuid, direction text, status text, sent_at timestamptz, created_at timestamptz default now());
    create table email_messages(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, direction text, received_at timestamptz, sent_at timestamptz, created_at timestamptz default now());
    create table service_booking_events(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, actor_kind text not null, from_status text, to_status text);
    create table expenses(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text default 'pending');
    create table supplier_documents(id uuid primary key default gen_random_uuid(), tenant_id uuid not null, status text default 'draft');
  `)
  await db.exec(MIG478)
  await db.exec(MIG485)
  await db.exec(MIG485) // replays cleanly
  await db.exec(`insert into event_subscriptions(id, tenant_id, url, event_types, secret_ciphertext)
    values ('${SUB_A}', '${A}', 'https://example.test/hook', array['lead.created','quote.accepted','booking.confirmed'], 'x')`)
}, 60_000)

beforeEach(async () => {
  await db.exec('delete from outbound_event_log')
})

async function events(): Promise<Array<{ company_id: string; event_type: string; entity_table: string; from_status: string | null; to_status: string | null; source: string }>> {
  return (await db.query(`select company_id, event_type, entity_table, from_status, to_status, source from outbound_event_log order by id`)).rows as never
}
const types = async () => (await events()).map(e => e.event_type)

describe('478 triggers', () => {
  it('the tables with a trigger are exactly the catalogue\'s trigger tables', async () => {
    const { rows } = await db.query<{ t: string }>(`select distinct event_object_table as t from information_schema.triggers where trigger_name like 'events_change_%' order by 1`)
    expect(rows.map(r => r.t)).toEqual([...TRIGGER_TABLES].filter(t => !OWN_TRIGGER_TABLES.includes(t)).sort())
  })

  it('every trigger-sourced type is one the trigger can write, and no code type is', () => {
    for (const [type, def] of Object.entries(EVENT_CATALOGUE) as Array<[EventType, (typeof EVENT_CATALOGUE)[EventType]]>) {
      const inSql = MIG.includes(`'${type}'`) || (type.startsWith('quote.') && MIG.includes(`'quote.' || v_new`))
      expect(inSql, `${type} (${def.source})`).toBe(def.source === 'trigger')
    }
  })

  it('lead.created on a new lead; lead.converted when it becomes a customer; nothing for other moves', async () => {
    await db.exec(`insert into clients(id, tenant_id, status) values ('00000000-0000-4000-8000-0000000000c1', '${A}', null)`)
    await db.exec(`insert into clients(tenant_id, status) values ('${A}', 'active')`) // a customer, not a lead
    await db.exec(`update clients set status = 'Prospect' where id = '00000000-0000-4000-8000-0000000000c1'`) // still a lead
    await db.exec(`update clients set status = 'active' where id = '00000000-0000-4000-8000-0000000000c1'`)
    await db.exec(`update clients set status = 'inactive' where id = '00000000-0000-4000-8000-0000000000c1'`)
    expect(await events()).toEqual([
      { company_id: A, event_type: 'lead.created', entity_table: 'clients', from_status: null, to_status: 'lead', source: 'trigger' },
      { company_id: A, event_type: 'lead.converted', entity_table: 'clients', from_status: 'lead', to_status: 'active', source: 'trigger' },
    ])
  })

  it('quotes: created, sent / viewed / accepted / rejected / expired, on both quote tables; draft is not a move', async () => {
    const { rows } = await db.query<{ id: string }>(`insert into b2c_quotes(tenant_id) values ('${A}') returning id`)
    const q = rows[0].id
    for (const s of ['sent', 'viewed', 'Accepted']) await db.exec(`update b2c_quotes set status = '${s}' where id = '${q}'`)
    await db.exec(`update b2c_quotes set status = 'accepted' where id = '${q}'`) // same status, different case: no event
    await db.exec(`insert into b2b_quotes(tenant_id, status) values ('${A}', 'rejected')`)
    expect((await events()).map(e => [e.event_type, e.entity_table, e.from_status, e.to_status])).toEqual([
      ['quote.created', 'b2c_quotes', null, 'draft'],
      ['quote.sent', 'b2c_quotes', 'draft', 'sent'],
      ['quote.viewed', 'b2c_quotes', 'sent', 'viewed'],
      ['quote.accepted', 'b2c_quotes', 'viewed', 'accepted'],
      ['quote.created', 'b2b_quotes', null, 'rejected'],
      ['quote.rejected', 'b2b_quotes', null, 'rejected'],
    ])
  })

  it('bookings: created, confirmed once (deposit, then paid in full is not a new confirmation), cancelled', async () => {
    const { rows } = await db.query<{ id: string }>(`insert into bookings(tenant_id) values ('${A}') returning id`)
    const b = rows[0].id
    for (const s of ['confirmed', 'paid_full', 'in_progress', 'completed', 'cancelled']) {
      await db.exec(`update bookings set status = '${s}' where id = '${b}'`)
    }
    await db.exec(`insert into bookings(tenant_id, status) values ('${A}', 'confirmed')`)
    expect(await types()).toEqual(['booking.created', 'booking.confirmed', 'booking.cancelled', 'booking.created', 'booking.confirmed'])
  })

  it('payments: all three payment tables record a payment once', async () => {
    await db.exec(`insert into payments(tenant_id, status) values ('${A}', 'completed'), ('${A}', 'pending')`)
    const { rows } = await db.query<{ id: string }>(`insert into booking_payments(tenant_id, status) values ('${A}', 'received') returning id`)
    await db.exec(`update booking_payments set status = 'cleared' where id = '${rows[0].id}'`) // received → cleared: same money
    await db.exec(`insert into booking_payments(tenant_id, status) values ('${A}', 'pending')`)
    await db.exec(`insert into invoice_payments(tenant_id) values ('${A}')`)
    expect((await events()).map(e => [e.event_type, e.entity_table])).toEqual([
      ['payment.recorded', 'payments'],
      ['payment.recorded', 'booking_payments'],
      ['payment.recorded', 'invoice_payments'],
    ])
  })

  it('485 messages: in and out on both channels; old mail filed by a sync is not news', async () => {
    await db.exec(`insert into whatsapp_messages(tenant_id, direction) values ('${A}', 'inbound'), ('${A}', 'outbound')`)
    await db.exec(`insert into email_messages(tenant_id, direction, received_at) values ('${A}', 'inbound', now() - interval '2 hours')`)
    await db.exec(`insert into email_messages(tenant_id, direction, received_at) values ('${A}', 'inbound', now() - interval '3 days')`)
    await db.exec(`insert into email_messages(tenant_id, direction, sent_at) values ('${A}', 'outbound', now())`)
    await db.exec(`update whatsapp_messages set status = 'delivered'`) // not a new message
    expect((await events()).map(e => [e.event_type, e.entity_table])).toEqual([
      ['message.received', 'whatsapp_messages'],
      ['message.sent', 'whatsapp_messages'],
      ['message.received', 'email_messages'],
      ['message.sent', 'email_messages'],
    ])
  })

  it('485 service lines: every change; a supplier\'s own answer and a missed deadline are named too', async () => {
    await db.exec(`insert into service_booking_events(tenant_id, actor_kind, from_status, to_status) values
      ('${A}', 'system', null, 'pending'),
      ('${A}', 'operator', 'pending', 'requested'),
      ('${A}', 'supplier', 'requested', 'accepted'),
      ('${A}', 'operator', 'accepted', 'accepted'),
      ('${A}', 'system', 'requested', 'expired')`)
    expect((await events()).map(e => [e.event_type, e.from_status, e.to_status])).toEqual([
      ['service_line.transitioned', null, 'pending'],
      ['service_line.transitioned', 'pending', 'requested'],
      ['service_line.transitioned', 'requested', 'accepted'],
      ['supplier.replied', 'requested', 'accepted'],
      ['service_line.transitioned', 'requested', 'expired'],
      ['supplier.deadline_missed', 'requested', 'expired'],
    ])
  })

  it('485 expenses and supplier documents: one event when made, none on later changes', async () => {
    const { rows } = await db.query<{ id: string }>(`insert into expenses(tenant_id) values ('${A}') returning id`)
    await db.exec(`update expenses set status = 'paid' where id = '${rows[0].id}'`)
    await db.exec(`insert into supplier_documents(tenant_id) values ('${A}')`)
    await db.exec(`update supplier_documents set status = 'confirmed'`)
    expect((await events()).map(e => [e.event_type, e.to_status])).toEqual([['expense.created', 'pending'], ['document.generated', 'draft']])
  })

  it('invoice.paid when an invoice is paid', async () => {
    const { rows } = await db.query<{ id: string }>(`insert into invoices(tenant_id) values ('${A}') returning id`)
    await db.exec(`update invoices set status = 'sent' where id = '${rows[0].id}'`)
    await db.exec(`update invoices set status = 'paid' where id = '${rows[0].id}'`)
    expect(await types()).toEqual(['invoice.paid'])
  })

  it('a company with no subscription writes nothing', async () => {
    await db.exec(`insert into clients(tenant_id) values ('${B}')`)
    await db.exec(`insert into bookings(tenant_id, status) values ('${B}', 'confirmed')`)
    expect(await events()).toEqual([])
  })

  it('app.suppress_events = on writes nothing, for that transaction only', async () => {
    await db.exec(`begin; set local app.suppress_events = 'on';
      insert into clients(tenant_id) values ('${A}');
      insert into bookings(tenant_id, status) values ('${A}', 'confirmed');
      commit;`)
    expect(await events()).toEqual([])
    await db.exec(`insert into clients(tenant_id) values ('${A}')`)
    expect(await types()).toEqual(['lead.created'])
  })

  it('a broken queue never blocks the write it observes', async () => {
    await db.exec(`alter table outbound_event_log rename to outbound_event_log_away`)
    try {
      await db.exec(`insert into clients(tenant_id) values ('${A}')`)
      const { rows } = await db.query<{ n: number }>(`select count(*)::int as n from clients where tenant_id = '${A}'`)
      expect(rows[0].n).toBeGreaterThan(0)
    } finally {
      await db.exec(`alter table outbound_event_log_away rename to outbound_event_log`)
    }
  })

  it('code events go through the same switches', async () => {
    await db.exec(`select events_record_code_event('${A}', 'itinerary.viewed', 'itinerary_shares', gen_random_uuid())`)
    await db.exec(`select events_record_code_event('${B}', 'itinerary.viewed', 'itinerary_shares', gen_random_uuid())`)
    await db.exec(`begin; set local app.suppress_events = 'on';
      select events_record_code_event('${A}', 'itinerary.viewed', 'itinerary_shares', gen_random_uuid()); commit;`)
    expect((await events()).map(e => [e.company_id, e.event_type, e.source])).toEqual([[A, 'itinerary.viewed', 'code']])
  })
})

describe('478 worker functions', () => {
  it('claim → fan out to the same company\'s listening subscriptions only → claim deliveries → finish', async () => {
    // A second company's subscription listening to the same type must never receive A's event.
    await db.exec(`insert into event_subscriptions(tenant_id, url, event_types, secret_ciphertext)
      values ('${B}', 'https://b.test/hook', array['lead.created'], 'y')`)
    await db.exec(`insert into clients(tenant_id) values ('${A}')`)
    await db.exec(`insert into bookings(tenant_id) values ('${A}')`) // booking.created: SUB_A does not listen
    // UPDATE … RETURNING has no order of its own: sort by id, as the queue is.
    const claimed = (await db.query<{ id: number; event_type: string }>(`select * from events_claim_unbuilt(10, 60) order by id`)).rows
    expect(claimed.map(r => r.event_type)).toEqual(['lead.created', 'booking.created'])
    // Leased: a second claim gets nothing.
    expect((await db.query(`select * from events_claim_unbuilt(10, 60)`)).rows).toEqual([])

    const fan = async (id: number) => (await db.query<{ n: number }>(`select events_fan_out(${id}, '{"x":1}'::jsonb, 1) as n`)).rows[0].n
    expect(await fan(claimed[0].id)).toBe(1)
    expect(await fan(claimed[1].id)).toBe(0)
    expect(await fan(claimed[0].id)).toBe(0) // already built

    const due = (await db.query<{ delivery_id: number; subscription_id: string; url: string; payload: unknown }>(`select * from events_claim_deliveries(10, 60)`)).rows
    expect(due.map(d => [d.subscription_id, d.url, d.payload])).toEqual([[SUB_A, 'https://example.test/hook', { x: 1 }]])
    expect((await db.query(`select * from events_claim_deliveries(10, 60)`)).rows).toEqual([]) // leased

    const fail = (await db.query<{ consecutive_failures: number; failing_since: string | null }>(
      `select * from events_finish_delivery(${due[0].delivery_id}, false, 500, 'HTTP 500', 12, now() - interval '1 second', false)`)).rows[0]
    expect(fail.consecutive_failures).toBe(1)
    expect(fail.failing_since).not.toBeNull()
    // Failed and due again → claimable again.
    const again = (await db.query<{ delivery_id: number; attempts: number }>(`select * from events_claim_deliveries(10, 60)`)).rows
    expect(again.map(d => d.attempts)).toEqual([1])
    const ok = (await db.query<{ consecutive_failures: number; failing_since: string | null }>(
      `select * from events_finish_delivery(${again[0].delivery_id}, true, 200, null, 9, null, false)`)).rows[0]
    expect(ok).toEqual({ subscription_id: SUB_A, consecutive_failures: 0, failing_since: null })
    const { rows } = await db.query(`select status, attempts, last_error from event_deliveries where id = ${again[0].delivery_id}`)
    expect(rows).toEqual([{ status: 'delivered', attempts: 2, last_error: null }])
  })

  it('paused subscriptions queue but are not delivered to', async () => {
    await db.exec(`update event_subscriptions set status = 'paused' where id = '${SUB_A}'`)
    try {
      await db.exec(`insert into clients(tenant_id) values ('${A}')`)
      const [e] = (await db.query<{ id: number }>(`select * from events_claim_unbuilt(10, 60)`)).rows
      expect((await db.query<{ n: number }>(`select events_fan_out(${e.id}, '{}'::jsonb, 1) as n`)).rows[0].n).toBe(1)
      expect((await db.query(`select * from events_claim_deliveries(10, 60)`)).rows).toEqual([])
    } finally {
      await db.exec(`update event_subscriptions set status = 'active' where id = '${SUB_A}'`)
    }
  })

  it('a build error sets the row aside for good', async () => {
    await db.exec(`insert into clients(tenant_id) values ('${A}')`)
    const [e] = (await db.query<{ id: number }>(`select * from events_claim_unbuilt(10, 0)`)).rows
    await db.exec(`select events_set_build_error(${e.id}, 'unknown type')`)
    expect((await db.query(`select * from events_claim_unbuilt(10, 0)`)).rows).toEqual([])
  })

  it('prune removes old built events and their deliveries, never unbuilt ones', async () => {
    await db.exec(`insert into clients(tenant_id) values ('${A}'), ('${A}')`)
    const rows = (await db.query<{ id: number }>(`select * from events_claim_unbuilt(10, 60)`)).rows
    await db.exec(`select events_fan_out(${rows[0].id}, '{}'::jsonb, 1)`)
    await db.exec(`update outbound_event_log set occurred_at = now() - interval '40 days'`)
    expect((await db.query<{ n: number }>(`select events_prune(30) as n`)).rows[0].n).toBe(1)
    expect((await db.query(`select id from outbound_event_log`)).rows).toEqual([{ id: rows[1].id }])
    expect((await db.query(`select id from event_deliveries where event_id = ${rows[0].id}`)).rows).toEqual([])
  })

  it('the browser roles can touch none of it', async () => {
    const { rows } = await db.query<{ n: number }>(`
      select count(*)::int as n from information_schema.role_table_grants
       where grantee in ('anon', 'authenticated')
         and table_name in ('event_subscriptions', 'outbound_event_log', 'event_deliveries', 'events_worker_heartbeat')`)
    expect(rows[0].n).toBe(0)
  })
})
