import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// migration 554 on a real Postgres (PGlite): the switch and the last step of
// connecting belong to the server, and the number and the connection change
// together or not at all.

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
let db: PGlite
const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const activate = (tenant: string, id: string) => db.query('select activate_whatsapp_connection($1, $2)', [tenant, id])
const state = async (tenant: string) =>
  (await db.query<{ state: string; whatsapp_number: string | null }>('select c.state, t.whatsapp_number from tenants t join whatsapp_connections c on c.tenant_id = t.id where t.id = $1', [tenant])).rows[0]

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create table tenants (id uuid primary key, whatsapp_number text unique);
    grant all on tenants to service_role;
    insert into tenants values ('${A}', null), ('${B}', '+201000000009');
  `)
  await db.exec(read('552_whatsapp_connections.sql'))
  await db.exec(read('554_whatsapp_connect_button.sql'))
  await db.exec(read('554_whatsapp_connect_button.sql')) // safe to re-run
  await db.exec(`insert into whatsapp_connections(tenant_id, waba_id, phone_number_id, number, access_token_sealed, problem) values
    ('${A}', '11', '21', '+201000000001', 'enc:v1:x', 'stopped'), ('${B}', '12', '22', '+201000000002', 'enc:v1:y', null)`)
})

describe('migration 554', () => {
  it('a signed-in user can neither switch a company on nor activate a connection', async () => {
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`)
      await expect(db.query('select * from whatsapp_connect_access')).rejects.toThrow(/permission denied/)
      await expect(db.query('insert into whatsapp_connect_access(tenant_id) values ($1)', [A])).rejects.toThrow(/permission denied/)
      await expect(activate(A, '21')).rejects.toThrow(/permission denied/)
      await db.exec('reset role')
    }
  })

  it('refuses a connection that was replaced meanwhile', async () => {
    await expect(activate(A, '99')).rejects.toThrow(/whatsapp_connection_changed/)
    expect(await state(A)).toEqual({ state: 'pending', whatsapp_number: null })
  })

  it('never replaces another number the company has, and then changes nothing', async () => {
    await expect(activate(B, '22')).rejects.toThrow(/whatsapp_other_number/)
    expect(await state(B)).toEqual({ state: 'pending', whatsapp_number: '+201000000009' })
  })

  it('the server activates the connection and the number together, and may repeat it', async () => {
    await db.exec('set role service_role')
    await activate(A, '21')
    await activate(A, '21')
    await db.exec('reset role')
    expect(await state(A)).toEqual({ state: 'active', whatsapp_number: '+201000000001' })
    expect((await db.query<{ problem: string | null }>('select problem from whatsapp_connections where tenant_id = $1', [A])).rows[0].problem).toBeNull()
  })
})
