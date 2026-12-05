import { describe, it, expect } from 'vitest'
import { buildTranslatePrompt, latestReplyText, parseTranslateReply, readLanguage } from '@/lib/email/translate-email'
import { emailHtmlToText } from '@/lib/email/polish-email'

// Translating an incoming email for the reader (lib/email/translate-email.ts).

describe('latestReplyText — only the new part is translated', () => {
  it('cuts at a Spanish quote header', () => {
    const r = latestReplyText('Hola, ¿el precio para 4?\n\nGracias\n\nEl sáb, 28 nov 2026 a las 10:00, Travel to Egypt <hello@travel2egypt.org> escribió:\n> Dear Ana,\n> ...')
    expect(r).toEqual({ text: 'Hola, ¿el precio para 4?\n\nGracias', trimmed: true })
  })

  it('cuts at an English one and at Outlook\'s header block', () => {
    expect(latestReplyText('Yes please.\n\nOn Sat, 28 Nov 2026 at 10:00, Us <u@x.com> wrote:\n> hi').text).toBe('Yes please.')
    expect(latestReplyText('Sí.\n\nFrom: Travel to Egypt\nSent: Saturday\nSubject: Re: x\n\nold').text).toBe('Sí.')
  })

  it('cuts at a Japanese one', () => {
    expect(latestReplyText('よろしくお願いします。\n\n2026年11月28日(土) 10:00 Travel to Egypt <hello@travel2egypt.org>:のメッセージ:\n> Dear').text)
      .toBe('よろしくお願いします。')
  })

  it('cuts at a run of "> " lines', () => {
    expect(latestReplyText('Perfect.\n> old line 1\n> old line 2').text).toBe('Perfect.')
  })

  it('an email with no quote is all new', () => {
    expect(latestReplyText('Bonjour, une question.')).toEqual({ text: 'Bonjour, une question.', trimmed: false })
  })

  it('an email that is only a quote is translated as it is', () => {
    expect(latestReplyText('> only quoted\n> lines').text).toBe('> only quoted\n> lines')
  })
})

describe('buildTranslatePrompt / parseTranslateReply', () => {
  it('asks for a faithful translation into the reader\'s language', () => {
    const p = buildTranslatePrompt('Hola', 'ja')
    expect(p.system).toContain('read them in Japanese')
    expect(p.system).toContain('every date, time, price, number')
    expect(p.user).toBe('Hola')
  })

  it('an unknown language code reads in English', () => {
    expect(readLanguage('xx').name).toBe('English')
    expect(buildTranslatePrompt('Hola', 'xx').system).toContain('read them in English')
  })

  it('reads the JSON reply', () => {
    expect(parseTranslateReply('{"source_language":"Spanish","translation":"Hello, the price for 4?"}'))
      .toEqual({ translation: 'Hello, the price for 4?', sourceLanguage: 'Spanish' })
    expect(parseTranslateReply('```json\n{"translation":"Hi"}\n```')).toEqual({ translation: 'Hi', sourceLanguage: null })
    expect(parseTranslateReply('no')).toBeNull()
    expect(parseTranslateReply('{"translation":""}')).toBeNull()
  })
})

describe('emailHtmlToText', () => {
  it('drops a styled email\'s CSS and comments', () => {
    expect(emailHtmlToText('<html><head><style>p{color:red}</style></head><body><!-- x --><p>Hola</p><p>Ana</p></body></html>'))
      .toBe('Hola\n\nAna')
  })
})
