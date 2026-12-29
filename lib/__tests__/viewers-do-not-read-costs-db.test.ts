import { describe, it, expect, beforeAll } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { migration, people, schemaBefore, type Role } from './_access-db'

// ============================================================================
// Migration 569 on the whole schema: a viewer's own login reads no supplier
// cost, margin or passport. Invented companies, people and numbers.
// ============================================================================

const FILE = '569_viewers_do_not_read_costs.sql'
const POLICY = 'Viewers do not read costs or passports'
const ROLES: Role[] = ['owner', 'admin', 'manager', 'member', 'viewer', 'agent']

let db: PGlite
let p: ReturnType<typeof people>
let A: string, B: string
const at: Record<string, Record<string, string>> = { A: {}, B: {} }
let both: string
let made = 0

/** What a viewer must not read, and one real column of each. */
const SECRETS: Array<[table: string, column: string]> = [
  ['guide_rates', 'base_rate_eur'], ['suppliers', 'bank_details'], ['itineraries', 'supplier_cost'],
  ['itinerary_services', 'total_cost'], ['tenants', 'default_margin_percent'], ['booking_passengers', 'passport_number'],
]

beforeAll(async () => {
  db = await schemaBefore('569')
  p = people(db)
  A = await p.company('Alpha Co'); B = await p.company('Beta Co')
  for (const role of ROLES) { at.A[role] = await p.login(A, role); at.B[role] = await p.login(B, role) }
  // A manager at Alpha who is only a viewer at Beta.
  both = await p.login(A, 'manager')
  await db.query(`insert into tenant_members (tenant_id, user_id, role, status, joined_at) values ($1,$2,'viewer','active',now())`, [B, both])
  // One row per company in each table, with only what the table insists on.
  await db.exec(`SET session_replication_role = replica`)
  for (const t of [A, B]) {
    await db.query('update tenants set default_margin_percent = 31 where id = $1', [t])
    for (const [table, column] of SECRETS) if (table !== 'tenants') await fill(table, column, t)
    await fill('bookings', 'trip_name', t)
    await fill('clients', 'full_name', t)
  }
  await db.exec(`SET session_replication_role = origin`)
}, 180_000)

async function fill(table: string, column: string, tenant: string) {
  const cols = (await db.query<{ n: string; t: string; need: boolean }>(
    `select column_name n, data_type t, (is_nullable = 'NO' and column_default is null) need from information_schema.columns where table_schema = 'public' and table_name = $1 and is_generated = 'NEVER'`, [table])).rows
  const use = cols.filter(c => c.need || c.n === column || c.n === 'tenant_id')
  const value = (c: { n: string; t: string }) => c.n === 'tenant_id' ? tenant
    : /uuid/.test(c.t) ? crypto.randomUUID() : /numeric|int|double/.test(c.t) ? 7
      : /date|time/.test(c.t) ? '2027-01-01' : /bool/.test(c.t) ? true : /json/.test(c.t) ? '{}' : /ARRAY/.test(c.t) ? '{}' : `made-up-${++made}`
  // The made-up words would fail the lists of allowed values; those are not under test.
  const checks = (await db.query<{ c: string }>(`select conname c from pg_constraint where conrelid = ('public.' || $1)::regclass and contype = 'c'`, [table])).rows
  for (const { c } of checks) await db.exec(`ALTER TABLE public.${table} DROP CONSTRAINT "${c}"`)
  await db.query(`insert into ${table} (${use.map(c => c.n).join(',')}) values (${use.map((_, i) => `$${i + 1}`).join(',')})`, use.map(value))
}

const reads = async (who: string, table: string, column: string) => {
  const r = await p.as<{ v: unknown }>(who, `select ${column} v from ${table} where ${column} is not null`)
  if (r.code) throw new Error(`${table}: ${r.code}`)
  return r.rows.length
}

describe('before 569: the problem, with test people', () => {
  it('a viewer reads every cost, margin and passport of their company', async () => {
    for (const [table, column] of SECRETS) expect([table, await reads(at.A.viewer, table, column)]).toEqual([table, 1])
  })
})

