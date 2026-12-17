// ============================================
// Who is told about a trip
// ============================================
// The trip's person (bookings.assigned_to, a staff record), when they have an
// active login; otherwise the company's managers.

import type { createAdminClient } from '@/lib/supabase-server'

type Admin = ReturnType<typeof createAdminClient>
const MANAGERS = ['owner', 'admin', 'manager']

/** A function from a booking's assigned_to to the logins to tell. Throws when the team cannot be read. */
export async function tripPeople(admin: Admin, tenantId: string): Promise<(assignedTo: string | null | undefined) => string[]> {
  const [members, staff] = await Promise.all([
    admin.from('tenant_members').select('user_id, role').eq('tenant_id', tenantId).eq('status', 'active'),
    admin.from('team_members').select('id, user_id').eq('tenant_id', tenantId).eq('is_active', true).not('user_id', 'is', null),
  ])
  if (members.error || staff.error) throw new Error(`could not read the team: ${(members.error ?? staff.error)!.message}`)
  const active = new Set((members.data ?? []).map(m => m.user_id))
  const managers = [...new Set((members.data ?? []).filter(m => MANAGERS.includes(String(m.role))).map(m => m.user_id).filter((u): u is string => !!u))]
  const loginOf = new Map((staff.data ?? []).map(s => [s.id, s.user_id as string]))
  return assignedTo => {
    const login = assignedTo ? loginOf.get(assignedTo) : undefined
    return login && active.has(login) ? [login] : managers
  }
}
