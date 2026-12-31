import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { linkLogin, peopleWithoutLogin, switchOnOwnRecord } from '@/lib/team/login-link'
import { assignOnReply } from '@/lib/inbox/who-replied'
import { fakeDb } from './fake-inbox-db'

// Made-up people: Rana's record was typed in with another email, Omar's login
// sits on a record that was switched off while his real one has no login.
const tables = () => ({
  team_members: [
    { id: 'rana', tenant_id: 't1', name: 'Rana', email: 'rana@office.test', user_id: null, is_active: true },
    { id: 'omar-old', tenant_id: 't1', name: 'omar', email: 'omar@x.test', user_id: 'uo', is_active: false },
    { id: 'omar', tenant_id: 't1', name: 'Omar Said', email: null, user_id: null, is_active: true },
    { id: 'mona', tenant_id: 't1', name: 'Mona', email: 'mona@x.test', user_id: 'um', is_active: true },
    { id: 'other', tenant_id: 't2', name: 'Elsewhere', email: null, user_id: null, is_active: true },
  ] as Array<Record<string, unknown>>,
  user_profiles: [
    { id: 'ur', full_name: 'Rana', email: 'rana@home.test' },
    { id: 'uo', full_name: 'omar', email: 'omar@x.test' },
    { id: 'un', full_name: 'New Person', email: 'new@x.test' },
  ],
  whatsapp_conversations: [{ id: 'c1', tenant_id: 't1', assigned_team_member_id: null }],
})
const row = (db: ReturnType<typeof fakeDb>, id: string) => db.tables.team_members.find(m => m.id === id)
const reply = (db: ReturnType<typeof fakeDb>, userId: string) => assignOnReply(db, { tenantId: 't1', userId, channel: 'whatsapp', conversationId: 'c1' })

describe('a login that is nobody on the team', () => {
  it('assigns nothing until it is linked, then its next answer does', async () => {
    const db = fakeDb(tables())
    expect(await reply(db, 'ur')).toBeNull()
    expect(await linkLogin(db, { tenantId: 't1', userId: 'ur', role: 'owner', memberId: 'rana' })).toEqual({ person: { id: 'rana', name: 'Rana' } })
    expect(await reply(db, 'ur')).toMatchObject({ id: 'rana' })
  })

  it('leaves the switched-off record for the one in use', async () => {
    const db = fakeDb(tables())
    await linkLogin(db, { tenantId: 't1', userId: 'uo', role: 'admin', memberId: 'omar' })
    expect(row(db, 'omar').user_id).toBe('uo')
    expect(row(db, 'omar-old').user_id).toBeNull()
    expect(row(db, 'omar-old').is_active).toBe(false)
  })

  it('never takes somebody else’s record, or another company’s, and keeps the old link then', async () => {
    const db = fakeDb(tables())
    for (const memberId of ['mona', 'other']) {
      expect(await linkLogin(db, { tenantId: 't1', userId: 'uo', role: 'admin', memberId })).toHaveProperty('error')
    }
    expect(row(db, 'mona').user_id).toBe('um')
    expect(row(db, 'other').user_id).toBeNull()
    expect(row(db, 'omar-old').user_id).toBe('uo')
  })

  it('adds a person who is not on the list, and only once', async () => {
    const db = fakeDb(tables())
    const first = await linkLogin(db, { tenantId: 't1', userId: 'un', role: 'admin', memberId: null })
    expect(first).toMatchObject({ person: { name: 'New Person' } })
    expect(await linkLogin(db, { tenantId: 't1', userId: 'un', role: 'admin', memberId: null })).toMatchObject({ person: { id: (first as { person: { id: string } }).person.id } })
    expect(db.tables.team_members.filter(m => m.user_id === 'un')).toMatchObject([{ role: 'manager', email: 'new@x.test' }])
  })

  it('offers only this company’s people in use with no login', async () => {
    expect((await peopleWithoutLogin(fakeDb(tables()), 't1')).map(p => p.id).sort()).toEqual(['omar', 'rana'])
  })
})

describe('a person invited back', () => {
  it('gets their own record switched on again', async () => {
    const db = fakeDb(tables())
    await switchOnOwnRecord(db, 't1', 'uo')
    expect(row(db, 'omar-old').is_active).toBe(true)
    expect(await reply(db, 'uo')).toMatchObject({ id: 'omar-old' })
  })
  it('on joining, not on opening an old link again', () => {
    const route = readFileSync('app/api/invitations/accept/route.ts', 'utf8')
    expect(route).toMatch(/if \(!memberError && userId\) await switchOnOwnRecord\(/)
  })
})

describe('who may say who they are', () => {
  it('only the people who run the team list', () => {
    const route = readFileSync('app/api/team-members/me/route.ts', 'utf8')
    const post = route.slice(route.indexOf('export async function POST'))
    expect(post.indexOf("roleDenied(auth.role, 'manage')")).toBeGreaterThan(-1)
    expect(post.indexOf("roleDenied(auth.role, 'manage')")).toBeLessThan(post.indexOf('linkLogin('))
  })
})
