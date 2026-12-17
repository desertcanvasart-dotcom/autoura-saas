import { describe, it, expect } from 'vitest'
import { addDaysIso, addMonthsIso, tripChecks, type TripBooking, type TripFacts, type TripFlight, type TripLine, type TripTraveller } from '@/lib/trip-check/rules'
import { CHECK_FINE, checkText } from '@/lib/trip-check/text'

// Both directions matter: what must be raised, and what must not. A list that
// cries wolf is ignored, which is the same as having none.

const TODAY = '2026-09-01'
const trip = (inDays: number, over: Partial<TripBooking> = {}): TripBooking => ({
  id: 'b1', status: 'confirmed', start_date: addDaysIso(TODAY, inDays), end_date: addDaysIso(TODAY, inDays + 8),
  num_travelers: 2, itinerary_id: 'i1', balance_due: 0, payment_deadline: null, ...over,
})
const traveller = (id: string, over: Partial<TripTraveller> = {}): TripTraveller => ({ id, passport_number: 'X1', date_of_birth: '1990-01-01', passport_expiry: '2035-01-01', ...over })
const line = (supplier_type: string, over: Partial<TripLine> = {}): TripLine => ({ id: supplier_type, status: 'accepted', supplier_type, service_date: null, service_time: '08:00', pickup_location: 'Hotel', ...over })
const flight = (direction: 'arrival' | 'departure', over: Partial<TripFlight> = {}): TripFlight => ({ direction, flight_number: 'MS777', flight_date: '2026-09-20', flight_time: '14:30:00', ...over })
const facts = (over: Partial<TripFacts> = {}): TripFacts => ({
  travellers: [traveller('t1'), traveller('t2')], flights: [flight('arrival'), flight('departure')], lines: [line('hotel'), line('guide'), line('transport')],
  resources: [], itinerary: { assigned_guide_id: null, assigned_vehicle_id: null }, clashes: [], ...over,
})
const states = (b: TripBooking, f: TripFacts = facts()) => Object.fromEntries(tripChecks(b, f, TODAY).map(c => [c.type, c.state]))
/** The state of one check, so many days before the trip. */
const at = (type: string, f: Partial<TripFacts>, ...days: number[]) => days.map(d => states(trip(d), facts(f))[type])

describe('which trips', () => {
  it('a trip with everything arranged has nothing to do', () => {
    expect(new Set(Object.values(states(trip(2))))).toEqual(new Set(['ok']))
  })
  it('cancelled, completed and ended trips are not checked', () => {
    expect(states(trip(5, { status: 'cancelled' }))).toEqual({})
    expect(states(trip(5, { status: 'completed' }))).toEqual({})
    expect(states(trip(-20))).toEqual({})
  })
  it('a trip waiting for its deposit shows only the deposit', () => {
    const c = tripChecks(trip(90, { status: 'pending_deposit', balance_due: 900 }), facts({ travellers: [] }), TODAY)
    expect(c.map(x => [x.type, x.state])).toEqual([['balance_due', 'due']])
    expect(checkText(c[0].type, c[0].detail)).toBe('Deposit not paid yet')
  })
})

describe('the balance', () => {
  const owed = (inDays: number | null, start = 100) => states(trip(start, { balance_due: 500, payment_deadline: inDays === null ? null : addDaysIso(TODAY, inDays) })).balance_due
  it('is due 14 days before its deadline and late on it', () => {
    expect([owed(15), owed(14), owed(1), owed(0), owed(-3)]).toEqual(['later', 'due', 'due', 'late', 'late'])
  })
  it('with no deadline, follows the departure', () => {
    expect([owed(null, 15), owed(null, 14), owed(null, 7)]).toEqual(['later', 'due', 'late'])
  })
})

describe('travellers', () => {
  it('a booking with nobody entered is raised (it used to look fine)', () => {
    expect(at('travellers_missing', { travellers: [] }, 61, 60, 31, 30)).toEqual(['later', 'due', 'due', 'late'])
    expect(checkText('travellers_missing', { entered: 0, expected: 2 })).toBe('No travellers entered yet')
  })
  it('a passport number and a birth date are both needed', () => {
    const t = (over: Partial<TripTraveller>) => ({ travellers: [traveller('t1'), traveller('t2', over)] })
    expect(at('details_missing', t({ passport_number: '  ' }), 61, 60, 21)).toEqual(['later', 'due', 'late'])
    expect(at('details_missing', t({ date_of_birth: null }), 40)).toEqual(['due'])
  })
  it('a passport must run six months past the trip, however far away it is', () => {
    const b = trip(200, { end_date: '2027-08-31' })
    const expiring = (d: string) => states(b, facts({ travellers: [traveller('t1'), traveller('t2', { passport_expiry: d })] })).passport_expiring
    expect(addMonthsIso('2027-08-31', 6)).toBe('2028-02-29')
    expect([expiring('2028-02-28'), expiring('2028-02-29')]).toEqual(['late', 'ok'])
  })
  it('an unknown expiry date is not called fine', () => {
    expect(states(trip(40), facts({ travellers: [traveller('t1'), traveller('t2', { passport_expiry: null })] }))).not.toHaveProperty('passport_expiring')
  })
  it('needs are raised without saying what they are, and "none" is not one', () => {
    const f = facts({ travellers: [traveller('t1', { medical_conditions: 'Diabetic' }), traveller('t2', { meal_preference: 'None' })] })
    const c = tripChecks(trip(20), f, TODAY).find(x => x.type === 'traveller_needs')!
    expect(c).toMatchObject({ state: 'due', detail: { count: 1 } })
    expect(JSON.stringify(c)).not.toContain('Diabetic')
  })
})

