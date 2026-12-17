// ============================================
// Which Gmail messages a sync run downloads
// ============================================
// Before (checked live, 2026-09-25): every ten minutes the scheduled sync
// listed a date window, downloaded EVERY message in it in full — 28 for
// Travel2Egypt alone — and only then found each already stored. A download
// that failed was skipped by `catch {}`, so a partial failure read as a
// clean run. email_sync_state.last_history_id was never written.
// (travel-ops-pro fixed the same in #515; this is that approach, here.)
//
// Now:
//   * the mailbox's Gmail historyId is read FIRST (users.getProfile), so a
//     message arriving mid-run is in the next run, not lost between;
//   * with a stored history id, the scheduled run asks Gmail for what was
//     added since (users.history.list); Gmail answers 404/400 when the id is
//     too old or not a real id, and the run falls back to the date window;
//   * drafts, spam and trash are never candidates (a stored draft would read
//     as our reply);
//   * the store is checked in ONE query per 100 ids before anything is
//     downloaded, and only new messages are fetched, five at a time;
//   * every download failure is COUNTED — the caller only advances the
//     history id after a clean run, so failures are retried, not lost.

import type { gmail_v1 } from 'googleapis'
import { noteAdded, noteRemoved, noteDeleted, type MailChanges } from './mail-state'

export type Gmail = gmail_v1.Gmail

export interface CandidateRef {
  id: string
  threadId: string | null
}

export interface Candidates {
  mode: 'history' | 'listing'
  /** Why a history run fell back to listing, when it did. */
  fellBackBecause?: string
  refs: CandidateRef[]
  /** The mailbox's history id read BEFORE listing — store it after a clean run. */
  historyId: string | null
  /** More history than one run takes: do not advance to `historyId` yet. */
  truncated: boolean
  /**
   * When truncated: the last history record this run did read. Advancing to
   * it lets the next run carry on from there. Without it the next run read
   * the same first messages again, found them all stored, and never moved on:
   * new mail stopped arriving until Google expired the id, about a week later.
   */
  resumeHistoryId?: string | null
  /**
   * Labels changed and messages deleted in Gmail since the last run (read,
   * starred, to Trash, out of Spam), for mail already saved
   * (lib/email/mail-state). Empty when Gmail's history could not be read.
   */
  changes: MailChanges
}

const SKIP_LABELS = new Set(['DRAFT', 'SPAM', 'TRASH'])
export const NOISE_LABELS = new Set(['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_FORUMS'])
/** One run takes at most this many history records' worth of messages. */
export const MAX_HISTORY_MESSAGES = 300

function errStatus(e: unknown): number | undefined {
  const o = e as { code?: number; status?: number; response?: { status?: number } }
  return o?.response?.status ?? o?.status ?? o?.code
}

/** The history id to store, or null when Gmail would not say. */
export async function currentHistoryId(gmail: Gmail): Promise<string | null> {
  try {
    const { data } = await gmail.users.getProfile({ userId: 'me' })
    return data.historyId ? String(data.historyId) : null
  } catch {
    return null
  }
}

async function fromHistory(gmail: Gmail, startHistoryId: string): Promise<{ refs: CandidateRef[]; truncated: boolean; noiseIds: Set<string>; resumeHistoryId: string | null; changes: MailChanges }> {
  const byId = new Map<string, CandidateRef>()
  const noiseIds = new Set<string>()
  const changes: MailChanges = new Map()
  let pageToken: string | undefined
  let truncated = false
  let lastRecordId: string | null = null
  do {
    const { data } = await gmail.users.history.list({
      userId: 'me',
      startHistoryId,
      historyTypes: ['messageAdded', 'labelAdded', 'labelRemoved', 'messageDeleted'],
      maxResults: 500,
      ...(pageToken ? { pageToken } : {}),
    })
    for (const h of data.history ?? []) {
      if (h.id) lastRecordId = String(h.id)
      for (const added of h.messagesAdded ?? []) {
        const m = added.message
        if (!m?.id) continue
        const labels = m.labelIds ?? []
        if (labels.some(l => SKIP_LABELS.has(l))) continue
        if (labels.some(l => NOISE_LABELS.has(l))) noiseIds.add(m.id)
        byId.set(m.id, { id: m.id, threadId: m.threadId ?? null })
      }
      // What happened to mail since: read, starred, binned, deleted.
      for (const c of h.labelsAdded ?? []) {
        if (c.message?.id) noteAdded(changes, c.message.id, c.labelIds ?? [])
      }
      for (const c of h.labelsRemoved ?? []) {
        const m = c.message
        if (!m?.id) continue
        noteRemoved(changes, m.id, c.labelIds ?? [])
        // Out of Spam or Trash: mail that was never saved is saved now.
        const rescued = (c.labelIds ?? []).some(l => l === 'SPAM' || l === 'TRASH')
        if (rescued && !(m.labelIds ?? []).some(l => SKIP_LABELS.has(l)) && !byId.has(m.id)) {
          byId.set(m.id, { id: m.id, threadId: m.threadId ?? null })
        }
      }
      for (const c of h.messagesDeleted ?? []) {
        if (c.message?.id) { noteDeleted(changes, c.message.id); byId.delete(c.message.id) }
      }
    }
    pageToken = data.nextPageToken ?? undefined
    // At the cap with more to read: stop after this whole page. The next run
    // carries on from the last record read (resumeHistoryId). Nothing of the
    // page is dropped, or advancing past it would lose those messages.
    if (pageToken && byId.size >= MAX_HISTORY_MESSAGES) { truncated = true; break }
  } while (pageToken)
  return { refs: [...byId.values()], truncated, noiseIds, resumeHistoryId: truncated ? lastRecordId : null, changes }
}

