// ============================================
// The Finance page: money from bookings
// ============================================
// What was sold, what came in, what customers still owe, what is owed to
// suppliers, and each booked trip's profit. Built from bookings, their
// payments and their supplier lines, because that is where an agency
// records its money; the old page read only invoices and the Expenses list,
// and showed a company with three booked trips one invoice and no costs.
//
// Only trip money: an expense not tied to a trip is not read at all.
//
// A trip's costs, without counting anything twice:
//   · each supplier line on the booking: the expense made from it once there
//     is one (what was actually paid), else its confirmed price, else its
//     quoted price;
//   · each priced service of the trip that no supplier line covers (an
//     entrance ticket nobody books ahead): its cost from the quote;
//   · the trip's other expenses (a tip on the day), and commissions paid out
//     less commissions earned.
//
// Pure: the route gathers the rows and passes a converter, the tests pass
// their own.

import { lineDue, lineStanding, termFor, type PayBooking, type PayLine } from '@/lib/supplier-payments'

const payLine = (l: FinLine): PayLine => ({
  id: l.id, booking_id: l.booking_id, supplier_id: l.supplier_id ?? null, supplier_name: l.supplier_name, supplier_type: l.supplier_type,
  service_description: null, service_date: l.service_date, status: l.status, resource_kind: l.resource_kind ?? null,
  quoted_cost: l.quoted_cost, confirmed_cost: l.confirmed_cost, cost_currency: l.cost_currency, confirmed_at: l.confirmed_at ?? null,
  requested_at: l.requested_at ?? null, pay_due_on: l.pay_due_on ?? null, pay_settled_at: l.pay_settled_at ?? null,
})
const payBooking = (b: FinBooking): PayBooking => ({
  id: b.id, booking_number: b.booking_number, trip_name: b.trip_name, currency: b.currency, start_date: b.start_date,
  booking_date: b.booking_date, created_at: b.created_at, status: b.status,
})

export interface FinBooking {
  id: string
  booking_number: string | null
  itinerary_id: string | null
  trip_name: string | null
  client_name: string | null
  booking_date: string | null
  created_at: string | null
  start_date: string | null
  status: string | null
  total_amount: number | string | null
  currency: string | null
  deposit_amount: number | string | null
  total_paid: number | string | null
  payment_deadline: string | null
}

export interface FinPayment {
  booking_id: string
  amount: number | string | null
  currency: string | null
  payment_type: string | null
  status: string | null
  payment_date: string | null
}

export interface FinLine {
  id: string
  booking_id: string
  itinerary_service_id: string | null
  supplier_name: string | null
  supplier_type: string | null
  service_date: string | null
  quoted_cost: number | string | null
  confirmed_cost: number | string | null
  cost_currency: string | null
  status: string | null
  /** Marked "nothing more to pay" (Supplier bills › To pay, migration 541). */
  pay_settled_at?: string | null
  /** For the due date (541): when read, what is owed goes by when it must be paid. */
  supplier_id?: string | null
  resource_kind?: string | null
  confirmed_at?: string | null
  requested_at?: string | null
  pay_due_on?: string | null
}

/** Supplier payments (migration 541): terms, and what was paid on each line. */
export interface FinPay {
  supplierTerms: Map<string, unknown>
  companyTerms: unknown
  payments: Array<{ line_id: string; amount: number | string; paid_on: string }>
}

export interface FinExpense {
  itinerary_id: string | null
  amount: number | string | null
  currency: string | null
  status: string | null
  payment_date: string | null
  expense_date: string | null
  booking_supplier_status_id: string | null
  /** The priced service it pays for (a ticket paid from trip cash, migration 540). */
  itinerary_service_id?: string | null
}

export interface FinService {
  id: string
  itinerary_id: string
  total_cost: number | string | null
}

export interface FinCommission {
  itinerary_id: string | null
  commission_amount: number | string | null
  currency: string | null
  commission_type: string | null
  status: string | null
}

export interface FinInvoice {
  total_amount: number | string | null
  tax_amount: number | string | null
  currency: string | null
  issue_date: string | null
}

/** An amount in the report's currency, at the rate of `date` (today when null); null: no rate. */
export type Convert = (amount: number, currency: string, date: string | null) => number | null

export interface Money { currency: string; amount: number }

