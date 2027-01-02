import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type jsPDF from 'jspdf'

const state = vi.hoisted(() => ({ skip: '', language: 'es' as string, fail: false }))
vi.mock('@/lib/customer-language/translations', () => ({
  translationItems: async (_d: unknown, _t: string, _l: string, sources: string[]) => {
    if (state.fail) throw new Error('down')
    return sources.map(source => ({ source, text: `ES ${source}`, problem: null, status: source === state.skip ? 'draft' : 'approved' }))
  },
  allApproved: (items: Array<{ status: string }>) => items.every(i => i.status === 'approved'),
}))
vi.mock('@/lib/customer-language/document-language-server', () => ({ documentLanguage: async () => state.language }))

import { itineraryWords, mapWords } from '@/lib/customer-language/itinerary-words'
import { TRIP_WORDS_EN } from '@/lib/customer-language/trip-words'
import { generateEmailTemplate } from '@/lib/email/itinerary-email'
import { clientTrip } from '@/lib/itineraries/client-trip'
import { sharePageWording, shareTexts } from '@/lib/itineraries/language'
import { sayer } from '@/lib/itineraries/wording'
import { generateItineraryPDF } from '@/lib/pdf-generator'
import { SHOW_NAMES } from '@/lib/customer-page/property-names'

const db = {} as never
const itinerary = {
  id: 'i', itinerary_code: 'ITN-1', client_name: 'Ana Demo', trip_name: 'Classic trip', start_date: '2027-04-01', end_date: '2027-04-02',
  total_days: 2, num_adults: 2, num_children: 1, child_ages: [7], tier: 'deluxe', currency: 'EUR', total_cost: 1000, margin_percent: 25,
}
const days = [
  { id: 'd1', day_number: 1, date: '2027-04-01', title: 'Day 1: Old city', description: 'Meet your guide.\n\nThe evening is free.', city: 'Cairo', overnight_city: 'Cairo', attractions: ['The museum'],
    services: [{ id: 's1', service_type: 'accommodation', service_name: 'Demo Palace Hotel', supplier_name: 'Demo Palace Hotel', quantity: 1, total_cost: 1000 }] },
  { id: 'd2', day_number: 2, date: '2027-04-02', title: 'Day 2', description: '', city: 'Cairo', overnight_city: '', attractions: [], services: [] },
]
const trip = clientTrip({ itinerary, days, stayLines: [{ itinerary_day_id: 'd1', ...days[0].services[0] }] as never, ticketLines: [], roadRows: [], nameRule: SHOW_NAMES })
const texts = () => shareTexts(trip, [{ kind: 'site', name: 'The museum' }, { kind: 'hotel', name: 'Demo Palace Hotel' }])
const pdfText = (pdf: unknown) => [...(pdf as jsPDF).output().matchAll(/\((.*?)\) Tj/g)].map(m => m[1]).join(' | ')

beforeEach(() => { state.skip = ''; state.language = 'es'; state.fail = false })

