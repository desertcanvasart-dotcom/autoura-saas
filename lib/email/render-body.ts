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

/** A picture the email shows inside its text, by its Content-ID. */
export interface InlinePicture { contentId?: string; url: string }

/**
 * Pictures inside an email's text are sent as attachments and named in the
 * HTML by id (`<img src="cid:…">`): a browser cannot load that, so they showed
 * as broken images. Each is pointed at where the attachment can be fetched.
 * Run on sanitized HTML.
 */
export function resolveInlinePictures(html: string, pictures: readonly InlinePicture[]): string {
  const byId = new Map<string, string>()
  for (const p of pictures) if (p.contentId) byId.set(p.contentId.toLowerCase(), p.url)
  if (byId.size === 0 || !/cid:/i.test(html)) return html
  return html.replace(/(\ssrc\s*=\s*)(["'])cid:([^"']+)\2/gi, (whole, attr: string, q: string, id: string) => {
    const url = byId.get(decodeCid(id).toLowerCase())
    return url ? `${attr}${q}${url.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}${q}` : whole
  })
}

function decodeCid(id: string): string {
  try { return decodeURIComponent(id.trim()) } catch { return id.trim() }
}

/** Where an attachment of a message in the mailbox is fetched from. */
export function attachmentUrl(userId: string, messageId: string, attachmentId: string, filename: string): string {
  const q = new URLSearchParams({ userId, messageId, attachmentId, filename })
  return `/api/gmail/attachments?${q.toString()}`
}
