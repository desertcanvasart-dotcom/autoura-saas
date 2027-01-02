// ============================================
// An invoice that no longer matches its trip's price
// ============================================
// An invoice is a copy of the trip's price on the day it was raised. A trip
// re-priced afterwards (a revised itinerary) left the invoice at the old
// amount, with nothing on any screen to say so.
//
// The rule, pure, shared by the check and by "Update the invoice":
// - What a trip's invoices bill FOR THE TRIP is compared with the trip's price
//   now. Extras (lines marked `addition`) are not the trip's price, and a
//   discount or tax on a standard invoice is not either: both stay as they are.
// - A trip with only a deposit invoice is not fully invoiced yet: its final
//   invoice takes the trip's price then, so there is nothing to warn about.
// - The newest standard or final invoice is the one that takes the change:
//   its trip line moves by the difference, so the trip's invoices together
//   bill the new price. Never below what the customer has already paid.

import { formatMoney, roundToCurrency } from '@/lib/currency-totals'
import { invoiceMoney, type InvoiceMoney } from '@/lib/invoices/invoice-money'

export interface PriceLine {
  description?: unknown
  quantity?: unknown
  unit_price?: unknown
  amount?: unknown
  /** An extra billed with the invoice (lib/invoice-additions). */
  addition?: unknown
  /** The line this file adds on an invoice with several trip lines. */
  price_change?: unknown
  [key: string]: unknown
}

export interface PriceInvoice {
  id: string
  invoice_number: string | null
  invoice_type: string | null
  status: string | null
  currency: string | null
  total_amount: unknown
  amount_paid: unknown
  subtotal?: unknown
  tax_rate?: unknown
  discount_amount?: unknown
  line_items?: PriceLine[] | null
  created_at?: string | null
}

export interface TripPriceMismatch {
  currency: string
  /** The trip's price now. */
  tripTotal: number
  /** What the trip's invoices bill for the trip (extras, tax and discounts apart). */
  invoiced: number
  /** tripTotal − invoiced: above 0, the trip now costs more. */
  difference: number
  /** The invoice that takes the change. */
  invoiceId: string
  invoiceNumber: string
  invoiceStatus: string
  currentTotal: number
  newTotal: number
  amountPaid: number
  /** Why the invoice cannot follow the price, in words for the office; null when it can. */
  problem: string | null
  /** The invoice's new lines and money, when it can follow. */
  update: ({ line_items: PriceLine[] } & InvoiceMoney) | null
}

const code = (c: unknown) => String(c || 'EUR').toUpperCase()
const live = (inv: PriceInvoice) => String(inv.status || '').toLowerCase() !== 'cancelled'
const typeOf = (inv: PriceInvoice) => String(inv.invoice_type || 'standard')
const lines = (inv: PriceInvoice): PriceLine[] => (Array.isArray(inv.line_items) ? inv.line_items : [])
const sum = (ls: PriceLine[]) => ls.reduce((s, l) => s + (Number(l?.amount) || 0), 0)

/** What this invoice bills for the trip itself: no extras, no tax, before any discount. */
export function tripPart(inv: PriceInvoice): number {
  const currency = code(inv.currency)
  const extras = sum(lines(inv).filter(l => l?.addition))
  if (typeOf(inv) === 'standard') {
    const own = sum(lines(inv).filter(l => !l?.addition))
    // No priced lines (an invoice saved with only a total): the subtotal stands.
    if (!(sum(lines(inv)) > 0)) return roundToCurrency(Number(inv.subtotal ?? inv.total_amount) || 0, currency)
    return roundToCurrency(own, currency)
  }
  // A deposit or final invoice is a share of the trip, with the extras on top.
  return roundToCurrency((Number(inv.total_amount) || 0) - extras, currency)
}

