// The booking that carries a quote, picked from rows already read. Pure and
// edge-safe (no Node imports): lib/trip-page/one-link and the middleware's
// ended-page check use it, as does lib/trip-page/booked.

export interface PickableBooking {
  tenant_id: string
  quote_id: string | null
  status: string | null
  created_at: string | null
}

/**
 * The booking that carries this quote, if there is one still going. With
 * quoteId null: a booking tied to no quote (made straight from the
 * itinerary), which lib/trip-page/one-link findQuoteBooking falls back to. A
 * cancelled booking does not turn the page into a trip: the quote's own
 * state (accepted, closed) shows instead. With several, the newest.
 */
export function pickBooking<T extends PickableBooking>(rows: T[], tenantId: string, quoteId: string | null): T | null {
  const live = rows
    .filter(r => r.tenant_id === tenantId && r.quote_id === quoteId && r.status !== 'cancelled')
    .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? '')))
  return live[0] ?? null
}
