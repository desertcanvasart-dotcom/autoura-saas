// ============================================
// Reading the chats that have gone quiet (migration 560)
// ============================================
// Rides the events worker's tick. A message puts its chat in chat_readings
// for a minute later; here the due ones are read and what is found becomes
// suggestions on the request the chat is about. Nothing is sent, and nothing
// a person confirmed is changed (save_request_reading sees to that).

import type { SupabaseClient } from '@supabase/supabase-js'
import { createMessageWithRetry, replyText } from '@/lib/ai/anthropic-client'
import { whatsappModel } from '@/lib/ai/models'
import { billTo } from '@/lib/ai/usage'
import { inboundAiAllowed } from '@/lib/ai-guard'
import { tenantToday } from '@/lib/tenant-today'
import { messageWords, transcriptOf } from '@/lib/whatsapp/transcript'
import { photoLine, photoRead } from '@/lib/whatsapp/photo-text'
import { stretchesOf, type RequestRow, type Stretch } from '@/lib/sales/chat-request'
import { chatText, ownWords, readAnswer, readingPrompt, READING_SCHEMA, type Turn } from './read'
import type { CardEntries, CardField, CardValue } from './fields'

const PER_TICK = 3
const MAX_TRIES = 4
const MAX_MESSAGES = 40
const RETRY_MINUTES = 2
/** Over the company's or the chat's hourly AI limit: later. */
const LIMIT_MINUTES = 15
/** How long a voice note may take to become text before the chat is read without it. */
const VOICE_WAIT_MS = 5 * 60_000

export interface Reading { conversation_id: string; tenant_id: string; due_at: string; tries: number }
export type Outcome = 'read' | 'nothing' | 'later' | 'limit'

/** The chats to read now. The caller reads them after it has answered. */
export async function claimReadings(db: SupabaseClient): Promise<Reading[]> {
  const { data, error } = await db.rpc('claim_chat_readings', { p_limit: PER_TICK })
  if (error) throw new Error(`chats to read: ${error.message}`)
  return (data ?? []) as Reading[]
}

const values = (v: unknown): Partial<Record<CardField, CardValue>> =>
  Object.fromEntries(Object.entries((v ?? {}) as CardEntries).map(([k, e]) => [k, e!.value]))

/** The messages of one part of a chat, newest MAX_MESSAGES. */
async function turnsOf(db: SupabaseClient, tenantId: string, part: Stretch, whatsappId: string | null): Promise<{ turns: Turn[]; voicePending: boolean }> {
  let emails = db.from('email_messages').select('direction, sent_at, subject, body_text, snippet').eq('tenant_id', tenantId).eq('unified_conversation_id', part.conversationId)
  let chats = db.from('whatsapp_messages').select('direction, sent_at, message_body, message_text, media_type, metadata, status').eq('tenant_id', tenantId).eq('conversation_id', whatsappId ?? '')
  if (part.from) { emails = emails.gte('sent_at', part.from); chats = chats.gte('sent_at', part.from) }
  if (part.to) { emails = emails.lt('sent_at', part.to); chats = chats.lt('sent_at', part.to) }
  let site = db.from('website_chat_messages').select('direction, created_at, content, chat:website_chats!inner(unified_conversation_id)').eq('tenant_id', tenantId).eq('chat.unified_conversation_id', part.conversationId)
  if (part.from) site = site.gte('created_at', part.from)
  if (part.to) site = site.lt('created_at', part.to)
  const [mail, wa, web] = await Promise.all([
    emails.order('sent_at', { ascending: false }).limit(MAX_MESSAGES),
    whatsappId ? chats.order('sent_at', { ascending: false }).limit(MAX_MESSAGES) : Promise.resolve({ data: [], error: null }),
    site.order('created_at', { ascending: false }).limit(MAX_MESSAGES),
  ])
  const failed = mail.error ?? wa.error ?? web.error
  if (failed) throw new Error(`messages: ${failed.message}`)
  const side = (d: string | null): Turn['direction'] => (d === 'inbound' ? 'inbound' : 'outbound')
  type Wa = { direction: string | null; sent_at: string; message_body: string | null; message_text: string | null; media_type: string | null; metadata: unknown; status: string | null }
  let voicePending = false
  const turns: Turn[] = [
    ...((mail.data ?? []) as Array<{ direction: string | null; sent_at: string; subject: string | null; body_text: string | null; snippet: string | null }>)
      .map(m => ({ direction: side(m.direction), at: m.sent_at, text: [m.subject, ownWords(m.body_text || m.snippet || '')].filter(Boolean).join('\n') })),
    ...((web.data ?? []) as unknown as Array<{ direction: string; created_at: string; content: string }>).map(m => ({ direction: side(m.direction), at: m.created_at, text: m.content })),
    // A message that never reached the customer is not part of the chat.
    ...((wa.data ?? []) as Wa[]).filter(m => m.status !== 'failed').map(m => {
      if ((m.media_type || '').startsWith('audio/') && transcriptOf(m.metadata)?.status === 'pending' && Date.now() - Date.parse(m.sent_at) < VOICE_WAIT_MS) voicePending = true
      const photo = photoRead(m.metadata) ? photoLine(m.metadata) : ''
      return { direction: side(m.direction), at: m.sent_at, text: [messageWords(m), photo].filter(Boolean).join('\n') }
    }),
  ]
  return { turns, voicePending }
}

