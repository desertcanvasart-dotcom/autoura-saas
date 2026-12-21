import { describe, it, expect } from 'vitest'
import { matchBookingLines, confirmedCostOf, type BookingLineRow } from '@/lib/documents/booking-line-match'
import { syncSupplierDocuments, type PlanDay } from '@/lib/documents/plan-supplier-documents'
import { priceChangeFor, priceChangeNote } from '@/lib/documents/refresh-drafts'

// The one place a price changes for a trip is the booking's Confirmed cost.
// Documents follow it, and a trip saved again after booking (new service ids,
// the link lost) still finds its lines by day, kind and name.

const guide = (id: string, name = 'Spanish (egyptologist)') => ({
  id, service_type: 'guide', service_name: name, description: '[pricing-grid:guide] x', supplier_id: null,
  quantity: 1, supplier_currency: 'EGP', supplier_cost_original: 3500, exchange_rate_used: 0.02, total_cost: 70,
})
const meal = (id: string) => ({
  id, service_type: 'meal', service_name: 'lunch - Demo Restaurant (Cairo)', description: '[pricing-grid:meals] x', supplier_id: null,
  quantity: 5, supplier_currency: 'EGP', supplier_cost_original: 590, exchange_rate_used: 0.02, total_cost: 59,
})
const days: PlanDay[] = [
  { day_number: 1, date: '2027-01-02', city: 'Cairo', overnight_city: null, services: [guide('g1'), meal('m1')] },
  { day_number: 2, date: '2027-01-03', city: 'Cairo', overnight_city: null, services: [guide('g2')] },
]
const line = (over: Partial<BookingLineRow>): BookingLineRow => ({
  itinerary_service_id: null, service_date: '2026-12-16', service_description: 'Spanish (egyptologist)', supplier_type: 'guide',
  confirmed_cost: null, cost_currency: 'EGP', status: 'pending', service_time: null, pickup_location: null, dropoff_location: null,
  assigned_vehicle_plate: null, assigned_guide_name: null, assigned_guide_phone: null, driver_note: null, ...over,
})

describe('the booking line for each trip service', () => {
  it('the link first', () => {
    const m = matchBookingLines(days, [line({ itinerary_service_id: 'g2', service_date: '2030-01-01', confirmed_cost: 1 })], '2026-12-16')
    expect(Object.keys(m)).toEqual(['g2'])
  })

  it('a lost link: the same day of the trip, kind and name, even after the trip moved dates', () => {
    // Booked for 16–17 Dec, the trip since moved to 2–3 Jan and saved again.
    const m = matchBookingLines(days, [
      line({ service_date: '2026-12-16', confirmed_cost: 3000, pickup_location: 'Hotel lobby' }),
      line({ service_date: '2026-12-17' }),
      line({ service_date: '2026-12-16', supplier_type: 'restaurant', service_description: 'Lunch - Demo  Restaurant (Cairo)' }),
    ], '2026-12-16')
    expect(m.g1?.confirmed_cost).toBe(3000)
    expect(m.g1?.pickup_location).toBe('Hotel lobby')
    expect(m.g2?.service_date).toBe('2026-12-17')
    expect(m.m1?.supplier_type).toBe('restaurant')
  })

  it('two equal candidates: neither is guessed; a cancelled line is never used', () => {
    const twoGuides: PlanDay[] = [{ ...days[0], services: [guide('a'), guide('b')] }]
    expect(matchBookingLines(twoGuides, [line({}), line({})], '2026-12-16')).toEqual({})
    expect(matchBookingLines(days, [line({ status: 'cancelled', confirmed_cost: 1 })], '2026-12-16')).toEqual({})
    expect(matchBookingLines(days, [line({})], null)).toEqual({})
  })

  it('a confirmed cost, in its own currency', () => {
    expect(confirmedCostOf(line({ confirmed_cost: '3000.004' }), 'EUR')).toEqual({ amount: 3000, currency: 'EGP' })
    expect(confirmedCostOf(line({ confirmed_cost: 50, cost_currency: null }), 'eur')).toEqual({ amount: 50, currency: 'EUR' })
    expect(confirmedCostOf(line({ confirmed_cost: null }), 'EUR')).toBeNull()
    expect(confirmedCostOf(undefined, 'EUR')).toBeNull()
  })
})

describe('documents use the confirmed cost', () => {
  const itinerary = { id: 'it1', client_name: 'Demo', num_adults: 5, currency: 'EUR', start_date: '2027-01-02' }
  const sync = (serviceLines: Record<string, BookingLineRow>, existing: never[] = []) =>
    syncSupplierDocuments({ tenantId: 't1', itinerary, days, suppliers: {}, existing, documentTypes: null, serviceLines })
  const guideDoc = (p: ReturnType<typeof sync>) => p.create.find(d => d.document_type === 'guide_assignment')!

  it('the guide agreed 3,000 for day 1: the assignment reads 6,500 in EGP', () => {
    const doc = guideDoc(sync({ g1: line({ confirmed_cost: 3000 }) }))
    expect(doc.currency).toBe('EGP')
    expect(doc.total_cost).toBe(6500)
    expect((doc.services as Array<{ total_cost: number }>).map(s => s.total_cost)).toEqual([3000, 3500])
  })

  it('a confirmed cost in another currency leaves the trip price', () => {
    expect(guideDoc(sync({ g1: line({ confirmed_cost: 60, cost_currency: 'EUR' }) })).total_cost).toBe(7000)
  })

  it('a sent document is never changed; it is reported with both amounts', () => {
    const made = guideDoc(sync({}))
    const sent = { ...made, id: 'd1', document_number: 'GA-1', status: 'sent', synced_hash: 'x' }
    const plan = sync({ g1: line({ confirmed_cost: 3000 }) }, [sent as never])
    expect(plan.update).toEqual([])
    expect(plan.priceChanged).toEqual([{ id: 'd1', document_number: 'GA-1', was: { currency: 'EGP', total: 7000 }, now: { currency: 'EGP', total: 6500 } }])
    expect(sync({}, [sent as never]).priceChanged).toEqual([])
  })

  it('the document page finds its own change, and says it', async () => {
    const get = (async () => new Response(JSON.stringify({ priceChanged: [{ id: 'd1', was: { currency: 'EGP', total: 7000 }, now: { currency: 'EGP', total: 6500 } }] }))) as never
    const c = await priceChangeFor('it1', 'd1', get)
    expect(c && priceChangeNote(c)).toBe('This document says EGP 7,000; the trip and its booking now say EGP 6,500.')
    expect(await priceChangeFor('it1', 'other', get)).toBeNull()
    expect(await priceChangeFor('it1', 'd1', (async () => new Response('', { status: 403 })) as never)).toBeNull()
  })
})
