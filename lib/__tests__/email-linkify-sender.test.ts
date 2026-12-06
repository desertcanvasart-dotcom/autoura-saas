import { describe, it, expect } from 'vitest'
import { linkifyEmailHtml } from '@/lib/email/linkify'
import { customerSender, parseAddress } from '@/lib/email/customer-sender'
import { sanitizeEmailHtml } from '@/lib/sanitize-html'

describe('plain addresses in an email become links (as Gmail shows them)', () => {
  const lead = '<td>Email</td><td>cecconi05@gmail.com</td><td>WhatsApp</td><td>+393926248017</td>' +
    '<td>Tour</td><td>Abu Simbel — https://travel2egypt.org/abu-simbel-temples-day-tour-from-aswan</td>' +
    '<td>utm_source</td><td>chatgpt.com</td><p>Day-tour date request from travel2egypt.org</p>'
  const out = linkifyEmailHtml(lead)

  it('links the email, the phone, the page and the bare domains', () => {
    expect(out).toContain('<a href="mailto:cecconi05@gmail.com" target="_blank" rel="noopener noreferrer">cecconi05@gmail.com</a>')
    expect(out).toContain('<a href="tel:+393926248017"')
    expect(out).toContain('<a href="https://travel2egypt.org/abu-simbel-temples-day-tour-from-aswan"')
    expect(out).toContain('<a href="https://chatgpt.com"')
    expect(out).toContain('<a href="https://travel2egypt.org" target="_blank" rel="noopener noreferrer">travel2egypt.org</a>')
  })

  it('leaves an existing link alone, and keeps a sentence\'s full stop outside the link', () => {
    expect(linkifyEmailHtml('<a href="https://x.com">see https://x.com</a>')).toBe('<a href="https://x.com">see https://x.com</a>')
    expect(linkifyEmailHtml('Visit https://a.org/page.')).toBe('Visit <a href="https://a.org/page" target="_blank" rel="noopener noreferrer">https://a.org/page</a>.')
  })

  it('never links inside a style block or a tag attribute', () => {
    const html = '<style>.a{background:url(https://x.com/a.png)}</style><img alt="x.com">'
    expect(linkifyEmailHtml(html)).toBe(html)
  })

  it('a sanitized hostile body stays safe once linked', () => {
    const out = linkifyEmailHtml(sanitizeEmailHtml('<img src=x onerror="alert(1)">javascript:alert(1) evil.com"><script>alert(1)</script>'))
    expect(out).not.toMatch(/onerror|<script/i)
    expect(out).not.toContain('href="javascript')
  })
})

describe('who a website-form email is really from', () => {
  it('the customer in Reply-To, not the concierge in From', () => {
    expect(customerSender('Travel2Egypt Concierge <concierge@travel2egypt.org>', 'cecconi05@gmail.com'))
      .toEqual({ name: 'cecconi05@gmail.com', email: 'cecconi05@gmail.com' })
    expect(customerSender('Travel2Egypt Concierge <concierge@travel2egypt.org>', '"Anna Rossi" <anna@x.it>'))
      .toEqual({ name: 'Anna Rossi', email: 'anna@x.it' })
  })
  it('an ordinary email: From', () => {
    expect(customerSender('Anna Rossi <anna@x.it>', null)).toEqual({ name: 'Anna Rossi', email: 'anna@x.it' })
    expect(customerSender('Anna Rossi <anna@x.it>', 'anna@x.it')).toEqual({ name: 'Anna Rossi', email: 'anna@x.it' })
  })
  it('reads the first of several addresses, and refuses a non-address', () => {
    expect(parseAddress('"Smith, J" <j@x.com>, k@y.com')).toEqual({ name: 'Smith, J', email: 'j@x.com' })
    expect(parseAddress('not an address')).toBeNull()
  })
})
