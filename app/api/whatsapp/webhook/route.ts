import { extFor } from '@/lib/whatsapp/attachments'
import { keepTwilioMedia } from '@/lib/whatsapp/keep-inbound-media'
import { uploadWhatsAppMedia } from '@/lib/whatsapp/voice-note-storage'
import { inboundAiAllowed } from '@/lib/ai-guard'
import { checkSharedRateLimit } from '@/lib/rate-limit-shared'
import { maskPhone } from '@/lib/log-mask'
// ============================================
// API: WHATSAPP WEBHOOK HANDLER (dual-provider)
// ============================================
// POST /api/whatsapp/webhook
// Receives incoming WhatsApp messages from EITHER:
//   - Twilio (form-encoded, X-Twilio-Signature)            — legacy/default
//   - Meta Cloud API (JSON, X-Hub-Signature-256)           — direct
// The two are distinguished per-request by headers/content-type, so both
// can be live at once during the migration window. Each NUMBER listens to one
// of them (numberConnection below): the other's copy is ignored.
// Meta also delivers delivery-status updates on this same URL (Twilio uses
// the separate /api/whatsapp/status-callback route).
// SECURITY: validates the provider signature before processing.
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { isValidTwilioSignature } from '@/lib/twilio-signature'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { confirmStop, noteConsent, type Consent } from '@/lib/whatsapp-consent'
import {
  verifyMetaSignature,
  parseMetaWebhook,
  fetchMetaMedia,
  type MetaStatusUpdate
} from '@/lib/whatsapp-cloud-api'
import { generateDraftReplies } from '@/lib/copilot-suggest'
import { answerGroupToursOnWhatsApp } from '@/lib/group-tours/auto-reply'
import { noticeExtrasOnWhatsApp } from '@/lib/extras-chat/notice'
import { transcribeMessage, transcriptionEnabled, VOICE_ROW_COLS, type VoiceRow } from '@/lib/whatsapp/transcribe'
import { readCashReceiptPhoto } from '@/lib/trip-cash-receipt-server'
import { notifyTeam, bellSnippet } from '@/lib/notifications'
import { createWhatsAppClient } from '@/lib/whatsapp-inbound-client'
import { findClient, type FoundClient } from '@/lib/clients/find-or-create-lead'
import { supplierSender, type SupplierSender } from '@/lib/whatsapp/supplier-sender'
import { routeOnSharedNumber, provenTenantsFor, holdInboundMessage } from '@/lib/whatsapp-shared-routing'
import { alertHeldMessage } from '@/lib/whatsapp-held-alert'
import { chatPhoneText, conversationPhoneKeys, isWhatsAppUserId, toConversationPhone } from '@/lib/whatsapp-phone'
import { providerForNumber, tenantForWhatsAppNumber, toWhatsAppE164 } from '@/lib/whatsapp-tenant'
import { connectionForNumber, numberIsConnecting, type WhatsAppConnection } from '@/lib/whatsapp-connection'
import { readAccountNotices } from '@/lib/whatsapp-account-notices'
import { inboundIsBlocked } from '@/lib/whatsapp-blocked'
import { matchWaRef } from '@/lib/publish/enquiries'
import { previousStatusesFor, type WhatsAppMessageStatus } from '@/lib/whatsapp-status'

const TWIML_EMPTY = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>'

/**
 * The message could not be stored for a reason that may pass (the database
 * was unreachable, a query failed). The webhook answers 500 so the provider
 * delivers it again, instead of 200 — which lost it for good. A re-delivery
 * of a message already stored is caught by the unique message_sid and never
 * answered twice.
 */
class InboundStoreError extends Error {}

function storeFailed(step: string, error: { message?: string } | null | undefined): never {
  throw new InboundStoreError(`${step}: ${error?.message ?? 'unknown error'}`)
}

/**
 * The connection a number listens to: the one it sends through, and only that
 * one. Meta when a company connected the number itself, else as the list says
 * (providerForNumber). One number can be on both: apps subscribe to a whole
 * WhatsApp account on Meta, so ours hears Travel2Egypt while Twilio still
 * serves it. The two copies carry different IDs, so nothing later would see
 * they are one message. Not known → 500, and the provider delivers it again:
 * guessing could drop the only copy.
 */
async function numberConnection(to: string): Promise<{ provider: 'twilio' | 'meta'; own: WhatsAppConnection | null }> {
  try {
    const own = await connectionForNumber(to)
    return { provider: own ? 'meta' : providerForNumber(to), own }
  } catch (error) {
    storeFailed('connection lookup', error as Error)
  }
}

/** Asked for Meta's copies only: a number on Twilio is refused by the sign-up. */
async function stillConnecting(to: string): Promise<boolean> {
  try {
    return await numberIsConnecting(to)
  } catch (error) {
    storeFailed('unfinished connection lookup', error as Error)
  }
}

function twimlResponse(status: number) {
  return new NextResponse(TWIML_EMPTY, {
    status,
    headers: { 'Content-Type': 'text/xml' }
  })
}

