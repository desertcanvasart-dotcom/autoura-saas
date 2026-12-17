// ============================================
// Who answered, and whose conversation it is now
// ============================================
// The company shares one mailbox and one WhatsApp number, but each person signs
// in as themselves. So the login behind a send says who answered, and the first
// person to answer a conversation nobody holds becomes its owner. A
// conversation somebody already holds is never taken from them: moving it is a
// decision (the assign menu).
//
// Best-effort throughout: the message has already gone, so nothing here may
// turn the send into a failure.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the service-role client, or a test's stand-in
type Db = { from(table: string): any }

export type ConversationChannel = 'whatsapp' | 'email'

/** What a message shows when the Copilot sent it by itself. */
export const COPILOT_SENDER = 'Copilot (automatic)'

/**
 * The active team member a login belongs to: the one linked to it, else the one
 * with its email (agents added in the inbox carry an email, not a login).
 */
export async function teamMemberForUser(db: Db, tenantId: string, userId: string): Promise<{ id: string; name: string } | null> {
  const members = () => db.from('team_members').select('id, name').eq('tenant_id', tenantId).eq('is_active', true)
  const { data: linked } = await members().eq('user_id', userId).limit(1)
  if (linked?.[0]) return linked[0]
  const { data: profile } = await db.from('user_profiles').select('email').eq('id', userId).maybeSingle()
  const email = String(profile?.email ?? '').trim()
  if (!email) return null
  // Case-insensitive, and the email's own % or _ are literal.
  const { data: byEmail } = await members().ilike('email', email.replace(/[\\%_]/g, '\\$&')).limit(1)
  return byEmail?.[0] ?? null
}

/**
 * Give an unassigned conversation to the person who just answered it. Returns
 * the new owner, or null when nothing changed (already somebody's, or this
 * login has no team member).
 */
export async function assignOnReply(
  db: Db,
  o: { tenantId: string | null | undefined; userId: string | null | undefined; channel: ConversationChannel; conversationId: string | null | undefined },
): Promise<{ id: string; name: string } | null> {
  if (!o.tenantId || !o.userId || !o.conversationId) return null
  try {
    const member = await teamMemberForUser(db, o.tenantId, o.userId)
    if (!member) return null
    // "Still nobody's" is part of the write, so two people answering at once
    // cannot both get it.
    const { data: taken, error } = await db
      .from(o.channel === 'whatsapp' ? 'whatsapp_conversations' : 'unified_conversations')
      .update({ assigned_team_member_id: member.id, assigned_at: new Date().toISOString() })
      .eq('id', o.conversationId)
      .eq('tenant_id', o.tenantId)
      .is('assigned_team_member_id', null)
      .select('id')
    if (error) throw new Error(error.message)
    if (!taken?.length) return null
    if (o.channel === 'whatsapp') {
      const { error: logError } = await db.from('conversation_activity').insert({
        conversation_id: o.conversationId,
        agent_id: member.id,
        team_member_id: member.id,
        action_type: 'auto_assigned',
        action_details: { reason: 'first_reply', user_id: o.userId },
      })
      if (logError) console.error('auto-assign: not logged', logError.message)
    }
    return member
  } catch (err) {
    console.error('auto-assign failed:', err instanceof Error ? err.message : err)
    return null
  }
}

/** Names for the logins behind messages: the team member's, else the profile's. */
export async function senderNames(db: Db, tenantId: string, userIds: Array<string | null | undefined>): Promise<Map<string, string>> {
  const ids = [...new Set(userIds.filter((v): v is string => Boolean(v)))]
  const names = new Map<string, string>()
  if (ids.length === 0) return names
  try {
    const [{ data: profiles }, { data: members }] = await Promise.all([
      db.from('user_profiles').select('id, full_name, email').in('id', ids),
      db.from('team_members').select('user_id, name').eq('tenant_id', tenantId).in('user_id', ids),
    ])
    for (const p of profiles ?? []) {
      const name = p.full_name?.trim() || p.email
      if (name) names.set(p.id, name)
    }
    for (const m of members ?? []) if (m.name?.trim()) names.set(m.user_id, m.name.trim())
  } catch (err) {
    console.error('sender names could not be read:', err instanceof Error ? err.message : err)
  }
  return names
}

// ============================================
// Email
// ============================================
// The Email tab sends through Gmail and the sync files the message later, so
// the sender is kept in email_send_claims (Gmail's message id → login) and
// copied onto the message once it is stored.

export interface SentEmail {
  tenantId: string
  userId: string
  gmailMessageId: string
  gmailThreadId: string | null
  /** unified_conversations.id, when the caller knows it. */
  conversationId?: string | null
}

