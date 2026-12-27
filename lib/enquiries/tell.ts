// ============================================
// Who hears that a request needs somebody
// ============================================
// The person it is assigned to; nobody, or somebody who left: the company's
// owner (owner, 2026-12-27). An owner may have a login and no staff record,
// so the owner is told by login.

import type { createAdminClient } from '@/lib/supabase-server'
import { createNotification, notifyTeam, notifyUserOnce } from '@/lib/notifications'

type Admin = ReturnType<typeof createAdminClient>

export interface Bell { key: string; type: string; title: string; message: string; link: string }

/** Of these staff records, the ones still working here. */
export async function stillHere(admin: Admin, tenantId: string, members: ReadonlyArray<string | null | undefined>): Promise<Set<string>> {
  const ids = [...new Set(members.filter((m): m is string => !!m))]
  if (!ids.length) return new Set()
  const { data, error } = await admin.from('team_members').select('id').eq('tenant_id', tenantId).eq('is_active', true).in('id', ids)
  if (error) throw new Error(`could not read the team: ${error.message}`)
  return new Set((data ?? []).map(m => m.id as string))
}

/** Rings the assigned person's bell and phone, or the owner's. */
export async function tell(admin: Admin, tenantId: string, memberId: string | null, bell: Bell): Promise<'person' | 'owner'> {
  const { key, ...text } = bell
  if (!memberId) {
    await notifyTeam({ tenant_id: tenantId, dedupe_key: key, roles: ['owner'], ...text })
    return 'owner'
  }
  const { data, error } = await admin.from('team_members').select('user_id').eq('id', memberId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw new Error(`could not read the person: ${error.message}`)
  // Their login rings the phone too; a staff record without one has the bell only.
  if (data?.user_id) await notifyUserOnce({ user_id: data.user_id as string, dedupe_key: key, ...text })
  else await createNotification({ team_member_id: memberId, ...text })
  return 'person'
}
