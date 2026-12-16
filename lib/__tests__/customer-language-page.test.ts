import { describe, expect, it } from 'vitest'
import { CUSTOMER_LANGUAGES } from '@/lib/customer-language/languages'
import { PAGE_WORDS } from '@/lib/customer-language/page-words'
import { moneyIn } from '@/lib/customer-language/money'
import { pageSources, quotePageText, type PageText } from '@/lib/customer-language/page-text'
import { quotePageLanguage } from '@/lib/customer-language/quote-page'
import { sourceHash } from '@/lib/customer-language/source-hash'
import type { QuotePageData } from '@/lib/quotes/quote-page-data'

// docs/plans/CUSTOMER-LANGUAGE.md, stage A part 2: the quote web page.

describe('the page\'s fixed wording', () => {
  it('every language has every label, with the same blanks', () => {
    const keys = Object.keys(PAGE_WORDS.en).sort()
    const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const code of CUSTOMER_LANGUAGES) {
      expect(Object.keys(PAGE_WORDS[code]).sort(), code).toEqual(keys)
      for (const k of keys as Array<keyof typeof PAGE_WORDS.en>) {
        expect(PAGE_WORDS[code][k].trim(), `${code}.${k}`).not.toBe('')
        expect(blanks(PAGE_WORDS[code][k]), `${code}.${k}`).toBe(blanks(PAGE_WORDS.en[k]))
      }
    }
  })
})

describe('prices as the language writes them', () => {
  it('English as before; Spanish, French, German, Japanese their own way', () => {
    expect(moneyIn('en')(1200, 'EUR')).toMatch(/^\p{Sc}1,200\.00$/u)
    expect(moneyIn('es')(1200, 'EUR').replace(/\s/g, ' ')).toMatch(/^1200,00 \p{Sc}$/u)
    expect(moneyIn('de')(1200, 'EUR').replace(/\s/g, ' ')).toMatch(/^1\.200,00 \p{Sc}$/u)
    expect(moneyIn('fr')(1200, 'EUR').replace(/\s/g, ' ')).toMatch(/^1 200,00 \p{Sc}$/u)
    expect(moneyIn('ja')(1200, 'USD')).toMatch(/1,200\.00/)
    expect(moneyIn('ja')(150000, 'JPY')).toMatch(/150,000$/)
  })
})

const text: PageText = {
  tripName: 'Classic Egypt', cities: ['Cairo', 'Luxor'], welcome: { heading: 'Welcome, Ana.', paragraphs: ['For you we have planned four days.'] },
  glance: [{ label: 'Duration', value: '4', note: 'days' }, { label: 'Language', value: 'JA', note: 'Japanese-speaking guides' }],
  chapters: [{ numeral: 'I', title: 'Cairo', firstDay: 1, lastDay: 2, summary: 'The pyramids.' }],
  days: [{ dayNumber: 1, date: null, title: 'Arrival', subtitle: 'Cairo', facts: ['Guide'], description: null, paragraphs: ['We meet you.'],
    timeline: [{ label: 'Arrival', heading: 'Arrival in Cairo', text: null }], photos: [{ url: 'https://x/y.jpg', name: 'Giza' }] }],
  included: [{ heading: 'Hotels', text: '3 nights as set out day by day.' }], notIncluded: [{ heading: 'Tips', text: null }],
  party: null, guideLanguage: 'Japanese', priceRows: [], saleName: null, clientNotes: null, versionLabels: [], totalDays: 4,
}

describe('what the page prints is what the sender approves', () => {
  it('each sentence once; nothing to translate in "4" or "JA"', () => {
    const s = pageSources(text)
    expect(s).toContain('Classic Egypt')
    expect(s).toContain('Arrival in Cairo')
    expect(s).toContain('Giza')
    expect(s).toContain('3 nights as set out day by day.')
    expect(s).not.toContain('4')
    expect(s).not.toContain('JA')
    expect(s.filter(x => x === 'Arrival')).toHaveLength(1)
  })
})

function db(approved: string[]) {
  const data = approved.map(source => ({ source_hash: sourceHash(source), text: `ES:${source}`, status: 'approved', problem: null }))
  const q: Record<string, unknown> = {}
  for (const m of ['select', 'eq']) q[m] = () => q
  q.in = async () => ({ data, error: null })
  return { from: () => q } as never
}