describe('suppliers', () => {
  const one = (type: string, status: string) => ({ lines: [line(type, { status })] })
  it('follow the timings of the plan', () => {
    expect(at('stay_not_asked', one('cruise', 'pending'), 300, 61, 60)).toEqual(['due', 'due', 'late'])
    expect(at('stay_not_confirmed', one('hotel', 'requested'), 61, 60, 30)).toEqual(['later', 'due', 'late'])
    expect(at('guide_not_asked', one('guide', 'pending'), 31, 30, 14)).toEqual(['later', 'due', 'late'])
    expect(at('car_not_confirmed', one('transport', 'contacted'), 15, 14, 5)).toEqual(['later', 'due', 'late'])
  })
  it('a refusal or no answer is late at once', () => {
    expect(at('supplier_declined', one('restaurant', 'declined'), 200)).toEqual(['late'])
    expect(at('supplier_declined', one('hotel', 'no_response'), 200)).toEqual(['late'])
  })
  it('a guide or car given under Operations counts, on its own days only', () => {
    const b = trip(10)
    const day = addDaysIso(TODAY, 11)
    const f = (type: string, date: string) => facts({
      lines: [line('guide', { status: 'pending', service_date: day }), line('transport', { status: 'pending', service_date: day })],
      resources: [{ resource_type: type, start_date: date, end_date: date, status: 'confirmed' }],
    })
    expect(states(b, f('guide', day))).toMatchObject({ guide_not_confirmed: 'ok', car_not_asked: 'late' })
    expect(states(b, f('guide', addDaysIso(day, 1))).guide_not_asked).toBe('late')
    expect(states(b, f('vehicle', day)).car_not_confirmed).toBe('ok')
  })
  it('the itinerary’s own guide counts too', () => {
    expect(states(trip(10), facts({ ...one('guide', 'pending'), itinerary: { assigned_guide_id: 'g', assigned_vehicle_id: null } })).guide_not_confirmed).toBe('ok')
  })
  it('a car needs its time and its pickup place', () => {
    const f = { lines: [line('transport', { service_time: null })] }
    expect(at('service_details_missing', f, 8, 7, 3)).toEqual(['later', 'due', 'late'])
    expect(at('service_details_missing', { lines: [line('transport', { pickup_location: ' ' })] }, 3)).toEqual(['late'])
  })
  it('during the trip only what is still to come is checked', () => {
    const b = trip(-2)
    const f = (d: number) => facts({ travellers: [], lines: [line('transport', { status: 'pending', service_date: addDaysIso(TODAY, d) })] })
    expect(states(b, f(1))).toMatchObject({ car_not_asked: 'late' })
    expect(states(b, f(1))).not.toHaveProperty('travellers_missing')
    expect(states(b, f(-1))).not.toHaveProperty('car_not_asked')
  })
  it('a single service opens on its own line', () => {
    const c = tripChecks(trip(10), facts(one('guide', 'pending')), TODAY).find(x => x.type === 'guide_not_asked')!
    expect(c.href).toBe('/bookings/b1?tab=suppliers&line=guide')
  })
  it('with no services listed, a missing guide is read off the itinerary', () => {
    expect(at('no_guide', { lines: [] }, 31, 30, 14)).toEqual(['later', 'due', 'late'])
    expect(states(trip(10), facts({ lines: [], resources: [{ resource_type: 'guide', start_date: TODAY, end_date: null }] }))).not.toHaveProperty('no_guide')
  })
  it('someone on two trips is raised at once', () => {
    expect(at('double_booked', { clashes: [{ name: 'Sara', trip: 'ITN-2', dates: '' }] }, 100, 14)).toEqual(['due', 'late'])
  })
})

describe('flights', () => {
  it('are asked for from 30 days before, late from 7', () => {
    expect(at('flights_missing', { flights: [] }, 31, 30, 7)).toEqual(['later', 'due', 'late'])
  })
  it('a flight without its number, date or time is not complete', () => {
    const c = tripChecks(trip(20), facts({ flights: [flight('arrival'), flight('departure', { flight_time: null })] }), TODAY).find(x => x.type === 'flights_missing')!
    expect(checkText(c.type, c.detail)).toBe('The departure flight is missing or not complete')
    expect(c.href).toBe('/bookings/b1#flights')
  })
  it('once they have arrived only the departure is asked for', () => {
    expect(states(trip(-2), facts({ flights: [flight('departure')] })).flights_missing).toBe('ok')
    expect(states(trip(-2), facts({ flights: [flight('arrival')] })).flights_missing).toBe('late')
  })
})

describe('what could not be read', () => {
  it('is left out: not missing, and not fine', () => {
    expect(states(trip(5), { travellers: null, flights: null, lines: null, resources: null, itinerary: null, clashes: null })).toEqual({ balance_due: 'ok' })
    const c = states(trip(5), facts({ lines: [line('guide', { status: 'pending' }), line('hotel', { status: 'pending' })], resources: null }))
    expect(c).toHaveProperty('stay_not_asked')
    expect(c).not.toHaveProperty('guide_not_asked')
  })
})

describe('the mark behind "not needed"', () => {
  const sig = (lines: TripLine[]) => tripChecks(trip(10), facts({ lines }), TODAY).find(c => c.type === 'guide_not_asked')!.detail.sig
  const a = line('guide', { id: 'a', status: 'pending' }); const b = line('guide', { id: 'b', status: 'pending' })
  it('holds whatever order the lines come in, and ends when one more is open', () => {
    expect(sig([a, b])).toBe(sig([b, a]))
    expect(sig([a, b])).not.toBe(sig([a]))
  })
})

it('every check has words for when it is fine', () => {
  expect(Object.values(CHECK_FINE).every(Boolean)).toBe(true)
})
