import { NextRequest, NextResponse } from 'next/server'
import { sendGuard } from '@/lib/send-guard'
import { requireAuth } from '@/lib/supabase-server'
import { sendFollowUp } from '@/lib/whatsapp/follow-up'
import {
  FOLLOW_UP_LANGUAGES,
  followUpOrder,
  isFollowUpLanguage,
  readFollowUpTemplates,
  windowState,
} from '@/lib/whatsapp-templates'
import { languageFromPreferred } from '@/lib/customer-language/languages'

// ============================================
// Follow up a conversation whose 24-hour window has closed
// ============================================
// GET  → { window, templates }: whether a free message can go now (from the
//        customer's last message on this conversation) and which follow-up
//        templates the company has (lib/whatsapp-templates.ts).
// POST { language } → sends that approved template. Once the customer
//        replies, the window is open again and normal messages work.

async function lastInboundAt(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAuth>>['supabase']>,
  conversationId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from('whatsapp_messages')
    .select('created_at')
    .eq('conversation_id', conversationId)
    .eq('direction', 'inbound')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return (data as { created_at?: string } | null)?.created_at ?? null
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const { supabase, tenant_id } = auth
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
  const { id } = await params

  const { data: conv } = await supabase.from('whatsapp_conversations').select('id, client_id').eq('id', id).maybeSingle()
  if (!conv) return NextResponse.json({ success: false, error: 'Conversation not found' }, { status: 404 })
  const clientId = (conv as { client_id?: string | null }).client_id ?? null

  const [last, tenant, client] = await Promise.all([
    lastInboundAt(supabase, id),
    supabase.from('tenants').select('settings').eq('id', tenant_id).maybeSingle(),
    clientId
      ? supabase.from('clients').select('preferred_language').eq('id', clientId).eq('tenant_id', tenant_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])
  const saved = readFollowUpTemplates(tenant.data?.settings)
  // The client's own language first, when they have one (Clients → preferred language).
  const preferred = languageFromPreferred((client.data as { preferred_language?: string | null } | null)?.preferred_language)
  const customerLanguage = preferred === 'en' ? null : preferred
  return NextResponse.json({
    success: true,
    data: {
      window: windowState(last),
      templates: followUpOrder(customerLanguage).filter(l => saved[l]).map(l => ({ language: l, body: saved[l]!.body })),
      customerLanguage,
    },
  })
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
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
