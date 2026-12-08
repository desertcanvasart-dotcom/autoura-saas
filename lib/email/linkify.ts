// ============================================
// Plain addresses in an email, made clickable — as Gmail shows them
// ============================================
// A website-lead email is plain text: the customer's email, WhatsApp number
// and the tour's page carry no link. Gmail links them on the fly; the app's
// inbox showed dead text (2026-12-06).
//
// Two ways in, one set of rules:
//   splitLinks        plain text → pieces, for React (components/inbox/LinkedText):
//                     the Inbox's All tab and every translation.
//   linkifyEmailHtml  HTML that is ALREADY sanitized (lib/sanitize-html), for
//                     display only: text outside tags, never inside an existing
//                     link, a <style>, a <script>, a <textarea> or a <title>.
//                     lib/email/render-body sanitizes its result once more.
//
// A link is only ever http(s), mailto or tel, built from the matched text.

const SKIP = new Set(['a', 'style', 'script', 'textarea', 'title', 'head', 'button'])

/** A whole tag, with ">" allowed inside its quoted attributes. */
const TAG = /(<(?:[^<>"']|"[^"]*"|'[^']*')*>)/

const TLDS = 'com|org|net|eg|io|co|uk|de|fr|it|es|nl|info|travel|tours|app|me|us|ca|au|ae|sa'
// In HTML, "<https://x.com>" reads &lt;https://x.com&gt; — the entity ends the address.
const URL_CHAR = `(?:(?!&(?:lt|gt|quot|nbsp|#34|#39|#160);)[^\\s<>"'])`
// Lengths are bounded (RFC sizes), so a hostile email cannot stall the page.
const LINKS = new RegExp(
  [
    `(https?:\\/\\/${URL_CHAR}+)`,                                      // 1 a web address
    /([A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]{1,63}(?:\.[A-Za-z0-9-]{1,63}){0,8}\.[A-Za-z]{2,24})/.source, // 2 an email
    `(\\bwww\\.${URL_CHAR}+)`,                                          // 3 www.…
    `(\\b[A-Za-z0-9-]{1,63}(?:\\.[A-Za-z0-9-]{1,63}){0,8}\\.(?:${TLDS})\\b(?:\\/${URL_CHAR}*)?)`, // 4 a bare domain
    /(\+\d[\d ().-]{6,20}\d)/.source,                                   // 5 an international phone
  ].join('|'),
  'gi',
)

/** A piece of text; `href` when it is a link. */
export interface LinkPiece { text: string; href?: string }

/** Trailing punctuation belongs to the sentence, not the address. */
function splitTrail(s: string): [string, string] {
  const m = s.match(/[.,;:!?)\]*]+$/)
  return m ? [s.slice(0, -m[0].length), m[0]] : [s, '']
}

/** The text cut into plain pieces and links; joined, the pieces are the text. */
export function splitLinks(text: string): LinkPiece[] {
  const out: LinkPiece[] = []
  let at = 0
  for (const m of text.matchAll(LINKS)) {
    const [whole, url, email, , , phone] = m
    const [addr] = email || phone ? [whole] : splitTrail(whole)
    if (m.index > at) out.push({ text: text.slice(at, m.index) })
    const href = email ? `mailto:${addr}` : phone ? `tel:+${addr.replace(/\D/g, '')}` : url ? addr : `https://${addr}`
    out.push({ text: addr, href })
    at = m.index + addr.length
  }
  if (at < text.length) out.push({ text: text.slice(at) })
  return out
}

/** The sanitized email HTML with its plain addresses made links. */
export function linkifyEmailHtml(html: string): string {
  if (!html) return ''
  const parts = html.split(TAG)
  const open: string[] = []
  return parts.map((part, i) => {
    // split() with one group: the odd parts are the tags.
    if (i % 2 === 1) {
      const m = part.match(/^<\s*(\/)?\s*([a-zA-Z0-9]+)/)
      if (m) {
        const tag = m[2].toLowerCase()
        if (SKIP.has(tag)) {
          if (m[1]) { const at = open.lastIndexOf(tag); if (at >= 0) open.splice(at, 1) }
          else if (!/\/\s*>$/.test(part)) open.push(tag)
        }
      }
      return part
    }
    if (open.length) return part
    return splitLinks(part)
      .map(p => (p.href ? `<a href="${p.href}" target="_blank" rel="noopener noreferrer">${p.text}</a>` : p.text))
      .join('')
  }).join('')
}