/** "(Total: 1,000.00 minus 20% deposit)" on a final invoice's line names the trip's price. */
const FINAL_TOTAL = /\(Total: .*? minus /

function newLines(inv: PriceInvoice, difference: number, tripTotal: number, currency: string): PriceLine[] {
  const all = lines(inv)
  const own = all.filter(l => !l?.addition)
  const extras = all.filter(l => l?.addition)
  const real = own.filter(l => !l?.price_change)
  if (real.length === 1 && own.length === 1) {
    const amount = roundToCurrency((Number(real[0].amount) || 0) + difference, currency)
    const description = typeof real[0].description === 'string' && typeOf(inv) === 'final'
      ? real[0].description.replace(FINAL_TOTAL, `(Total: ${formatMoney(tripTotal, currency)} minus `)
      : real[0].description
    return [{ ...real[0], description, quantity: 1, unit_price: amount, amount }, ...extras]
  }
  // Several lines typed by hand: none of them is "the trip", so the change
  // gets a line of its own, kept as one line however often the price moves.
  const before = sum(own.filter(l => l?.price_change))
  const change = roundToCurrency(before + difference, currency)
  const changeLine: PriceLine[] = Math.abs(change) < 0.005 ? [] : [{
    description: change > 0 ? 'Price change: trip revised' : 'Price change: trip revised (reduction)',
    quantity: 1,
    unit_price: change,
    amount: change,
    price_change: true,
  }]
  return [...real, ...changeLine, ...extras]
}

/**
 * The mismatch between a trip's price and its invoices, or null when they
 * agree, the trip is not fully invoiced yet, or they cannot be compared.
 */
export function tripPriceMismatch(
  trip: { total: unknown; currency: unknown },
  invoices: PriceInvoice[],
): TripPriceMismatch | null {
  const currency = code(trip.currency)
  const tripTotal = roundToCurrency(Number(trip.total) || 0, currency)
  if (!(tripTotal > 0)) return null
  const mine = invoices.filter(live)
  // An invoice in another currency cannot be set against the trip's price.
  if (mine.some(i => code(i.currency) !== currency)) return null
  const full = mine.filter(i => typeOf(i) !== 'deposit')
  if (full.length === 0) return null

  const invoiced = roundToCurrency(mine.reduce((s, i) => s + tripPart(i), 0), currency)
  const difference = roundToCurrency(tripTotal - invoiced, currency)
  if (Math.abs(difference) < 0.005) return null

  const target = [...full].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0]
  const type = typeOf(target)
  const currentTotal = roundToCurrency(Number(target.total_amount) || 0, currency)
  const amountPaid = roundToCurrency(Number(target.amount_paid) || 0, currency)
  const number = target.invoice_number || 'the invoice'
  const base = {
    currency, tripTotal, invoiced, difference,
    invoiceId: target.id, invoiceNumber: number, invoiceStatus: String(target.status || 'draft'),
    currentTotal, amountPaid,
  }

  const line_items = newLines(target, difference, tripTotal, currency)
  const money = type === 'standard' && sum(line_items) > 0
    ? invoiceMoney({ invoiceType: type, total: 0, lineItems: line_items, taxRate: target.tax_rate, discountAmount: target.discount_amount, currency })
    : invoiceMoney({ invoiceType: type === 'standard' ? 'final' : type, total: currentTotal + difference, lineItems: [], currency })
  const newTotal = money.total_amount

  if (!(newTotal > 0)) {
    return { ...base, newTotal, update: null, problem: `The trip's other invoices already bill more than its new price, so ${number} cannot be brought to it. Cancel or correct the other invoices first.` }
  }
  if (newTotal < amountPaid - 0.005) {
    const over = roundToCurrency(amountPaid - newTotal, currency)
    return { ...base, newTotal, update: null, problem: `${formatMoney(amountPaid, currency)} is already paid on ${number}, more than the ${formatMoney(newTotal, currency)} it would be at the new price. ${formatMoney(over, currency)} is owed back to the customer; the invoice stays as it is until that payment is corrected.` }
  }
  return { ...base, newTotal, problem: null, update: { line_items, ...money } }
}
