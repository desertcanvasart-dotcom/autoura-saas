import { describe, it, expect } from 'vitest'
import { messageBodies, missingBodyParts, messageAttachments, decodePartText } from '@/lib/email/message-body'
import { parseEmailMessage } from '@/lib/gmail'

// An email's text can sit in several parts. Showing one of them is how a
// forwarded email came to read as empty.

const b64 = (s: string) => Buffer.from(s, 'utf-8').toString('base64')
const html = (s: string) => ({ mimeType: 'text/html', body: { data: b64(s) } })
const text = (s: string) => ({ mimeType: 'text/plain', body: { data: b64(s) } })
const file = (name: string, type = 'application/pdf', extra: object = {}) =>
  ({ mimeType: type, filename: name, body: { attachmentId: `att-${name}`, size: 10 }, ...extra })

describe('messageBodies', () => {
  it('keeps the text on BOTH sides of an attachment (Apple Mail forward)', () => {
    const payload = {
      mimeType: 'multipart/mixed',
      parts: [html('<p>See below</p>'), file('voucher.pdf'), html('<p>The forwarded text</p>')],
    }
    const { display, html: h } = messageBodies(payload)
    expect(display).toContain('See below')
    expect(display).toContain('The forwarded text')
    expect(h).toBe(display)
  })

  it('takes the HTML form of an alternative, and its text form for the plain body', () => {
    const payload = { mimeType: 'multipart/alternative', parts: [text('plain form'), html('<p>rich form</p>')] }
    const b = messageBodies(payload)
    expect(b.html).toBe('<p>rich form</p>')
    expect(b.text).toBe('plain form')
  })

  it('reads HTML nested in related inside alternative inside mixed', () => {
    const payload = {
      mimeType: 'multipart/mixed',
      parts: [
        {
          mimeType: 'multipart/alternative',
          parts: [
            text('plain'),
            { mimeType: 'multipart/related', parts: [html('<p>with picture</p>'), file('logo.png', 'image/png')] },
          ],
        },
        file('rates.xlsx'),
      ],
    }
    expect(messageBodies(payload).html).toBe('<p>with picture</p>')
  })

  it('shows a text footer beside HTML, escaped', () => {
    const payload = { mimeType: 'multipart/mixed', parts: [html('<p>Hello</p>'), text('list footer <b>')] }
    const { display } = messageBodies(payload)
    expect(display).toContain('<p>Hello</p>')
    expect(display).toContain('list footer &lt;b&gt;')
  })

  it('a text-only email has no HTML body but something to display', () => {
    const b = messageBodies(text('just text'))
    expect(b.html).toBe('')
    expect(b.text).toBe('just text')
    expect(b.display).toContain('<pre')
  })

  it('never reads an attached .txt or .html file as the body', () => {
    const payload = { mimeType: 'multipart/mixed', parts: [html('<p>body</p>'), { ...html('<p>attached page</p>'), filename: 'page.html' }] }
    expect(messageBodies(payload).display).toBe('<p>body</p>')
  })
})

describe('missingBodyParts', () => {
  it('finds a body Gmail sent without its content', () => {
    const big = { mimeType: 'text/html', body: { attachmentId: 'big-1', size: 900000 } }
    const payload = { mimeType: 'multipart/alternative', parts: [text('short'), big] }
    expect(missingBodyParts(payload)).toEqual([big])
    expect(missingBodyParts({ mimeType: 'multipart/mixed', parts: [html('x'), file('a.pdf')] })).toEqual([])
  })
})

describe('messageAttachments', () => {
  it('lists files, and says which are pictures inside the text', () => {
    const payload = {
      mimeType: 'multipart/related',
      parts: [html('<img src="cid:logo@x">'), file('logo.png', 'image/png', { headers: [{ name: 'Content-ID', value: '<logo@x>' }] }), file('a.pdf')],
    }
    const list = messageAttachments(payload)
    expect(list.map(a => a.filename)).toEqual(['logo.png', 'a.pdf'])
    expect(list[0].contentId).toBe('logo@x')
    expect(list[1].contentId).toBeUndefined()
  })
})

describe('decodePartText', () => {
  it('reads UTF-8 as UTF-8 whatever the part claims', () => {
    expect(decodePartText(b64('Café — 日本'), 'iso-8859-1')).toBe('Café — 日本')
  })
  it('reads Latin-1 bytes by the declared charset', () => {
    const latin1 = Buffer.from([0x43, 0x61, 0x66, 0xe9]).toString('base64')
    expect(decodePartText(latin1, 'iso-8859-1')).toBe('Café')
  })
  it('reads ISO-2022-JP, which is all 7-bit bytes', () => {
    const jis = Buffer.from([0x1b, 0x24, 0x42, 0x46, 0x7c, 0x4b, 0x5c, 0x1b, 0x28, 0x42]).toString('base64')
    expect(decodePartText(jis, 'iso-2022-jp')).toBe('日本')
  })
})

describe('parseEmailMessage', () => {
  it('shows every text part of a forwarded email', () => {
    const { body, attachments } = parseEmailMessage({
      id: 'm1',
      payload: { mimeType: 'multipart/mixed', parts: [html('<p>FYI</p>'), file('v.pdf'), html('<p>Original</p>')] },
    })
    expect(body).toContain('FYI')
    expect(body).toContain('Original')
    expect(attachments).toHaveLength(1)
  })
})
