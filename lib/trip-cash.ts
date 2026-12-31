// ============================================
// Trip cash: who carries how much, and what comes back
// ============================================
// docs/plans/TRIP-CASH.md. Pure: the routes, the booking page and the tests
// share it.
//
// The suggestion reads the services of the trip that no supplier is booked
// for: those are paid on the spot (entrance tickets, tips, water, check-in
// help). Each goes to the person who pays it, in the currency it is priced
// in — mostly pounds, as the rates keep them.

import { msg } from '@/lib/i18n/core'

export const HOLDER_ROLES = ['guide', 'hotel_rep', 'airport_rep', 'driver'] as const
export type HolderRole = (typeof HOLDER_ROLES)[number]
export const ROLE_LABELS: Record<HolderRole, string> = {
  guide: msg('Guide'), hotel_rep: msg('Hotel representative'), airport_rep: msg('Airport representative'), driver: msg('Driver'),
}
export const isHolderRole = (v: unknown): v is HolderRole => typeof v === 'string' && (HOLDER_ROLES as readonly string[]).includes(v)

export const CASH_CURRENCIES = ['EGP', 'USD'] as const

/** A service of the trip, as the suggestion reads it. */
export interface CashService {
  id: string
  service_type: string | null
  service_name: string | null
  quantity: number | string | null
  total_cost: number | string | null
  supplier_currency: string | null
  supplier_cost_original: number | string | null
  service_date: string | null
}

export interface SuggestedItem { serviceId: string; name: string; date: string | null; amount: number; currency: string }
export interface Suggestion { role: HolderRole; currency: string; amount: number; items: SuggestedItem[] }

/** Services a supplier is booked for are paid by the office, not from cash. */
const NEVER_CASH = new Set(['accommodation', 'hotel', 'cruise', 'flight', 'transportation', 'transport', 'transfer', 'guide'])

const AIRPORT = /\b(airport|arrival|departure|meet(?:ing)?\s*(?:and|&)?\s*greet|meet_greet|visa|terminal)\b/i
const HOTEL = /\b(hotel|check-?in|check-?out|porter|luggage|bell\s*boy|room)\b/i
const ROAD = /\b(fuel|petrol|diesel|toll|parking|car\s*wash)\b/i

/** Who pays a service on the spot. The driver only on a booking with the company's own car. */
export function payerOf(s: Pick<CashService, 'service_type' | 'service_name'>, ownCar: boolean): HolderRole {
  const name = `${s.service_name ?? ''} ${s.service_type ?? ''}`
  if (ownCar && ROAD.test(name)) return 'driver'
  if (AIRPORT.test(name)) return 'airport_rep'
  if (HOTEL.test(name)) return 'hotel_rep'
  return 'guide'
}

const num = (v: unknown): number => {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}
const round = (n: number) => Math.round(n)

/**
 * The cash each person needs, per currency. `covered` holds the services a
 * supplier is booked for. A price kept in pounds or dollars is used as is
 * (per unit, times the quantity); one kept only in the trip's currency is
 * converted into pounds, or left out when there is no rate.
 */
