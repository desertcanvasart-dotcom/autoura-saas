// ============================================================================
// WhatsApp on the shared number: whose message is it? (migration 549)
// ============================================================================
// A message to a company's OWN number is that company's (lib/whatsapp-tenant).
// On the platform's shared number nothing in the message names a company, and
// the webhook used to take whichever company had most recently spoken to the
// phone. That is a guess, and a wrong one shows a customer's message to
// another company.
//
// The rule (owner, 2026-12-26):
//   * exactly one company has ever had a conversation with this phone → file
//     it there;
//   * two or more, or none → HOLD it. It is kept in whatsapp_held_messages,
//     which only a super admin can see, until one of them says whose it is.
//     Never dropped, never guessed.
//
// A client record alone is not enough to file a message: only a conversation
// counts, because only a conversation shows the company and this phone have
// actually spoken on WhatsApp.

import { chatPhoneText, conversationPhoneKeys } from './whatsapp-phone'
import { toWhatsAppE164 } from './whatsapp-tenant'
import { noteConsent } from '@/lib/whatsapp-consent'
import { inboundIsBlocked } from './whatsapp-blocked'
import { createWhatsAppClient } from './whatsapp-inbound-client'
import { findClient } from './clients/find-or-create-lead'
import { supplierSender } from './whatsapp/supplier-sender'
import { notifyTeam, bellSnippet } from './notifications'

export type HoldReason = 'no_company' | 'several_companies'

export type SharedRouting =
  | { action: 'file'; tenantId: string }
  | { action: 'hold'; reason: HoldReason; candidates: string[] }

/**
 * Decide from the companies of every conversation this phone has (one entry
 * per conversation; repeats and blanks are fine). Pure.
 */
export function routeOnSharedNumber(conversationTenantIds: ReadonlyArray<string | null | undefined>): SharedRouting {
  const candidates = [...new Set(conversationTenantIds.filter((t): t is string => typeof t === 'string' && t !== ''))].sort()
  if (candidates.length === 1) return { action: 'file', tenantId: candidates[0] }
  return { action: 'hold', reason: candidates.length === 0 ? 'no_company' : 'several_companies', candidates }
}

export interface HeldInput {
  messageSid: string
  phoneNumber: string
  toNumber: string | null
  senderName: string | null
  body: string | null
  mediaUrl: string | null
  mediaStoragePath: string | null
  mediaType: string | null
  mediaFilename: string | null
}

// The new table is not in the generated types yet; the service client is used
// loosely here, and every query names its table and filters in full.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any

/** Every company that has a conversation with this phone, one entry per conversation. */
export async function conversationTenantsFor(db: Db, phoneNumber: string): Promise<string[]> {
  const { data, error } = await db
    .from('whatsapp_conversations')
    .select('tenant_id')
    .in('phone_number', conversationPhoneKeys(phoneNumber))
    .limit(1000)
  if (error) throw new Error(`shared-number conversation lookup: ${error.message}`)
  return ((data ?? []) as Array<{ tenant_id: string | null }>).map(r => r.tenant_id).filter((t): t is string => !!t)
}

/**
 * Keep a message nobody can be named for. 'held' the first time, 'duplicate'
 * when the provider delivered the same message again. Any other failure
 * throws, so the webhook asks the provider to deliver it again.
 */
export async function holdInboundMessage(
  db: Db,
  message: HeldInput,
  routing: Extract<SharedRouting, { action: 'hold' }>,
): Promise<'held' | 'duplicate'> {
  const { error } = await db.from('whatsapp_held_messages').insert({
    message_sid: message.messageSid,
    from_number: message.phoneNumber,
    to_number: message.toNumber,
    sender_name: message.senderName,
    message_body: message.body,
    media_url: message.mediaUrl,
    media_storage_path: message.mediaStoragePath,
    media_type: message.mediaType,
    media_filename: message.mediaFilename,
    reason: routing.reason,
    candidate_tenant_ids: routing.candidates,
  })
  if (!error) return 'held'
  if (error.code === '23505') return 'duplicate'
  throw new Error(`holding the message: ${error.message}`)
}

const HELD_COLUMNS = 'id, message_sid, from_number, to_number, sender_name, message_body, media_url, media_storage_path, media_type, media_filename, received_at, assigned_at'

export type AssignResult =
  | { ok: true; conversationId: string; tenantId: string }
  | { ok: false; status: number; error: string }

/**
 * A super admin gives a held message to a company. It is filed in that
 * company's conversation with the phone (opened if there is none, with the
 * sender as a prospect), keeping the time it arrived, and the company's team
 * is told. Who did it and when stay on the held row.
 *
 * Not done for a late message: the AI reply, drafts, and the other automatic
 * steps of a live delivery — it may be hours old.
 *
 * The row is claimed first (only one assignment can win) and released again
 * if filing fails, so a failure never leaves it marked assigned.
 */
