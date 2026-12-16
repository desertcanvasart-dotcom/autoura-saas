// Quotes went out as the platform's, not the agency's: the emails said
// "AUTOURA" and "Egypt", listed hello@getautoura.net and +20 10 8091 6066,
// and came from the platform's address with no reply-to the agency. The
// WhatsApp quote reused a PDF link that expired after a week (or showed the
// old prices after a re-price), promised a fixed list of inclusions, and
// neither send checked for services with no price. A B2B quote could name
// another tenant's partner, and was then emailed to them.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from '@react-email/render'
import { createElement } from 'react'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const h = vi.hoisted(() => ({
  quote: null as Row | null,
  tenant: null as Row | null,
  itinerary: null as Row | null,
  partner: null as Row | null,
  services: [] as Row[],
  emails: [] as Row[],
  whatsapp: [] as Row[],
  uploads: [] as string[],
  links: [] as Row[],
  updates: [] as { table: string; data: Row }[],
}))

function chain(table: string) {
  let mode: 'select' | 'update' = 'select'
  let payload: Row = {}
  const rows = (): unknown => {
    if (table === 'b2c_quotes' || table === 'b2b_quotes') return h.quote
    if (table === 'tenants') return h.tenant
    if (table === 'itineraries') return h.itinerary
    if (table === 'b2b_partners') return h.partner
    if (table === 'itinerary_days') return [{ id: 'd1' }]
    if (table === 'itinerary_services') return h.services
    return null
  }
  const done = () => {
    if (mode === 'update') { h.updates.push({ table, data: payload }); return { data: null, error: null } }
    return { data: rows(), error: null }
  }
  const b: Row = {
    select: () => b, eq: () => b, in: () => b, order: () => b, not: () => b, limit: async () => ({ data: [rows()].filter(Boolean), error: null }),
    update: (d: Row) => { mode = 'update'; payload = d; return b },
    single: async () => done(), maybeSingle: async () => done(),
    then: (r: (v: unknown) => void) => r(done()),
  }
  return b
}
const db = { from: (t: string) => chain(t) }

vi.mock('@/lib/supabase-server', () => ({
  requireAuth: async () => ({ error: null, status: 200, supabase: db, user: { id: 'u1' }, tenant_id: 't1', role: 'owner' }),
  createAdminClient: () => db,
}))
vi.mock('@/lib/document-identity', () => ({ loadDocumentIdentity: async () => ({ name: 'Atlas Trails' }) }))
vi.mock('@/lib/sender-tenant', () => ({ loadSenderTenant: async () => h.tenant }))
vi.mock('@react-pdf/renderer', async (orig) => ({ ...(await orig<object>()), renderToBuffer: async () => Buffer.from('%PDF-') }))
vi.mock('resend', () => ({ Resend: class { emails = { send: async (m: Row) => { h.emails.push(m); return { data: { id: 'e1' }, error: null } } } } }))
// A quote set to Spanish with everything approved (lib/customer-language); English quotes never ask.
vi.mock('@/lib/customer-language/send-gate', () => ({ languageGate: async () => null }))
vi.mock('@/lib/customer-language/translations', async (orig) => ({
  ...(await orig<object>()),
  approvedTranslator: async () => ({ ready: true, tx: (s: string | null | undefined) => `ES:${(s ?? '').trim()}` }),
}))
vi.mock('@/lib/whatsapp', () => ({ sendWhatsAppMessage: async (m: Row) => { h.whatsapp.push(m); return { success: true, messageId: 'wa' } } }))
vi.mock('@/lib/storage/shareable-pdf', () => ({
  uploadShareablePdf: async (_db: unknown, o: { fileName: string }) => { h.uploads.push(o.fileName); return { ok: true, url: `https://signed/${o.fileName}`, path: o.fileName } },
}))
vi.mock('@/lib/quotes/quote-link', async (orig) => ({
  ...(await orig<object>()),
  ensureQuoteLink: async (_db: unknown, o: Row) => { h.links.push(o); return { ok: true, link: { token: 'tok' } } },
}))
vi.mock('@/lib/pricing/itinerary-completeness', () => ({
  loadItineraryCompleteness: async () => ({ ok: true, completeness: { complete: true, gaps: [] } }),
}))

