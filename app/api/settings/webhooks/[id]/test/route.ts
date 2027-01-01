// ============================================
// POST /api/settings/webhooks/[id]/test — send a test event now
// ============================================
// A signed `webhook.test` envelope, sent straight away with the same headers
// and the same delivery code as real events, and the outcome answered to the
// admin (status, time, error). Not queued, not retried, not counted against
// the endpoint's failure count. Owner/admin only, own company only.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { openSecret } from '@/lib/events/secrets'
import { eventHeaders } from '@/lib/events/signing'
import { testEnvelope } from '@/lib/events/payload'
import { httpsSender } from '@/lib/events/deliver'
import { isUuid, notConfigured, webhookAdmin } from '@/lib/events/subscriptions'

export const dynamic = 'force-dynamic'

export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  const missing = notConfigured()
  if (missing) return missing
  const { id } = await params
  if (!isUuid(id)) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })
  try {
    const { data: sub, error } = await ctx.db.from('event_subscriptions')
      .select('url, secret_ciphertext').eq('id', id).eq('tenant_id', ctx.tenantId).maybeSingle()
    if (error) throw error
    if (!sub) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })

    const envelope = testEnvelope(ctx.tenantId, new Date())
    const body = JSON.stringify(envelope)
    const headers = eventHeaders({
      secrets: [openSecret(sub.secret_ciphertext)], rawBody: body, eventId: String(envelope.id),
      eventType: 'webhook.test', schemaVersion: 1, deliveryId: 'test',
    })
    const result = await httpsSender(sub.url, headers, body)
    return NextResponse.json({ success: true, data: result })
  } catch (e) {
    console.error('test webhook error:', e)
    return NextResponse.json({ success: false, error: msg('Could not send the test event') }, { status: 500 })
  }
}
