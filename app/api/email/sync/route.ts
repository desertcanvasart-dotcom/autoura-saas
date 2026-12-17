import { inboundAiAllowed } from '@/lib/ai-guard'
import { secretMatches } from '@/lib/support/probe-auth'
import { NextRequest, NextResponse } from 'next/server'
import { officeRule, isOfficeAddress, type OfficeRule } from '@/lib/email/office-addresses'
import { repairOfficeDirections } from '@/lib/email/repair-direction'
import { createLeadsFromNewConversations, type NewConversation } from '@/lib/email/create-leads'
import { contactNameFromThread, fillMissingContactNames, headerAddresses } from '@/lib/email/contact-name'

/** Either client writes the same rows; the sweep's is the service role. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseLike = { from(table: string): any }
import { after } from 'next/server'
import { requireAuth, createAdminClient, adminDb } from '@/lib/supabase-server'
import { autoLinkEmails, type SyncedEmailRef } from '@/lib/email-auto-link'
import { matchRateReplies, type SyncedReply } from '@/lib/rate-requests/send'
import { syncQueries } from '@/lib/inbox-business-filter'
import { getGmailClient, refreshAccessToken, fillMissingBodies } from '@/lib/gmail'
import { messageBodies, messageAttachments } from '@/lib/email/message-body'
import { applyGmailChanges } from '@/lib/email/mail-state'
import { generateDraftReplies } from '@/lib/copilot-suggest'
import { answerGroupToursByEmail } from '@/lib/group-tours/auto-reply'
import { noticeExtrasByEmail } from '@/lib/extras-chat/notice'
import { fillEmailSenders } from '@/lib/inbox/who-replied'
import { collectCandidates, storedIds, downloadMessages } from '@/lib/email/gmail-candidates'
import { tenantClientEmails } from '@/lib/email/tenant-client-emails'
import { applyRulesToNewMail } from '@/lib/email/apply-rules'
import { effectiveSender } from '@/lib/email/relayed-sender'
import type { MailRule } from '@/lib/email/mail-rules'

/** The first real address in a header, or '' (lib/email/contact-name headerAddresses). */
function extractEmailAddress(from: string | null | undefined): string {
  return headerAddresses(from)[0] ?? ''
}

/**
 * The customer's address when the office wrote first: the first recipient that
 * is not the office. A To line naming a colleague first, or a bare list
 * ("a@x.com, b@y.com"), used to become the conversation's "customer" whole.
 */
function firstCustomerAddress(header: string | null | undefined, office: OfficeRule): string {
  return headerAddresses(header).find(a => !isOfficeAddress(office, a)) ?? ''
}

/**
 * Who an internal email is filed under: the first person on it who is not the
 * connected mailbox itself (the sender, when it is a note to oneself).
 */
function internalContact(headers: Array<string | null | undefined>, mailbox: string): string {
  const all = headers.flatMap(h => headerAddresses(h))
  return all.find(a => a.toLowerCase() !== mailbox.trim().toLowerCase()) ?? all[0] ?? ''
}

function extractDisplayName(from: string | null | undefined): string | null {
  if (!from) return null
  // "John Smith <john@example.com>" → "John Smith"
  const match = from.match(/^(.*?)\s*<[^>]+>\s*$/)
  if (match) {
    const name = match[1].trim().replace(/^"(.*)"$/, '$1').trim()
    return name || null
  }
  return null
}

// Ours or the customer's: lib/email/relayed-sender.ts (effectiveSender) —
// the office rule (lib/email/office-addresses.ts), plus mail a form on the
// office's own website relays for a traveller.