import B2CQuoteEmail from '@/components/emails/B2CQuoteEmail'
import B2BQuoteEmail from '@/components/emails/B2BQuoteEmail'
import { POST as sendEmail } from '@/app/api/quotes/[type]/[id]/send/route'
import { POST as sendWhatsApp } from '@/app/api/quotes/[type]/[id]/send-whatsapp/route'
import { POST as sendItineraryQuote } from '@/app/api/whatsapp/send-quote/route'
import { POST as emailItinerary } from '@/app/api/send-email/route'
import { POST as messagePreview } from '@/app/api/quotes/[type]/[id]/message-preview/route'
import { partnerInTenant } from '@/lib/quotes/partner-in-tenant'

process.env.RESEND_API_KEY = 'test'
process.env.RESEND_FROM_EMAIL = 'quotes@platform.example'

const PLATFORM = /AUTOURA|Autoura|getautoura|\+20 10 8091 6066|Egypt|🐪|🇪🇬/
const ctx = (type: string) => ({ params: Promise.resolve({ type, id: 'q1' }) })
const post = (body: Row = {}) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) }) as never

const b2cQuote = (over: Row = {}) => ({
  id: 'q1', quote_number: 'Q-1', tier: 'standard', currency: 'EUR', num_travelers: 2,
  selling_price: 3000, price_per_person: 1500, valid_until: null, client_notes: null, status: 'draft',
  pdf_url: 'https://old/expired.pdf', services_snapshot: [{ name: 'Hotel', total_cost: 900, client_price: 1000 }],
  clients: { full_name: 'Jamie', email: 'jamie@example.com', phone: '+212600000000' },
  itineraries: { itinerary_code: 'IT-1', trip_name: null, start_date: null, end_date: null, total_days: 6 },
  ...over,
})

beforeEach(() => {
  h.emails.length = 0; h.whatsapp.length = 0; h.uploads.length = 0; h.links.length = 0; h.updates.length = 0
  h.tenant = {
    company_name: 'Atlas Trails', tagline: 'Morocco, slowly', contact_email: 'hi@atlas.example',
    company_phone: '+212 5 22', company_website: 'atlas.example',
    email_domain: null, email_from_local: 'quotes', email_domain_status: null,
  }
  h.quote = b2cQuote()
})

describe('the quote emails', () => {
  const company = { name: 'Atlas Trails', email: 'hi@atlas.example', phone: '+212 5 22' }

  it('carry the agency’s name and contacts, never the platform’s', async () => {
    const b2c = await render(createElement(B2CQuoteEmail, {
      clientName: 'Jamie', quoteNumber: 'Q-1', tripName: 'Atlas', startDate: null, duration: 6, numTravelers: 2,
      pricePerPerson: 1500, totalPrice: 3000, currency: 'EUR', viewQuoteUrl: 'https://x', company,
    }))
    const b2b = await render(createElement(B2BQuoteEmail, {
      partnerName: 'P', quoteNumber: 'Q-2', tripName: 'Atlas', startDate: null, duration: 6, tier: 'standard',
      tourLeaderIncluded: false, pricingTable: { 2: { pp: 1500, total: 3000 } }, currency: 'EUR', viewQuoteUrl: 'https://x', company,
    }))
    for (const html of [b2c, b2b]) {
      expect(html).toContain('Atlas Trails')
      expect(html).toContain('hi@atlas.example')
      expect(html).not.toMatch(PLATFORM)
      expect(html).not.toMatch(/1970|Invalid Date/)
    }
  })
})

describe('POST /api/quotes/[type]/[id]/send', () => {
  it('sends as the agency, with replies to the agency, and no Egypt subject', async () => {
    expect((await sendEmail(post(), ctx('b2c'))).status).toBe(200)
    const mail = h.emails[0]
    expect(mail.from).toBe('Atlas Trails <quotes@platform.example>')
    expect(mail.replyTo).toBe('hi@atlas.example')
    expect(mail.subject).toBe('Your Travel Quote - Q-1')
    expect(mail.html).not.toMatch(PLATFORM)
  })

  it('a partner gets a "Partner rate sheet", with the PDF, by email and WhatsApp', async () => {
    h.quote = {
      id: 'q1', quote_number: 'B-1', tier: 'standard', currency: 'EUR', status: 'draft', tour_leader_included: false,
      pricing_table: { 2: { pp: 1500, total: 3000 } }, services_snapshot: [{ name: 'Hotel', total_cost: 900, client_price: 1000 }],
      b2b_partners: { company_name: 'Blue Harbour', contact_name: 'Robin', email: 'robin@example.com', phone: '+212600000001' },
      itineraries: { trip_name: 'Atlas', start_date: null, total_days: 6 },
    }
    const res = await sendEmail(post(), ctx('b2b'))
    expect(res.status, JSON.stringify(await res.json())).toBe(200)
    expect(h.emails[0].subject).toBe('Partner rate sheet - B-1 - Atlas')
    expect(h.emails[0].attachments[0].filename).toBe('B-1.pdf')
    expect(h.emails[0].html).toContain('attached as a PDF')
    expect((await sendWhatsApp(post(), ctx('b2b'))).status).toBe(200)
    expect(h.whatsapp[0].body).toContain('Atlas Trails - Partner rate sheet')
    expect(h.whatsapp[0].body).not.toContain('B2B')
    expect(h.whatsapp[0].mediaUrl).toBeTruthy()
  })

  it('refuses a quote with unpriced services unless the operator confirms', async () => {
    h.quote = b2cQuote({ services_snapshot: [{ service_name: 'Felucca', day_number: 2, unpriced: true }] })
    const refused = await sendEmail(post(), ctx('b2c'))
    expect(refused.status).toBe(422)
    expect((await refused.json()).gaps).toHaveLength(1)
    expect(h.emails).toHaveLength(0)
    expect((await sendEmail(post({ allow_incomplete: true }), ctx('b2c'))).status).toBe(200)
    expect(h.emails).toHaveLength(1)
  })
})

