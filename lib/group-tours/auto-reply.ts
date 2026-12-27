// ============================================
// The group-tours answer, sent by itself
// ============================================
// For a company that switched it on (Settings → Copilot): a customer asking for
// a group day tour is answered at once, on the channel they wrote on.
//
// Guards, because nobody reads it first:
//   - one answer per conversation, ever (the unique key of
//     copilot_auto_replies, claimed BEFORE sending) — a second message, a
//     re-delivered webhook or three people syncing one mailbox cannot repeat it;
//   - silent while a person is already talking to the customer;
//   - an old email found late is never answered;
//   - lib/group-tours/reply refuses a text with another link or a price.
// The team's bell says what was sent, so a person can follow on.

import { billTo } from '@/lib/ai/usage'
import type { gmail_v1 } from 'googleapis'
import { createMessageWithRetry, replyText } from '@/lib/ai/anthropic-client'
import { whatsappModel } from '@/lib/ai/models'
import { inboundAiAllowed } from '@/lib/ai-guard'
import { notifyTeam } from '@/lib/notifications'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import { buildRawEmail } from '@/lib/email/compose-mime'
import { replyHeaders } from '@/lib/email/threading'
import { isAutomatedSender } from '@/lib/email/automated-senders'
import { messageWords } from '@/lib/whatsapp/transcript'
import {
  buildGroupToursPrompt, groupToursDraftLine, groupToursEmailHtml, groupToursSettings, readGroupToursReply, type GroupToursSettings,
} from './reply'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the service-role client, or a test's stand-in
type Db = { from(table: string): any }

/** A person who answered this recently is handling it. */
export const PERSON_ACTIVE_MS = 2 * 3_600_000
/** An email older than this when it reaches us is left to a person. */
export const MAX_EMAIL_AGE_MS = 24 * 3_600_000
const MAX_MESSAGE_CHARS = 6_000

export async function loadGroupTours(db: Db, tenantId: string): Promise<GroupToursSettings | null> {
  const { data, error } = await db
    .from('tenant_features')
    .select('group_tours_reply_enabled, group_tours_url, group_tours_message')
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) {
    console.error('group tours settings could not be read:', error.message)
    return null
  }
  return groupToursSettings(data)
}

/** The same advice for drafts a person reviews; '' when the feature is off. */
export async function groupToursLine(db: unknown, tenantId: string): Promise<string> {
  try {
    const settings = await loadGroupTours(db as Db, tenantId)
    return settings ? groupToursDraftLine(settings) : ''
  } catch {
    return ''
  }
}

interface Turn { direction: string; text: string; at: string }

const personActive = (turns: Turn[], now: number) =>
  turns.some(t => t.direction === 'outbound' && now - new Date(t.at).getTime() < PERSON_ACTIVE_MS)

const transcriptOf = (turns: Turn[]) =>
  turns.filter(t => t.text).slice(0, 8).reverse().map(t => `${t.direction === 'inbound' ? 'Customer' : 'Us'}: ${t.text.slice(0, 600)}`).join('\n')

async function answered(db: Db, tenantId: string, channel: 'whatsapp' | 'email', conversationId: string): Promise<boolean> {
  const { data, error } = await db
    .from('copilot_auto_replies').select('id')
    .eq('tenant_id', tenantId).eq('kind', 'group_tours').eq('channel', channel).eq('conversation_id', conversationId)
    .limit(1)
  // Not knowing is a reason to stay quiet.
  if (error) throw new Error(error.message)
  return Boolean(data?.length)
}

async function writeReply(db: Db, o: {
  tenantId: string; channel: 'whatsapp' | 'email'; settings: GroupToursSettings; transcript: string; message: string
}): Promise<string | null> {
  const { data: tenant } = await db.from('tenants').select('company_name').eq('id', o.tenantId).maybeSingle()
  const { system, user } = buildGroupToursPrompt({
    businessName: tenant?.company_name || 'our travel agency',
    channel: o.channel, settings: o.settings, transcript: o.transcript, message: o.message.slice(0, MAX_MESSAGE_CHARS),
  })
  const resp = await billTo(o.tenantId, 'Group tour answers', () => createMessageWithRetry({
    model: whatsappModel(), max_tokens: 8_000, system, messages: [{ role: 'user', content: user }],
  }))
  return readGroupToursReply(replyText(resp), o.settings.url)
}

