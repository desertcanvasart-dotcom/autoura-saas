// ============================================
// /api/settings/webhooks — the company's webhook endpoints
// ============================================
// GET  — every endpoint (no secrets), the event catalogue, and whether the
//        server can sign at all.
// POST — add one { url, description?, event_types[] }; answers the signing
//        secret ONCE.
// Owner/admin only; the tenant is the caller's, never the request's.
// docs/integrations/PLAN.md, Part A; migration 478.

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { catalogueForDisplay } from '@/lib/events/catalogue'
import { eventsKeyConfigured, newSigningSecret, sealSecret } from '@/lib/events/secrets'
import {
  MAX_SUBSCRIPTIONS_PER_COMPANY, SUBSCRIPTION_COLS, notConfigured, validateSubscriptionInput, webhookAdmin,
} from '@/lib/events/subscriptions'

export const dynamic = 'force-dynamic'

export async function GET() {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  try {
    const { data, error } = await ctx.db.from('event_subscriptions').select(SUBSCRIPTION_COLS)
      .eq('tenant_id', ctx.tenantId).order('created_at')
    if (error) throw error
    return NextResponse.json({
      success: true,
      data: { subscriptions: data ?? [], catalogue: catalogueForDisplay(), configured: eventsKeyConfigured() },
    })
  } catch (e) {
    console.error('GET webhooks error:', e)
    return NextResponse.json({ success: false, error: msg('Could not load your webhooks') }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const ctx = await webhookAdmin()
  if (ctx instanceof NextResponse) return ctx
  const missing = notConfigured()
  if (missing) return missing
  try {
    const v = validateSubscriptionInput(await request.json().catch(() => null), 'create')
    if (!v.ok) return NextResponse.json({ success: false, error: v.error }, { status: 400 })

    const { count, error: countError } = await ctx.db.from('event_subscriptions')
      .select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenantId)
    if (countError) throw countError
    if ((count ?? 0) >= MAX_SUBSCRIPTIONS_PER_COMPANY) {
      return NextResponse.json({ success: false, error: `A company can have up to ${MAX_SUBSCRIPTIONS_PER_COMPANY} webhook endpoints.` }, { status: 400 })
    }

    const secret = newSigningSecret()
    const { data, error } = await ctx.db.from('event_subscriptions').insert({
      tenant_id: ctx.tenantId,
      url: v.value.url,
      description: v.value.description ?? null,
      event_types: v.value.event_types,
      secret_ciphertext: sealSecret(secret),
      created_by: ctx.userId,
    }).select(SUBSCRIPTION_COLS).single()
    if (error) throw error
    return NextResponse.json({ success: true, data: { subscription: data, secret } }, { status: 201 })
  } catch (e) {
    console.error('POST webhooks error:', e)
    return NextResponse.json({ success: false, error: msg('Could not add the webhook') }, { status: 500 })
  }
}
