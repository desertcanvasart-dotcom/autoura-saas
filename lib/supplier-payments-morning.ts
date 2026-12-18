// ============================================
// Supplier payments in the morning bell
// ============================================
// docs/plans/SUPPLIER-PAYMENTS.md, stage B. Sent with the trip check
// (app/api/cron/trip-check), and kept quiet: on Mondays, what is due this
// week and what is overdue; on other days only what became overdue that day.
// Pure, so the wording and the quiet days are tested.

import { addDays } from '@/lib/supplier-payments'

export interface BellLine {
  bookingNumber: string | null
  supplierName: string
  currency: string
  next: { on: string; amount: number } | null
  state: string
}

const SHOWN = 5
const short = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/** The bell for these lines today, or null when there is nothing to say. */
export function supplierPayBell(lines: readonly BellLine[], today: string): { title: string; message: string; link: string } | null {
  const open = lines.filter(l => l.next && l.state !== 'paid' && l.state !== 'no_price')
  const monday = new Date(`${today}T00:00:00Z`).getUTCDay() === 1
  const yesterday = addDays(today, -1)
  const weekEnd = addDays(today, 6)
  const overdue = open.filter(l => l.next!.on < today)
  const week = open.filter(l => l.next!.on >= today && l.next!.on <= weekEnd)
  const shown = monday ? [...overdue, ...week] : overdue.filter(l => l.next!.on === yesterday)
  if (!shown.length) return null
  const title = monday
    ? `Supplier payments: ${[week.length ? `${week.length} due this week` : '', overdue.length ? `${overdue.length} overdue` : ''].filter(Boolean).join(', ')}`
    : `Supplier payments: ${shown.length} became overdue`
  const sorted = [...shown].sort((a, z) => a.next!.on.localeCompare(z.next!.on))
  const rows = sorted.slice(0, SHOWN).map(l =>
    `${l.supplierName}, ${l.currency} ${Math.round(l.next!.amount).toLocaleString('en-GB')}, ${l.next!.on < today ? 'overdue since' : 'due'} ${short(l.next!.on)}${l.bookingNumber ? ` (${l.bookingNumber})` : ''}`)
  if (sorted.length > SHOWN) rows.push(`And ${sorted.length - SHOWN} more`)
  return { title, message: rows.join('\n'), link: '/supplier-bills?tab=to-pay' }
}
