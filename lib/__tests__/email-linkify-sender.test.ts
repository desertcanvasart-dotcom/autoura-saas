import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'fs'
import { linkifyEmailHtml, splitLinks } from '@/lib/email/linkify'
import { renderEmailBody, renderEmailHtml } from '@/lib/email/render-body'
import { customerOf, customerOfThread, parseAddress } from '@/lib/email/customer-sender'
import { isOwnAddress } from '@/lib/email/own-address'
import { forwardedOriginal, quotedOriginal } from '@/lib/email/reply-rules'
import { emailHtmlToText } from '@/lib/email/polish-email'
import LinkedText from '@/components/inbox/LinkedText'

const LINK = 'target="_blank" rel="noopener noreferrer"'

describe('plain addresses in an email become links (as Gmail shows them)', () => {
  const lead = '<td>Email</td><td>anna@example.com</td><td>WhatsApp</td><td>+390000000000</td>' +
    '<td>Tour</td><td>Day tour — https://agency.example/day-tour</td>' +
    '<td>utm_source</td><td>chat.com</td><p>Request from agency-site.org</p>'
  const out = linkifyEmailHtml(lead)

  it('links the email, the phone, the page and the bare domains', () => {
    expect(out).toContain(`<a href="mailto:anna@example.com" ${LINK}>anna@example.com</a>`)
    expect(out).toContain('<a href="tel:+390000000000"')
    expect(out).toContain('<a href="https://agency.example/day-tour"')
    expect(out).toContain('<a href="https://chat.com"')
    expect(out).toContain(`<a href="https://agency-site.org" ${LINK}>agency-site.org</a>`)
  })

  it('leaves an existing link alone, and keeps a sentence\'s full stop outside the link', () => {
    expect(linkifyEmailHtml('<a href="https://x.com">see https://x.com</a>')).toBe('<a href="https://x.com">see https://x.com</a>')
    expect(linkifyEmailHtml('Visit https://a.org/page.')).toBe(`Visit <a href="https://a.org/page" ${LINK}>https://a.org/page</a>.`)
  })

  it('an address in angle brackets ends at the bracket', () => {
    expect(linkifyEmailHtml('Trip &lt;https://a.org/t?x=1&amp;y=2&gt; ok')).toContain('<a href="https://a.org/t?x=1&amp;y=2"')
    expect(linkifyEmailHtml('Anna &lt;anna@example.com&gt;')).toContain('&lt;<a href="mailto:anna@example.com"')
  })

  it('never links inside a style block or a tag attribute', () => {
    const html = '<style>.a{background:url(https://x.com/a.png)}</style><img alt="x.com > y.com">'
    expect(linkifyEmailHtml(html)).toBe(html)
  })

  it('a long run of letters does not stall the page', () => {
    const start = Date.now()
    linkifyEmailHtml('a'.repeat(200_000) + '-a'.repeat(50_000))
    expect(Date.now() - start).toBeLessThan(3000)
  })
})

describe('plain text (the All tab, every translation)', () => {
  const html = (text: string) => renderToStaticMarkup(createElement(LinkedText, { text }))
  it('links the address and keeps every character of the text', () => {
    const text = 'Email: anna@example.com\nTrip: <https://agency.example/trip?a=1&b=2>\nwww.agency.example, ok.'
    expect(splitLinks(text).map(p => p.text).join('')).toBe(text)
    expect(splitLinks(text).flatMap(p => p.href ?? [])).toEqual(['mailto:anna@example.com', 'https://agency.example/trip?a=1&b=2', 'https://www.agency.example'])
    expect(html(text)).toContain('href="mailto:anna@example.com"')
  })
  it('HTML in the text stays text, and only web, mail and phone links are made', () => {
    const out = html('<img src=x onerror=alert(1)> javascript:alert(1) data:text/html,x')
    expect(out).not.toContain('<img')
    expect(out).not.toContain('href')
  })
  it('the All tab and the translated view use it', () => {
    expect(readFileSync('app/inbox/_views/AllChannelsView.tsx', 'utf8')).toContain('<LinkedText text={msg.content} />')
    expect(readFileSync('components/inbox/TranslatableEmail.tsx', 'utf8')).toContain('<LinkedText text={result.translation} />')
  })
})

