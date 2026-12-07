import { describe, it, expect } from 'vitest'
import { ilikeExact, quoteStart, sameTourName, tourDays, tourTitleFromNote } from '@/lib/publish/quote-from-enquiry'
import { enquiryNote, type ExternalEnquiry } from '@/lib/publish/external-enquiry'

const NOTE = `[Website enquiry T2E-SWSZBQ]
Request: Day tour date
Tour: Abu Simbel by Road from Aswan: Group Day Tour (https://travel2egypt.org/tours/abu-simbel-road)
When: 2027-02-18
Travellers: 2 adults`

describe('Quote this tour — reading the request', () => {
  it('reads the tour title from the request note, without its web address', () => {
    expect(tourTitleFromNote(NOTE, 'T2E-SWSZBQ')).toBe('Abu Simbel by Road from Aswan: Group Day Tour')
  })
  it('only from the note of that request', () => {
    expect(tourTitleFromNote(NOTE, 'T2E-OTHER')).toBeNull()
    expect(tourTitleFromNote('Called them back', 'T2E-SWSZBQ')).toBeNull()
    expect(tourTitleFromNote(null, 'T2E-SWSZBQ')).toBeNull()
  })
  it('reads what enquiryNote writes', () => {
    const note = enquiryNote({ reference: 'T2E-1', kind: 'day_tour', tourTitle: 'Luxor (East Bank) Tour', tourUrl: 'https://x.org/t', startDate: '2027-01-02' } as unknown as ExternalEnquiry)
    expect(tourTitleFromNote(note, 'T2E-1')).toBe('Luxor (East Bank) Tour')
  })
  it('a title with brackets of its own keeps them when no address follows', () => {
    expect(tourTitleFromNote('[Website enquiry R]\nTour: Cairo (2 days)', 'R')).toBe('Cairo (2 days)')
  })
  it('matches tour names whatever the case or punctuation', () => {
    expect(sameTourName('Abu Simbel by Road from Aswan: Group Day Tour', 'abu simbel by road from aswan - group day tour')).toBe(true)
    expect(sameTourName('Abu Simbel by Road', 'Abu Simbel by Air')).toBe(false)
    expect(sameTourName('', '')).toBe(false)
  })
  it('escapes ilike wildcards', () => {
    expect(ilikeExact('100% Nile_trip')).toBe('100\\% Nile\\_trip')
  })
})

describe('Quote this tour — what the grid opens with', () => {
  const enquiry = { id: 'e1', client_id: 'c1', external_ref: 'T2E-SWSZBQ', dates: { from: '2027-02-18' }, travellers: 2, adults: 2, children: 0 }
  const tour = {
    id: 't1', template_code: 'T2E-DT-ASW-08', template_name: 'Abu Simbel by Road from Aswan: Group Day Tour', tour_type: 'day_tour', is_active: false,
    itinerary: [{ day: 1, city: 'Aswan', title: 'Abu Simbel by Road', description: 'Pickup from your hotel.' }],
  }
  it('client, date, travellers, Day Trips and the tour days', () => {
    expect(quoteStart(enquiry, 'Abu Simbel by Road from Aswan: Group Day Tour', tour)).toEqual({
      enquiryId: 'e1', reference: 'T2E-SWSZBQ', clientId: 'c1', startDate: '2027-02-18', pax: 2, childAges: [],
      tourTitle: 'Abu Simbel by Road from Aswan: Group Day Tour',
      tour: { id: 't1', code: 'T2E-DT-ASW-08', name: 'Abu Simbel by Road from Aswan: Group Day Tour', draft: true },
      packageType: 'day-trips',
      days: [{ dayNumber: 1, title: 'Abu Simbel by Road', city: 'Aswan', description: 'Pickup from your hotel.' }],
    })
  })
  it('a month is no start date; adults and children make the party', () => {
    const s = quoteStart({ ...enquiry, dates: { month: '2027-03' }, adults: 2, children: 1 }, null, null)
    expect(s.startDate).toBeNull()
    expect(s.pax).toBe(3)
    expect(s.tour).toBeNull()
    expect(s.days).toEqual([])
    expect(s.packageType).toBeNull()
  })
  it('a multi-day tour keeps its package choice to the operator', () => {
    expect(quoteStart(enquiry, null, { ...tour, tour_type: 'multi_day' }).packageType).toBeNull()
  })
  it('days in order, numbered from 1, untitled days named', () => {
    expect(tourDays([{ day: 2, city: 'Luxor' }, { day: 1, city: 'Cairo', title: 'Arrive' }, null, 'x'])).toEqual([
      { dayNumber: 1, title: 'Arrive', city: 'Cairo', description: '' },
      { dayNumber: 2, title: 'Day 2', city: 'Luxor', description: '' },
    ])
    expect(tourDays(null)).toEqual([])
  })
})