const data = (language: string) => ({
  customerLanguage: language, link: { tenant_id: 't' },
  quote: { tripName: 'Classic Egypt', totalDays: 1, numTravelers: 2, firstName: null, tier: null, party: null, priceRows: null, sale: null, clientNotes: null, included: [] },
  days: [], services: [], writing: null, inclusions: [], exclusions: [], standard: { included: [], notIncluded: [] }, ownHotels: [], guideNote: null, nightsNote: null, leftOut: [],
  language: null, sitePhotos: {}, versions: { options: [] },
}) as unknown as QuotePageData

describe('which language the page shows', () => {
  const opts = { booked: false, noPrice: false, english: false }
  const every = pageSources(quotePageText(data('es'), opts))

  it('English for a quote in English', async () => {
    expect((await quotePageLanguage(db([]), data('en'), opts)).language).toBe('en')
  })
  it('English until every sentence is approved; then the language, with a switch back', async () => {
    expect(every).toContain('Classic Egypt')
    expect((await quotePageLanguage(db(every.slice(1)), data('es'), opts)).language).toBe('en')
    const es = await quotePageLanguage(db(every), data('es'), opts)
    expect(es.language).toBe('es')
    expect(es.tx('Classic Egypt')).toBe('ES:Classic Egypt')
    expect(es.w.yourPrice).toBe('Su precio')
    expect(es.money(1200, 'EUR').replace(/\s/g, ' ')).toMatch(/^1200,00 \p{Sc}$/u)
    expect(es.other).toMatchObject({ language: 'en', href: '?lang=en' })
    const en = await quotePageLanguage(db(every), data('es'), { ...opts, english: true })
    expect(en.language).toBe('en')
    expect(en.tx('Classic Egypt')).toBe('Classic Egypt')
    expect(en.other).toMatchObject({ language: 'es', href: '?', label: 'Leer en Español' })
  })
})

describe('the booked trip page (stage B)', () => {
  it('every language has every trip label, with the same blanks', async () => {
    const { TRIP_WORDS } = await import('@/lib/customer-language/trip-words')
    const keys = Object.keys(TRIP_WORDS.en).sort()
    const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const code of CUSTOMER_LANGUAGES) {
      expect(Object.keys(TRIP_WORDS[code]).sort(), code).toEqual(keys)
      for (const k of keys as Array<keyof typeof TRIP_WORDS.en>) {
        expect(TRIP_WORDS[code][k].trim(), `${code}.${k}`).not.toBe('')
        expect(blanks(TRIP_WORDS[code][k]), `${code}.${k}`).toBe(blanks(TRIP_WORDS.en[k]))
      }
    }
  })

  it('the booking lines take the page\'s labels and dates; messages keep English', async () => {
    const { confirmationLines } = await import('@/lib/bookings/confirmation-message')
    const { TRIP_WORDS } = await import('@/lib/customer-language/trip-words')
    const b = { booking_number: 'BKG-1', trip_name: 'Cairo', start_date: '2027-03-02', end_date: '2027-03-03', num_travelers: 2,
      currency: 'USD', total_amount: 1200, total_paid: 0, balance_due: 1200, deposit_amount: 120, payment_deadline: null } as never
    expect(confirmationLines(b)[0].label).toBe('Booking number')
    const es = confirmationLines(b, { labels: TRIP_WORDS.es, locale: 'es-ES', money: (c, v) => `${v} ${c}` })
    expect(es.map(l => l.label)).toEqual(['Número de reserva', 'Viaje', 'Fechas', 'Viajeros', 'Total', 'Pagado', 'Saldo pendiente', 'Depósito a pagar ahora'])
    expect(es.find(l => l.label === 'Fechas')?.value).toBe('2 de marzo de 2027 – 3 de marzo de 2027')
  })

  it('a booked trip reads in the language once its sentences are approved', async () => {
    const opts = { booked: true, noPrice: false, english: false }
    const every = pageSources(quotePageText(data('es'), opts))
    expect((await quotePageLanguage(db(every.slice(1)), data('es'), opts)).language).toBe('en')
    const es = await quotePageLanguage(db(every), data('es'), opts)
    expect(es.language).toBe('es')
    expect(es.tw.bookingTitle).toBe('Su reserva, pagos y viajeros')
  })
})
