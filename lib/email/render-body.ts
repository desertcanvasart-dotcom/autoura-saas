// ============================================
// An email's body, ready for dangerouslySetInnerHTML
// ============================================
// The body is written by whoever sent the email. It is sanitized FIRST (so the
// steps below work on well-formed HTML) and again LAST: adding lists and links
// is string work, and an attribute holding "<br>" or ">" could otherwise be cut
// open by it and come out as live HTML.

import { sanitizeEmailHtml } from '@/lib/sanitize-html'
import { linkifyEmailHtml } from './linkify'

/** The email as sent, its plain addresses made links. */
export function renderEmailHtml(html: string | null | undefined): string {
  if (!html) return ''
  return sanitizeEmailHtml(linkifyEmailHtml(sanitizeEmailHtml(html)))
}

/** The same, with "■ item" lines shown as lists and "[Section]" lines as headings. */
export function renderEmailBody(html: string | null | undefined): string {
  if (!html) return ''
  return sanitizeEmailHtml(linkifyEmailHtml(formatLines(sanitizeEmailHtml(html))))
}

function formatLines(html: string): string {
  const out: string[] = []
  let items: string[] | null = null
  const closeList = () => {
    if (items) out.push(`<ul class="email-list">${items.map(i => `<li>${i}</li>`).join('')}</ul>`)
    items = null
  }

  for (const line of html.split(/<br\s*\/?>/gi)) {
    const trimmed = line.trim()
    const bullet = trimmed.match(/^[■●•◦▪▸►‣⁃\-–—\*]\s*(.+)/)
    if (bullet) {
      const content = bullet[1].trim()
      // "Key: value" — the key is words, never part of a tag (<a href="https:…">).
      const kv = content.match(/^([^:<]+):\s*(.+)$/)
      // "Page https://…" is not a key and its value.
      const isKey = kv && !/https?$/i.test(kv[1])
      items = [...(items ?? []), isKey ? `<strong>${kv[1]}:</strong> ${kv[2]}` : content]
      continue
    }
    closeList()
    if (!trimmed) continue
    const header = trimmed.match(/^\[([^\]]+)\]$/)
    out.push(header ? `<h3 class="email-section">${header[1]}</h3>` : `<p>${trimmed}</p>`)
  }
  closeList()
  return out.join('')
}
