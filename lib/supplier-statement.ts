// ============================================
// A supplier's monthly statement (stage C of docs/plans/SUPPLIER-PAYMENTS.md)
// ============================================
// Everything a guide, driver or any supplier did for the company in one
// month: each service, what it costs, what was paid and what is left, and
// the payments made that month. To print or to send on WhatsApp. Pure: the
// route gathers the rows, the tests pass their own.

import type { ToPayLine } from '@/lib/supplier-payments'
import { METHOD_LABEL, type PayMethod } from '@/lib/supplier-payments'

export interface StatementPayment { paid_on: string; amount: number | string; currency: string; method: string; reference: string | null }
export interface StatementLine {
  date: string | null; bookingNumber: string | null; service: string
  currency: string; total: number | null; estimate: boolean; paid: number; left: number
}
export interface Statement {
  supplierName: string
  month: string
  monthLabel: string
  lines: StatementLine[]
  /** Per currency: what the month's services cost, what is paid on them, what is left. */
  totals: Array<{ currency: string; total: number; paid: number; left: number }>
  payments: Array<{ date: string; amount: number; currency: string; how: string; reference: string | null }>
  /** Services with no price yet (not in the totals). */
  noPrice: number
}

const r2 = (n: number) => Math.round(n * 100) / 100

/** 'YYYY-MM', or null. */
export function cleanMonth(v: unknown): string | null {
  return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : null
}
export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7)
}

export function buildStatement(supplierName: string, month: string, lines: readonly ToPayLine[], payments: readonly StatementPayment[]): Statement {
  const inMonth = lines.filter(l => (l.serviceDate ?? '').slice(0, 7) === month)
    .sort((a, z) => (a.serviceDate ?? '').localeCompare(z.serviceDate ?? '') || (a.bookingNumber ?? '').localeCompare(z.bookingNumber ?? ''))
  const totals = new Map<string, { currency: string; total: number; paid: number; left: number }>()
  let noPrice = 0
  for (const l of inMonth) {
    if (l.total === null) { noPrice++; continue }
    const t = totals.get(l.currency) ?? { currency: l.currency, total: 0, paid: 0, left: 0 }
    t.total = r2(t.total + l.total); t.paid = r2(t.paid + l.paid); t.left = r2(t.left + l.left)
    totals.set(l.currency, t)
  }
  return {
    supplierName, month, monthLabel: monthLabel(month), noPrice,
    lines: inMonth.map(l => ({ date: l.serviceDate, bookingNumber: l.bookingNumber, service: l.service, currency: l.currency, total: l.total, estimate: l.estimate, paid: l.paid, left: l.left })),
    totals: [...totals.values()],
    payments: payments.filter(p => p.paid_on.slice(0, 7) === month).sort((a, z) => a.paid_on.localeCompare(z.paid_on))
      .map(p => ({ date: p.paid_on.slice(0, 10), amount: r2(Number(p.amount)), currency: p.currency, how: METHOD_LABEL[p.method as PayMethod] ?? p.method, reference: p.reference })),
  }
}

const money = (n: number, c: string) => `${c} ${n.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`
const shortDay = (iso: string | null) => iso ? new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : 'no date'

/** The statement as a WhatsApp message (plain text, *bold* for headings). */
export function statementText(s: Statement, from: string | null): string {
  const out = [`*${s.supplierName}: ${s.monthLabel}*`]
  if (!s.lines.length) out.push('No services this month.')
  for (const l of s.lines) {
    const amount = l.total === null ? 'price to confirm' : `${money(l.total, l.currency)}${l.estimate ? ' (estimate)' : ''}${l.left <= 0 ? ', paid' : l.paid > 0 ? `, ${money(l.paid, l.currency)} paid` : ''}`
    out.push(`• ${shortDay(l.date)}${l.bookingNumber ? ` ${l.bookingNumber}` : ''}: ${l.service}, ${amount}`)
  }
  if (s.totals.length) {
    out.push('', '*Total*')
    for (const t of s.totals) out.push(`${money(t.total, t.currency)}, paid ${money(t.paid, t.currency)}, left ${money(t.left, t.currency)}`)
  }
  if (s.payments.length) {
    out.push('', '*Paid this month*')
    for (const p of s.payments) out.push(`• ${shortDay(p.date)}: ${money(p.amount, p.currency)} (${p.how}${p.reference ? ` ${p.reference}` : ''})`)
  }
  if (from) out.push('', from)
  return out.join('\n')
}