describe('a hostile body stays safe once shown', () => {
  // Parsed as a browser would: what matters is which elements come out.
  const live = async (html: string) => {
    const { JSDOM } = await import('jsdom')
    const doc = new JSDOM(html).window.document
    return [...doc.querySelectorAll('*')].filter(el =>
      el.tagName === 'SCRIPT' || [...el.attributes].some(a => /^on/i.test(a.name) || /^\s*(javascript|data|vbscript):/i.test(a.value)))
  }
  const bodies = [
    '<img src=x onerror="alert(1)">javascript:alert(1) evil.com"><script>alert(1)</script>',
    '<a href="javascript:alert(1)">x</a>',
    // An attribute that the link or list step could cut open.
    '<p title="> https://evil.com <img src=x onerror=alert(1)>">hi</p>',
    '<p title="<br>- x<br><img src=x onerror=alert(1)><br>">hi</p>',
  ]
  it.each(bodies)('%s', async body => {
    expect(await live(renderEmailBody(body))).toEqual([])
    expect(await live(renderEmailHtml(body))).toEqual([])
  })
  it('a list line with a link keeps the link whole', () => {
    expect(renderEmailBody('hello<br>- Page <a href="https://a.org/x">here</a><br>- Email: anna@example.com'))
      .toMatch(/<li>Page <a [^>]*href="https:\/\/a\.org\/x"[^>]*>here<\/a><\/li><li><strong>Email:<\/strong> <a [^>]*href="mailto:anna@example\.com"/)
    expect(renderEmailBody('- Page https://a.org/x')).toContain('href="https://a.org/x"')
  })
})

