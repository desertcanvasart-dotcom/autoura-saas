import { describe, it, expect } from 'vitest'
import { addMonths, pastClient, pastClientList, readUpload, planUpload, sheetDate, type PastClientFacts } from '../past-clients'

const TODAY = '2026-12-18'
const base = (o: Partial<PastClientFacts> = {}): PastClientFacts => ({
  id: 'c1', name: 'Demo Person', email: 'demo@example.com', phone: null, language: 'en', status: 'active', client_type: 'individual',
  is_travel_agent: false, do_not_contact: false, past_client_written_at: null, last_trip_ended_on: null, last_trip_note: null,
  bookings: [], cases: [], blocked: false, ...o,
})

describe('addMonths', () => {
  it('keeps the day, or takes the month\'s last day', () => {
    expect(addMonths('2026-01-15', 11)).toBe('2026-12-15')
    expect(addMonths('2025-03-31', 11)).toBe('2026-02-28')
    expect(addMonths('2024-12-18', 12)).toBe('2025-12-18')
  })
})

describe('who is due', () => {
  it('a trip that ended 11 months ago is due; a newer one is coming', () => {
    const p = pastClient(base({ bookings: [{ end_date: '2026-01-10', status: 'confirmed' }] }), TODAY)!
    expect(p).toMatchObject({ reason: 'trip', since: '2026-01-10', due_on: '2026-12-10', due: true })
    const q = pastClient(base({ bookings: [{ end_date: '2026-05-01', status: 'completed' }] }), TODAY)!
    expect(q).toMatchObject({ due_on: '2027-04-01', due: false })
  })

  it('the latest trip counts, whether booked here or from the upload; cancelled ones do not', () => {
    const p = pastClient(base({
      last_trip_ended_on: '2025-10-01', last_trip_note: 'Nile cruise',
      bookings: [{ end_date: '2024-04-01', status: 'confirmed' }, { end_date: '2026-03-01', status: 'cancelled' }],
    }), TODAY)!
    expect(p).toMatchObject({ since: '2025-10-01', due_on: '2026-09-01', due: true, note: 'Nile cruise' })
  })

  it('an enquiry lost for timing is due 10 months after closing; lost on price is not', () => {
    const timing = pastClient(base({ cases: [{ closed_as: 'lost', closed_at: '2026-02-01T10:00:00Z', lost_reason: 'not_travelling' }] }), TODAY)!
    expect(timing).toMatchObject({ reason: 'lost', since: '2026-02-01', due_on: '2026-12-01', due: true })
    expect(pastClient(base({ cases: [{ closed_as: 'lost', closed_at: '2026-02-01T10:00:00Z', lost_reason: 'too_expensive' }] }), TODAY)).toBeNull()
    expect(pastClient(base({ cases: [{ closed_as: 'not_enquiry', closed_at: '2026-02-01T10:00:00Z', lost_reason: 'spam' }] }), TODAY)).toBeNull()
  })

  it('never more than once in 12 months', () => {
    const p = pastClient(base({ bookings: [{ end_date: '2025-01-10', status: 'confirmed' }], past_client_written_at: '2026-06-01T09:00:00Z' }), TODAY)!
    expect(p).toMatchObject({ due_on: '2027-06-01', due: false })
  })

  it('leaves out who asked to stop, is blocked, is a partner, has an open enquiry or a trip not over', () => {
    const trip = { bookings: [{ end_date: '2025-01-10', status: 'confirmed' }] }
    expect(pastClient(base({ ...trip, do_not_contact: true }), TODAY)).toBeNull()
    expect(pastClient(base({ ...trip, blocked: true }), TODAY)).toBeNull()
    expect(pastClient(base({ ...trip, status: 'blocked' }), TODAY)).toBeNull()
    expect(pastClient(base({ ...trip, is_travel_agent: true }), TODAY)).toBeNull()
    expect(pastClient(base({ ...trip, client_type: 'agent' }), TODAY)).toBeNull()
    expect(pastClient(base({ ...trip, cases: [{ closed_as: null, closed_at: null, lost_reason: null }] }), TODAY)).toBeNull()
    expect(pastClient(base({ bookings: [...trip.bookings, { end_date: '2027-03-01', status: 'confirmed' }] }), TODAY)).toBeNull()
    expect(pastClient(base(), TODAY)).toBeNull()
  })

  it('lists who is due first, longest waiting first', () => {
    const list = pastClientList([
      base({ id: 'later', bookings: [{ end_date: '2026-06-01', status: 'confirmed' }] }),
      base({ id: 'recent', bookings: [{ end_date: '2026-01-15', status: 'confirmed' }] }),
      base({ id: 'old', bookings: [{ end_date: '2024-05-01', status: 'confirmed' }] }),
    ], TODAY)
    expect(list.map(p => p.id)).toEqual(['old', 'recent', 'later'])
  })
})

