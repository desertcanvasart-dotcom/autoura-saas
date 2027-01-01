import { NextRequest, NextResponse } from 'next/server'
import { messagesDenied } from '@/lib/api-role-gate'
import { sendGuard } from '@/lib/send-guard'
import { requireAuth } from '@/lib/supabase-server'
import { sendFollowUp } from '@/lib/whatsapp/follow-up'
import {
  FOLLOW_UP_LANGUAGES,
  followUpOrder,
  isFollowUpLanguage,
  templateProblem,
  windowState,
} from '@/lib/whatsapp-templates'
import { companyTemplates } from '@/lib/whatsapp-template-store'
import { replyNumberFor } from '@/lib/whatsapp'
import { sendingArgs } from '@/lib/whatsapp-rules'
import { toConversationPhone } from '@/lib/whatsapp-phone'
import { languageFromPreferred } from '@/lib/customer-language/languages'
import { msg } from '@/lib/i18n/core'

// ============================================
// Follow up a conversation whose 24-hour window has closed
// ============================================
// GET  → { window, otherNumber, stoppedAt, templates }: whether a free message can go now,
//        since when the customer asked us to stop, and which follow-ups the
//        company can send (lib/whatsapp-templates.ts).
// POST { language } → sends that approved template. Once the customer
//        replies, the window is open again and normal messages work.

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const closed = messagesDenied(auth.role)
  if (closed) return closed
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const { id } = await params

  const { data: conv } = await supabase.from('whatsapp_conversations').select('id, client_id, phone_number').eq('id', id).eq('tenant_id', tenant_id).maybeSingle()
  if (!conv) return NextResponse.json({ success: false, error: msg('Conversation not found') }, { status: 404 })
  const clientId = conv.client_id

  const from = await replyNumberFor(tenant_id).catch(() => null)
  if (!from) return NextResponse.json({ success: false, error: msg('Could not check which WhatsApp number this company sends from') }, { status: 500 })
  // The same question the send asks (lib/whatsapp-rules), so the notice and the refusal agree.
  const [state, saved, client] = await Promise.all([
    supabase.rpc('whatsapp_send_state', { p_tenant_id: tenant_id, p_phone: toConversationPhone(conv.phone_number), ...sendingArgs(from) }),
    companyTemplates(tenant_id).catch(() => []),
    clientId
      ? supabase.from('clients').select('preferred_language').eq('id', clientId).eq('tenant_id', tenant_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  if (state.error || !state.data?.[0]) return NextResponse.json({ success: false, error: 'Could not check WhatsApp’s rules for this chat' }, { status: 500 })
  const { last_inbound_at, elsewhere_at, stopped_at } = state.data[0]
  const window = windowState(last_inbound_at)
  const elsewhere = !window.open && !!elsewhere_at && Date.parse(elsewhere_at) > Date.parse(last_inbound_at ?? '1970-01-01')
  const ready = saved.filter(t => t.purpose === 'follow_up' && !templateProblem(t, from.meta ? 'meta' : 'twilio'))
  // The client's own language first, when they have one (Clients → preferred language).
  const preferred = languageFromPreferred((client.data as { preferred_language?: string | null } | null)?.preferred_language)
  const customerLanguage = preferred === 'en' ? null : preferred
  return NextResponse.json({
    success: true,
    data: {
      window,
      // They last wrote to a number the answer does not go from.
      otherNumber: elsewhere ? { wroteAt: elsewhere_at, sendsFrom: from.number } : null,
      stoppedAt: stopped_at,
      templates: followUpOrder(customerLanguage).flatMap(l => ready.filter(t => t.language === l).map(t => ({ language: l, body: t.body }))),
      customerLanguage,
    },
  })
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const closed = messagesDenied(auth.role)
  if (closed) return closed
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const { id } = await params

  const body = await request.json().catch(() => ({}))
  if (!isFollowUpLanguage(body.language)) {
    return NextResponse.json({ success: false, error: `Choose a language: ${FOLLOW_UP_LANGUAGES.join(', ')}` }, { status: 400 })
  }

  const sent = await sendFollowUp(supabase, { tenantId: tenant_id, userId: auth.user!.id, conversationId: id, language: body.language })
  if (!sent.ok) return NextResponse.json({ success: false, error: sent.error }, { status: sent.status })
  return NextResponse.json({ success: true, message: sent.message })
}
