import { describe, it, expect } from 'vitest'
import {
  dayStory, tripChapters, tripCities, coverIncluded, coverNotIncluded, DEFAULT_NOT_INCLUDED,
  welcomeText, atAGlance, nightsCount, tidyName, guideFacts, type StoryDay, type StoryService,
} from '@/lib/trip-page/story'
import { gridKind, toStoryService } from '@/lib/quotes/quote-page-data'

// lib/trip-page/story.ts — the trip page made from facts (docs/plans/TRIP-PAGE.md, stage A).

const d = (n: number, over: Partial<StoryDay> = {}): StoryDay => ({
  dayNumber: n, date: `2027-03-${String(20 + n).padStart(2, '0')}`, title: null, description: null,
  city: 'Cairo', overnightCity: 'Cairo', attractions: [], lunchIncluded: false, dinnerIncluded: false,
  isArrival: false, isDeparture: false, isFreeDay: false, isCruiseDay: false, flightFrom: null, flightTo: null, roadLine: null,
  ...over,
})
const sv = (dayNumber: number, type: string, name: string, kind: string | null = null): StoryService => ({ dayNumber, type, name, kind })

// The shape of the live Travel2Egypt quote Q-2026-0025 (10 days, Cairo, cruise, Aswan, Giza).
const days: StoryDay[] = [
  d(1, { title: 'Arrival in Cairo' }),
  d(2, { city: 'Luxor', overnightCity: 'On board CROWN III', title: 'Cairo to Luxor - Karnak & Luxor Temples - Cruise Embarkation' }),
  d(3, { city: 'Luxor', overnightCity: 'On board CROWN III' }),
  d(4, { city: 'Edfu', overnightCity: 'On board CROWN III' }),
  d(5, { city: 'Kom Ombo', overnightCity: 'On board CROWN III' }),
  d(6, { city: 'Aswan', overnightCity: 'Aswan' }),
  d(7, { city: 'Cairo', overnightCity: 'Giza' }),
  d(8, { city: 'Cairo', overnightCity: 'Giza' }),
  d(9, { city: 'Cairo', overnightCity: 'Giza' }),
  d(10, { city: 'Cairo', overnightCity: null }),
]
const services: StoryService[] = [
  sv(1, 'accommodation', ''), sv(1, 'transfer', 'meet_greet CAI', 'airport_services'),
  sv(1, 'transportation', 'HIACE (3-8 pax) — AIRPORT - HOTEL · Airport – Hotel', 'route'),
  sv(1, 'other', 'Water Bottles', 'water'),
  sv(2, 'entrance_fee', 'Karnak Temple', 'entrance_fees'), sv(2, 'entrance_fee', 'Luxor Temple', 'entrance_fees'),
  sv(2, 'flight', 'Cairo to Luxor', 'flights'), sv(2, 'guide', 'English Luxor / Dendera / Abydos', 'guide'),
  sv(2, 'transportation', 'HIACE (3-8 pax) — Hotel - East Bank · Day Tour', 'route'),
  sv(3, 'entrance_fee', 'Valley Of Kings', 'entrance_fees'), sv(3, 'entrance_fee', 'Hatshepsut Temple', 'entrance_fees'),
  sv(3, 'guide', 'English (egyptologist)', 'guide'),
  sv(4, 'entrance_fee', 'The Temple Of Horus', 'entrance_fees'),
  sv(5, 'entrance_fee', 'Kom Ombo Temple', 'entrance_fees'),
  sv(6, 'entrance_fee', 'Abu Simbel Temple', 'entrance_fees'), sv(6, 'other', 'Felucca', 'boat_rides'),
  sv(7, 'flight', 'Aswan to Cairo', 'flights'), sv(7, 'entrance_fee', 'Philae Temple', 'entrance_fees'),
  sv(8, 'entrance_fee', 'Giza Plateau', 'entrance_fees'),
  sv(10, 'transfer', 'meet_greet CAI', 'airport_services'),
  sv(10, 'transportation', 'HIACE (3-8 pax) — AIRPORT - HOTEL · Airport – Hotel', 'route'),
]

describe('dayStory — a day from its facts', () => {
  it('first day: arrival, met at the airport, transfer, the night', () => {
    const s = dayStory(days[0], services, true, false)
    expect(s.title).toBe('Arrival in Cairo')
    expect(s.timeline.map(x => x.label)).toEqual(['Arrival', 'Transfer', 'Overnight'])
    expect(s.timeline[0].text).toMatch(/Met at the airport/)
  })

  it('a touring day: flight, the sites it pays entry to, the guide, the boat', () => {
    const s = dayStory(days[1], services, false, false)
    expect(s.timeline.map(x => x.heading)).toEqual(['Cairo to Luxor', 'Karnak Temple', 'Luxor Temple', 'On board CROWN III'])
    expect(s.timeline[1].text).toBe('With your guide.')
    expect(s.facts).toEqual(['Guide', 'English', 'Vehicle and driver'])
    expect(s.subtitle).toBe('Luxor · on the Nile')
  })

  it('names typed by hand read properly; an Egyptologist is said so', () => {
    const s = dayStory(days[2], services, false, false)
    expect(s.timeline.map(x => x.heading)).toContain('Valley of Kings')
    expect(s.timeline.find(x => x.label === 'Visit')?.text).toBe('With your Egyptologist guide.')
  })

  it('an experience priced as "other" shows; water does not', () => {
    const s = dayStory(days[5], services, false, false)
    expect(s.timeline.map(x => x.heading)).toContain('Felucca')
    expect(s.timeline.map(x => x.heading)).not.toContain('Water Bottles')
  })

  it('last day with no night: departure, helped at the airport', () => {
    const s = dayStory(days[9], services, false, true)
    expect(s.timeline.map(x => x.label)).toEqual(['Departure'])
    expect(s.timeline[0].text).toMatch(/helped through departure/)
  })

  it('never shows a hotel or supplier name: those lines carry no name', () => {
    const all = days.flatMap((x, i) => dayStory(x, services, i === 0, i === days.length - 1).timeline)
    expect(all.some(x => /HIACE|meet_greet/i.test(`${x.heading} ${x.text ?? ''}`))).toBe(false)
  })
})

