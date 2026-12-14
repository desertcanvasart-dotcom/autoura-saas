// ============================================
// POST /api/p/[token]/view — the customer opened their plan page
// ============================================
// Called by the page after it loads in a browser, so link previews (which run
// no scripts) are not counted. A signed-in member of the company is not
// counted either (the page does not call it for them).

import { NextRequest, NextResponse } from 'next/server'
import { adminDb } from '@/lib/supabase-server'
import { loadLiveSend } from '@/lib/trip-plans/send-server'
import { checkRateLimit, getClientIdentifier } from '@/lib/rate-limit'

export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!checkRateLimit(`plan-view:${getClientIdentifier(request)}`, 'api').success) return NextResponse.json({ ok: false }, { status: 429 })
  const db = adminDb()
  const now = new Date()
  const send = await loadLiveSend(db, token, now)
  if (!send) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await db.from('trip_plan_sends').update({
    view_count: (send.view_count ?? 0) + 1,
    first_viewed_at: send.first_viewed_at ?? now.toISOString(),
    last_viewed_at: now.toISOString(),
  }).eq('id', send.id)
  return NextResponse.json({ ok: true })
}
