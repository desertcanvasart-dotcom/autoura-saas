import { describe, it, expect } from 'vitest'
import { guestName, kindFor, roomingHash, roomingText, roomingWarnings, roomsOf, staysOf, suggestRooms, type StayLine, type Traveller } from '@/lib/rooming'

// docs/plans/ROOMING-LISTS.md

let seq = 0
const T = (first: string, last: string, o: Partial<Traveller> = {}): Traveller => ({
  id: `t${++seq}`, title: null, first_name: first, last_name: last, full_name: null, passenger_type: 'adult',
  date_of_birth: null, nationality: null, passport_number: null, is_lead_passenger: false, room_no: null, room_kind: null,
  meal_preference: null, mobility_requirements: null, special_requests: null, created_at: `2026-12-01T00:00:${String(seq).padStart(2, '0')}Z`, ...o,
})
const placed = (ts: Traveller[]) => {
  const plan = suggestRooms(ts)
  return ts.map(t => ({ ...t, ...plan.find(p => p.id === t.id)! }))
}

describe('suggesting rooms', () => {
  it('puts couples sharing a last name together, the rest in pairs, one single when odd', () => {
    const ts = [T('Anna', 'Berg', { is_lead_passenger: true }), T('Chris', 'Dale'), T('Ben', 'Berg'), T('Eve', 'Fox'), T('Gus', 'Hall')]
    const { rooms } = roomsOf(placed(ts))
    expect(rooms.map(r => [r.kind, r.guests.map(g => g.first_name)])).toEqual([
      ['double', ['Anna', 'Ben']], ['twin', ['Chris', 'Eve']], ['single', ['Gus']],
    ])
  })

  it('puts children with a parent of their name, and a baby does not make the room bigger', () => {
    const ts = [T('Anna', 'Berg', { is_lead_passenger: true }), T('Ben', 'Berg'), T('Cleo', 'Berg', { passenger_type: 'child' }), T('Dan', 'Berg', { passenger_type: 'infant' }), T('Eve', 'Fox')]
    const { rooms } = roomsOf(placed(ts))
    expect(rooms.map(r => [r.kind, r.guests.length])).toEqual([['triple', 4], ['single', 1]])
  })

  it('a child with no parent of the same name goes with the lead traveller', () => {
    const ts = [T('Anna', 'Berg', { is_lead_passenger: true }), T('Zoe', 'Lane', { passenger_type: 'child' })]
    expect(roomsOf(placed(ts)).rooms.map(r => r.kind)).toEqual(['twin'])
    expect(kindFor([T('a', 'x'), T('b', 'x'), T('c', 'y'), T('d', 'y')])).toBe('family')
  })
})

describe('names', () => {
  it('a missing or placeholder name is "Guest n (name to come)"', () => {
    expect(guestName(T('', ''), 3)).toBe('Guest 3 (name to come)')
    expect(guestName(T('TBC', ''), 2)).toBe('Guest 2 (name to come)')
    expect(guestName(T('Anna', 'Berg', { title: 'Mrs' }), 1)).toBe('Mrs Anna Berg')
  })
})

const line = (o: Partial<StayLine>): StayLine => ({
  id: `l${++seq}`, supplier_id: 'h1', supplier_name: 'Demo Palace', supplier_type: 'hotel', service_date: '2027-03-14',
  status: 'accepted', confirmation_number: null, rooming_sent_at: null, rooming_sent_hash: null, ...o,
})

describe('stays', () => {
  it('one stay per run of nights with the same hotel; check-out the morning after the last night', () => {
    const stays = staysOf([
      line({}), line({ service_date: '2027-03-15', confirmation_number: 'C-77' }),
      line({ supplier_id: 's2', supplier_name: 'Demo Ship', supplier_type: 'cruise', service_date: '2027-03-16' }),
      line({ supplier_id: 's2', supplier_name: 'Demo Ship', supplier_type: 'cruise', service_date: '2027-03-17' }),
      line({ service_date: '2027-03-20' }),
      line({ supplier_type: 'guide', service_date: '2027-03-14' }),
      line({ supplier_id: 'h9', service_date: '2027-03-21', status: 'cancelled' }),
    ])
    expect(stays.map(s => [s.kind, s.name, s.check_in, s.check_out, s.nights, s.confirmation])).toEqual([
      ['hotel', 'Demo Palace', '2027-03-14', '2027-03-16', 2, 'C-77'],
      ['cruise', 'Demo Ship', '2027-03-16', '2027-03-18', 2, null],
      ['hotel', 'Demo Palace', '2027-03-20', '2027-03-21', 1, null],
    ])
  })

  it('counts as sent only when every night was', () => {
    const [half] = staysOf([line({ rooming_sent_at: '2026-12-01T00:00:00Z', rooming_sent_hash: 'x' }), line({ service_date: '2027-03-15' })])
    expect(half.sent_at).toBeNull()
    const [all] = staysOf([line({ rooming_sent_at: '2026-12-02T00:00:00Z', rooming_sent_hash: 'x' }), line({ service_date: '2027-03-15', rooming_sent_at: '2026-12-01T00:00:00Z', rooming_sent_hash: 'x' })])
    expect(all).toMatchObject({ sent_at: '2026-12-01T00:00:00Z', sent_hash: 'x' })
  })
})

describe('the list', () => {
  const ts = placed([
    T('Anna', 'Berg', { is_lead_passenger: true, title: 'Mrs', nationality: 'Swedish', passport_number: 'P123', meal_preference: 'Vegetarian', medical_conditions: 'x' } as Partial<Traveller>),
    T('Ben', 'Berg'), T('', '', { passenger_type: 'child', date_of_birth: '2019-05-01' }),
  ])
  const [stay] = staysOf([line({}), line({ service_date: '2027-03-15', confirmation_number: 'C-77' })])
  const { rooms, unplaced } = roomsOf(ts)

  it('says the dates, the rooms and the requests, without passports unless ticked', () => {
    const text = roomingText(stay, rooms, { passports: false, reference: 'BK-DEMO-1' }, 'Demo Tours')
    expect(text).toBe([
      'Rooming list: Demo Palace', 'Our reference: BK-DEMO-1', 'Your confirmation: C-77',
      'Check-in: Sun 14 Mar 2027', 'Check-out: Tue 16 Mar 2027 (2 nights)', '1 room, 3 guests', '',
      'Room 1: Triple', '  Mrs Anna Berg', '  Ben Berg', '  Guest 3 (name to come) (child, born 2019-05-01)', '',
      'Requests:', '  Mrs Anna Berg: Vegetarian', '', 'Demo Tours',
    ].join('\n'))
    expect(roomingText(stay, rooms, { passports: true, reference: null }, null)).toContain('Mrs Anna Berg (Swedish, passport P123)')
  })

  it('changes its fingerprint when a name or room changes, not when a request does', () => {
    const h = roomingHash(stay, rooms)
    const renamed = roomsOf(ts.map(t => (t.first_name === 'Ben' ? { ...t, first_name: 'Benny' } : t))).rooms
    const asked = roomsOf(ts.map(t => (t.first_name === 'Ben' ? { ...t, special_requests: 'High floor' } : t))).rooms
    expect(roomingHash(stay, renamed)).not.toBe(h)
    expect(roomingHash(stay, asked)).toBe(h)
  })

  it('warns about names to come and travellers not in a room', () => {
    expect(roomingWarnings(rooms, unplaced)).toEqual(['1 name is still to come.'])
    expect(roomingWarnings(rooms, [T('X', 'Y')])).toContain('1 traveller is not in a room yet.')
  })
})
