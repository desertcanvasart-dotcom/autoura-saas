// ============================================
// AUTOURA - WHATSAPP PROVIDER DISPATCHER
// ============================================
// Single entry point for outbound WhatsApp. Routes to either:
//   - Twilio               (lib/twilio-whatsapp.ts)   — the default
//   - Meta Cloud API       (lib/whatsapp-cloud-api.ts) — direct, no BSP
//
// Chosen per sending number (docs/plans/META-WHATSAPP.md): a number listed
// in META_WHATSAPP_NUMBERS goes through Meta, every other number through
// Twilio, so numbers move one at a time and a company that has not moved
// is untouched. WHATSAPP_PROVIDER=meta puts every number on Meta. Taking a
// number off the list sends it through Twilio again.
// ============================================

import {
  sendWhatsAppMessage as sendViaTwilio,
  sendWhatsAppTemplate as sendTemplateViaTwilio,
  formatWhatsAppNumber,
  type WhatsAppMessage
} from './twilio-whatsapp'
import { sendViaMeta, sendTemplateViaMeta, isMetaConfigured } from './whatsapp-cloud-api'
import { noSenderMessage, providerForNumber, whatsAppSenderFor } from './whatsapp-tenant'
import { connectionForTenant } from './whatsapp-connection'
import { formatPhoneForWhatsApp } from './communication-utils'
import { isWhatsAppUserId, toConversationPhone } from './whatsapp-phone'
import { noTemplateMessage, sendRule, type RefusalCode, type SendingNumber } from './whatsapp-rules'
import { purposeInfo, templateToSend, type TemplatePurpose, type TemplateValues } from './whatsapp-templates'
import { splitWhatsAppText, META_TEXT_LIMIT, TWILIO_TEXT_LIMIT } from './whatsapp-split'

export type WhatsAppProvider = 'twilio' | 'meta'

/**
 * A message and where it shows. `chat` is REQUIRED, so no new sender forgets
 * it (a quote the customer had read was missing from their chat, 2026-12-08):
 *   'save'   — sent to a customer: saved in their chat (lib/whatsapp-chat-record)
 *   'caller' — the sender writes the chat row itself (the inbox, the AI reply)
 *   'none'   — not to a customer (a guide, a supplier, a test)
 *
 * WhatsApp's rules are asked before every send for a company
 * (lib/whatsapp-rules): nobody who said stop, nothing typed after 24 hours.
 */
export type OutgoingWhatsApp = WhatsAppMessage & {
  chat: 'save' | 'caller' | 'none'
  /**
   * After 24 hours, send the company's approved template for this instead,
   * when it has one and every blank has a value. Without, the send is refused.
   */
  orTemplate?: { purpose: TemplatePurpose; values: TemplateValues; language?: string | null }
}

export interface WhatsAppSendResult {
  success: boolean
  messageId?: string
  error?: string
  warning?: string
  /** Refused by a rule before it left (lib/whatsapp-rules). */
  code?: RefusalCode
  /** An approved template went instead of the message: its text. */
  sentTemplate?: string
}

export type { WhatsAppMessage }
export { formatWhatsAppNumber }

/** Every number's connection when WHATSAPP_PROVIDER says so; per number, see providerForTenant. */
export function getWhatsAppProvider(): WhatsAppProvider {
  return process.env.WHATSAPP_PROVIDER === 'meta' ? 'meta' : 'twilio'
}

/** The number a company sends from (its own, else the shared one), E.164, or null. */
export async function sendingNumberFor(tenantId: string | null | undefined): Promise<string | null> {
  let db: Parameters<typeof whatsAppSenderFor>[0] = null
  if (tenantId) {
    try {
      const { createAdminClient } = await import('@/lib/supabase-server')
      db = createAdminClient() as unknown as typeof db
    } catch { /* the shared number */ }
  }
  const from = await whatsAppSenderFor(db, tenantId ?? null)
  return from ? from.replace(/^whatsapp:/, '') : null
}

/**
 * Which connection a company's sends go through: Meta when it connected its
 * own WhatsApp account, else the one its number is on. Throws when that could
 * not be checked.
 */
export async function providerForTenant(tenantId: string | null | undefined): Promise<WhatsAppProvider> {
  if (await connectionForTenant(tenantId)) return 'meta'
  if (getWhatsAppProvider() === 'meta' || !process.env.META_WHATSAPP_NUMBERS) return getWhatsAppProvider()
  return providerForNumber(await sendingNumberFor(tenantId))
}

