// ============================================
// The website chat: kept, answered, and sent on when they have left
// ============================================
// Migration 565 (docs/integrations/WEBSITE-CHAT.md). The website's calls and
// the team's answers meet here. Everything is written by the service role, so
// every read and write names the company.

import { msg } from '@/lib/i18n/core'
import type { SupabaseClient } from '@supabase/supabase-js'
import { findOrCreateLead } from '@/lib/clients/find-or-create-lead'
import { mapLanguageToLabel, splitName } from '@/lib/concierge-brief-schema'
import { bellSnippet } from '@/lib/notifications'
import { sendMail, type SendMailInput, type SendMailResult } from '@/lib/email-send'
import { resolveSender } from '@/lib/tenant-email-domain'
import { messageEmailHtml } from '@/lib/supplier-reply-link'
import { sendWhatsAppMessage } from '@/lib/whatsapp'
import type { SiteChat } from './payload'

export type ChatMode = 'ai' | 'team'
export interface TeamReply { id: string; content: string; sender_name: string | null; created_at: string }
export interface ChatAnswer { known: boolean; mode: ChatMode; replies: TeamReply[] }
/** Runs work once the website has its answer: the visitor waits for the answer, not for this. */
export type Later = (work: () => Promise<unknown>) => void
interface Bell { tenant_id: string; dedupe_key: string; type: string; title: string; message: string; link: string }

interface ChatRow {
  id: string; unified_conversation_id: string | null; mode: ChatMode
  visitor_name: string | null; visitor_email: string | null; visitor_phone: string | null; wants_person_at: string | null
}
const CHAT = 'id, unified_conversation_id, mode, visitor_name, visitor_email, visitor_phone, wants_person_at'
export const ERASED = '[deleted by the visitor]'