export async function POST(request: NextRequest) {
  // Read the raw body ONCE — Meta's signature is an HMAC over the raw bytes,
  // so it must be captured before any parsing.
  let rawBody: string
  try {
    rawBody = await request.text()
  } catch {
    return new NextResponse('Bad Request', { status: 400 })
  }

  const isMeta =
    !!request.headers.get('x-hub-signature-256') ||
    (request.headers.get('content-type') || '').includes('application/json')

  if (isMeta) {
    return handleMetaWebhook(request, rawBody)
  }
  return handleTwilioWebhook(request, rawBody)
}

// ============================================
// TWILIO BRANCH
// ============================================

async function handleTwilioWebhook(request: NextRequest, rawBody: string) {
  try {
    // ============================================
    // SECURITY: Validate Twilio Signature
    // ============================================
    const signature = request.headers.get('x-twilio-signature')

    if (!signature) {
      console.error('❌ Missing Twilio signature header')
      return twimlResponse(403)
    }

    const params: Record<string, string> = {}
    new URLSearchParams(rawBody).forEach((value, key) => {
      params[key] = value
    })

    const authToken = process.env.TWILIO_AUTH_TOKEN
    if (!authToken) {
      console.error('❌ TWILIO_AUTH_TOKEN not configured')
      return twimlResponse(500)
    }

    // Any URL Twilio may have signed: the proxy's, the public, www or bare.
    const isValid = isValidTwilioSignature(authToken, signature, request, params)

    if (!isValid) {
      console.error('❌ Invalid Twilio signature - possible unauthorized webhook')
      return twimlResponse(403)
    }

    const from = params['From'] // e.g., "whatsapp:+201234567890"
    const to = params['To'] // Your WhatsApp number

    // Moved to Meta: Meta delivers this message too. 200, so it is not re-sent.
    if ((await numberConnection(to)).provider !== 'twilio') {
      console.log('↩️ WhatsApp copy from Twilio ignored: this number is on Meta')
      return twimlResponse(200)
    }

    await processInboundWhatsAppMessage({
      phoneNumber: from.replace('whatsapp:', ''),
      toNumber: to.replace('whatsapp:', ''),
      body: params['Body'],
      messageSid: params['MessageSid'],
      senderName: params['ProfileName'] || null,
      // Twilio hosts this one itself; we never copied it into our bucket.
      mediaUrl: params['MediaUrl0'] || null,
      mediaStoragePath: null,
      mediaType: params['MediaContentType0'] || null,
      // Twilio gives no file name for an inbound document.
      mediaFilename: null
    })

    // Keep our own copy of the file (lib/whatsapp/keep-inbound-media): fire
    // and forget, so Twilio gets its answer at once. The Twilio link stays on
    // the row as the fallback until the copy lands.
    if (params['MediaUrl0'] && params['MessageSid']) {
      const svc = getServiceClient()
      if (svc) {
        void keepTwilioMedia(svc as never, {
          message_sid: params['MessageSid'],
          media_url: params['MediaUrl0'],
          media_type: params['MediaContentType0'] || null,
        }).then(r => { if (!r.ok) console.warn('⚠️ WhatsApp media not copied:', r.reason) })
      }
    }

    // Respond to Twilio with 200 OK
    return twimlResponse(200)
  } catch (error: any) {
    console.error('❌ Error processing WhatsApp webhook (twilio):', error)
    // A message that could not be stored is asked for again; anything else
    // is acknowledged, so a bad payload is not re-sent forever.
    return twimlResponse(error instanceof InboundStoreError ? 500 : 200)
  }
}

// ============================================
// META CLOUD API BRANCH
// ============================================

