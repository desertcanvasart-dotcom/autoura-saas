import { describe, it, expect } from 'vitest'
import {
  tripFacts, tripTasks, draftFromText, draftToText, checkDraft, approvedBundle, tripWriting, segmentsText,
  type TripDraft,
} from '@/lib/trip-page/writing'
import { draftTripWriting, type WritingContext } from '@/lib/trip-page/writing-draft'
import { availableSlots } from '@/lib/publish/engine/slots'
import type { ModelCall } from '@/lib/publish/engine/engine'
import type { StoryDay, StoryService } from '@/lib/trip-page/story'

// lib/trip-page/writing.ts — the trip page's written story (TRIP-PAGE.md §4, stage B).

const d = (n: number, over: Partial<StoryDay> = {}): StoryDay => ({
  dayNumber: n, date: `2027-03-${String(20 + n).padStart(2, '0')}`, title: null, description: null,
  city: 'Cairo', overnightCity: 'Cairo', attractions: [], lunchIncluded: false, dinnerIncluded: false,
  isArrival: false, isDeparture: false, isFreeDay: false, isCruiseDay: false, flightFrom: null, flightTo: null, roadLine: null,
  ...over,
})
const sv = (dayNumber: number, type: string, name: string, kind: string | null = null): StoryService => ({ dayNumber, type, name, kind })

const days: StoryDay[] = [
  d(1, { title: 'Arrival in Cairo' }),
  d(2, { city: 'Luxor', overnightCity: 'On board CROWN III', lunchIncluded: true }),
  d(3, { city: 'Aswan', overnightCity: 'Aswan' }),
  d(4, { city: 'Cairo', overnightCity: null, isDeparture: true }),
]
const services: StoryService[] = [
  sv(1, 'accommodation', ''),
  sv(2, 'entrance_fee', 'Karnak Temple', 'entrance_fees'), sv(2, 'other', 'Felucca', 'boat_rides'),
  sv(3, 'entrance_fee', 'Philae Temple', 'entrance_fees'),
  sv(3, 'other', 'Water Bottles', 'water'),
]
const facts = tripFacts(days, services)
const names = { tripName: 'Egypt in Four Days', companyName: 'Travel2Egypt' }

describe('tripFacts — what the engine may mention', () => {
  it('days, places, experiences and meals; not water', () => {
    expect(facts.durationDays).toBe(4)
    expect(facts.days[1]).toMatchObject({ day: 2, city: 'Luxor', overnight: true, sights: ['Karnak Temple', 'Felucca'] })
    expect(facts.days[1].meals.lunch).toBe(true)
    expect(facts.days[2].sights).toEqual(['Philae Temple'])
    expect(facts.days[3].overnight).toBe(false)
  })
  it('a cruise by its ship; a hotel by its city only', () => {
    expect(facts.accommodation).toContainEqual({ kind: 'cruise', name: 'CROWN III', city: null })
    expect(facts.accommodation).toContainEqual({ kind: 'hotel', name: 'Hotel in Aswan', city: 'Aswan' })
  })
  it('a flight day is "from to", so a morning visit is not placed in the evening city', () => {
    const f = tripFacts([d(1, { city: 'Cairo' }), d(2, { city: 'Cairo', overnightCity: 'Cairo' })], [sv(2, 'flight', 'Aswan to Cairo', 'flights'), sv(2, 'entrance_fee', 'Philae Temple')])
    expect(f.days[1].city).toBe('Aswan to Cairo')
    expect(tripFacts([d(1, { flightFrom: 'Cairo', flightTo: 'Luxor' })], []).days[0].city).toBe('Cairo to Luxor')
  })
  it('no price, so no price slot: only the duration', () => {
    expect(facts.price.status).toBe('on_request')
    expect(availableSlots(facts)).toEqual(['duration'])
  })
})

describe('tripTasks — the shape follows the length', () => {
  it('day tour, short, long', () => {
    expect(tripTasks(1).overview).toMatch(/day tour/)
    expect(tripTasks(3).overview).toMatch(/one paragraph/)
    expect(tripTasks(10).overview).toMatch(/two short paragraphs/)
  })
})

