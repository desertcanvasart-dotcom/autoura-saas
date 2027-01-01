// ============================================
// Which person on the team list a login is
// ============================================
// A chat is assigned to a person on the team list (team_members), and a reply
// comes from a login. When the two are not linked, answering a chat assigned
// it to nobody, and nothing said so. Joining links them by email (migration
// 264); this covers the rest: a person invited back, whose old record is
// switched off, and a record typed in by hand with another email or none.

import { msg } from '@/lib/i18n/core'
import { teamMemberForUser } from '@/lib/inbox/who-replied'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the service-role client, or a test's stand-in
type Db = { from(table: string): any }
export interface Person { id: string; name: string }

const JOB_TITLE: Record<string, string> = { owner: 'owner', admin: 'manager', manager: 'manager' }

/** They joined (again): the record of theirs that leaving switched off is back on. */
export async function switchOnOwnRecord(db: Db, tenantId: string, userId: string): Promise<void> {
  const { error } = await db.from('team_members')
    .update({ is_active: true, updated_at: new Date().toISOString() })
    .eq('tenant_id', tenantId).eq('user_id', userId).eq('is_active', false)
  if (error) console.error('team record not switched on:', error.message)
}

/** People on the team list no login is linked to: who somebody could be. */
export async function peopleWithoutLogin(db: Db, tenantId: string): Promise<Person[]> {
  const { data, error } = await db.from('team_members').select('id, name')
    .eq('tenant_id', tenantId).eq('is_active', true).is('user_id', null).order('name')
  if (error) throw new Error(error.message)
  return (data ?? []).map((p: Person) => ({ id: p.id, name: p.name }))
}

/**
 * This login is `memberId`, or, with null, somebody not on the list yet.
 * Never takes a record another login has. The caller checks the role.
 */
export async function linkLogin(
  db: Db, o: { tenantId: string; userId: string; role: string | null; memberId: string | null },
): Promise<{ person: Person } | { error: string }> {
  const already = await teamMemberForUser(db, o.tenantId, o.userId)
  if (already) return { person: already }
  const now = new Date().toISOString()
  const { data: old } = await db.from('team_members').select('id, name').eq('tenant_id', o.tenantId).eq('user_id', o.userId).maybeSingle()

  if (o.memberId) {
    // One login, one record per company: the switched-off one lets go first.
    if (old) {
      const { error } = await db.from('team_members').update({ user_id: null, updated_at: now }).eq('id', old.id).eq('tenant_id', o.tenantId)
      if (error) return { error: error.message }
    }
    const { data: linked, error } = await db.from('team_members').update({ user_id: o.userId, updated_at: now })
      .eq('id', o.memberId).eq('tenant_id', o.tenantId).eq('is_active', true).is('user_id', null).select('id, name')
    if (!error && linked?.length) return { person: { id: linked[0].id, name: linked[0].name } }
    if (old) await db.from('team_members').update({ user_id: o.userId }).eq('id', old.id).eq('tenant_id', o.tenantId)
    return { error: error?.message ?? msg('That person already has a login, or is no longer on the team. Choose again.') }
  }

  if (old) {
    await switchOnOwnRecord(db, o.tenantId, o.userId)
    return { person: { id: old.id, name: old.name } }
  }
  const { data: profile } = await db.from('user_profiles').select('full_name, email').eq('id', o.userId).maybeSingle()
  const email = String(profile?.email ?? '').trim() || null
  const name = String(profile?.full_name ?? '').trim() || email?.split('@')[0]
  if (!name) return { error: msg('Your profile has no name yet. Add it in Settings first.') }
  const { data: added, error } = await db.from('team_members')
    .insert({ tenant_id: o.tenantId, user_id: o.userId, name, email, role: JOB_TITLE[o.role ?? ''] ?? 'staff', is_active: true })
    .select('id, name').single()
  if (error?.code === '23505') return { error: msg('A team member who is switched off has your email. Switch them on in Settings, Staff Directory.') }
  if (error) return { error: error.message }
  return { person: { id: added.id, name: added.name } }
}
