// ============================================
// A deposit smaller than the one set
// ============================================
// A booking is confirmed when its deposit is in (migration 388). A customer
// who paid less stays on "pending deposit", and the list showed them like one
// who paid nothing (operator, 2026-12-16). A manager may
// accept what was paid as the deposit: the deposit becomes that amount, the
// database confirms the booking from it, and the rest is in the balance.
//
// Pure: the list, the booking page and the route share it.

interface DepositBooking {
  status: string
  deposit_amount: number | string | null | undefined
  total_paid: number | string | null | undefined
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** What is in and what is missing, for a booking waiting on the rest of its
 *  deposit; null when nothing, or enough, was paid. */
export function partDeposit(b: DepositBooking): { paid: number; deposit: number; short: number } | null {
  const paid = round2(Number(b.total_paid) || 0)
  const deposit = round2(Number(b.deposit_amount) || 0)
  if (b.status !== 'pending_deposit' || paid <= 0 || paid >= deposit) return null
  return { paid, deposit, short: round2(deposit - paid) }
}

/**
 * The booking's columns once `paid` is the agreed deposit. The percentage
 * moves with the amount: extras and added travellers work the deposit out
 * again from it, and would bring the old one back. Rounded down, so the
 * deposit it gives is never more than was paid.
 */
export function acceptedDeposit(
  b: { total_amount: number | string | null; base_total_cost?: number | string | null; internal_notes?: string | null; currency: string },
  part: { paid: number; deposit: number },
  by: string | null,
  now: Date,
): { deposit_amount: number; deposit_percent: number; internal_notes: string } {
  const base = Number(b.base_total_cost) > 0 ? Number(b.base_total_cost) : Number(b.total_amount) || 0
  const note = `${now.toISOString().slice(0, 10)}: deposit accepted at ${b.currency} ${part.paid.toFixed(2)} instead of ${part.deposit.toFixed(2)}${by ? ` by ${by}` : ''}.`
  return {
    deposit_amount: part.paid,
    deposit_percent: base > 0 ? Math.min(100, Math.floor((part.paid / base) * 10000) / 100) : 0,
    internal_notes: [b.internal_notes?.trim(), note].filter(Boolean).join('\n'),
  }
}
