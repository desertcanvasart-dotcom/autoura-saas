// ============================================
// GET /api/trip-plans/[id]/sends — every sending of the plan, newest first
// ============================================
// With the customer's answer and views; the page link of each (the live one
// opens, older ones are closed). Reads only.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { gate, bad } from '@/lib/trip-plans/server'
import { SEND_COLS, type PlanSendRow } from '@/lib/trip-plans/send-server'
import { readSnapshot, planPageUrl, snapshotOptions } from '@/lib/trip-plans/send'
import { optionName } from '@/lib/trip-plans/core'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const g = await gate(false)
  if (!g.ok) return g.res
  const { id } = await params
  const { data, error } = await g.supabase.from('trip_plan_sends').select(SEND_COLS)
    .eq('tenant_id', g.tenantId).eq('plan_id', id).order('created_at', { ascending: false }).limit(50)
  if (error) return bad(msg('Could not load the sendings'), 500)
  const base = await customerLinkBaseFor(g.db, g.tenantId, process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin)
  const now = Date.now()
  const rows = ((data ?? []) as PlanSendRow[]).map(r => {
    const snap = readSnapshot(r.snapshot)
    return {
      id: r.id,
      channel: r.channel,
      parts: r.parts,
      recipient: r.recipient,
      created_at: r.created_at,
      live: !r.revoked_at && new Date(r.expires_at).getTime() > now,
      url: r.parts === 'pdf' ? null : planPageUrl(base, r.token),
      view_count: r.view_count,
      last_viewed_at: r.last_viewed_at,
      answer: r.answer,
      answer_note: r.answer_note,
      answer_name: r.answer_name,
      answered_at: r.answered_at,
      days: snap?.days.length ?? 0,
      options: snap && snapshotOptions(snap).length > 1 ? snapshotOptions(snap).map((o, k) => optionName(o, k)) : [],
      answer_option: r.answer_option,
      name: snap?.name ?? '',
    }
  })
  return NextResponse.json({ success: true, data: rows })
}