/** Remember who sent this email, and make it theirs if nobody holds the conversation. */
export async function recordEmailSender(db: Db, sent: SentEmail, opts: { alreadyClaimed?: boolean } = {}): Promise<void> {
  try {
    if (!opts.alreadyClaimed) {
      // No body_hash: this row says who sent it. It is not a duplicate-send
      // claim, and must not start refusing a reply.
      const { error } = await db.from('email_send_claims').insert({
        request_key: `gmail:${sent.tenantId}:${sent.gmailMessageId}`,
        tenant_id: sent.tenantId,
        user_id: sent.userId,
        thread_id: sent.gmailThreadId,
        status: 'sent',
        gmail_message_id: sent.gmailMessageId,
        gmail_thread_id: sent.gmailThreadId,
      })
      if (error && error.code !== '23505') throw new Error(error.message)
    }
    await stampSender(db, sent.tenantId, sent.userId, [sent.gmailMessageId])

    let conversationId = sent.conversationId ?? null
    if (!conversationId && sent.gmailThreadId) {
      const { data: known } = await db
        .from('email_messages')
        .select('unified_conversation_id')
        .eq('tenant_id', sent.tenantId)
        .eq('gmail_thread_id', sent.gmailThreadId)
        .not('unified_conversation_id', 'is', null)
        .limit(1)
      conversationId = known?.[0]?.unified_conversation_id ?? null
    }
    await assignOnReply(db, { tenantId: sent.tenantId, userId: sent.userId, channel: 'email', conversationId })
  } catch (err) {
    console.error('email sender not recorded:', err instanceof Error ? err.message : err)
  }
}

async function stampSender(db: Db, tenantId: string, userId: string, gmailIds: string[]): Promise<string[]> {
  const { data, error } = await db
    .from('email_messages')
    .update({ sent_by: userId })
    .eq('tenant_id', tenantId)
    .in('gmail_message_id', gmailIds)
    .is('sent_by', null)
    .select('unified_conversation_id')
  if (error) throw new Error(error.message)
  return (data ?? []).map((r: { unified_conversation_id: string | null }) => r.unified_conversation_id).filter(Boolean)
}

/** How far back a sync looks for sends whose message it has only now filed. */
const FILL_WINDOW_MS = 3 * 86_400_000

/** After a sync: put the sender on the emails it just filed. Returns how many. */
export async function fillEmailSenders(db: Db, tenantId: string, gmailIds: string[]): Promise<number> {
  if (gmailIds.length === 0) return 0
  let filled = 0
  try {
    const wanted = new Set(gmailIds)
    const { data: sends, error } = await db
      .from('email_send_claims')
      .select('user_id, gmail_message_id')
      .eq('tenant_id', tenantId)
      .eq('status', 'sent')
      .not('user_id', 'is', null)
      .not('gmail_message_id', 'is', null)
      .gt('created_at', new Date(Date.now() - FILL_WINDOW_MS).toISOString())
      .order('created_at', { ascending: false })
      .limit(1000)
    if (error) throw new Error(error.message)
    const byUser = new Map<string, string[]>()
    for (const s of (sends ?? []) as Array<{ user_id: string; gmail_message_id: string }>) {
      if (!wanted.has(s.gmail_message_id)) continue
      byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s.gmail_message_id])
    }
    for (const [userId, ids] of byUser) {
      const conversations = await stampSender(db, tenantId, userId, ids)
      filled += conversations.length
      for (const conversationId of new Set(conversations)) {
        await assignOnReply(db, { tenantId, userId, channel: 'email', conversationId })
      }
    }
  } catch (err) {
    console.error('email senders not filled:', err instanceof Error ? err.message : err)
  }
  return filled
}

/**
 * For an open Gmail thread: who sent each of our messages, and whose
 * conversation it is. Empty when nothing is known (a reply written in Gmail
 * itself carries no login).
 */
export async function emailThreadPeople(
  db: Db, tenantId: string, threadId: string, gmailIds: string[],
): Promise<{ sentBy: Record<string, { userId: string | null; name: string }>; conversationId: string | null; assignedTo: { id: string; name: string } | null }> {
  const out: Awaited<ReturnType<typeof emailThreadPeople>> = { sentBy: {}, conversationId: null, assignedTo: null }
  if (gmailIds.length === 0) return out
  try {
    const [{ data: stored }, { data: claims }, { data: auto }] = await Promise.all([
      db.from('email_messages').select('gmail_message_id, sent_by, unified_conversation_id').eq('tenant_id', tenantId).eq('gmail_thread_id', threadId).limit(500),
      db.from('email_send_claims').select('gmail_message_id, user_id').eq('tenant_id', tenantId).in('gmail_message_id', gmailIds),
      db.from('copilot_auto_replies').select('sent_message_id').eq('tenant_id', tenantId).in('sent_message_id', gmailIds),
    ])
    const users = new Map<string, string>()
    for (const c of claims ?? []) if (c.user_id) users.set(c.gmail_message_id, c.user_id)
    for (const m of stored ?? []) {
      if (m.sent_by) users.set(m.gmail_message_id, m.sent_by)
      out.conversationId ??= m.unified_conversation_id ?? null
    }
    const names = await senderNames(db, tenantId, [...users.values()])
    for (const [id, userId] of users) {
      const name = names.get(userId)
      if (name) out.sentBy[id] = { userId, name }
    }
    for (const a of auto ?? []) out.sentBy[a.sent_message_id] = { userId: null, name: COPILOT_SENDER }
    if (out.conversationId) {
      const { data: conv } = await db
        .from('unified_conversations').select('assigned_team_member_id').eq('tenant_id', tenantId).eq('id', out.conversationId).maybeSingle()
      if (conv?.assigned_team_member_id) {
        const { data: member } = await db
          .from('team_members').select('id, name').eq('tenant_id', tenantId).eq('id', conv.assigned_team_member_id).maybeSingle()
        out.assignedTo = member ?? null
      }
    }
  } catch (err) {
    console.error('email thread people could not be read:', err instanceof Error ? err.message : err)
  }
  return out
}