export interface FinanceReport {
  currency: string
  sold: { total: number; trips: number; previous: number | null }
  received: { total: number; payments: number }
  owedByCustomers: { total: number; bookings: number; late: number }
  owedToSuppliers: { approx: number; byCurrency: Money[]; lines: number }
  comingIn: Array<{
    bookingId: string; number: string; name: string
    kind: 'deposit' | 'balance'; amount: number; original: Money
    due: string | null; late: boolean
  }>
  /** True: goingOut is by due date ('past' = overdue); false: by service date. */
  goingOutByDue: boolean
  goingOut: Array<{ key: 'past' | 'soon' | 'later' | 'far' | 'undated'; byCurrency: Money[]; approx: number; lines: number }>
  suppliers: Array<{ name: string; type: string; byCurrency: Money[]; approx: number; lines: number; next: string | null; paid: number }>
  trips: Array<{
    bookingId: string; itineraryId: string | null; number: string; name: string; start: string | null
    sold: number; costs: number; profit: number; margin: number | null
    /** Some cost is still a quoted price, not a confirmed or paid one. */
    estimated: boolean
    /** Supplier lines with no price at all: the costs are short by them. */
    unpriced: number
  }>
  months: Array<{ month: string; in: number; out: number; expected: boolean }>
  vat: { collected: number; invoices: number } | null
  /** Amounts left out because no exchange rate was found. */
  leftOut: number
}

const CANCELLED = new Set(['cancelled', 'canceled'])
const DROPPED_LINE = new Set(['cancelled', 'canceled', 'declined', 'rejected'])
const MONEY_IN = new Set(['received', 'cleared', 'completed', 'paid', 'succeeded'])

const num = (v: unknown): number => {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}
const cur = (c: string | null | undefined, fallback: string): string => (c || '').trim().toUpperCase() || fallback
const day = (d: string | null | undefined): string | null => (d ? String(d).slice(0, 10) : null)
const round = (n: number): number => Math.round(n * 100) / 100

function addTo(list: Money[], currency: string, amount: number): void {
  const hit = list.find(m => m.currency === currency)
  if (hit) hit.amount = round(hit.amount + amount)
  else list.push({ currency, amount: round(amount) })
}
const sortMoney = (list: Money[]): Money[] => list.sort((a, b) => b.amount - a.amount)

/** The date a booking was made: its own booking date, else when it was saved. */
export const bookedOn = (b: FinBooking): string | null => day(b.booking_date) ?? day(b.created_at)

export interface FinanceInput {
  currency: string
  from: string
  to: string
  /** The period before, for the comparison (both days counted); null: none. */
  previousFrom: string | null
  previousTo: string | null
  today: string
  bookings: FinBooking[]
  payments: FinPayment[]
  lines: FinLine[]
  expenses: FinExpense[]
  services: FinService[]
  commissions: FinCommission[]
  invoices: FinInvoice[]
  convert: Convert
  /** When given, supplier money goes by its due date, less part payments. */
  pay?: FinPay
}