async function handleMetaWebhook(request: NextRequest, rawBody: string) {
  // A message for a number that is still being connected, or news that could
  // not be saved: Meta must bring it again.
  let deliverAgain = false
  const again = () => NextResponse.json({ error: 'Could not store the message' }, { status: 500 })
  try {
    // ============================================
    // SECURITY: Validate X-Hub-Signature-256
    // ============================================
    const appSecret = process.env.META_WHATSAPP_APP_SECRET
    if (!appSecret) {
      console.error('❌ META_WHATSAPP_APP_SECRET not configured')
      return NextResponse.json({ error: 'Not configured' }, { status: 500 })
    }

    const signature = request.headers.get('x-hub-signature-256')
    if (!verifyMetaSignature(rawBody, signature, appSecret)) {
      console.error('❌ Invalid Meta signature - possible unauthorized webhook')
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    let payload: any
    try {
      payload = JSON.parse(rawBody)
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
    }

    const { messages, statuses, templates } = parseMetaWebhook(payload)

    // Delivery receipts arrive on this same URL (no separate status-callback
    // route like Twilio) — apply them to whatsapp_messages by wamid.
    if (statuses.length > 0) {
      await applyMetaStatuses(statuses)
    }

    // WhatsApp approved, refused or paused a company's template. Lost, it is
    // read again when Settings › WhatsApp is opened.
    for (const t of templates) {
      try {
        const { applyTemplateUpdate } = await import('@/lib/whatsapp-template-store')
        await applyTemplateUpdate(t)
      } catch (e) {
        console.error('WhatsApp template status not saved:', (e as Error).message)
      }
    }

    // A company's account was removed, limited, or its name decided.
    for (const notice of readAccountNotices(payload)) {
      try {
        const { applyAccountNotice } = await import('@/lib/whatsapp-account-notices-store')
        await applyAccountNotice(notice)
      } catch (e) {
        console.error('WhatsApp account notice not handled:', (e as Error).message)
        deliverAgain = true
      }
    }

    for (const msg of messages) {
      // Our Meta app hears every number in the WhatsApp account, also those
      // still on Twilio, which delivers the message itself. Before the media:
      // nothing is downloaded for a copy.
      const { provider, own } = await numberConnection(msg.to)
      if (provider !== 'meta') {
        if (await stillConnecting(msg.to)) {
          // The others in this delivery are stored first; one that comes a
          // second time is caught by its message_sid.
          console.log('⏳ WhatsApp message for a number still being connected: asking Meta to deliver it again')
          deliverAgain = true
          continue
        }
        console.log('↩️ WhatsApp copy from Meta ignored: this number is on Twilio')
        continue
      }

      // Media arrives as an ID whose download URL expires in ~5 minutes —
      // persist the bytes to our own storage before processing.
      let mediaStoragePath: string | null = null
      if (msg.mediaId) {
        mediaStoragePath = await persistInboundMedia(msg.mediaId, msg.messageSid, msg.mediaType, own)
      }

      await processInboundWhatsAppMessage({
        // Meta sends bare digits; conversations are keyed "+…" like Twilio's
        // (documents audit, round 12).
        phoneNumber: toConversationPhone(msg.from),
        toNumber: msg.to,
        body: msg.body,
        messageSid: msg.messageSid,
        senderName: msg.profileName ?? (msg.username ? `@${msg.username}` : null),
        userId: msg.userId ?? null,
        username: msg.username ?? null,
        // The bytes are ours now, in a private bucket — there is no external
        // URL to keep, and Meta's own download link expires in ~5 minutes.
        mediaUrl: null,
        mediaStoragePath,
        mediaType: msg.mediaType || null,
        mediaFilename: msg.mediaFilename ?? null
      })
    }

    // Meta expects a plain 200; non-200 triggers retries.
    if (deliverAgain) return again()
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('❌ Error processing WhatsApp webhook (meta):', error)
    // Meta re-delivers on a non-200: only for a message that could not be
    // stored (see InboundStoreError).
    if (deliverAgain || error instanceof InboundStoreError) return again()
    return NextResponse.json({ success: true })
  }
}

/** Meta status values map 1:1 onto whatsapp_messages.status
 *  ('sent' | 'delivered' | 'read' | 'failed'); anything else is skipped. */
const META_DB_STATUSES = new Set<WhatsAppMessageStatus>(['sent', 'delivered', 'read', 'failed'])

async function applyMetaStatuses(statuses: MetaStatusUpdate[]) {
  const admin = getServiceClient()
  if (!admin) return

  for (const s of statuses) {
    const status = s.status as WhatsAppMessageStatus
    if (!META_DB_STATUSES.has(status)) continue
    // Receipts arrive out of order: a late "sent" overwrote "read". Only a
    // status this one outranks is replaced — the rule the Twilio callback
    // already follows (lib/whatsapp-status).
    const replaceable = previousStatusesFor(status)
    if (replaceable.length === 0) continue
    const { error } = await (admin as any)
      .from('whatsapp_messages')
      .update({
        status,
        ...(s.errorCode || s.errorMessage
          ? { metadata: { error_code: s.errorCode ?? null, error_message: s.errorMessage ?? null } }
          : {})
      })
      .eq('message_sid', s.messageSid)
      .in('status', replaceable)
    if (error) {
      console.error('❌ Error applying Meta status update:', error)
    }
    // Sends with no conversation row live in the outbound record (430).
    const { applyOutboundStatus } = await import('@/lib/whatsapp-outbound')
    await applyOutboundStatus({ messageSid: s.messageSid, status: s.status, errorCode: s.errorCode, errorMessage: s.errorMessage, category: s.category, billable: s.billable })
    if (s.status === 'failed') {
      console.error('❌ Message delivery failed:', {
        messageSid: s.messageSid,
        errorCode: s.errorCode,
        errorMessage: s.errorMessage,
        recipient: maskPhone(s.recipient)
      })
    }
  }
}

// ============================================
// INBOUND MEDIA PERSISTENCE (Meta only)
// ============================================

const MEDIA_BUCKET = 'whatsapp-media'

let _serviceClient: ReturnType<typeof createServiceClient> | null = null

function getServiceClient() {
  if (_serviceClient) return _serviceClient
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('❌ Service-role Supabase client unavailable (missing env)')
    return null
  }
  _serviceClient = createServiceClient(url, key)
  return _serviceClient
}

