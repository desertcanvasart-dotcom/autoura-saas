// ============================================
// Copilot suggest — shared logic for generating draft replies.
// Used by:
//   - POST /api/ai/suggest-reply           (WhatsApp, user-initiated)
//   - POST /api/ai/suggest-email-reply     (Email, user-initiated)
//   - WhatsApp webhook                     (pre-generation on inbound)
//   - Email sync                           (pre-generation on inbound)
// ============================================

import { billTo } from '@/lib/ai/usage'
import { loadReplyRulesBlock } from '@/lib/ai/reply-rules'
import { groupToursLine } from '@/lib/group-tours/auto-reply'
import { copilotCategoriesLine } from '@/lib/customer-page/property-names'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createMessageWithRetry, getUserFriendlyError, isAiServiceError, replyText } from './ai/anthropic-client'
import { whatsappModel } from './ai/models'
import { retrieveKnowledge, formatRetrievalContext, type RetrievedItem } from './copilot-retrieval'
import { messageWords } from '@/lib/whatsapp/transcript'
import { matchEnquiry } from './copilot-match'
import { buildRatesBlock } from './copilot-rates'
import { moneyIn, ratesIn, unknownPrices, type Money } from './copilot-unknown-prices'
import { customerReplyLanguage, replyLanguageLine } from '@/lib/customer-language/reply-language'
import type { CustomerLanguage } from '@/lib/customer-language/languages'

const MODEL = whatsappModel()

export type Tone = 'professional' | 'friendly' | 'formal'
export type Channel = 'whatsapp' | 'email'

function toneInstructions(tone: Tone, channel: Channel): string {
  if (channel === 'email') {
    switch (tone) {
      case 'friendly': return 'Warm and personal. Use the client\'s first name if known. Short paragraphs.'
      case 'formal':   return 'Formal business register. No contractions. Complete sentences, precise language.'
      default:         return 'Professional and helpful. Clear, structured, and concise. Short paragraphs.'
    }
  }
  // WhatsApp
  switch (tone) {
    case 'friendly': return 'Warm, conversational tone. Use contractions and light enthusiasm. One or two emojis are fine when they fit naturally.'
    case 'formal':   return 'Formal, businesslike register. No contractions, no emojis. Precise and respectful.'
    default:         return 'Professional, helpful tone. Clear and concise. No emojis unless the customer used one.'
  }
}

function truncate(s: string, max: number): string {
  if (!s) return ''
  return s.length > max ? s.slice(0, max - 1) + '…' : s
}

interface SuggestContext {
  // What we send to Claude
  transcript: string
  latestInboundText: string
  latestInboundSubject?: string | null
  threadSubject?: string | null

  // Routing
  threadId: string
  inboxId: string
  messages: { direction: 'inbound' | 'outbound'; text: string }[]
}

export interface SuggestResult {
  success: boolean
  error?: string
  thread_id?: string
  inbox_message_id?: string
  tone?: Tone
  drafts?: Array<{
    id: string
    draft_body: string
    ai_confidence: 'high' | 'medium' | 'low' | null
    ai_flags: Record<string, any>
    context_used?: Record<string, unknown> | null
    created_at: string
  }>
  generation_time_ms?: number
  retrieved_count?: number
  /** The prompt answered NO_DRAFT: — no draft stored, the reason is on the inbox entry. */
  skipped?: boolean
  skip_reason?: string
}

/** The prices of the quotes this customer has. None on a failure: the warning then shows, which is the safe side. */
async function quotedTo(supabase: SupabaseClient, tenantId: string, clientId: string | null | undefined): Promise<Money[]> {
  if (!clientId) return []
  const { data } = await supabase.from('b2c_quotes').select('selling_price, price_per_person, currency')
    .eq('tenant_id', tenantId).eq('client_id', clientId).in('status', ['sent', 'viewed', 'accepted'])
  return ((data ?? []) as Array<{ selling_price: number | null; price_per_person: number | null; currency: string | null }>)
    .flatMap(q => [q.selling_price, q.price_per_person].map(Number).filter(n => n > 0).map(amount => ({ amount, currency: q.currency, text: '' })))
}

