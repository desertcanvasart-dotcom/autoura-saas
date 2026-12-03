import { describe, it, expect } from 'vitest'
import { replyHasOwnText } from './empty-reply'

const sig = '<p><strong>Rabab Saber</strong> Travel to Egypt · Operation Team Capital Travel Service <a href="https://travel2egypt.org">travel2egypt.org</a></p>'
const quote = '<p></p><p>On 12/1/2026, 3:42:42 PM, Rabab Saber &lt;hello@travel2egypt.org&gt; wrote:</p><blockquote><p>Dear Mr. Mohamed,</p></blockquote><p></p>'

describe('replyHasOwnText', () => {
  it('the sent test email: blank line, signature, quote — nothing typed', () => {
    expect(replyHasOwnText(`<p></p><p></p>${sig}${quote}`, [sig])).toBe(false)
  })
  it('a typed line above the signature counts', () => {
    expect(replyHasOwnText(`<p>Dear Mohamed, thank you.</p><p></p>${sig}${quote}`, [sig])).toBe(true)
  })
  it('a Copilot draft put in the message counts', () => {
    expect(replyHasOwnText(`<p>Dear Mr. Mohamed,</p><p>Thank you for confirming the deposit.</p>${quote}`, [sig])).toBe(true)
  })
  it('only the quote, no signature set up', () => {
    expect(replyHasOwnText(`<p></p>${quote}`)).toBe(false)
  })
})
