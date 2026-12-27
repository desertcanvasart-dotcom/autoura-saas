import { describe, expect, it } from 'vitest'
import { render } from '@react-email/render'
import { createElement } from 'react'
import { sourceHash } from '@/lib/customer-language/source-hash'
import { CUSTOMER_LANGUAGES } from '@/lib/customer-language/languages'
import { MESSAGE_WORDS, MESSAGE_WORDS_EN } from '@/lib/customer-language/message-words'
import { quoteMessageLanguage } from '@/lib/customer-language/quote-message'
import { followUpOrder } from '@/lib/whatsapp-templates'
import B2CQuoteEmail from '@/components/emails/B2CQuoteEmail'

// The quote's email and WhatsApp text in the customer's language
// (docs/plans/CUSTOMER-LANGUAGE.md, stage B part 2).

function db(approved: string[]) {
  const data = approved.map(source => ({ source_hash: sourceHash(source), text: `ES:${source}`, status: 'approved', problem: null }))
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq']) q[m] = () => q
  q.in = async () => ({ data, error: null })
  return { from: () => q } as never
}

describe('the message wording', () => {
  it('every language has every line, with the same blanks', () => {
    const keys = Object.keys(MESSAGE_WORDS_EN).sort()
    const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const code of CUSTOMER_LANGUAGES) {
      expect(Object.keys(MESSAGE_WORDS[code]).sort(), code).toEqual(keys)
      for (const k of keys as Array<keyof typeof MESSAGE_WORDS_EN>) {
        expect(MESSAGE_WORDS[code][k].trim(), `${code}.${k}`).not.toBe('')
        expect(blanks(MESSAGE_WORDS[code][k]), `${code}.${k}`).toBe(blanks(MESSAGE_WORDS_EN[k]))
      }
    }
  })
})

describe('which language the message goes out in', () => {
  const quote = (language: string) => ({ customer_language: language })
  const uses = ['Cairo and the Pyramids', 'Standard', '2 adults']

  it('English for a quote in English', async () => {
    expect((await quoteMessageLanguage(db(uses), 't', quote('en'), uses)).language).toBe('en')
  })

  it('the language once every piece it shows is approved; English, all of it, otherwise', async () => {
    expect((await quoteMessageLanguage(db(uses.slice(1)), 't', quote('es'), uses)).language).toBe('en')
    const es = await quoteMessageLanguage(db(uses), 't', quote('es'), uses)
    expect(es.language).toBe('es')
    expect(es.tx('Cairo and the Pyramids')).toBe('ES:Cairo and the Pyramids')
    expect(es.w.subject).toBe('Su presupuesto de viaje - {number}')
    expect(es.locale).toBe('es-ES')
  })

  it('no letters (a bare number or nothing) needs no translation', async () => {
    expect((await quoteMessageLanguage(db([]), 't', quote('es'), [null, '', '1200'])).language).toBe('es')
  })
})

describe('the quote email', () => {
  const props = {
    clientName: 'Ana', quoteNumber: 'Q-1', tripName: 'Cairo', startDate: '2027-03-02', duration: 2,
    numTravelers: 2, pricePerPerson: 600, totalPrice: 1200, currency: 'USD', validUntil: '2027-01-31', viewQuoteUrl: 'https://x.test/q/a',
  }

  it('reads as before in English', async () => {
    const html = await render(createElement(B2CQuoteEmail, props))
    for (const s of ['Your Travel Quote is Ready!', 'Quote Number', 'Total Price', 'This quote is valid until January 31, 2027', 'View your quote', 'Tuesday, March 2, 2027'])
      expect(html).toContain(s)
  })

  it('reads in the customer\'s language, dates and money too', async () => {
    const html = await render(createElement(B2CQuoteEmail, { ...props, w: MESSAGE_WORDS.es, locale: 'es-ES', money: (v: unknown, c: unknown) => `${v} ${c}` }))
    for (const s of ['¡Su presupuesto de viaje está listo!', 'Estimado/a Ana:', 'Precio total', 'Este presupuesto es válido hasta el 31 de enero de 2027', 'Ver su presupuesto', '1200 USD', '2 días'])
      expect(html).toContain(s)
    expect(html).not.toContain('Total Price')
  })
})

describe('WhatsApp follow-ups', () => {
  it('offer the customer\'s language first', () => {
    expect(followUpOrder('ja').slice(0, 3)).toEqual(['ja', 'en', 'es'])
    expect(followUpOrder(null).slice(0, 2)).toEqual(['en', 'es'])
    expect(followUpOrder('fr').slice(0, 2)).toEqual(['fr', 'en'])
  })
})