// GET - Sync status
export async function GET() {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) return NextResponse.json({ error: authResult.error, success: false }, { status: authResult.status })
    const { supabase } = authResult
    if (!supabase) return NextResponse.json({ error: 'Auth failed', success: false }, { status: 401 })

    // Your own mailbox's progress only: ?user_id= let one member read another's.
    const userId = authResult.user?.id
    if (!userId) return NextResponse.json({ error: 'User ID required', success: false }, { status: 400 })

    // Sync progress is per mailbox: this person in this company (migration 415).
    const { data } = await supabase.from('email_sync_state').select('*').eq('user_id', userId).eq('tenant_id', authResult.tenant_id!).maybeSingle()
    return NextResponse.json({ sync_state: data || { user_id: userId, sync_status: 'idle', emails_synced: 0 }, success: true })
  } catch (error: any) {
    return NextResponse.json({ error: error.message, success: false }, { status: 500 })
  }
}

// POST - Trigger email sync
export async function POST(request: NextRequest) {
  let userId: string | undefined
  // The mailbox's company, kept for recording a failure.
  let failedTenant: string | null = null
  try {
    const body = await request.json()
    const { user_id, tenant_id: requestedTenant, full_sync = false, max_results = 100, days_back = 30, use_history = false } = body

    // Two ways in. A person, with a session — or the scheduled sweep, with the
    // server-to-server secret, because mail must arrive whether or not anybody
    // has the page open. Fails closed: with CRON_SECRET unset the header path
    // is always rejected, exactly as in /api/gmail/send.
    const cronSecret = process.env.CRON_SECRET
    const isTrustedServerCall = secretMatches(request.headers.get('x-cron-secret'), cronSecret)

    let db: SupabaseLike
    let tenant_id: string | null = null

    if (isTrustedServerCall) {
      userId = user_id
      if (!userId) return NextResponse.json({ error: 'User ID required', success: false }, { status: 400 })
      // A mailbox is (person, company) since migration 415, so the sweep
      // names the company with the person — and it must be a mailbox that
      // exists, never just what the request says.
      const { data: owner } = await createAdminClient()
        .from('gmail_tokens')
        .select('tenant_id')
        .eq('user_id', userId)
        .eq('tenant_id', typeof requestedTenant === 'string' ? requestedTenant : '00000000-0000-0000-0000-000000000000')
        .maybeSingle()
      tenant_id = owner?.tenant_id ?? null
      failedTenant = tenant_id
      if (!tenant_id) return NextResponse.json({ error: 'Mailbox is not linked to a company', success: false }, { status: 404 })
      // No session, so no RLS client: the sweep spans every tenant and writes
      // with the service role, scoped by the tenant_id resolved above.
      db = createAdminClient() as unknown as SupabaseLike
    } else {
      const authResult = await requireAuth()
      if (authResult.error !== null) return NextResponse.json({ error: authResult.error, success: false }, { status: authResult.status })
      if (!authResult.supabase || !authResult.tenant_id) return NextResponse.json({ error: 'Auth failed', success: false }, { status: 401 })
      db = authResult.supabase as unknown as SupabaseLike
      tenant_id = authResult.tenant_id
      failedTenant = tenant_id
      userId = user_id || authResult.user?.id
      if (!userId) return NextResponse.json({ error: 'User ID required', success: false }, { status: 400 })

      // `user_id` arrives in the request body. Until now RLS was the only thing
      // stopping one user syncing another's mailbox: the authenticated client
      // could not see a foreign gmail_tokens row, so the request fell through to
      // "Gmail not connected". The token read below uses the admin client, which
      // has no such backstop, so the ownership rule is stated here instead of
      // being an accident of the policy.
      if (userId !== authResult.user?.id) {
        return NextResponse.json({ error: 'Cannot sync another user\u2019s mailbox', success: false }, { status: 403 })
      }
    }

    // Gmail tokens are read with the admin client so that access_token and
    // refresh_token can be revoked from `authenticated` (migration 273) — RLS
    // is row-level, not column-level, so an own-row SELECT policy necessarily
    // hands the refresh token to the user's own browser.
    const { data: tokenRecord } = await createAdminClient().from('gmail_tokens').select('access_token, refresh_token, email').eq('user_id', userId).eq('tenant_id', tenant_id).maybeSingle()
    if (!tokenRecord || !tokenRecord.access_token || !tokenRecord.refresh_token) return NextResponse.json({ error: 'Gmail not connected', success: false }, { status: 401 })
    const refreshToken = tokenRecord.refresh_token

    let accessToken = tokenRecord.access_token
    try {
      const refreshed = await refreshAccessToken(refreshToken)
      accessToken = refreshed.access_token || accessToken
    } catch {}

    const gmail = getGmailClient(accessToken, refreshToken)
    const userEmail = tokenRecord.email || ''

    // Every address that counts as the OFFICE writing: the connected mailbox,
    // its domain (unless that is a public provider), and whatever Settings →
    // Email lists (migration 367).
    const { data: officeTenant } = await createAdminClient()
      .from('tenants')
      .select('office_email_addresses')
      .eq('id', tenant_id)
      .maybeSingle()
    const office = officeRule(
      [userEmail],
      ((officeTenant as { office_email_addresses?: string[] } | null)?.office_email_addresses ?? [])
    )

    // Mail stored on the wrong side before the office rule existed: a
    // colleague's reply filed as the customer writing. Repaired every sync,
    // because since migration 366 such a row shows as "Waiting on us" for an
    // answer that already went.
    const repaired = await repairOfficeDirections(db as never, tenant_id, office)

    // Update sync state
    await db.from('email_sync_state').upsert({ user_id: userId, tenant_id, sync_status: 'running', updated_at: new Date().toISOString() }, { onConflict: 'user_id,tenant_id' })

    // Build query
    let query = ''
    if (!full_sync) {
      const daysAgo = new Date(); daysAgo.setDate(daysAgo.getDate() - days_back)
      query = `after:${daysAgo.getFullYear()}/${String(daysAgo.getMonth() + 1).padStart(2, '0')}/${String(daysAgo.getDate()).padStart(2, '0')}`
    }

    // Scope: Gmail's Promotions, Social and Forums never enter the system
    // (Updates does — hotel and airline confirmations live there). A sender
    // already on record is rescued from those categories by a second pass,
    // so a client Gmail misfiled is never lost. See lib/inbox-business-filter.
    // Every client, paged — a plain select stops at 1000 rows without saying so.
    const knownRows = await tenantClientEmails(createAdminClient() as unknown as Parameters<typeof tenantClientEmails>[0], tenant_id)
    const { main: mainQuery, rescues } = syncQueries(query, knownRows.map(r => r.email))

    // Which messages to download (lib/email/gmail-candidates.ts): what Gmail
    // added since the stored history id on a scheduled run, else the date
    // window — then only the ones not already stored.
    const { data: syncState } = await db.from('email_sync_state').select('last_history_id').eq('user_id', userId).eq('tenant_id', tenant_id).maybeSingle()
    const knownSenders = new Set(knownRows.map(r => r.email.trim().toLowerCase()).filter(Boolean))
    const candidates = await collectCandidates(gmail, {
      useHistory: Boolean(use_history) && !full_sync,
      startHistoryId: (syncState as { last_history_id?: string | null } | null)?.last_history_id ?? null,
      mainQuery,
      rescueQueries: rescues,
      maxResults: max_results,
      knownSenders,
    })
    const alreadyStored = await storedIds(db, tenant_id, candidates.refs.map(r => r.id))
    const toFetch = candidates.refs.filter(r => !alreadyStored.has(r.id))
    const downloaded = await downloadMessages(gmail, toFetch)
    // A long body comes without its content until fetched by id.
    for (const m of downloaded.messages) await fillMissingBodies(gmail, m)
    let insertFailed = 0

    const result = {
      success: true, conversations_created: 0, conversations_updated: 0, messages_created: 0,
      history_id: candidates.historyId, auto_linked: 0, direction_repaired: repaired.repaired, leads_created: 0,
      conversations_reopened: 0, names_filled: 0,
      // What the run did, so "0 new" can be told apart from "nothing worked".
      mode: candidates.mode,
      ...(candidates.fellBackBecause ? { fell_back_because: candidates.fellBackBecause } : {}),
      candidates: candidates.refs.length,
      already_stored: alreadyStored.size,
      downloaded: downloaded.messages.length,
      download_failed: downloaded.failed,
      download_gone: downloaded.gone,
      insert_failed: 0,
      rules_applied: 0,
      rules_error: undefined as string | undefined,
    }

    // Mail rules (migration 422): the company's rules run on what just
    // arrived — filed, starred, read, out of the Inbox, to Spam or to Trash.
    // Mail a rule sends to Spam or Trash is not filed into conversations. A
    // rule that cannot be applied is reported, never a reason to fail the sync.
    let ruleRemoved = new Set<string>()
    try {
      const { data: ruleRows, error: rulesErr } = await createAdminClient()
        .from('email_rules')
        .select('id, name, enabled, conditions, actions')
        .eq('tenant_id', tenant_id)
        .eq('enabled', true)
        .order('created_at', { ascending: true })
      if (rulesErr) throw new Error(rulesErr.message)
      if (ruleRows && ruleRows.length > 0 && downloaded.messages.length > 0) {
        const applied = await applyRulesToNewMail(gmail, ruleRows as unknown as MailRule[], downloaded.messages)
        result.rules_applied = applied.applied
        ruleRemoved = applied.removedIds
      }
    } catch (ruleErr) {
      const msg = ruleErr instanceof Error ? ruleErr.message : String(ruleErr)
      console.error('[Email Sync] mail rules failed:', msg)
      result.rules_error = msg
    }

    // Track conversation ids that received at least one new inbound message
    // during this sync — used to fire opt-in pre-generation after the loop.
    const conversationsWithNewInbound = new Set<string>()
    // Every message stored this pass, for the auto-link step after the loop.
    const syncedForLinking: SyncedEmailRef[] = []
    // Inbound mail stored this pass, for matching suppliers' rate replies.
    const syncedForRates: SyncedReply[] = []
    // Conversations that did not exist before this sync, for lead detection.
    const newConversations: NewConversation[] = []

    // Group by thread (only the newly downloaded messages)
    const threadMessages = new Map<string, any[]>()
    for (const detail of downloaded.messages) {
      if (detail.id && ruleRemoved.has(detail.id)) continue
      const threadId = detail.threadId!
      if (!threadMessages.has(threadId)) threadMessages.set(threadId, [])
      threadMessages.get(threadId)!.push(detail)
    }

    // Process threads — write to unified_conversations (customer-scoped) and
    // email_messages (125 schema).
    for (const [threadId, messages] of threadMessages) {
      try {
        // Determine who the "customer" is for this thread. Use the latest
        // inbound's From if present, else the first message's To.
        const sorted = [...messages].sort((a: any, b: any) =>
          parseInt(a.internalDate || '0') - parseInt(b.internalDate || '0')
        )
        const lastMsg = sorted[sorted.length - 1]
        const lastDate = new Date(parseInt(lastMsg.internalDate || '0')).toISOString()

        const firstHeaders = sorted[0].payload?.headers || []
        const getH = (headers: any[], n: string) =>
          headers.find((h: any) => h.name.toLowerCase() === n.toLowerCase())?.value || ''

        const firstFrom = getH(firstHeaders, 'From')
        const firstTo = getH(firstHeaders, 'To')
        // Who really wrote it: a form on the office's own website writes From
        // and To the office, with the traveller in Reply-To
        // (lib/email/relayed-sender.ts) — that traveller is the customer.
        const senderOf = (headers: Array<{ name?: string | null; value?: string | null }>) => effectiveSender(office, {
          from: getH(headers, 'From'), to: getH(headers, 'To'), cc: getH(headers, 'Cc'), replyTo: getH(headers, 'Reply-To'),
        })
        const firstSender = senderOf(firstHeaders)
        const firstDir = firstSender.direction
        const customerHeader = firstSender.relayed
          ? getH(firstHeaders, 'Reply-To')
          : firstDir === 'inbound' ? firstFrom : firstTo
        // Mail between the company's own addresses (a colleague forwarding to
        // the shared mailbox) has no customer: it used to be skipped without
        // a word and never reached Conversations. It is filed under the
        // customer in Cc when there is one, else under the colleague.
        const contactEmail = firstDir === 'inbound'
          ? firstSender.email
          : firstCustomerAddress(firstTo, office)
            || firstCustomerAddress(getH(firstHeaders, 'Cc'), office)
            || internalContact([firstFrom, firstTo, getH(firstHeaders, 'Cc')], userEmail)
        // Any header in the thread that names the customer — not only the
        // first one, which is a bare address when the office wrote first
        // (lib/email/contact-name.ts).
        const contactName = contactNameFromThread(sorted, contactEmail) ?? extractDisplayName(customerHeader)

        if (!contactEmail) continue // can't route without a customer address

        // The customer wrote in this batch: an archived conversation comes
        // back to Active, or the new mail is filed where nobody looks.
        const hasNewInbound = sorted.some((m: any) => senderOf(m.payload?.headers || []).direction === 'inbound')

        // Upsert unified_conversations keyed by (tenant_id, contact_email)
        let unifiedId: string
        const { data: existingUnified } = await db
          .from('unified_conversations')
          .select('id, total_messages, contact_name, last_message_at, status')
          .eq('tenant_id', tenant_id)
          .eq('contact_email', contactEmail)
          .maybeSingle()

        if (existingUnified) {
          // An older message reached late (a retried download, a rescued
          // sender) must not move the conversation's latest message back.
          const isNewer = !existingUnified.last_message_at
            || new Date(lastDate).getTime() >= new Date(existingUnified.last_message_at).getTime()
          await db
            .from('unified_conversations')
            .update({
              // A name already set (possibly by hand) is kept.
              ...(!existingUnified.contact_name && contactName ? { contact_name: contactName } : {}),
              ...(isNewer ? {
                last_message_at: lastDate,
                last_message_preview: lastMsg.snippet || null,
                last_message_channel: 'email',
              } : {}),
              ...(hasNewInbound && existingUnified.status === 'archived' ? { status: 'active' } : {}),
              updated_at: new Date().toISOString(),
            })
            .eq('id', existingUnified.id)
          if (hasNewInbound && existingUnified.status === 'archived') result.conversations_reopened++
          unifiedId = existingUnified.id
          result.conversations_updated++
        } else {
          const { data: newUnified, error: unifiedErr } = await db
            .from('unified_conversations')
            .insert({
              tenant_id,
              contact_email: contactEmail,
              contact_name: contactName,
              last_message_at: lastDate,
              last_message_preview: lastMsg.snippet || null,
              last_message_channel: 'email',
              total_messages: 0,
              unread_messages: 0,
              status: 'active',
            })
            .select('id')
            .single()
          if (unifiedErr || !newUnified) {
            // Another sync (the scheduled sweep, a Sync click) created this
            // contact's conversation a moment ago: file the mail there.
            const { data: raced } = unifiedErr?.code === '23505'
              ? await db
                  .from('unified_conversations')
                  .select('id')
                  .eq('tenant_id', tenant_id)
                  .eq('contact_email', contactEmail)
                  .maybeSingle()
              : { data: null }
            if (!raced) {
              // Counted, so the history id is not advanced past mail that was
              // never stored (it was dropped silently before).
              console.error('[Email Sync] conversation insert failed:', unifiedErr?.message)
              insertFailed += messages.length
              continue
            }
            unifiedId = raced.id
            result.conversations_updated++
          } else {
            unifiedId = newUnified.id
            // Judged for a travel request after the loop: a conversation is
            // judged ONCE, when it first appears.
            newConversations.push({
              unifiedId,
              fromEmail: contactEmail,
              fromName: contactName,
              subject: getH(firstHeaders, 'Subject'),
              body: sorted[0]?.snippet || '',
            })
            result.conversations_created++
          }
        }

        // Store each message in email_messages (skip duplicates by gmail_message_id)
        for (const message of messages) {
          const mHeaders = message.payload?.headers || []
          const getMH = (n: string) => getH(mHeaders, n)
          const msgDate = new Date(parseInt(message.internalDate || '0')).toISOString()
          const fromRaw = getMH('From')
          const toRaw = getMH('To')
          const msgSender = senderOf(mHeaders)
          const msgDir = msgSender.direction

          // Every part of the body, and the files (lib/email/message-body).
          const { html: bodyHtml, text: bodyText } = messageBodies(message.payload)
          const attachments = messageAttachments(message.payload)

          const { data: existingMsg } = await db
            .from('email_messages')
            .select('id')
            .eq('tenant_id', tenant_id)
            .eq('gmail_message_id', message.id)
            .maybeSingle()

          if (existingMsg) continue

          // A relayed form is filed as from the traveller, so a reply goes to them.
          const fromEmail = msgSender.relayed ? msgSender.email : extractEmailAddress(fromRaw)
          const fromName = msgSender.relayed ? extractDisplayName(getMH('Reply-To')) : extractDisplayName(fromRaw)
          const toEmail = extractEmailAddress(toRaw)
          const toName = extractDisplayName(toRaw)
          const cc = getMH('Cc')
          // Quote-aware: `"Smith, John" <j@x.com>` is one address, not two.
          const ccList = headerAddresses(cc)
          const ccEmails = ccList.length ? ccList : null

          const { error: insErr } = await db.from('email_messages').insert({
            tenant_id,
            unified_conversation_id: unifiedId,
            gmail_message_id: message.id,
            gmail_thread_id: threadId,
            from_email: fromEmail,
            from_name: fromName,
            to_email: toEmail,
            to_name: toName,
            cc_emails: ccEmails,
            subject: getMH('Subject') || null,
            body_text: bodyText || null,
            body_html: bodyHtml || null,
            snippet: message.snippet || null,
            direction: msgDir,
            attachments,
            labels: message.labelIds || null,
            is_read: !(message.labelIds || []).includes('UNREAD'),
            is_starred: (message.labelIds || []).includes('STARRED'),
            is_important: (message.labelIds || []).includes('IMPORTANT'),
            sent_at: msgDate,
            received_at: msgDir === 'inbound' ? msgDate : null,
          })

          if (insErr && insErr.code !== '23505') {
            console.error('email_messages insert failed:', insErr.message)
            insertFailed++
            continue
          }

          result.messages_created++
          syncedForLinking.push({ messageId: message.id!, threadId, fromEmail, toEmails: [toEmail, ...(ccEmails ?? [])].filter(Boolean) })
          if (msgDir === 'inbound') {
            syncedForRates.push({ messageId: message.id!, threadId, fromEmail, subject: getMH('Subject') || null, snippet: message.snippet || null, inbound: true, receivedAt: msgDate })
          }
          if (msgDir === 'inbound') {
            conversationsWithNewInbound.add(unifiedId)
          }
        }

        // Recalculate total/unread counts for the unified conversation from source of truth
        const { count: totalCount } = await db
          .from('email_messages')
          .select('id', { count: 'exact', head: true })
          .eq('unified_conversation_id', unifiedId)

        const { count: unreadCount } = await db
          .from('email_messages')
          .select('id', { count: 'exact', head: true })
          .eq('unified_conversation_id', unifiedId)
          .eq('direction', 'inbound')
          .eq('is_read', false)

        await db
          .from('unified_conversations')
          .update({
            total_messages: totalCount || 0,
            unread_messages: unreadCount || 0,
          })
          .eq('id', unifiedId)
      } catch (threadErr: any) {
        console.error('[Email Sync] Thread error:', threadErr?.message || threadErr)
        // Counted like a failed insert: the run is not clean, so its history
        // id is not stored and the thread is retried rather than lost.
        insertFailed++
      }
    }

    // Conversations stored without a name ("Unknown") get the one their
    // stored mail already carries. Never fails the sync.
    result.names_filled = await fillMissingContactNames(createAdminClient() as unknown as SupabaseLike, tenant_id)

    // ============================================
    // Auto-link: every new message whose sender (or recipient) is a client
    // on record gets linked, so Link to Client is only for strangers.
    // A failure here must not fail the sync — the mail is already stored.
    // ============================================
    let autoLinked = 0
    try {
      autoLinked = (await autoLinkEmails(createAdminClient() as unknown as Parameters<typeof autoLinkEmails>[0], tenant_id, userId, syncedForLinking)).linked
    } catch (linkErr: unknown) {
      console.error('[Email Sync] auto-link failed:', linkErr instanceof Error ? linkErr.message : linkErr)
    }
    result.auto_linked = autoLinked

    // ============================================
    // A supplier's answer to a rate request
    // ============================================
    // Matched by the RQ- reference in the subject, else by the sender when
    // one request to that address is waiting (lib/rate-requests). Best-effort:
    // the mail is stored either way.
    try {
      const matched = await matchRateReplies(adminDb(), tenant_id, syncedForRates)
      if (matched) console.log(`[Email Sync] ${matched} rate request repl${matched === 1 ? 'y' : 'ies'} matched`)
    } catch (rateErr: unknown) {
      console.error('[Email Sync] rate reply matching failed:', rateErr instanceof Error ? rateErr.message : rateErr)
    }

    // ============================================
    // A travel request becomes a Lead
    // ============================================
    // After auto-link, so a sender already on record is linked and never
    // judged. A failure here must not fail the sync — the mail is stored, and
    // a missing lead is a nuisance where an invented one is work to undo.
    try {
      result.leads_created = await createLeadsFromNewConversations({
        db: createAdminClient() as never,
        tenantId: tenant_id,
        office,
        conversations: newConversations,
      })
    } catch (leadErr: unknown) {
      console.error('[Email Sync] lead detection failed:', leadErr instanceof Error ? leadErr.message : leadErr)
    }

    // ============================================
    // Who sent our own emails (lib/inbox/who-replied)
    // ============================================
    // The Email tab's replies reach the database here, from a mailbox everyone
    // shares: the login that sent each one is put on it now.
    await fillEmailSenders(adminDb() as never, tenant_id, syncedForLinking.map(m => m.messageId))

    // ============================================
    // "Can I join a group day tour?" (migration 532)
    // ============================================
    // Answered by itself when the company switched it on; asked once per
    // conversation, and no draft is written for one that was answered. Counted
    // against the same cap as the drafts.
    const groupToursAnswers = new Map<string, Promise<boolean>>()
    const answerGroupTours = (conversationId: string): Promise<boolean> => {
      const asked = groupToursAnswers.get(conversationId) ?? answerGroupToursByEmail(adminDb() as never, gmail, { tenantId: tenant_id!, conversationId })
      groupToursAnswers.set(conversationId, asked)
      return asked
    }
    if (conversationsWithNewInbound.size > 0) {
      after(async () => {
        for (const cid of Array.from(conversationsWithNewInbound).slice(0, 10)) await answerGroupTours(cid)
      })
      // An extra asked for or agreed by a customer with a trip ahead
      // (lib/extras-chat): a suggestion on the booking, nothing sent.
      after(async () => {
        for (const cid of Array.from(conversationsWithNewInbound).slice(0, 10)) {
          await noticeExtrasByEmail(adminDb() as never, { tenantId: tenant_id!, conversationId: cid })
        }
      })
    }

    // ============================================
    // Draft-only pre-generation for new inbound emails (opt-in per tenant)
    // ============================================
    if (conversationsWithNewInbound.size > 0) {
      try {
        const { data: features } = await db
          .from('tenant_features')
          .select('copilot_pregenerate_enabled')
          .eq('tenant_id', tenant_id)
          .single()

        if (features?.copilot_pregenerate_enabled) {
          const convIds = Array.from(conversationsWithNewInbound)
          after(async () => {
            // Serialize to avoid hammering Claude; cap at 10 per sync to stay sensible.
            const capped = convIds.slice(0, 10)
            for (const cid of capped) {
              if (await answerGroupTours(cid)) continue
              // The company's AI ceiling and a per-thread cap (lib/ai-guard):
              // a flood of inbound mail must not run up the bill.
              if (!(await inboundAiAllowed(tenant_id, `mail:${cid}`))) continue
              try {
                await generateDraftReplies({
                  supabase: db as any,
                  tenantId: tenant_id,
                  channel: 'email',
                  unifiedConversationId: cid,
                  reviewerUserId: null,
                  count: 2,
                  skipIfPendingExists: true,
                })
              } catch (err: any) {
                console.error('Pre-generation (email) failed for conv', cid, err?.message)
              }
            }
          })
        }
      } catch (flagErr) {
        console.error('Pregenerate flag check failed:', flagErr)
      }
    }

    // Update sync state. The history id only advances after a CLEAN run: a
    // failed download or insert is then replayed next time, not lost (a message
    // deleted since, "gone", is not a failure). A clean
    // run's time is the mailbox's "last successful sync".
    // What happened in Gmail to mail already saved: read, starred, moved to
    // Trash or Spam, deleted (lib/email/mail-state). After the inserts, so a
    // message saved in this run is covered too. A failure holds the history
    // position back, like a failed save: the changes are read again next run.
    let stateFailed = false
    if (candidates.changes.size > 0) {
      try {
        const applied = await applyGmailChanges(db, tenant_id, candidates.changes)
        ;(result as Record<string, unknown>).state_updated = applied.updated
      } catch (stateErr) {
        stateFailed = true
        console.error('[Email Sync] read/deleted state failed:', stateErr instanceof Error ? stateErr.message : stateErr)
      }
    }

    result.insert_failed = insertFailed
    const clean = downloaded.failed === 0 && insertFailed === 0 && !stateFailed
    // A run that stopped at the cap advances to where it stopped, so the next
    // one carries on from there instead of reading the same messages again.
    const advanceTo = candidates.truncated ? (candidates.resumeHistoryId ?? null) : candidates.historyId
    const advance = clean && Boolean(advanceTo)
    const why = downloaded.reasons.length > 0 ? ` (${downloaded.reasons.join('; ')})` : ''
    const problem = clean ? null : `${downloaded.failed} message(s) could not be downloaded and ${insertFailed} could not be saved — they are retried on the next run${why}`
    await db.from('email_sync_state').upsert({
      user_id: userId,
      tenant_id,
      sync_status: clean ? 'idle' : 'partial',
      last_full_sync_at: full_sync ? new Date().toISOString() : undefined,
      ...(clean ? { last_incremental_sync_at: new Date().toISOString() } : {}),
      ...(advance ? { last_history_id: advanceTo } : {}),
      emails_synced: result.messages_created,
      error_message: problem,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,tenant_id' })
    if (!clean) (result as Record<string, unknown>).warning = problem

    return NextResponse.json(result)
  } catch (error: any) {
    console.error('[Email Sync] Error:', error.message)
    if (userId && failedTenant) {
      // The failure is recorded with the service role: the scheduled sweep has
      // no session to write it with, and a failed sync that records nothing is
      // the silence this whole job exists to end.
      try {
        await createAdminClient()
          .from('email_sync_state')
          .upsert(
            { user_id: userId, tenant_id: failedTenant, sync_status: 'failed', error_message: error.message, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,tenant_id' }
          )
      } catch {}
    }
    return NextResponse.json({ error: error.message, success: false }, { status: 500 })
  }
}
