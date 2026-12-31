import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import { PGlite } from '@electric-sql/pglite'
import {
  DEFAULT_TERMS, cleanTerm, oldOpenLines, isPayable, lineDue, lineStanding, splitPayment, termFor, termText, toPay,
  type PayBooking, type PayLine,
} from '@/lib/supplier-payments'

const booking: PayBooking = { id: 'b1', booking_number: 'BK-1', trip_name: 'Nile week', currency: 'EUR', start_date: '2027-03-10', booking_date: '2027-01-05', created_at: '2027-01-05T10:00:00Z', status: 'confirmed' }
const line = (o: Partial<PayLine>): PayLine => ({
  id: 'l1', booking_id: 'b1', supplier_id: null, supplier_name: 'Demo Hotel', supplier_type: 'hotel', service_description: '3 nights',
  service_date: '2027-03-10', status: 'pending', resource_kind: 'supplier', quoted_cost: 600, confirmed_cost: null, cost_currency: 'EUR',
  confirmed_at: null, requested_at: null, pay_due_on: null, pay_settled_at: null, ...o,
})

describe('payment terms', () => {
  it('are checked as typed', () => {
    expect(cleanTerm({ rule: 'before', days: '14', deposit: 0 })).toEqual({ rule: 'before', days: 14, deposit: 0 })
    expect(cleanTerm({ rule: 'on_day', days: 9, deposit: 10 })).toEqual({ rule: 'on_day', days: 0, deposit: 10 })
    expect(cleanTerm({ rule: 'when_booked', days: 3, deposit: 30 })).toEqual({ rule: 'when_booked', days: 0, deposit: 0 })
    for (const bad of [null, {}, { rule: 'never' }, { rule: 'monthly', days: 31 }, { rule: 'before', days: -1 }, { rule: 'after', days: 3, deposit: 120 }]) expect(cleanTerm(bad)).toBeNull()
  })
  it("take the supplier's own, else the company's, else the default", () => {
    expect(termFor('hotel', { rule: 'after', days: 3, deposit: 0 }, null)).toEqual({ rule: 'after', days: 3, deposit: 0 })
    expect(termFor('hotel', null, { hotel: { rule: 'before', days: 7, deposit: 0 } })).toEqual({ rule: 'before', days: 7, deposit: 0 })
    expect(termFor('hotel', { broken: true }, { hotel: 'nonsense' })).toEqual(DEFAULT_TERMS.hotel)
    expect(termFor('spaceship', null, null)).toEqual(DEFAULT_TERMS.other)
  })
  it('read in words', () => {
    expect(termText(DEFAULT_TERMS.hotel)).toBe('14 days before the service')
    expect(termText(DEFAULT_TERMS.cruise)).toBe('25% when confirmed, the rest 30 days before the service')
    expect(termText(DEFAULT_TERMS.guide)).toBe('By the 5th of the month after')
    expect(termText(DEFAULT_TERMS.flight)).toBe('When confirmed')
  })
})

describe('when a line is due', () => {
  it('follows the rule from the service day', () => {
    expect(lineDue(line({}), booking, DEFAULT_TERMS.hotel).dues).toEqual([{ on: '2027-02-24', amount: 600, kind: 'balance' }])
    expect(lineDue(line({ service_date: '2027-03-28' }), booking, DEFAULT_TERMS.guide).dues[0].on).toBe('2027-04-05')
    expect(lineDue(line({ service_date: '2027-12-20' }), booking, DEFAULT_TERMS.guide).dues[0].on).toBe('2028-01-05')
    expect(lineDue(line({}), booking, DEFAULT_TERMS.transport).dues[0].on).toBe('2027-03-17')
    expect(lineDue(line({ confirmed_at: '2027-01-20T09:00:00Z' }), booking, DEFAULT_TERMS.flight).dues[0].on).toBe('2027-01-20')
  })
  it('splits a deposit off, and uses the confirmed cost when there is one', () => {
    const d = lineDue(line({ confirmed_cost: 1000, cost_currency: 'USD', confirmed_at: '2027-01-12T00:00:00Z' }), booking, DEFAULT_TERMS.cruise)
    expect(d).toMatchObject({ total: 1000, currency: 'USD', estimate: false })
    expect(d.dues).toEqual([{ on: '2027-01-12', amount: 250, kind: 'deposit' }, { on: '2027-02-08', amount: 750, kind: 'balance' }])
  })
  it('keeps a date set by hand, and knows a line with no price', () => {
    expect(lineDue(line({ pay_due_on: '2027-03-01' }), booking, DEFAULT_TERMS.hotel)).toMatchObject({ byHand: true, dues: [{ on: '2027-03-01' }] })
    expect(lineDue(line({ quoted_cost: null }), booking, DEFAULT_TERMS.hotel)).toMatchObject({ total: null, dues: [] })
  })
})