describe('tripChapters', () => {
  it('splits a long trip by where it sleeps; arrival folds into the next part', () => {
    const c = tripChapters(days, services)
    expect(c.map(x => [x.numeral, x.title, x.firstDay, x.lastDay])).toEqual([
      ['I', 'Cairo & the Nile cruise', 1, 5],
      ['II', 'Aswan', 6, 6],
      ['III', 'Giza', 7, 10],
    ])
    expect(c[0].summary).toBe('Karnak Temple, Luxor Temple and Valley of Kings, and more.')
  })

  it('none for a short trip', () => {
    expect(tripChapters(days.slice(0, 3), services)).toEqual([])
  })
})

describe('cities, nights, welcome, glance', () => {
  it('cities in order, no boats, no repeats', () => {
    expect(tripCities(days)).toEqual(['Cairo', 'Luxor', 'Edfu', 'Kom Ombo', 'Aswan', 'Giza'])
  })
  it('counts hotel and cruise nights', () => {
    expect(nightsCount(days)).toEqual({ hotel: 5, cruise: 4 })
  })
  it('welcome is facts only, and none for a day tour', () => {
    expect(welcomeText({ firstName: 'Aysen', travellers: 3, totalDays: 10, cities: ['Cairo', 'Luxor'] }))
      .toEqual({ heading: 'Welcome, Aysen.', text: expect.stringContaining('your party of three we have planned ten days through Cairo and Luxor') })
    expect(welcomeText({ firstName: 'A', travellers: 2, totalDays: 1, cities: [] })).toBeNull()
  })
  it('once booked, the welcome points to payments, not the price', () => {
    const text = welcomeText({ firstName: 'A', travellers: 2, totalDays: 8, cities: [], booked: true })!.text
    expect(text).toContain('your payments and your travellers\' details')
    expect(text).not.toContain('the price')
  })
  it('at a glance', () => {
    const g = atAGlance({ totalDays: 10, travellers: 3, language: 'English', tier: 'standard', nights: { hotel: 5, cruise: 4 } })
    expect(g.map(x => [x.label, x.value])).toEqual([['Duration', '10'], ['Party', '3'], ['Language', 'EN'], ['Style', 'Standard']])
    expect(g[3].note).toBe('9 nights, 4 on the Nile')
  })
})

describe('what the price covers', () => {
  it('each item backed by a fact; no amounts invented', () => {
    const c = coverIncluded(days, services)
    expect(c.map(x => x.heading)).toEqual(['Hotels', 'Nile cruise', 'Domestic flights', 'Airport assistance', 'Transport', 'Guide', 'Entrance fees', 'Felucca', 'Bottled water'])
    expect(c.find(x => x.heading === 'Domestic flights')?.text).toBe('Cairo to Luxor · Aswan to Cairo')
    expect(c.find(x => x.heading === 'Entrance fees')?.text).toBe('For the 9 sites listed.')
  })
  it("the office's own exclusions win; else the PDF's list", () => {
    expect(coverNotIncluded(['Visa'])).toEqual([{ heading: 'Visa', text: null }])
    expect(coverNotIncluded([])).toBe(DEFAULT_NOT_INCLUDED)
    expect(DEFAULT_NOT_INCLUDED.some(x => /\d/.test(`${x.heading} ${x.text}`))).toBe(false)
  })
})

describe('the loader keeps only what the page may use', () => {
  it('grid tag classifies; hotels and tips lose their names', () => {
    expect(gridKind('[pricing-grid:entrance_fees] Karnak Temple')).toBe('entrance_fees')
    expect(gridKind('free text')).toBeNull()
    expect(toStoryService({ service_type: 'accommodation', service_name: 'Le Passage Cairo Hotel', description: '[pricing-grid:accommodation] x' }, 1))
      .toEqual({ dayNumber: 1, type: 'accommodation', name: '', kind: 'accommodation' })
    expect(toStoryService({ service_type: 'entrance_fee', service_name: 'Karnak Temple', description: null }, 2))
      .toEqual({ dayNumber: 2, type: 'entrance_fee', name: 'Karnak Temple', kind: null })
  })
  it('helpers', () => {
    expect(tidyName('The Temple Of Horus')).toBe('The Temple of Horus')
    expect(guideFacts(['English (egyptologist)'])).toEqual({ language: 'English', egyptologist: true })
  })
})
