import { sendGuard } from '@/lib/send-guard'
import { messagesDenied } from '@/lib/api-role-gate'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, createAuthenticatedClient, requireAuth } from '@/lib/supabase-server'
import { assignOnReply, senderNames, COPILOT_SENDER } from '@/lib/inbox/who-replied'
import { indexWhatsAppReply } from '@/lib/copilot-indexer'
import { sendWhatsAppMessage, conversationPhoneNumber } from '@/lib/whatsapp'
import { conversationPhoneKeys, isWhatsAppUserId } from '@/lib/whatsapp-phone'
import { clampedIntParam, MAX_LIST_LIMIT } from '@/lib/http/list-params'

// GET /api/whatsapp/messages - Get messages for a conversation
export async function GET(request: NextRequest) {
  try {
    // ✅ SECURITY: Require authentication - protects conversation data
    const supabase = await createAuthenticatedClient()

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({
        error: 'Not authenticated'
      }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const conversationId = searchParams.get('conversation_id')
    // Clamped and NaN-safe (lib/http/list-params).
    const limit = clampedIntParam(searchParams.get('limit'), { fallback: 50, max: MAX_LIST_LIMIT })
    const before = searchParams.get('before') // For pagination

    if (!conversationId) {
      return NextResponse.json({ error: 'Conversation ID required' }, { status: 400 })
    }

    let query = supabase
      .from('whatsapp_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('sent_at', { ascending: false })
      .limit(limit)

    // Older messages ("Show older messages"): up to and including `before`,
    // so a message sharing the boundary time is not skipped; the screen drops
    // the repeat (lib/whatsapp/message-pages.ts).
    if (before) {
      query = query.lte('sent_at', before)
    }

    const { data, error } = await query

    if (error) throw error

    // Return in chronological order for display
    const messages = (data || []).reverse()

    // Who answered: the number is shared, the logins are not. Names are read
    // with the service role, for the senders of rows RLS let this person see.
    const tenantId = (messages[0] as { tenant_id?: string | null } | undefined)?.tenant_id
    const names = tenantId
      ? await senderNames(createAdminClient() as never, tenantId, messages.map(m => m.sent_by))
      : new Map<string, string>()

    return NextResponse.json({
      messages: messages.map(m => ({
        ...m,
        sent_by_name: m.sent_by
          ? names.get(m.sent_by) ?? null
          : (m.metadata as { ai_generated?: boolean } | null)?.ai_generated ? COPILOT_SENDER : null,
      })),
    })
  } catch (error: any) {
    console.error('Error fetching messages:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST /api/whatsapp/messages - Send a new message
export async function POST(request: NextRequest) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard).
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  try {
    // ✅ SECURITY: Require authentication - prevents SMS spam abuse
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({
        error: authResult.error
      }, { status: authResult.status })
    }
    const closed = messagesDenied(authResult.role)
    if (closed) return closed
    const { supabase, tenant_id } = authResult

    const body = await request.json()
    const { conversation_id, phone_number, message } = body

    if (!message || (!conversation_id && !phone_number)) {
      return NextResponse.json({
        error: 'Message and either conversation_id or phone_number required'
      }, { status: 400 })
    }

    // Get or create conversation
    let convId = conversation_id
    let toPhone = phone_number

    if (conversation_id && !phone_number) {
      const { data: conv } = await supabase
        .from('whatsapp_conversations')
        .select('phone_number')
        .eq('id', conversation_id)
        .single()

      if (!conv) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      }
      toPhone = conv.phone_number
    }

    if (!conversation_id && phone_number) {
      // Create conversation if needed. E.164 with "+", the key the webhook
      // looks the reply up by — without it the customer's reply opened a
      // second conversation (documents audit, round 12).
      const cleanPhone = await conversationPhoneNumber(phone_number, tenant_id)
      const { data: existing } = await supabase
        .from('whatsapp_conversations')
        .select('id')
        .in('phone_number', conversationPhoneKeys(cleanPhone))
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (existing) {
        convId = existing.id
      } else {
        const { data: newConv, error: convError } = await supabase
          .from('whatsapp_conversations')
          .insert({ tenant_id, phone_number: cleanPhone })
          .select()
          .single()

        if (convError) throw convError
        convId = newConv.id
      }
      toPhone = cleanPhone
    }

    const formattedPhone = isWhatsAppUserId(toPhone) || toPhone.startsWith('+') ? toPhone : `+${toPhone}`

    // Send via the active provider (Twilio or Meta Cloud API)
    const sendResult = await sendWhatsAppMessage({
      chat: 'caller',
      to: formattedPhone,
      body: message,
      // From the company's own number when it has one (lib/whatsapp-tenant).
      tenantId: tenant_id ?? null,
      statusCallback: `${process.env.NEXT_PUBLIC_APP_URL || "https://autoura.net"}/api/whatsapp/status-callback`
    })

    // WhatsApp's own rules: 24 hours, or they said stop (lib/whatsapp-rules).
    if (sendResult.code) return NextResponse.json({ error: sendResult.error, code: sendResult.code }, { status: 409 })
    if (!sendResult.success || !sendResult.messageId) {
      throw new Error(sendResult.error || 'Failed to send WhatsApp message')
    }

    // Store in database
    const { data: savedMessage, error: saveError } = await supabase
      .from('whatsapp_messages')
      .insert({
        tenant_id,
        conversation_id: convId,
        message_sid: sendResult.messageId,
        direction: 'outbound',
        message_body: message,
        status: 'sent',
        sent_at: new Date().toISOString(),
        // Attribution (mig 269): the staff member sending. An answer
        // Autoura sends by itself leaves this null on purpose.
        sent_by: authResult.user!.id
      })
      .select()
      .single()

    if (saveError) throw saveError

    // Auto-index this agent reply into the copilot knowledge base so future
    // suggestions can learn from it. Non-fatal on failure.
    if (savedMessage?.tenant_id && savedMessage?.id) {
      await indexWhatsAppReply({
        supabase,
        tenantId: savedMessage.tenant_id,
        conversationId: convId,
        outboundMessageId: savedMessage.id,
        outboundText: message,
        outboundSentAt: savedMessage.sent_at,
        isAiGenerated: false,
      }).catch(() => {})
    }

    // A chat nobody holds becomes this person's.
    const admin = createAdminClient() as never
    const userId = authResult.user!.id
    const [assigned, names] = await Promise.all([
      assignOnReply(admin, { tenantId: tenant_id, userId, channel: 'whatsapp', conversationId: convId }),
      tenant_id ? senderNames(admin, tenant_id, [userId]) : new Map<string, string>(),
    ])

    return NextResponse.json({
      success: true,
      message: { ...savedMessage, sent_by_name: names.get(userId) ?? null },
      assigned_to: assigned,
      // Provider message id (Twilio SID or Meta wamid). The twilio_sid key
      // is kept for existing UI callers.
      message_id: sendResult.messageId,
      twilio_sid: sendResult.messageId
    })
  } catch (error: any) {
    console.error('Error sending message:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
