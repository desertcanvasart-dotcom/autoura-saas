import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { pageReader } from '@/lib/viewer-reads'
import { tenantToday } from '@/lib/tenant-today'

// GET /api/badges
// The counts the sidebar badges: WhatsApp messages nobody has read yet, and
// concierge leads still waiting for review. Both are the tenant's, not the
// user's — anyone on the team can pick them up. (The email count is per user,
// from their own Gmail: POST /api/gmail/poll.)
//
// Each count matches what its page shows: WhatsApp counts active, un-hidden
// conversations (the list's default view); concierge counts the "Needs review"
// tab. A count that can't be read comes back null — the badge hides — never 0.
//
// Departures counts what is still ahead: the Departures page's "Upcoming"
// view (start date from the company's today), less cancelled dates. It goes
// up when a departure arrives — from the Sawa mirror or made by hand — so a
// new one is easy to notice.
export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }
  const { tenant_id } = auth
  // Counts only, so a viewer has them too (migration 571 closes the rows).
  const supabase = pageReader(auth)

  const today = await tenantToday(supabase, tenant_id)
  const [wa, cb, ap, dp] = await Promise.all([
    supabase
      .from('whatsapp_conversations')
      .select('unread_count')
      .eq('tenant_id', tenant_id)
      .eq('status', 'active')
      .or('is_hidden.is.null,is_hidden.eq.false')
      .gt('unread_count', 0),
    supabase
      .from('concierge_briefs')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenant_id)
      .eq('review_status', 'needs_review'),
    // AI agents' proposals waiting in Approvals (migration 487).
    supabase
      .from('action_intents')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenant_id)
      .eq('status', 'proposed'),
    supabase
      .from('tour_departures')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenant_id)
      .gte('start_date', today)
      .neq('status', 'cancelled'),
  ])

  if (wa.error) console.error('badges: whatsapp count failed:', wa.error.message)
  if (cb.error) console.error('badges: concierge count failed:', cb.error.message)
  if (ap.error) console.error('badges: approvals count failed:', ap.error.message)
  if (dp.error) console.error('badges: departures count failed:', dp.error.message)

  return NextResponse.json({
    whatsappUnread: wa.error
      ? null
      : (wa.data ?? []).reduce((sum, c) => sum + (c.unread_count || 0), 0),
    conciergeNew: cb.error ? null : cb.count ?? 0,
    approvalsWaiting: ap.error ? null : ap.count ?? 0,
    departuresUpcoming: dp.error ? null : dp.count ?? 0,
  })
}
