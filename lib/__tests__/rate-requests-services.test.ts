import { describe, it, expect } from 'vitest'
import {
  DEFAULT_TEMPLATES, buildEmail, buildWhatsApp, cleanDetails, detailsProblem, groupServices, kindsForTask,
  matchReply, serviceDetails, serviceList, serviceWhat, waNumber, type ServiceLine,
} from '@/lib/rate-requests/core'

// docs/plans/RATE-REQUESTS-TRANSPORT-GUIDES.md

const line = (o: Partial<ServiceLine>): ServiceLine => ({
  kind: 'transport', day_number: 1, date: '2027-03-14', city: 'Luxor', service_name: 'Airport to hotel',
  supplier_id: 's1', supplier_name: 'Demo Transport', rate_table: null, rate_id: null, ...o,
})
const sender = { agent_name: 'Mona', company_name: 'Demo Tours', company_phone: '+20 100 000 0000' }

describe('transport and guide rate requests', () => {
  it('asks each task about its own kind of service', () => {
    expect(kindsForTask('accommodation')).toEqual(['hotel', 'cruise'])
    expect(kindsForTask('transportation')).toEqual(['transport'])
    expect(kindsForTask('guide')).toEqual(['guide'])
    expect(kindsForTask('meal')).toEqual([])
  })

  it('makes one row per supplier per trip, in day order, and one row for lines with no supplier', () => {
    const groups = groupServices([
      line({ day_number: 3, date: '2027-03-16', service_name: 'Hotel to airport' }),
      line({ day_number: 1 }),
      line({ day_number: 2, date: '2027-03-15', supplier_id: 's2', supplier_name: 'Other Cars' }),
      line({ day_number: 2, date: '2027-03-15', supplier_id: null, supplier_name: null, service_name: 'Karnak half day' }),
      line({ kind: 'guide', day_number: 2, supplier_id: 's1' }),
    ])
    expect(groups.map(g => [g.key, g.lines.length])).toEqual([
      ['transport:s1', 2], ['transport:s2', 1], ['transport:none', 1], ['guide:s1', 1],
    ])
    expect(groups[0].lines.map(l => l.service_name)).toEqual(['Airport to hotel', 'Hotel to airport'])
    expect(groups[2].label).toBe('Transport: no supplier chosen')
  })

  it('asks about every line, from the first date to the last', () => {
    const [g] = groupServices([line({ day_number: 3, date: '2027-03-16', service_name: 'Hotel to airport [pricing-grid:transfer]' }), line({})])
    const d = serviceDetails(g, 4, null)
    expect(d).toMatchObject({ check_in: '2027-03-14', check_out: '2027-03-16', guests: 4, room_details: 'A vehicle for 4 people with luggage' })
    expect(d.services).toEqual([
      { date: '2027-03-14', city: 'Luxor', what: 'Airport to hotel' },
      { date: '2027-03-16', city: 'Luxor', what: 'Hotel to airport' },
    ])
    expect(detailsProblem(d)).toBeNull()
    expect(detailsProblem({ ...d, services: [] })).toBe('There is nothing to ask about.')
    expect(detailsProblem({ ...d, guests: null })).toBe('Say how many guests.')
  })

  it("a guide is asked in the itinerary rate's language", () => {
    const [g] = groupServices([line({ kind: 'guide', service_name: 'Guide, West Bank' })])
    expect(serviceDetails(g, 2, 'Spanish').room_details).toBe('Spanish')
  })

  it('writes the email with every line and no client name', () => {
    const [g] = groupServices([line({}), line({ day_number: 2, date: '2027-03-15', city: 'Aswan', service_name: 'Aswan full day' })])
    const d = serviceDetails(g, 6, null)
    const email = buildEmail(DEFAULT_TEMPLATES.transport, 'Demo Transport', d, sender, 'RQ-ABCDE')
    expect(email.subject).toBe('Transport availability and rate request — Sun 14 Mar 2027 [RQ-ABCDE]')
    expect(email.body).toContain('• Sun 14 Mar 2027, Luxor: Airport to hotel\n• Mon 15 Mar 2027, Aswan: Aswan full day')
    expect(email.body).toContain('Vehicle: A vehicle for 6 people with luggage')
    expect(email.body).toContain('for 6 guests')
  })

  it('drops the language line when no language is known', () => {
    const [g] = groupServices([line({ kind: 'guide' })])
    const body = buildEmail(DEFAULT_TEMPLATES.guide, 'Amira', serviceDetails(g, 2, null), sender, 'RQ-ABCDE').body
    expect(body).not.toContain('Language:')
    expect(body).toContain('Are you available on the days below, for a group of 2?')
  })

  it('the WhatsApp text carries the reference', () => {
    const [g] = groupServices([line({ kind: 'guide' })])
    const text = buildWhatsApp(DEFAULT_TEMPLATES.guide, 'Amira', serviceDetails(g, 2, 'English'), sender, 'RQ-ABCDE')
    expect(text.endsWith('Ref: RQ-ABCDE')).toBe(true)
    expect(text).toContain('Language: English')
  })

  it('keeps the lines from the itinerary, whatever the browser sends', () => {
    const [g] = groupServices([line({})])
    const d = serviceDetails(g, 4, null)
    const cleaned = cleanDetails({ guests: 5, room_details: 'Minivan', services: [{ date: '2030-01-01', what: 'Something else' }], check_in: '2030-01-01' }, d)
    expect(cleaned).toMatchObject({ guests: 5, room_details: 'Minivan', check_in: '2027-03-14' })
    expect(cleaned.services).toEqual(d.services)
  })

  it('reads phone numbers for wa.me', () => {
    expect(waNumber('+20 100 123 4567')).toBe('201001234567')
    expect(waNumber('0020 100 123 4567')).toBe('201001234567')
    expect(waNumber('123')).toBeNull()
    expect(waNumber(null)).toBeNull()
  })

  it('lists lines without a date or city plainly', () => {
    expect(serviceList([{ date: null, city: null, what: 'Sound and light' }])).toBe('• Sound and light')
    expect(serviceWhat('Guide [pricing-grid:guide] Luxor')).toBe('Guide Luxor')
  })

  it('a WhatsApp request (no email) is matched only by its reference', () => {
    const open = [{ id: 'w', reference: 'RQ-WWWWW', recipient_email: null, status: 'sent' }]
    expect(matchReply({ subject: 'Re: [RQ-WWWWW]', fromEmail: 'x@y.com' }, open)).toEqual({ id: 'w', by: 'reference' })
    expect(matchReply({ subject: 'hello', fromEmail: 'x@y.com' }, open)).toBeNull()
  })
})
