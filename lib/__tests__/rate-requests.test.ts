import { describe, it, expect } from 'vitest'
import {
  makeReference, referenceIn, replyDueAt, shownStatus, fillPlaceholders, buildEmail, DEFAULT_TEMPLATES,
  detailsProblem, cleanDetails, matchReply, bareAddress, groupStays, nameParts, suggestRooms, stayDetails, mealPlanWords,
  type RateRequestDetails, type StayLine,
} from '@/lib/rate-requests/core'

const sender = { agent_name: 'Mona', company_name: 'Demo Travel', company_phone: '+44 7700 900123' }
const details: RateRequestDetails = {
  check_in: '2027-03-14', check_out: '2027-03-17', nights: 3, guests: 3,
  room_details: '1 double room + 1 single room', meal_plan: 'Bed and breakfast',
}

describe('reference', () => {
  it('is RQ- and five unambiguous characters, found again in a reply subject', () => {
    const ref = makeReference()
    expect(ref).toMatch(/^RQ-[A-HJKMNP-Z2-9]{5}$/)
    expect(referenceIn(`Re: Availability and rate request [${ref}]`)).toBe(ref)
    expect(referenceIn(`RE: FW: something ${ref.toLowerCase()} thanks`)).toBe(ref)
    expect(referenceIn('Re: Availability and rate request')).toBeNull()
  })
})

describe('reply time (decision 6)', () => {
  const sent = new Date('2027-01-10T09:00:00Z')
  it('is 24 hours, or 4 when the trip starts within 7 days', () => {
    expect(replyDueAt(sent, '2027-03-01').toISOString()).toBe('2027-01-11T09:00:00.000Z')
    expect(replyDueAt(sent, '2027-01-15').toISOString()).toBe('2027-01-10T13:00:00.000Z')
    expect(replyDueAt(sent, null).toISOString()).toBe('2027-01-11T09:00:00.000Z')
  })
  it('a Sent request past its time reads No reply', () => {
    expect(shownStatus({ status: 'sent', reply_due_at: '2027-01-10T08:00:00Z' }, sent)).toBe('no_reply')
    expect(shownStatus({ status: 'sent', reply_due_at: '2027-01-11T08:00:00Z' }, sent)).toBe('sent')
    expect(shownStatus({ status: 'answered', reply_due_at: '2027-01-10T08:00:00Z' }, sent)).toBe('answered')
  })
})

describe('the email', () => {
  it('fills the hotel wording and puts the reference at the end of the subject, with no client name', () => {
    const e = buildEmail(DEFAULT_TEMPLATES.hotel, 'Old Cataract', details, sender, 'RQ-ABCDE')
    expect(e.subject).toBe('Availability and rate request — Sun 14 Mar 2027 to Wed 17 Mar 2027 [RQ-ABCDE]')
    expect(e.body).toContain('Dear Old Cataract reservations team')
    expect(e.body).toContain('Rooms: 1 double room + 1 single room')
    expect(e.body).toContain('Meal plan: Bed and breakfast')
    expect(e.body).toContain('Mona\nDemo Travel\n+44 7700 900123')
  })
  it('drops a line whose value is missing instead of sending "Meal plan:" empty, and never sends braces', () => {
    const e = buildEmail(DEFAULT_TEMPLATES.hotel, 'Old Cataract', { ...details, meal_plan: '' }, { ...sender, company_phone: '' }, 'RQ-ABCDE')
    expect(e.body).not.toMatch(/Meal plan:/)
    expect(e.body).not.toContain('{{')
    expect(fillPlaceholders('Hello {{unknown}} there', {})).toBe('Hello  there')
    expect(fillPlaceholders('Intro line:\nRooms: {{room_details}}', {})).toBe('Intro line:')
  })
  it('the cruise wording names nights and cabins', () => {
    const e = buildEmail(DEFAULT_TEMPLATES.cruise, 'Princess Sara', { ...details, room_details: '2 double cabins' }, sender, 'RQ-ABCDE')
    expect(e.body).toContain('Nights: 3')
    expect(e.body).toContain('Cabins: 2 double cabins')
  })
})

