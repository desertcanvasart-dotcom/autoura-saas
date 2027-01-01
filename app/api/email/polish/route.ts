// ============================================
// POST /api/email/polish — the team member's notes → a finished email body
// ============================================
// Body: { notes, style, conversation_id? | gmail_thread_id?, subject? }
// Returns { success, message, language, unsourced_numbers }. Sends NOTHING:
// the text goes back into the reply box to be read and sent. The thread, when
// there is one, sets the language and is the only other source of facts.
// Rules and styles: lib/email/polish-email.ts.

import { msg } from '@/lib/i18n/core'
import { billTo } from '@/lib/ai/usage'
import { messagesDenied } from '@/lib/api-role-gate'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { aiBudgetDenied, aiInputTooLong } from '@/lib/ai-guard'
import { loadReplyRulesBlock } from '@/lib/ai/reply-rules'
import { createMessageWithRetry, getUserFriendlyError, isAiServiceError, replyText } from '@/lib/ai/anthropic-client'
import { whatsappModel } from '@/lib/ai/models'
import { conversationForThread } from '@/lib/email/thread-conversation'
import { buildEmailPolishPrompt, parseEmailPolishReply, polishStyle, unsourcedNumbers } from '@/lib/email/polish-email'
import type { PolishMessage } from '@/lib/whatsapp/polish-reply'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth()
    if (auth.error || !auth.supabase || !auth.tenant_id || !auth.user) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status })
    }
    const closed = messagesDenied(auth.role)
    if (closed) return closed
    const { supabase, tenant_id, user } = auth
    const overBudget = await aiBudgetDenied(user.id, tenant_id)
    if (overBudget) return overBudget

    const body = await request.json().catch(() => ({}))
    const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
    if (!notes) return NextResponse.json({ success: false, error: msg('Type what you want to say first') }, { status: 400 })
    const tooLong = aiInputTooLong(notes, 12000)
    if (tooLong) return tooLong
    const style = polishStyle(body.style)
    const subject = typeof body.subject === 'string' ? body.subject.slice(0, 300) : null

    // The thread: by conversation, or by Gmail thread (Email tab). A new
    // email, or a thread not synced yet, is polished without one.
    let conversationId = typeof body.conversation_id === 'string' && body.conversation_id ? body.conversation_id : null
    if (!conversationId && typeof body.gmail_thread_id === 'string' && body.gmail_thread_id) {
      conversationId = await conversationForThread(supabase, tenant_id, body.gmail_thread_id)
    }

    let customerName: string | null = null
    let messages: PolishMessage[] = []
    if (conversationId) {
      const { data: conv } = await supabase
        .from('unified_conversations')
        .select('id, tenant_id, contact_name')
        .eq('id', conversationId)
        .maybeSingle()
      if (!conv || conv.tenant_id !== tenant_id) {
        return NextResponse.json({ success: false, error: msg('Conversation not found') }, { status: 404 })
      }
      customerName = conv.contact_name ?? null
      const { data: rows } = await supabase
        .from('email_messages')
        .select('direction, body_text, snippet, sent_at')
        .eq('unified_conversation_id', conversationId)
        .order('sent_at', { ascending: false })
        .limit(10)
      messages = ((rows ?? []) as Array<{ direction: string; body_text: string | null; snippet: string | null }>)
        .map(m => ({ direction: m.direction === 'inbound' ? 'inbound' as const : 'outbound' as const, text: (m.body_text || m.snippet || '').trim() }))
        .filter(m => m.text)
        .reverse()
    }

    const { data: tenant } = await supabase.from('tenants').select('company_name').eq('id', tenant_id).maybeSingle()
    const businessName = (tenant as { company_name?: string } | null)?.company_name || 'the travel agency'

    const prompt = buildEmailPolishPrompt({ businessName, style: style.key, notes, messages, customerName, subject })
    // The company's Writing Rules for emails (lib/ai/reply-rules).
    const rules = await loadReplyRulesBlock(supabase, tenant_id, 'email')
    const userPrompt = rules ? `${prompt.user}\n\n${rules}` : prompt.user

    let result: ReturnType<typeof parseEmailPolishReply> = null
    try {
      const resp = await billTo(tenant_id, 'Polish', () => createMessageWithRetry({
        model: whatsappModel(),
        // Room for adaptive thinking plus the email.
        max_tokens: 10000,
        system: prompt.system,
        messages: [{ role: 'user', content: userPrompt }],
      }))
      result = parseEmailPolishReply(replyText(resp))
    } catch (err) {
      if (isAiServiceError(err)) {
        const e = getUserFriendlyError(err)
        return NextResponse.json({ success: false, error: e.message }, { status: e.status })
      }
      throw err
    }
    if (!result) return NextResponse.json({ success: false, error: msg('The AI gave no usable email — try again.') }, { status: 502 })

    return NextResponse.json({
      success: true,
      message: result.message,
      language: result.language,
      style: style.key,
      // A number in the email that is in neither the notes nor the thread.
      unsourced_numbers: unsourcedNumbers(result.message, [notes, ...messages.map(m => m.text)]),
    })
  } catch (err) {
    console.error('email polish error:', err)
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Internal error' }, { status: 500 })
  }
}
