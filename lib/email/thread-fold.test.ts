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