async function persistInboundMedia(
  mediaId: string,
  messageSid: string,
  mimeType?: string,
  own: WhatsAppConnection | null = null
): Promise<string | null> {
  // Returns the STORAGE PATH in the private bucket, not a URL.
  try {
    const media = await fetchMetaMedia(mediaId, own)
    if (!media) return null

    const admin = getServiceClient()
    if (!admin) return null

    // "audio/ogg; codecs=opus" is how Meta labels a voice note: the parameters
    // are dropped before the lookup, or it was stored as .bin.
    // The shared type list (lib/whatsapp/attachments): Word, Excel, CSV and
    // the rest keep their real extension instead of being stored as .bin.
    const ext = extFor(media.contentType) !== 'bin' ? extFor(media.contentType) : extFor(mimeType)
    const safeSid = messageSid.replace(/[^a-zA-Z0-9_-]/g, '_')
    const filePath = `inbound/${safeSid}.${ext}`

    // Creates the PRIVATE bucket on first use (lib/whatsapp/voice-note-storage).
    const upload = await uploadWhatsAppMedia(admin as never, filePath, media.buffer, { contentType: media.contentType, upsert: true })
    if (upload.error) {
      console.error('❌ Error storing inbound WhatsApp media:', upload.error)
      return null
    }

    // The PATH, not a URL. Callers store it in media_storage_path.
    return filePath
  } catch (error: any) {
    console.error('❌ Error persisting inbound media:', error?.message || error)
    return null
  }
}

// ============================================
// SHARED INBOUND PIPELINE (provider-agnostic)
// ============================================

interface InboundWhatsAppMessage {
  phoneNumber: string
  toNumber: string
  body: string
  messageSid: string
  /** A link hosted by SOMEONE ELSE — Twilio serves its own inbound media.
   *  Never a public URL for an object in our own bucket. */
  mediaUrl: string | null
  /** Path in the PRIVATE whatsapp-media bucket, for media we downloaded
   *  ourselves (Meta hands us an id whose URL expires in ~5 minutes). */
  mediaStoragePath: string | null
  mediaType: string | null
  /** A document's own file name (Meta gives one; Twilio does not). */
  mediaFilename: string | null
  /** The sender's WhatsApp profile name (Twilio ProfileName, Meta contacts[].profile.name); null when absent. */
  senderName: string | null
  /** Meta's ID for the sender; phoneNumber is this ID when WhatsApp gave no number. */
  userId?: string | null
  username?: string | null
}

