import { describe, it, expect } from 'vitest'
import { tripPart, tripPriceMismatch, type PriceInvoice } from '@/lib/invoices/trip-price'

const inv = (p: Partial<PriceInvoice>): PriceInvoice => ({
  id: 'i1', invoice_number: 'INV-2026-0001', invoice_type: 'standard', status: 'sent', currency: 'EUR',
  total_amount: 1000, amount_paid: 0, subtotal: 1000, tax_rate: 0, discount_amount: 0,
  line_items: [{ description: 'Egypt - ITN-1', quantity: 1, unit_price: 1000, amount: 1000 }],
  created_at: '2026-12-01T10:00:00Z', ...p,
})
const trip = (total: number, currency = 'EUR') => ({ total, currency })
const extra = { description: 'Balloon ride', quantity: 2, unit_price: 100, amount: 200, addition: true }

describe('what an invoice bills for the trip', () => {
  it('a standard invoice: its own lines, not the extras', () => {
    expect(tripPart(inv({ total_amount: 1200, subtotal: 1200, line_items: [...inv({}).line_items!, extra] }))).toBe(1000)
  })
  it('a standard invoice saved with only a total: the subtotal', () => {
    expect(tripPart(inv({ line_items: [] }))).toBe(1000)
  })
  it('a deposit or final invoice: its total, less the extras billed with it', () => {
    expect(tripPart(inv({ invoice_type: 'deposit', total_amount: 200, line_items: [] }))).toBe(200)
    expect(tripPart(inv({ invoice_type: 'final', total_amount: 1000, line_items: [{ amount: 800 }, extra] }))).toBe(800)
  })
})

describe('no warning', () => {
  it('the invoice and the trip agree', () => {
    expect(tripPriceMismatch(trip(1000), [inv({})])).toBeNull()
  })
  it('a discount or tax on the invoice is not a change of the trip price', () => {
    expect(tripPriceMismatch(trip(1000), [inv({ discount_amount: 100, tax_rate: 14, total_amount: 1040 })])).toBeNull()
  })
  it('only a deposit so far: the final invoice takes the price when it is raised', () => {
    expect(tripPriceMismatch(trip(1200), [inv({ invoice_type: 'deposit', total_amount: 200 })])).toBeNull()
  })
  it('a deposit and its final invoice add up to the trip', () => {
    expect(tripPriceMismatch(trip(1000), [
      inv({ id: 'd', invoice_type: 'deposit', total_amount: 200, line_items: [{ amount: 200 }] }),
      inv({ id: 'f', invoice_type: 'final', total_amount: 1000, line_items: [{ amount: 800 }, extra] }),
    ])).toBeNull()
  })
  it('a cancelled invoice does not count; an unpriced trip or another currency is not compared', () => {
    expect(tripPriceMismatch(trip(1200), [inv({ status: 'cancelled' })])).toBeNull()
    expect(tripPriceMismatch(trip(0), [inv({})])).toBeNull()
    expect(tripPriceMismatch(trip(1200, 'USD'), [inv({})])).toBeNull()
  })
})