/**
 * The number a company's messages leave from, and whether it is on Meta. Its
 * own connection wins over its Twilio number, which may still receive. Throws
 * when that could not be checked.
 */
export async function replyNumberFor(tenantId: string): Promise<SendingNumber> {
  const own = await connectionForTenant(tenantId)
  if (own) return { number: own.number, meta: true }
  const number = await sendingNumberFor(tenantId)
  return { number, meta: providerForNumber(number) === 'meta' }
}

/** Not known which connection is the company's: nothing goes out, rather than from the wrong one. */
function couldNotCheck(error: unknown): { success: false; error: string } {
  console.error('WhatsApp connection check failed — nothing sent:', (error as Error).message)
  return { success: false, error: noSenderMessage('lookup_failed') }
}

/**
 * Send a WhatsApp message via the active provider. Both providers return
 * the same shape; messageId is a Twilio SID or a Meta wamid — either way
 * it goes into whatsapp_messages.message_sid and stays unique.
 */
export async function sendWhatsAppMessage(
  { chat, orTemplate, ...message }: OutgoingWhatsApp
): Promise<WhatsAppSendResult> {
  const ready = { ...message, to: await internationalNumber(message.to, message.tenantId) }
  if (message.tenantId) {
    let from: SendingNumber
    try {
      from = await replyNumberFor(message.tenantId)
    } catch (error) {
      return couldNotCheck(error)
    }
    const rule = await sendRule(message.tenantId, ready.to, from)
    if (!rule.ok) {
      if (rule.code !== 'window_closed' || !orTemplate) return { success: false, code: rule.code, error: rule.error }
      return await sendPurposeTemplate({ ...orTemplate, tenantId: message.tenantId, to: ready.to, typedTo: message.to, saveInChat: chat === 'save', because: rule.because! })
        ?? { success: false, code: rule.code, error: noTemplateMessage(rule.because!, purposeInfo(orTemplate.purpose).label) }
    }
  }
  const saveInChat = async (messageSid: string | undefined, body: string) => {
    if (chat !== 'save' || !messageSid || !message.tenantId) return
    const { saveSendInChat } = await import('@/lib/whatsapp-chat-record')
    await saveSendInChat({ tenantId: message.tenantId, messageSid, to: ready.to, typedTo: message.to, body, mediaUrl: message.mediaUrl })
  }
  let provider: WhatsAppProvider
  try {
    provider = await providerForTenant(message.tenantId)
  } catch (error) {
    return couldNotCheck(error)
  }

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

/**
 * The company's approved template for this, in the customer's language or in
 * English. null when it has none that can go, so the reason is the closed
 * window; a template WhatsApp refused says that instead.
 */
async function sendPurposeTemplate(o: {
  purpose: TemplatePurpose; values: TemplateValues; language?: string | null
  tenantId: string; to: string; typedTo: string; saveInChat: boolean; because: string
}): Promise<WhatsAppSendResult | null> {
  const { chatLanguage, companyTemplates } = await import('./whatsapp-template-store')
  let chosen: ReturnType<typeof templateToSend>
  try {
    const [list, provider, language] = await Promise.all([
      companyTemplates(o.tenantId), providerForTenant(o.tenantId), o.language ?? chatLanguage(o.tenantId, o.to),
    ])
    chosen = templateToSend(list, o.purpose, language, provider, o.values)
  } catch (error) {
    console.error('WhatsApp templates not read:', (error as Error).message)
    return null
  }
  if (!chosen) return null
  const { template, variables, text } = chosen
  const sent = await sendWhatsAppTemplate({
    to: o.to, tenantId: o.tenantId, variables, text, category: template.category ?? undefined,
    template: { contentSid: template.contentSid ?? undefined, meta: template.meta ?? undefined },
    statusCallback: `${process.env.NEXT_PUBLIC_APP_URL || 'https://autoura.net'}/api/whatsapp/status-callback`,
  })
  if (!sent.success) return sent
  if (o.saveInChat && sent.messageId) {
    const { saveSendInChat } = await import('@/lib/whatsapp-chat-record')
    await saveSendInChat({ tenantId: o.tenantId, messageSid: sent.messageId, to: o.to, typedTo: o.typedTo, body: text })
  }
  return {
    ...sent, sentTemplate: text,
    warning: `${o.because}. Your approved “${purposeInfo(o.purpose).label}” template went instead of the full message.`,
  }
}

/** The number a send just left from, for the record. Unknown is null: the message has already gone. */
async function leftFrom(tenantId: string | null): Promise<string | null> {
  if (!tenantId) return null
  try {
    return (await replyNumberFor(tenantId)).number
  } catch {
    return null
  }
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
    await recordOutboundWhatsApp({ tenantId, messageSid: result.messageId, to: ready.to, body: ready.body, from: await leftFrom(tenantId) })
  }
  return result
}

