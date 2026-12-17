// ============================================
// The text of a Gmail message, from its MIME parts
// ============================================
// One reader for every place that shows or stores an email (the Email tab,
// the sync into email_messages, a reopened draft). There used to be two, and
// each kept only ONE part: the first HTML part, or the last one. Mail apps do
// not write one part:
//
//  - Apple Mail writes the text AROUND each attachment as separate parts
//    (text, file, more text). Forwarding an email with a file in it put the
//    forwarded text in the second part, which was never shown.
//  - A mailing list adds its footer as a further text part.
//  - A long body comes without its content: Gmail gives an attachment id to
//    fetch it by (`missingBodyParts`, filled by lib/gmail fillMissingBodies).
//  - Older mail is not UTF-8 (ISO-8859-1, Windows-1252, ISO-2022-JP).
//
// Pure: no Gmail calls here.

import { escapeHtml } from '@/lib/html-escape'

export interface MimePart {
  mimeType?: string | null
  filename?: string | null
  headers?: Array<{ name?: string | null; value?: string | null }> | null
  body?: { data?: string | null; attachmentId?: string | null; size?: number | null } | null
  parts?: MimePart[] | null
}

type Chunk = { kind: 'html' | 'text'; content: string }

const header = (part: MimePart, name: string): string =>
  part.headers?.find(h => h.name?.toLowerCase() === name)?.value ?? ''

/** A named part is a file, whatever its type (a .txt or .html attachment). */
const isFile = (part: MimePart): boolean => Boolean(part.filename)

const mime = (part: MimePart): string => (part.mimeType ?? '').toLowerCase()

/** The charset a part declares, lowercased ('' when it names none). */
function declaredCharset(part: MimePart): string {
  const m = /charset\s*=\s*"?([^";\s]+)/i.exec(header(part, 'content-type'))
  return m ? m[1].toLowerCase() : ''
}

/**
 * A part's bytes as text. UTF-8 when the bytes are UTF-8 (what almost all
 * mail is, and what Gmail hands over for most of the rest); otherwise the
 * charset the part names. ISO-2022-JP is all 7-bit bytes, so it always passes
 * as UTF-8 and has to be recognised by its escape sequences.
 */
export function decodePartText(data: string, charset = ''): string {
  const bytes = Buffer.from(data, 'base64')
  const stateful = /^(iso-2022-|utf-7)/.test(charset) && bytes.includes(0x1b)
  if (!stateful) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    } catch { /* not UTF-8: the declared charset below */ }
  }
  if (charset && charset !== 'utf-8' && charset !== 'utf8') {
    try {
      return new TextDecoder(charset).decode(bytes)
    } catch { /* a charset this runtime does not know */ }
  }
  return bytes.toString('utf-8')
}

/** The readable parts, in reading order. `prefer` picks between alternatives. */
function collect(part: MimePart, prefer: 'html' | 'text'): Chunk[] {
  if (isFile(part)) return []
  const type = mime(part)
  const children = part.parts ?? []

  if (type === 'multipart/alternative') {
    // The same content in several forms, plainest first.
    const forms = children.map(c => collect(c, prefer)).filter(f => f.length > 0)
    const wanted = forms.filter(f => f.some(c => c.kind === prefer))
    return wanted[wanted.length - 1] ?? forms[forms.length - 1] ?? []
  }
  if (children.length > 0) return children.flatMap(c => collect(c, prefer))

  const data = part.body?.data
  if (!data) return []
  if (type === 'text/html') return [{ kind: 'html', content: decodePartText(data, declaredCharset(part)) }]
  if (type === 'text/plain') return [{ kind: 'text', content: decodePartText(data, declaredCharset(part)) }]
  return []
}

const asPre = (text: string): string =>
  `<pre style="white-space: pre-wrap; font-family: inherit;">${escapeHtml(text)}</pre>`

export interface MessageBodies {
  /** The HTML body ('' when the email has no HTML part at all). */
  html: string
  /** The plain-text body ('' when the email has no text part). */
  text: string
  /** Something to render: the HTML, or the text escaped inside a <pre>. */
  display: string
}

/** The body of a Gmail message (`message.payload`). */
export function messageBodies(payload: MimePart | null | undefined): MessageBodies {
  if (!payload) return { html: '', text: '', display: '' }
  const rich = collect(payload, 'html')
  const plain = collect(payload, 'text')
  const hasHtml = rich.some(c => c.kind === 'html')
  // Text parts beside HTML ones (a list footer, Apple Mail's pieces) are shown
  // in place, escaped: plain text is never trusted as markup.
  const display = rich.map(c => (c.kind === 'html' ? c.content : asPre(c.content))).join('\n')
  return {
    html: hasHtml ? display : '',
    text: plain.filter(c => c.kind === 'text').map(c => c.content).join('\n\n'),
    display,
  }
}

/**
 * Text parts whose content Gmail left out (too long to send inline): each has
 * an attachment id to fetch it by. Until fetched, the email reads as empty.
 */
export function missingBodyParts(payload: MimePart | null | undefined, out: MimePart[] = []): MimePart[] {
  if (!payload || isFile(payload)) return out
  const type = mime(payload)
  if ((type === 'text/html' || type === 'text/plain') && !payload.body?.data && payload.body?.attachmentId) {
    out.push(payload)
  }
  for (const p of payload.parts ?? []) missingBodyParts(p, out)
  return out
}

export interface MessageAttachment {
  id: string
  filename: string
  mimeType: string
  size: number
  /** Set for a picture shown inside the text (`<img src="cid:…">`). */
  contentId?: string
}

/** The files of a message: every named part Gmail stores apart. */
export function messageAttachments(payload: MimePart | null | undefined, out: MessageAttachment[] = []): MessageAttachment[] {
  if (!payload) return out
  if (payload.filename && payload.body?.attachmentId) {
    const cid = header(payload, 'content-id').trim().replace(/^<|>$/g, '')
    out.push({
      id: payload.body.attachmentId,
      filename: payload.filename,
      mimeType: payload.mimeType || 'application/octet-stream',
      size: payload.body.size || 0,
      ...(cid ? { contentId: cid } : {}),
    })
  }
  for (const p of payload.parts ?? []) messageAttachments(p, out)
  return out
}
