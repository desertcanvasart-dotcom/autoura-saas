// ============================================
// Prices used outside their dates
// ============================================
// Guide, meal, ticket and activity prices have a "valid from" and "valid to"
// in Rates. Nothing read them: a price that ended before the trip was used
// without a word. Owner, 2026-12-29: keep using it, say so beside it, and ask
// staff once before the quote goes out (docs/plans/WRONG-PRICES.md, part C).
//
// Checked against the date of the DAY it is used on, not today. Hotels and
// ships have dated periods of their own (lib/rates/night-rates) and are not
// here. Pure.

import { ENGLISH, type TripWords } from '@/lib/i18n/core'

export const DATED_TABLES = ['guide_rates', 'meal_rates', 'entrance_fees', 'activity_rates'] as const
export type DatedTable = (typeof DATED_TABLES)[number]
export const isDatedTable = (t: unknown): t is DatedTable => (DATED_TABLES as readonly unknown[]).includes(t)

export interface Validity { from: string | null; to: string | null }

/** One price used outside its dates, once per rate however many days use it. */
export interface ExpiredPrice {
  /** The rate and its dates: confirming covers this, not whatever replaces it. */
  key: string
  name: string
  /** The first day it is used on. */
  day: number | null
  /** "expired on 31 December 2026" or "starts on 1 May 2027". */
  note: string
}

const ISO = /^\d{4}-\d{2}-\d{2}/
const iso = (v: unknown): string | null => (typeof v === 'string' && ISO.test(v) ? v.slice(0, 10) : null)
const dayText = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

export const validityOf = (row: { rate_valid_from?: unknown; rate_valid_to?: unknown }): Validity =>
  ({ from: iso(row.rate_valid_from), to: iso(row.rate_valid_to) })

/** What to say beside a price on a day; null when it holds, or nothing says otherwise. */
export function validityNote(v: Validity | null | undefined, date: string | null | undefined, words: TripWords = ENGLISH): string | null {
  const { t } = words
  const day = words.day ?? dayText
  const on = iso(date)
  if (!v || !on) return null
  if (v.to && v.to < on) return t('expired on {date}', { date: day(v.to) })
  if (v.from && v.from > on) return t('starts on {date}', { date: day(v.from) })
  return null
}

export const validityKey = (table: string, id: string, v: Validity) => `${table}:${id}:${v.from ?? ''}:${v.to ?? ''}`

export interface DatedLine { table: string; id: string; name: string; day: number | null; date: string | null }

/** The lines priced outside their rate's dates, each rate once. */
export function expiredLines(lines: readonly DatedLine[], validity: ReadonlyMap<string, Validity>): ExpiredPrice[] {
  const out = new Map<string, ExpiredPrice>()
  for (const l of [...lines].sort((a, b) => (a.day ?? 0) - (b.day ?? 0))) {
    const v = validity.get(`${l.table}:${l.id}`)
    const note = validityNote(v, l.date)
    if (!v || !note) continue
    const key = validityKey(l.table, l.id, v)
    if (!out.has(key)) out.set(key, { key, name: l.name, day: l.day, note })
  }
  return [...out.values()]
}

/** "Lunch in Luxor (day 3): expired on …; …" */
export function describeExpired(list: readonly ExpiredPrice[], max = 6): string {
  const shown = list.slice(0, max).map(e => `${e.name}${e.day ? ` (day ${e.day})` : ''}: ${e.note}`)
  return shown.join('; ') + (list.length > max ? `; and ${list.length - max} more` : '')
}

/** The keys a request says its person confirmed: a list, or commas in an address. */
export function confirmedKeys(value: unknown): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : []
  return [...new Set(list.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length < 200))].slice(0, 200)
}

/** The 422 answer that has the screen ask; null when everything is confirmed. */
export function expiredRefusal(list: readonly ExpiredPrice[], confirmed: readonly string[]): { success: false; error: string; expired: ExpiredPrice[] } | null {
  const left = list.filter(e => !confirmed.includes(e.key))
  if (left.length === 0) return null
  return {
    success: false,
    error: `${left.length} price${left.length === 1 ? ' is' : 's are'} used outside ${left.length === 1 ? 'its' : 'their'} dates. ${describeExpired(left)}.`,
    expired: left,
  }
}

/** A partner's calculator quote keeps what was out of date on its own lines. */
export function snapshotExpired(services: unknown): ExpiredPrice[] {
  const out = new Map<string, ExpiredPrice>()
  for (const raw of Array.isArray(services) ? services : []) {
    const line = raw as { expired?: { key?: unknown; note?: unknown }; service_name?: unknown; day_number?: unknown } | null
    const { key, note } = line?.expired ?? {}
    if (typeof key !== 'string' || typeof note !== 'string' || out.has(key)) continue
    const day = Number(line!.day_number)
    out.set(key, { key, note, name: String(line!.service_name ?? 'Service'), day: day > 0 ? day : null })
  }
  return [...out.values()]
}
