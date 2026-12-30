// ============================================
// Bookings list: what a line says (owner, 2026-12-30)
// ============================================
// Shown as a Table (the default), Cards or Compact, like the Quotes lists.

import { formatDateOnly, parseDateOnly } from '@/lib/date-utils'

export const BOOKING_LIST_KEY = 'autoura.bookings.list'

/** "14–19 Feb 2027", "28 Feb – 3 Mar 2027", "28 Dec 2026 – 3 Jan 2027"; null without a first day. */
export function tripDates(start: string | null | undefined, end: string | null | undefined): string | null {
  const a = parseDateOnly(start)
  if (!a) return null
  const b = parseDateOnly(end)
  if (!b || b.getTime() === a.getTime()) return formatDateOnly(start)
  const sameYear = a.getFullYear() === b.getFullYear()
  if (sameYear && a.getMonth() === b.getMonth()) return `${a.getDate()}–${formatDateOnly(end)}`
  return `${formatDateOnly(start, 'en-GB', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })} – ${formatDateOnly(end)}`
}

/** How much of the price is paid, 0 to 100; 0 when there is no price. */
export function paidPercent(paid: unknown, total: unknown): number {
  const p = Number(paid) || 0
  const t = Number(total) || 0
  return t > 0 ? Math.min(100, Math.max(0, (p / t) * 100)) : 0
}
