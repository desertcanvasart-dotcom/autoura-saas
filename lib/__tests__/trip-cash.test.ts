import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import {
  cashOut, cashSheet, expenseCategory, floatBalance, needsReceipt, payerOf, settleChoices, suggestCash, type CashService,
} from '@/lib/trip-cash'
import { buildTripCashItems } from '@/lib/dashboard/attention'
import { describe as describeItem } from '@/app/dashboard/NeedsAttention'

const svc = (id: string, o: Partial<CashService>): CashService => ({
  id, service_type: 'other', service_name: id, quantity: 1, total_cost: 0, supplier_currency: null,
  supplier_cost_original: null, service_date: null, ...o,
})

describe('who pays on the spot', () => {
  it('goes by what the service is', () => {
    expect(payerOf({ service_type: 'entrance_fee', service_name: 'Grand Egyptian Museum' }, false)).toBe('guide')
    expect(payerOf({ service_type: 'other', service_name: 'Checkin Assist — Aswan' }, false)).toBe('hotel_rep')
    expect(payerOf({ service_type: 'other', service_name: 'Meet & greet at Cairo airport' }, false)).toBe('airport_rep')
    expect(payerOf({ service_type: 'tip', service_name: 'driver airport' }, false)).toBe('airport_rep')
    expect(payerOf({ service_type: 'other', service_name: 'Fuel and tolls' }, true)).toBe('driver')
    // No own car: nobody of ours drives, the guide pays.
    expect(payerOf({ service_type: 'other', service_name: 'Parking' }, false)).toBe('guide')
  })
})

describe('the suggestion', () => {
  const toPounds = (n: number, from: string) => (from === 'EUR' ? n * 50 : null)
  const base = { tripCurrency: 'EUR', ownCar: false, toPounds }

  it('adds the pound prices per unit, leaves booked services out, and converts what is kept in euros', () => {
    const r = suggestCash({
      ...base,
      covered: new Set(['hotel-line']),
      services: [
        svc('gem', { service_type: 'entrance_fee', service_name: 'GEM', quantity: 5, total_cost: 140, supplier_currency: 'EGP', supplier_cost_original: 1830, service_date: '2027-03-02' }),
        svc('water', { service_name: 'Water Bottles', total_cost: 1.7, service_date: '2027-03-01' }),
        svc('hotel-line', { service_type: 'other', service_name: 'Something booked', total_cost: 99 }),
        svc('stay', { service_type: 'accommodation', service_name: 'Hotel', total_cost: 500 }),
        svc('check', { service_name: 'Checkin Assist — Aswan', supplier_currency: 'USD', supplier_cost_original: 15, quantity: 2 }),
        svc('free', { service_name: 'Nothing to pay' }),
      ],
    })
    expect(r.unpriced).toEqual([])
    expect(r.suggestions).toEqual([
      { role: 'guide', currency: 'EGP', amount: 9235, items: [
        { serviceId: 'water', name: 'Water Bottles', date: '2027-03-01', amount: 85, currency: 'EGP' },
        { serviceId: 'gem', name: 'GEM', date: '2027-03-02', amount: 9150, currency: 'EGP' },
      ] },
      { role: 'hotel_rep', currency: 'USD', amount: 30, items: [{ serviceId: 'check', name: 'Checkin Assist — Aswan', date: null, amount: 30, currency: 'USD' }] },
    ])
  })

  it('names what it could not price instead of guessing', () => {
    const r = suggestCash({ ...base, tripCurrency: 'GBP', covered: new Set(), services: [svc('x', { service_name: 'Felucca', total_cost: 20 })] })
    expect(r).toEqual({ suggestions: [], unpriced: ['Felucca'] })
  })
})

