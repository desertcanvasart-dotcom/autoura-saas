// ============================================
// AUTOURA - WHATSAPP PROVIDER DISPATCHER
// ============================================
// Single entry point for outbound WhatsApp. Routes to either:
//   - Twilio               (lib/twilio-whatsapp.ts)   — the default
//   - Meta Cloud API       (lib/whatsapp-cloud-api.ts) — direct, no BSP
//
// Switch with WHATSAPP_PROVIDER=meta. Anything else (including unset)
// keeps the battle-tested Twilio path, so a bad Meta config can be
// rolled back instantly by unsetting one env var.
// ============================================

import {
  sendWhatsAppMessage as sendViaTwilio,
  sendWhatsAppTemplate as sendTemplateViaTwilio,
  formatWhatsAppNumber,
  type WhatsAppMessage
} from './twilio-whatsapp'
import { sendViaMeta, isMetaConfigured } from './whatsapp-cloud-api'
import { formatPhoneForWhatsApp } from './communication-utils'
import { toConversationPhone } from './whatsapp-phone'
import { splitWhatsAppText, META_TEXT_LIMIT, TWILIO_TEXT_LIMIT } from './whatsapp-split'

export type WhatsAppProvider = 'twilio' | 'meta'

/**
 * A message and where it shows. `chat` is REQUIRED, so no new sender forgets
 * it (a quote the customer had read was missing from their chat, 2026-12-08):
 *   'save'   — sent to a customer: saved in their chat (lib/whatsapp-chat-record)
 *   'caller' — the sender writes the chat row itself (the inbox, the AI reply)
 *   'none'   — not to a customer (a guide, a supplier, a test)
 */
export type OutgoingWhatsApp = WhatsAppMessage & { chat: 'save' | 'caller' | 'none' }

export type { WhatsAppMessage }
export { formatWhatsAppNumber }

export function getWhatsAppProvider(): WhatsAppProvider {
  return process.env.WHATSAPP_PROVIDER === 'meta' ? 'meta' : 'twilio'
}

/**
 * Send a WhatsApp message via the active provider. Both providers return
 * the same shape; messageId is a Twilio SID or a Meta wamid — either way
 * it goes into whatsapp_messages.message_sid and stays unique.
 */
export async function sendWhatsAppMessage(
  { chat, ...message }: OutgoingWhatsApp
): Promise<{ success: boolean; messageId?: string; error?: string; warning?: string }> {
  const ready = { ...message, to: await internationalNumber(message.to, message.tenantId) }
  const saveInChat = async (messageSid: string | undefined, body: string) => {
    if (chat !== 'save' || !messageSid || !message.tenantId) return
    const { saveSendInChat } = await import('@/lib/whatsapp-chat-record')
    await saveSendInChat({ tenantId: message.tenantId, messageSid, to: ready.to, typedTo: message.to, body, mediaUrl: message.mediaUrl })
  }
  const provider = getWhatsAppProvider()

  // Longer than one message may be (Twilio 1,600, Meta 4,096): sent as
  // several, in order, cut at paragraph or sentence breaks
  // (lib/whatsapp-split.ts) — the provider's refusal left the sender cutting
  // it up by hand.
  const limit = provider === 'meta' ? META_TEXT_LIMIT : TWILIO_TEXT_LIMIT
  const parts = !message.mediaUrl && message.body ? splitWhatsAppText(message.body, limit) : []
  if (parts.length > 1) {
    let first: { success: boolean; messageId?: string; error?: string; warning?: string } | null = null
    for (let i = 0; i < parts.length; i++) {
      const sent = await sendOne(provider, { ...ready, body: parts[i] }, message.tenantId)
      if (!sent.success) {
        if (i === 0) return sent
        // The chat shows what the customer got, not what was meant to go.
        await saveInChat(first!.messageId, parts.slice(0, i).join('\n\n'))
        return { ...first!, warning: `Only ${i} of ${parts.length} parts were sent: ${sent.error ?? 'unknown error'}` }
      }
      first ??= sent
    }
    // One chat entry for the whole text, as the inbox saves its own.
    await saveInChat(first!.messageId, message.body)
    return { ...first!, warning: `Sent as ${parts.length} messages (WhatsApp allows ${limit.toLocaleString('en-US')} characters in one).` }
  }

  const sent = await sendOne(provider, ready, message.tenantId)
  if (sent.success) await saveInChat(sent.messageId, message.body)
  return sent
}

async function sendOne(
  provider: WhatsAppProvider,
  ready: WhatsAppMessage,
  tenantId: string | null,
): Promise<{ success: boolean; messageId?: string; error?: string; warning?: string }> {
  const result = provider === 'meta' ? await sendViaMeta(ready) : await sendViaTwilio(ready)
  // On record, so a delivery failure reported later reaches the sender
  // (migration 430) instead of being dropped.
  if (result.success && result.messageId) {
    const { recordOutboundWhatsApp } = await import('@/lib/whatsapp-outbound')
    await recordOutboundWhatsApp({ tenantId, messageSid: result.messageId, to: ready.to, body: ready.body })
  }
  return result
}

