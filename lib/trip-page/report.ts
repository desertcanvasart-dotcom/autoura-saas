// ============================================
// "Report a problem": a traveller's report becomes an urgent task
// ============================================
// Shared by the share page (/api/share/<token>/report) and the trip page
// (/api/q/<token>/report). The caller has already checked its token; all this
// takes from the visitor is the message and an optional name. Tenant,
// itinerary and assignee come from the caller's own rows. The report lands
// where the office already works (a task on the trip) and alerts follow the
// existing rails: a notification to the trip owner, push to the company.

import { cleanClientText } from '@/lib/itinerary-share'
import { createNotification } from '@/lib/notifications'
import { sendPushToTenant } from '@/lib/push'

export const MAX_REPORT_MESSAGE = 2000
export const MAX_REPORT_NAME = 120
// A store-backed cap behind the in-memory limiter (which resets on deploy):
// a leaked link must not be able to bury the task list.
export const MAX_REPORTS_PER_HOUR = 10

type Db = { from(table: string): any } // eslint-disable-line @typescript-eslint/no-explicit-any

export type ReportResult = { ok: true } | { ok: false; status: number; error: string }

export async function fileTravellerReport(
  db: Db,
  opts: { tenantId: string; itineraryId: string; body: unknown; via: string },
): Promise<ReportResult> {
  const { message: rawMessage, name: rawName } = (opts.body ?? {}) as Record<string, unknown>
  const message = cleanClientText(rawMessage, MAX_REPORT_MESSAGE)
  if (!message) return { ok: false, status: 400, error: 'Please describe the problem.' }
  const name = cleanClientText(rawName, MAX_REPORT_NAME)

  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count } = await db
    .from('tasks')
    .select('id', { count: 'exact', head: true })
    .eq('linked_type', 'itinerary')
    .eq('linked_id', opts.itineraryId)
    .like('title', 'Traveller report%')
    .gte('created_at', hourAgo)
  if ((count ?? 0) >= MAX_REPORTS_PER_HOUR) {
    return { ok: false, status: 429, error: 'Too many reports for this trip — please contact your operator directly.' }
  }

  const { data: itinerary } = await db
    .from('itineraries')
    .select('trip_name, assigned_to')
    .eq('id', opts.itineraryId)
    .eq('tenant_id', opts.tenantId)
    .maybeSingle()

  const title = `Traveller report — ${itinerary?.trip_name ?? 'trip'}`
  const description = `${message}\n\n— ${name ?? 'a traveller'}, via ${opts.via}`
  const { data: task, error: insErr } = await db
    .from('tasks')
    .insert({
      tenant_id: opts.tenantId,
      title,
      description,
      priority: 'urgent',
      status: 'todo',
      assigned_to: itinerary?.assigned_to ?? null,
      linked_type: 'itinerary',
      linked_id: opts.itineraryId,
      archived: false,
    })
    .select('id')
    .single()
  if (insErr) {
    console.error('[traveller report] task insert failed:', insErr.message)
    return { ok: false, status: 500, error: 'Could not send your report — please contact your operator directly.' }
  }

  // Alerts are fire-and-forget: the report is already a task, and a failed
  // notification must never become an error the traveller sees. Recipients:
  // the trip owner; for an ownerless trip, owners/managers, or with none of
  // those any active members (a problem going to everyone beats no one).
  void (async () => {
    try {
      let recipients: string[] = itinerary?.assigned_to ? [itinerary.assigned_to] : []
      if (recipients.length === 0) {
        const { data: members } = await db
          .from('team_members')
          .select('id, role')
          .eq('tenant_id', opts.tenantId)
          .eq('is_active', true)
          .limit(50)
        const all = (members ?? []) as Array<{ id: string; role: string }>
        const office = all.filter(m => m.role === 'owner' || m.role === 'manager')
        recipients = (office.length > 0 ? office : all).slice(0, 5).map(m => m.id)
      }
      await Promise.all(recipients.map(id =>
        createNotification({
          team_member_id: id,
          type: 'traveller_report',
          title,
          message,
          link: '/tasks',
          related_task_id: task.id,
          send_email: true,
        }).catch(err => console.error('[traveller report] notification failed:', err))
      ))
    } catch (err) {
      console.error('[traveller report] notification failed:', err)
    }
  })()
  void sendPushToTenant(opts.tenantId, {
    title,
    body: message.length > 120 ? `${message.slice(0, 117)}…` : message,
    url: '/tasks',
    tag: `report-${opts.itineraryId}`,
    type: 'traveller_report',
  })
  return { ok: true }
}
