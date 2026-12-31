// ============================================
// A quote sent as a reply in the customer's own email thread
// ============================================
// Owner, 2026-12-27 (docs/plans/CONVERSATIONAL-CRM.md, phase 5). A customer
// who wrote by email got the quote as a new message from another address,
// outside the conversation, and so did the inbox. When the sender's connected
// mailbox holds a recent thread the customer wrote in, the quote now goes
// from that mailbox as a reply there. In every other case it goes as before.
//
// The subject decides: a mail program keeps a thread together by it, so a
// sender who changes it is writing a new email.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { gmail_v1 } from 'googleapis'
import { createAdminClient } from '@/lib/supabase-server'
import { gmailForTokens, type MailboxTokens } from '@/lib/gmail-mailbox'
import { escapeLike } from '@/lib/grid-client-link'
import { buildRawEmail, type OutgoingAttachment } from '@/lib/email/compose-mime'
import { replyHeaders, type ThreadingHeaders } from '@/lib/email/threading'
import { bareSubject, replySubject } from './reply-subject'
import { recordEmailSender } from '@/lib/inbox/who-replied'

/** An older thread is another story: the quote starts a new one. */
const RECENT_DAYS = 60

export interface ReplyThread {
  gmail: gmail_v1.Gmail
  mailbox: string
  threadId: string
  conversationId: string | null
  /** "Re: Our trip to Egypt" */
  subject: string
  headers: ThreadingHeaders
}

/** The thread to reply in, or null: no mailbox, no recent email from them, or a thread this mailbox does not hold. */
export async function findReplyThread(db: SupabaseClient, o: { tenantId: string; userId: string | null | undefined; to: string; now?: Date }): Promise<ReplyThread | null> {
  if (!o.userId) return null
  try {
    const since = new Date((o.now ?? new Date()).getTime() - RECENT_DAYS * 86_400_000).toISOString()
    // The mailbox's keys: only ever through the service-role client (migration 273).
    const admin = createAdminClient()
    const { data: tokens } = await admin.from('gmail_tokens').select('access_token, refresh_token, token_expiry, email')
      .eq('user_id', o.userId).eq('tenant_id', o.tenantId).maybeSingle()
    if (!tokens) return null
    const { data: wrote } = await db.from('email_messages').select('gmail_thread_id, subject, unified_conversation_id')
        .eq('tenant_id', o.tenantId).eq('direction', 'inbound').ilike('from_email', escapeLike(o.to.trim()))
        .not('gmail_thread_id', 'is', null).gte('sent_at', since)
        .order('sent_at', { ascending: false }).limit(1).maybeSingle()
    const last = wrote as { gmail_thread_id: string; subject: string | null; unified_conversation_id: string | null } | null
    if (!last || !bareSubject(last.subject ?? '')) return null
    const gmail = await gmailForTokens(admin as never, tokens as MailboxTokens, { userId: o.userId, tenantId: o.tenantId })
    // A colleague's mailbox may hold the thread instead: then there is nothing to reply to here.
    const headers = await replyHeaders(gmail, last.gmail_thread_id)
    if (!headers.inReplyTo) return null
    return {
      gmail, headers, mailbox: String((tokens as MailboxTokens).email ?? '').toLowerCase(),
      threadId: last.gmail_thread_id, conversationId: last.unified_conversation_id, subject: replySubject(last.subject!),
    }
  } catch (e) {
    console.error('Quote: the customer’s thread was not found:', e instanceof Error ? e.message : e)
    return null
  }
}

/**
 * Sends the reply. False when Gmail refused it, so nothing went and it can go
 * the usual way. An answer that never came throws: it may have gone, and a
 * second email would be worse than asking the sender to look.
 */
export async function sendInThread(db: SupabaseClient, t: ReplyThread, m: {
  tenantId: string; userId: string; to: string; bcc?: string | null; subject: string; html: string; attachments: OutgoingAttachment[]
}): Promise<{ id: string } | false> {
  const raw = buildRawEmail({
    to: [m.to], ...(m.bcc ? { bcc: [m.bcc] } : {}), subject: m.subject, html: m.html, attachments: m.attachments, threading: t.headers,
  })
  let sent: gmail_v1.Schema$Message
  try {
    sent = (await t.gmail.users.messages.send({ userId: 'me', requestBody: { raw, threadId: t.threadId } })).data
  } catch (e) {
    const err = e as { status?: unknown; code?: unknown; response?: { status?: unknown } }
    const status = Number(err.response?.status ?? err.status ?? err.code)
    if (status >= 400 && status < 500) {
      console.error('Quote: Gmail refused the reply, sending it as a new email:', status)
      return false
    }
    console.error('Quote: no answer from Gmail:', e instanceof Error ? e.message : e)
    throw new Error('Gmail did not answer. The email may have gone: look in the conversation before you send it again.')
  }
  const id = sent.id ?? ''
  // In the conversation at once, not at the next sync, and in the sender's name.
  try {
    if (id && t.conversationId) {
      const at = new Date().toISOString()
      const text = m.html.replace(/<(style|head)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()
      const { error } = await db.from('email_messages').insert({
        tenant_id: m.tenantId, unified_conversation_id: t.conversationId, gmail_message_id: id, gmail_thread_id: sent.threadId ?? t.threadId,
        direction: 'outbound', sent_by: m.userId, from_email: t.mailbox, to_email: m.to, subject: m.subject,
        body_text: text, body_html: m.html, snippet: text.slice(0, 200), sent_at: at, is_read: true,
      })
      if (error && error.code !== '23505') console.error('Quote reply not filed:', error.message)
      if (!error) {
        await db.from('unified_conversations')
          .update({ last_message_at: at, last_message_preview: text.slice(0, 160), last_message_channel: 'email' })
          .eq('id', t.conversationId).eq('tenant_id', m.tenantId)
      }
    }
    if (id) await recordEmailSender(db as never, { tenantId: m.tenantId, userId: m.userId, gmailMessageId: id, gmailThreadId: sent.threadId ?? t.threadId, conversationId: t.conversationId })
  } catch (e) {
    console.error('Quote reply not filed:', e instanceof Error ? e.message : e)
  }
  return { id }
}