/** An approved template, as each connection knows it: Twilio's HX id, or Meta's name and language. */
export interface TemplateRef {
  contentSid?: string
  meta?: { name: string; language: string }
}

/**
 * Send an approved template (lib/whatsapp-templates.ts): the one message
 * WhatsApp accepts after the customer's 24-hour window. Goes through the
 * connection the company's number is on, with that connection's id for the
 * template. Recorded like any send (unless `record: false`), so a later
 * delivery failure reaches the sender. `text` is the filled template text.
 */
export async function sendWhatsAppTemplate(input: {
  to: string
  template: TemplateRef
  variables: Record<string, string>
  text: string
  tenantId: string | null
  statusCallback?: string
  /** A sign-in code: Meta's copy-code button gets it too. */
  code?: string
  /** Meta's category for it, for the company's count: utility, marketing. */
  category?: string
  record?: boolean
}): Promise<{ success: boolean; messageId?: string; error?: string; code?: RefusalCode }> {
  const to = await internationalNumber(input.to, input.tenantId)
  if (input.tenantId) {
    const rule = await sendRule(input.tenantId, to, 'template')
    if (!rule.ok) return { success: false, code: rule.code, error: rule.error }
  }
  let provider: WhatsAppProvider
  try {
    provider = await providerForTenant(input.tenantId)
  } catch (error) {
    return couldNotCheck(error)
  }
  let result: { success: boolean; messageId?: string; error?: string }
  if (provider === 'meta') {
    const meta = input.template.meta
    if (!meta) return { success: false, error: 'This WhatsApp number is on Meta, and this template has no Meta name yet. Add it in Settings → WhatsApp.' }
    result = await sendTemplateViaMeta({ to, name: meta.name, language: meta.language, variables: input.variables, tenantId: input.tenantId, codeButton: input.code })
  } else {
    const contentSid = input.template.contentSid
    if (!contentSid) return { success: false, error: 'This template has no Twilio ID (HX…). Add it in Settings → WhatsApp.' }
    result = await sendTemplateViaTwilio({ to, contentSid, variables: input.variables, tenantId: input.tenantId, statusCallback: input.statusCallback })
  }
  if (result.success && result.messageId && input.record !== false) {
    const { recordOutboundWhatsApp } = await import('@/lib/whatsapp-outbound')
    await recordOutboundWhatsApp({
      tenantId: input.tenantId, messageSid: result.messageId, to, body: input.text, from: await leftFrom(input.tenantId),
      template: { name: (provider === 'meta' ? input.template.meta?.name : input.template.contentSid) ?? '', category: input.code ? 'authentication' : input.category ?? null },
    })
  }
  return result
}

/**
 * The one message somebody still gets after STOP: that they are unsubscribed.
 * The stop itself does not hold it back. The 24 hours do: somebody who wrote
 * STOP to a company's old number cannot be answered from its new one, and is
 * not shown as told. Nothing else may use this.
 */
export async function sendStopNotice(input: { tenantId: string; to: string; body: string }): Promise<WhatsAppSendResult> {
  let provider: WhatsAppProvider
  let from: SendingNumber
  try {
    from = await replyNumberFor(input.tenantId)
    provider = await providerForTenant(input.tenantId)
  } catch (error) {
    return couldNotCheck(error)
  }
  const rule = await sendRule(input.tenantId, input.to, from, true)
  if (!rule.ok) return { success: false, code: rule.code, error: rule.error }
  const sent = await sendOne(provider, input, input.tenantId)
  if (sent.success && sent.messageId) {
    const { saveSendInChat } = await import('@/lib/whatsapp-chat-record')
    await saveSendInChat({ ...input, messageSid: sent.messageId, typedTo: input.to })
  }
  return sent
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
  if (isWhatsAppUserId(raw)) return raw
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
  const provider = await providerForTenant(null)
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
export function whatsAppProviderStatus(provider: WhatsAppProvider = getWhatsAppProvider()): {
  provider: WhatsAppProvider
  configured: boolean
} {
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
