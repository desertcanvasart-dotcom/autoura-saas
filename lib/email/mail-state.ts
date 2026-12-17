// ============================================
// Read, starred and deleted: the saved copy and Gmail kept in step
// ============================================
// Conversations shows mail the sync saved. Whether a message was read or
// starred was written once, when it was saved, and never again; Gmail was
// only ever asked what was ADDED. So mail read in Gmail (or in the Email tab)
// stayed unread in Conversations, mail read in Conversations stayed unread in
// Gmail, and mail deleted in Gmail stayed in Conversations for good.
//
// Now:
//   * the sync also asks Gmail which labels changed and what was deleted, and
//     applies that to the saved messages (applyGmailChanges);
//   * the Email tab's actions apply the same change to the saved copy at once;
//   * reading or starring in Conversations is passed on to Gmail (pushToGmail).
//
// A deleted message is never removed from the store: it is marked (its labels
// carry TRASH or SPAM) and left out of what Conversations shows. Taken out of
// the Trash in Gmail, it comes back.

import type { gmail_v1 } from 'googleapis'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from(table: string): any }

/** Labels that take a message out of Conversations. */
export const HIDDEN_LABELS = ['TRASH', 'SPAM'] as const

/** What changed for one message since it was saved. */
export interface LabelDelta {
  added: Set<string>
  removed: Set<string>
  /** Deleted for good in Gmail (not just moved to Trash). */
  deleted: boolean
}

export type MailChanges = Map<string, LabelDelta>

function deltaFor(changes: MailChanges, id: string): LabelDelta {
  let d = changes.get(id)
  if (!d) { d = { added: new Set(), removed: new Set(), deleted: false }; changes.set(id, d) }
  return d
}

/** Record labels put on a message. Later changes win over earlier ones. */
export function noteAdded(changes: MailChanges, id: string, labels: readonly string[]): void {
  const d = deltaFor(changes, id)
  for (const l of labels) { d.added.add(l); d.removed.delete(l) }
}

/** Record labels taken off a message. */
export function noteRemoved(changes: MailChanges, id: string, labels: readonly string[]): void {
  const d = deltaFor(changes, id)
  for (const l of labels) { d.removed.add(l); d.added.delete(l) }
}

/** Record a message deleted for good. */
export function noteDeleted(changes: MailChanges, id: string): void {
  deltaFor(changes, id).deleted = true
}

/** The labels after a change. A message deleted for good counts as in Trash. */
export function labelsAfter(current: readonly string[] | null | undefined, delta: LabelDelta): string[] {
  const next = new Set(current ?? [])
  for (const l of delta.removed) next.delete(l)
  for (const l of delta.added) next.add(l)
  if (delta.deleted) next.add('TRASH')
  return [...next]
}

/** Whether a message with these labels is left out of Conversations. */
export function isHiddenMail(labels: readonly string[] | null | undefined): boolean {
  return (labels ?? []).some(l => (HIDDEN_LABELS as readonly string[]).includes(l))
}

/**
 * The row's flags after a change. Read and starred move only when Gmail said
 * something about UNREAD or STARRED: a message saved before its labels were
 * kept has an empty list, and that must not be read as "read" or "unread".
 */
export function flagsFor(labels: readonly string[], delta: LabelDelta, before: { is_read: boolean; is_starred: boolean }) {
  const hidden = isHiddenMail(labels)
  const touched = (l: string) => delta.added.has(l) || delta.removed.has(l)
  return {
    // Deleted mail is nobody's unread mail.
    is_read: hidden ? true : touched('UNREAD') ? !labels.includes('UNREAD') : before.is_read,
    is_starred: touched('STARRED') ? labels.includes('STARRED') : before.is_starred,
  }
}

/** PostgREST filter: rows not in Trash or Spam (a row with no labels is shown). */
export const VISIBLE_MAIL_FILTER = 'labels.is.null,and(labels.not.cs.{TRASH},labels.not.cs.{SPAM})'

interface StoredRow {
  id: string
  gmail_message_id: string
  labels: string[] | null
  is_read: boolean
  is_starred: boolean
  unified_conversation_id: string | null
}

/**
 * Apply Gmail's label changes and deletions to the saved messages, then put
 * each touched conversation's unread count right. Returns how many saved
 * messages changed, and which of the ids are saved at all.
 */
export async function applyGmailChanges(
  db: Db,
  tenantId: string,
  changes: MailChanges,
): Promise<{ updated: number; stored: Set<string> }> {
  const ids = [...changes.keys()]
  const stored = new Set<string>()
  const conversations = new Set<string>()
  let updated = 0

  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await db
      .from('email_messages')
      .select('id, gmail_message_id, labels, is_read, is_starred, unified_conversation_id')
      .eq('tenant_id', tenantId)
      .in('gmail_message_id', ids.slice(i, i + 100))
    if (error) throw new Error(`Could not read saved mail: ${error.message}`)
    for (const row of (data ?? []) as StoredRow[]) {
      stored.add(row.gmail_message_id)
      const delta = changes.get(row.gmail_message_id)!
      const labels = labelsAfter(row.labels, delta)
      const flags = flagsFor(labels, delta, row)
      const sameLabels = labels.length === (row.labels ?? []).length && labels.every(l => (row.labels ?? []).includes(l))
      if (sameLabels && flags.is_read === row.is_read && flags.is_starred === row.is_starred) continue
      const { error: upErr } = await db
        .from('email_messages')
        .update({ labels, ...flags, is_important: labels.includes('IMPORTANT') })
        .eq('id', row.id)
      if (upErr) { console.error('mail-state: could not update a message:', upErr.message); continue }
      updated++
      if (row.unified_conversation_id) conversations.add(row.unified_conversation_id)
    }
  }

  for (const conversationId of conversations) await recountUnread(db, tenantId, conversationId)
  return { updated, stored }
}

/** A conversation's unread count, from its messages. */
export async function recountUnread(db: Db, tenantId: string, conversationId: string): Promise<void> {
  const { count, error } = await db
    .from('email_messages')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('unified_conversation_id', conversationId)
    .eq('direction', 'inbound')
    .eq('is_read', false)
  if (error) return
  await db.from('unified_conversations').update({ unread_messages: count || 0 }).eq('id', conversationId)
}

/**
 * Pass a change made in Conversations on to Gmail. Best-effort: the change in
 * the app has already been made, and a mailbox that does not hold a message
 * (or whose connection has lapsed) is skipped. `gmailFor` gives each of the
 * company's mailboxes, the person's own first.
 */
export async function pushToGmail(
  mailboxes: ReadonlyArray<() => Promise<gmail_v1.Gmail>>,
  gmailMessageIds: readonly string[],
  change: { addLabelIds?: string[]; removeLabelIds?: string[] },
): Promise<boolean> {
  const ids = [...new Set(gmailMessageIds.filter(Boolean))]
  if (ids.length === 0 || mailboxes.length === 0) return false
  let done = false
  for (const open of mailboxes) {
    try {
      const gmail = await open()
      for (let i = 0; i < ids.length; i += 1000) {
        await gmail.users.messages.batchModify({ userId: 'me', requestBody: { ids: ids.slice(i, i + 1000), ...change } })
      }
      done = true
      break // one mailbox holds the conversation's mail
    } catch {
      // Not this mailbox's messages, or it cannot be reached: try the next.
    }
  }
  return done
}
