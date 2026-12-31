// ============================================
// Supplier payments: what to pay, to whom, by when
// ============================================
// docs/plans/SUPPLIER-PAYMENTS.md. Pure: the routes, the pages and the tests
// share it.
//
// A booking's supplier line (booking_supplier_status) is owed on its
// supplier's payment term, else the company's default for its type
// (migration 541). The amount is the confirmed cost, else the quoted one
// (an estimate), in the line's own currency — never converted. Payments are
// split over lines; a line is done once paid in full or marked "nothing
// more to pay".

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import { lineService } from '@/lib/bookings/service-label'
import { normalizeStatus } from '@/lib/bookings/service-booking-states'

export const PAY_RULES = ['before', 'on_day', 'after', 'monthly', 'when_booked'] as const
export type PayRule = (typeof PAY_RULES)[number]
export interface PayTerm { rule: PayRule; days: number; deposit: number }

export const PAY_TYPES = ['hotel', 'cruise', 'guide', 'transport', 'restaurant', 'activity', 'entrance', 'flight', 'other'] as const
export type PayType = (typeof PAY_TYPES)[number]
export const PAY_TYPE_LABEL: Record<PayType, string> = {
  hotel: msg('Hotels'), cruise: msg('Nile cruises'), guide: msg('Guides'), transport: msg('Transport'), restaurant: msg('Restaurants'),
  activity: msg('Activities'), entrance: msg('Entrance tickets'), flight: msg('Flights'), other: msg('Other'),
}

/** The owner's defaults (18 Dec 2026); the same as migration 541's. */
export const DEFAULT_TERMS: Record<PayType, PayTerm> = {
  hotel: { rule: 'before', days: 14, deposit: 0 },
  cruise: { rule: 'before', days: 30, deposit: 25 },
  guide: { rule: 'monthly', days: 5, deposit: 0 },
  transport: { rule: 'after', days: 7, deposit: 0 },
  restaurant: { rule: 'on_day', days: 0, deposit: 0 },
  activity: { rule: 'on_day', days: 0, deposit: 0 },
  entrance: { rule: 'on_day', days: 0, deposit: 0 },
  flight: { rule: 'when_booked', days: 0, deposit: 0 },
  other: { rule: 'on_day', days: 0, deposit: 0 },
}

export const PAY_METHODS = ['transfer', 'cash', 'card', 'instapay', 'other'] as const
export type PayMethod = (typeof PAY_METHODS)[number]
export const METHOD_LABEL: Record<PayMethod, string> = {
  transfer: msg('Bank transfer'), cash: msg('Cash'), card: msg('Card'), instapay: msg('InstaPay'), other: msg('Other'),
}

/** A term as typed, checked; null when it is not one. */
export function cleanTerm(v: unknown): PayTerm | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (!(PAY_RULES as readonly string[]).includes(String(o.rule))) return null
  const rule = o.rule as PayRule
  const days = Math.round(Number(o.days ?? 0))
  const deposit = Math.round(Number(o.deposit ?? 0))
  if (!Number.isFinite(days) || !Number.isFinite(deposit) || deposit < 0 || deposit > 100) return null
  if (rule === 'monthly' ? days < 1 || days > 28 : days < 0 || days > 365) return null
  return { rule, days: rule === 'on_day' || rule === 'when_booked' ? 0 : days, deposit: rule === 'when_booked' ? 0 : deposit }
}

/** The line's type as the terms know it. */
export function payTypeOf(supplierType: string | null | undefined): PayType {
  const t = (supplierType || '').toLowerCase()
  return (PAY_TYPES as readonly string[]).includes(t) ? (t as PayType) : t === 'driver' ? 'guide' : 'other'
}

/** The supplier's own term, else the company's for the type, else the default. */
export function termFor(supplierType: string | null | undefined, supplierTerm: unknown, companyTerms: unknown): PayTerm {
  const own = cleanTerm(supplierTerm)
  if (own) return own
  const type = payTypeOf(supplierType)
  const company = companyTerms && typeof companyTerms === 'object' ? cleanTerm((companyTerms as Record<string, unknown>)[type]) : null
  return company ?? DEFAULT_TERMS[type]
}

