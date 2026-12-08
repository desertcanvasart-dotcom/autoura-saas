// ============================================
// Approvals — the bell and the 7-day expiry
// ============================================
// Runs on the events worker's tick (/api/cron/events-tick, every few
// seconds), so the team hears about a proposal within seconds and nobody has
// to add a Railway service. Each proposal rings once (notified_at,
// migration 488); the bell item is one per company, kept up to date, and
// goes read when the queue is empty (clearApprovalsBellIfEmpty).

import type { SupabaseClient } from '@supabase/supabase-js'
import { markTeamNotificationsRead, notifyTeam } from '@/lib/notifications'

/** Everyone who can approve something; a viewer can't. */
export const APPROVER_ROLES = ['owner', 'admin', 'manager', 'member']
export const approvalsBellKey = (tenantId: string) => `approvals:${tenantId}`

interface Waiting { id: string; tenant_id: string; agent_name: string | null; preview: { what?: unknown } | null }

/** The bell line: the newest proposal, and how many in all. */
export function bellText(newest: Waiting, waiting: number): { title: string; message: string } {
  const who = newest.agent_name?.trim() || 'An AI agent'
  const what = typeof newest.preview?.what === 'string' ? newest.preview.what : 'an action'
  return {
    title: waiting === 1 ? '1 proposal waiting for approval' : `${waiting} proposals waiting for approval`,
    message: `${who} proposes: ${what}`,
  }
}

export interface TickDeps {
  notify: typeof notifyTeam
}

export async function approvalsTick(admin: SupabaseClient, deps: TickDeps = { notify: notifyTeam }): Promise<{ expired: number; notified: number }> {
  const { data: n, error: expireError } = await admin.rpc('action_intents_expire_due')
  if (expireError) throw new Error(`expiring proposals: ${expireError.message}`)

  const { data: fresh, error } = await admin.from('action_intents')
    .select('id, tenant_id, agent_name, preview, created_at')
    .eq('status', 'proposed').is('notified_at', null)
    .order('created_at', { ascending: true }).limit(50)
  if (error) throw new Error(`reading new proposals: ${error.message}`)
  const rows = (fresh ?? []) as (Waiting & { created_at: string })[]

  let notified = 0
  for (const tenantId of [...new Set(rows.map(r => r.tenant_id))]) {
    const mine = rows.filter(r => r.tenant_id === tenantId)
    const { count } = await admin.from('action_intents').select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId).eq('status', 'proposed')
    const text = bellText(mine[mine.length - 1], Math.max(count ?? mine.length, mine.length))
    try {
      await deps.notify({ tenant_id: tenantId, dedupe_key: approvalsBellKey(tenantId), type: 'approval', link: '/settings/approvals', roles: APPROVER_ROLES, ...text })
    } catch (e) {
      // Not stamped: the next tick tries again.
      console.error('[approvals] bell failed', tenantId, (e as Error)?.message)
      continue
    }
    const { error: stampError } = await admin.from('action_intents').update({ notified_at: new Date().toISOString() })
      .in('id', mine.map(r => r.id)).is('notified_at', null)
    if (stampError) console.error('[approvals] could not stamp', stampError.message)
    notified += mine.length
  }
  return { expired: typeof n === 'number' ? n : 0, notified }
}

/** After a decision: nothing left waiting → the bell item goes read for everyone. */
export async function clearApprovalsBellIfEmpty(admin: SupabaseClient, tenantId: string): Promise<void> {
  const { count, error } = await admin.from('action_intents').select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId).eq('status', 'proposed')
  if (!error && (count ?? 0) === 0) await markTeamNotificationsRead(approvalsBellKey(tenantId))
}
