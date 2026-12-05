// What the open email conversation folds away, so the newest message and the
// reply box are what fill the screen (components/inbox/ThreadView).

/** Quoted history in an email body: Gmail's, Outlook's, or a plain blockquote. */
export function hasQuotedHistory(html: string | null | undefined): boolean {
  return /gmail_quote|<blockquote|divRplyFwdMsg/i.test(html || '')
}

/** Long threads show their newest messages; the rest fold to one row. */
export const SHOWN_AT_END = 2

/** How many of a thread's oldest messages fold away (none for 3 or fewer). */
export function foldedCount(total: number): number {
  return total > SHOWN_AT_END + 1 ? total - SHOWN_AT_END : 0
}