describe('POST /api/quotes/[type]/[id]/send-whatsapp', () => {
  it('attaches a fresh PDF every time, never the stored link', async () => {
    await sendWhatsApp(post(), ctx('b2c'))
    await sendWhatsApp(post(), ctx('b2c'))
    expect(h.whatsapp.map(m => m.mediaUrl)).not.toContain('https://old/expired.pdf')
    expect(h.uploads).toHaveLength(2)
    expect(new Set(h.uploads).size).toBe(2)
  })

  it('speaks for the agency and promises nothing the quote does not', async () => {
    await sendWhatsApp(post(), ctx('b2c'))
    const body = h.whatsapp[0].body as string
    expect(body).toContain('Atlas Trails')
    expect(body).toContain('hi@atlas.example')
    expect(body).not.toMatch(PLATFORM)
    expect(body).not.toContain('All entrance fees')
    expect(body).not.toMatch(/Dates:/) // no dates yet: no line, never today's
  })

  it('goes out in the customer\'s language once its translation is approved', async () => {
    h.quote = b2cQuote({ customer_language: 'es', valid_until: '2027-01-31', itineraries: { itinerary_code: 'IT-1', trip_name: 'Cairo', start_date: '2027-03-02', end_date: '2027-03-03', total_days: 2 } })
    await sendWhatsApp(post(), ctx('b2c'))
    const body = h.whatsapp[0].body as string
    expect(body).toContain('Estimado/a Jamie:')
    expect(body).toContain('*Viaje:* ES:Cairo')
    expect(body).toContain('2 de marzo de 2027')
    expect(body).toContain('PRECIO TOTAL')
    expect(body).toContain('31 de enero de 2027')
    expect(body).toContain('El equipo de Atlas Trails')
    expect(body).not.toMatch(/Dear|TOTAL PRICE|Best regards/)
  })

  it('the email too, subject included', async () => {
    h.quote = b2cQuote({ customer_language: 'es', itineraries: { itinerary_code: 'IT-1', trip_name: 'Cairo', start_date: null, end_date: null, total_days: 2 } })
    await sendEmail(post(), ctx('b2c'))
    expect(h.emails[0].subject).toBe('Su presupuesto de viaje - Q-1')
    expect(h.emails[0].html).toContain('ES:Cairo')
    expect(h.emails[0].html).toContain('Precio total')
  })

  it('refuses unpriced services unless confirmed', async () => {
    h.quote = b2cQuote({ services_snapshot: [{ service_name: 'Felucca', day_number: 2, unpriced: true }] })
    expect((await sendWhatsApp(post(), ctx('b2c'))).status).toBe(422)
    expect(h.whatsapp).toHaveLength(0)
  })
})

