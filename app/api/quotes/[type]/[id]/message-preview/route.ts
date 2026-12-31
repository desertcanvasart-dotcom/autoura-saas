import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { gateRole } from '@/lib/api-role-gate'
import { otherVersionIds, parseSendParts } from '@/lib/quotes/send-parts'
import { previewQuoteMessage } from '@/lib/quotes/send-quote'

/**
 * POST /api/quotes/b2c/[id]/message-preview  { channel, parts, with_versions? }
 * The standard wording the Send dialog shows for the sender to edit: the
 * email's subject and opening, or the WhatsApp text with {link} where the
 * page link goes (lib/quotes/send-wording). Sends nothing, makes no link.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ type: string; id: string }> }) {
  try {
    const { type, id } = await params
    if (type !== 'b2c') return NextResponse.json({ success: false, error: msg('Only client quotes have editable wording') }, { status: 400 })
    const gate = await gateRole('staff')
    if (gate) return gate
    const { user, tenant_id } = await requireAuth()
    if (!user || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })

    const body = await request.json().catch(() => ({}))
    const channel = body.channel
    if (channel !== 'email' && channel !== 'whatsapp') {
      return NextResponse.json({ success: false, error: msg('channel must be email or whatsapp') }, { status: 400 })
    }
    const parts = parseSendParts(body.parts)
    if (!parts) return NextResponse.json({ success: false, error: msg('parts must be page, pdf or both') }, { status: 400 })
    const withVersions = otherVersionIds(body) ?? []

    const result = await previewQuoteMessage(createAdminClient(), { tenantId: tenant_id, id, channel, parts, withVersions, sentBy: user.id, purpose: body.purpose === 'confirm' ? 'confirm' : 'quote' })
    if ('json' in result) return NextResponse.json(result.json, { status: result.status })
    return NextResponse.json({ success: true, ...result.preview })
  } catch (error: unknown) {
    console.error('Quote message preview error:', error)
    return NextResponse.json({ success: false, error: msg('The message could not be prepared') }, { status: 500 })
  }
}
