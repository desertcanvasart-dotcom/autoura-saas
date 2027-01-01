import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { cleanClientText } from '@/lib/itinerary-share'
import { assignOnReply, teamMemberForUser } from '@/lib/inbox/who-replied'
import { sendAwayReplies } from '@/lib/website-chat/server'

/**
 * A person answers in the website chat. From then on the AI is quiet there
 * (owner, 2026-12-28). On the page they read it within seconds; when they have
 * left it goes by email or WhatsApp at once, and `away` says which.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth()
  if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  const denied = roleDenied(auth.role, 'staff')
  if (denied) return denied
  const { id } = await params
  const content = cleanClientText((await request.json().catch(() => null) as { message?: unknown } | null)?.message, 4000)
  if (!content) return NextResponse.json({ success: false, error: msg('Please write a message.') }, { status: 400 })

  const db = createAdminClient()
  try {
    const { data: chat, error } = await db.from('website_chats').select('id, unified_conversation_id').eq('id', id).eq('tenant_id', auth.tenant_id).maybeSingle()
    if (error) throw new Error(error.message)
    if (!chat) return NextResponse.json({ success: false, error: msg('Chat not found') }, { status: 404 })

    // The AI first: a visitor writing at this moment is not answered twice.
    const { error: modeError } = await db.from('website_chats')
      .update({ mode: 'team', mode_changed_at: new Date().toISOString(), mode_changed_by: auth.user.id })
      .eq('id', id).eq('tenant_id', auth.tenant_id).neq('mode', 'team')
    if (modeError) throw new Error(modeError.message)
    const member = await teamMemberForUser(db, auth.tenant_id, auth.user.id)
    const { data: message, error: insertError } = await db.from('website_chat_messages').insert({
      tenant_id: auth.tenant_id, chat_id: id, author: 'team', content, sender_name: member?.name ?? null, sent_by: auth.user.id, is_read: true,
    }).select('id').single()
    if (insertError) throw new Error(insertError.message)
    await assignOnReply(db, { tenantId: auth.tenant_id, userId: auth.user.id, channel: 'email', conversationId: chat.unified_conversation_id })

    // It is in the chat already; a failure here is tried again by the timer.
    const away = await sendAwayReplies(db as never, message.id).catch(e => {
      console.error('[website chat reply] not sent outside the chat:', e instanceof Error ? e.message : e)
      return []
    })
    return NextResponse.json({ success: true, id: message.id, away: away[0] ?? null })
  } catch (e) {
    console.error('[website chat reply]', e instanceof Error ? e.message : e)
    return NextResponse.json({ success: false, error: msg('The reply could not be sent.') }, { status: 500 })
  }
}
