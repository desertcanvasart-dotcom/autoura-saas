import { describe, it, expect } from 'vitest'
import { wrapQuote, joinQuote, splitQuote, unwrapQuote } from '@/lib/email/quote-block'
import { canFoldQuotes } from '@/lib/email/thread-fold'
import { forwardedOriginal, quotedOriginal } from '@/lib/email/reply-rules'

const original = { from: 'Ann <ann@x.com>', to: 'us@y.com', subject: 'Rates', date: '2026-12-01', body: '<table><tr><td>Double</td><td>120</td></tr></table>' }

describe('the original under a reply or forward', () => {
  it('is sent exactly as it was: the table survives', () => {
    const quote = wrapQuote(forwardedOriginal(original))
    const sent = joinQuote('<p>Please see below.</p>', quote)
    expect(sent).toContain('<table><tr><td>Double</td><td>120</td></tr></table>')
    expect(sent.startsWith('<p>Please see below.</p>')).toBe(true)
  })

  it('a saved draft opens with the typed part and the original apart', () => {
    const quote = wrapQuote(quotedOriginal(original))
    const { own, quote: back } = splitQuote(joinQuote('<p>Thanks</p>', quote))
    expect(own).toBe('<p>Thanks</p>')
    expect(back).toBe(quote)
  })

  it('a body without the mark is all typed', () => {
    expect(splitQuote('<p>Hello</p><blockquote>old</blockquote>')).toEqual({ own: '<p>Hello</p><blockquote>old</blockquote>', quote: '' })
    expect(splitQuote(null)).toEqual({ own: '', quote: '' })
  })

  it('nothing to wrap, nothing added', () => {
    expect(wrapQuote('')).toBe('')
    expect(unwrapQuote(wrapQuote('<p>x</p>'))).toBe('<p>x</p>')
  })

  it('our own forward is shown in full when it comes back, our reply folds', () => {
    expect(canFoldQuotes(joinQuote('<p>FYI</p>', wrapQuote(forwardedOriginal(original))), 'Fwd: Rates')).toBe(false)
    expect(canFoldQuotes(joinQuote('<p>Thanks</p>', wrapQuote(quotedOriginal(original))), 'Re: Rates')).toBe(true)
  })
})
