import { describe, it, expect, beforeAll } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'

// migration 561 on a real Postgres (PGlite), after 552, 554 and the old-number
// part of 558: the connection and the number go together or not at all.

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
let db: PGlite
const read = (f: string) => fs.readFileSync(path.join(process.cwd(), 'supabase/migrations', f), 'utf8')
const off = (tenant: string, id: string) => db.query('select disconnect_whatsapp_connection($1, $2)', [tenant, id])
const tenants = async () => (await db.query('select id, whatsapp_number, whatsapp_shared_number from tenants order by id')).rows
const left = async () => (await db.query<{ tenant_id: string }>('select tenant_id from whatsapp_connections order by tenant_id')).rows.map(r => r.tenant_id)

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create table tenants (id uuid primary key, whatsapp_number text unique, whatsapp_shared_number boolean not null default false);
    grant all on tenants to service_role;
    insert into tenants values ('${A}', '+201000000001', true), ('${B}', '+201000000002', false);
  `)
  await db.exec(read('552_whatsapp_connections.sql'))
  const old = read('558_whatsapp_old_number_and_hidden.sql')
  await db.exec(old.slice(old.indexOf('CREATE TABLE IF NOT EXISTS public.whatsapp_old_numbers'), old.lastIndexOf('COMMIT;')))
  await db.exec(read('561_whatsapp_disconnect.sql'))
  await db.exec(read('561_whatsapp_disconnect.sql')) // safe to re-run
  await db.exec(`insert into whatsapp_connections(tenant_id, state, waba_id, phone_number_id, number, access_token_sealed, pin_sealed) values
    ('${A}', 'active', '11', '21', '+201000000001', 'enc:v1:x', 'enc:v1:pin'), ('${B}', 'pending', '12', '22', '+201000000002', 'enc:v1:y', null)`)
})

describe('migration 561', () => {
  it('nobody but the server may disconnect', async () => {
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`)
      await expect(off(A, '21')).rejects.toThrow(/permission denied/)
      await db.exec('reset role')
    }
  })

  it('refuses another number ID, another company, and an unfinished sign-up, and changes nothing', async () => {
    const before = await tenants()
    for (const [t, id] of [[A, '99'], [B, '21'], [B, '22']]) await expect(off(t, id)).rejects.toThrow(/whatsapp_connection_changed/)
    expect(await tenants()).toEqual(before)
    expect(await left()).toEqual([A, B])
  })

  it('deletes the connection, leaves no number, not the shared one either, and keeps the PIN with the old number', async () => {
    await db.exec('set role service_role')
    await off(A, '21')
    await db.exec('reset role')
    expect(await left()).toEqual([B])
    expect(await tenants()).toEqual([
      { id: A, whatsapp_number: null, whatsapp_shared_number: false },
      { id: B, whatsapp_number: '+201000000002', whatsapp_shared_number: false },
    ])
    expect((await db.query('select number, tenant_id, pin_sealed from whatsapp_old_numbers')).rows).toEqual([{ number: '+201000000001', tenant_id: A, pin_sealed: 'enc:v1:pin' }])
  })
})
