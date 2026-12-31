// ============================================
// What the app sends a customer shows in their WhatsApp chat
// ============================================
// A quote sent from the quote page reached the customer, who read it and
// answered it, and the chat showed only the answer: the quote, invoice,
// contract, receipt, reminder… senders recorded the send in whatsapp_outbound
// and never in the chat (found live 2026-12-08). sendWhatsAppMessage
// (lib/whatsapp) now calls this for every send marked chat: 'save'.
//
// Best-effort throughout: the message has already gone, so nothing here may
// turn the send into a failure — the sender would send it twice.

import { randomUUID } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase-server'
import { conversationPhoneKeys, isWhatsAppUserId, toConversationPhone } from '@/lib/whatsapp-phone'
import { currentUserId } from '@/lib/whatsapp-outbound'
import { assignOnReply } from '@/lib/inbox/who-replied'
import { mapTwilioStatus, previousStatusesFor } from '@/lib/whatsapp-status'
import { safeFileName } from '@/lib/whatsapp/attachments'
import { outboundFilePath, uploadWhatsAppMedia } from '@/lib/whatsapp/voice-note-storage'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- as lib/whatsapp-outbound
type Db = any

export interface ChatRecord {
  tenantId: string
  messageSid: string
  /** The number it went to, in international form. */
  to: string
  /** The number as the caller had it — how the client's own record may spell it. */
  typedTo: string
  body: string
  mediaUrl?: string
}

export async function saveSendInChat(input: ChatRecord): Promise<void> {
  try {
    const db: Db = createAdminClient()
    const conversationId = await chatFor(db, input)
    if (!conversationId) return
    const sentBy = await currentUserId()
    const { data: row, error } = await db
      .from('whatsapp_messages')
      .insert({
        tenant_id: input.tenantId,
        conversation_id: conversationId,
        message_sid: input.messageSid,
        direction: 'outbound',
        message_body: input.body,
        status: 'sent',
        sent_at: new Date().toISOString(),
        sent_by: sentBy,
      })
      .select('id')
      .single()
    if (error) {
      // 23505: this message is already in the chat.
      if (error.code !== '23505') console.error('whatsapp-chat: send not saved in the chat', error.message)
      return
    }
    await assignOnReply(db, { tenantId: input.tenantId, userId: sentBy, channel: 'whatsapp', conversationId })
    await catchUpStatus(db, input.messageSid)
    if (input.mediaUrl) await keepFile(db, input.tenantId, row.id, input.mediaUrl)
  } catch (err) {
    console.error('whatsapp-chat: send not saved in the chat', err)
  }
}

/** The company's chat with this number, opened when there is none. */
async function chatFor(db: Db, input: ChatRecord): Promise<string | null> {
  const phone = toConversationPhone(input.to)
  if (!phone.startsWith('+') && !isWhatsAppUserId(phone)) return null
  const find = () => db
    .from('whatsapp_conversations')
    .select('id')
    .eq('tenant_id', input.tenantId)
    .in('phone_number', conversationPhoneKeys(phone))
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { data: existing, error: findError } = await find()
  if (findError) throw new Error(findError.message)
  if (existing) return existing.id

  const { data: clients } = await db
    .from('clients')
    .select('id, full_name')
    .eq('tenant_id', input.tenantId)
    .in('phone', [...new Set([input.typedTo, ...conversationPhoneKeys(phone)])])
    .limit(1)
  const client = clients?.[0] ?? null
  const { data: made, error } = await db
    .from('whatsapp_conversations')
    .insert({
      tenant_id: input.tenantId,
      phone_number: phone,
      client_id: client?.id ?? null,
      client_name: client?.full_name ?? null,
      status: 'active',
    })
    .select('id')
    .single()
  if (!error) return made.id
  // Opened by someone else in the same moment (one chat per number).
  if (error.code === '23505') return (await find()).data?.id ?? null
  throw new Error(error.message)
}

/** A receipt that came before the row was saved is only in whatsapp_outbound. */
async function catchUpStatus(db: Db, messageSid: string): Promise<void> {
  const { data } = await db.from('whatsapp_outbound').select('status').eq('message_sid', messageSid).maybeSingle()
  const status = mapTwilioStatus(data?.status)
  const replaceable = status ? previousStatusesFor(status) : []
  if (!replaceable.includes('sent')) return
  await db.from('whatsapp_messages').update({ status }).eq('message_sid', messageSid).in('status', replaceable)
}

/**
 * The chat's own copy of the PDF: the link it was sent with stops working
 * after a week. Only a file in our own storage is fetched.
 */
async function keepFile(db: Db, tenantId: string, rowId: string, url: string): Promise<void> {
  const own = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!own || new URL(url).origin !== new URL(own).origin) return
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`file not read: ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  const mime = (res.headers.get('content-type') || 'application/pdf').split(';')[0].trim()
  const name = safeFileName(decodeURIComponent(new URL(url).pathname.split('/').pop() ?? ''), mime)
  const path = outboundFilePath(tenantId, randomUUID(), name)
  const { error: upError } = await uploadWhatsAppMedia(db, path, bytes, { contentType: mime, upsert: false })
  if (upError) throw new Error(upError.message)
  const { error } = await db
    .from('whatsapp_messages')
    .update({ media_type: mime, media_storage_path: path, media_filename: name })
    .eq('id', rowId)
  if (error) throw new Error(error.message)
}
