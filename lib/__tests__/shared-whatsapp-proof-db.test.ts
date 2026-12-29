import { describe, it, expect, beforeAll } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { migration, people, schemaBefore } from './_access-db'

// ============================================================================
// Migration 567 on the whole schema: nothing a login does, on the screen or
// straight in the database, changes who a message on the shared number goes to.
// ============================================================================

const PHONE = '+201005550101'
const SHARED = '+15005550006'
let db: PGlite
let p: ReturnType<typeof people>
let A: string, B: string, adminA: string, memberA: string

beforeAll(async () => {
  db = await schemaBefore('567')
  p = people(db)
  A = await p.company('Alpha Co'); B = await p.company('Beta Co')
  adminA = await p.login(A, 'admin'); memberA = await p.login(A, 'member')
}, 180_000)

const flag = async (id: string) => (await p.one<{ v: boolean }>('select whatsapp_shared_number as v from tenants where id = $1', [id])).v

describe('before 567', () => {
  it('a login can create a conversation for any phone: why it is no proof', async () => {
    expect((await p.as(memberA, 'insert into whatsapp_conversations (tenant_id, phone_number) values ($1,$2)', [A, PHONE])).code).toBeNull()
  })
  it('and a company admin could put the company on the shared number', async () => {
    await p.as(adminA, 'update tenants set whatsapp_shared_number = true where id = $1', [A])
    expect(await flag(A)).toBe(true)
    await db.query('update tenants set whatsapp_shared_number = false where id = $1', [A])
  })
})

describe('after 567', () => {
  beforeAll(async () => {
    await db.exec(migration('567_shared_whatsapp_proof.sql'))
    await db.exec(migration('567_shared_whatsapp_proof.sql')) // applied twice
  })

  it('a company admin cannot switch the shared number on, nor set a number', async () => {
    expect((await p.as(adminA, 'update tenants set whatsapp_shared_number = true where id = $1', [A])).code).toBe('42501')
    expect((await p.as(adminA, 'update tenants set whatsapp_number = $2 where id = $1', [A, SHARED])).code).toBe('42501')
    expect(await flag(A)).toBe(false)
  })
  it('the rest of the company settings still save', async () => {
    expect(await p.as(adminA, `update tenants set tagline = 'Hello' where id = $1`, [A])).toMatchObject({ code: null, count: 1 })
  })
  it('the server still can', async () => {
    await db.query('update tenants set whatsapp_shared_number = true where id = $1', [B])
    expect(await flag(B)).toBe(true)
  })
  it('no login writes, changes or removes a send record', async () => {
    await db.query(`insert into whatsapp_outbound (tenant_id, message_sid, to_number, from_number, status) values ($1,'SM-b',$2,$3,'delivered')`, [B, PHONE, SHARED])
    for (const who of [adminA, memberA, null]) {
      expect((await p.as(who, `insert into whatsapp_outbound (tenant_id, message_sid, to_number, from_number, status) values ($1,'SM-x',$2,$3,'delivered')`, [A, PHONE, SHARED])).code).toBe('42501')
      expect((await p.as(who, 'update whatsapp_outbound set tenant_id = $1', [A])).code).toBe('42501')
      expect((await p.as(who, 'delete from whatsapp_outbound')).code).toBe('42501')
      expect((await p.as(who, 'truncate whatsapp_outbound')).code).toBe('42501')
    }
    expect((await db.query('select tenant_id from whatsapp_outbound')).rows).toEqual([{ tenant_id: B }])
  })
  it('company A does not see company B’s sends', async () => {
    expect((await p.as(adminA, 'select id from whatsapp_outbound')).rows).toHaveLength(0)
  })
  it('no login reads, writes or assigns a held message', async () => {
    await db.query(`insert into whatsapp_held_messages (message_sid, from_number, reason) values ('SM-h', $1, 'no_company')`, [PHONE])
    for (const q of [
      'select * from whatsapp_held_messages',
      `insert into whatsapp_held_messages (message_sid, from_number, reason) values ('SM-y', '${PHONE}', 'no_company')`,
      `update whatsapp_held_messages set assigned_tenant_id = '${A}', assigned_at = now(), assigned_by = '${adminA}'`,
      'delete from whatsapp_held_messages',
      'select * from whatsapp_old_numbers',
      `insert into whatsapp_old_numbers (number, tenant_id) values ('${SHARED}', '${A}')`,
    ]) expect((await p.as(adminA, q)).code, q).toBe('42501')
  })
})
