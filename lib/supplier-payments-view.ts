// ============================================
// Supplier bills › To pay: how the list is shown
// ============================================
// Pure helpers for the To pay tab: which suppliers and lines a box (Overdue,
// Next 7 days…) shows, what each box sums to, how late or soon a due day is,
// and how many old lines still show as owed. No data is changed here.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import type { PayState, ToPayLine, ToPaySupplier } from '@/lib/supplier-payments'

export type Bucket = 'overdue' | 'week' | 'month' | 'later'
export const BUCKETS: Bucket[] = ['overdue', 'week', 'month', 'later']
export const BUCKET_LABEL: Record<Bucket, string> = { overdue: msg('Overdue'), week: msg('Next 7 days'), month: msg('Next 30 days'), later: msg('Later') }

type Money = Array<{ currency: string; amount: number }>
const DAY = 864e5
const at = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`)

/** Each currency's total, in a steady order (largest first). */
export function sumMoney(lines: Array<Pick<ToPayLine, 'currency' | 'left'>>): Money {
  const by = new Map<string, number>()
  for (const l of lines) if (l.left > 0) by.set(l.currency, (by.get(l.currency) ?? 0) + l.left)
  return [...by].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })).sort((a, z) => z.amount - a.amount)
}

/** A supplier as one box shows it: only its lines in that box, or all when no box is picked. */
export function inBucket(s: ToPaySupplier, bucket: Bucket | null): ToPaySupplier | null {
  if (!bucket) return s
  const lines = s.lines.filter(l => l.state === bucket)
  if (!lines.length) return null
  const next = lines.map(l => l.next?.on).filter((d): d is string => !!d).sort()[0] ?? null
  return { ...s, lines, left: sumMoney(lines), state: bucket as PayState, next }
}

/** Per box: how many suppliers have something in it. */
export function bucketCounts(suppliers: ToPaySupplier[]): Record<Bucket, number> {
  const out: Record<Bucket, number> = { overdue: 0, week: 0, month: 0, later: 0 }
  for (const b of BUCKETS) out[b] = suppliers.filter(s => s.lines.some(l => l.state === b)).length
  return out
}

/** "11 months late", "3 days late", "today", "tomorrow", "in 5 days", "in 3 weeks". */
export function dueHint(on: string, today: string, { t, tn }: Words = ENGLISH): string {
  const d = Math.round((at(on) - at(today)) / DAY)
  if (d === 0) return t('today')
  if (d === 1) return t('tomorrow')
  const n = Math.abs(d)
  const late = d < 0
  if (n < 14) {
    return late ? tn(n, { one: '{count} day late', other: '{count} days late' }) : tn(n, { one: 'in {count} day', other: 'in {count} days' })
  }
  if (n < 60) {
    const weeks = Math.round(n / 7)
    return late ? tn(weeks, { one: '{count} week late', other: '{count} weeks late' }) : tn(weeks, { one: 'in {count} week', other: 'in {count} weeks' })
  }
  if (n < 730) {
    const months = Math.round(n / 30.4)
    return late ? tn(months, { one: '{count} month late', other: '{count} months late' }) : tn(months, { one: 'in {count} month', other: 'in {count} months' })
  }
  const years = Math.round(n / 365)
  return late ? tn(years, { one: '{count} year late', other: '{count} years late' }) : tn(years, { one: 'in {count} year', other: 'in {count} years' })
}

/** Lines still owed for a service more than `days` ago: likely paid before payments were kept here. */
export function oldOwed(suppliers: ToPaySupplier[], today: string, days = 60): number {
  const before = new Date(at(today) - days * DAY).toISOString().slice(0, 10)
  let n = 0
  for (const s of suppliers) for (const l of s.lines) if (l.left > 0 && l.state !== 'paid' && l.serviceDate && l.serviceDate < before) n++
  return n
}