export function financeReport(input: FinanceInput): FinanceReport {
  const { currency, from, to, today, convert } = input
  let leftOut = 0
  const money = (amount: number, c: string, date: string | null): number => {
    if (!amount) return 0
    const v = convert(amount, c, date)
    if (v === null) { leftOut++; return 0 }
    return v
  }
  const within = (d: string | null, a: string, b: string) => !!d && d >= a && d <= b

  const live = input.bookings.filter(b => !CANCELLED.has((b.status || '').toLowerCase()))
  const byId = new Map(live.map(b => [b.id, b]))
  const tripCur = (b: FinBooking) => cur(b.currency, currency)
  const nameOf = (b: FinBooking) => b.client_name || b.trip_name || b.booking_number || 'Booking'

  // ---------- Sold ----------
  const soldNow = live.filter(b => within(bookedOn(b), from, to))
  const sold = soldNow.reduce((s, b) => s + money(num(b.total_amount), tripCur(b), bookedOn(b)), 0)
  let previous: number | null = null
  if (input.previousFrom && input.previousTo) {
    const before = live.filter(b => within(bookedOn(b), input.previousFrom!, input.previousTo!))
    previous = before.length ? before.reduce((s, b) => s + money(num(b.total_amount), tripCur(b), bookedOn(b)), 0) : null
  }

  // ---------- Received ----------
  const signed = (p: FinPayment) => (p.payment_type || '').toLowerCase() === 'refund' ? -num(p.amount) : num(p.amount)
  const counted = input.payments.filter(p => byId.has(p.booking_id) && MONEY_IN.has((p.status || '').toLowerCase()))
  const inPeriod = counted.filter(p => within(day(p.payment_date), from, to))
  const received = inPeriod.reduce((s, p) => s + money(signed(p), cur(p.currency, tripCur(byId.get(p.booking_id)!)), day(p.payment_date)), 0)

  // ---------- Coming in: what each open booking still owes ----------
  const comingIn: FinanceReport['comingIn'] = []
  for (const b of live) {
    const owed = round(num(b.total_amount) - num(b.total_paid))
    if (owed <= 0.005) continue
    const depositShort = num(b.deposit_amount) > 0 && num(b.total_paid) + 0.005 < num(b.deposit_amount)
    const due = day(b.payment_deadline) ?? day(b.start_date)
    comingIn.push({
      bookingId: b.id, number: b.booking_number || '', name: nameOf(b),
      kind: depositShort ? 'deposit' : 'balance',
      amount: round(money(owed, tripCur(b), null)),
      original: { currency: tripCur(b), amount: owed },
      due, late: !!due && due < today,
    })
  }
  comingIn.sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'))

  // ---------- Supplier lines: cost, and whether still owed ----------
  const covered = new Set<string>()
  const expensesOf = new Map<string, FinExpense[]>()
  const loose = new Map<string, FinExpense[]>()
  for (const e of input.expenses) {
    if ((e.status || '').toLowerCase() === 'rejected') continue
    // What was paid for a service replaces its price in the quote.
    if (e.itinerary_service_id) covered.add(e.itinerary_service_id)
    if (e.booking_supplier_status_id) {
      const l = expensesOf.get(e.booking_supplier_status_id) ?? []
      l.push(e); expensesOf.set(e.booking_supplier_status_id, l)
    } else if (e.itinerary_id) {
      const l = loose.get(e.itinerary_id) ?? []
      l.push(e); loose.set(e.itinerary_id, l)
    }
  }
  const expenseDate = (e: FinExpense) => day(e.payment_date) ?? day(e.expense_date)

  const goingOut = new Map<string, FinanceReport['goingOut'][number]>()
  const suppliers = new Map<string, FinanceReport['suppliers'][number]>()
  const lineCost = new Map<string, number>() // booking id -> costs in report currency
  const estimated = new Set<string>()
  const unpriced = new Map<string, number>()
  const owedTotal: Money[] = []
  let owedApprox = 0
  let owedLines = 0
  const soonEnd = addDays(today, 30)
  const laterEnd = addDays(today, 90)
  const outByMonth = new Map<string, number>()

  const paidOn = new Map<string, Array<{ amount: number; on: string }>>()
  for (const p of input.pay?.payments ?? []) {
    paidOn.set(p.line_id, [...(paidOn.get(p.line_id) ?? []), { amount: num(p.amount), on: p.paid_on.slice(0, 10) }])
  }

  for (const l of input.lines) {
    const b = byId.get(l.booking_id)
    if (!b || DROPPED_LINE.has((l.status || '').toLowerCase())) continue
    if (l.itinerary_service_id) covered.add(l.itinerary_service_id)
    const spent = expensesOf.get(l.id) ?? []
    const c = cur(l.cost_currency, tripCur(b))
    const price = l.confirmed_cost !== null && l.confirmed_cost !== undefined && l.confirmed_cost !== '' ? num(l.confirmed_cost)
      : l.quoted_cost !== null && l.quoted_cost !== undefined && l.quoted_cost !== '' ? num(l.quoted_cost) : null
    let cost = 0
    if (spent.length) {
      for (const e of spent) cost += money(num(e.amount), cur(e.currency, c), expenseDate(e))
    } else if (price !== null) {
      cost = money(price, c, null)
      if (l.confirmed_cost === null || l.confirmed_cost === undefined || l.confirmed_cost === '') estimated.add(b.id)
    } else {
      unpriced.set(b.id, (unpriced.get(b.id) ?? 0) + 1)
    }
    lineCost.set(b.id, (lineCost.get(b.id) ?? 0) + cost)

    const name = l.supplier_name || 'Supplier not named'
    const s = suppliers.get(name) ?? { name, type: l.supplier_type || 'other', byCurrency: [], approx: 0, lines: 0, next: null, paid: 0 }
    suppliers.set(name, s)
    const paid = spent.filter(e => (e.status || '').toLowerCase() === 'paid')
    for (const e of paid) {
      s.paid = round(s.paid + money(num(e.amount), cur(e.currency, c), expenseDate(e)))
      const m = expenseDate(e)?.slice(0, 7)
      if (m) outByMonth.set(m, (outByMonth.get(m) ?? 0) + money(num(e.amount), cur(e.currency, c), expenseDate(e)))
    }
    // Part payments (Supplier bills › To pay) leave before the expense is paid.
    const parts = paid.length ? [] : paidOn.get(l.id) ?? []
    for (const p of parts) {
      s.paid = round(s.paid + money(p.amount, c, p.on))
      const m = p.on.slice(0, 7)
      outByMonth.set(m, (outByMonth.get(m) ?? 0) + money(p.amount, c, p.on))
    }
    // Paid, or marked as settled (paid before Autoura, or a discount).
    if (paid.length || price === null || l.pay_settled_at) continue

    // Still owed: by when it must be paid when the terms are known, else by the service.
    let when = day(l.service_date) ?? day(b.start_date)
    let owed = price
    if (input.pay) {
      if (l.resource_kind === 'own') continue
      const term = termFor(l.supplier_type, l.supplier_id ? input.pay.supplierTerms.get(l.supplier_id) : null, input.pay.companyTerms)
      const due = lineDue(payLine(l), payBooking(b), term)
      const st = lineStanding(due, parts.reduce((t, p) => t + p.amount, 0), false, today)
      if (!st.next || st.left <= 0) continue
      when = st.next.on
      owed = st.left
    }
    const key: FinanceReport['goingOut'][number]['key'] = !when ? 'undated' : when < today ? 'past' : when <= soonEnd ? 'soon' : when <= laterEnd ? 'later' : 'far'
    const w = goingOut.get(key) ?? { key, byCurrency: [], approx: 0, lines: 0 }
    goingOut.set(key, w)
    const approx = money(owed, c, null)
    addTo(w.byCurrency, c, owed); w.approx = round(w.approx + approx); w.lines++
    addTo(s.byCurrency, c, owed); s.approx = round(s.approx + approx); s.lines++
    if (when && (input.pay || when >= today) && (!s.next || when < s.next)) s.next = when
    addTo(owedTotal, c, owed); owedApprox += approx; owedLines++
    const m = (when && when >= today ? when : today).slice(0, 7)
    outByMonth.set(`~${m}`, (outByMonth.get(`~${m}`) ?? 0) + approx)
  }

  // The trips' other expenses paid out (a tip on the day), month by month.
  const liveTrips = new Map(live.filter(b => b.itinerary_id).map(b => [b.itinerary_id!, b]))
  for (const [it, list] of loose) {
    const b = liveTrips.get(it)
    if (!b) continue
    for (const e of list) {
      const d = expenseDate(e)
      if ((e.status || '').toLowerCase() !== 'paid' || !d) continue
      outByMonth.set(d.slice(0, 7), (outByMonth.get(d.slice(0, 7)) ?? 0) + money(num(e.amount), cur(e.currency, tripCur(b)), d))
    }
  }

  // ---------- Each booked trip's profit ----------
  const servicesOf = new Map<string, FinService[]>()
  for (const s of input.services) {
    const l = servicesOf.get(s.itinerary_id) ?? []
    l.push(s); servicesOf.set(s.itinerary_id, l)
  }
  const commissionsOf = new Map<string, FinCommission[]>()
  for (const c of input.commissions) {
    if (!c.itinerary_id || CANCELLED.has((c.status || '').toLowerCase())) continue
    const l = commissionsOf.get(c.itinerary_id) ?? []
    l.push(c); commissionsOf.set(c.itinerary_id, l)
  }
  const trips: FinanceReport['trips'] = soldNow.map(b => {
    const it = b.itinerary_id
    let costs = lineCost.get(b.id) ?? 0
    let quotedOnly = estimated.has(b.id)
    if (it) {
      for (const s of servicesOf.get(it) ?? []) {
        if (covered.has(s.id) || !num(s.total_cost)) continue
        costs += money(num(s.total_cost), tripCur(b), null)
        quotedOnly = true
      }
      for (const e of loose.get(it) ?? []) costs += money(num(e.amount), cur(e.currency, tripCur(b)), expenseDate(e))

      for (const c of commissionsOf.get(it) ?? []) {
        if ((c.status || '').toLowerCase() === 'disputed' && (c.commission_type || '').toLowerCase() !== 'payable') continue
        const v = money(num(c.commission_amount), cur(c.currency, tripCur(b)), null)
        costs += (c.commission_type || '').toLowerCase() === 'payable' ? v : -v
      }
    }
    const value = money(num(b.total_amount), tripCur(b), bookedOn(b))
    const profit = value - costs
    return {
      bookingId: b.id, itineraryId: it, number: b.booking_number || '', name: nameOf(b), start: day(b.start_date),
      sold: round(value), costs: round(costs), profit: round(profit),
      margin: value > 0 ? Math.round((profit / value) * 1000) / 10 : null,
      estimated: quotedOnly, unpriced: unpriced.get(b.id) ?? 0,
    }
  }).sort((a, b) => b.sold - a.sold)

  // ---------- Money in and out: six months back, three ahead ----------
  const inByMonth = new Map<string, number>()
  for (const p of counted) {
    const d = day(p.payment_date)
    if (!d) continue
    inByMonth.set(d.slice(0, 7), (inByMonth.get(d.slice(0, 7)) ?? 0) + money(signed(p), cur(p.currency, tripCur(byId.get(p.booking_id)!)), d))
  }
  for (const c of comingIn) {
    const m = (c.due && c.due >= today ? c.due : today).slice(0, 7)
    inByMonth.set(`~${m}`, (inByMonth.get(`~${m}`) ?? 0) + c.amount)
  }
  const thisMonth = today.slice(0, 7)
  const months: FinanceReport['months'] = []
  for (let i = -5; i <= 3; i++) {
    const m = shiftMonth(thisMonth, i)
    const past = i < 0
    const nowOrAhead = i >= 0
    months.push({
      month: m,
      in: round((past || i === 0 ? inByMonth.get(m) ?? 0 : 0) + (nowOrAhead ? inByMonth.get(`~${m}`) ?? 0 : 0)),
      out: round((past || i === 0 ? outByMonth.get(m) ?? 0 : 0) + (nowOrAhead ? outByMonth.get(`~${m}`) ?? 0 : 0)),
      expected: i > 0,
    })
  }
  // Anything owed beyond the last month shown stays in the cards and lists.

  // ---------- VAT on invoices sent in the period ----------
  const sent = input.invoices.filter(i => within(day(i.issue_date), from, to))
  const vat = sent.length
    ? { collected: round(sent.reduce((s, i) => s + money(num(i.tax_amount), cur(i.currency, currency), day(i.issue_date)), 0)), invoices: sent.length }
    : null

  const owedByCustomers = comingIn.reduce((s, c) => s + c.amount, 0)
  return {
    currency,
    sold: { total: round(sold), trips: soldNow.length, previous: previous === null ? null : round(previous) },
    received: { total: round(received), payments: inPeriod.length },
    owedByCustomers: { total: round(owedByCustomers), bookings: comingIn.length, late: comingIn.filter(c => c.late).length },
    owedToSuppliers: { approx: round(owedApprox), byCurrency: sortMoney(owedTotal), lines: owedLines },
    comingIn,
    goingOutByDue: !!input.pay,
    goingOut: (['past', 'soon', 'later', 'far', 'undated'] as const)
      .map(k => goingOut.get(k)).filter((w): w is NonNullable<typeof w> => !!w)
      .map(w => ({ ...w, byCurrency: sortMoney(w.byCurrency) })),
    suppliers: [...suppliers.values()].filter(s => s.lines > 0 || s.paid > 0)
      .map(s => ({ ...s, byCurrency: sortMoney(s.byCurrency) }))
      .sort((a, b) => b.approx - a.approx),
    trips,
    months,
    vat,
    leftOut,
  }
}

/** The period's first day, and the period before it to compare with. */
export function financePeriod(range: string, today: string): { from: string; previousFrom: string; previousTo: string } {
  const days = range === '30d' ? 30 : range === '90d' ? 90 : range === '1y' ? 365 : 0
  if (days) {
    const from = addDays(today, -(days - 1))
    return { from, previousFrom: addDays(from, -days), previousTo: addDays(from, -1) }
  }
  // This year so far, against the same days of last year.
  const y = Number(today.slice(0, 4))
  return { from: `${y}-01-01`, previousFrom: `${y - 1}-01-01`, previousTo: `${y - 1}${today.slice(4)}` }
}

export function addDays(d: string, n: number): string {
  const t = new Date(`${d}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}

function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1 + n, 1))
  return t.toISOString().slice(0, 7)
}