// ============================================
// Public entry point
// ============================================
interface SuggestArgs {
  supabase: SupabaseClient
  tenantId: string
  channel: Channel
  whatsappConversationId?: string
  // The canonical customer-scoped conversation id (unified_conversations.id).
  // For backwards compat, callers may still pass emailConversationId (deprecated alias).
  unifiedConversationId?: string
  emailConversationId?: string
  reviewerUserId?: string | null    // null on pre-generation (no user context)
  count?: number
  parentDraftId?: string | null
  instruction?: string | null
  // Skip regeneration if pending drafts already exist for latest inbound.
  // True by default so webhook/sync doesn't create duplicate drafts when
  // the user also clicks Suggest Reply manually.
  skipIfPendingExists?: boolean
}

export async function generateDraftReplies(args: SuggestArgs): Promise<SuggestResult> {
  const {
    supabase, tenantId, channel,
    whatsappConversationId,
    reviewerUserId = null,
    count = 2,
    parentDraftId = null,
    instruction = null,
    skipIfPendingExists = false,
  } = args

  // The agency the AI speaks AS. Was a global BUSINESS_NAME env defaulting to
  // Travel2Egypt — every tenant's copilot drafted replies as another company.
  const { data: draftTenant } = await supabase
    .from('tenants').select('company_name').eq('id', tenantId).maybeSingle()
  const businessName = (draftTenant as { company_name?: string } | null)?.company_name || 'the travel agency'
  const unifiedConversationId = args.unifiedConversationId ?? args.emailConversationId

  if (channel === 'whatsapp' && !whatsappConversationId) {
    return { success: false, error: 'whatsappConversationId required for WhatsApp channel' }
  }
  if (channel === 'email' && !unifiedConversationId) {
    return { success: false, error: 'unifiedConversationId required for email channel' }
  }

  const ctx = channel === 'whatsapp'
    ? await loadWhatsAppContext(supabase, tenantId, whatsappConversationId!)
    : await loadEmailContext(supabase, tenantId, unifiedConversationId!)

  if (!ctx.ok) return { success: false, error: ctx.error }

  // Short-circuit if pending drafts already exist for this inbox entry.
  if (skipIfPendingExists) {
    const { data: existingDrafts } = await supabase
      .from('communication_drafts')
      .select('id')
      .eq('inbox_message_id', ctx.inboxId)
      .eq('status', 'pending')
      .limit(1)
    if (existingDrafts && existingDrafts.length > 0) {
      return { success: true, thread_id: ctx.threadId, inbox_message_id: ctx.inboxId, drafts: [] }
    }
  }

  // Resolve tone: per-user if we have a reviewer, else tenant default ('professional')
  let tone: Tone = 'professional'
  if (reviewerUserId) {
    const { data: settings } = await supabase
      .from('copilot_settings')
      .select('tone')
      .eq('tenant_id', tenantId)
      .eq('user_id', reviewerUserId)
      .maybeSingle()
    if (settings?.tone) tone = settings.tone as Tone
    else {
      await supabase
        .from('copilot_settings')
        .insert({ tenant_id: tenantId, user_id: reviewerUserId, tone: 'professional' })
        .then(() => {}, () => {})
    }
  }

  // Semantic retrieval
  const ragQuery = ctx.latestInboundSubject
    ? `${ctx.latestInboundSubject}\n\n${ctx.latestInboundText}`
    : ctx.latestInboundText
  let retrieved: RetrievedItem[] = []
  let retrievalContext = ''
  try {
    retrieved = await retrieveKnowledge(supabase, tenantId, ragQuery, { limit: 6 })
    retrievalContext = formatRetrievalContext(retrieved)
  } catch (err: any) {
    console.error('Copilot RAG retrieval failed:', err?.message)
  }

  // The company's own system prompt (migration 474), email only.
  let tenantSystemPrompt: string | null = null
  if (channel === 'email') {
    const { data: features } = await supabase
      .from('tenant_features').select('copilot_system_prompt').eq('tenant_id', tenantId).maybeSingle()
    const raw = (features as { copilot_system_prompt?: string | null } | null)?.copilot_system_prompt
    tenantSystemPrompt = typeof raw === 'string' && raw.trim() ? raw : null
  }

  // A company prompt quotes prices: find the tours the enquiry is about and
  // hand the model their approved public rates (lib/copilot-match,
  // lib/copilot-rates). The built-in prompt never quotes prices, so nothing
  // is matched — or spent — for it. A failure here drafts without prices.
  let ratesBlock = ''
  let ratesContext: { rates: string; template_ids: string[]; travel_date: string | null; pax: number | null; matched_by_model: boolean } | null = null
  if (tenantSystemPrompt) {
    try {
      const match = await matchEnquiry(supabase, {
        tenantId,
        text: [ctx.latestInboundSubject, ctx.latestInboundText].filter(Boolean).join('\n\n'),
      })
      ratesBlock = await buildRatesBlock(supabase, {
        tenantId, templateIds: match.templateIds, travelDate: match.travelDate, pax: match.pax,
      })
      ratesContext = { rates: ratesBlock, template_ids: match.templateIds, travel_date: match.travelDate, pax: match.pax, matched_by_model: match.usedModel }
    } catch (err: unknown) {
      console.error('Copilot rates lookup failed:', err instanceof Error ? err.message : err)
    }
  }

  // The company's Writing Rules for this channel (lib/ai/reply-rules).
  // Hotel and cruise categories, not names, until the customer's deposit
  // (docs/plans/HOTEL-CATEGORIES.md), with the rules so both prompts carry it.
  const writingRules = [
    await loadReplyRulesBlock(supabase, tenantId, channel),
    await copilotCategoriesLine(supabase as never, tenantId, ctx.clientId),
    // Where to send a customer asking for a group day tour (migration 532).
    await groupToursLine(supabase, tenantId),
  ].filter(Boolean).join('\n\n')

  // The customer's language, when known (their quotes' or their client card's).
  const customerLanguage = await customerReplyLanguage(supabase, tenantId, ctx.clientId)

  // One send-ready reply under a company prompt; options under the built-in one.
  const draftCount = tenantSystemPrompt ? 1 : count

  // Build prompts
  const { systemPrompt, userPromptParts } = buildPrompt({
    businessName,
    channel, tone, ctx, retrievalContext, count: draftCount, parentDraftId, instruction,
    tenantSystemPrompt, ratesBlock, customerLanguage, writingRules,
    // A person clicked Suggest Reply: they decided this email gets a reply, so
    // NO_DRAFT (meant for automatic pre-writing) is not an answer here.
    draftRequested: reviewerUserId !== null,
  })

  // Call Claude
  const startedAt = Date.now()
  let rawDrafts: any[] = []
  // The AI's call on whether a person must take this one (ai_flags.escalate).
  let escalation: { escalate: boolean; escalation_reason: string | null } = { escalate: false, escalation_reason: null }
  let lastError: string | null = null
  // "NO_DRAFT: <reason>" — the prompt decided a person handles this one.
  let skipReason: string | null = null

  // The shared client retries 429/529/500/503. A service failure is named
  // (getUserFriendlyError) — it used to reach the operator as the SDK's raw
  // "401 {"type":"error",...}" text. Only an unusable reply keeps its own message.
  try {
    const resp = await billTo(tenantId, 'Reply drafts', () => createMessageWithRetry({
      model: MODEL,
      // Room for adaptive thinking (on by default since Sonnet 5) plus the drafts.
      max_tokens: 16000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPromptParts.join('\n') }],
    }))
    const reply = readDraftReply(replyText(resp), { plainTextAllowed: Boolean(tenantSystemPrompt) })
    if (reply.kind === 'skip') {
      skipReason = reply.reason
    } else {
      rawDrafts = reply.drafts.slice(0, draftCount)
      if (rawDrafts.length === 0) throw new Error('All drafts were empty')
      escalation = readEscalation(reply.escalate)
    }
  } catch (err: any) {
    lastError = isAiServiceError(err)
      ? getUserFriendlyError(err).message
      : err?.message || String(err)
  }

  const generationTimeMs = Date.now() - startedAt

  if (skipReason !== null) {
    // No draft row: the inbox says why (migration 475).
    await supabase.from('communication_inbox').update({
      status: 'skipped', copilot_skip_reason: skipReason, processed_at: new Date().toISOString(),
    }).eq('id', ctx.inboxId)
    return { success: true, thread_id: ctx.threadId, inbox_message_id: ctx.inboxId, tone, drafts: [], skipped: true, skip_reason: skipReason, generation_time_ms: generationTimeMs }
  }

  if (rawDrafts.length === 0) {
    await supabase.from('communication_inbox').update({ status: 'new' }).eq('id', ctx.inboxId)
    return { success: false, error: lastError || 'AI failed to generate drafts' }
  }

  // Normalize drafts
  const replySubjectHint = channel === 'email'
    ? (ctx.latestInboundSubject && ctx.latestInboundSubject.toLowerCase().startsWith('re:')
        ? ctx.latestInboundSubject
        : `Re: ${ctx.latestInboundSubject || ctx.threadSubject || ''}`.trim())
    : null

  const normalized = rawDrafts
    .filter((d: any) => typeof d?.body === 'string' && d.body.trim())
    .map((d: any) => ({
      body: d.body.trim(),
      subject: channel === 'email' && typeof d.subject === 'string' && d.subject.trim()
        ? d.subject.trim()
        : replySubjectHint,
      confidence: (d.confidence === 'high' || d.confidence === 'medium' || d.confidence === 'low' ? d.confidence : 'medium') as 'high' | 'medium' | 'low',
      rationale: d.rationale || null,
    }))

  if (normalized.length === 0) {
    return { success: false, error: 'AI output had no valid drafts' }
  }

  // If regenerating, reject previous pending siblings
  if (parentDraftId) {
    await supabase
      .from('communication_drafts')
      .update({
        status: 'rejected',
        reviewed_by: reviewerUserId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('inbox_message_id', ctx.inboxId)
      .eq('status', 'pending')
  }

  // The amounts it may write: the rates it was handed, what the company or this
  // person told it, reviewed knowledge, and the customer's own quotes. A past
  // reply is no source: its prices were for another customer.
  const known: Money[] = [
    ...ratesIn(ratesBlock),
    ...[tenantSystemPrompt ?? '', writingRules, instruction ?? '', ...retrieved.filter(r => r.source_type.startsWith('kb_')).map(r => r.answer_text)].flatMap(moneyIn),
    ...await quotedTo(supabase, tenantId, ctx.clientId),
  ]

  // Persist drafts
  const rows = normalized.map((d) => ({
    tenant_id: tenantId,
    thread_id: ctx.threadId,
    inbox_message_id: ctx.inboxId,
    parent_draft_id: parentDraftId,
    draft_body: d.body,
    ai_model: MODEL,
    ai_confidence: d.confidence,
    ai_flags: {
      tone,
      subject: channel === 'email' ? d.subject : null,
      rationale: d.rationale,
      instruction,
      pregenerated: reviewerUserId === null,
      unknown_prices: unknownPrices(d.body, known),
      // The review panel's red banner reads these; nothing set them before.
      ...(escalation.escalate ? escalation : {}),
    },
    context_used: {
      message_count: ctx.messages.length,
      retrieved: retrieved.map((r) => ({ id: r.id, type: r.source_type, similarity: Number(r.similarity.toFixed(3)) })),
      // What prices the model was given — the composer's "Prices used" panel.
      ...(ratesContext ?? {}),
      ...(tenantSystemPrompt ? { tenant_prompt: true } : {}),
    },
    generation_time_ms: generationTimeMs,
    status: 'pending',
    send_channel: channel,
  }))

  const { data: inserted, error: insertErr } = await supabase
    .from('communication_drafts')
    .insert(rows)
    .select('id, draft_body, ai_confidence, ai_flags, context_used, created_at')

  if (insertErr) return { success: false, error: insertErr.message }

  await supabase.from('communication_inbox').update({ status: 'draft_ready' }).eq('id', ctx.inboxId)
  await supabase.from('communication_threads').update({ last_draft_at: new Date().toISOString() }).eq('id', ctx.threadId)

  return {
    success: true,
    thread_id: ctx.threadId,
    inbox_message_id: ctx.inboxId,
    tone,
    drafts: (inserted || []) as any,
    generation_time_ms: generationTimeMs,
    retrieved_count: retrieved.length,
  }
}

// ============================================
// Channel-specific context loaders
// ============================================
export type LoadedContext =
  | { ok: true; threadId: string; inboxId: string; clientId?: string | null; messages: { direction: 'inbound' | 'outbound'; text: string }[]; transcript: string; latestInboundText: string; latestInboundSubject?: string | null; threadSubject?: string | null }
  | { ok: false; error: string }

/** Exported for the agent API (POST /api/v1/conversations/[id]/drafts), which runs it through pgClient. */
export async function loadWhatsAppContext(
  supabase: SupabaseClient, tenantId: string, whatsappConversationId: string
): Promise<LoadedContext> {
  const { data: waConv } = await supabase
    .from('whatsapp_conversations')
    .select('id, phone_number, client_id, client_name, tenant_id')
    .eq('id', whatsappConversationId)
    .single()
  if (!waConv || waConv.tenant_id !== tenantId) return { ok: false, error: 'Conversation not found' }

  // Thread
  let threadId: string
  const { data: existingThread } = await supabase
    .from('communication_threads')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('channel', 'whatsapp')
    .eq('whatsapp_conversation_id', whatsappConversationId)
    .maybeSingle()

  if (existingThread?.id) {
    threadId = existingThread.id
  } else {
    const { data: newThread } = await supabase
      .from('communication_threads')
      .insert({
        tenant_id: tenantId, channel: 'whatsapp', whatsapp_conversation_id: whatsappConversationId,
        client_id: waConv.client_id, client_name: waConv.client_name,
        contact_info: waConv.phone_number, status: 'open', urgency: 'normal',
        last_message_at: new Date().toISOString(), message_count: 0,
      })
      .select('id').single()
    if (!newThread) return { ok: false, error: 'Failed to create thread' }
    threadId = newThread.id
  }

  // Messages
  const { data: rawMessages } = await supabase
    .from('whatsapp_messages')
    .select('direction, message_body, message_text, sent_at, message_sid, metadata')
    .eq('conversation_id', whatsappConversationId)
    .order('sent_at', { ascending: false })
    .limit(20)

  const messages = (rawMessages || [])
    .map((m: any) => ({
      direction: m.direction,
      // A voice note's words are its transcript (lib/whatsapp/transcript).
      text: messageWords(m),
      sent_at: m.sent_at,
      sid: m.message_sid,
    }))
    .filter((m: any) => m.text)
    .reverse()

  if (messages.length === 0) return { ok: false, error: 'No messages yet' }
  const latestInbound = [...messages].reverse().find((m) => m.direction === 'inbound')
  if (!latestInbound) return { ok: false, error: 'No inbound message to reply to' }

  // Inbox
  let inboxId: string
  const { data: existingInbox } = await supabase
    .from('communication_inbox')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('channel', 'whatsapp')
    .eq('source_message_id', latestInbound.sid)
    .maybeSingle()

  if (existingInbox?.id) {
    inboxId = existingInbox.id
    await supabase.from('communication_inbox').update({ status: 'draft_pending' }).eq('id', inboxId)
  } else {
    const snippet = latestInbound.text.length > 140 ? latestInbound.text.slice(0, 137) + '...' : latestInbound.text
    const { data: newInbox } = await supabase
      .from('communication_inbox')
      .insert({
        tenant_id: tenantId, thread_id: threadId, channel: 'whatsapp',
        source_message_id: latestInbound.sid || `synthetic-${Date.now()}`,
        sender_name: waConv.client_name, sender_contact: waConv.phone_number,
        message_body: latestInbound.text, message_snippet: snippet,
        status: 'draft_pending', received_at: latestInbound.sent_at || new Date().toISOString(),
      })
      .select('id').single()
    if (!newInbox) return { ok: false, error: 'Failed to create inbox entry' }
    inboxId = newInbox.id
  }

  const transcript = messages
    .map((m) => `${m.direction === 'inbound' ? 'Customer' : 'Agent'}: ${m.text}`)
    .join('\n')

  return {
    ok: true,
    threadId,
    inboxId,
    clientId: waConv.client_id ?? null,
    messages: messages.map((m) => ({ direction: m.direction, text: m.text })),
    transcript,
    latestInboundText: latestInbound.text,
  }
}

/** Exported for the agent API, as loadWhatsAppContext. */
export async function loadEmailContext(
  supabase: SupabaseClient, tenantId: string, unifiedConversationId: string
): Promise<LoadedContext> {
  const { data: conv } = await supabase
    .from('unified_conversations')
    .select('id, tenant_id, client_id, contact_name, contact_email')
    .eq('id', unifiedConversationId)
    .single()
  if (!conv || conv.tenant_id !== tenantId) return { ok: false, error: 'Conversation not found' }

  const { data: rawMessages } = await supabase
    .from('email_messages')
    .select('gmail_message_id, gmail_thread_id, direction, from_email, subject, body_text, snippet, sent_at')
    .eq('unified_conversation_id', unifiedConversationId)
    .order('sent_at', { ascending: false })
    .limit(10)

  const messages = (rawMessages || [])
    .map((m: any) => ({
      message_id: m.gmail_message_id,
      direction: m.direction,
      from: m.from_email,
      subject: m.subject || '',
      text: (m.body_text || m.snippet || '').trim(),
      sent_at: m.sent_at,
    }))
    .filter((m: any) => m.text)
    .reverse()

  if (messages.length === 0) return { ok: false, error: 'No messages yet' }
  const latestInbound = [...messages].reverse().find((m) => m.direction === 'inbound')
  if (!latestInbound) return { ok: false, error: 'No inbound message to reply to' }

  // Most recent thread subject comes from the latest message; unified_conversations
  // doesn't store one.
  const threadSubject = [...messages].reverse().find((m) => m.subject)?.subject || null

  // Thread (communication_threads)
  let threadId: string
  const { data: existingThread } = await supabase
    .from('communication_threads')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('channel', 'email')
    .eq('unified_conversation_id', unifiedConversationId)
    .maybeSingle()

  if (existingThread?.id) {
    threadId = existingThread.id
  } else {
    const { data: newThread } = await supabase
      .from('communication_threads')
      .insert({
        tenant_id: tenantId,
        channel: 'email',
        unified_conversation_id: unifiedConversationId,
        client_id: conv.client_id,
        client_name: conv.contact_name,
        contact_info: conv.contact_email || 'unknown',
        subject: threadSubject,
        status: 'open',
        urgency: 'normal',
        last_message_at: new Date().toISOString(),
        message_count: 0,
      })
      .select('id').single()
    if (!newThread) return { ok: false, error: 'Failed to create thread' }
    threadId = newThread.id
  }

  // Inbox
  let inboxId: string
  const { data: existingInbox } = await supabase
    .from('communication_inbox')
    .select('id')
    .eq('tenant_id', tenantId)
    .eq('channel', 'email')
    .eq('source_message_id', latestInbound.message_id)
    .maybeSingle()

  if (existingInbox?.id) {
    inboxId = existingInbox.id
    await supabase.from('communication_inbox').update({ status: 'draft_pending' }).eq('id', inboxId)
  } else {
    const snippet = latestInbound.text.length > 140 ? latestInbound.text.slice(0, 137) + '...' : latestInbound.text
    const { data: newInbox } = await supabase
      .from('communication_inbox')
      .insert({
        tenant_id: tenantId, thread_id: threadId, channel: 'email',
        source_message_id: latestInbound.message_id,
        sender_name: conv.contact_name,
        sender_contact: latestInbound.from || conv.contact_email,
        message_body: latestInbound.text, message_snippet: snippet,
        subject: latestInbound.subject, status: 'draft_pending',
        received_at: latestInbound.sent_at || new Date().toISOString(),
      })
      .select('id').single()
    if (!newInbox) return { ok: false, error: 'Failed to create inbox entry' }
    inboxId = newInbox.id
  }

  const transcript = messages
    .map((m) => {
      const who = m.direction === 'inbound' ? `Customer (${m.from})` : 'Agent'
      const subj = m.subject ? ` — "${m.subject}"` : ''
      return `${who}${subj}:\n${truncate(m.text, 800)}`
    })
    .join('\n\n---\n\n')

  return {
    ok: true,
    threadId,
    inboxId,
    clientId: conv.client_id ?? null,
    messages: messages.map((m) => ({ direction: m.direction, text: m.text })),
    transcript,
    latestInboundText: latestInbound.text,
    latestInboundSubject: latestInbound.subject,
    threadSubject,
  }
}

// ============================================
// Prompt builder
// ============================================
/** The placeholders a company's own system prompt may use. */
export function fillTenantPrompt(template: string, values: { businessName: string; tone: Tone; ratesBlock: string }): string {
  return template
    .replace(/\{\{\s*COMPANY_NAME\s*\}\}/g, values.businessName)
    .replace(/\{\{\s*TONE\s*\}\}/g, values.tone)
    .replace(/\{\{\s*RATES_BLOCK\s*\}\}/g, values.ratesBlock)
}

/** Longest company system prompt accepted (settings route and here). */
export const MAX_TENANT_SYSTEM_PROMPT_CHARS = 20_000

export function buildPrompt(args: {
  businessName: string
  channel: Channel
  tone: Tone
  ctx: Pick<LoadedContext & { ok: true }, 'transcript' | 'latestInboundText' | 'latestInboundSubject' | 'threadSubject'>
  retrievalContext: string
  count: number
  parentDraftId: string | null
  instruction: string | null
  /** tenant_features.copilot_system_prompt — email only; null/blank = the built-in prompt. */
  tenantSystemPrompt?: string | null
  /** lib/copilot-rates buildRatesBlock — '' when no tour matched. */
  ratesBlock?: string
  /** A team member asked for this draft (not pre-generation): always write one. */
  draftRequested?: boolean
  /** lib/customer-language/reply-language — the customer's language when known and not English. */
  customerLanguage?: Exclude<CustomerLanguage, 'en'> | null
  /** lib/ai/reply-rules: the company's Writing Rules for this channel; '' = none. */
  writingRules?: string
}): { systemPrompt: string; userPromptParts: string[] } {
  const { businessName, channel, tone, ctx, retrievalContext, count, parentDraftId, instruction } = args

  if (channel === 'whatsapp') {
    const systemPrompt = `You are an AI reply assistant for a travel agency named "${businessName}". You help a human agent draft WhatsApp replies to customers and business partners.

TONE: ${tone}
${toneInstructions(tone, 'whatsapp')}

RULES
- Write replies from the agent's perspective ("we", "our team"), not the customer's.
- Keep replies to 2–5 short sentences unless the customer asked a complex question.
- Not every sender is a customer. When the message comes from a supplier or partner (a hotel, cruise, guide, transport company or another agency) about a booking, availability, rates, a confirmation or a payment, reply as one business to another: confirm the details back, answer or ask for what is missing (e.g. a confirmation number), never share what we charge our clients, and do not agree to new rates, payment terms or cancellations — set "escalate.needed" when a person must decide that.
- Do NOT invent prices, dates, availability, or itinerary details the transcript doesn't provide. If specific info is needed, ask a clarifying question or promise to follow up.
- Match the customer's language (if they wrote in Arabic, reply in Arabic).
- Never sign the message (the agent will add their signature manually).
- Set "escalate.needed" to true only when a person must handle this before any reply goes out: a complaint, a refund or cancellation demand, an emergency or safety issue, a legal threat, or a request no draft can safely answer. Otherwise false.
- Output valid JSON only. No markdown, no backticks.

OUTPUT SHAPE
{
  "drafts": [
    { "body": "reply text", "confidence": "high" | "medium" | "low", "rationale": "brief, one-line reason this reply fits" }
  ],
  "escalate": { "needed": true | false, "reason": "one line, only when needed" }
}

Generate exactly ${count} distinct draft reply option${count === 1 ? '' : 's'}. Each draft should take a slightly different angle (e.g. one direct, one that asks a clarifying question, one that offers a next step).`

    const userPromptParts: string[] = [
      `Conversation so far (most recent last):\n${ctx.transcript}`,
      `\nLatest message to reply to:\n"${ctx.latestInboundText}"`,
    ]
    if (retrievalContext) userPromptParts.push(`\n---\n${retrievalContext}\n---\nUse the knowledge above where it directly answers the customer. Do NOT copy past replies verbatim — use them as style and factual reference.`)
    // In the request, not the system prompt, so a company's own prompt gets it too.
    if (args.writingRules) userPromptParts.push(`\n${args.writingRules}`)
    if (args.customerLanguage) userPromptParts.push(`\n${replyLanguageLine(args.customerLanguage)}`)
    if (instruction) userPromptParts.push(`\nAgent guidance for this round: ${instruction}`)
    if (parentDraftId) userPromptParts.push(`\nThe previous drafts were dismissed. Offer different angles this time.`)

    return { systemPrompt, userPromptParts }
  }

  // Email
  const replySubjectHint = ctx.latestInboundSubject && ctx.latestInboundSubject.toLowerCase().startsWith('re:')
    ? ctx.latestInboundSubject
    : `Re: ${ctx.latestInboundSubject || ctx.threadSubject || ''}`.trim()

  // A company's own prompt, verbatim, when it has one. The built-in prompt
  // below stays exactly as it was for everyone else.
  const tenantPrompt = args.tenantSystemPrompt?.trim()
    ? fillTenantPrompt(args.tenantSystemPrompt, { businessName, tone, ratesBlock: args.ratesBlock ?? '' })
    : null

  const systemPrompt = tenantPrompt ?? `You are an AI reply assistant for a travel agency named "${businessName}". You help a human agent draft email replies to customers and business partners.

TONE: ${tone}
${toneInstructions(tone, 'email')}

RULES
- Write each reply from the agent's perspective ("we", "our team"), not the customer's.
- Emails run 2–5 short paragraphs. Use greeting + body + closing. No signature — the agent adds theirs.
- Not every sender is a customer. When the message comes from a supplier or partner (a hotel, cruise, guide, transport company or another agency) about a booking, availability, rates, a confirmation or a payment, reply as one business to another: confirm the details back, answer or ask for what is missing (e.g. a confirmation number), never share what we charge our clients, and do not agree to new rates, payment terms or cancellations — set "escalate.needed" when a person must decide that.
- Do NOT invent prices, dates, availability, or itinerary details the transcript doesn't provide. If specific info is needed, ask a clarifying question or promise to follow up.
- Match the customer's language (if they wrote in Arabic, reply in Arabic).
- Keep subject aligned with the thread subject. Default to "${replySubjectHint}" unless the topic clearly shifted.
- Set "escalate.needed" to true only when a person must handle this before any reply goes out: a complaint, a refund or cancellation demand, an emergency or safety issue, a legal threat, or a request no draft can safely answer. Otherwise false.
- Output valid JSON only. No markdown, no backticks.

OUTPUT SHAPE
{
  "drafts": [
    { "subject": "Re: ...", "body": "reply body with paragraph breaks as \\n\\n", "confidence": "high" | "medium" | "low", "rationale": "one-line reason this reply fits" }
  ],
  "escalate": { "needed": true | false, "reason": "one line, only when needed" }
}

Generate exactly ${count} distinct draft option${count === 1 ? '' : 's'}. Each draft should take a slightly different angle (e.g. one direct answer, one that asks a clarifying question, one that offers a next step).`

  const userPromptParts: string[] = [
    `Thread subject: "${ctx.threadSubject || '(none)'}"`,
    `\nConversation so far (oldest to newest):\n${ctx.transcript}`,
    `\nLatest email to reply to:\nSubject: ${ctx.latestInboundSubject || '(none)'}\n${ctx.latestInboundText}`,
  ]
  if (retrievalContext) userPromptParts.push(`\n---\n${retrievalContext}\n---\nUse the knowledge above where it directly answers the customer. Do NOT copy past replies verbatim — use them as style and factual reference.`)
  if (args.writingRules) userPromptParts.push(`\n${args.writingRules}`)
  if (args.customerLanguage) userPromptParts.push(`\n${replyLanguageLine(args.customerLanguage)}`)
  if (instruction) userPromptParts.push(`\nAgent guidance for this round: ${instruction}`)
  if (parentDraftId) userPromptParts.push(`\nThe previous drafts were dismissed. Offer different angles this time.`)
  if (args.draftRequested) userPromptParts.push(`\n${DRAFT_REQUESTED}`)

  return { systemPrompt, userPromptParts }
}

/** Added when a person asked for the draft: they have decided it gets a reply. */
export const DRAFT_REQUESTED = 'A member of our team opened this email and asked for a draft reply, so write one. Do not answer NO_DRAFT, whatever kind of email this is (a supplier, a partner, an existing client): follow the instructions for that kind of sender.'

type DraftReply =
  | { kind: 'skip'; reason: string }
  | { kind: 'drafts'; drafts: Array<{ body?: unknown; subject?: unknown; confidence?: unknown; rationale?: unknown }>; escalate: unknown }

/**
 * Read the model's reply: "NO_DRAFT: <reason>" is a skip; the built-in JSON
 * shape is drafts; under a company prompt, which writes the email itself,
 * any other text is the one draft. Throws when nothing usable came back.
 */
export function readDraftReply(raw: string, opts: { plainTextAllowed: boolean }): DraftReply {
  const text = (raw ?? '').trim()
  if (!text) throw new Error('Non-text response')
  const skip = /^NO_DRAFT:\s*(.*)/i.exec(text)
  if (skip) return { kind: 'skip', reason: (skip[1].split('\n')[0].trim() || 'not a travel enquiry').slice(0, 300) }

  const unfenced = text.replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '')
  try {
    const parsed = JSON.parse(unfenced)
    if (parsed && Array.isArray(parsed.drafts) && parsed.drafts.length > 0) {
      return { kind: 'drafts', drafts: parsed.drafts, escalate: parsed.escalate }
    }
    if (!opts.plainTextAllowed) throw new Error('No drafts in response')
  } catch (err) {
    if (!opts.plainTextAllowed) throw err instanceof SyntaxError ? new Error('AI reply was not valid JSON') : err
  }
  return { kind: 'drafts', drafts: [{ body: text, confidence: 'medium' }], escalate: null }
}

/** The AI's escalation verdict, from `{ needed, reason }`; anything else is "no". */
export function readEscalation(raw: unknown): { escalate: boolean; escalation_reason: string | null } {
  const r = raw as { needed?: unknown; reason?: unknown } | null | undefined
  if (!r || r.needed !== true) return { escalate: false, escalation_reason: null }
  const reason = typeof r.reason === 'string' && r.reason.trim() ? r.reason.trim().slice(0, 300) : null
  return { escalate: true, escalation_reason: reason }
}