/** The term in words; `nth` writes the day of the month ("5th"). */
export function termText(term: PayTerm, { t, tn }: Words = ENGLISH, nth: (n: number) => string = ordinal): string {
  const main = term.rule === 'before' ? tn(term.days, { one: '{count} day before the service', other: '{count} days before the service' })
    : term.rule === 'after' ? tn(term.days, { one: '{count} day after the service', other: '{count} days after the service' })
    : term.rule === 'monthly' ? t('by the {day} of the month after', { day: nth(term.days) })
    : term.rule === 'when_booked' ? t('when confirmed') : t('on the day')
  return term.deposit > 0
    ? t('{percent}% when confirmed, the rest {when}', { percent: term.deposit, when: main })
    : main.charAt(0).toUpperCase() + main.slice(1)
}
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`

export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

// ---------- One line ----------

export interface PayLine {
  id: string
  booking_id: string
  supplier_id: string | null
  supplier_name: string | null
  supplier_type: string | null
  service_description: string | null
  service_date: string | null
  status: string | null
  resource_kind: string | null
  quoted_cost: number | string | null
  confirmed_cost: number | string | null
  cost_currency: string | null
  confirmed_at: string | null
  requested_at: string | null
  pay_due_on: string | null
  pay_settled_at: string | null
}
export interface PayBooking { id: string; booking_number: string | null; trip_name: string | null; currency: string | null; start_date: string | null; booking_date: string | null; created_at: string | null; status: string | null }

export interface Due { on: string; amount: number; kind: 'deposit' | 'balance' }
export interface LineDue {
  lineId: string
  total: number | null
  currency: string
  estimate: boolean
  dues: Due[]
  byHand: boolean
}

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0 }
const r2 = (n: number) => Math.round(n * 100) / 100
const filled = (v: unknown) => v !== null && v !== undefined && v !== '' && Number(v) > 0

/** What the line costs and when it is due. */
export function lineDue(l: PayLine, b: PayBooking, term: PayTerm): LineDue {
  const currency = (l.cost_currency || b.currency || 'EUR').toUpperCase()
  const estimate = !filled(l.confirmed_cost)
  const total = filled(l.confirmed_cost) ? r2(num(l.confirmed_cost)) : filled(l.quoted_cost) ? r2(num(l.quoted_cost)) : null
  const day = (l.service_date || b.start_date || b.booking_date || b.created_at || '').slice(0, 10)
  const booked = (l.confirmed_at || b.booking_date || b.created_at || day).slice(0, 10)
  if (total === null || !day) return { lineId: l.id, total, currency, estimate, dues: [], byHand: !!l.pay_due_on }
  let on = term.rule === 'before' ? addDays(day, -term.days)
    : term.rule === 'after' ? addDays(day, term.days)
    : term.rule === 'monthly' ? monthAfter(day, term.days)
    : term.rule === 'when_booked' ? booked : day
  const byHand = !!l.pay_due_on
  if (l.pay_due_on) on = l.pay_due_on.slice(0, 10)
  const dues: Due[] = []
  if (term.deposit > 0 && term.deposit < 100) {
    const deposit = r2(total * term.deposit / 100)
    const depositOn = booked < on ? booked : on
    dues.push({ on: depositOn, amount: deposit, kind: 'deposit' })
    dues.push({ on, amount: r2(total - deposit), kind: 'balance' })
  } else {
    dues.push({ on: term.deposit >= 100 ? (booked < on ? booked : on) : on, amount: total, kind: 'balance' })
  }
  return { lineId: l.id, total, currency, estimate, dues, byHand }
}

function monthAfter(day: string, dayOfMonth: number): string {
  const [y, m] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m, dayOfMonth)).toISOString().slice(0, 10)
}

export type PayState = 'paid' | 'overdue' | 'week' | 'month' | 'later' | 'no_price'
export const STATE_LABEL: Record<PayState, string> = {
  overdue: 'Overdue', week: 'Due in the next 7 days', month: 'Due in the next 30 days', later: 'Later', paid: 'Paid', no_price: 'No price yet',
}

export interface LineStanding {
  state: PayState
  paid: number
  left: number
  /** The next amount and day still to pay. */
  next: Due | null
}

/** Where a line stands, given what was paid on it. Payments go to the deposit first. */
export function lineStanding(d: LineDue, paid: number, settled: boolean, today: string): LineStanding {
  if (settled) return { state: 'paid', paid: r2(paid), left: 0, next: null }
  if (d.total === null || !d.dues.length) return { state: paid > 0 ? 'paid' : 'no_price', paid: r2(paid), left: 0, next: null }
  const left = r2(Math.max(0, d.total - paid))
  if (left <= 0.005) return { state: 'paid', paid: r2(paid), left: 0, next: null }
  let rest = paid
  let next: Due | null = null
  for (const due of d.dues) {
    const owed = r2(due.amount - Math.min(rest, due.amount))
    rest = Math.max(0, rest - due.amount)
    if (owed > 0.005) { next = { ...due, amount: owed }; break }
  }
  const on = next!.on
  const state: PayState = on < today ? 'overdue' : on <= addDays(today, 7) ? 'week' : on <= addDays(today, 30) ? 'month' : 'later'
  return { state, paid: r2(paid), left, next }
}

/** A line that can be owed: not dropped, not the company's own people or car. */
export function isPayable(l: Pick<PayLine, 'status' | 'resource_kind'>, paid: number): boolean {
  if (l.resource_kind === 'own') return false
  const s = normalizeStatus(l.status)
  if (s === 'cancelled' || s === 'declined' || s === 'expired') return paid > 0
  return true
}

// ---------- The list ----------

export interface ToPayLine {
  lineId: string; bookingId: string; bookingNumber: string | null; tripName: string | null
  service: string; serviceDate: string | null; supplierId: string | null; supplierName: string; supplierType: string
  currency: string; total: number | null; estimate: boolean; paid: number; left: number
  next: Due | null; state: PayState; byHand: boolean; term: PayTerm
}
export interface ToPaySupplier {
  key: string; name: string; supplierId: string | null; type: string
  /** False for the lines of a type that have no supplier chosen yet. */
  chosen: boolean
  lines: ToPayLine[]
  /** Still to pay, per currency. */
  left: Array<{ currency: string; amount: number }>
  /** The most pressing state of its lines. */
  state: PayState
  next: string | null
}

const ORDER: PayState[] = ['overdue', 'week', 'month', 'later', 'no_price', 'paid']

export function toPay(input: {
  lines: PayLine[]
  bookings: Map<string, PayBooking>
  paidByLine: Map<string, number>
  supplierTerms: Map<string, unknown>
  companyTerms: unknown
  today: string
  /** Also list the lines paid in full (for the "Paid" view). */
  withPaid?: boolean
}): { suppliers: ToPaySupplier[]; totals: Record<'overdue' | 'week' | 'month' | 'later', Array<{ currency: string; amount: number }>>; noPrice: number } {
  const groups = new Map<string, ToPaySupplier>()
  const totals = { overdue: [], week: [], month: [], later: [] } as Record<'overdue' | 'week' | 'month' | 'later', Array<{ currency: string; amount: number }>>
  let noPrice = 0
  for (const l of input.lines) {
    const b = input.bookings.get(l.booking_id)
    if (!b || (b.status || '') === 'cancelled' && !(input.paidByLine.get(l.id) ?? 0)) continue
    const paid = input.paidByLine.get(l.id) ?? 0
    if (!isPayable(l, paid)) continue
    const term = termFor(l.supplier_type, l.supplier_id ? input.supplierTerms.get(l.supplier_id) : null, input.companyTerms)
    const due = lineDue(l, b, term)
    const st = lineStanding(due, paid, !!l.pay_settled_at, input.today)
    if (st.state === 'no_price') noPrice++
    if (st.state === 'paid' && !input.withPaid) continue
    // Lines with no supplier chosen yet are grouped by type, not in one heap.
    const named = (l.supplier_name || '').trim()
    const name = named || `${PAY_TYPE_LABEL[payTypeOf(l.supplier_type)]}: no supplier chosen`
    const key = l.supplier_id || (named ? `name:${named.toLowerCase()}` : `none:${payTypeOf(l.supplier_type)}`)
    const g = groups.get(key) ?? { key, name, supplierId: l.supplier_id, type: l.supplier_type || 'other', chosen: !!named || !!l.supplier_id, lines: [], left: [], state: 'paid' as PayState, next: null }
    groups.set(key, g)
    g.lines.push({
      lineId: l.id, bookingId: b.id, bookingNumber: b.booking_number, tripName: b.trip_name,
      service: lineService(l), serviceDate: (l.service_date || b.start_date || '').slice(0, 10) || null,
      supplierId: l.supplier_id, supplierName: name, supplierType: l.supplier_type || 'other',
      currency: due.currency, total: due.total, estimate: due.estimate, paid: st.paid, left: st.left,
      next: st.next, state: st.state, byHand: due.byHand, term,
    })
    if (ORDER.indexOf(st.state) < ORDER.indexOf(g.state)) g.state = st.state
    if (st.left > 0) {
      add(g.left, due.currency, st.left)
      if (st.next && (!g.next || st.next.on < g.next)) g.next = st.next.on
      if (st.state !== 'paid' && st.state !== 'no_price') add(totals[st.state], due.currency, st.left)
    }
  }
  const suppliers = [...groups.values()]
  for (const g of suppliers) g.lines.sort((a, b) => (a.next?.on ?? '9999').localeCompare(b.next?.on ?? '9999') || (a.serviceDate ?? '').localeCompare(b.serviceDate ?? ''))
  suppliers.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || (a.next ?? '9999').localeCompare(b.next ?? '9999') || a.name.localeCompare(b.name))
  return { suppliers, totals, noPrice }
}

function add(list: Array<{ currency: string; amount: number }>, currency: string, amount: number) {
  const m = list.find(x => x.currency === currency)
  if (m) m.amount = r2(m.amount + amount)
  else list.push({ currency, amount: r2(amount) })
}

// ---------- A payment over lines ----------

/**
 * Split `amount` over the chosen lines, the earliest due first, each up to
 * what is left on it. A payment for one line may be more than is left on it
 * (the price went up); over several lines it may not, as nobody could say
 * which line the extra was for.
 */
export function splitPayment(amount: number, lines: Array<{ id: string; left: number; next: string | null }>):
  { ok: true; splits: Array<{ lineId: string; amount: number }> } | { ok: false; error: string } {
  const total = r2(amount)
  if (!(total > 0)) return { ok: false, error: msg('Give the amount paid.') }
  if (!lines.length) return { ok: false, error: msg('Choose what this payment is for.') }
  if (lines.length === 1) return { ok: true, splits: [{ lineId: lines[0].id, amount: total }] }
  const owed = r2(lines.reduce((t, l) => t + l.left, 0))
  if (total > owed + 0.005) return { ok: false, error: msg('That is more than what is left on these lines. Pay the extra on one line.') }
  const sorted = [...lines].sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'))
  let rest = total
  const splits: Array<{ lineId: string; amount: number }> = []
  for (const l of sorted) {
    if (rest <= 0.005) break
    const part = r2(Math.min(rest, l.left))
    if (part > 0) splits.push({ lineId: l.id, amount: part })
    rest = r2(rest - part)
  }
  return { ok: true, splits }
}

/**
 * The lines still shown as owed (or with no price) for services before
 * `before`: what "already paid before Autoura" would take off the list.
 */
export function oldOpenLines(data: Omit<Parameters<typeof toPay>[0], 'today' | 'withPaid'>, before: string, today: string):
  { ids: string[]; count: number; left: Array<{ currency: string; amount: number }> } {
  const ids: string[] = []
  const left: Array<{ currency: string; amount: number }> = []
  for (const g of toPay({ ...data, today }).suppliers) {
    for (const l of g.lines) {
      if (l.state === 'paid' || !l.serviceDate || l.serviceDate >= before) continue
      ids.push(l.lineId)
      if (l.left > 0) add(left, l.currency, l.left)
    }
  }
  return { ids, count: ids.length, left }
}