describe('where the cash stands', () => {
  const f = { id: 'f1', holder_role: 'guide', holder_name: 'Ahmed', currency: 'EGP', planned: 5000, given: 5000, given_on: '2027-03-01', settle_how: null, settle_amount: null, settled_at: null }
  const spent = (n: number, status = 'accepted') => ({ float_id: 'f1', amount: n, status })

  it('counts only accepted payments and knows when the trip is over', () => {
    expect(floatBalance(f, [spent(1200), spent(300, 'waiting'), { ...spent(99), float_id: 'other' }], '2027-03-05', '2027-03-04'))
      .toEqual({ spent: 1200, left: 3800, state: 'carrying', over: false })
    expect(floatBalance(f, [spent(6000)], '2027-03-05', '2027-03-06')).toEqual({ spent: 6000, left: -1000, state: 'to_settle', over: true })
    expect(floatBalance({ ...f, given: 0 }, [], null, '2027-03-06').state).toBe('planned')
    expect(floatBalance({ ...f, settled_at: '2027-03-07T10:00:00Z' }, [], '2027-03-05', '2027-03-08').state).toBe('settled')
  })

  it('offers only the settlements that fit what is left', () => {
    expect(settleChoices(200)).toEqual(['returned', 'kept'])
    expect(settleChoices(-50)).toEqual(['paid'])
    expect(settleChoices(0)).toEqual(['even'])
  })

  it('asks for a receipt above the company amount, per currency', () => {
    const over = { EGP: 1000, USD: 20 }
    expect(needsReceipt(1000, 'EGP', over)).toBe(false)
    expect(needsReceipt(1001, 'EGP', over)).toBe(true)
    expect(needsReceipt(25, 'USD', over)).toBe(true)
    expect(needsReceipt(5000, 'EUR', over)).toBe(false)
  })

  it('files a payment under the right cost', () => {
    expect(expenseCategory('entrance_fee', 'GEM')).toBe('entrance')
    expect(expenseCategory('other', 'Fuel, Aswan')).toBe('fuel')
    expect(expenseCategory(null, 'Tips for the felucca crew')).toBe('tipping')
    expect(expenseCategory(null, 'Water')).toBe('other')
  })
})

describe('the cash sheet', () => {
  it('reads as a message', () => {
    expect(cashSheet({
      bookingNumber: 'BK-1', tripName: 'Nile week', holder: 'Ahmed', role: 'guide',
      given: [{ currency: 'EGP', amount: 9235 }, { currency: 'USD', amount: 40 }],
      items: [{ serviceId: 'gem', name: 'GEM', date: '2027-03-02', amount: 9150, currency: 'EGP' }],
      dayLabel: d => d.slice(5),
    })).toBe([
      'Trip cash, BK-1 (Nile week)', 'Guide: Ahmed', 'Given: EGP 9,235 + USD 40', '', 'For:',
      '- 03-02: GEM, EGP 9,150', '', 'Please keep every receipt and send a photo of it.',
    ].join('\n'))
  })
})

describe('the reminder', () => {
  it('is urgent when someone is owed or a week has passed', () => {
    const items = buildTripCashItems([
      { bookingId: 'b1', bookingNumber: 'BK-1', tripName: null, endDate: '2027-03-05', open: [{ name: 'Ahmed', currency: 'EGP', left: 800 }] },
      { bookingId: 'b2', bookingNumber: 'BK-2', tripName: null, endDate: '2027-03-05', open: [{ name: 'Mona', currency: 'USD', left: -12 }, { name: 'Ali', currency: 'EGP', left: 5 }] },
      { bookingId: 'b3', bookingNumber: 'BK-3', tripName: null, endDate: '2027-02-20', open: [{ name: 'Sara', currency: 'EGP', left: 0 }] },
    ], '2027-03-07')
    expect(items.map(i => i.severity)).toEqual(['soon', 'urgent', 'urgent'])
    expect(items[0].href).toBe('/bookings/b1?tab=cash')
    expect(items.map(i => describeItem(i))).toEqual([
      'Trip cash not settled: Ahmed has EGP 800 left',
      'Trip cash: Mona spent USD 12 more than given (and 1 more)',
      'Trip cash not settled: Sara',
    ])
  })
})