/**
 * Most ids a fallback listing pages through. Listing is cheap (ids only, 500 a
 * page); the stored-check then drops what is already saved before anything is
 * downloaded.
 */
export const MAX_FALLBACK_LISTING = 2000

async function fromListing(
  gmail: Gmail,
  mainQuery: string,
  rescueQueries: string[],
  maxResults: number,
  opts: { pageAll?: boolean } = {},
): Promise<{ refs: CandidateRef[]; truncated: boolean }> {
  const byId = new Map<string, CandidateRef>()
  const add = (ms: gmail_v1.Schema$Message[] | undefined) => {
    for (const m of ms ?? []) if (m.id && !byId.has(m.id)) byId.set(m.id, { id: m.id, threadId: m.threadId ?? null })
  }
  // The main listing failing IS the run failing — never swallowed.
  let truncated = false
  if (opts.pageAll) {
    // Standing in for history that is too old: everything in the window, not
    // the newest page. One page (the cron's 50) after a few days' outage kept
    // the newest 50 and, with the history id then advanced, lost the rest.
    let pageToken: string | undefined
    do {
      const { data } = await gmail.users.messages.list({
        userId: 'me', maxResults: 500, q: mainQuery, ...(pageToken ? { pageToken } : {}),
      })
      add(data.messages)
      pageToken = data.nextPageToken ?? undefined
      if (pageToken && byId.size >= MAX_FALLBACK_LISTING) { truncated = true; break }
    } while (pageToken)
  } else {
    add((await gmail.users.messages.list({ userId: 'me', maxResults, q: mainQuery })).data.messages)
  }
  for (const q of rescueQueries) {
    try {
      add((await gmail.users.messages.list({ userId: 'me', maxResults: 50, q })).data.messages)
    } catch (e) {
      console.error('[Email Sync] rescue query failed:', e instanceof Error ? e.message : e)
    }
  }
  return { refs: [...byId.values()], truncated }
}

/**
 * The messages this run should consider. Noise-category messages found via
 * history are kept only when the sender is already on record (the listing's
 * rescue rule); that needs the From header, so they are checked by metadata.
 */