describe('details', () => {
  it('needs dates in order, guests and rooms', () => {
    expect(detailsProblem(details)).toBeNull()
    expect(detailsProblem({ ...details, check_out: '2027-03-14' })).toMatch(/after/)
    expect(detailsProblem({ ...details, guests: null })).toMatch(/guests/)
    expect(detailsProblem({ ...details, room_details: ' ' })).toMatch(/rooms/)
  })
  it('keeps only known, sane fields from the dialog and works out the nights', () => {
    const d = cleanDetails({ check_in: '2027-03-15', check_out: '2027-03-18', guests: '4', room_details: '  2  doubles ', evil: 'x', meal_plan: 5 }, details)
    expect(d).toEqual({ check_in: '2027-03-15', check_out: '2027-03-18', nights: 3, guests: 4, room_details: '2 doubles', meal_plan: 'Bed and breakfast' })
    expect(cleanDetails({ check_in: 'soon', guests: -2 }, details).check_in).toBe('2027-03-14')
    expect(cleanDetails({ guests: -2 }, details).guests).toBe(3)
  })
})

describe('matching a reply', () => {
  const open = [
    { id: 'a', reference: 'RQ-AAAAA', recipient_email: 'res@hotel.example.com', status: 'sent' },
    { id: 'b', reference: 'RQ-BBBBB', recipient_email: 'res@ship.example.com', status: 'no_reply' },
    { id: 'c', reference: 'RQ-CCCCC', recipient_email: 'res@ship.example.com', status: 'sent' },
  ]
  it('by the reference first', () => {
    expect(matchReply({ subject: 'Re: rates [RQ-BBBBB]', fromEmail: 'someone@else.example.com' }, open)).toEqual({ id: 'b', by: 'reference' })
  })
  it('an unknown reference matches nothing (not even by sender)', () => {
    expect(matchReply({ subject: 'Re: [RQ-ZZZZZ]', fromEmail: 'res@hotel.example.com' }, open)).toBeNull()
  })
  it('without a reference, by the sender only when one request to that address is waiting', () => {
    expect(matchReply({ subject: 'Our rates', fromEmail: 'RES@hotel.example.com' }, open)).toEqual({ id: 'a', by: 'sender' })
    expect(matchReply({ subject: 'Our rates', fromEmail: 'res@ship.example.com' }, open)).toBeNull()
  })
  it('reads the address out of "Name <address>"', () => {
    expect(bareAddress('Reservations <Res@Hotel.example.com>')).toBe('res@hotel.example.com')
  })
})

describe('the itinerary stays', () => {
  const line = (day: number, date: string, name: string, table: string, id: string): StayLine =>
    ({ day_number: day, date, city: 'Cairo', service_name: name, rate_table: table, rate_id: id, supplier_id: null, quantity: 3 })
  const lines = [
    line(1, '2027-03-21', 'Le Passage Cairo (standard | bb)', 'accommodation_rates', 'h1'),
    line(2, '2027-03-22', 'CROWN III (4N, standard)', 'nile_cruises', 'c1'),
    line(3, '2027-03-23', 'CROWN III (4N, standard)', 'nile_cruises', 'c1'),
    line(4, '2027-03-24', 'CROWN III (4N, standard)', 'nile_cruises', 'c1'),
    line(5, '2027-03-25', 'CROWN III (4N, standard)', 'nile_cruises', 'c1'),
    line(6, '2027-03-26', 'Le Passage Cairo (standard | bb)', 'accommodation_rates', 'h1'),
  ]
  it('one stay per run of nights; the same hotel again later is a second stay', () => {
    const stays = groupStays(lines)
    expect(stays.map(s => [s.kind, s.first_date, s.nights])).toEqual([
      ['hotel', '2027-03-21', 1], ['cruise', '2027-03-22', 4], ['hotel', '2027-03-26', 1],
    ])
    expect(new Set(stays.map(s => s.key)).size).toBe(3)
  })
  it('reads room type and board from the name, and suggests rooms for the party', () => {
    expect(nameParts('Le Passage Cairo (standard | bb)')).toEqual({ room_type: 'standard', board: 'bb' })
    expect(nameParts('CROWN III (4N, standard)')).toEqual({ room_type: 'standard', board: null })
    expect(mealPlanWords('bb')).toBe('Bed and breakfast')
    expect(suggestRooms(3, 'hotel', 'standard')).toBe('1 standard double room + 1 standard single room')
    expect(suggestRooms(4, 'cruise', null)).toBe('2 double cabins')
  })
  it('a hotel checks out the morning after its last night; a cruise lasts as its rate says', () => {
    const [hotel, cruise] = groupStays(lines)
    expect(stayDetails(hotel, 3, { room_type: 'standard', board: 'bb' })).toMatchObject({ check_in: '2027-03-21', check_out: '2027-03-22', nights: 1, meal_plan: 'Bed and breakfast' })
    expect(stayDetails(cruise, 3, { room_type: 'standard', board: null, nights: 4 })).toMatchObject({ check_in: '2027-03-22', check_out: '2027-03-26', nights: 4 })
  })
})