describe('migration 540', () => {
  it('makes the tables, refuses bad rows, and runs twice', async () => {
    const mig = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/540_trip_cash.sql'), 'utf8')
    const db = new PGlite()
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create table tenants(id uuid primary key);
      create table bookings(id uuid primary key);
      create table itinerary_services(id uuid primary key);
      create table expenses(id uuid primary key);
      create function get_user_tenant_id() returns uuid language sql as 'select null::uuid';
      create schema storage; create table storage.buckets(id text primary key, name text, public boolean);
      insert into tenants values ('00000000-0000-4000-8000-000000000001');
      insert into bookings values ('00000000-0000-4000-8000-000000000002');`)
    await db.exec(mig)
    await db.exec(mig)
    const t = "'00000000-0000-4000-8000-000000000001'", b = "'00000000-0000-4000-8000-000000000002'"
    await db.exec(`insert into trip_cash_floats (tenant_id, booking_id, holder_role, holder_name, currency, planned) values (${t}, ${b}, 'guide', 'Ahmed', 'EGP', 5000)`)
    // The same person and currency twice on one booking, whatever the spacing or case.
    await expect(db.exec(`insert into trip_cash_floats (tenant_id, booking_id, holder_role, holder_name, currency) values (${t}, ${b}, 'guide', ' ahmed ', 'EGP')`)).rejects.toThrow()
    await expect(db.exec(`insert into trip_cash_floats (tenant_id, booking_id, holder_role, holder_name, currency) values (${t}, ${b}, 'cook', 'X', 'EGP')`)).rejects.toThrow()
    await expect(db.exec(`update trip_cash_floats set settle_how = 'returned'`)).rejects.toThrow()
    await expect(db.exec(`insert into trip_cash_spends (tenant_id, float_id, booking_id, spent_on, description, amount) select ${t}, id, ${b}, '2027-03-01', 'GEM', 0 from trip_cash_floats`)).rejects.toThrow()
    await db.exec(`insert into trip_cash_spends (tenant_id, float_id, booking_id, spent_on, description, amount) select ${t}, id, ${b}, '2027-03-01', 'GEM', 1830 from trip_cash_floats`)
    expect((await db.query<{ status: string }>('select status from trip_cash_spends')).rows).toEqual([{ status: 'accepted' }])
    expect((await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'trip-cash-receipts'`)).rows).toEqual([{ public: false }])
    expect((await db.query<{ v: unknown }>(`select trip_cash_receipt_over as v from tenants`)).rows[0].v).toEqual({ EGP: 1000, USD: 20 })
    await db.exec(`delete from bookings`)
    expect((await db.query('select 1 from trip_cash_spends')).rows).toHaveLength(0)
  })
})

describe('all the cash still out', () => {
  const row = (id: string, o: Record<string, unknown>) => ({
    id, booking_id: `b-${id}`, holder_role: 'guide', holder_name: id, currency: 'EGP', planned: 0, given: 0, given_on: null,
    settle_how: null, settle_amount: null, settled_at: null,
    bookings: { booking_number: `BK-${id}`, trip_name: null, end_date: '2027-03-10', status: 'confirmed' }, ...o,
  })
  it('lists who carries what, ended trips first, with totals per currency', () => {
    const r = cashOut([
      row('a', { given: 5000 }),
      row('b', { given: 1000, bookings: { booking_number: 'BK-b', trip_name: null, end_date: '2027-03-01', status: 'confirmed' } }),
      row('c', { given: 40, currency: 'USD' }),
      row('d', { planned: 900 }),
    ] as never, [{ float_id: 'b', amount: 1500, status: 'accepted' }, { float_id: 'a', amount: 2000, status: 'accepted' }], '2027-03-05')
    expect(r.rows.map(x => [x.name, x.state, x.left])).toEqual([['b', 'to_settle', -500], ['a', 'carrying', 3000], ['c', 'carrying', 40]])
    expect(r.totals).toEqual([{ currency: 'EGP', out: 3000, owed: 500 }, { currency: 'USD', out: 40, owed: 0 }])
  })
})
