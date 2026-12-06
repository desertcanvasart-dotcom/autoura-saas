import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { isUuid } from '@/lib/agents/queries'
import { salesContext, fail } from '@/lib/sales/server'
import { isLostReason, readCases, recentSteps } from '@/lib/sales/read'
import { caseUpdate, parseCaseAction } from '@/lib/sales/actions'
import { quietSince } from '@/lib/sales/quiet'

const MOST = 500
const CHUNK = 100 // ids travel in the address

// POST /api/sales-board/close { ids, action: 'lost' | 'not_enquiry', reason?, note? }
// Closes several requests that have gone quiet. One that came back to life
// since the page loaded (they wrote, we wrote, it was booked) is left open.
export async function POST(request: NextRequest) {
  const ctx = await salesContext()
  if (ctx instanceof NextResponse) return ctx
  const { auth, card } = ctx
  const body = await request.json().catch(() => null) as { ids?: unknown } | null
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids)] : []
  if (!ids.length || !ids.every(isUuid)) return fail('Choose the requests to close.')
  if (ids.length > MOST) return fail(`Close up to ${MOST} at a time.`)
  const action = parseCaseAction(body)
  if ('error' in action) return fail(action.error)
  if (action.action !== 'lost' && action.action !== 'not_enquiry') return fail('Unknown action.')
  if (action.action === 'lost' && !(await isLostReason(auth.supabase, auth.tenant_id, action.reason))) return fail('Choose a reason from your list.')

  const [open, recent] = await Promise.all([
    readCases(auth.supabase, auth.tenant_id, 'open', card.today),
    recentSteps(auth.supabase, auth.tenant_id, card.now).catch((e: Error) => e),
  ])
  if (open.error || recent instanceof Error) {
    console.error('Closing quiet requests failed:', open.error?.message ?? (recent as Error).message)
    return fail('Could not close the requests', 500)
  }
  const wanted = new Set(ids)
  const quiet = open.data.filter(c => wanted.has(c.id) && quietSince(c, recent, card.now)).map(c => c.id)

  let closed = 0
  for (let i = 0; i < quiet.length; i += CHUNK) {
    const { data, error } = await adminDb().from('sales_cases').update(caseUpdate(action, auth.user.id, card.now))
      .in('id', quiet.slice(i, i + CHUNK)).eq('tenant_id', auth.tenant_id).is('closed_as', null).is('booking_id', null).select('id')
    if (error) {
      console.error('Closing quiet requests failed:', error.message)
      return fail(closed ? `Only ${closed} of ${ids.length} were closed. Try the rest again.` : 'Could not close the requests', 500)
    }
    closed += data?.length ?? 0
  }
  return NextResponse.json({ success: true, data: { closed, left: ids.length - closed } })
}
