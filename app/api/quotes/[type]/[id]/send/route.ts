import { msg } from '@/lib/i18n/core'
import { appRedirectBase } from '@/lib/oauth-config'
import { confirmedKeys } from '@/lib/pricing/expired-prices'
import { otherVersionIds, parseSendParts } from '@/lib/quotes/send-parts'
import { sendGuard } from '@/lib/send-guard'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { allowsIncomplete } from '@/lib/pricing/quote-completeness'
import { gateRole } from '@/lib/api-role-gate'
import { sendQuoteEmail } from '@/lib/quotes/send-quote'
import { parseWording } from '@/lib/quotes/send-wording'

/**
 * POST /api/quotes/[type]/[id]/send
 * Send quote via email with PDF attachment (lib/quotes/send-quote — the same code an approved agent proposal runs).
 * Multi-tenancy: Users can only send quotes from their own tenant
 */
async function handle(
  request: NextRequest,
  { params }: { params: Promise<{ type: string; id: string }> },
  preview: boolean,
) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard);
  // a preview sends nothing, so it does not count.
  const sendGate = preview ? null : await sendGuard('email')
  if (sendGate) return sendGate
  try {
    const { type, id } = await params
    // B2B quotes are managers' and admins'; viewers send nothing.
    const gate = await gateRole(type === 'b2b' ? 'manage' : 'staff')
    if (gate) return gate

    if (type !== 'b2c' && type !== 'b2b') {
      return NextResponse.json(
        { success: false, error: msg('Invalid quote type. Must be b2c or b2b') },
        { status: 400 }
      )
    }

    const { supabase, user, tenant_id } = await requireAuth()
    if (!supabase || !user || !tenant_id) {
      return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
    }

    // The recipient may be given in the body (optional override).
    const body = await request.json().catch(() => ({}))
    // Web page, PDF or both (lib/quotes/send-parts); left out = the PDF alone.
    const parts = parseSendParts(body.parts)
    if (!parts) {
      return NextResponse.json({ success: false, error: msg('parts must be page, pdf or both') }, { status: 400 })
    }
    const withVersions = otherVersionIds(body)
    if (!withVersions) {
      return NextResponse.json({ success: false, error: msg('This page has been updated. Reload it and send again.') }, { status: 409 })
    }
    // The sender's own wording (client quotes; lib/quotes/send-wording).
    const worded = parseWording(body)
    if ('error' in worded) return NextResponse.json({ success: false, error: worded.error }, { status: 400 })
    // The tenant requireAuth() resolved (one membership rule, and the
    // impersonated tenant for a super admin) — never a second lookup.
    const result = await sendQuoteEmail(createAdminClient(), {
      tenantId: tenant_id,
      type,
      id,
      to: body.email,
      parts,
      withVersions,
      appBase: appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url),
      sentBy: user.id,
      allowIncomplete: allowsIncomplete(body.allow_incomplete),
      confirmExpired: confirmedKeys(body.confirm_expired),
      ...(type === 'b2c' ? { wording: worded.wording } : {}),
      // "They said yes: accept to confirm" (migration 548): the same link, the page only.
      ...(type === 'b2c' && body.purpose === 'confirm' ? { purpose: 'confirm' as const } : {}),
      preview,
    })
    return NextResponse.json(result.json, { status: result.status })
  } catch (error: unknown) {
    console.error('Quote sending error:', error)
    return NextResponse.json(
      { success: false, error: (error as Error)?.message || msg('Failed to send quote') },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ type: string; id: string }> }) {
  return handle(request, ctx, false)
}

/** The same email, not sent (lib/email/email-preview). */
export async function PUT(request: NextRequest, ctx: { params: Promise<{ type: string; id: string }> }) {
  return handle(request, ctx, true)
}
