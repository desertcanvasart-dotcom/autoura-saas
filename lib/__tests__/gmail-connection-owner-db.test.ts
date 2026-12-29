import { describe, it, expect, beforeAll, beforeEach } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { migration, people, schemaBefore } from './_access-db'

// ============================================================================
// Migration 568 on the whole schema: a Gmail connection belongs to the person
// who made it. Invented people; the tokens are the words "secret-…".
// ============================================================================

let db: PGlite
let p: ReturnType<typeof people>
let A: string, B: string, sara: string, omar: string, boss: string, bella: string

beforeAll(async () => {
  db = await schemaBefore('568')
  p = people(db)
  A = await p.company('Alpha Co'); B = await p.company('Beta Co')
  sara = await p.login(A, 'member'); omar = await p.login(A, 'member'); boss = await p.login(A, 'owner')
  bella = await p.login(B, 'owner')
}, 180_000)

beforeEach(async () => {
  await db.query('delete from gmail_tokens')
  for (const [user, tenant, name] of [[sara, A, 'sara'], [omar, A, 'omar'], [bella, B, 'bella']]) {
    await db.query('insert into gmail_tokens (user_id, tenant_id, email, access_token, refresh_token) values ($1,$2,$3,$4,$5)', [user, tenant, `${name}@example.test`, `secret-${name}`, `secret-${name}-r`])
  }
})

const owners = async () => Object.fromEntries((await db.query<{ email: string; user_id: string }>('select email, user_id from gmail_tokens')).rows.map(r => [r.email.split('@')[0], r.user_id]))
const forged = `insert into gmail_tokens (user_id, tenant_id, email, access_token, refresh_token) values ($1,$2,'forged@example.test','x','y')`

describe('before 568: the problem, with test people', () => {
  it('Omar can list, take over and delete Sara’s connection, and forge one for the owner', async () => {
    expect((await p.as(omar, `select email from gmail_tokens where user_id = $1`, [sara])).rows).toHaveLength(1)
    expect((await p.as(omar, 'update gmail_tokens set user_id = $1 where user_id = $2', [omar, omar])).code).toBeNull()
    // Moved to somebody with no connection of their own: the ownership changes.
    expect(await p.as(omar, 'update gmail_tokens set user_id = $1 where user_id = $2', [boss, sara])).toMatchObject({ code: null, count: 1 })
    expect((await owners()).sara).toBe(boss)
    expect(await p.as(omar, 'delete from gmail_tokens where user_id = $1', [boss])).toMatchObject({ code: null, count: 1 })
    expect((await p.as(omar, forged, [boss, A])).code).toBeNull()
  })
})

describe('after 568', () => {
  beforeAll(async () => {
    await db.exec(migration('568_gmail_connection_is_personal.sql'))
    await db.exec(migration('568_gmail_connection_is_personal.sql')) // applied twice
  })

  it('each person sees their own connection only, the owner of the company included', async () => {
    expect((await p.as(omar, 'select email from gmail_tokens')).rows).toEqual([{ email: 'omar@example.test' }])
    expect((await p.as(boss, 'select email from gmail_tokens')).rows).toEqual([])
    expect((await p.as(bella, 'select email from gmail_tokens')).rows).toEqual([{ email: 'bella@example.test' }])
    expect((await p.as(null, 'select email from gmail_tokens')).rows).toEqual([])
  })
  it('nobody changes one, their own included: ownership cannot be reassigned', async () => {
    const before = await owners()
    for (const who of [omar, sara, boss, bella, null]) {
      for (const [q, args] of [
        ['update gmail_tokens set user_id = $1', [boss]],
        ['update gmail_tokens set tenant_id = $1', [B]],
        [`update gmail_tokens set email = 'x@example.test', refresh_token = $1`, ['mine']],
        [forged, [boss, A]],
        [`${forged} on conflict (user_id, tenant_id) do update set refresh_token = excluded.refresh_token`, [sara, A]],
        ['truncate gmail_tokens', []],
      ] as Array<[string, unknown[]]>) expect((await p.as(who, q, args)).code, q).toBe('42501')
    }
    expect(await owners()).toEqual(before)
  })
  it('a person removes their own, and nobody else’s', async () => {
    expect((await p.as(omar, 'delete from gmail_tokens')).count).toBe(1)
    expect(Object.keys(await owners()).sort()).toEqual(['bella', 'sara'])
    expect((await p.as(omar, 'delete from gmail_tokens where user_id = $1', [sara])).count).toBe(0)
  })
  it('nobody reads a token', async () => {
    expect((await p.as(sara, 'select refresh_token from gmail_tokens')).code).toBe('42501')
  })
  it('the server still connects, refreshes and lists the company’s mailboxes for the sync', async () => {
    await db.exec('SET ROLE service_role')
    try {
      await db.query(`insert into gmail_tokens (user_id, tenant_id, email, access_token, refresh_token) values ($1,$2,'boss@example.test','a','r')
        on conflict (user_id, tenant_id) do update set access_token = excluded.access_token`, [boss, A])
      const refreshed = await db.query(`update gmail_tokens set access_token = 'new', token_expiry = now() where user_id = $1 and tenant_id = $2`, [sara, A])
      expect(refreshed.affectedRows).toBe(1)
      expect((await db.query('select user_id from gmail_tokens where tenant_id = $1', [A])).rows).toHaveLength(3)
    } finally { await db.exec('RESET ROLE') }
  })
})

describe('the app writes a connection only with the server’s key', () => {
  it('no page or component writes to gmail_tokens', () => {
    const files = execSync("grep -rl gmail_tokens app components --include='*.tsx' || true").toString().trim().split('\n').filter(Boolean)
    for (const f of files) expect(readFileSync(f, 'utf8').replace(/\s+/g, ''), f).not.toMatch(/from\('gmail_tokens'\)\.(insert|update|upsert|delete)/)
  })
})
