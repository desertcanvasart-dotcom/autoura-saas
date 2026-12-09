// Stage E (docs/plans/TRIP-PAGE.md §4): the client quote PDF carries the trip
// page's approved story as "Your Journey" — only the parts still true to the
// trip, and nothing at all when no story is approved.
import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToBuffer } from '@react-pdf/renderer'
import { pdfStory, loadPdfStory } from '@/lib/trip-page/pdf-story'
import { approvedBundle, tripFacts, type TripDraft } from '@/lib/trip-page/writing'
import type { StoryDay, StoryService } from '@/lib/trip-page/story'
import B2CQuotePDF from '@/components/pdf/B2CQuotePDF'

const d = (n: number, over: Partial<StoryDay> = {}): StoryDay => ({
  dayNumber: n, date: `2027-03-${String(20 + n).padStart(2, '0')}`, title: null, description: null,
  city: 'Cairo', overnightCity: 'Cairo', attractions: [], lunchIncluded: false, dinnerIncluded: false,
  isArrival: false, isDeparture: false, isFreeDay: false, isCruiseDay: false, flightFrom: null, flightTo: null, roadLine: null,
  ...over,
})
const sv = (dayNumber: number, type: string, name: string, kind: string | null = null): StoryService => ({ dayNumber, type, name, kind })

const days: StoryDay[] = [
  d(1, { title: 'Arrival in Cairo' }),
  d(2, { city: 'Luxor', overnightCity: 'On board CROWN III' }),
  d(3, { city: 'Aswan', overnightCity: 'Aswan' }),
  d(4, { city: 'Cairo', overnightCity: null, isDeparture: true }),
]
const services: StoryService[] = [
  sv(2, 'entrance_fee', 'Karnak Temple', 'entrance_fees'),
  sv(3, 'entrance_fee', 'Philae Temple', 'entrance_fees'),
]
const facts = tripFacts(days, services)
const draft: TripDraft = {
  overview: { kind: 'overview', segments: [{ type: 'text', text: 'From Cairo to the Nile at Luxor and on to Aswan.' }] },
  days: { kind: 'days', days: [
    { day: 2, segments: [{ type: 'text', text: 'Karnak Temple in the morning.' }] },
    { day: 3, segments: [{ type: 'text', text: 'Philae Temple on its island.' }] },
  ] },
}
const bundle = approvedBundle(draft, facts)

describe('pdfStory', () => {
  it('nothing approved, or no days: no section', () => {
    expect(pdfStory(days, services, null)).toBeNull()
    expect(pdfStory([], services, bundle)).toBeNull()
  })

  it('as approved: the opening, then every day with its title, text where approved', () => {
    const s = pdfStory(days, services, bundle)!
    expect(s.opening).toEqual(['From Cairo to the Nile at Luxor and on to Aswan.'])
    expect(s.days.map(x => x.dayNumber)).toEqual([1, 2, 3, 4])
    expect(s.days[0]).toMatchObject({ title: 'Arrival in Cairo', paragraphs: [], date: '2027-03-21' })
    expect(s.days[1].paragraphs).toEqual(['Karnak Temple in the morning.'])
    expect(s.days[2].paragraphs).toEqual(['Philae Temple on its island.'])
    expect(s.days.every(x => x.title.length > 0)).toBe(true)
  })

  it('a day the trip changed under drops its text; the rest stays', () => {
    const s = pdfStory(days, services.filter(x => x.name !== 'Philae Temple'), bundle)!
    expect(s.days[1].paragraphs).toEqual(['Karnak Temple in the morning.'])
    expect(s.days[2].paragraphs).toEqual([])
  })

  it('an opening only: no day list', () => {
    const only = approvedBundle({ overview: draft.overview }, facts)
    const s = pdfStory(days, services, only)!
    expect(s.opening).not.toBeNull()
    expect(s.days).toEqual([])
  })

  it('days out of order come back in order', () => {
    const s = pdfStory([...days].reverse(), services, bundle)!
    expect(s.days.map(x => x.dayNumber)).toEqual([1, 2, 3, 4])
  })
})

describe('loadPdfStory', () => {
  it('no itinerary on the quote: no story, no query', async () => {
    const admin = { from: () => { throw new Error('should not query') } }
    expect(await loadPdfStory(admin as never, 't1', { id: 'q1', itinerary_id: null, itineraries: null })).toBeNull()
  })
  it('a failing read never breaks the PDF', async () => {
    const admin = { from: () => { throw new Error('db down') } }
    expect(await loadPdfStory(admin as never, 't1', { itinerary_id: 'it-1' })).toBeNull()
  })
})

describe('every client quote PDF passes the story', () => {
  const sites = [
    'lib/quotes/send-quote.ts',
    'lib/quotes/fresh-quote-pdf.ts',
    'app/api/q/[token]/pdf/route.ts',
    'app/api/quotes/[type]/[id]/pdf/route.ts',
    'app/api/quotes/b2c/[id]/generate-pdf/route.ts',
  ]
  it.each(sites)('%s', file => {
    const src = readFileSync(join(process.cwd(), file), 'utf8')
    const renders = src.match(/createElement\(B2CQuotePDF|<B2CQuotePDF|B2CQuotePDF,/g)?.length ?? 0
    // The story comes with the customer's language (lib/customer-language/quote-pdf).
    const stories = src.match(/story: await loadPdfStory\(|\.\.\.\(await b2cPdfProps\(/g)?.length ?? 0
    expect(renders).toBeGreaterThan(0)
    expect(stories).toBeGreaterThan(0)
  })
})

describe('the PDF', () => {
  const quote = {
    quote_number: 'Q-1', tier: 'standard', currency: 'EUR', num_travelers: 2, selling_price: 3000, price_per_person: 1500,
    total_cost: 2400, margin_percent: 25, cost_breakdown: {}, created_at: '2026-10-09', valid_until: null, client_notes: null,
    clients: null, itineraries: { itinerary_code: 'IT-1', trip_name: 'Egypt', start_date: null, end_date: null, total_days: 4 },
  }
  const text = async (story: unknown) => {
    const pdf = await renderToBuffer(createElement(B2CQuotePDF, { quote, company: { name: 'Atlas' }, story } as never) as never)
    const dir = mkdtempSync(join(tmpdir(), 'pdf-story-'))
    writeFileSync(join(dir, 'q.pdf'), pdf)
    try { return execFileSync('pdftotext', [join(dir, 'q.pdf'), '-'], { encoding: 'utf8' }) } catch { return null }
  }

  it('prints "Your Journey" with the approved text, and nothing without a story', async () => {
    const withStory = await text(pdfStory(days, services, bundle))
    const without = await text(null)
    if (withStory === null || without === null) return // no pdftotext here: rendering did not throw
    expect(withStory).toContain('Your Journey')
    expect(withStory).toContain('Philae Temple on its island.')
    expect(without).not.toContain('Your Journey')
  })
})