describe('the upload', () => {
  it('reads dates written several ways and refuses others', () => {
    expect(sheetDate('2025-03-14')).toBe('2025-03-14')
    expect(sheetDate('14/03/2025')).toBe('2025-03-14')
    expect(sheetDate('14.3.2025')).toBe('2025-03-14')
    expect(sheetDate('31/02/2025')).toBeNull()
    expect(sheetDate('March 2025')).toBeNull()
  })

  it('reads rows, splits a full name, and names what it cannot read', () => {
    const { rows, problems } = readUpload([
      { 'First name': 'Anna', 'Last name': 'Demo', Email: 'Anna@Example.com', 'Last trip ended on': '14/03/2025', 'Last trip note': 'Cairo and Luxor' },
      { Name: 'Ben Sample', Phone: '+44 7700 900123', 'Last trip': '2025-10-02' },
      { Name: 'No Date', Email: 'nodate@example.com' },
      { Name: 'Nobody' , 'Last trip': '2025-10-02' },
      { Name: 'Future', Email: 'f@example.com', 'Last trip': '2027-01-01' },
    ], TODAY)
    expect(rows.map(r => [r.first_name, r.last_name, r.email, r.last_trip_ended_on])).toEqual([
      ['Anna', 'Demo', 'anna@example.com', '2025-03-14'],
      ['Ben', 'Sample', null, '2025-10-02'],
    ])
    expect(rows[0].last_trip_note).toBe('Cairo and Luxor')
    expect(problems).toEqual([
      { line: 4, problem: 'No last trip date' },
      { line: 5, problem: 'No email or phone' },
      { line: 6, problem: 'The trip has not ended yet' },
    ])
  })

  it('matches people already in Autoura by email or phone, and keeps the newest trip', () => {
    const { rows } = readUpload([
      { Name: 'Anna Demo', Email: 'anna@example.com', 'Last trip': '2025-03-14' },
      { Name: 'Ben Sample', Phone: '07700 900123', 'Last trip': '2025-10-02' },
      { Name: 'Cleo New', Email: 'cleo@example.com', 'Last trip': '2024-04-01' },
      { Name: 'Cleo New', Email: 'cleo@example.com', 'Last trip': '2025-04-01' },
      { Name: 'Dan Old', Email: 'dan@example.com', 'Last trip': '2023-01-01' },
    ], TODAY)
    const plan = planUpload(rows, [
      { id: 'a', email: 'anna@example.com', phone: null, whatsapp: null, last_trip_ended_on: null },
      { id: 'b', email: null, phone: null, whatsapp: '+7700900123', last_trip_ended_on: null },
      { id: 'd', email: 'dan@example.com', phone: null, whatsapp: null, last_trip_ended_on: '2024-01-01' },
    ])
    expect(plan.update.map(u => u.id).sort()).toEqual(['a', 'b'])
    expect(plan.add.map(r => [r.email, r.last_trip_ended_on])).toEqual([['cleo@example.com', '2025-04-01']])
    expect(plan.same).toBe(2)
  })
})