describe('the itinerary in Spanish', () => {
  it('asks for each sentence once, not for hotel names or our own phrases', () => {
    expect([...texts()].sort()).toEqual(['Cairo', 'Classic trip', 'Meet your guide.', 'Old city', 'The evening is free.', 'The museum'])
  })
  it('the page is Spanish only when every sentence is approved', async () => {
    expect((await sharePageWording(db, 't', 'i', texts))?.language).toBe('es')
    state.skip = 'Old city'
    expect(await sharePageWording(db, 't', 'i', texts)).toBeNull()
  })
  it('is English for an English or German client, and when the translations cannot be read', async () => {
    for (const l of ['en', 'de']) { state.language = l; expect(await sharePageWording(db, 't', 'i', texts)).toBeNull() }
    state.language = 'es'; state.fail = true
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    expect(await sharePageWording(db, 't', 'i', texts)).toBeNull()
  })
  it('the PDF has no English left', async () => {
    const wording = { ...(await sharePageWording(db, 't', 'i', texts))!, paymentTerms: 'Condiciones propias.' }
    const text = pdfText(generateItineraryPDF(itinerary as never, days as never, { wording }, { name: 'Demo Travel', paymentTerms: 'A 10% deposit is required.' } as never))
    for (const s of ['Presupuesto: ITN-1', 'ES Classic trip', '2 adultos, 1 ni', 'ES Old city', 'ES Meet your guide.', 'ES The evening is free.', 'Demo Palace Hotel, ES Ca', 'PRECIO TOTAL', 'NO INCLUIDO', 'Condiciones propias.', '1250,00']) expect(text).toContain(s)
    expect(text).not.toMatch(/Quote|Travel Dates|Travelers|OVERVIEW|SUMMARY|INCLUSIONS|PAYMENT|Page \d|\bDay\b|Hotels:|insurance|deposit is|ES Demo/)
  })
  it('the PDF without a wording is as before', () => {
    const text = pdfText(generateItineraryPDF(itinerary as never, days as never, {}, { name: 'Demo Travel' } as never))
    for (const s of ['Quote: ITN-1', 'Travelers: 2 adults, 1 child', 'Package: Deluxe Tier', 'Day 1: Old city', 'Day 2: Day 2', 'Demo Palace Hotel, Cairo', 'TOTAL PRICE']) expect(text.replace(/\\/g, '')).toContain(s)
  })
  it('says road lines and travellers in Spanish', () => {
    const s = sayer({ language: 'es', locale: 'es-ES', words: itineraryWords('es'), texts: { Luxor: 'Lúxor' } })
    expect(s.road('About 3h30 by road from Luxor')).toBe('Aproximadamente 3h30 por carretera desde Lúxor')
    expect(s.road('About 3h30 each way by road from Luxor')).toBe('Aproximadamente 3h30 por carretera desde Lúxor, por trayecto')
    expect(s.party('1 adult, 2 children (under 1, 7)')).toBe('1 adulto, 2 niños (menos de 1 año, 7)')
    expect(s.title('Day 3', 3)).toBe('Día 3')
  })
  it('the email is Spanish, and the client’s name is still escaped', () => {
    const html = generateEmailTemplate('A <b>', 'ITN-1', 'Viaje', '1000 EUR', { company: 'Demo Travel' }, 20, { language: 'es', locale: 'es-ES', words: itineraryWords('es'), texts: {} })
    expect(html).toContain('Estimado/a <strong>A &lt;b&gt;</strong>:')
    expect(html).toContain('Un depósito del 20 % confirma su reserva.')
    expect(html).not.toMatch(/Your|Thank you|Ready to|Reply/)
  })
  it('the map has its labels and places, and nothing in English pages', () => {
    const map = { days: [{ city: 'Cairo', overnight_city: null }], pins: [{ name: 'The museum' }] }
    expect(mapWords('es', map, s => `ES ${s}`)).toMatchObject({ Cairo: 'ES Cairo', 'The museum': 'ES The museum', Hotels: 'Hoteles', Days: 'Días' })
    expect(mapWords('en', map, s => s)).toBeUndefined()
  })
})

describe('every fixed phrase has its Spanish', () => {
  const words = itineraryWords('es')
  const files = ['app/share/[token]/page.tsx', 'app/share/[token]/TripChat.tsx', 'lib/pdf-generator.ts', 'lib/email/itinerary-email.ts', 'app/api/send-email/route.ts', 'app/api/whatsapp/send-quote/route.ts', 'lib/itineraries/wording.ts']
  it.each(files)('%s', file => {
    const src = readFileSync(file, 'utf8')
    const used = [...src.matchAll(/\bphrase\(\s*(?:'((?:[^'\\]|\\.)+)'|"([^"]+)")/g)].map(m => (m[1] ?? m[2]).replace(/\\'/g, "'"))
    expect(used.length).toBeGreaterThan(0)
    expect(used.filter(s => !(s in words))).toEqual([])
  })
  it('what the booked-trip page says too', () => {
    expect(Object.values(TRIP_WORDS_EN).filter(s => typeof s === 'string' && !words[s])).toEqual([])
  })
  it('what the server answers a traveller', () => {
    for (const f of ['lib/trips/trip-thread.ts', 'lib/trip-page/report.ts', 'app/api/share/[token]/messages/route.ts', 'app/api/share/[token]/report/route.ts']) {
      const errors = [...readFileSync(f, 'utf8').matchAll(/error: '([^']+)'/g)].map(m => m[1])
      expect(errors.filter(s => !(s in words)), f).toEqual([])
    }
  })
})