describe('the sender edits the message (docs/plans/CUSTOMER-LANGUAGE.md §2)', () => {
  it('the preview is the standard text, in the language, with {link} where the link goes', async () => {
    h.quote = b2cQuote({ customer_language: 'es', itineraries: { itinerary_code: 'IT-1', trip_name: 'Cairo', start_date: null, end_date: null, total_days: 2 } })
    const res = await messagePreview(post({ channel: 'whatsapp', parts: 'page' }), ctx('b2c'))
    const p = await res.json()
    expect(p.languageName).toBe('Spanish')
    expect(p.text).toContain('Estimado/a Jamie:')
    expect(p.text).toContain('{link}')
    expect(h.links).toHaveLength(0) // no link made for a preview
    await sendWhatsApp(post({ parts: 'page' }), ctx('b2c'))
    const sent = h.whatsapp[0].body as string
    const url = sent.match(/https?:\/\/\S+\/q\/tok/)?.[0]
    expect(url).toBeTruthy()
    expect(p.text.split('{link}').join(url)).toBe(sent) // unedited = exactly what goes
  })

  it('the email preview: subject and opening', async () => {
    const p = await (await messagePreview(post({ channel: 'email', parts: 'both' }), ctx('b2c'))).json()
    expect(p.subject).toBe('Your Travel Quote - Q-1')
    expect(p.opening).toMatch(/^Dear Jamie,\n\nThank you for your interest/)
  })

  it('an edited WhatsApp text goes as written, the link where the sender put it', async () => {
    await sendWhatsApp(post({ parts: 'page', text: 'Hola Jamie, here it is: {link}\nSee you soon' }), ctx('b2c'))
    expect(h.whatsapp[0].body).toMatch(/^Hola Jamie, here it is: \S+\/q\/tok\nSee you soon$/)
  })

  it('a link the sender deleted is added at the end, never lost', async () => {
    await sendWhatsApp(post({ parts: 'page', text: 'Hola Jamie' }), ctx('b2c'))
    expect(h.whatsapp[0].body).toMatch(/^Hola Jamie\n\n\S+\/q\/tok$/)
  })

  it('an edited email subject and opening replace the standard ones; the prices stay', async () => {
    await sendEmail(post({ parts: 'pdf', subject: 'Your Cairo trip', opening: 'Hi Jamie!\n\nAs promised on the phone.' }), ctx('b2c'))
    const mail = h.emails[0]
    expect(mail.subject).toBe('Your Cairo trip')
    expect(mail.html).toContain('Hi Jamie!')
    expect(mail.html).toContain('As promised on the phone.')
    expect(mail.html).not.toContain('Thank you for your interest')
    expect(mail.html).toMatch(/3[,.]?000/)
  })

  it('refuses wording that is too long, or a subject on two lines, and sends nothing', async () => {
    expect((await sendWhatsApp(post({ text: 'x'.repeat(4001) }), ctx('b2c'))).status).toBe(400)
    expect((await sendEmail(post({ subject: 'a\nb' }), ctx('b2c'))).status).toBe(400)
    expect(h.whatsapp).toHaveLength(0)
    expect(h.emails).toHaveLength(0)
  })
})

describe('POST /api/whatsapp/send-quote (itinerary)', () => {
  const itinerary = (status: string) => ({
    id: 'it-1', status, client_name: 'Jamie', client_phone: '+212600000000', trip_name: 'Atlas', currency: 'EUR',
    total_cost: 0, margin_percent: 25, start_date: '2026-11-01', end_date: '2026-11-07', num_adults: 2, num_children: 0,
  })

  it('a trip with a quote sends that quote: its page link, at its price, to the trip’s client', async () => {
    h.itinerary = { ...itinerary('draft'), client_name: 'Robin' }
    h.services = [{ total_cost: 2000, client_price: 2400 }]
    h.quote = b2cQuote({ clients: null }) // a quote with no client of its own still goes
    const res = await sendItineraryQuote(post({ itineraryId: 'it-1' }))
    expect(res.status).toBe(200)
    expect((await res.json()).message).toContain('3,000.00')
    expect(h.whatsapp).toHaveLength(1)
    expect(h.whatsapp[0]).toMatchObject({ to: '+212600000000', chat: 'save' })
    expect(h.whatsapp[0].body).toContain('Dear Robin')
    expect(h.whatsapp[0].body).toMatch(/https?:\/\/\S+\/q\/tok/)
    expect(h.whatsapp[0].body).toContain('3,000.00')
    expect(h.whatsapp[0].body).not.toContain('2,400.00')
    // The link Share copied a minute ago keeps working.
    expect(h.links).toEqual([expect.objectContaining({ quoteId: 'q1', fresh: false })])
    expect(h.updates.some(u => u.table === 'itineraries' && u.data.status === 'sent')).toBe(true)
  })

  it('without a quote, goes to the trip’s client at the total the page shows, as the agency', async () => {
    h.quote = null
    h.itinerary = itinerary('draft')
    h.services = [{ total_cost: 2000, client_price: 2400 }]
    expect((await sendItineraryQuote(post({ itineraryId: 'it-1', clientPhone: '+19999999999' }))).status).toBe(200)
    expect(h.whatsapp[0].to).toBe('+212600000000')
    expect(h.whatsapp[0].body).toContain('2,400.00')
    expect(h.whatsapp[0].body).not.toMatch(PLATFORM)
    expect(h.updates.some(u => u.table === 'itineraries' && u.data.status === 'sent')).toBe(true)
  })

  it('never moves a confirmed trip back to "sent"', async () => {
    h.itinerary = itinerary('confirmed')
    h.quote = null
    h.services = [{ total_cost: 2000, client_price: 2400 }]
    await sendItineraryQuote(post({ itineraryId: 'it-1' }))
    expect(h.updates.some(u => u.table === 'itineraries')).toBe(false)
  })
})

