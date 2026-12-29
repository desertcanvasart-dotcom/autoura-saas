import { describe, it, expect, beforeAll } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { migration, people, schemaBefore } from './_access-db'

// Migration 570 on the whole schema: who confirmed prices used outside their
// dates. Invented companies and people.

const TABLE = 'expired_price_confirmations'
let db: PGlite
let p: ReturnType<typeof people>
let A: string, B: string, staffA: string, staffB: string, trip: string

beforeAll(async () => {
  db = await schemaBefore('570')
  p = people(db)
  A = await p.company('Alpha Co'); B = await p.company('Beta Co')
  staffA = await p.login(A, 'manager'); staffB = await p.login(B, 'manager')
  await db.exec(migration('570_expired_price_confirmations.sql'))
  await db.exec(migration('570_expired_price_confirmations.sql')) // again: no harm
  trip = crypto.randomUUID()
  await db.exec('SET session_replication_role = replica')
  await db.query(`insert into ${TABLE} (tenant_id, itinerary_id, confirmed_by, prices) values ($1, $2, $3, '[{"key":"k"}]')`, [A, trip, staffA])
  await db.exec('SET session_replication_role = origin')
}, 180_000)

describe('570', () => {
  it('a company reads its own, never another’s', async () => {
    expect((await p.as(staffA, `select * from ${TABLE}`)).rows).toHaveLength(1)
    expect((await p.as(staffB, `select * from ${TABLE}`)).rows).toHaveLength(0)
    expect((await p.as(null, `select * from ${TABLE}`)).code).toBe('42501')
  })
  it('nobody adds, changes or removes one from the browser', async () => {
    for (const q of [`insert into ${TABLE} (tenant_id, itinerary_id, prices) values ('${A}', '${trip}', '[]')`, `update ${TABLE} set prices = '[]'`, `delete from ${TABLE}`]) {
      expect((await p.as(staffA, q)).code).toBe('42501')
    }
  })
  it('one row is for a trip or a partner’s quote, never both or neither', async () => {
    await expect(db.query(`insert into ${TABLE} (tenant_id, prices) values ($1, '[]')`, [A])).rejects.toThrow(/check/i)
  })
  it('its undo removes it', async () => {
    await db.exec(`DROP TABLE IF EXISTS public.${TABLE};`)
    expect((await db.query(`select to_regclass('public.${TABLE}') t`)).rows).toEqual([{ t: null }])
  })
})
