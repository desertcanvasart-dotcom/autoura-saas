// ============================================
// POST /api/settings/webhooks/[id]/rotate — a new signing secret
// ============================================
// Answers the new secret ONCE. The old one keeps signing (a second v1 in the
// signature header) for ROTATION_OVERLAP_HOURS, so the receiver can switch
// without missing an event. Owner/admin only, own company only.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { newSigningSecret, sealSecret, ROTATION_OVERLAP_HOURS } from '@/lib/events/secrets'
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
    const { data: current, error: readError } = await ctx.db.from('event_subscriptions')
      .select('secret_ciphertext').eq('id', id).eq('tenant_id', ctx.tenantId).maybeSingle()
    if (readError) throw readError
    if (!current) return NextResponse.json({ success: false, error: msg('Webhook not found') }, { status: 404 })

    const secret = newSigningSecret()
    const expires = new Date(Date.now() + ROTATION_OVERLAP_HOURS * 3600_000).toISOString()
    const { error } = await ctx.db.from('event_subscriptions').update({
      secret_ciphertext: sealSecret(secret),
      previous_secret_ciphertext: current.secret_ciphertext,
      previous_secret_expires_at: expires,
      updated_at: new Date().toISOString(),
    }).eq('id', id).eq('tenant_id', ctx.tenantId)
    if (error) throw error
    return NextResponse.json({ success: true, data: { secret, previous_secret_expires_at: expires } })
  } catch (e) {
    console.error('rotate webhook secret error:', e)
    return NextResponse.json({ success: false, error: msg('Could not rotate the secret') }, { status: 500 })
  }
}