describe('where a line stands', () => {
  const cruise = lineDue(line({ confirmed_cost: 1000, confirmed_at: '2027-01-12' }), booking, DEFAULT_TERMS.cruise)
  it('pays the deposit first', () => {
    expect(lineStanding(cruise, 0, false, '2027-01-20')).toEqual({ state: 'overdue', paid: 0, left: 1000, next: { on: '2027-01-12', amount: 250, kind: 'deposit' } })
    expect(lineStanding(cruise, 250, false, '2027-01-20')).toEqual({ state: 'month', paid: 250, left: 750, next: { on: '2027-02-08', amount: 750, kind: 'balance' } })
    expect(lineStanding(cruise, 400, false, '2027-02-05').next).toEqual({ on: '2027-02-08', amount: 600, kind: 'balance' })
    expect(lineStanding(cruise, 1000, false, '2027-02-05').state).toBe('paid')
  })
  it('ends with "nothing more to pay", even when less was paid', () => {
    expect(lineStanding(cruise, 900, true, '2027-02-05')).toEqual({ state: 'paid', paid: 900, left: 0, next: null })
  })
  it("leaves out the company's own people and dropped lines", () => {
    expect(isPayable({ status: 'pending', resource_kind: 'own' }, 0)).toBe(false)
    expect(isPayable({ status: 'declined', resource_kind: 'supplier' }, 0)).toBe(false)
    expect(isPayable({ status: 'cancelled', resource_kind: 'supplier' }, 100)).toBe(true)
    expect(isPayable({ status: 'confirmed', resource_kind: null }, 0)).toBe(true)
  })
})

describe('the list to pay', () => {
  it('groups by supplier, most pressing first, with totals per currency', () => {
    const r = toPay({
      lines: [
        line({ id: 'h1' }),
        line({ id: 'h2', service_date: '2027-05-01', quoted_cost: 300 }),
        line({ id: 'g1', supplier_name: 'Demo Guide', supplier_type: 'guide', service_date: '2027-01-02', cost_currency: 'EGP', quoted_cost: 2400 }),
        line({ id: 'x', supplier_name: 'Own car', resource_kind: 'own' }),
        line({ id: 'n', supplier_name: 'No price', quoted_cost: null }),
        line({ id: 'p', supplier_name: 'Paid one', quoted_cost: 100 }),
      ],
      bookings: new Map([['b1', booking]]),
      paidByLine: new Map([['p', 100], ['h1', 100]]),
      supplierTerms: new Map(), companyTerms: null, today: '2027-02-20',
    })
    expect(r.suppliers.map(s => [s.name, s.state, s.left])).toEqual([
      ['Demo Guide', 'overdue', [{ currency: 'EGP', amount: 2400 }]],
      ['Demo Hotel', 'week', [{ currency: 'EUR', amount: 800 }]],
      ['No price', 'no_price', []],
    ])
    expect(r.suppliers[1].lines.map(l => [l.lineId, l.left, l.next?.on])).toEqual([['h1', 500, '2027-02-24'], ['h2', 300, '2027-04-17']])
    expect(r.totals).toEqual({ overdue: [{ currency: 'EGP', amount: 2400 }], week: [{ currency: 'EUR', amount: 500 }], month: [], later: [{ currency: 'EUR', amount: 300 }] })
    expect(r.noPrice).toBe(1)
  })
})

