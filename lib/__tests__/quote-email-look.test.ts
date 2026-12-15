// The quote email was blue for every company, with two buttons for one page
// and a box wider than the email; its button opened a page in the company's
// own look. Both now read the same look (lib/customer-page/email-look).
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { render } from '@react-email/render'
import B2CQuoteEmail from '@/components/emails/B2CQuoteEmail'
import { emailLook, emailPhoto } from '@/lib/customer-page/email-look'
import { resolveCustomerLook } from '@/lib/customer-page/look'

const look = (page: object, o = {}) => emailLook(resolveCustomerLook({ tenant: { company_name: 'Atlas Trails', customer_page: page } }), o)
const html = (l: ReturnType<typeof look>) => render(createElement(B2CQuoteEmail, {
  clientName: 'Ada', quoteNumber: 'Q-1', tripName: 'Atlas', startDate: null, duration: 5, numTravelers: 2,
  pricePerPerson: 1000, totalPrice: 2000, currency: 'EUR', viewQuoteUrl: 'https://x.test/q/a', look: l, company: { name: 'Atlas Trails' },
}))

describe('the quote email wears the company look', () => {
  it('its colours, corners and licence line, and one button', async () => {
    const out = await html(look({ palette: { primary: '#14243b', surface: '#faf6ec' }, corners: 'square', footerNote: 'Licence no. 1' }))
    expect(out).toContain('#14243b')
    expect(out).toContain('#faf6ec')
    expect(out).toContain('Licence no. 1')
    expect(out).not.toContain('#3b82f6')
    expect(out.match(/href="https:\/\/x\.test\/q\/a"/g)).toHaveLength(1)
  })

  it('never an SVG logo, which Gmail does not show: the uploaded one instead', () => {
    const svg = { logoUrl: 'https://a.test/logo.svg?v=2' }
    expect(look(svg, { uploadedLogo: 'https://a.test/logo.png' }).logoUrl).toBe('https://a.test/logo.png')
    expect(look(svg).logoUrl).toBeNull()
    expect(look({ logoUrl: 'https://a.test/own.png' }, { uploadedLogo: 'https://a.test/logo.png' }).logoUrl).toBe('https://a.test/own.png')
  })

  it('a photo only when it can arrive cut to size; the trip’s own first', () => {
    const photo = (n: string) => `https://cdn.sanity.io/images/p/d/${n}-3000x4000.jpg?w=1400`
    expect(emailPhoto(photo('a'))).toMatch(/a-3000x4000\.jpg\?w=1200&h=640&fit=crop/)
    for (const bad of ['https://a.test/tall.jpg', 'http://cdn.sanity.io/x.jpg', 'nonsense', null]) expect(emailPhoto(bad)).toBeNull()
    expect(look({ heroImageUrl: photo('company') }, { tripPhotos: [null, photo('trip')] }).photoUrl).toContain('trip')
    expect(look({ heroImageUrl: photo('company') }).photoUrl).toContain('company')
  })
})
