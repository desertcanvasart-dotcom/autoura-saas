// What the open email conversation folds away, so the newest message and the
// reply box are what fill the screen (components/inbox/ThreadView).

/** Quoted history in an email body: Gmail's, Outlook's, or a plain blockquote. */
export function hasQuotedHistory(html: string | null | undefined): boolean {
  return /gmail_quote|<blockquote|divRplyFwdMsg/i.test(html || '')
}

const QUOTE_START = /<[^>]*\bclass\s*=\s*["'][^"']*gmail_quote|<blockquote|<[^>]*\bid\s*=\s*["']?divRplyFwdMsg/i

/** "Fwd:" in the languages mail apps write it in (Fw, TR, WG, RV, ENC, I). */
const FORWARD_SUBJECT = /^\s*(fwd?|tr|wg|rv|enc|i)\s*:/i
const FORWARD_MARK = /-{2,}\s*Forwarded message\s*-{2,}|Begin forwarded message\s*:/i

/** Whether an email is one somebody forwarded (its "quote" is its content). */
export function isForwardedEmail(html: string | null | undefined, subject?: string | null): boolean {
  return FORWARD_SUBJECT.test(subject ?? '') || FORWARD_MARK.test(html || '')
}

/** What the sender wrote above the first quoted block, as bare text. */
export function textAboveQuote(html: string | null | undefined): string {
  const body = html || ''
  const at = body.search(QUOTE_START)
  return (at < 0 ? body : body.slice(0, at))
    .replace(/<(style|script|head|title)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;|&zwnj;|&#8203;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Whether an email's quoted history may be folded out of sight.
 *
 * Mail apps mark a FORWARDED email exactly as they mark quoted history
 * (Gmail's gmail_quote, Outlook's divRplyFwdMsg, Apple Mail's blockquote), so
 * folding every such block hid the whole of a forwarded email: it opened
 * showing nothing but a small "Show quoted text" button. Folding is only for
 * a reply: something written above the quote, and not a forward.
 */
export function canFoldQuotes(html: string | null | undefined, subject?: string | null): boolean {
  if (!hasQuotedHistory(html)) return false
  if (isForwardedEmail(html, subject)) return false
  return textAboveQuote(html).length > 0
}

/** Long threads show their newest messages; the rest fold to one row. */
export const SHOWN_AT_END = 2

/** How many of a thread's oldest messages fold away (none for 3 or fewer). */
export function foldedCount(total: number): number {
  return total > SHOWN_AT_END + 1 ? total - SHOWN_AT_END : 0
}
