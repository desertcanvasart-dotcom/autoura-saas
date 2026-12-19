// ============================================
// Trip cash, stage C: a receipt photo sent on WhatsApp (pure parts)
// ============================================
// docs/plans/TRIP-CASH.md, choices of 2026-12-19: a photo from the number of
// someone carrying cash, from the day before their trip to 3 days after it,
// on one trip only, is read into a waiting payment. Not a receipt, no clear
// total, or a currency they don't carry: nothing.

const DAY = 864e5
export const BEFORE_DAYS = 1
export const AFTER_DAYS = 3

/** The last 10 digits: "+20 100 123 4567", "0100 123 4567" and "00201001234567" match. */
export function phoneTail(phone: string | null | undefined): string | null {
  const d = String(phone ?? '').replace(/\D/g, '')
  return d.length >= 9 ? d.slice(-10) : null
}
export const samePhone = (a: string | null | undefined, b: string | null | undefined) => {
  const x = phoneTail(a), y = phoneTail(b)
  return !!x && !!y && (x.length === y.length ? x === y : x.endsWith(y) || y.endsWith(x))
}

/** The trip is running for its cash: from the day before it starts to 3 days after it ends. */
export function inWindow(start: string | null, end: string | null, today: string): boolean {
  if (!start) return false
  const t = Date.parse(`${today}T00:00:00Z`)
  return t >= Date.parse(`${start.slice(0, 10)}T00:00:00Z`) - BEFORE_DAYS * DAY && t <= Date.parse(`${(end ?? start).slice(0, 10)}T00:00:00Z`) + AFTER_DAYS * DAY
}

export interface CashOnTrip { floatId: string; bookingId: string; holderName: string; currency: string; start: string | null; end: string | null; settled: boolean; phone: string | null }

/** The sender's open cash on the one trip running now; null when none or more than one trip. */
export function cashForSender(rows: readonly CashOnTrip[], sender: string, today: string): CashOnTrip[] | null {
  const mine = rows.filter(r => !r.settled && samePhone(r.phone, sender) && inWindow(r.start, r.end, today))
  const trips = new Set(mine.map(r => r.bookingId))
  if (trips.size !== 1) return null
  // One person on that trip (the same number could be saved for two names).
  const names = new Set(mine.map(r => r.holderName.trim().toLowerCase()))
  return names.size === 1 ? mine : null
}

export interface Reading { receipt: boolean; total: number | null; currency: string | null; date: string | null; what: string }

export const RECEIPT_PROMPT = `This photo was sent on WhatsApp by a tour guide or representative in Egypt who pays for things on a trip from cash the company gave them.
Is it a receipt, a bill, an invoice or a ticket for something paid? If yes, read it. It may be in Arabic or English, printed or handwritten.
Answer with JSON only, no other text:
{"receipt": true or false, "total": the total paid as a number or null if it is not clear, "currency": "EGP", "USD" or another 3-letter code, or null if none is shown, "date": "YYYY-MM-DD" or null, "what": what was paid for, in English, short, listing the items when there are several}
Egyptian pounds may be written LE, L.E., EGP, ج.م or جنيه. Use the total actually paid (after tax and service), not a single line.`

/** The model's answer as a reading, or null when it is not JSON as asked. */
export function parseReading(text: string): Reading | null {
  const m = text.match(/\{[\s\S]*\}/)
  if (!m) return null
  try {
    const o = JSON.parse(m[0]) as Record<string, unknown>
    const total = typeof o.total === 'number' ? o.total : typeof o.total === 'string' ? Number(o.total.replace(/[^\d.]/g, '')) : null
    const currency = typeof o.currency === 'string' && /^[A-Za-z]{3}$/.test(o.currency.trim()) ? o.currency.trim().toUpperCase() : null
    const date = typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && !Number.isNaN(Date.parse(o.date)) ? o.date : null
    return { receipt: o.receipt === true, total: total !== null && Number.isFinite(total) ? total : null, currency, date, what: String(o.what ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) }
  } catch {
    return null
  }
}

export interface Payment { floatId: string; currency: string; amount: number; spentOn: string; description: string }

/** What the reading becomes, or why nothing is made. */
export function paymentFrom(r: Reading | null, cash: readonly CashOnTrip[], today: string): Payment | { skip: string } {
  if (!r || !r.receipt) return { skip: 'not a receipt' }
  if (r.total === null || r.total <= 0 || r.total > 1e7) return { skip: 'no clear total' }
  const f = r.currency ? cash.find(c => c.currency === r.currency) : cash.length === 1 ? cash[0] : undefined
  if (!f) return { skip: r.currency ? `they carry no ${r.currency}` : 'no currency shown' }
  // The day on the receipt when it falls in the trip's window; today otherwise.
  const spentOn = r.date && inWindow(f.start, f.end, r.date) && r.date <= today ? r.date : today
  return { floatId: f.floatId, currency: f.currency, amount: Math.round(r.total * 100) / 100, spentOn, description: r.what || 'Receipt sent on WhatsApp' }
}
