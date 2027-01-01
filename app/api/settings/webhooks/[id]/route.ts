// ============================================
// /api/settings/webhooks/[id]
// ============================================
// PATCH  — change { url?, description?, event_types?, status?: 'active' | 'paused' }.
//          Turning a switched-off endpoint back on clears its failure count;
//          the events that waited are delivered then.
// DELETE — remove it, with its queued deliveries.
// Owner/admin only, own company only.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { SUBSCRIPTION_COLS, isUuid, validateSubscriptionInput, webhookAdmin } from '@/lib/events/subscriptions'

export const dynamic = 'force-dynamic'

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })
  try {
    const body = await request.json().catch(() => null) as Record<string, unknown> | null
    const v = validateSubscriptionInput(body, 'update')
    if (!v.ok) return NextResponse.json({ success: false, error: v.error }, { status: 400 })

    const update: Record<string, unknown> = { ...v.value, updated_at: new Date().toISOString() }
    if (body && body.status !== undefined) {
      if (body.status !== 'active' && body.status !== 'paused') {
        return NextResponse.json({ success: false, error: msg('Status must be active or paused.') }, { status: 400 })
      }
      update.status = body.status
      if (body.status === 'active') {
        Object.assign(update, { consecutive_failures: 0, failing_since: null, disabled_reason: null })
      }
    }
    if (Object.keys(update).length === 1) return NextResponse.json({ success: false, error: msg('Nothing to change.') }, { status: 400 })

    const { data, error } = await ctx.db.from('event_subscriptions').update(update)
      .eq('id', id).eq('tenant_id', ctx.tenantId).select(SUBSCRIPTION_COLS).maybeSingle()
    if (error) throw error
    if (!data) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })
    return NextResponse.json({ success: true, data: { subscription: data } })
  } catch (e) {
    console.error('PATCH webhook error:', e)
    return NextResponse.json({ success: false, error: msg('Could not save the webhook') }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })
  try {
    const { data, error } = await ctx.db.from('event_subscriptions').delete()
      .eq('id', id).eq('tenant_id', ctx.tenantId).select('id').maybeSingle()
    if (error) throw error
    if (!data) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('DELETE webhook error:', e)
    return NextResponse.json({ success: false, error: msg('Could not remove the webhook') }, { status: 500 })
  }
}