/**
 * Claim the conversation, send, record. Only a send the provider refused gives
 * the claim back; one whose outcome is unknown keeps it, so the customer is
 * never written to twice.
 */
async function claimAndSend(db: Db, o: {
  tenantId: string; channel: 'whatsapp' | 'email'; conversationId: string; sourceMessageId: string; reply: string
  send: () => Promise<{ ok: true; id: string | null } | { ok: false; error: string }>
}): Promise<string | null | false> {
  const { data: claim, error } = await db
    .from('copilot_auto_replies')
    .insert({
      tenant_id: o.tenantId, kind: 'group_tours', channel: o.channel,
      conversation_id: o.conversationId, source_message_id: o.sourceMessageId, reply_body: o.reply,
    })
    .select('id')
    .single()
  if (error) {
    if (error.code !== '23505') console.error('group tours answer not claimed:', error.message)
    return false
  }
  const sent = await o.send()
  if (!sent.ok) {
    console.error('group tours answer not sent:', sent.error)
    await db.from('copilot_auto_replies').delete().eq('id', claim.id)
    return false
  }
  if (sent.id) await db.from('copilot_auto_replies').update({ sent_message_id: sent.id }).eq('id', claim.id)
  return sent.id
}

/** True when the customer was answered: no draft is needed then. */
export async function answerGroupToursOnWhatsApp(db: Db, o: {
  tenantId: string; conversationId: string; phoneNumber: string; messageSid: string; text: string; customerName?: string | null
}): Promise<boolean> {
  try {
    const settings = await loadGroupTours(db, o.tenantId)
    if (!settings || !o.text.trim()) return false
    if (await answered(db, o.tenantId, 'whatsapp', o.conversationId)) return false

    const { data: rows, error } = await db
      .from('whatsapp_messages')
      .select('message_sid, direction, message_body, message_text, metadata, sent_at')
      .eq('tenant_id', o.tenantId).eq('conversation_id', o.conversationId)
      .order('sent_at', { ascending: false }).limit(12)
    if (error) throw new Error(error.message)
    const turns: Turn[] = (rows ?? [])
      .filter((r: { message_sid: string }) => r.message_sid !== o.messageSid)
      .map((r: { direction: string; sent_at: string }) => ({ direction: r.direction, text: messageWords(r as never), at: r.sent_at }))
    if (personActive(turns, Date.now())) return false
    if (!(await inboundAiAllowed(o.tenantId, `wa:${o.conversationId}`))) return false

    const reply = await writeReply(db, { tenantId: o.tenantId, channel: 'whatsapp', settings, transcript: transcriptOf(turns), message: o.text })
    if (!reply) return false

    const id = await claimAndSend(db, {
      tenantId: o.tenantId, channel: 'whatsapp', conversationId: o.conversationId, sourceMessageId: o.messageSid, reply,
      send: async () => {
        const r = await sendWhatsAppMessage({
          chat: 'caller', to: o.phoneNumber, body: reply, tenantId: o.tenantId,
          statusCallback: `${process.env.NEXT_PUBLIC_APP_URL || 'https://autoura.net'}/api/whatsapp/status-callback`,
        })
        return r.success ? { ok: true, id: r.messageId ?? null } : { ok: false, error: r.error ?? 'unknown error' }
      },
    })
    if (id === false) return false

    const { error: saveError } = await db.from('whatsapp_messages').insert({
      tenant_id: o.tenantId, conversation_id: o.conversationId, message_sid: id, direction: 'outbound',
      message_body: reply, status: 'sent', sent_at: new Date().toISOString(),
      metadata: { ai_generated: true, auto_reply: 'group_tours' },
    })
    if (saveError) console.error('group tours answer sent but not saved in the chat:', saveError.message)
    await tellTeam(o.tenantId, `wa:${o.conversationId}`, 'whatsapp_new_message', o.customerName || o.phoneNumber, '/inbox?channel=whatsapp')
    return true
  } catch (err) {
    console.error('group tours answer (whatsapp) failed:', err instanceof Error ? err.message : err)
    return false
  }
}

