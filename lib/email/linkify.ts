// ============================================
// Plain addresses in an email, made clickable — as Gmail shows them
// ============================================
// A website-lead email (Travel2Egypt's concierge form) is plain text: the
// customer's email, WhatsApp number and the tour's page carry no link. Gmail
// links them on the fly; the app's inbox showed dead text (2026-12-06).
//
// Runs on HTML that is ALREADY sanitized (lib/sanitize-html), for display
// only: text outside tags, never inside an existing link, a <style>, a
// <script>, a <textarea> or a <title>. The links it adds are built from the
// matched text alone, which holds no quote or angle bracket, and open in a new
// tab with no handle back to the app.

const SKIP = new Set(['a', 'style', 'script', 'textarea', 'title', 'head', 'button'])

const TLDS = 'com|org|net|eg|io|co|uk|de|fr|it|es|nl|info|travel|tours|app|me|us|ca|au|ae|sa'
const LINKS = new RegExp(
  [
    /(https?:\/\/[^\s<>"']+)/.source,                                  // 1 a web address
    /([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/.source, // 2 an email
    /(www\.[^\s<>"']+)/.source,                                         // 3 www.…
    `(\\b[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.(?:${TLDS})\\b(?:\\/[^\\s<>"']*)?)`, // 4 a bare domain
    /(\+\d[\d ().-]{6,}\d)/.source,                                     // 5 an international phone
  ].join('|'),
  'g',
)

/** Trailing punctuation belongs to the sentence, not the address. */
function splitTrail(s: string): [string, string] {
  const m = s.match(/[.,;:!?)\]]+$/)
  return m ? [s.slice(0, -m[0].length), m[0]] : [s, '']
}

const anchor = (href: string, text: string) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`

function linkText(text: string): string {
  return text.replace(LINKS, (whole, url, email, www, domain, phone) => {
    if (url || www || domain) {
      const [addr, trail] = splitTrail(whole)
      const href = url ? addr : `https://${addr}`
      return anchor(href, addr) + trail
    }
    if (email) return anchor(`mailto:${email}`, email)
    if (phone) return anchor(`tel:+${phone.replace(/\D/g, '')}`, phone)
    return whole
  })
}

/** The sanitized email HTML with its plain addresses made links. */
export function linkifyEmailHtml(html: string): string {
  if (!html) return ''
  const parts = html.split(/(<[^>]*>)/)
  const open: string[] = []
  return parts.map(part => {
    if (part.startsWith('<')) {
      const m = part.match(/^<\s*(\/)?\s*([a-zA-Z0-9]+)/)
      if (m) {
        const tag = m[2].toLowerCase()
        if (SKIP.has(tag)) {
          if (m[1]) { const i = open.lastIndexOf(tag); if (i >= 0) open.splice(i, 1) }
          else if (!/\/\s*>$/.test(part)) open.push(tag)
        }
      }
      return part
    }
    return open.length ? part : linkText(part)
  }).join('')
}