export async function assignHeldMessage(
  db: Db,
  input: { heldId: string; tenantId: string; actor: { id: string; email: string | null } },
): Promise<AssignResult> {
  const { heldId, tenantId, actor } = input

  const { data: held, error: readError } = await db
    .from('whatsapp_held_messages').select(HELD_COLUMNS).eq('id', heldId).maybeSingle()
  if (readError) throw new Error(`reading the held message: ${readError.message}`)
  if (!held) return { ok: false, status: 404, error: 'That message is no longer in the list.' }
  if (held.assigned_at) return { ok: false, status: 409, error: 'That message was already assigned.' }

  const { data: tenant, error: tenantError } = await db
    .from('tenants').select('id').eq('id', tenantId).maybeSingle()
  if (tenantError) throw new Error(`reading the company: ${tenantError.message}`)
  if (!tenant) return { ok: false, status: 404, error: 'Company not found.' }

  if (await inboundIsBlocked(db as never, tenantId, held.from_number)) {
    return { ok: false, status: 409, error: 'That company has blocked this number, so the message cannot be filed there.' }
  }

  const assignedAt = new Date().toISOString()
  const { data: claimed, error: claimError } = await db
    .from('whatsapp_held_messages')
    .update({ assigned_tenant_id: tenantId, assigned_by: actor.id, assigned_by_email: actor.email, assigned_at: assignedAt })
    .eq('id', heldId)
    .is('assigned_at', null)
    .select('id')
  if (claimError) throw new Error(`assigning the message: ${claimError.message}`)
  if ((claimed ?? []).length !== 1) return { ok: false, status: 409, error: 'That message was already assigned.' }

  try {
    const conversation = await conversationFor(db, tenantId, held.from_number, held.sender_name)

    const { error: messageError } = await db.from('whatsapp_messages').insert({
      tenant_id: tenantId,
      conversation_id: conversation.id,
      message_sid: held.message_sid,
      direction: 'inbound',
      message_body: held.message_body,
      media_url: held.media_url,
      media_storage_path: held.media_storage_path,
      media_type: held.media_type,
      media_filename: held.media_filename,
      status: 'delivered',
      sent_at: held.received_at,
      business_number: toWhatsAppE164(held.to_number),
      metadata: { held_message_id: held.id, assigned_at: assignedAt },
    })
    // 23505: this delivery is already in a chat. Nothing more to store.
    if (messageError && messageError.code !== '23505') throw new Error(`storing the message: ${messageError.message}`)

    // A held STOP counts from when it was written. No notice: that was then.
    await noteConsent(tenantId, held.message_sid, held.message_body)

    const { error: linkError } = await db
      .from('whatsapp_held_messages').update({ assigned_conversation_id: conversation.id }).eq('id', heldId)
    if (linkError) console.error('Held WhatsApp message filed, but its conversation link was not saved:', linkError.message)

    try {
      await notifyTeam({
        tenant_id: tenantId,
        dedupe_key: `wa:${conversation.id}`,
        type: 'whatsapp_new_message',
        title: `New WhatsApp message from ${conversation.clientName || held.sender_name || chatPhoneText(held.from_number)}`,
        message: bellSnippet(held.message_body ?? '') || (held.media_url || held.media_storage_path ? '📎 Attachment' : ''),
        link: '/inbox?channel=whatsapp',
      })
    } catch (e) {
      console.error('WhatsApp bell notification failed:', (e as Error).message)
    }

    return { ok: true, conversationId: conversation.id, tenantId }
  } catch (error) {
    // Released: still waiting, and assignable again.
    const { error: releaseError } = await db
      .from('whatsapp_held_messages')
      .update({ assigned_tenant_id: null, assigned_by: null, assigned_by_email: null, assigned_at: null, assigned_conversation_id: null })
      .eq('id', heldId)
    if (releaseError) console.error('A held WhatsApp message could not be released after a failed assignment:', releaseError.message)
    throw error
  }
}

/** The company's conversation with this phone; opened when there is none, with the sender as a prospect unless they are a supplier. */
async function conversationFor(
  db: Db, tenantId: string, phoneNumber: string, senderName: string | null,
): Promise<{ id: string; clientName: string | null }> {
  const find = async () => {
    const { data, error } = await db
      .from('whatsapp_conversations')
      .select('id, client_name')
      .eq('tenant_id', tenantId)
      .in('phone_number', conversationPhoneKeys(phoneNumber))
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (error) throw new Error(`conversation lookup: ${error.message}`)
    return data as { id: string; client_name: string | null } | null
  }

  const existing = await find()
  if (existing) return { id: existing.id, clientName: existing.client_name }

  let client = await findClient(db, tenantId, { phone: phoneNumber })
  const supplier = client ? null : await supplierSender(db, tenantId, phoneNumber)
  if (!client && !supplier) client = await createWhatsAppClient(db, tenantId, phoneNumber, senderName)

  const { data: created, error: createError } = await db
    .from('whatsapp_conversations')
    .insert({
      phone_number: phoneNumber,
      client_id: client?.id ?? null,
      client_name: client?.full_name ?? supplier?.name ?? null,
      tenant_id: tenantId,
      status: 'active',
    })
    .select('id, client_name')
    .single()
  if (createError) {
    // Opened by someone else in the same moment.
    if (createError.code === '23505') {
      const raced = await find()
      if (raced) return { id: raced.id, clientName: raced.client_name }
    }
    throw new Error(`creating the conversation: ${createError.message}`)
  }
  return { id: created.id, clientName: created.client_name }
}
