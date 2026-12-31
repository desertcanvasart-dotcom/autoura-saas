// ============================================
// Removing a person from a company
// ============================================
// Deactivating kept the person listed in Settings › Team with no way to take
// them off. Removing deletes their membership of THIS company only — their
// Autoura account and any other company they work for are untouched — and
// tidies what hung off it here:
//   · their Gmail connection in this company: revoked at Google and deleted;
//   · their directory row (team_members): inactive, so nobody picks them;
//   · seats they held (489): vacant;
//   · their open tasks: nobody's, so they show up to be picked up.
// What they did keeps their name: quotes, notes, payments, finished tasks.
//
// The membership is deleted with the CALLER's client, so the database's own
// guard (trg_guard_tenant_member_changes: owners/admins only, never yourself,
// only an owner removes an owner) applies on top of the checks here.

import { msg } from '@/lib/i18n/core'
import { checkActiveChange } from '@/lib/member-role'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MemberDb = { from(table: string): any }
type Db = MemberDb

export type RemoveResult =
  | { ok: true; role: string | null; seatsVacated: number; tasksUnassigned: number; mailboxError: string | null }
  | { ok: false; status: number; error: string }

const OPEN_TASKS = ['todo', 'in_progress']

// The rules are those for deactivating someone; the words are about removing.
const SAID_OF_REMOVING: Record<string, string> = {
  'Only owners and admins can activate or deactivate users': msg('Only owners and admins can remove people'),
  'You cannot deactivate yourself': msg('You cannot remove yourself'),
  'Only an owner can deactivate an owner': msg('Only an owner can remove an owner'),
}

export async function removeMember(input: {
  /** The signed-in caller's client (row security applies). */
  db: Db
  /** Service-role client, for the bookkeeping. */
  admin: Db
  tenantId: string
  callerId: string
  callerRole: string | null | undefined
  targetUserId: string
  /** Swappable for tests. */
  revokeMailbox?: (userId: string, tenantId: string) => Promise<{ error: string | null }>
}): Promise<RemoveResult> {
  const { db, admin, tenantId, callerId, callerRole, targetUserId } = input

  const { data: target } = await admin
    .from('tenant_members')
    .select('id, role, status')
    .eq('tenant_id', tenantId)
    .eq('user_id', targetUserId)
    .maybeSingle()
  if (!target) return { ok: false, status: 404, error: msg('This person is not in your company.') }

  const allowed = checkActiveChange({ callerId, callerRole, targetId: targetUserId, targetRole: target.role })
  if (!allowed.ok) {
    const error = SAID_OF_REMOVING[allowed.error] ?? allowed.error
    return { ok: false, status: allowed.status, error }
  }

  // Never the last active owner or admin: nobody could run the company.
  if (['owner', 'admin'].includes(String(target.role))) {
    const { data: leaders } = await admin
      .from('tenant_members')
      .select('user_id, status')
      .eq('tenant_id', tenantId)
      .in('role', ['owner', 'admin'])
    const others = (leaders ?? []).filter((m: { user_id: string; status?: string | null }) => m.user_id !== targetUserId && (m.status ?? 'active') === 'active')
    if (others.length === 0) return { ok: false, status: 409, error: msg('This is the last active owner or admin — make someone else an admin first.') }
  }
  if (target.role === 'owner') {
    const { data: owners } = await admin.from('tenant_members').select('user_id').eq('tenant_id', tenantId).eq('role', 'owner')
    if ((owners ?? []).filter((m: { user_id: string }) => m.user_id !== targetUserId).length === 0) {
      return { ok: false, status: 409, error: msg('This is the only owner — make someone else an owner first.') }
    }
  }

  const { error: deleteError } = await db.from('tenant_members').delete().eq('id', target.id).eq('tenant_id', tenantId)
  if (deleteError) return { ok: false, status: 403, error: deleteError.message || msg('The person could not be removed.') }

  // The bookkeeping is best-effort: the removal itself has happened.
  let seatsVacated = 0
  let tasksUnassigned = 0
  const { data: directory } = await admin.from('team_members').select('id').eq('tenant_id', tenantId).eq('user_id', targetUserId)
  const memberIds = (directory ?? []).map((r: { id: string }) => r.id)
  if (memberIds.length > 0) {
    const now = new Date().toISOString()
    const { error: dirError } = await admin.from('team_members').update({ is_active: false, updated_at: now }).in('id', memberIds).eq('tenant_id', tenantId)
    if (dirError) console.error('remove-member: directory row not deactivated:', dirError.message)
    const { data: seats, error: seatError } = await admin.from('seats').update({ holder_member_id: null }).eq('tenant_id', tenantId).in('holder_member_id', memberIds).select('id')
    if (seatError) console.error('remove-member: seats not vacated:', seatError.message)
    seatsVacated = seats?.length ?? 0
    const { data: tasks, error: taskError } = await admin.from('tasks').update({ assigned_to: null, updated_at: now }).eq('tenant_id', tenantId).in('assigned_to', memberIds).in('status', OPEN_TASKS).select('id')
    if (taskError) console.error('remove-member: open tasks not unassigned:', taskError.message)
    tasksUnassigned = tasks?.length ?? 0
  }

  let mailboxError: string | null = null
  try {
    const revoke = input.revokeMailbox ?? (async (u: string, t: string) => (await import('@/lib/gmail-revoke')).revokeAndForgetMailbox(u, t))
    mailboxError = (await revoke(targetUserId, tenantId)).error
  } catch (err) {
    mailboxError = err instanceof Error ? err.message : String(err)
  }
  if (mailboxError) console.error('remove-member: Gmail connection not cleared:', mailboxError)

  return { ok: true, role: target.role ?? null, seatsVacated, tasksUnassigned, mailboxError }
}