describe('POST /api/send-email (itinerary)', () => {
  const tripPdf = Buffer.from('%PDF-trip').toString('base64')
  const body = { itineraryId: 'it-1', clientName: 'Robin', clientEmail: 'robin@example.com', pdfBase64: tripPdf }
  beforeEach(() => {
    h.itinerary = { id: 'it-1', itinerary_code: 'IT-1', status: 'draft', client_name: 'Robin', trip_name: 'Atlas', currency: 'EUR', total_cost: 0, margin_percent: 25, sale: null }
    h.services = [{ total_cost: 2500, client_price: 3000 }]
    h.quote = b2cQuote({ clients: null })
  })

  it('carries the quote page link and the trip PDF, and copies the agency', async () => {
    const res = await emailItinerary(post(body))
    expect(res.status).toBe(200)
    expect((await res.json()).message).toContain('page link')
    expect(h.emails).toHaveLength(1)
    expect(h.emails[0]).toMatchObject({ to: 'robin@example.com', bcc: 'hi@atlas.example', replyTo: 'hi@atlas.example' })
    expect(h.emails[0].html).toMatch(/href="https?:\/\/[^"]+\/q\/tok"/)
    expect(h.emails[0].html).toContain('Robin')
    expect(h.emails[0].attachments).toHaveLength(1)
    expect(h.emails[0].attachments[0].filename).toBe('IT-1_Robin.pdf')
    expect(String(h.emails[0].attachments[0].content)).toBe('%PDF-trip')
    // The link Share copied a minute ago keeps working.
    expect(h.links).toEqual([expect.objectContaining({ quoteId: 'q1', fresh: false })])
  })

  it('a trip PDF at another price, or beside a message in another language, gives way to the quote’s own', async () => {
    h.services = [{ total_cost: 2000, client_price: 2400 }]
    expect((await emailItinerary(post(body))).status).toBe(200)
    expect(h.emails[0].html).toContain('3,000.00')
    expect(h.emails[0].attachments[0].filename).toBe('Q-1.pdf')
    h.services = [{ total_cost: 2500, client_price: 3000 }]
    h.quote = b2cQuote({ clients: null, customer_language: 'es' })
    await emailItinerary(post(body))
    expect(h.emails[1].attachments[0].filename).toBe('Q-1.pdf')
  })

  it('a quote that cannot go out is refused, and nothing is sent', async () => {
    h.quote = b2cQuote({ clients: null, selling_price: 0 })
    const res = await emailItinerary(post(body))
    expect(res.status).toBe(422)
    expect(h.emails).toHaveLength(0)
  })
})

describe('B2B partners', () => {
  it('must be the tenant’s own', async () => {
    h.partner = null
    expect(await partnerInTenant(db, 'their-partner', 't1')).toMatchObject({ ok: false, status: 404 })
    h.partner = { id: 'p1', default_margin_percent: 0 }
    expect(await partnerInTenant(db, 'p1', 't1')).toEqual({ ok: true, partner: { id: 'p1', default_margin_percent: 0 } })
    expect(await partnerInTenant(db, null, 't1')).toEqual({ ok: true, partner: null })
  })

  it('are checked before a quote is created, and a 0% margin counts', () => {
    for (const f of ['app/api/b2b/quote-from-itinerary/route.ts'] /* app/api/quotes/b2b has no POST since quote prices moved to the server */) {
      expect(readFileSync(join(process.cwd(), f), 'utf8')).toContain('partnerInTenant(supabase, partner_id')
    }
    expect(readFileSync(join(process.cwd(), 'app/api/b2b/quote-from-itinerary/route.ts'), 'utf8')).toContain('partnerDefault: partnerCheck.partner?.default_margin_percent')
  })
})
