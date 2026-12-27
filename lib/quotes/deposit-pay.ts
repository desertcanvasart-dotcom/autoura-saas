// ============================================
// The deposit after Accept (migration 548, owner 2026-12-19)
// ============================================
// The customer accepts the quote page, and the link to pay the deposit is
// there at once; the rest is paid on arrival (or N days before). Tab makes a
// link per customer, so the quote carries its own; a company may also keep
// one general link. Autoura shows the link and the amounts; it takes no money.

export type BalanceDue = 'on_arrival' | 'before_trip'

export interface BalanceRule {
  /** null: "before or on arrival, as agreed" (the old wording). */
  due: BalanceDue | null
  /** before_trip only. */
  daysBefore: number | null
}

export function balanceRule(tenant: { balance_due?: unknown; balance_days_before?: unknown } | null | undefined): BalanceRule {
  const due = tenant?.balance_due === 'on_arrival' || tenant?.balance_due === 'before_trip' ? tenant.balance_due : null
  const n = Number(tenant?.balance_days_before)
  const daysBefore = due === 'before_trip' && Number.isInteger(n) && n >= 1 && n <= 365 ? n : null
  // "Before the trip" with no number of days says nothing: the old wording.
  if (due === 'before_trip' && daysBefore == null) return { due: null, daysBefore: null }
  return { due, daysBefore }
}

/** A payment link as typed: http(s) only, else null. Never shown or saved otherwise. */
export function cleanPayLink(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const t = raw.trim()
  if (!t || t.length > 1000) return null
  try {
    const u = new URL(t)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

/** The quote's own link, else the company's general one. */
export function depositPayLink(quoteLink: unknown, companyLink: unknown): string | null {
  return cleanPayLink(quoteLink) ?? cleanPayLink(companyLink)
}

/** What is left after the deposit, to the cent; null without both figures. */
export function restAfterDeposit(total: number | null | undefined, deposit: number | null | undefined): number | null {
  if (total == null || deposit == null || !Number.isFinite(total) || !Number.isFinite(deposit) || total <= 0) return null
  return Math.round((total - deposit) * 100) / 100
}

/**
 * Whether the page shows "Pay your deposit": accepted and not yet booked, or
 * booked with the deposit not yet paid in full. A booking with no deposit
 * figure shows it while nothing is paid; one with a deposit of 0 never does.
 */
export function showPayBox(input: {
  accepted: boolean
  booking?: { total_paid?: unknown; deposit_amount?: unknown } | null
}): boolean {
  if (input.booking) {
    const paid = Number(input.booking.total_paid) || 0
    const asked = input.booking.deposit_amount
    const deposit = Number(asked)
    if (asked != null && asked !== '' && deposit === 0) return false
    return Number.isFinite(deposit) && deposit > 0 ? paid < deposit : paid <= 0
  }
  return input.accepted
}
