import { describe, it, expect } from 'vitest'
import {
  buildEmailPolishPrompt, parseEmailPolishReply, splitOwnText, emailHtmlToText, cleanEmailText, unsourcedNumbers,
} from '@/lib/email/polish-email'
import { quotedOriginal } from '@/lib/email/reply-rules'

// Email "Polish" (lib/email/polish-email.ts).

const thread = [
  { direction: 'inbound' as const, text: 'Hola, somos 4 personas y queremos ver las pirámides el 13 de marzo. ¿Precio?' },
]

describe('buildEmailPolishPrompt', () => {
  it('writes in the language of the customer\'s last email', () => {
    const p = buildEmailPolishPrompt({ businessName: 'Travel to Egypt', style: 'friendly', notes: 'yes 74 eur pp for 4', messages: thread, customerName: 'Ana', subject: 'Pirámides' })
    expect(p.system).toContain("language of the CUSTOMER's most recent email")
    expect(p.system).toContain('No emojis in an email')
    expect(p.system).toContain("Don't add a signature")
    expect(p.user).toContain('CUSTOMER NAME: Ana')
    expect(p.user).toContain('SUBJECT: Pirámides')
    expect(p.user).toContain('CUSTOMER: Hola, somos 4 personas')
    expect(p.user).toContain('yes 74 eur pp for 4')
  })

  it('no email from the customer yet: the language of the notes', () => {
    const p = buildEmailPolishPrompt({ businessName: 'X', style: 'formal', notes: 'hello', messages: [] })
    expect(p.system).toContain('language of the notes')
    expect(p.system).toContain('STYLE: Formal')
  })

  it('keeps the placeholder the copilot drafts use', () => {
    const p = buildEmailPolishPrompt({ businessName: 'X', style: 'short', notes: 'price [price to be confirmed by our team]', messages: [] })
    expect(p.system).toContain('if the notes themselves contain a placeholder in square brackets, keep it exactly')
  })
})

describe('parseEmailPolishReply', () => {
  it('reads the JSON, fenced or with a lead-in', () => {
    expect(parseEmailPolishReply('```json\n{"language":"Spanish","message":"Hola Ana,\\n\\nGracias."}\n```'))
      .toEqual({ language: 'Spanish', message: 'Hola Ana,\n\nGracias.' })
    expect(parseEmailPolishReply('Here it is: {"message":"Dear Ana"}')).toEqual({ language: null, message: 'Dear Ana' })
  })
  it('unusable → null', () => {
    expect(parseEmailPolishReply('sorry')).toBeNull()
    expect(parseEmailPolishReply('{"message":"  "}')).toBeNull()
  })
  it('strips markdown', () => {
    expect(cleanEmailText('## Hi\n\n**Price**: 74\n\n\n\nBye')).toBe('Hi\n\nPrice: 74\n\nBye')
  })
})

describe('splitOwnText — only what was typed is polished', () => {
  const quote = quotedOriginal({ from: 'Ana <ana@x.com>', date: '2026-11-28T10:00:00Z', body: '<p>Hola, ¿precio?</p>', subject: 'x' } as never)

  it('leaves the quoted original alone (Email tab reply)', () => {
    const { own, rest } = splitOwnText(`<p>yes 74 eur pp</p><p>pickup 8am</p>${quote}`)
    expect(emailHtmlToText(own)).toBe('yes 74 eur pp\n\npickup 8am')
    expect(rest).toContain('<blockquote')
    expect(rest).toContain('wrote:')
  })

  it('leaves a known signature and the quote alone', () => {
    const sig = '<p>Warm regards,<br/>Islam Hussein<br/>Travel to Egypt</p>'
    const { own, rest } = splitOwnText(`<p>yes we can do it</p><p></p>${sig}${quote}`, [sig])
    expect(emailHtmlToText(own)).toBe('yes we can do it')
    expect(rest.startsWith('<p></p><p>Warm regards')).toBe(true)
  })

  it('leaves the Conversations signature block alone', () => {
    const sig = '<div data-signature="true" style="margin-top:16px">--<br/>Islam</div>'
    const { own, rest } = splitOwnText(`<p>see you at 9</p>${sig}`)
    expect(emailHtmlToText(own)).toBe('see you at 9')
    expect(rest).toBe(sig)
  })

  it('a body with nothing else is all typed text', () => {
    expect(splitOwnText('<p>hello</p>')).toEqual({ own: '<p>hello</p>', rest: '' })
  })

  it('nothing typed above the quote = nothing to polish', () => {
    expect(emailHtmlToText(splitOwnText(`<p></p>${quote}`).own)).toBe('')
  })
})

describe('unsourcedNumbers (shared with WhatsApp)', () => {
  it('flags a price neither in the notes nor the thread', () => {
    expect(unsourcedNumbers('It is 74 EUR per person, 95 for two', ['74 eur pp', ...thread.map(m => m.text)])).toEqual(['95'])
  })
})