export async function collectCandidates(
  gmail: Gmail,
  opts: {
    useHistory: boolean
    startHistoryId: string | null
    mainQuery: string
    rescueQueries: string[]
    maxResults: number
    knownSenders: ReadonlySet<string>
  },
): Promise<Candidates> {
  const historyId = await currentHistoryId(gmail)

  if (opts.useHistory && opts.startHistoryId) {
    try {
      const { refs, truncated, noiseIds, resumeHistoryId, changes } = await fromHistory(gmail, opts.startHistoryId)
      const kept: CandidateRef[] = []
      for (const r of refs) {
        if (!noiseIds.has(r.id)) { kept.push(r); continue }
        try {
          const { data } = await gmail.users.messages.get({ userId: 'me', id: r.id, format: 'metadata', metadataHeaders: ['From'] })
          const from = data.payload?.headers?.find(h => h.name?.toLowerCase() === 'from')?.value ?? ''
          const addr = (from.match(/<([^>]+)>/)?.[1] ?? from).trim().toLowerCase()
          if (addr && opts.knownSenders.has(addr)) kept.push(r)
        } catch {
          kept.push(r) // unsure → let the full download and its filters decide
        }
      }
      return { mode: 'history', refs: kept, historyId, truncated, resumeHistoryId, changes }
    } catch (e) {
      const status = errStatus(e)
      if (status !== 404 && status !== 400) throw e
      const { refs, truncated: capped } = await fromListing(gmail, opts.mainQuery, opts.rescueQueries, opts.maxResults, { pageAll: true })
      // Past the cap the id still advances: holding it would replay the same
      // newest MAX_FALLBACK_LISTING every run and never move on. The run log
      // says so instead.
      const why = `history id ${status === 404 ? 'too old' : 'not accepted'}`
      return {
        mode: 'listing',
        fellBackBecause: capped ? `${why}; window listing stopped at ${MAX_FALLBACK_LISTING} messages` : why,
        refs,
        historyId,
        truncated: false,
        changes: new Map(),
      }
    }
  }

  // A mailbox's first sync, or a manual one: everything in the window. This
  // used to take one page (the newest 50), then the history id moved on, so
  // the rest of a newly connected mailbox's recent mail was never imported.
  // Listing is ids only; what is already stored is not downloaded again.
  const { refs } = await fromListing(gmail, opts.mainQuery, opts.rescueQueries, opts.maxResults, { pageAll: true })
  // A manual sync lists the window, which says nothing of what was read or
  // deleted: Gmail's history is read for that alone, when there is a place to
  // read it from. Its messages are not used; the listing has them.
  let changes: MailChanges = new Map()
  if (opts.startHistoryId) {
    try {
      const h = await fromHistory(gmail, opts.startHistoryId)
      if (!h.truncated) changes = h.changes
    } catch { /* too old or refused: the next scheduled run falls back and catches up */ }
  }
  return { mode: 'listing', refs, historyId, truncated: false, changes }
}

/** Ids already stored for the tenant — one query per 100. */
export async function storedIds(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: { from(table: string): any },
  tenantId: string,
  ids: string[],
): Promise<Set<string>> {
  const out = new Set<string>()
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const { data, error } = await db
      .from('email_messages')
      .select('gmail_message_id')
      .eq('tenant_id', tenantId)
      .in('gmail_message_id', chunk)
    if (error) throw new Error(`Could not check stored mail: ${error.message}`)
    for (const r of (data ?? []) as { gmail_message_id: string }[]) out.add(r.gmail_message_id)
  }
  return out
}

/**
 * Download in full, `concurrency` at a time; failures counted, never hidden.
 *
 * A message Gmail answers 404 / 410 for is `gone`: the history still lists it
 * but it was deleted (or moved out of reach) since. That is not a failure —
 * retrying it can never succeed, and counting it as one held the mailbox's
 * history position back for good, failing every scheduled run on the same
 * message (live 2026-09-30). Any other error is `failed` and retried; the
 * first few reasons are kept so the run log says why.
 */
export async function downloadMessages(
  gmail: Gmail,
  refs: CandidateRef[],
  concurrency = 5,
): Promise<{ messages: gmail_v1.Schema$Message[]; failed: number; skipped: number; gone: number; reasons: string[] }> {
  const messages: gmail_v1.Schema$Message[] = []
  let failed = 0
  let skipped = 0
  let gone = 0
  const reasons: string[] = []
  for (let i = 0; i < refs.length; i += concurrency) {
    const slice = refs.slice(i, i + concurrency)
    const batch = await Promise.allSettled(
      slice.map(r => gmail.users.messages.get({ userId: 'me', id: r.id, format: 'full' })),
    )
    batch.forEach((b, j) => {
      if (b.status === 'rejected') {
        const status = errStatus(b.reason)
        if (status === 404 || status === 410) { gone++; return }
        failed++
        if (reasons.length < 3) {
          const msg = b.reason instanceof Error ? b.reason.message : String(b.reason)
          reasons.push(`${slice[j].id}: ${status ? `${status} ` : ''}${msg}`.slice(0, 200))
        }
        return
      }
      const labels = b.value.data.labelIds ?? []
      if (labels.some(l => SKIP_LABELS.has(l))) { skipped++; return }
      messages.push(b.value.data)
    })
  }
  return { messages, failed, skipped, gone, reasons }
}
