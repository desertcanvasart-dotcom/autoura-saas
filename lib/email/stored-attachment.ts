// ============================================
// A file of an email kept in Conversations
// ============================================
// Conversations shows mail saved by the sync. Its attachments were names only:
// the one download route (/api/gmail/attachments) reads the signed-in
// person's OWN mailbox, and the mail may have come in through a colleague's.
// The file itself is never copied: it is read from the mailbox that holds the
// message, when someone asks for it.
//
// Pure helpers here; the route is app/api/email/attachments.

import type { MessageAttachment } from './message-body'

export interface StoredAttachment { id?: string; filename?: string; mimeType?: string; size?: number }

/**
 * The same file in a fresh copy of the message. Gmail's attachment ids are
 * not kept for good, so the stored one is not trusted: the file is found
 * again by its name.
 */
export function matchAttachment(
  stored: readonly StoredAttachment[],
  index: number,
  fresh: readonly MessageAttachment[],
): MessageAttachment | null {
  const want = stored[index]
  if (!want) return null
  // Same name, counted among files of that name (two "image.png" stay apart).
  const nth = stored.slice(0, index).filter(a => a.filename === want.filename).length
  return fresh.filter(a => a.filename === want.filename)[nth] ?? null
}

/** Types a browser may show in a tab. Anything else is only ever downloaded. */
const VIEWABLE = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'text/plain'])

/** Whether a file may open in the browser instead of downloading. */
export function canViewInBrowser(mimeType: string | null | undefined): boolean {
  return VIEWABLE.has(String(mimeType ?? '').toLowerCase().split(';')[0].trim())
}