const goodDraft: TripDraft = {
  overview: { kind: 'overview', segments: [{ type: 'text', text: 'From Cairo to the Nile at Luxor and on to Aswan.' }, { type: 'slot', slot: 'duration' }] },
  days: { kind: 'days', days: [
    { day: 2, segments: [{ type: 'text', text: 'Karnak Temple in the morning, a felucca at sunset.' }] },
    { day: 3, segments: [{ type: 'text', text: 'Philae Temple on its island.' }] },
  ] },
}

describe('the post-check holds edits to the rule', () => {
  it('a clean draft passes', () => {
    expect(checkDraft(goodDraft, facts, names).ok).toBe(true)
  })
  it('a price or a number typed by a person is caught', () => {
    const edited = draftFromText({ overview: 'All this for $900, ten days of wonder.', days: [] }, [1, 2, 3, 4])
    const r = checkDraft(edited, facts, names)
    expect(r.ok).toBe(false)
    expect(r.violations.map(v => v.rule)).toEqual(expect.arrayContaining(['currency']))
  })
  it('text round-trips; a slot reads as its value; an empty day is dropped', () => {
    const text = draftToText(goodDraft, facts)
    expect(text.overview).toBe('From Cairo to the Nile at Luxor and on to Aswan. 4 days')
    const back = draftFromText({ overview: text.overview, days: [{ day: 2, text: 'Karnak.' }, { day: 3, text: '  ' }, { day: 9, text: 'x' }] }, [1, 2, 3, 4])
    expect(back.days?.days).toEqual([{ day: 2, segments: [{ type: 'text', text: 'Karnak.' }] }])
  })
})

describe('approved text shows only while the trip still matches it', () => {
  const bundle = approvedBundle(goodDraft, facts)

  it('as approved: the opening and both days', () => {
    const w = tripWriting(bundle, facts)
    expect(w.opening).toEqual(['From Cairo to the Nile at Luxor and on to Aswan. 4 days'])
    expect([...w.days.keys()]).toEqual([2, 3])
    expect(w.stale).toEqual([])
  })

  it('a day whose sights changed falls back to its facts; the others stay', () => {
    const changed = tripFacts(days, services.filter(s => s.name !== 'Philae Temple'))
    const w = tripWriting(bundle, changed)
    expect(w.days.has(3)).toBe(false)
    expect(w.days.has(2)).toBe(true)
    expect(w.stale).toContain('day 3')
  })

  it('nothing approved: facts only', () => {
    expect(tripWriting(null, facts)).toEqual({ opening: null, days: new Map(), stale: [] })
  })

  it('segmentsText fills the duration slot from today\'s facts', () => {
    expect(segmentsText([{ type: 'slot', slot: 'duration' }], tripFacts(days.slice(0, 1), []))).toBe('one day')
  })
})

describe('draftTripWriting', () => {
  it('asks the engine for both parts with the length-shaped task, never a price', async () => {
    const prompts: string[] = []
    const call: ModelCall = async ({ messages, schema }) => {
      prompts.push(String(messages[0].content))
      const isDays = JSON.stringify(schema).includes('"days"')
      return {
        text: JSON.stringify(isDays
          ? { days: [{ day: 2, segments: [{ type: 'text', text: 'Karnak Temple.', slot: '', sources: [] }] }] }
          : { segments: [{ type: 'text', text: 'A journey along the Nile.', slot: '', sources: [] }] }),
        stopReason: 'end_turn',
        model: 'test',
      }
    }
    const ctx: WritingContext = { tenantId: 't', itineraryId: 'i', ...names, facts, brand: { tone: 'warm', claims: [], avoid: [] }, sources: [] }
    const r = await draftTripWriting(ctx, call)
    expect(r.ok).toBe(true)
    expect(r.draft.overview?.segments[0]).toMatchObject({ text: 'A journey along the Nile.' })
    expect(r.draft.days?.days.map(x => x.day)).toEqual([2])
    expect(prompts.some(p => p.includes('one paragraph of three or four sentences'))).toBe(true)
    expect(prompts.join('\n')).not.toMatch(/price_from|\$|USD/)
    // No slots at all: the page shows the trip's length itself ("a 10 days adventure").
    expect(prompts.every(p => p.includes('No fact slots are available'))).toBe(true)
  })
})
