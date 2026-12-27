// ============================================
// Noticing an extra nobody added
// ============================================
// Runs after a customer's message is stored. Only for a customer with a trip
// still ahead, so ordinary enquiries cost nothing. It saves a suggestion and,
// for a yes, rings the bell. It never prices, sells or sends anything.
// Best-effort: a failure here must not touch the message itself.

import { billTo } from '@/lib/ai/usage'
import { createMessageWithRetry, replyText } from '@/lib/ai/anthropic-client'
import { whatsappModel } from '@/lib/ai/models'
import { inboundAiAllowed } from '@/lib/ai-guard'
import { isAutomatedSender } from '@/lib/email/automated-senders'
import { notifyTeam } from '@/lib/notifications'
import { tenantToday } from '@/lib/tenant-today'
import { messageWords } from '@/lib/whatsapp/transcript'
import { chatBookings, type ChatCustomer, type Db } from './bookings'
import { buildExtrasPrompt, readExtrasAnswer, type KnownLine } from './read'

const MAX_MESSAGE_CHARS = 6_000
/** Mail found later than this was handled before we saw it. */
export const MAX_EMAIL_AGE_MS = 48 * 3_600_000

interface Incoming {
  tenantId: string
  channel: 'whatsapp' | 'email'
  conversationId: string
  messageId: string
  text: string
  transcript: string
  customer: ChatCustomer
  customerName: string | null
}

type Turn = { direction: string; text: string }
const transcriptOf = (turns: Turn[]) =>
  turns.filter(t => t.text).slice(0, 10).reverse()
    .map(t => `${t.direction === 'inbound' ? 'Customer' : 'Agency'}: ${t.text.slice(0, 600)}`).join('\n')

export async function noticeExtras(db: Db, m: Incoming): Promise<number> {
  const text = m.text.trim().slice(0, MAX_MESSAGE_CHARS)
  if (!text) return 0
  const today = await tenantToday(db as never, m.tenantId)
  // Two trips ahead: the nearest. The person adding it sees which and can change it.
  const booking = (await chatBookings(db, m.tenantId, m.customer, today))[0]
  if (!booking) return 0
  if (!(await inboundAiAllowed(m.tenantId, `extras:${m.conversationId}`))) return 0

  const [extras, open, services] = await Promise.all([
    db.from('booking_extras').select('id, title, status').eq('tenant_id', m.tenantId).eq('booking_id', booking.id)
      .not('status', 'in', '(declined,withdrawn)').limit(40),
    db.from('booking_extra_suggestions').select('id, title, agreed, extra_id').eq('tenant_id', m.tenantId).eq('booking_id', booking.id)
      .eq('status', 'open').limit(20),
    booking.itinerary_id
      ? db.from('itinerary_services').select('service_name').eq('itinerary_id', booking.itinerary_id).limit(80)
      : Promise.resolve({ data: [] }),
  ])
  // Without knowing what is already there, every answer could be a repeat.
  if (extras.error || open.error) throw new Error((extras.error ?? open.error).message)

  type Row = { id: string; title: string; status?: string; agreed?: boolean; extra_id?: string | null }
  const waitingYes = new Set((open.data as Row[]).map(s => s.extra_id).filter(Boolean))
  const known: KnownLine[] = [
    ...(extras.data as Row[]).map((e): KnownLine => ({
      kind: e.status === 'offered' && !waitingYes.has(e.id) ? 'offer' : 'listed', id: e.id, title: e.title,
    })),
    ...(open.data as Row[]).filter(s => !s.extra_id).map((s): KnownLine => ({ kind: 'noticed', id: s.id, title: s.title, agreed: s.agreed })),
  ]
  const included = [...new Set(((services.data ?? []) as Array<{ service_name: string | null }>).map(s => s.service_name?.trim()).filter((s): s is string => !!s))]

  const { system, user } = buildExtrasPrompt({ tripName: booking.trip_name, included, known, transcript: m.transcript, message: text })
  const resp = await billTo(m.tenantId, 'Extras from chats', () => createMessageWithRetry({
    model: whatsappModel(), max_tokens: 4_000, system, messages: [{ role: 'user', content: user }],
  }))
  const found = readExtrasAnswer(replyText(resp), { known, message: text })

  let saved = 0
  const yes: string[] = []
  for (const f of found) {
    if (f.kind === 'yes' && f.line.kind === 'noticed') {
      const { error } = await db.from('booking_extra_suggestions').update({ agreed: true, words: f.words })
        .eq('id', f.line.id).eq('tenant_id', m.tenantId).eq('status', 'open')
      if (error) { console.error('extras from chat: not updated', error.message); continue }
    } else {
      const { error } = await db.from('booking_extra_suggestions').insert({
        tenant_id: m.tenantId, booking_id: booking.id, channel: m.channel, conversation_id: m.conversationId,
        source_message_id: m.messageId, words: f.words,
        title: f.kind === 'yes' ? f.line.title : f.title,
        agreed: f.kind === 'yes' || f.agreed,
        extra_id: f.kind === 'yes' ? f.line.id : null,
      })
      if (error) {
        // 23505: it is already waiting.
        if (error.code !== '23505') console.error('extras from chat: not saved', error.message)
        continue
      }
    }
    saved++
    if (f.kind === 'yes' || f.agreed) yes.push(f.kind === 'yes' ? f.line.title : f.title)
  }

  if (yes.length) {
    try {
      await notifyTeam({
        tenant_id: m.tenantId,
        dedupe_key: `extra-chat:${booking.id}`,
        type: m.channel === 'whatsapp' ? 'whatsapp_new_message' : 'new_email',
        title: `${m.customerName || 'A customer'} said yes to an extra`,
        message: `${yes.join(', ')}. Not on ${booking.booking_number || 'the booking'} yet.`,
        link: `/bookings/${booking.id}`,
      })
    } catch (err) {
      console.error('extras from chat: bell failed', err instanceof Error ? err.message : err)
    }
  }
  return saved
}