async function processInboundWhatsAppMessage({
  phoneNumber: sentFrom,
  toNumber,
  body,
  messageSid,
  mediaUrl,
  mediaStoragePath,
  mediaType,
  mediaFilename,
  senderName,
  userId = null,
  username = null,
}: InboundWhatsAppMessage) {
  let phoneNumber = sentFrom
  // The service connection. The provider calls with no user session, and the
  // WhatsApp tables only show and accept a signed-in user's own company's
  // rows: on the anonymous browser client every lookup came back empty and
  // every insert was refused, so incoming messages were dropped. Every query
  // below is filtered by the tenant it resolved, or sets it on the row.
  const supabase = createAdminClient()

  // ============================================
  // STEP 0: The number it was sent TO (migration 408)
  // ============================================
  // A company's own number makes the message that company's — a first-time
  // sender included. Any other number is the platform's shared one, routed
  // as before by the conversation, else the client (lib/whatsapp-tenant).
  let ownerTenantId: string | null = null
  try {
    ownerTenantId = await tenantForWhatsAppNumber(supabase as never, toNumber)
  } catch (error) {
    storeFailed('number lookup', error as Error)
  }

  // ============================================
  // STEP 0b: The shared number — one company, or nobody's yet (549, 567)
  // ============================================
  // Nothing in a message to the shared number names a company. It is filed
  // only when there is proof this phone is exactly ONE company's contact: a
  // super admin said so, or our server delivered that company's message from
  // this number to this phone. A conversation proves nothing — any login can
  // create one. Otherwise it is held for a super admin to assign, and they
  // are told (lib/whatsapp-shared-routing) — never dropped, never guessed.
  let sharedTenantId: string | null = null
  if (!ownerTenantId) {
    let routing
    try {
      routing = routeOnSharedNumber(await provenTenantsFor(supabase, phoneNumber, toNumber))
    } catch (error) {
      storeFailed('shared-number routing', error as Error)
    }
    if (routing.action === 'hold') {
      let outcome
      try {
        outcome = await holdInboundMessage(supabase, {
          messageSid, phoneNumber, toNumber: toNumber || null, senderName, body,
          mediaUrl, mediaStoragePath, mediaType, mediaFilename,
        }, routing)
      } catch (error) {
        storeFailed('holding the message', error as Error)
      }
      console.warn(
        outcome === 'duplicate'
          ? `⚠️ Duplicate delivery of ${messageSid} — already held`
          : `📥 WhatsApp from ${maskPhone(phoneNumber)} to the shared number held for assignment (${routing.reason}, ${routing.candidates.length} companies)`,
      )
      // A repeat delivery too: if the first alert did not go, this one does.
      const reason = routing.reason
      after(() => alertHeldMessage(supabase, { messageSid, phoneNumber, reason }))
      return
    }
    sharedTenantId = routing.tenantId
  }
  // The one company this message can belong to. Always set from here on.
  const routedTenantId = ownerTenantId ?? sharedTenantId

  // Meta names the sender by an ID, with or without their number. The number
  // this company knows for that ID is used; one that came now is remembered,
  // and joins the chat they opened without it (migration 564).
  if (userId && routedTenantId) {
    const { data: known, error } = await supabase.rpc('whatsapp_sender', {
      p_tenant_id: routedTenantId, p_user_id: userId, ...(isWhatsAppUserId(phoneNumber) ? {} : { p_phone: phoneNumber }),
    })
    if (error || !known) storeFailed('sender lookup', error)
    phoneNumber = known
  }

  // ============================================
  // STEP 1a: The conversation — it says whose contact this is
  // ============================================
  let conversationQuery = supabase
    .from('whatsapp_conversations')
    .select('id, tenant_id, client_id')
    // "+…" and the legacy "…" the app stored before it kept the "+"
    // (documents audit, round 12) — one conversation either way.
    .in('phone_number', conversationPhoneKeys(phoneNumber))
  // Only the routed company's conversation counts — on its own number, and
  // on the shared one (where it is the only company with one).
  if (routedTenantId) conversationQuery = conversationQuery.eq('tenant_id', routedTenantId)
  const { data: existingConversation, error: conversationLookupError } = await conversationQuery
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (conversationLookupError) storeFailed('conversation lookup', conversationLookupError)

  // ============================================
  // STEP 1b: The client — of that conversation's tenant
  // ============================================
  // The phone used to be matched against EVERY tenant's clients, and the hit
  // linked into this conversation whatever its tenant: tenant A's thread got
  // tenant B's client, name and history (documents audit, round 12). With a
  // conversation, only its tenant's clients count; without one, a number known
  // to more than one tenant is nobody's to guess.
  let clientId = null
  let clientName = null
  let clientTenantId = null

  // The company the number or the conversation says, and only its clients.
  const knownTenantId = routedTenantId ?? existingConversation?.tenant_id ?? null
  let existingClient: FoundClient | null = null
  if (knownTenantId) {
    try {
      existingClient = await findClient(supabase, knownTenantId, { phone: phoneNumber })
    } catch (error) {
      storeFailed('client lookup', error as Error)
    }
  }

  if (existingClient) {
    clientId = existingClient.id
    clientName = existingClient.full_name
    clientTenantId = knownTenantId
  }

  // ============================================
  // STEP 1c: A number this company blocked (migration 465)
  // ============================================
  // The company the message would be filed under — its own number, else the
  // conversation's, else the client's — decides. Blocked: nothing is stored
  // (no conversation, message, bell, CRM lead or AI reply); the block row
  // only counts it. Checked before anything is created below.
  const receivingTenantId = routedTenantId ?? existingConversation?.tenant_id ?? null
  if (receivingTenantId) {
    let blocked = false
    try {
      blocked = await inboundIsBlocked(supabase as never, receivingTenantId, phoneNumber)
    } catch (error) {
      storeFailed('blocked-number check', error as Error)
    }
    if (blocked) {
      console.log(`🚫 WhatsApp from a blocked number ${maskPhone(phoneNumber)} — ignored`)
      // Meta's media was already copied into our bucket; a blocked sender's
      // file is not kept either. Best-effort.
      if (mediaStoragePath) {
        try {
          await getServiceClient()?.storage.from(MEDIA_BUCKET).remove([mediaStoragePath])
        } catch (e) {
          console.error('Blocked sender media not removed:', (e as Error).message)
        }
      }
      return
    }
  }

  // One of the company's suppliers, and not a client: never filed as one.
  let supplier: SupplierSender | null = null
  if (receivingTenantId && !clientId && !existingConversation?.client_id) {
    try {
      supplier = await supplierSender(supabase as never, receivingTenantId, phoneNumber)
    } catch (error) {
      storeFailed('supplier lookup', error as Error)
    }
    if (supplier) clientName = supplier.name
  }

  // A first message to a company's own number: the sender becomes its
  // prospect and the conversation is opened under it below.
  if (ownerTenantId && !existingConversation) {
    if (!clientId && !supplier) {
      const created = await createWhatsAppClient(supabase, ownerTenantId, phoneNumber, senderName)
      if (created) {
        clientId = created.id
        clientName = created.full_name
      }
    }
    clientTenantId = ownerTenantId
  }

  // ============================================
  // STEP 2: Find or create conversation
  // ============================================
  let conversationId = null
  let tenantId = null

  if (existingConversation) {
    conversationId = existingConversation.id
    tenantId = existingConversation.tenant_id

    // Known conversation, unknown person: file them as a prospect now, so
    // the CRM has them and the update below links the conversation.
    if (!clientId && !supplier && !existingConversation.client_id && tenantId) {
      const created = await createWhatsAppClient(supabase, tenantId, phoneNumber, senderName)
      if (created) {
        clientId = created.id
        clientName = created.full_name
        clientTenantId = tenantId
      }
    }

    // Update conversation with client info if we found one and it wasn't linked
    // (a supplier's chat takes only the name)
    if (clientId || supplier) {
      await supabase
        .from('whatsapp_conversations')
        .update({
          client_id: clientId,
          client_name: clientName,
          updated_at: new Date().toISOString()
        })
        .eq('id', conversationId)
        .eq('tenant_id', tenantId!)
        .is('client_id', null) // Only update if not already linked
    }
  } else if (clientTenantId) {
    // Create new conversation (requires a tenant — matched via the client)
    const { data: newConversation, error: convError } = await supabase
      .from('whatsapp_conversations')
      .insert({
        phone_number: phoneNumber,
        client_id: clientId,
        client_name: clientName,
        tenant_id: clientTenantId,
        status: 'active',
        ...(userId ? { wa_user_id: userId } : {}),
        ...(username ? { wa_username: username } : {}),
      })
      .select('id, tenant_id')
      .single()

    if (convError) {
      storeFailed('creating the conversation', convError)
    } else {
      conversationId = newConversation.id
      tenantId = newConversation.tenant_id || clientTenantId
    }
  } else {
    // A never-seen number writing to the SHARED number: nothing says which
    // company it is for. A company with its own number gets these (step 0).
    console.error('❌ Cannot create conversation: no tenant found for', maskPhone(phoneNumber))
  }

  // ============================================
  // STEP 3: Store the incoming message
  // ============================================
  let msgError: { code: string; message: string } | null = null
  if (conversationId && tenantId) {
    const insertResult = await supabase
      .from('whatsapp_messages')
      .insert({
        tenant_id: tenantId,
        conversation_id: conversationId,
        message_sid: messageSid,
        direction: 'inbound',
        message_body: body,
        media_url: mediaUrl,
        media_storage_path: mediaStoragePath,
        media_type: mediaType,
        media_filename: mediaFilename,
        status: 'delivered',
        sent_at: new Date().toISOString(),
        // The 24 hours to answer run from this number only (lib/whatsapp-rules).
        business_number: toWhatsAppE164(toNumber),
      })
    msgError = insertResult.error
  }

  // 23505 = unique violation on message_sid, i.e. the provider re-delivered a
  // webhook it already sent (timeout, 5xx, or its normal retry policy).
  // This is THE duplicate signal: nothing below answers a message twice.
  const isDuplicateDelivery = msgError?.code === '23505'

  if (msgError && !isDuplicateDelivery) {
    storeFailed('storing the message', msgError)
  } else if (isDuplicateDelivery) {
    console.warn(`⚠️ Duplicate delivery of ${messageSid} — not replying again`)
  }

  // The bell, for everyone on the team (operator, 2026-09-24): one item per
  // conversation, refreshed with the latest message. Only for a message that
  // was actually stored — never for a re-delivery. Best-effort.
  if (conversationId && tenantId && !msgError) {
    try {
      await notifyTeam({
        tenant_id: tenantId,
        dedupe_key: `wa:${conversationId}`,
        type: 'whatsapp_new_message',
        title: `New WhatsApp message from ${supplier ? 'supplier ' : ''}${clientName || senderName || chatPhoneText(phoneNumber)}`,
        message: bellSnippet(body) || (mediaUrl ? '📎 Attachment' : ''),
        link: '/inbox?channel=whatsapp',
      })
    } catch (e) {
      console.error('WhatsApp bell notification failed:', (e as Error).message)
    }
  }

  // A visitor who came from the company's Publish website carries a
  // reference ("Ref: …") — record which page and campaign brought them
  // (lib/publish/enquiries). Only for a stored first delivery. Best-effort.
  if (conversationId && tenantId && !msgError && body) {
    try {
      await matchWaRef(supabase as never, { tenantId, body, conversationId, clientId })
    } catch (e) {
      console.error('Publish WhatsApp reference match failed:', (e as Error).message)
    }
  }

  // ============================================
  // STEP 3a: STOP, or writing to us again (migration 557)
  // ============================================
  // Writing to a company is agreeing to hear from it; STOP ends that. Not
  // recorded → 500, and the provider brings the message again: it is then a
  // duplicate here, and still read. A STOP is told once, and nothing else
  // answers it: no group-tours text, no AI, no drafts.
  if (conversationId && tenantId) {
    let consent: Consent
    try {
      consent = await noteConsent(tenantId, messageSid, body)
    } catch (error) {
      storeFailed('recording consent', error as Error)
    }
    const { stop, change } = consent
    if (stop) {
      if (change === 'stopped') {
        const company = tenantId
        after(() => confirmStop(company, phoneNumber, stop))
        try {
          await notifyTeam({
            tenant_id: tenantId,
            dedupe_key: `wa:${conversationId}`,
            type: 'whatsapp_new_message',
            title: `${clientName || senderName || chatPhoneText(phoneNumber)} asked to stop WhatsApp messages`,
            message: `They wrote “${stop.words}”. You can write to them on WhatsApp again once they write to you.`,
            link: '/inbox?channel=whatsapp',
          })
        } catch (e) {
          console.error('WhatsApp bell notification failed:', (e as Error).message)
        }
      }
      return
    }
  }

  // ============================================
  // STEP 3b: Mirror into communication_threads + communication_inbox
  // (powers the AI copilot — feature-flagged via COPILOT_ENABLED)
  // ============================================
  if (tenantId && conversationId && body) {
    try {
      const receivedAt = new Date().toISOString()
      const snippet = body.length > 140 ? body.slice(0, 137) + '...' : body

      const { data: existingThread } = await supabase
        .from('communication_threads')
        .select('id, message_count')
        .eq('tenant_id', tenantId)
        .eq('channel', 'whatsapp')
        .eq('whatsapp_conversation_id', conversationId)
        .maybeSingle()

      let threadId: string | null = existingThread?.id ?? null

      if (threadId) {
        await supabase
          .from('communication_threads')
          .update({
            last_message_at: receivedAt,
            message_count: (existingThread?.message_count ?? 0) + 1,
            status: 'open',
            client_id: clientId,
            client_name: clientName,
          })
          .eq('id', threadId)
          .eq('tenant_id', tenantId)
      } else {
        const { data: newThread, error: threadErr } = await supabase
          .from('communication_threads')
          .insert({
            tenant_id: tenantId,
            channel: 'whatsapp',
            whatsapp_conversation_id: conversationId,
            client_id: clientId,
            client_name: clientName,
            contact_info: phoneNumber,
            status: 'open',
            urgency: 'normal',
            last_message_at: receivedAt,
            message_count: 1,
          })
          .select('id')
          .single()
        if (threadErr) {
          console.error('❌ Error creating communication_thread:', threadErr)
        } else {
          threadId = newThread.id
        }
      }

      if (threadId) {
        const { error: inboxErr } = await supabase
          .from('communication_inbox')
          .insert({
            tenant_id: tenantId,
            thread_id: threadId,
            channel: 'whatsapp',
            source_message_id: messageSid,
            sender_name: clientName,
            sender_contact: phoneNumber,
            message_body: body,
            message_snippet: snippet,
            status: 'new',
            received_at: receivedAt,
          })
        if (inboxErr && inboxErr.code !== '23505') {
          // 23505 = unique violation (duplicate webhook retry) — safe to ignore
          console.error('❌ Error creating communication_inbox row:', inboxErr)
        }
      }
    } catch (copilotErr) {
      // Never fail the webhook on copilot mirror errors
      console.error('❌ Copilot mirror error:', copilotErr)
    }
  }

  // ============================================
  // STEP 3c: "Can I join a group day tour?" (migration 532)
  // ============================================
  // Answered at once, with the company's group departures website, when the
  // company switched it on (lib/group-tours). Asked once per message: the
  // drafts below wait for it, and none follows an answer that has gone.
  let groupToursAnswer: Promise<boolean> | null = null
  const groupToursAnswered = (text: string): Promise<boolean> => {
    if (!tenantId || !conversationId || msgError || supplier || !text.trim()) return Promise.resolve(false)
    groupToursAnswer ??= answerGroupToursOnWhatsApp(supabase as never, {
      tenantId, conversationId, phoneNumber, messageSid, text, customerName: clientName || senderName,
    })
    return groupToursAnswer
  }
  if (body) after(async () => { await groupToursAnswered(body) })

  // ============================================
  // STEP 3d: An extra asked for or agreed (migration 534)
  // ============================================
  // From a customer with a trip ahead: noticed on the booking until someone
  // adds it (lib/extras-chat). Saves a suggestion; sends and charges nothing.
  const noticeExtras = async (text: string) => {
    if (!tenantId || !conversationId || msgError || supplier || !text.trim()) return
    await noticeExtrasOnWhatsApp(supabase as never, { tenantId, conversationId, messageSid, text })
  }
  if (body) after(() => noticeExtras(body))

  // ============================================
  // STEP 5: Draft-only pre-generation (opt-in per tenant)
  // ============================================
  // Respond to the provider first, then run suggest-reply post-response so
  // the webhook doesn't block. Drafts go into communication_drafts with
  // status='pending' — NOT auto-sent. Gated by copilot_pregenerate_enabled.
  // `deferred`: already running after the response (the voice-note path),
  // so generate now instead of scheduling another after().
  const pregenerateDrafts = async (text: string, deferred = false) => {
    if (!tenantId || !conversationId || supplier) return
    try {
      const { data: features } = await supabase
        .from('tenant_features')
        .select('copilot_pregenerate_enabled')
        .eq('tenant_id', tenantId)
        .single()

      if (features?.copilot_pregenerate_enabled) {
        const run = async () => {
          if (await groupToursAnswered(text)) return
          if (!(await inboundAiAllowed(tenantId, `wa:${conversationId}`))) return
          try {
            await generateDraftReplies({
              supabase: supabase as any,
              tenantId: tenantId!,
              channel: 'whatsapp',
              whatsappConversationId: conversationId!,
              reviewerUserId: null,
              count: 2,
              skipIfPendingExists: true,
            })
          } catch (err: any) {
            console.error('Pre-generation (whatsapp) failed:', err?.message || err)
          }
        }
        if (deferred) await run()
        else after(run)
      }
    } catch (flagErr) {
      console.error('Pregenerate flag check failed:', flagErr)
    }
  }
  if (body) await pregenerateDrafts(body)

  // ============================================
  // STEP 6: A voice note becomes text (2026-11-07)
  // ============================================
  // After the reply to the provider: transcribe it (lib/whatsapp/transcribe,
  // the agency's OpenAI key) and save the words on the message, where the
  // inbox, the copilot and summaries read them. A voice note has no typed
  // text, so the copilot drafts (above) wait for its transcript.
  if (tenantId && conversationId && !msgError && (mediaType || '').startsWith('audio/') && transcriptionEnabled()) {
    after(async () => {
      const admin = getServiceClient()
      if (!admin) return
      const { data: row } = await admin
        .from('whatsapp_messages')
        .select(VOICE_ROW_COLS)
        .eq('tenant_id', tenantId)
        .eq('message_sid', messageSid)
        .maybeSingle()
      if (!row) return
      // Past the day's limit it stays a voice note with its Transcribe button.
      if (!(await checkSharedRateLimit(tenantId, 'voiceNotesCompany')).success) return
      const out = await transcribeMessage(admin as never, row as VoiceRow)
      if (!body && out.ok && out.transcript.status === 'done' && out.transcript.text) {
        await groupToursAnswered(out.transcript.text)
        await noticeExtras(out.transcript.text)
        await pregenerateDrafts(out.transcript.text, true)
      }
    })
  }

  // ============================================
  // STEP 7: A receipt photo from someone carrying trip cash (547)
  // ============================================
  // When the sender's number is saved on cash for one trip running now, the
  // photo is read by AI (lib/trip-cash-receipt-server). A receipt with a clear
  // total becomes a payment that waits for the office. Nothing is sent back.
  if (tenantId && conversationId && !msgError && (mediaType || '').startsWith('image/')) {
    after(async () => {
      const admin = getServiceClient()
      if (!admin) return
      try {
        const { data: row } = await admin.from('whatsapp_messages').select(VOICE_ROW_COLS)
          .eq('tenant_id', tenantId).eq('message_sid', messageSid).maybeSingle()
        if (!row) return
        const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })
        const out = await readCashReceiptPhoto(admin as never, row as VoiceRow, phoneNumber, today)
        if (out.made) console.log('trip cash: a receipt photo became a waiting payment', out.spendId)
      } catch (e) {
        console.error('trip cash: reading a receipt photo failed:', e instanceof Error ? e.message : e)
      }
    })
  }
}