/** True when the customer was answered: no draft is needed then. */
export async function answerGroupToursByEmail(db: Db, gmail: gmail_v1.Gmail, o: {
  tenantId: string; conversationId: string
}): Promise<boolean> {
  try {
    const settings = await loadGroupTours(db, o.tenantId)
    if (!settings) return false
    if (await answered(db, o.tenantId, 'email', o.conversationId)) return false

    const { data: rows, error } = await db
      .from('email_messages')
      .select('gmail_message_id, gmail_thread_id, direction, from_email, from_name, subject, body_text, snippet, sent_at')
      .eq('tenant_id', o.tenantId).eq('unified_conversation_id', o.conversationId)
      .order('sent_at', { ascending: false }).limit(10)
    if (error) throw new Error(error.message)
    const latest = rows?.[0]
    const now = Date.now()
    // The newest message, from a person, and new.
    if (!latest || latest.direction !== 'inbound' || !latest.gmail_thread_id) return false
    if (!latest.from_email || isAutomatedSender(latest.from_email)) return false
    if (now - new Date(latest.sent_at).getTime() > MAX_EMAIL_AGE_MS) return false
    const turns: Turn[] = rows.slice(1).map((r: { direction: string; body_text: string | null; snippet: string | null; sent_at: string }) => ({
      direction: r.direction, text: (r.body_text || r.snippet || '').trim(), at: r.sent_at,
    }))
    if (personActive(turns, now)) return false
    const text = (latest.body_text || latest.snippet || '').trim()
    if (!text) return false
    // Mailing lists and automatic answers: never reply to a robot.
    if (await isBulkOrAutomatic(gmail, latest.gmail_message_id)) return false
    if (!(await inboundAiAllowed(o.tenantId, `mail:${o.conversationId}`))) return false

    const subject = String(latest.subject || '').trim()
    const reply = await writeReply(db, {
      tenantId: o.tenantId, channel: 'email', settings, transcript: transcriptOf(turns),
      message: subject ? `Subject: ${subject}\n\n${text}` : text,
    })
    if (!reply) return false

    const id = await claimAndSend(db, {
      tenantId: o.tenantId, channel: 'email', conversationId: o.conversationId, sourceMessageId: latest.gmail_message_id, reply,
      send: async () => {
        const raw = buildRawEmail({
          to: [latest.from_email],
          subject: /^re:/i.test(subject) ? subject : `Re: ${subject || 'Group day tours'}`,
          html: groupToursEmailHtml(reply, settings.url),
          threading: await replyHeaders(gmail, latest.gmail_thread_id),
        })
        // The mailbox sync files the sent message, as it does any other.
        const { data } = await gmail.users.messages.send({ userId: 'me', requestBody: { raw, threadId: latest.gmail_thread_id } })
        return { ok: true, id: data.id ?? null }
      },
    })
    if (id === false) return false
    await tellTeam(o.tenantId, `group-tours:${o.conversationId}`, 'new_email', latest.from_name || latest.from_email, '/inbox?channel=email')
    return true
  } catch (err) {
    console.error('group tours answer (email) failed:', err instanceof Error ? err.message : err)
    return false
  }
}

async function isBulkOrAutomatic(gmail: gmail_v1.Gmail, messageId: string): Promise<boolean> {
  const { data } = await gmail.users.messages.get({
    userId: 'me', id: messageId, format: 'metadata', metadataHeaders: ['List-Unsubscribe', 'List-Id', 'Precedence', 'Auto-Submitted'],
  })
  const h = (n: string) => data.payload?.headers?.find(x => x.name?.toLowerCase() === n)?.value?.trim().toLowerCase() ?? ''
  return Boolean(h('list-unsubscribe') || h('list-id') || /bulk|list|junk|auto/.test(h('precedence')) || (h('auto-submitted') && h('auto-submitted') !== 'no'))
}

async function tellTeam(tenantId: string, key: string, type: string, who: string, link: string): Promise<void> {
  try {
    await notifyTeam({
      tenant_id: tenantId, dedupe_key: key, type,
      title: `Copilot answered ${who} about group day tours`,
      message: 'Sent automatically. Read the conversation in case they asked for anything else.',
      link,
    })
  } catch (err) {
    console.error('group tours bell failed:', err instanceof Error ? err.message : err)
  }
}
