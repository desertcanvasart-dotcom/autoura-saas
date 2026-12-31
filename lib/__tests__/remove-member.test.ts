import { describe, it, expect } from 'vitest'
import fs from 'fs'
import { removeMember } from '@/lib/members/remove-member'

// lib/members/remove-member.ts — Settings › Team "Remove from company".

type Row = Record<string, unknown>

/** A tiny in-memory stand-in for the Supabase query builder. */
function fakeDb(tables: Record<string, Row[]>) {
  const from = (table: string) => {
    const filters: Array<(r: Row) => boolean> = []
    let op: 'select' | 'update' | 'delete' = 'select'
    let patch: Row = {}
    let returning = false
    const rows = () => (tables[table] ??= []).filter(r => filters.every(f => f(r)))
    const run = () => {
      const hit = rows()
      if (op === 'update') hit.forEach(r => Object.assign(r, patch))
      if (op === 'delete') tables[table] = tables[table].filter(r => !hit.includes(r))
      return { data: op === 'select' || returning ? hit.map(r => ({ ...r })) : null, error: null }
    }
    const q: Record<string, unknown> = {
      select: () => { if (op !== 'select') returning = true; return q },
      update: (p: Row) => { op = 'update'; patch = p; return q },
      delete: () => { op = 'delete'; return q },
      eq: (c: string, v: unknown) => { filters.push(r => r[c] === v); return q },
      in: (c: string, vs: unknown[]) => { filters.push(r => vs.includes(r[c])); return q },
      maybeSingle: async () => { const r = run(); return { data: r.data?.[0] ?? null, error: null } },
      then: (res: (v: unknown) => unknown) => Promise.resolve(run()).then(res),
    }
    return q
  }
  return { from, tables }
}

const T = 'tenant-1'
const base = () => ({
  tenant_members: [
    { id: 'm-owner', tenant_id: T, user_id: 'u-owner', role: 'owner', status: 'active' },
    { id: 'm-admin', tenant_id: T, user_id: 'u-admin', role: 'admin', status: 'active' },
    { id: 'm-staff', tenant_id: T, user_id: 'u-staff', role: 'member', status: 'active' },
    { id: 'm-other', tenant_id: 'tenant-2', user_id: 'u-staff', role: 'admin', status: 'active' },
  ],
  team_members: [{ id: 'tm-staff', tenant_id: T, user_id: 'u-staff', is_active: true }],
  seats: [{ id: 's1', tenant_id: T, holder_member_id: 'tm-staff' }, { id: 's2', tenant_id: T, holder_member_id: null }],
  tasks: [
    { id: 't-open', tenant_id: T, assigned_to: 'tm-staff', status: 'todo' },
    { id: 't-doing', tenant_id: T, assigned_to: 'tm-staff', status: 'in_progress' },
    { id: 't-done', tenant_id: T, assigned_to: 'tm-staff', status: 'done' },
  ],
})

const revoked: string[] = []
const run = (db: ReturnType<typeof fakeDb>, callerId: string, callerRole: string, targetUserId: string) =>
  removeMember({ db, admin: db, tenantId: T, callerId, callerRole, targetUserId, revokeMailbox: async (u, t) => { revoked.push(`${u}@${t}`); return { error: null } } })

describe('removeMember', () => {
  it('takes the person out of this company only, and tidies what hung off them', async () => {
    const db = fakeDb(base())
    const r = await run(db, 'u-admin', 'admin', 'u-staff')
    expect(r).toEqual({ ok: true, role: 'member', seatsVacated: 1, tasksUnassigned: 2, mailboxError: null })
    expect(db.tables.tenant_members.map(m => m.id)).toEqual(['m-owner', 'm-admin', 'm-other'])
    expect(db.tables.team_members[0].is_active).toBe(false)
    expect(db.tables.seats.find(s => s.id === 's1')?.holder_member_id).toBeNull()
    expect(db.tables.tasks.map(t => [t.id, t.assigned_to])).toEqual([['t-open', null], ['t-doing', null], ['t-done', 'tm-staff']])
    expect(revoked).toContain(`u-staff@${T}`)
  })

  it('refuses: yourself, a non-admin caller, an owner by an admin, someone not here', async () => {
    expect(await run(fakeDb(base()), 'u-admin', 'admin', 'u-admin')).toMatchObject({ ok: false, error: /remove yourself/ })
    expect(await run(fakeDb(base()), 'u-staff', 'manager', 'u-admin')).toMatchObject({ ok: false, status: 403 })
    expect(await run(fakeDb(base()), 'u-admin', 'admin', 'u-owner')).toMatchObject({ ok: false, error: /only an owner can remove an owner/i })
    expect(await run(fakeDb(base()), 'u-admin', 'admin', 'u-nobody')).toMatchObject({ ok: false, status: 404 })
  })

  it('never removes the last active owner or admin', async () => {
    const t = base()
    t.tenant_members = t.tenant_members.filter(m => m.id !== 'm-admin')
    t.tenant_members.push({ id: 'm-owner2', tenant_id: T, user_id: 'u-owner2', role: 'owner', status: 'deactivated' })
    expect(await run(fakeDb(t), 'u-owner2', 'owner', 'u-owner')).toMatchObject({ ok: false, status: 409 })
  })
})

describe('wiring', () => {
  it('Team settings removes through DELETE /api/profiles/[id]; both routes share the step', () => {
    const page = fs.readFileSync('app/settings/team/page.tsx', 'utf8')
    expect(page).toContain("fetch(`/api/profiles/${member.id}`, { method: 'DELETE' })")
    expect(page).toContain("title={t('Remove from company')}")
    for (const f of ['app/api/profiles/[id]/route.ts', 'app/api/admin/tenant/members/[id]/route.ts']) {
      expect(fs.readFileSync(f, 'utf8'), f).toContain("import('@/lib/members/remove-member')")
    }
  })
})

describe('the owner row', () => {
  it('reads Owner, not the first role in the list', () => {
    const page = fs.readFileSync('app/settings/team/page.tsx', 'utf8')
    expect(page).toContain("member.role === 'owner' ? (")
    expect(page).toMatch(/<Crown className="w-3\.5 h-3\.5" \/> \{t\('Owner'\)\}/)
  })
})
