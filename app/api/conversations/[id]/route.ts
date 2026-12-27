// app/api/conversations/[id]/route.ts
// Single unified conversation - Get details, messages, update, delete

import { NextRequest, NextResponse } from 'next/server'
import { markTeamNotificationsRead } from '@/lib/notifications'
import { clampedIntParam, MAX_LIST_LIMIT } from '@/lib/http/list-params'
import { createAuthenticatedClient } from '@/lib/supabase-server'
import { VISIBLE_MAIL_FILTER, pushToGmail } from '@/lib/email/mail-state'
import { companyMailboxes } from '@/lib/gmail-mailbox'
import { isHere } from '@/lib/website-chat/payload'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createAuthenticatedClient()
    const { searchParams } = new URL(request.url)

    const includeMessages = searchParams.get('include_messages') !== 'false'
    // Each channel's NEWEST messages (they were its oldest, so a long chat
    // showed its beginning and missed the latest), in time order.
    const messagesLimit = clampedIntParam(searchParams.get('messages_limit'), { fallback: 100, max: MAX_LIST_LIMIT })

    // Get conversation details
    const { data: conversation, error: convError } = await supabase
      .from('unified_conversations')
      .select(`
        *,
        client:clients(id, full_name, email, phone, nationality, language, preferences),
        assigned_to:team_members(id, name, email, phone)
      `)
      .eq('id', id)
      .single()

    if (convError) {
      if (convError.code === 'PGRST116') {
        return NextResponse.json(
          { success: false, error: 'Conversation not found' },
          { status: 404 }
        )
      }
      throw convError
    }

    let messages: any[] = []
    let websiteChat: Record<string, unknown> | null = null

    if (includeMessages) {
      // Get WhatsApp messages if linked
      if (conversation.whatsapp_conversation_id) {
        const { data: waMessages, error: waError } = await supabase
          .from('whatsapp_messages')
          .select('*')
          .eq('conversation_id', conversation.whatsapp_conversation_id)
          .order('sent_at', { ascending: false }) // the newest, put in time order below
          .limit(messagesLimit)

        if (!waError && waMessages) {
          messages.push(...waMessages.map(m => ({
            ...m,
            channel: 'whatsapp',
            message_at: m.sent_at,
            content: m.message_text
          })))
        }
      }

      // Get email messages
      const { data: emailMessages, error: emailError } = await supabase
        .from('email_messages')
        .select('*')
        .eq('unified_conversation_id', id)
        .or(VISIBLE_MAIL_FILTER) // not what was deleted in Gmail (lib/email/mail-state)
        .order('sent_at', { ascending: false }) // the newest, put in time order below
        .limit(messagesLimit)

      if (!emailError && emailMessages) {
        messages.push(...emailMessages.map(m => ({
          ...m,
          channel: 'email',
          message_at: m.sent_at,
          content: m.body_text || m.snippet
        })))
      }

      // Get trip-thread messages (share-page chat, mig 291)
      const { data: tripMessages, error: tripError } = await supabase
        .from('trip_messages')
        .select('*')
        .eq('unified_conversation_id', id)
        .order('created_at', { ascending: false }) // the newest, put in time order below
        .limit(messagesLimit)

      if (!tripError && tripMessages) {
        messages.push(...tripMessages.map(m => ({
          ...m,
          channel: 'trip',
          message_at: m.created_at
        })))
      }

      // The chat on the company's website (migration 565): all of theirs in
      // the thread, the newest one to answer in.
      const { data: chats, error: chatsError } = await supabase
        .from('website_chats')
        .select('id, mode, visitor_email, visitor_phone, wants_person_at, last_seen_at')
        .eq('unified_conversation_id', id)
        .order('created_at', { ascending: false })
      if (chatsError) throw chatsError
      if (chats?.length) {
        const newest = chats[0]
        websiteChat = { id: newest.id, mode: newest.mode, here: isHere(newest.last_seen_at), last_seen_at: newest.last_seen_at, email: newest.visitor_email, phone: newest.visitor_phone, wants_person: !!newest.wants_person_at }
        const { data: said, error: saidError } = await supabase
          .from('website_chat_messages')
          .select('id, author, direction, content, sender_name, is_read, delivered_at, away_at, away_channel, away_error, created_at')
          .in('chat_id', chats.map(c => c.id))
          .order('created_at', { ascending: false }) // the newest, put in time order below
          .limit(messagesLimit)
        if (saidError) throw saidError
        messages.push(...(said ?? []).map(m => ({ ...m, channel: 'website', message_at: m.created_at })))
      }

      // Sort all messages by timestamp
      messages.sort((a, b) =>
        new Date(a.message_at).getTime() - new Date(b.message_at).getTime()
      )
    }

    return NextResponse.json({
      success: true,
      data: {
        ...conversation,
        website_chat: websiteChat,
        messages
      }
    })
  } catch (error: any) {
    console.error('Get conversation error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createAuthenticatedClient()
    const body = await request.json()

    const allowedUpdates = [
      'status',
      'is_starred',
      'tags',
      'assigned_team_member_id',
      'client_id',
      'contact_name',
      'contact_email',
      'contact_phone'
    ]

    // Filter to allowed fields only
    const updates: Record<string, any> = {}
    for (const key of allowedUpdates) {
      if (body[key] !== undefined) {
        updates[key] = body[key]
      }
    }

    // Handle special actions
    if (body.action === 'mark_read') {
      updates.unread_messages = 0

      // Also mark WhatsApp messages as read
      const { data: conv } = await supabase
        .from('unified_conversations')
        .select('whatsapp_conversation_id')
        .eq('id', id)
        .single()

      if (conv?.whatsapp_conversation_id) {
        // The WhatsApp link's badge and the bell count the conversation, not
        // its messages — both go quiet too when it is read from here.
        await supabase
          .from('whatsapp_conversations')
          .update({ unread_count: 0 })
          .eq('id', conv.whatsapp_conversation_id)
        await markTeamNotificationsRead(`wa:${conv.whatsapp_conversation_id}`)
        await supabase
          .from('whatsapp_messages')
          .update({ status: 'read', read_at: new Date().toISOString() })
          .eq('conversation_id', conv.whatsapp_conversation_id)
          .eq('direction', 'inbound')
          .neq('status', 'read')
      }

      // Mark emails as read
      const { data: nowRead } = await supabase
        .from('email_messages')
        .update({ is_read: true })
        .eq('unified_conversation_id', id)
        .eq('direction', 'inbound')
        .eq('is_read', false)
        .select('gmail_message_id, tenant_id')
      // Read here is read in Gmail too (lib/email/mail-state).
      const readRows = (nowRead ?? []) as Array<{ gmail_message_id: string | null; tenant_id: string }>
      if (readRows.length > 0) {
        const { data: who } = await supabase.auth.getUser()
        await pushToGmail(
          await companyMailboxes(readRows[0].tenant_id, who?.user?.id),
          readRows.map(r => r.gmail_message_id ?? ''),
          { removeLabelIds: ['UNREAD'] },
        )
      }

      // Mark trip-thread messages as read
      await supabase
        .from('trip_messages')
        .update({ is_read: true })
        .eq('unified_conversation_id', id)
        .eq('direction', 'inbound')
        .eq('is_read', false)
    }

    if (body.action === 'mark_read') {
      const { data: chats } = await supabase.from('website_chats').select('id').eq('unified_conversation_id', id)
      if (chats?.length) {
        const ids = chats.map(c => c.id)
        await supabase.from('website_chat_messages').update({ is_read: true }).in('chat_id', ids).eq('direction', 'inbound').eq('is_read', false)
        await Promise.all(ids.map(chat => markTeamNotificationsRead(`webchat:${chat}`)))
      }
    }

    if (body.action === 'archive') {
      updates.status = 'archived'
    }

    if (body.action === 'unarchive') {
      updates.status = 'active'
    }

    if (body.action === 'star') {
      updates.is_starred = true
    }

    if (body.action === 'unstar') {
      updates.is_starred = false
    }

    // Set assigned_at if assigning
    if (updates.assigned_team_member_id !== undefined) {
      if (updates.assigned_team_member_id) {
        updates.assigned_at = new Date().toISOString()
      } else {
        updates.assigned_at = null
      }
    }

    updates.updated_at = new Date().toISOString()

    const { data, error } = await supabase
      .from('unified_conversations')
      .update(updates)
      .eq('id', id)
      .select(`
        *,
        client:clients(id, full_name, email, phone),
        assigned_to:team_members(id, name, email)
      `)
      .single()

    if (error) throw error

    return NextResponse.json({
      success: true,
      data
    })
  } catch (error: any) {
    console.error('Update conversation error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const supabase = await createAuthenticatedClient()

    // Soft delete by archiving
    const { error } = await supabase
      .from('unified_conversations')
      .update({
        status: 'archived',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)

    if (error) throw error

    return NextResponse.json({
      success: true,
      message: 'Conversation archived'
    })
  } catch (error: any) {
    console.error('Delete conversation error:', error)
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    )
  }
}
