import { describe, it, expect } from 'vitest'
import { foldedCount, hasQuotedHistory } from './thread-fold'

describe('foldedCount', () => {
  it('folds nothing in a short thread', () => {
    expect([1, 2, 3].map(foldedCount)).toEqual([0, 0, 0])
  })
  it('keeps the newest two messages of a long thread', () => {
    expect(foldedCount(4)).toBe(2)
    expect(foldedCount(9)).toBe(7)
  })
})

describe('hasQuotedHistory', () => {
  it("finds Gmail's, Outlook's and plain quotes", () => {
    expect(hasQuotedHistory('<p>Hi</p><div class="gmail_quote">On … wrote:</div>')).toBe(true)
    expect(hasQuotedHistory('<p>Ok</p><div id="divRplyFwdMsg">From: …</div>')).toBe(true)
    expect(hasQuotedHistory('<p>Ok</p><BLOCKQUOTE>old</BLOCKQUOTE>')).toBe(true)
  })
  it('finds nothing in a plain email', () => {
    expect(hasQuotedHistory('<p>Dear Ms Rabab, the deposit is received.</p>')).toBe(false)
    expect(hasQuotedHistory(null)).toBe(false)
  })
})

import { canFoldQuotes, isForwardedEmail, textAboveQuote } from './thread-fold'

describe('canFoldQuotes', () => {
  const gmailForward = '<div dir="ltr"><br><div class="gmail_quote gmail_quote_container"><div class="gmail_attr">---------- Forwarded message ---------<br>From: Ann</div><p>The trip details</p></div></div>'
  const gmailReply = '<div dir="ltr">Thanks, confirmed.</div><br><div class="gmail_quote"><div class="gmail_attr">On Mon, Ann wrote:</div><blockquote>earlier</blockquote></div>'

  it('folds the history under a reply', () => {
    expect(canFoldQuotes(gmailReply, 'Re: Trip')).toBe(true)
  })
  it('never folds a forwarded email: the forwarded part IS the email', () => {
    expect(canFoldQuotes(gmailForward, 'Fwd: Trip')).toBe(false)
    expect(canFoldQuotes('<p>FYI</p>' + gmailForward, 'Fwd: Trip')).toBe(false)
    // Subject changed by hand, the mark is still in the text.
    expect(canFoldQuotes(gmailForward, 'Trip')).toBe(false)
  })
  it('never folds when nothing is written above the quote', () => {
    expect(canFoldQuotes('<div><br></div><blockquote type="cite">all of it</blockquote>', 'Trip')).toBe(false)
    expect(canFoldQuotes('<div>&nbsp;</div><hr><div id="divRplyFwdMsg">From: x</div><div>all of it</div>', 'TR: Voyage')).toBe(false)
  })
  it('has nothing to fold without a quote', () => {
    expect(canFoldQuotes('<p>Hello</p>', 'Hi')).toBe(false)
  })
  it('knows a forward by subject or by mark', () => {
    expect(isForwardedEmail('', 'FW: rates')).toBe(true)
    expect(isForwardedEmail('', 'Re: Fwd: rates')).toBe(false)
    expect(isForwardedEmail('<div>Begin forwarded message:</div>', 'rates')).toBe(true)
  })
  it('reads the text above the quote', () => {
    expect(textAboveQuote(gmailReply)).toBe('Thanks, confirmed.')
  })
})