const must = <T,>(what: string, r: { data: T; error: { message: string } | null }): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`)
  return r.data
}

/** The person's place in the inbox, and their client: found by email, else phone, else new. */
async function conversationFor(db: SupabaseClient, tenantId: string, who: { name: string | null; email: string | null; phone: string | null; language: 'en' | 'es' }): Promise<string> {
  const { first_name, last_name } = splitName(who.name)
  const clientId = await findOrCreateLead(db, tenantId, { email: who.email, phone: who.phone }, {
    first_name, last_name, email: who.email, phone: who.phone,
    nationality: 'Unknown', status: 'lead', client_type: 'individual', passport_type: 'other',
    preferred_language: mapLanguageToLabel(who.language), client_source: 'concierge', vip_status: false,
  }, '[website chat]')
  const id = must('inbox conversation', await db.rpc('find_or_create_unified_conversation', {
    p_tenant_id: tenantId, p_email: who.email, p_phone: who.phone, p_name: who.name ?? who.email ?? who.phone,
  })) as string
  // Linked by the database when it can be (link_conversation_to_client); a
  // number without its country needs this.
  if (clientId) must('client link', await db.from('unified_conversations').update({ client_id: clientId }).eq('id', id).eq('tenant_id', tenantId).is('client_id', null))
  return id
}

/**
 * Keeps what the website sent and says who answers now, with the team's
 * answers the website does not have. A visitor without an email or a phone
 * number is not kept (owner, 2026-12-28).
 *
 * The visitor waits for this before the AI answers, and the website gives up
 * after 4 seconds. Every trip to the database counts: what does not depend on
 * each other goes together, and what the answer does not need goes to `later`.
 */
export async function recordSiteChat(
  db: SupabaseClient, tenantId: string, brand: string | null, sent: SiteChat, deps: {
    notify: (bell: Bell) => Promise<unknown>; later: Later
    /** Read before; it only has to be true before anything is written. */
    allowed?: Promise<boolean>
  },
): Promise<ChatAnswer | null> {
  const now = new Date().toISOString()
  const find = async () => must('chat', await db.from('website_chats').select(CHAT).eq('tenant_id', tenantId).eq('site_conversation_id', sent.conversationId).maybeSingle()) as ChatRow | null
  const [allowed, found] = await Promise.all([deps.allowed ?? true, find()])
  if (!allowed) return null
  let chat = found
  const later = (what: string, work: () => Promise<unknown>) => deps.later(() => work().catch(e => console.error(`website chat: ${what}:`, e instanceof Error ? e.message : e)))

  if (sent.deleted) {
    if (chat) {
      must('chat to erase', await db.from('website_chat_messages').update({ content: ERASED }).eq('chat_id', chat.id).eq('tenant_id', tenantId))
      must('chat to erase', await db.from('website_chats').update({ visitor_name: null, visitor_email: null, visitor_phone: null, last_seen_at: null }).eq('id', chat.id).eq('tenant_id', tenantId))
    }
    return { known: false, mode: 'ai', replies: [] }
  }
  if (!chat && !sent.email && !sent.phone) return { known: false, mode: 'ai', replies: [] }

  const isNew = !chat
  let madeHere = false
  const who = {
    name: sent.name ?? chat?.visitor_name ?? null, email: sent.email ?? chat?.visitor_email ?? null,
    phone: sent.phone ?? chat?.visitor_phone ?? null, language: sent.language,
  }
  if (!chat) {
    const { data, error } = await db.from('website_chats').insert({
      tenant_id: tenantId, site_conversation_id: sent.conversationId, brand, language: sent.language,
      unified_conversation_id: await conversationFor(db, tenantId, who), visitor_name: who.name, visitor_email: who.email, visitor_phone: who.phone,
    }).select(CHAT).maybeSingle()
    // 23505: two calls at once; the other one made it.
    if (error && error.code !== '23505') throw new Error(`chat: ${error.message}`)
    madeHere = !!data
    chat = (data as ChatRow | null) ?? await find()
    if (!chat) throw new Error('chat: not saved')
  } else if (who.name !== chat.visitor_name || who.email !== chat.visitor_email || who.phone !== chat.visitor_phone || !chat.unified_conversation_id) {
    // They told us more. An email or number nobody had fills the gap; what is there stays.
    const conversationId = chat.unified_conversation_id ?? await conversationFor(db, tenantId, who)
    must('chat', await db.from('website_chats').update({ visitor_name: who.name, visitor_email: who.email, visitor_phone: who.phone, unified_conversation_id: conversationId }).eq('id', chat.id).eq('tenant_id', tenantId))
    chat = { ...chat, unified_conversation_id: conversationId }
    later('contact not added', () => fillGaps(db, tenantId, conversationId, who))
  }

  const chatId = chat.id
  const askedNow = sent.wantsPerson && !chat.wants_person_at
  // One after the other: both make the database count the conversation again,
  // and at once the later count could miss the new message.
  const keep = async () => {
    const added = !sent.messages.length ? [] : must('messages', await db.from('website_chat_messages').upsert(
      sent.messages.map(m => ({ tenant_id: tenantId, chat_id: chatId, site_message_id: m.id, author: m.author, content: m.content, created_at: m.at })),
      { onConflict: 'chat_id,site_message_id', ignoreDuplicates: true },
    ).select('author, content, created_at')) as Array<{ author: string; content: string; created_at: string }>
    if (sent.received.length) {
      must('received answers', await db.from('website_chat_messages').update({ delivered_at: now }).eq('chat_id', chatId).eq('tenant_id', tenantId)
        .eq('author', 'team').is('delivered_at', null).in('id', sent.received))
    }
    return added
  }
  const seen = async () => {
    if (sent.present || askedNow) must('chat', await db.from('website_chats').update({ ...(sent.present ? { last_seen_at: now } : {}), ...(askedNow ? { wants_person_at: now } : {}) }).eq('id', chatId).eq('tenant_id', tenantId))
  }
  const [added] = await Promise.all([keep(), seen()])

  const wrote = added.filter(m => m.author === 'visitor').sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)).pop()
  const conversationId = chat.unified_conversation_id
  if (wrote && conversationId) {
    // Somebody writing is not an archived matter.
    later('conversation still archived', async () => must('inbox conversation', await db.from('unified_conversations').update({ status: 'active' }).eq('id', conversationId).eq('tenant_id', tenantId).eq('status', 'archived')))
  }
  // While the AI answers, the bell rings once; then for every message that waits for a person.
  if (isNew || askedNow || (wrote && chat.mode === 'team')) {
    const name = who.name ?? who.email ?? who.phone ?? 'A visitor'
    later('the bell did not ring', () => deps.notify({
      tenant_id: tenantId, dedupe_key: `webchat:${chatId}`, type: 'website_chat',
      title: askedNow ? `${name} asks for a person in the website chat` : isNew ? `${name} is in the website chat` : `${name} wrote in the website chat`,
      message: bellSnippet(wrote?.content ?? 'Open the chat to answer.'),
      link: `/inbox?channel=all&id=${conversationId ?? ''}`,
    }))
  }

  // Nobody has answered a chat that is a moment old.
  if (madeHere) return { known: true, mode: 'ai', replies: [] }
  // Read again: the team may have answered while this ran.
  const [answers, current] = await Promise.all([
    db.from('website_chat_messages').select('id, content, sender_name, created_at').eq('chat_id', chatId).eq('tenant_id', tenantId)
      .eq('author', 'team').is('delivered_at', null).order('created_at').limit(100),
    db.from('website_chats').select('mode').eq('id', chatId).single(),
  ])
  return { known: true, mode: (must('chat', current) as { mode: ChatMode }).mode, replies: must('team answers', answers) as TeamReply[] }
}

async function fillGaps(db: SupabaseClient, tenantId: string, conversationId: string, who: { email: string | null; phone: string | null }) {
  for (const [column, value] of [['contact_email', who.email], ['contact_phone', who.phone]] as const) {
    if (!value) continue
    const { error } = await db.from('unified_conversations').update({ [column]: value }).eq('id', conversationId).eq('tenant_id', tenantId).is(column, null)
    // 23505: another conversation has it. The chat still knows both.
    if (error && error.code !== '23505') console.error('website chat: contact not added:', error.message)
  }
  const { data } = await db.from('unified_conversations').select('client_id').eq('id', conversationId).eq('tenant_id', tenantId).maybeSingle()
  if (!data?.client_id) return
  for (const [column, value] of [['email', who.email], ['phone', who.phone]] as const) {
    if (value) await db.from('clients').update({ [column]: value }).eq('id', data.client_id).eq('tenant_id', tenantId).is(column, null)
  }
}

// ------------------------------------------------ answers to somebody who left

export type Away = { channel: 'email' | 'whatsapp' } | { channel: 'none'; error: string }
interface AwayReply {
  id: string; tenant_id: string; content: string; sender_name: string | null
  visitor_name: string | null; visitor_email: string | null; visitor_phone: string | null; language: string | null
}
interface Send {
  mail: (m: SendMailInput) => Promise<SendMailResult>
  whatsapp: (m: { to: string; body: string; tenantId: string; chat: 'save' }) => Promise<{ success: boolean; error?: string }>
}
const LIVE: Send = { mail: sendMail, whatsapp: sendWhatsAppMessage }

async function sendAway(db: SupabaseClient, r: AwayReply, send: Send): Promise<Away> {
  const tenant = must('company', await db.from('tenants').select('company_name, contact_email, email_domain, email_from_local, email_domain_status').eq('id', r.tenant_id).maybeSingle())
  const company = tenant?.company_name ?? ''
  const es = r.language === 'es'
  let why = ''
  if (r.visitor_email) {
    const about = es ? `Respuesta de ${company} a su chat` : `${company} answered your chat`
    const foot = es ? 'Escribió en el chat de nuestra web. Puede responder a este correo.' : 'You wrote in the chat on our website. You can answer this email.'
    const mail = await send.mail({
      to: r.visitor_email, subject: about,
      html: messageEmailHtml(`${r.content}\n\n${[r.sender_name, company].filter(Boolean).join(', ')}\n\n${foot}`),
      from: resolveSender(tenant, process.env.RESEND_FROM_EMAIL ?? '').from,
      ...(tenant?.contact_email ? { replyTo: tenant.contact_email } : {}),
    })
    if (mail.success) return { channel: 'email' }
    why = `Email: ${mail.error ?? 'not sent'}`
  }
  // Without the country nobody knows whose number it is.
  if (r.visitor_phone?.startsWith('+')) {
    const sent = await send.whatsapp({ to: r.visitor_phone, body: r.content, tenantId: r.tenant_id, chat: 'save' })
    if (sent.success) return { channel: 'whatsapp' }
    why = [why, `WhatsApp: ${sent.error ?? 'not sent'}`].filter(Boolean).join(' ')
  } else if (r.visitor_phone) why = [why, 'Their phone number has no country code, so WhatsApp cannot be used.'].filter(Boolean).join(' ')
  return { channel: 'none', error: why || msg('They left no email or phone number.') }
}

/**
 * Sends answers outside the chat when the visitor has left: this one now, or
 * (no id) all that waited. Each is given out once (claim_away_replies), so
 * nobody gets one twice. Null when they are on the page: it shows there.
 */
export async function sendAwayReplies(db: SupabaseClient, messageId: string | null, send: Send = LIVE): Promise<Away[]> {
  const claimed = must('answers to send', await db.rpc('claim_away_replies', { p_message_id: messageId })) as AwayReply[] | null
  return Promise.all((claimed ?? []).map(async r => {
    const away = await sendAway(db, r, send).catch((e): Away => {
      console.error('website chat: answer not sent:', e instanceof Error ? e.message : e)
      return { channel: 'none', error: msg('It could not be sent.') }
    })
    const { error } = await db.from('website_chat_messages').update({ away_channel: away.channel, away_error: away.channel === 'none' ? away.error : null }).eq('id', r.id).eq('tenant_id', r.tenant_id)
    if (error) console.error('website chat: how the answer went is not saved:', error.message)
    return away
  }))
}
