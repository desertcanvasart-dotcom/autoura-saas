import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { financePeriod, financeReport, type FinanceInput, type FinBooking, type FinLine } from '@/lib/reports/finance'

const today = '2026-12-18'
const booking = (o: Partial<FinBooking> = {}): FinBooking => ({
  id: 'b1', booking_number: 'BK-1', itinerary_id: 't1', trip_name: 'Nile', client_name: 'Ana', booking_date: '2026-12-10',
  created_at: '2026-12-10', start_date: '2027-03-01', status: 'confirmed', total_amount: 1000, currency: 'EUR',
  deposit_amount: 250, total_paid: 250, payment_deadline: '2027-01-20', ...o,
})
const line = (o: Partial<FinLine> = {}): FinLine => ({
  id: 'l1', booking_id: 'b1', itinerary_service_id: 's1', supplier_name: 'Hotel A', supplier_type: 'hotel',
  service_date: '2027-03-01', quoted_cost: 5000, confirmed_cost: null, cost_currency: 'EGP', status: 'pending', ...o,
})
// 50 EGP to the euro; anything else has no rate.
const convert: FinanceInput['convert'] = (a, c) => c === 'EUR' ? a : c === 'EGP' ? a / 50 : null
const run = (o: Partial<FinanceInput> = {}) => financeReport({
  currency: 'EUR', from: '2026-01-01', to: today, previousFrom: '2025-01-01', previousTo: '2025-12-18', today,
  bookings: [booking()], payments: [{ booking_id: 'b1', amount: 250, currency: 'EUR', payment_type: 'deposit', status: 'received', payment_date: '2026-12-11' }],
  lines: [line()], expenses: [], services: [{ id: 's1', itinerary_id: 't1', total_cost: 100 }, { id: 's2', itinerary_id: 't1', total_cost: 40 }],
  commissions: [], invoices: [], convert, ...o,
})

describe('the Finance page counts the money of the bookings', () => {
  it('sold, received, still owed both ways', () => {
    const r = run()
    expect(r.sold).toEqual({ total: 1000, trips: 1, previous: null })
    expect(r.received.total).toBe(250)
    expect(r.owedByCustomers.total).toBe(750)
    expect(r.comingIn[0]).toMatchObject({ kind: 'balance', due: '2027-01-20', late: false })
    expect(r.owedToSuppliers.byCurrency).toEqual([{ currency: 'EGP', amount: 5000 }])
    expect(r.owedToSuppliers.approx).toBe(100)
    expect(r.goingOut.map(w => w.key)).toEqual(['later'])
  })

  it('a line marked settled (paid before Autoura) is no longer owed, but still costs the trip', () => {
    const r = run({ lines: [line({ pay_settled_at: '2026-12-18T10:00:00Z' })] })
    expect(r.owedToSuppliers.byCurrency).toEqual([])
    expect(r.goingOut).toEqual([])
    expect(r.trips[0].costs).toBe(140)
  })

  it('a trip costs its supplier lines plus the services no line covers, never both', () => {
    const t = run().trips[0]
    // Hotel A's line (5,000 EGP = 100) stands for service s1; s2 (40) has no line.
    expect(t).toMatchObject({ sold: 1000, costs: 140, profit: 860, margin: 86, estimated: true })
  })

  it('a paid supplier is no longer owed, and what was paid is the cost', () => {
    const r = run({ expenses: [{ itinerary_id: 't1', amount: 4500, currency: 'EGP', status: 'paid', payment_date: '2026-12-12', expense_date: null, booking_supplier_status_id: 'l1' }] })
    expect(r.owedToSuppliers.lines).toBe(0)
    expect(r.trips[0].costs).toBe(130)
    expect(r.months.find(m => m.month === '2026-12')?.out).toBe(90)
  })

  it('an expense with no trip is never read, and a tip on the trip is a cost', () => {
    const r = run({ expenses: [{ itinerary_id: 't1', amount: 10, currency: 'EUR', status: 'paid', payment_date: '2026-12-12', expense_date: null, booking_supplier_status_id: null }] })
    expect(r.trips[0].costs).toBe(150)
    const route = readFileSync(join(process.cwd(), 'app/api/reports/finance/route.ts'), 'utf8')
    expect(route).toMatch(/from\('expenses'\)[\s\S]{0,200}\.in\('itinerary_id', ids\)/)
  })

  it('a deposit not paid, a late balance and a cancelled booking', () => {
    const r = run({
      bookings: [booking({ total_paid: 0 }), booking({ id: 'b2', payment_deadline: '2026-12-01', total_paid: 250 }), booking({ id: 'b3', status: 'cancelled' })],
      payments: [],
    })
    expect(r.comingIn.map(c => [c.bookingId, c.kind, c.late])).toEqual([['b2', 'balance', true], ['b1', 'deposit', false]])
    expect(r.owedByCustomers.late).toBe(1)
    expect(r.sold.trips).toBe(2)
  })

  it('an amount with no rate is left out and counted, never added at face value', () => {
    const r = run({ lines: [line({ cost_currency: 'USD', quoted_cost: 300 })] })
    expect(r.owedToSuppliers.approx).toBe(0)
    expect(r.leftOut).toBeGreaterThan(0)
  })

  it('a supplier line with no price is flagged on its trip', () => {
    expect(run({ lines: [line({ quoted_cost: null })] }).trips[0].unpriced).toBe(1)
  })

  it('compares with the same stretch before', () => {
    expect(financePeriod('ytd', today)).toEqual({ from: '2026-01-01', previousFrom: '2025-01-01', previousTo: '2025-12-18' })
    expect(financePeriod('30d', today)).toEqual({ from: '2026-11-19', previousFrom: '2026-10-20', previousTo: '2026-11-18' })
    const r = run({ bookings: [booking(), booking({ id: 'b0', booking_date: '2025-06-01', total_amount: 500 })] })
    expect(r.sold.previous).toBe(500)
  })
})

describe('trip cash on the Finance page', () => {
  it('a ticket paid from trip cash replaces its price in the quote', () => {
    const t = run({ expenses: [{ itinerary_id: 't1', amount: 1500, currency: 'EGP', status: 'paid', payment_date: '2026-12-12', expense_date: null, booking_supplier_status_id: null, itinerary_service_id: 's2' }] }).trips[0]
    // s2 was 40 in the quote; 1,500 EGP paid = 30.
    expect(t.costs).toBe(130)
  })
})