describe('who an email is really from', () => {
  const own = { mailboxes: ['hello@agency.example'], configured: ['desk@other-office.example'], people: ['sara.staff@gmail.com'] }
  const isOwn = (a: string) => isOwnAddress(own, a)
  const of = (e: Parameters<typeof customerOf>[0]) => customerOf(e, isOwn)
  const anna = { name: 'Anna Rossi', email: 'anna@example.com' }
  const CONCIERGE = 'Agency Concierge <concierge@agency.example>'
  const OFFICE = 'Agency <info@agency.example>'
  const form = '<h2>Itinerary request</h2><table><tr><td>Reference</td><td><strong>REF-1</strong></td></tr><tr><td>Email</td><td><strong>anna@example.com</strong></td></tr><tr><td>WhatsApp</td><td>(not given)</td></tr></table>'

  it('an ordinary email: From', () => {
    expect(of({ from: 'Anna Rossi <anna@example.com>' })).toEqual(anna)
    expect(of({ from: 'Anna Rossi <anna@example.com>', replyTo: 'anna@example.com' })).toEqual(anna)
    expect(of({ from: 'Anna Rossi <anna@example.com>', replyTo: OFFICE })).toEqual(anna)
  })

  it('a concierge email: the customer in Reply-To, else in the form\'s Email row', () => {
    expect(of({ from: CONCIERGE, to: OFFICE, replyTo: '"Anna Rossi" <anna@example.com>', body: form })).toEqual(anna)
    expect(of({ from: CONCIERGE, to: OFFICE, body: form })?.email).toBe('anna@example.com')
    expect(of({ from: CONCIERGE, to: OFFICE, replyTo: OFFICE, body: '<pre>Visitor email: anna@example.com\nLanguage: English</pre>' })?.email).toBe('anna@example.com')
  })

  describe('forwarded from one company mailbox to another', () => {
    const fwd = (body: string) => of({ from: OFFICE, to: 'hello@agency.example', body })
    it('Gmail', () => {
      expect(fwd('<div dir="ltr"><br><div class="gmail_quote"><div dir="ltr" class="gmail_attr">---------- Forwarded message ---------<br>From: <strong class="gmail_sendername" dir="auto">Anna Rossi</strong> <span dir="auto">&lt;<a href="mailto:anna@example.com">anna@example.com</a>&gt;</span><br>Date: Mon, 7 Dec 2026 at 10:14<br>Subject: Egypt in March<br>To:  &lt;<a href="mailto:info@agency.example">info@agency.example</a>&gt;<br></div><br><br>We are two.</div></div>')).toEqual(anna)
    })
    it('Autoura\'s own Forward', () => {
      expect(fwd(forwardedOriginal({ from: 'Anna Rossi <anna@example.com>', to: OFFICE, date: 'Mon', subject: 'Egypt', body: '<p>Hi</p>' }))).toEqual(anna)
    })
    it('Outlook and Apple Mail', () => {
      expect(fwd('<div id="divRplyFwdMsg"><b>From:</b> Anna Rossi [mailto:anna@example.com]<br><b>Sent:</b> Monday<br><b>To:</b> info@agency.example<br><b>Subject:</b> Egypt</div><p>Hi</p>')).toEqual(anna)
      expect(fwd('<div>Begin forwarded message:</div><div><b>From: </b>Anna Rossi &lt;anna@example.com&gt;</div><div><b>Subject: </b>Egypt</div><div><b>Date: </b>7 December</div><div><b>To: </b>info@agency.example</div><div>Hi</div>')).toEqual(anna)
    })
    it('in French', () => {
      expect(fwd('<p>---------- Forwarded message ---------<br>De : Anna Rossi &lt;anna@example.com&gt;<br>Date : lundi<br>Objet : Egypte<br>À : info@agency.example</p>')).toEqual(anna)
    })
    it('a forwarded concierge email: the form\'s Email row, not the concierge', () => {
      expect(fwd(forwardedOriginal({ from: CONCIERGE, to: OFFICE, date: 'Mon', subject: 'Website lead', body: form }))?.email).toBe('anna@example.com')
    })
    it('forwarded twice, and by a colleague on a public provider', () => {
      const once = forwardedOriginal({ from: 'Anna Rossi <anna@example.com>', to: OFFICE, date: 'Mon', subject: 'Egypt', body: '<p>Hi</p>' })
      expect(fwd(forwardedOriginal({ from: OFFICE, to: 'desk@other-office.example', date: 'Tue', subject: 'Fwd', body: once }))).toEqual(anna)
      expect(of({ from: 'Sara <sara.staff@gmail.com>', to: 'hello@agency.example', body: once })).toEqual(anna)
    })
    it('our own answer, forwarded: who it was sent to', () => {
      expect(fwd(forwardedOriginal({ from: OFFICE, to: 'Anna Rossi <anna@example.com>', date: 'Mon', subject: 'Re: Egypt', body: '<p>Dear Anna</p>' }))).toEqual(anna)
    })
  })

  it('an email we sent: the one person outside it went to, or the person quoted', () => {
    expect(of({ from: OFFICE, to: 'Anna Rossi <anna@example.com>, hello@agency.example' })).toEqual(anna)
    expect(of({ from: OFFICE, to: 'anna@example.com, ben@example.com' })).toBeNull()
    expect(of({ from: OFFICE, to: 'hello@agency.example', body: quotedOriginal({ from: 'Anna Rossi <anna@example.com>', date: '2026-12-07T10:14:00Z', body: 'Hi' }) })?.email).toBe('anna@example.com')
  })

  it('nobody named: empty, never the company or a no-reply address', () => {
    expect(of({ from: OFFICE, to: 'hello@agency.example', body: '<p>From: Cairo, 3 nights. Ask reservations@hotel.example. Email: info@agency.example</p>' })).toBeNull()
    expect(of({ from: 'Forms <no-reply@forms.example>', body: '<p>New entry</p>' })).toBeNull()
    expect(of({ from: 'Forms <no-reply@forms.example>', body: form })?.email).toBe('anna@example.com')
    expect(of({ from: '' })).toBeNull()
  })

  it('an email that names nobody: the first customer in its conversation', () => {
    const note = { from: OFFICE, to: 'hello@agency.example', body: '<p>Please price this.</p>' }
    expect(customerOfThread(note, [{ from: 'Anna Rossi <anna@example.com>' }, { from: 'ben@example.com' }, note], isOwn)).toEqual(anna)
    expect(customerOfThread(note, [note], isOwn)).toBeNull()
  })

  it('reads the first of several addresses, and refuses a non-address', () => {
    expect(parseAddress('"Smith, J" <j@example.com>, k@example.com')).toEqual({ name: 'Smith, J', email: 'j@example.com' })
    expect(parseAddress('not an address')).toBeNull()
  })

  it('a form\'s row reads as words, not run together', () => {
    expect(emailHtmlToText(form)).toContain('Email anna@example.com')
  })
})
