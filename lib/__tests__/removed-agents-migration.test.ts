import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// ============================================================================
// Migration 483 on a real Postgres (PGlite): an agent can be marked removed
// (with a removal time, and only then); agents removed before 483 come back,
// as "Removed agent", for the activity they left; and pruning drops a removed
// agent once it is older than the activity it could show.
// ============================================================================

const sql483 = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/483_removed_agents_kept.sql'), 'utf8')
const T = '00000000-0000-4000-8000-00000000000a'
const LIVE = '00000000-0000-4000-8000-0000000000a1'
const GONE = '00000000-0000-4000-8000-0000000000a2'
const TOKEN = '00000000-0000-4000-8000-0000000000b1'

let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  // 479's tables as they are before 483 (only what 483 touches).
  await db.exec(`
    create table agents (
      id uuid primary key, tenant_id uuid not null, name text not null, description text, preset text,
      status text not null default 'active' check (status in ('active', 'suspended')),
      created_by uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
    create table agent_tokens (id uuid primary key, agent_id uuid not null references agents(id) on delete cascade);
    create table agent_activity (id bigserial primary key, tenant_id uuid not null, agent_id uuid not null, token_id uuid not null,
      method text not null, route text not null, status integer not null, at timestamptz not null default clock_timestamp());
    create table agent_idempotency (token_id uuid, key text, created_at timestamptz not null default now());

    insert into agents (id, tenant_id, name) values ('${LIVE}', '${T}', 'CX agent');
    insert into agent_tokens values ('${TOKEN}', '${LIVE}');
    -- An agent deleted before 483: only its activity is left.
    insert into agent_activity (tenant_id, agent_id, token_id, method, route, status, at) values
      ('${T}', '${GONE}', '${TOKEN}', 'GET', '/api/v1/leads', 200, now() - interval '3 days'),
      ('${T}', '${GONE}', '${TOKEN}', 'POST', '/api/v1/leads', 201, now() - interval '2 days'),
      ('${T}', '${LIVE}', '${TOKEN}', 'GET', '/api/v1/me', 200, now());
  `)
  await db.exec(sql483)
})

describe('483 — a removed agent stays listed with its activity', () => {
  it('lists an agent removed before 483 again, for the activity it left', async () => {
    const r = await db.query<{ name: string; status: string; tenant_id: string; days: number }>(
      `select name, status, tenant_id, round(extract(epoch from now() - removed_at) / 86400)::int as days from agents where id = $1`, [GONE])
    expect(r.rows[0]).toEqual({ name: 'Removed agent', status: 'removed', tenant_id: T, days: 2 })
  })

  it('leaves current agents as they were', async () => {
    const r = await db.query<{ status: string; removed_at: string | null }>('select status, removed_at from agents where id = $1', [LIVE])
    expect(r.rows[0]).toEqual({ status: 'active', removed_at: null })
  })

  it("'removed' needs a removal time, and only a removed agent has one", async () => {
    await expect(db.query(`update agents set status = 'removed' where id = $1`, [LIVE])).rejects.toThrow()
    await expect(db.query(`update agents set removed_at = now() where id = $1`, [LIVE])).rejects.toThrow()
    await expect(db.query(`update agents set status = 'gone' where id = $1`, [LIVE])).rejects.toThrow()
  })

  it('pruning drops a removed agent only once it is older than the activity kept', async () => {
    await db.query(`update agents set status = 'removed', removed_at = now() - interval '91 days' where id = $1`, [LIVE])
    await db.query(`select agent_prune_activity(90)`)
    const left = await db.query<{ id: string }>('select id from agents order by id')
    expect(left.rows.map(r => r.id)).toEqual([GONE])
    // its tokens go with it
    expect((await db.query('select 1 from agent_tokens')).rows).toHaveLength(0)
  })
})