export async function noticeExtrasOnWhatsApp(db: Db, o: {
  tenantId: string; conversationId: string; messageSid: string; text: string
}): Promise<void> {
  try {
    const { data: conv } = await db.from('whatsapp_conversations').select('client_id, client_name, phone_number')
      .eq('id', o.conversationId).eq('tenant_id', o.tenantId).maybeSingle()
    if (!conv) return
    const { data: rows, error } = await db.from('whatsapp_messages')
      .select('message_sid, direction, message_body, message_text, metadata')
      .eq('tenant_id', o.tenantId).eq('conversation_id', o.conversationId)
      .order('sent_at', { ascending: false }).limit(12)
    if (error) throw new Error(error.message)
    const turns = (rows ?? []).filter((r: { message_sid: string }) => r.message_sid !== o.messageSid)
      .map((r: { direction: string }) => ({ direction: r.direction, text: messageWords(r as never) }))
    await noticeExtras(db, {
      tenantId: o.tenantId, channel: 'whatsapp', conversationId: o.conversationId, messageId: o.messageSid, text: o.text,
      transcript: transcriptOf(turns),
      customer: { clientId: conv.client_id, phone: conv.phone_number }, customerName: conv.client_name,
    })
  } catch (err) {
    console.error('extras from chat (whatsapp) failed:', err instanceof Error ? err.message : err)
  }
}

export async function noticeExtrasByEmail(db: Db, o: { tenantId: string; conversationId: string }): Promise<void> {
  try {
    const { data: conv } = await db.from('unified_conversations').select('client_id, contact_name, contact_email')
      .eq('id', o.conversationId).eq('tenant_id', o.tenantId).maybeSingle()
    if (!conv) return
    const { data: rows, error } = await db.from('email_messages')
      .select('gmail_message_id, direction, from_email, subject, body_text, snippet, sent_at')
      .eq('tenant_id', o.tenantId).eq('unified_conversation_id', o.conversationId)
      .order('sent_at', { ascending: false }).limit(10)
    if (error) throw new Error(error.message)
    const latest = rows?.[0]
    if (!latest?.gmail_message_id || latest.direction !== 'inbound' || isAutomatedSender(latest.from_email)) return
    if (Date.now() - new Date(latest.sent_at).getTime() > MAX_EMAIL_AGE_MS) return
    const words = (r: { body_text: string | null; snippet: string | null }) => (r.body_text || r.snippet || '').trim()
    await noticeExtras(db, {
      tenantId: o.tenantId, channel: 'email', conversationId: o.conversationId, messageId: latest.gmail_message_id,
      text: latest.subject ? `Subject: ${latest.subject}\n\n${words(latest)}` : words(latest),
      transcript: transcriptOf(rows.slice(1).map((r: { direction: string; body_text: string | null; snippet: string | null }) => ({ direction: r.direction, text: words(r) }))),
      customer: { clientId: conv.client_id, email: conv.contact_email }, customerName: conv.contact_name,
    })
  } catch (err) {
    console.error('extras from chat (email) failed:', err instanceof Error ? err.message : err)
  }
}