export function suggestCash(input: {
  services: CashService[]
  covered: Set<string>
  tripCurrency: string
  ownCar: boolean
  /** An amount of `from` in pounds; null: no rate. */
  toPounds: (amount: number, from: string) => number | null
}): { suggestions: Suggestion[]; unpriced: string[] } {
  const byKey = new Map<string, Suggestion>()
  const unpriced: string[] = []
  for (const s of input.services) {
    if (input.covered.has(s.id) || NEVER_CASH.has((s.service_type || '').toLowerCase())) continue
    const qty = Math.max(1, num(s.quantity) || 1)
    const own = (s.supplier_currency || '').toUpperCase()
    let amount: number | null = null
    let currency = 'EGP'
    if ((CASH_CURRENCIES as readonly string[]).includes(own) && num(s.supplier_cost_original) > 0) {
      amount = num(s.supplier_cost_original) * qty
      currency = own
    } else if (num(s.total_cost) > 0) {
      amount = input.toPounds(num(s.total_cost), input.tripCurrency)
    }
    if (amount === null || amount <= 0) {
      if (num(s.total_cost) > 0 || num(s.supplier_cost_original) > 0) unpriced.push(s.service_name || 'A service')
      continue
    }
    const role = payerOf(s, input.ownCar)
    const key = `${role}|${currency}`
    const sug = byKey.get(key) ?? { role, currency, amount: 0, items: [] }
    byKey.set(key, sug)
    sug.items.push({ serviceId: s.id, name: s.service_name || 'Service', date: s.service_date, amount: round(amount), currency })
    sug.amount += round(amount)
  }
  const order = (r: HolderRole) => HOLDER_ROLES.indexOf(r)
  const suggestions = [...byKey.values()]
    .map(s => ({ ...s, items: s.items.sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')) }))
    .sort((a, b) => order(a.role) - order(b.role) || a.currency.localeCompare(b.currency))
  return { suggestions, unpriced }
}

// ---------- Where each person's cash stands ----------

export interface FloatRow {
  id: string
  holder_role: string
  holder_name: string
  currency: string
  planned: number | string
  given: number | string
  given_on: string | null
  settle_how: string | null
  settle_amount: number | string | null
  settled_at: string | null
}
export interface SpendRow { float_id: string; amount: number | string; status: string }

export type FloatState = 'planned' | 'carrying' | 'to_settle' | 'settled'

export interface FloatBalance {
  spent: number
  /** given − spent: what should come back; negative: what they are owed. */
  left: number
  state: FloatState
  /** Spent noticeably more than planned. */
  over: boolean
}

/** The trip has ended (the day after its last day has come). */
export const tripEnded = (endDate: string | null, today: string) => !!endDate && endDate.slice(0, 10) < today

export function floatBalance(f: FloatRow, spends: SpendRow[], tripEnd: string | null, today: string): FloatBalance {
  const spent = spends.filter(s => s.float_id === f.id && s.status === 'accepted').reduce((t, s) => t + num(s.amount), 0)
  const left = Math.round((num(f.given) - spent) * 100) / 100
  const state: FloatState = f.settled_at ? 'settled'
    : num(f.given) <= 0 && spent === 0 ? 'planned'
    : tripEnded(tripEnd, today) ? 'to_settle' : 'carrying'
  const planned = num(f.planned)
  return { spent: Math.round(spent * 100) / 100, left, state, over: planned > 0 && spent > planned * 1.15 }
}

/** How a settlement is recorded from what is left: back, kept, paid to them, or even. */
export function settleChoices(left: number): Array<'returned' | 'kept' | 'paid' | 'even'> {
  if (left > 0.005) return ['returned', 'kept']
  if (left < -0.005) return ['paid']
  return ['even']
}

/** A receipt photo is needed above the company's amount for that currency. */
export function needsReceipt(amount: number, currency: string, over: Record<string, unknown> | null | undefined): boolean {
  const limit = Number((over ?? {})[currency])
  return Number.isFinite(limit) && limit > 0 && amount > limit
}

/** The expense category a cash payment is filed under. */
export function expenseCategory(serviceType: string | null | undefined, description: string): string {
  const t = (serviceType || '').toLowerCase()
  if (t.includes('entrance')) return 'entrance'
  if (t.includes('tip')) return 'tipping'
  if (t.includes('meal')) return 'meal'
  if (/\bfuel|petrol|diesel\b/i.test(description)) return 'fuel'
  if (/\btoll\b/i.test(description)) return 'toll'
  if (/\bparking\b/i.test(description)) return 'parking'
  if (/\btip/i.test(description)) return 'tipping'
  if (/\bticket|entrance\b/i.test(description)) return 'entrance'
  return 'other'
}

/** The cash sheet for one person, to print or send on WhatsApp. */
export function cashSheet(opts: {
  bookingNumber: string; tripName: string; holder: string; role: HolderRole
  given: Array<{ currency: string; amount: number }>
  items: SuggestedItem[]
  dayLabel: (iso: string) => string
}): string {
  const money = (n: number, c: string) => `${c} ${Math.round(n).toLocaleString('en-GB')}`
  const lines = [
    `Trip cash, ${opts.bookingNumber}${opts.tripName ? ` (${opts.tripName})` : ''}`,
    `${ROLE_LABELS[opts.role]}: ${opts.holder}`,
    `Given: ${opts.given.map(g => money(g.amount, g.currency)).join(' + ') || 'nothing yet'}`,
  ]
  if (opts.items.length) {
    lines.push('', 'For:')
    for (const i of opts.items) lines.push(`- ${i.date ? `${opts.dayLabel(i.date)}: ` : ''}${i.name}, ${money(i.amount, i.currency)}`)
  }
  lines.push('', 'Please keep every receipt and send a photo of it.')
  return lines.join('\n')
}

// ---------- All the cash still out ----------

export interface OpenFloatRow extends FloatRow {
  booking_id: string
  bookings: { booking_number: string | null; trip_name: string | null; end_date: string | null; status: string | null } | null
}
export interface CashOutRow {
  floatId: string; bookingId: string; bookingNumber: string | null; tripName: string | null; endDate: string | null
  name: string; role: string; currency: string; given: number; spent: number; left: number; state: FloatState
}

/** What is still out, trips to settle first; totals per currency of what
 *  should come back (left) and what is owed to the people (owed). */
export function cashOut(rows: OpenFloatRow[], spends: SpendRow[], today: string): {
  rows: CashOutRow[]; totals: Array<{ currency: string; out: number; owed: number }>
} {
  const out: CashOutRow[] = []
  for (const f of rows) {
    if (f.bookings?.status === 'cancelled' && num(f.given) <= 0) continue
    const b = floatBalance(f, spends, f.bookings?.end_date ?? null, today)
    if (b.state === 'planned') continue
    out.push({
      floatId: f.id, bookingId: f.booking_id, bookingNumber: f.bookings?.booking_number ?? null, tripName: f.bookings?.trip_name ?? null,
      endDate: f.bookings?.end_date ?? null, name: f.holder_name, role: f.holder_role, currency: f.currency,
      given: num(f.given), spent: b.spent, left: b.left, state: b.state,
    })
  }
  const rank = (s: FloatState) => (s === 'to_settle' ? 0 : 1)
  out.sort((a, b) => rank(a.state) - rank(b.state) || (a.endDate ?? '').localeCompare(b.endDate ?? ''))
  const totals = new Map<string, { currency: string; out: number; owed: number }>()
  for (const r of out) {
    const t = totals.get(r.currency) ?? { currency: r.currency, out: 0, owed: 0 }
    if (r.left >= 0) t.out += r.left
    else t.owed -= r.left
    totals.set(r.currency, t)
  }
  return { rows: out, totals: [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency)) }
}
