// ============================================
// Re-price a booking when travellers are added (C1c, ported)
// ============================================
// The booking's total is the price the customer AGREED — a negotiated
// amount, not an engine output. Re-running the pricing engine would both
// guess and discard the negotiation. Instead we extend the exact per-person
// rate the customer already accepted: newTotal = oldTotal / oldPax × newPax.
// Transparent ("the same per-person rate as your booking"), never touches
// the negotiated base, and the operator approves it.
//
// Linear, so it does not discount the fixed costs a larger group shares
// (guide, vehicle) — it errs slightly in the operator's favour, and the
// operator can still adjust afterwards.
//
// Composition with the FX freeze (P4): this adjusts the CLIENT side of a
// booking (total, deposit, balance). fx_frozen governs supplier-side costs
// on the itinerary and is deliberately untouched — the two never fight.
//
// Balance preserves whatever has been paid: new_balance = old_balance + delta.

import { msg } from '@/lib/i18n/core'
import { pricedWithChildren, quoteChildren, type FamilyQuote, type TripParty } from '@/lib/quotes/quote-travellers'
import { roundToCurrency } from '@/lib/currency-totals'

export type AddTravellerReprice =
  | { method: 'manual'; reason: string }
  | {
      method: 'per_person'
      perPerson: number
      oldTotal: number
      newTotal: number
      delta: number
      newDepositAmount: number
      newBalanceDue: number
      /** The agreed price WITHOUT extras, extended per person. Present only when
       *  the booking carried a base (bookings.base_total_cost, migration 321). */
      newBaseTotalCost?: number
    }


export function computeAddTravellerReprice(input: {
  oldTotal: number | null | undefined
  /** bookings.base_total_cost. Absent (the usual case) means the booking has
   *  no extras and its total IS the base. With extras, THIS is what gets
   *  divided per person — one traveller's upgrade must not be charged again
   *  to everyone added later. */
  oldBaseTotal?: number | null | undefined
  oldPax: number
  addedPax: number
  depositPercent: number | null | undefined
  oldBalanceDue: number | null | undefined
  /** The booking's currency: amounts are rounded to its own units — a yen
   *  booking came out at ¥33,333.33 per head. Absent means two decimals. */
  currency?: string | null
  /** A booking with child prices: what one more ADULT pays. The average would
   *  charge a new adult less than the adults already booked. Null = the adult
   *  price is not known, so staff price it. Absent = no children. */
  adultPrice?: number | null
}): AddTravellerReprice {
  const round = (n: number) => roundToCurrency(n, input.currency || 'EUR')
  const oldTotal = Number(input.oldTotal)
  const oldPax = Math.floor(input.oldPax)
  const addedPax = Math.floor(input.addedPax)

  if (!Number.isFinite(oldTotal) || oldTotal <= 0 || oldPax <= 0) {
    // No priced base to extend — leave the money alone, flag for the operator.
    return { method: 'manual', reason: msg('no per-person price to extend from') }
  }
  if (addedPax <= 0) return { method: 'manual', reason: msg('no travellers added') }

  if (input.adultPrice === null) {
    return { method: 'manual', reason: msg('this booking has child prices') }
  }

  // The extras-free price is what gets divided. Falling back to the total is
  // not a guess: base_total_cost is NULL precisely when there are no extras.
  const rawBase = Number(input.oldBaseTotal)
  const hasBase = Number.isFinite(rawBase) && rawBase > 0
  const base = hasBase ? rawBase : oldTotal
  const perPerson = input.adultPrice ?? base / oldPax
  const newPax = oldPax + addedPax
  const newBase = round(input.adultPrice !== undefined ? base + perPerson * addedPax : perPerson * newPax)
  const delta = round(newBase - base)
  // The extras ride along in the total untouched.
  const newTotal = round(oldTotal + delta)
  const depositPercent = Number(input.depositPercent) || 0
  const newDepositAmount = round(newBase * (depositPercent / 100))
  const oldBalance = Number(input.oldBalanceDue)
  // Preserve payments: the outstanding balance rises by exactly the delta.
  const newBalanceDue = round((Number.isFinite(oldBalance) ? oldBalance : oldTotal) + delta)

  return {
    method: 'per_person',
    perPerson: round(perPerson),
    oldTotal: round(oldTotal),
    newTotal,
    delta,
    newDepositAmount,
    ...(hasBase ? { newBaseTotalCost: newBase } : {}),
    newBalanceDue,
  }
}

/**
 * The adult price of a booking with child prices, for adultPrice above:
 * undefined without children, null when it cannot be relied on. The quote's
 * adult price holds only while the booking's price is still the quote's, plus
 * any adults added since; a price agreed differently is staff's to extend.
 */
export function bookingAdultPrice(
  booking: { base: unknown; travellers: unknown },
  trip: TripParty | null | undefined,
  quote: (FamilyQuote & { selling_price?: unknown }) | null | undefined,
): number | null | undefined {
  const children = quote ? quoteChildren(quote) : []
  if (children.length === 0) return pricedWithChildren(trip) ? null : undefined
  const adult = Number(quote?.price_per_person)
  const added = Number(booking.travellers) - Number(quote?.num_travelers)
  const expected = Number(quote?.selling_price) + adult * added
  return adult > 0 && added >= 0 && Math.abs(expected - Number(booking.base)) < 0.01 ? adult : null
}
