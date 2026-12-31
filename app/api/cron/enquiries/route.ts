import { NextRequest, NextResponse } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { createAdminClient } from '@/lib/supabase-server'
import { companyClock, loadEnquiries } from '@/lib/enquiries/load'
import { warnClosingWindows } from '@/lib/enquiries/whatsapp-window'
import { ENQUIRY_TASK, syncEnquiryTasks } from '@/lib/enquiries/tasks'
import { PAST_CLIENT_TASK, syncPastClientTasks } from '@/lib/past-clients-tasks'
import { cairoToday, loadPastClients } from '@/lib/past-clients-server'

// ============================================
// Enquiries nobody answered, and customers who went silent
// ============================================
// docs/plans/ENQUIRY-AGENT.md, stage A. Every few minutes, from the mail
// alerts cron service: so a task closes soon after somebody writes. For
// companies with quiet alerts on (every one, unless switched off in Super
// Admin), with a seat that follows up enquiries (Settings > Seats), or with
// such a task still open. With alerts on, also the warning before a WhatsApp
// window closes (docs/plans/CONVERSATIONAL-CRM.md, phase 4). It opens and
// closes tasks and rings bells; it sends nothing to anyone outside.

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const admin = createAdminClient()
  const [seats, left, on] = await Promise.all([
    admin.from('seats').select('tenant_id').eq('takes_enquiries', true),
    admin.from('tasks').select('tenant_id').eq('service_type', ENQUIRY_TASK).in('status', ['todo', 'in_progress']).limit(1000),
    admin.from('tenant_features').select('tenant_id').eq('quiet_alerts', true),
  ])
  const error = seats.error ?? left.error ?? on.error
  if (error) return NextResponse.json({ success: false, error: `Could not read the companies: ${error.message}` }, { status: 500 })

  const alerts = new Set((on.data ?? []).map(r => r.tenant_id as string))
  const companies = [...new Set([...(seats.data ?? []), ...(left.data ?? []), ...(on.data ?? [])].flatMap(r => (r.tenant_id ? [r.tenant_id as string] : [])))]
  const total = { opened: 0, closed: 0, warned: 0 }
  const failures: string[] = []
  for (const tenantId of companies) {
    try {
      const now = new Date()
      const r = await syncEnquiryTasks(admin, tenantId, await loadEnquiries(admin, tenantId, now), now, alerts.has(tenantId))
      total.opened += r.opened
      total.closed += r.closed
      if (r.failed) failures.push(`${tenantId}: ${r.failed} task(s) could not be saved`)
    } catch (e) {
      failures.push(`${tenantId}: ${e instanceof Error ? e.message : String(e)}`)
    }
    if (!alerts.has(tenantId)) continue
    // On its own: a sales board that cannot be read does not silence this.
    try {
      const w = await warnClosingWindows(admin, tenantId, await companyClock(admin, tenantId, new Date()))
      total.warned += w.warned
      if (w.failed) failures.push(`${tenantId}: ${w.failed} WhatsApp warning(s) could not be sent`)
    } catch (e) {
      failures.push(`${tenantId} (WhatsApp windows): ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  // Past clients (docs/plans/PAST-CLIENT-AGENT.md, stage B): once an hour is
  // enough, at the first run of each hour (this job runs every few minutes).
  const past = { opened: 0, closed: 0 }
  if (new Date().getUTCMinutes() < 5 || request.nextUrl.searchParams.get('past_clients') === '1') {
    const [pSeats, pLeft] = await Promise.all([
      admin.from('seats').select('tenant_id').eq('takes_past_clients', true),
      admin.from('tasks').select('tenant_id').eq('service_type', PAST_CLIENT_TASK).in('status', ['todo', 'in_progress']).limit(1000),
    ])
    if (pSeats.error ?? pLeft.error) failures.push(`past clients: ${(pSeats.error ?? pLeft.error)!.message}`)
    const pastCompanies = [...new Set([...(pSeats.data ?? []), ...(pLeft.data ?? [])].flatMap(r => (r.tenant_id ? [r.tenant_id as string] : [])))]
    for (const tenantId of pastCompanies) {
      try {
        const r = await syncPastClientTasks(admin, tenantId, await loadPastClients(admin as never, tenantId, cairoToday()))
        past.opened += r.opened
        past.closed += r.closed
        if (r.failed) failures.push(`${tenantId}: ${r.failed} past-client task(s) could not be saved`)
      } catch (e) {
        failures.push(`${tenantId} (past clients): ${e instanceof Error ? e.message : String(e)}`)
      }
    }
  }
  return NextResponse.json({ success: failures.length === 0, companies: companies.length, ...total, past_clients: past, failures })
}
