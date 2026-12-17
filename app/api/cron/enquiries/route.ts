import { NextRequest, NextResponse } from 'next/server'
import { bearerMatches } from '@/lib/support/probe-auth'
import { createAdminClient } from '@/lib/supabase-server'
import { loadEnquiries } from '@/lib/enquiries/load'
import { ENQUIRY_TASK, syncEnquiryTasks } from '@/lib/enquiries/tasks'

// ============================================
// Enquiries nobody answered, and customers who went silent
// ============================================
// docs/plans/ENQUIRY-AGENT.md, stage A. Every few minutes, from the mail
// alerts cron service: so a task closes soon after somebody writes. Only for
// companies with a seat that follows up enquiries (Settings > Seats), and
// those with such a task still open. It opens and closes tasks; it sends
// nothing to anyone outside.

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  if (!bearerMatches(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const admin = createAdminClient()
  const [seats, left] = await Promise.all([
    admin.from('seats').select('tenant_id').eq('takes_enquiries', true),
    admin.from('tasks').select('tenant_id').eq('service_type', ENQUIRY_TASK).in('status', ['todo', 'in_progress']).limit(1000),
  ])
  const error = seats.error ?? left.error
  if (error) return NextResponse.json({ success: false, error: `Could not read the seats: ${error.message}` }, { status: 500 })

  const companies = [...new Set([...(seats.data ?? []), ...(left.data ?? [])].flatMap(r => (r.tenant_id ? [r.tenant_id as string] : [])))]
  const total = { opened: 0, closed: 0 }
  const failures: string[] = []
  for (const tenantId of companies) {
    try {
      const now = new Date()
      const r = await syncEnquiryTasks(admin, tenantId, await loadEnquiries(admin, tenantId, now), now)
      total.opened += r.opened
      total.closed += r.closed
      if (r.failed) failures.push(`${tenantId}: ${r.failed} task(s) could not be saved`)
    } catch (e) {
      failures.push(`${tenantId}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return NextResponse.json({ success: failures.length === 0, companies: companies.length, ...total, failures })
}