// ============================================
// GET: Meta verification handshake + health check
// ============================================
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)

  // Meta webhook verification: echo hub.challenge when the verify token
  // matches. This is how the callback URL is confirmed in the app dashboard.
  if (searchParams.get('hub.mode') === 'subscribe') {
    const verifyToken = process.env.META_WHATSAPP_WEBHOOK_VERIFY_TOKEN
    if (verifyToken && searchParams.get('hub.verify_token') === verifyToken) {
      return new NextResponse(searchParams.get('hub.challenge') ?? '', { status: 200 })
    }
    console.error('❌ Meta webhook verification failed: token mismatch or not configured')
    return new NextResponse('Forbidden', { status: 403 })
  }

  // 'per_number': some numbers moved to Meta (META_WHATSAPP_NUMBERS), the rest on Twilio.
  // This endpoint answers both providers either way.
  const provider = process.env.WHATSAPP_PROVIDER === 'meta' ? 'meta'
    : process.env.META_WHATSAPP_NUMBERS?.trim() ? 'per_number' : 'twilio'

  return NextResponse.json({
    success: true,
    message: 'WhatsApp webhook endpoint is active',
    provider,
    webhookUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/whatsapp/webhook`,
    features: [
      'Conversation-based message storage',
      'Auto client matching',
      'Media support',
    ],
  })
}

// ============================================
// ENVIRONMENT VARIABLES
// ============================================
//
// Provider switch:
//   META_WHATSAPP_NUMBERS      - numbers that send through Meta, comma-separated;
//                                every other number stays on Twilio
//   WHATSAPP_PROVIDER          - 'meta' puts every number on Meta; unset = per number
//
// Required for Twilio:
//   TWILIO_ACCOUNT_SID       - Twilio Account SID
//   TWILIO_AUTH_TOKEN        - Twilio Auth Token (for signature validation)
//   TWILIO_API_KEY           - Twilio API Key (for sending messages)
//   TWILIO_API_SECRET        - Twilio API Secret
//   TWILIO_WHATSAPP_FROM     - WhatsApp number (e.g., whatsapp:+14155238886)
//
// Required for Meta Cloud API:
//   META_WHATSAPP_ACCESS_TOKEN         - System-user token
//   META_WHATSAPP_PHONE_NUMBER_ID      - Phone number ID (used in the send URL)
//   META_WHATSAPP_APP_SECRET           - Validates X-Hub-Signature-256
//   META_WHATSAPP_WEBHOOK_VERIFY_TOKEN - GET verification handshake
//   META_WHATSAPP_BUSINESS_ACCOUNT_ID  - WABA ID (templates; optional)
//
// Required for AI drafts (Optional):
//   ANTHROPIC_API_KEY        - Anthropic API key for Claude
//   WHATSAPP_AI_MODEL        - Claude model ID (default: CLAUDE_MODEL in lib/ai/models.ts)
//
// Business Info:
//   BUSINESS_NAME            - Your business name (default: Travel2Egypt)
//   BUSINESS_EMAIL           - Contact email for customers
//
// ============================================
// WEBHOOK SETUP
// ============================================
//
// Twilio: Messaging → WhatsApp sandbox settings → "When a message comes in":
//    https://yourdomain.com/api/whatsapp/webhook
//
// Meta: App dashboard → WhatsApp → Configuration → Callback URL:
//    https://yourdomain.com/api/whatsapp/webhook
//    Verify token = META_WHATSAPP_WEBHOOK_VERIFY_TOKEN, subscribe to 'messages'.
//
// ============================================
