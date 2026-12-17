// ============================================
// The original email under a reply or a forward
// ============================================
// The composer's editor understands paragraphs, lists and links, and nothing
// else. The original email used to be put INSIDE it, so a forwarded email went
// out re-written by the editor: tables flattened into loose lines, pictures
// dropped. Nobody saw that before sending.
//
// The original now stays out of the editor. It is shown under it exactly as
// it will be sent, and joined to what was typed when the message is saved or
// sent. It is wrapped in one marked block, so a saved draft can be opened
// again with the two parts apart. `gmail_quote` is the class Gmail itself
// uses: mail apps fold it as quoted text.
//
// Pure and browser-safe.

const OPEN = '<div class="gmail_quote autoura_quote">'

/** The original, as one marked block. */
export function wrapQuote(html: string): string {
  return html ? `${OPEN}${html}</div>` : ''
}

/** What was typed, then the original. */
export function joinQuote(own: string, quote: string): string {
  return `${own ?? ''}${quote ?? ''}`
}

/**
 * A saved body, back into what was typed and the original under it. A body
 * without the mark (a new email, a draft written in Gmail) is all typed.
 */
export function splitQuote(body: string | null | undefined): { own: string; quote: string } {
  const html = body ?? ''
  const at = html.search(/<div class="gmail_quote autoura_quote"\s*>/)
  if (at < 0) return { own: html, quote: '' }
  return { own: html.slice(0, at), quote: html.slice(at) }
}

/** The original without its wrapper, for moving it into the editor. */
export function unwrapQuote(quote: string): string {
  return quote.startsWith(OPEN) && quote.endsWith('</div>') ? quote.slice(OPEN.length, -'</div>'.length) : quote
}
