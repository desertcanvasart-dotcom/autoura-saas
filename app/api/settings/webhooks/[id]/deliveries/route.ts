// ============================================
// /api/settings/webhooks/[id]/deliveries
// ============================================
// GET  — the endpoint's latest 50 deliveries: event, status, attempts, last
//        HTTP status and error.
// POST — { delivery_id } send one again: back to pending, due now, with a
//        fresh set of retries (a dead one included).
// Owner/admin only, own company only.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { DELIVERY_COLS, isUuid, webhookAdmin } from '@/lib/events/subscriptions'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })
  try {
    const { data, error } = await ctx.db.from('event_deliveries').select(DELIVERY_COLS)
      .eq('subscription_id', id).eq('tenant_id', ctx.tenantId).order('id', { ascending: false }).limit(50)
    if (error) throw error
    return NextResponse.json({ success: true, data: { deliveries: data ?? [] } })
  } catch (e) {
    console.error('GET webhook deliveries error:', e)
    return NextResponse.json({ success: false, error: msg('Could not load the deliveries') }, { status: 500 })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  const body = await request.json().catch(() => ({})) as { delivery_id?: unknown }
  const deliveryId = Number(body.delivery_id)
  if (!isUuid(id) || !Number.isSafeInteger(deliveryId) || deliveryId <= 0) {
    return NextResponse.json({ success: false, error: msg('Delivery not found') }, { status: 404 })
  }
  try {
    const { data, error } = await ctx.db.from('event_deliveries')
      .update({ status: 'pending', attempts: 0, next_attempt_at: new Date().toISOString(), locked_until: null })
      .eq('id', deliveryId).eq('subscription_id', id).eq('tenant_id', ctx.tenantId)
      .neq('status', 'delivering')
      .select('id').maybeSingle()
    if (error) throw error
    if (!data) return NextResponse.json({ success: false, error: msg('That delivery is being sent right now, or was not found.') }, { status: 409 })
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('resend webhook delivery error:', e)
    return NextResponse.json({ success: false, error: msg('Could not queue it again') }, { status: 500 })
  }
}
