import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// migration 552 on a real Postgres (PGlite): one connection per company, one
// company per number, and nobody but the service role may read a token.

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const NUMBER = '+201000000001'
let db: PGlite

const add = (tenant: string, state: string, n: string, number: string | null = NUMBER, token: string | null = 'enc:v1:x') =>
  db.query('insert into whatsapp_connections(tenant_id, state, waba_id, phone_number_id, number, access_token_sealed) values ($1,$2,$3,$4,$5,$6)',
    [tenant, state, `1${n}`, `2${n}`, number, token])

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    create table tenants (id uuid primary key);
    insert into tenants values ('${A}'), ('${B}');
  `)
  const sql = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/552_whatsapp_connections.sql'), 'utf8')
  await db.exec(sql)
  await db.exec(sql) // safe to re-run
  await add(A, 'active', '1')
})

describe('migration 552', () => {
  it('one connection per company, one company per number and number ID', async () => {
    await expect(add(A, 'active', '5', '+201000000005')).rejects.toThrow(/pkey/)
    await expect(add(B, 'active', '2')).rejects.toThrow(/one_company_per_number"/)
    await expect(add(B, 'active', '1', '+201000000002')).rejects.toThrow(/one_company_per_number_id/)
  })

  it('only an unfinished sign-up may lack a part', async () => {
    await expect(add(B, 'active', '2', '+201000000002', null)).rejects.toThrow(/whole/)
    await expect(add(B, 'needs_attention', '2', null)).rejects.toThrow(/whole/)
    await expect(add(B, 'pending', '2', '0100')).rejects.toThrow(/number_check/)
    await db.query('insert into whatsapp_connections(tenant_id) values ($1)', [B])
    await db.query('delete from whatsapp_connections where tenant_id = $1', [B])
  })

  it('no signed-in or anonymous user can read it; the server can', async () => {
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`)
      await expect(db.query('select * from whatsapp_connections')).rejects.toThrow(/permission denied/)
      await db.exec('reset role')
    }
    await db.exec('set role service_role')
    expect((await db.query('select * from whatsapp_connections')).rows).toHaveLength(1)
    await db.exec('reset role')
  })

  it('goes with its company', async () => {
    await db.query('delete from tenants where id = $1', [A])
    expect((await db.query('select * from whatsapp_connections')).rows).toHaveLength(0)
  })
})