/**
 * Send an approved template (lib/whatsapp-templates.ts) — the one message
 * WhatsApp accepts after the customer's 24-hour window. Twilio only for now:
 * on the Meta Cloud API a template is sent by name, and no company has one
 * there yet. Recorded like any send, so a later delivery failure reaches the
 * sender. `text` is the filled template text, for the record.
 */
export async function sendWhatsAppTemplate(input: {
  to: string
  contentSid: string
  variables: Record<string, string>
  text: string
  tenantId: string | null
  statusCallback?: string
}): Promise<{ success: boolean; messageId?: string; error?: string }> {
  if (getWhatsAppProvider() === 'meta') {
    return { success: false, error: 'Follow-up templates are not set up for the Meta WhatsApp connection yet.' }
  }
  const to = await internationalNumber(input.to, input.tenantId)
  const result = await sendTemplateViaTwilio({ ...input, to })
  if (result.success && result.messageId) {
    const { recordOutboundWhatsApp } = await import('@/lib/whatsapp-outbound')
    await recordOutboundWhatsApp({ tenantId: input.tenantId, messageSid: result.messageId, to, body: input.text })
  }
  return result
}

/**
 * The number in international form, as both providers need it. Clients are
 * stored as the agency typed them — "0100 123 4567", "0044 20 …" — and the
 * providers only stripped non-digits and added "+", so every server send to a
 * local number went to "+0100…" and was rejected. "00" is the international
 * prefix; a leading 0 is a trunk prefix and takes the sending tenant's country
 * code (lib/communication-utils, the rule the wa.me links already use).
 */
export async function internationalNumber(to: string, tenantId?: string | null): Promise<string> {
  const raw = String(to ?? '').trim()
  const compact = raw.replace(/[\s\-().]/g, '')
  if (compact.startsWith('+')) return compact
  if (compact.startsWith('00')) return '+' + compact.slice(2)
  if (!compact.startsWith('0') || !tenantId) return raw
  const country = await tenantCountry(tenantId)
  const digits = formatPhoneForWhatsApp(compact, country)
  return digits.startsWith('0') ? raw : '+' + digits
}

/**
 * The number as whatsapp_conversations stores it: E.164 with a leading "+",
 * the key the inbound webhook looks conversations up by. Stored without the
 * "+", the customer's reply opened a second conversation (documents audit,
 * round 12). A local "0…" number takes the tenant's country first.
 */
export async function conversationPhoneNumber(to: string, tenantId?: string | null): Promise<string> {
  return toConversationPhone(await internationalNumber(to, tenantId))
}

// Only a country that is set is kept, and for a minute: a send that failed
// for want of one must work once the agency sets it in Settings.
const COUNTRY_CACHE_MS = 60_000
const countryCache = new Map<string, { country: string; at: number }>()
async function tenantCountry(tenantId: string): Promise<string | null> {
  const hit = countryCache.get(tenantId)
  if (hit && Date.now() - hit.at < COUNTRY_CACHE_MS) return hit.country
  try {
    const { createAdminClient } = await import('@/lib/supabase-server')
    const { data } = await createAdminClient().from('tenants').select('operating_country').eq('id', tenantId).maybeSingle()
    const country = (data as { operating_country?: string | null } | null)?.operating_country || null
    if (country) countryCache.set(tenantId, { country, at: Date.now() })
    return country
  } catch {
    return null
  }
}

export async function testWhatsAppConnection(
  testPhone: string
): Promise<{ success: boolean; message: string }> {
  const provider = getWhatsAppProvider()
  const result = await sendWhatsAppMessage({
    to: testPhone,
    body: `✅ Success! Your WhatsApp integration (${provider}) is working correctly. This is a test message from Autoura.`,
    tenantId: null,
    chat: 'none',
  })
  return {
    success: result.success,
    message: result.success
      ? 'Test message sent successfully! Check your WhatsApp.'
      : result.error || 'Failed to send test message'
  }
}

/** Config probe used by status/settings endpoints. */
export function whatsAppProviderStatus(): {
  provider: WhatsAppProvider
  configured: boolean
} {
  const provider = getWhatsAppProvider()
  if (provider === 'meta') {
    return { provider, configured: isMetaConfigured() }
  }
  const hasCredentials = !!(
    process.env.TWILIO_ACCOUNT_SID &&
    (process.env.TWILIO_AUTH_TOKEN || (process.env.TWILIO_API_KEY && process.env.TWILIO_API_SECRET))
  )
  const hasNumber = !!(process.env.TWILIO_WHATSAPP_FROM || process.env.TWILIO_WHATSAPP_NUMBER)
  return { provider, configured: hasCredentials && hasNumber }
}