/** Reads one chat. Throws when it could not be read. */
export async function readChat(db: SupabaseClient, r: Reading): Promise<Outcome> {
  const [feature, now] = await Promise.all([
    db.from('tenant_features').select('reads_requests').eq('tenant_id', r.tenant_id).maybeSingle(),
    db.from('conversation_requests').select('case_id').eq('conversation_id', r.conversation_id).eq('tenant_id', r.tenant_id).order('from_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  if (feature.error ?? now.error) throw new Error((feature.error ?? now.error)!.message)
  const caseId = now.data?.case_id as string | undefined
  if (!feature.data?.reads_requests || !caseId) return 'nothing'

  const [request, card] = await Promise.all([
    db.from('sales_cases').select('closed_as, booking_id').eq('id', caseId).eq('tenant_id', r.tenant_id).maybeSingle(),
    db.from('request_cards').select('details, dismissed').eq('case_id', caseId).eq('tenant_id', r.tenant_id).maybeSingle(),
  ])
  if (request.error ?? card.error) throw new Error((request.error ?? card.error)!.message)
  // Booked or closed: there is no request to fill in any more.
  if (!request.data || request.data.closed_as || request.data.booking_id) return 'nothing'

  // Everything said about this request, in email and WhatsApp alike: a detail
  // from last week's email must not undo what they wrote on WhatsApp today.
  const about = await db.from('conversation_requests').select('conversation_id').eq('case_id', caseId).eq('tenant_id', r.tenant_id)
  if (about.error) throw new Error(about.error.message)
  const ids = [...new Set((about.data as Array<{ conversation_id: string }>).map(x => x.conversation_id))]
  const [rows, talks] = await Promise.all([
    db.from('conversation_requests').select('conversation_id, case_id, from_at').in('conversation_id', ids).eq('tenant_id', r.tenant_id),
    db.from('unified_conversations').select('id, whatsapp_conversation_id').in('id', ids).eq('tenant_id', r.tenant_id),
  ])
  if (rows.error ?? talks.error) throw new Error((rows.error ?? talks.error)!.message)
  const whatsapp = new Map((talks.data as Array<{ id: string; whatsapp_conversation_id: string | null }>).map(t => [t.id, t.whatsapp_conversation_id]))
  const parts = await Promise.all(stretchesOf(rows.data as RequestRow[], caseId).map(p => turnsOf(db, r.tenant_id, p, whatsapp.get(p.conversationId) ?? null)))
  const turns = parts.flatMap(p => p.turns).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, MAX_MESSAGES)
  const voicePending = parts.some(p => p.voicePending)
  if (voicePending) return 'later'
  if (!turns.some(t => t.direction === 'inbound' && t.text.trim())) return 'nothing'
  if (!(await inboundAiAllowed(r.tenant_id, `card:${r.conversation_id}`))) return 'limit'

  const { system, user } = readingPrompt({
    today: await tenantToday(db as never, r.tenant_id), chat: chatText(turns),
    confirmed: values(card.data?.details), dismissed: (card.data?.dismissed ?? {}) as Partial<Record<CardField, CardValue>>,
  })
  const reply = await billTo(r.tenant_id, 'Request cards', () => createMessageWithRetry({
    model: whatsappModel(), max_tokens: 8_000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: READING_SCHEMA } },
    system, messages: [{ role: 'user', content: user }],
  }))
  if (reply.stop_reason !== 'end_turn') throw new Error(`the answer stopped: ${reply.stop_reason}`)
  const answer = readAnswer(replyText(reply), turns)
  if (!answer) throw new Error('the answer could not be read')
  if (!answer.asking) {
    // A supplier or a seller: nothing to suggest, and what was suggested before goes.
    const { error } = await db.from('request_cards').upsert(
      { case_id: caseId, tenant_id: r.tenant_id, suggested: {}, read_at: new Date().toISOString(), read_failed_at: null }, { onConflict: 'case_id' })
    if (error) throw new Error(`saving: ${error.message}`)
    return 'read'
  }
  const { error } = await db.rpc('save_request_reading', { p_tenant_id: r.tenant_id, p_case_id: caseId, p_found: answer.found })
  if (error) throw new Error(`saving: ${error.message}`)
  return 'read'
}

/** Reads one claimed chat and takes it off the list, or puts it back for later. */
export async function processReading(db: SupabaseClient, r: Reading): Promise<void> {
  let wait: number | null = null
  let failed = false
  try {
    const outcome = await readChat(db, r)
    wait = outcome === 'limit' ? LIMIT_MINUTES : outcome === 'later' ? 1 : null
  } catch (e) {
    failed = true
    console.error(`request card: chat ${r.conversation_id} not read (try ${r.tries}):`, e instanceof Error ? e.message : e)
    if (r.tries < MAX_TRIES) wait = RETRY_MINUTES
    else await markFailed(db, r)
  }
  // Waiting is not a failed try. Only while nobody wrote meanwhile: a new message has moved due_at.
  const mine = wait === null
    ? db.from('chat_readings').delete().eq('conversation_id', r.conversation_id).eq('due_at', r.due_at)
    : db.from('chat_readings').update({ due_at: new Date(Date.now() + wait * 60_000).toISOString(), ...(failed ? {} : { tries: 0 }) }).eq('conversation_id', r.conversation_id).eq('due_at', r.due_at)
  const { error } = await mine
  if (error) console.error('request card: the waiting list was not updated:', error.message)
}

/** Given up: the card says so, with a button to try again. */
async function markFailed(db: SupabaseClient, r: Reading): Promise<void> {
  const { data } = await db.from('conversation_requests').select('case_id').eq('conversation_id', r.conversation_id).eq('tenant_id', r.tenant_id)
    .order('from_at', { ascending: false }).limit(1).maybeSingle()
  if (!data) return
  const { error } = await db.from('request_cards').upsert({ case_id: data.case_id, tenant_id: r.tenant_id, read_failed_at: new Date().toISOString() }, { onConflict: 'case_id' })
  if (error) console.error('request card: the failure was not saved:', error.message)
}