describe('trips paid before Autoura', () => {
  it('finds the open lines of services before the day, priced or not, not the paid ones', () => {
    const r = oldOpenLines({
      lines: [
        line({ id: 'old', service_date: '2026-01-05' }),
        line({ id: 'old-no-price', service_date: '2026-01-06', quoted_cost: null }),
        line({ id: 'old-paid', service_date: '2026-01-07', quoted_cost: 100 }),
        line({ id: 'old-part', service_date: '2026-01-08', cost_currency: 'EGP', quoted_cost: 1000 }),
        line({ id: 'new', service_date: '2026-12-20' }),
        line({ id: 'own', service_date: '2026-01-05', resource_kind: 'own' }),
      ],
      bookings: new Map([['b1', booking]]),
      paidByLine: new Map([['old-paid', 100], ['old-part', 400]]),
      supplierTerms: new Map(), companyTerms: null,
    }, '2026-11-01', '2026-12-18')
    expect(r.ids.sort()).toEqual(['old', 'old-no-price', 'old-part'])
    expect(r.left).toEqual([{ currency: 'EUR', amount: 600 }, { currency: 'EGP', amount: 600 }])
  })
})

describe('one payment over several lines', () => {
  const lines = [{ id: 'a', left: 300, next: '2027-03-01' }, { id: 'b', left: 500, next: '2027-02-01' }]
  it('fills the earliest due first', () => {
    expect(splitPayment(600, lines)).toEqual({ ok: true, splits: [{ lineId: 'b', amount: 500 }, { lineId: 'a', amount: 100 }] })
  })
  it('refuses more than is left over several lines, but not on one', () => {
    expect(splitPayment(900, lines).ok).toBe(false)
    expect(splitPayment(900, [lines[0]])).toEqual({ ok: true, splits: [{ lineId: 'a', amount: 900 }] })
    expect(splitPayment(0, lines).ok).toBe(false)
    expect(splitPayment(10, []).ok).toBe(false)
  })
})

describe('migration 541', () => {
  it('adds the terms, the payments and the bucket, and runs twice', async () => {
    const mig = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/541_supplier_payments.sql'), 'utf8')
    const db = new PGlite()
    await db.exec(`
      create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create table tenants(id uuid primary key); create table suppliers(id uuid primary key);
      create table booking_supplier_status(id uuid primary key);
      create function get_user_tenant_id() returns uuid language sql as 'select null::uuid';
      create schema storage; create table storage.buckets(id text primary key, name text, public boolean);
      insert into tenants values ('00000000-0000-4000-8000-000000000001');
      insert into booking_supplier_status values ('00000000-0000-4000-8000-000000000002');`)
    await db.exec(mig)
    await db.exec(mig)
    const terms = (await db.query<{ t: Record<string, unknown> }>('select supplier_pay_terms t from tenants')).rows[0].t
    expect(terms).toEqual(DEFAULT_TERMS)
    const t = "'00000000-0000-4000-8000-000000000001'"
    await expect(db.exec(`insert into supplier_payments (tenant_id, supplier_name, currency, amount, paid_on, method) values (${t}, 'X', 'EGP', 10, '2027-01-01', 'cheque')`)).rejects.toThrow()
    await db.exec(`insert into supplier_payments (id, tenant_id, supplier_name, currency, amount, paid_on, method) values ('00000000-0000-4000-8000-000000000003', ${t}, 'X', 'EGP', 10, '2027-01-01', 'instapay')`)
    await db.exec(`insert into supplier_payment_lines values ('00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000002', ${t}, 10)`)
    await db.exec('delete from supplier_payments')
    expect((await db.query('select 1 from supplier_payment_lines')).rows).toHaveLength(0)
    expect((await db.query<{ public: boolean }>(`select public from storage.buckets where id = 'supplier-payment-proofs'`)).rows).toEqual([{ public: false }])
  }, 30_000)
})