describe('the trip was re-priced after its invoice', () => {
  it('price up: the invoice line takes the new price, payments kept', () => {
    const m = tripPriceMismatch(trip(1250), [inv({ amount_paid: 400, status: 'partially_paid' })])!
    expect(m).toMatchObject({ tripTotal: 1250, invoiced: 1000, difference: 250, invoiceId: 'i1', currentTotal: 1000, newTotal: 1250, amountPaid: 400, problem: null })
    expect(m.update!.line_items).toEqual([{ description: 'Egypt - ITN-1', quantity: 1, unit_price: 1250, amount: 1250 }])
    expect(m.update).toMatchObject({ subtotal: 1250, total_amount: 1250 })
  })
  it('price down: tax and discount are worked out again on the new line; extras stay', () => {
    const m = tripPriceMismatch(trip(900), [inv({ tax_rate: 10, discount_amount: 50, total_amount: 1270, subtotal: 1200, line_items: [...inv({}).line_items!, extra] })])!
    expect(m.difference).toBe(-100)
    expect(m.update!.line_items).toEqual([{ description: 'Egypt - ITN-1', quantity: 1, unit_price: 900, amount: 900 }, extra])
    // 900 + 200 extras = 1,100; 10% tax 110; less 50
    expect(m.update).toMatchObject({ subtotal: 1100, tax_amount: 110, discount_amount: 50, total_amount: 1160 })
  })
  it('never below what is paid: no update, and the amount owed back is said', () => {
    const m = tripPriceMismatch(trip(700), [inv({ amount_paid: 1000, status: 'paid' })])!
    expect(m.update).toBeNull()
    expect(m.problem).toMatch(/already paid on INV-2026-0001/)
    expect(m.problem).toMatch(/300\.00 is owed back/)
  })
  it('a final invoice: the balance moves by the difference and its line names the new trip total', () => {
    const m = tripPriceMismatch(trip(1300), [
      inv({ id: 'd', invoice_type: 'deposit', total_amount: 200, amount_paid: 200, status: 'paid', created_at: '2026-12-01T10:00:00Z', line_items: [{ amount: 200 }] }),
      inv({ id: 'f', invoice_number: 'INV-2026-0002-FIN', invoice_type: 'final', total_amount: 1000, created_at: '2026-12-05T10:00:00Z',
        line_items: [{ description: 'Final Balance - Egypt (Total: EUR 1,000.00 minus 20% deposit)', quantity: 1, unit_price: 800, amount: 800 }, extra] }),
    ])!
    expect(m).toMatchObject({ invoiceId: 'f', invoiced: 1000, difference: 300, currentTotal: 1000, newTotal: 1300 })
    expect(m.update!.line_items[0]).toMatchObject({ unit_price: 1100, amount: 1100 })
    expect(String(m.update!.line_items[0].description)).toMatch(/^Final Balance - Egypt \(Total: .*1,300.* minus 20% deposit\)$/)
    expect(m.update!.line_items[1]).toEqual(extra)
    expect(m.update).toMatchObject({ subtotal: 1300, tax_amount: 0, total_amount: 1300 })
  })
  it('the newest full invoice takes the change, so the invoices together bill the trip', () => {
    const m = tripPriceMismatch(trip(1500), [
      inv({ id: 'a', created_at: '2026-12-01T10:00:00Z' }),
      inv({ id: 'b', invoice_number: 'INV-2026-0003', total_amount: 200, subtotal: 200, created_at: '2026-12-10T10:00:00Z', line_items: [{ description: 'Extra night', quantity: 1, unit_price: 200, amount: 200 }] }),
    ])!
    expect(m).toMatchObject({ invoiceId: 'b', invoiced: 1200, difference: 300, newTotal: 500 })
  })
  it('several lines typed by hand: one "Price change" line, kept as one however often the price moves', () => {
    const two = [{ description: 'Cairo', quantity: 1, unit_price: 600, amount: 600 }, { description: 'Luxor', quantity: 1, unit_price: 400, amount: 400 }]
    const first = tripPriceMismatch(trip(1150), [inv({ line_items: two })])!
    expect(first.update!.line_items).toEqual([...two, { description: 'Price change: trip revised', quantity: 1, unit_price: 150, amount: 150, price_change: true }])
    const again = tripPriceMismatch(trip(950), [inv({ total_amount: 1150, subtotal: 1150, line_items: first.update!.line_items })])!
    expect(again.update!.line_items).toEqual([...two, { description: 'Price change: trip revised (reduction)', quantity: 1, unit_price: -50, amount: -50, price_change: true }])
    const back = tripPriceMismatch(trip(1000), [inv({ total_amount: 950, subtotal: 950, line_items: again.update!.line_items })])!
    expect(back.update!.line_items).toEqual(two)
  })
  it('other invoices already bill more than the new price: said, not updated', () => {
    const m = tripPriceMismatch(trip(700), [
      inv({ id: 'a', created_at: '2026-12-01T10:00:00Z' }),
      inv({ id: 'b', invoice_number: 'INV-2026-0003', total_amount: 200, subtotal: 200, created_at: '2026-12-10T10:00:00Z', line_items: [{ description: 'Extra night', quantity: 1, unit_price: 200, amount: 200 }] }),
    ])!
    expect(m.update).toBeNull()
    expect(m.problem).toMatch(/other invoices already bill more/)
  })
  it('yen has no decimals', () => {
    const m = tripPriceMismatch(trip(150000.4, 'JPY'), [inv({ currency: 'JPY', total_amount: 120000, subtotal: 120000, line_items: [{ description: 'Egypt', quantity: 1, unit_price: 120000, amount: 120000 }] })])!
    expect(m).toMatchObject({ tripTotal: 150000, difference: 30000, newTotal: 150000 })
  })
})
