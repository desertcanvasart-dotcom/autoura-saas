import { msg } from '@/lib/i18n/core'
import { sendGuard } from '@/lib/send-guard'
import { messagesDenied } from '@/lib/api-role-gate'
// POST /api/copilot/drafts/[id]/send — operator-approved dispatch.
//   WhatsApp: sends immediately via Twilio, marks the draft sent + thread resolved.
//   Email:    approves the draft and hands off to the Inbox composer (gmail-
//             threaded sending lives there); avoids fragile server-side email send.
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { sendWhatsAppMessage } from '@/lib/whatsapp'

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Staff only, and a per-person and per-company ceiling (lib/send-guard).
  const sendGate = await sendGuard('messaging')
  if (sendGate) return sendGate
  try {
    const auth = await requireAuth()
    if (auth.error || !auth.supabase || !auth.tenant_id || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
    }
    const closed = messagesDenied(auth.role)
    if (closed) return closed
    const { supabase, tenant_id, user } = auth
    const { id } = await params

    const body = await request.json().catch(() => ({}))
    const editedBody: string = typeof body.edited_body === 'string' ? body.edited_body.trim() : ''

    const { data: draft, error: dErr } = await supabase
      .from('communication_drafts')
      .select('id, tenant_id, thread_id, inbox_message_id, draft_body, edited_body, status')
      .eq('id', id)
      .single()
    if (dErr || !draft || draft.tenant_id !== tenant_id) {
      return NextResponse.json({ success: false, error: msg('Draft not found') }, { status: 404 })
    }
    if (draft.status === 'sent') {
      return NextResponse.json({ success: false, error: msg('Draft already sent') }, { status: 409 })
    }

    const { data: thread, error: tErr } = await supabase
      .from('communication_threads')
      .select('id, channel, contact_info, unified_conversation_id')
      .eq('id', draft.thread_id)
      .single()
    if (tErr || !thread) {
      return NextResponse.json({ success: false, error: msg('Thread not found') }, { status: 404 })
    }

    const finalBody = (editedBody || draft.edited_body || draft.draft_body || '').trim()
    if (!finalBody) {
      return NextResponse.json({ success: false, error: msg('Cannot send an empty message') }, { status: 400 })
    }
    const nowIso = new Date().toISOString()
    const editPatch = editedBody ? { edited_body: editedBody, was_edited: true } : {}

    if (thread.channel === 'whatsapp') {
      // Claimed before sending: a double-click or two reviewers on the same
      // draft each passed the "already sent" check above and the client got
      // the message twice. Only one request can move it to sent; the other
      // finds nothing to claim.
      const { data: claimed } = await supabase
        .from('communication_drafts')
        .update({ status: 'sent', sent_at: nowIso })
        .eq('id', id)
        .neq('status', 'sent')
        .select('id')
      if (!claimed || claimed.length === 0) {
        return NextResponse.json({ success: false, error: msg('Draft already sent') }, { status: 409 })
      }
      const res = await sendWhatsAppMessage({ chat: 'save', to: thread.contact_info, body: finalBody, tenantId: tenant_id })
      if (!res.success) {
        // Not sent after all: back to where it was, so it can be retried.
        await supabase.from('communication_drafts').update({
          status: draft.status, sent_at: null, send_error: res.error || 'send failed', ...editPatch,
        }).eq('id', id)
        return NextResponse.json({ success: false, error: res.error || msg('Failed to send WhatsApp message') }, { status: res.code ? 409 : 502 })
      }
      await supabase.from('communication_drafts').update({
        status: 'sent', sent_at: nowIso, send_channel: 'whatsapp', send_message_id: res.messageId || null,
        send_error: null, reviewed_by: user.id, reviewed_at: nowIso, ...editPatch,
      }).eq('id', id)
      await supabase.from('communication_inbox').update({ status: 'responded', processed_at: nowIso }).eq('id', draft.inbox_message_id)
      await supabase.from('communication_threads').update({ status: 'resolved' }).eq('id', thread.id)
      return NextResponse.json({ success: true, sent: true, message_id: res.messageId || null })
    }

    // Email — approve and hand off. The email is sent from Conversations,
    // whose reply box opens with this approved draft filled in
    // (/api/ai/suggest-email-reply) and threads the reply in Gmail. Nothing
    // used to carry the text across: the draft was approved and the operator
    // retyped it.
    await supabase.from('communication_drafts').update({
      status: 'approved', reviewed_by: user.id, reviewed_at: nowIso, ...editPatch,
    }).eq('id', id)
    const conversationId = (thread as { unified_conversation_id?: string | null }).unified_conversation_id ?? null
    return NextResponse.json({
      success: true,
      sent: false,
      requiresManualSend: true,
      open_url: conversationId ? `/inbox?channel=all&id=${conversationId}` : null,
      message: conversationId
        ? msg('Draft approved. Open the conversation to send it — the reply is filled in for you.')
        : msg('Draft approved. Open the conversation in Conversations to send the email reply.'),
    })
  } catch (e: any) {
    console.error('copilot draft send error:', e?.message)
    return NextResponse.json({ success: false, error: msg('Internal server error') }, { status: 500 })
  }
}