describe('after 569', () => {
  let before: Record<string, Record<string, number>>
  const everyone = async () => {
    const out: Record<string, Record<string, number>> = {}
    for (const role of ROLES) {
      out[role] = {}
      for (const [table, column] of SECRETS) out[role][table] = await reads(at.A[role], table, column)
    }
    return out
  }
  beforeAll(async () => {
    before = await everyone()
    await db.exec(migration(FILE))
    await db.exec(migration(FILE)) // applied twice
  })

  it('a viewer reads none of them, in either company', async () => {
    for (const side of ['A', 'B']) for (const [table, column] of SECRETS) {
      expect([table, await reads(at[side].viewer, table, column)]).toEqual([table, 0])
    }
  })
  it('every other role, AI agents included, reads exactly what it read before', async () => {
    const after = await everyone()
    for (const role of ROLES.filter(r => r !== 'viewer')) {
      expect([role, after[role]]).toEqual([role, before[role]])
      expect(Object.values(after[role]).some(n => n > 0)).toBe(true)
    }
  })
  it('nobody reads another company', async () => {
    for (const role of ROLES) for (const [table] of SECRETS) {
      const key = table === 'tenants' ? 'id' : 'tenant_id'
      expect((await p.as(at.A[role], `select 1 from ${table} where ${key} = $1`, [B])).rows).toEqual([])
    }
  })
  it('a viewer still reads bookings and clients', async () => {
    expect(await reads(at.A.viewer, 'bookings', 'trip_name')).toBe(1)
    expect(await reads(at.A.viewer, 'clients', 'full_name')).toBe(1)
  })
  it('the role in the current company counts: manager here, viewer there', async () => {
    const choose = (t: string) => db.query('update user_profiles set active_tenant_id = $1 where id = $2', [t, both])
    await choose(A); expect(await reads(both, 'guide_rates', 'base_rate_eur')).toBe(1)
    await choose(B); expect(await reads(both, 'guide_rates', 'base_rate_eur')).toBe(0)
  })
  it('a viewer cannot get the answer by adding up, updating or deleting', async () => {
    expect((await p.as<{ s: unknown }>(at.A.viewer, 'select sum(base_rate_eur) s from guide_rates')).rows[0].s).toBeNull()
    expect((await p.as(at.A.viewer, 'update guide_rates set base_rate_eur = 1 returning *')).count).toBe(0)
    expect((await p.as(at.A.viewer, 'delete from guide_rates returning *')).count).toBe(0)
  })
  it('the server still reads everything', async () => {
    await db.exec('SET ROLE service_role')
    const n = (await db.query('select 1 from guide_rates')).rows.length
    await db.exec('RESET ROLE')
    expect(n).toBe(2)
  })

  it('no table with a cost, margin or passport column is left open', async () => {
    // Reviewed: what these hold is the customer's own price, or no figure at all.
    const FINE: Record<string, string> = {
      bookings: 'base_total_cost is the price the client agreed, before extras',
      clients: 'passport_type is EU or non-EU; the commission is the client agent’s own',
      user_preferences: 'each person’s own row',
    }
    const open = (await db.query<{ t: string; c: string }>(`
      select c.table_name t, string_agg(c.column_name, ',') c from information_schema.columns c
      join pg_class k on k.relname = c.table_name and k.relnamespace = 'public'::regnamespace and k.relkind = 'r'
      where c.table_schema = 'public'
        and c.column_name ~ '(cost|margin|markup|passport|supplier_price|net_rate|(daily|hourly|day|base)_rate|bank_details|commission_(rate|amount))'
        and exists (select 1 from pg_policies y where y.schemaname = 'public' and y.tablename = c.table_name and y.permissive = 'PERMISSIVE' and y.cmd in ('SELECT', 'ALL') and not y.roles = '{service_role}')
        and not exists (select 1 from pg_policies y where y.schemaname = 'public' and y.tablename = c.table_name and y.policyname = '${POLICY}')
      group by 1 order by 1`)).rows
    expect(open.filter(r => !(r.t in FINE))).toEqual([])
  })
  it('the way back restores what a viewer read', async () => {
    const undo = migration(FILE).split('-- UNDO')[1].split('-- =====')[0].split('\n').slice(1).map(l => l.replace(/^--/, '')).join('\n')
    await db.exec('BEGIN'); await db.exec(undo)
    expect(await reads(at.A.viewer, 'guide_rates', 'base_rate_eur')).toBe(1)
    await db.exec('ROLLBACK')
    expect(await reads(at.A.viewer, 'guide_rates', 'base_rate_eur')).toBe(0)
  })
})
