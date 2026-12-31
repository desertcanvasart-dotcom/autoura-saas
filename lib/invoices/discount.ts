// ============================================
// A discount on an invoice that already exists
// ============================================
// Typed on the invoice page as an amount or as a percentage of the subtotal;
// saved as an amount, the only thing the invoice stores. The server works the
// total and the balance out again (app/api/invoices/[id] PUT, invoice-money),
// so this is the page's preview and its checks, the same rule.
//
// Only a standard invoice has one: a deposit or final invoice is a share of
// the trip and carries no discount of its own (invoice-money.ts).

import { msg } from '@/lib/i18n/core'
import { roundToCurrency } from '@/lib/currency-totals'

export type DiscountUnit = 'amount' | 'percent'

export interface DiscountInvoice {
  invoice_type: string
  status: string
  subtotal: number
  tax_amount: number
  amount_paid: number
  currency: string
}

/** The discount as an amount: a percentage is of the subtotal, before tax. */
export function discountAmount(value: number, unit: DiscountUnit, inv: Pick<DiscountInvoice, 'subtotal' | 'currency'>): number {
  const v = Number.isFinite(value) ? Math.max(0, value) : 0
  return roundToCurrency(unit === 'percent' ? (Number(inv.subtotal) * v) / 100 : v, inv.currency)
}

/** Can this invoice take a discount? */
export function canDiscount(inv: Pick<DiscountInvoice, 'invoice_type' | 'status'>): boolean {
  return inv.invoice_type === 'standard' && inv.status !== 'cancelled'
}

export interface DiscountPreview {
  discount: number
  total: number
  /** Why it cannot be saved, in words for the operator; null when it can. */
  problem: string | null
}

/** The new total with this discount, and why it would be refused. */
export function previewDiscount(value: number, unit: DiscountUnit, inv: DiscountInvoice): DiscountPreview {
  const discount = discountAmount(value, unit, inv)
  const total = roundToCurrency(Number(inv.subtotal) + Number(inv.tax_amount) - discount, inv.currency)
  let problem: string | null = null
  if (unit === 'percent' && value > 100) problem = msg('A percentage can be at most 100.')
  else if (total <= 0) problem = msg('The discount must leave a total above zero.')
  else if (total < Number(inv.amount_paid || 0) - 0.01) problem = msg('The total cannot go below what has already been paid. Record a refund first.')
  return { discount, total, problem }
}
