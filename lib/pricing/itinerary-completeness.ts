// ============================================
// Is an itinerary fully priced?
// ============================================
// An itinerary's services are its own editable rows (itinerary_services), not
// a saved snapshot, so completeness is read from those rows: a service with no
// rate AND no cost is a gap. That is this app's standing rule — a blank rate is
// an unpriced hole, never a free service — and it is what a quote's unpriced
// lines become when it converts. Lines that only make a day read whole (a meal
// already inside the hotel rate) never become rows at all
// (lib/pricing/breakdown-order isBookableLine), so a zero row is always a gap.
// Filling the cost in on the itinerary clears it.
//
// Checked against production on 2026-09-18: there are no itinerary service
// rows at all yet, so no existing itinerary starts blocking.
//
// Ported from the sibling app (travel-ops-pro #449).

import type { SupabaseClient } from '@supabase/supabase-js'
import { quoteCompleteness, type QuoteCompleteness } from './quote-completeness'

export interface ItineraryServiceRow {
  service_name?: string | null
  rate_eur?: number | string | null
  total_cost?: number | string | null
  client_price?: number | string | null
  notes?: string | null
  service_type?: string | null
  rate_table?: string | null
  rate_id?: string | null
}

export interface ItineraryDayRow {
  day_number?: number | null
  date?: string | null
  services?: ItineraryServiceRow[] | null
}

const NO_COST = 'No cost entered. Fill it in on the itinerary before sending.'

const amount = (v: unknown): number => Number(v) || 0

/** No rate, no cost and no client price. client_price counts: a service the
 *  operator priced for the client is sold even before its cost is entered. */
const isZero = (s: ItineraryServiceRow) => amount(s.rate_eur) === 0 && amount(s.total_cost) === 0 && amount(s.client_price) === 0

/** A hotel or ship picked from the rates. A stay typed by hand (a guest's own
 *  flat) and a supplement line name no rate row, and only ask. */
const isRatedStay = (s: ItineraryServiceRow) =>
  s.service_type === 'accommodation' && (s.rate_table === 'accommodation_rates' || s.rate_table === 'nile_cruises')

/**
 * The itinerary's rows in the same shape quoteCompleteness reads.
 * `freeTickets`: entrance-fee rows stored as 0, a site with no ticket.
 */
export function itineraryServiceLines(
  days: readonly ItineraryDayRow[] | null | undefined,
  opts: { freeTickets?: ReadonlySet<string>; booked?: boolean } = {},
) {
  const lines: Array<{ service_name: string; day_number: number | null; unpriced?: true; issue?: string; date?: string; blocks?: true }> = []
  for (const day of days ?? []) {
    for (const s of day.services ?? []) {
      const unpriced = isZero(s) && !(s.rate_table === 'entrance_fees' && s.rate_id && opts.freeTickets?.has(s.rate_id))
      lines.push({
        service_name: String(s.service_name ?? 'Service'),
        day_number: day.day_number ?? null,
        ...(unpriced
          ? {
              unpriced: true as const,
              issue: s.notes?.trim() ? `${NO_COST} ${s.notes.trim()}` : NO_COST,
              ...(day.date ? { date: day.date } : {}),
              // Booked: the sale is made, and its page and papers still go out.
              ...(isRatedStay(s) && !opts.booked ? { blocks: true as const } : {}),
            }
          : {}),
      })
    }
  }
  return lines
}

export function itineraryCompleteness(days: readonly ItineraryDayRow[] | null | undefined): QuoteCompleteness {
  return quoteCompleteness(itineraryServiceLines(days))
}

export type ItineraryLinesResult =
  | {
      ok: true
      completeness: QuoteCompleteness
      /** The same lines in the shape of a quote's saved snapshot. */
      lines: ReturnType<typeof itineraryServiceLines>
      /** The lines' cost and client price, for the client total (lib/itinerary-client-total). */
      services: Array<{ total_cost: number | string | null; client_price: number | string | null; markup_percent: number | string | null }>
    }
  | { ok: false; status: 404 | 503; error: string }

/**
 * The itinerary's lines, loaded from the database — never from a request body,
 * which the caller controls.
 *
 * FAILS CLOSED. If ownership or the services cannot be read, the result says
 * so and the delivery route refuses: answering "no lines" on a database error
 * would let the gate read as complete, so a transient failure could send an
 * incomplete itinerary with nobody overriding anything.
 */
export async function loadItineraryCompleteness(
  supabase: SupabaseClient,
  itineraryId: string | null | undefined,
  tenantId: string | null | undefined
): Promise<ItineraryLinesResult> {
  if (!itineraryId || !tenantId) return { ok: false, status: 404, error: 'Itinerary not found' }

  const { data: owned, error: ownedError } = await supabase
    .from('itineraries')
    .select('id')
    .eq('id', itineraryId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (ownedError) return { ok: false, status: 503, error: "Could not check this itinerary's services. Try again." }
  if (!owned) return { ok: false, status: 404, error: 'Itinerary not found' }

  const { data: days, error } = await supabase
    .from('itinerary_days')
    // Hinted: itinerary_services has TWO keys to itinerary_days (day_id,
    // itinerary_day_id), so an unhinted embed is ambiguous (PGRST201) and
    // this check failed on every itinerary — "Could not check this
    // itinerary's services" on Share link / Send (live 2026-09-24).
    .select('day_number, date, services:itinerary_services!itinerary_services_day_id_fkey(service_type, service_name, rate_eur, total_cost, client_price, markup_percent, notes, rate_table, rate_id)')
    .eq('itinerary_id', itineraryId)
  if (error) return { ok: false, status: 503, error: "Could not check this itinerary's services. Try again." }

  const rows = (days ?? []) as ItineraryDayRow[]
  const services = rows.flatMap(d => ((d as { services?: unknown }).services as Array<{ total_cost?: number | string | null; client_price?: number | string | null; markup_percent?: number | string | null }> | null) ?? [])
    .map(s => ({ total_cost: s.total_cost ?? null, client_price: s.client_price ?? null, markup_percent: s.markup_percent ?? null }))
  const zero = rows.flatMap(d => d.services ?? []).filter(isZero)

  // A ticket stored as 0 is a free site (a market, an open monument); one
  // left blank is missing. Unread, it stays a gap and is asked about.
  const ticketIds = [...new Set(zero.filter(s => s.rate_table === 'entrance_fees' && s.rate_id).map(s => String(s.rate_id)))]
  const freeTickets = new Set<string>()
  if (ticketIds.length) {
    const { data: tickets } = await supabase
      .from('entrance_fees').select('id, eur_rate, non_eur_rate').eq('tenant_id', tenantId).in('id', ticketIds)
    for (const t of (tickets ?? []) as Array<{ id: string; eur_rate: unknown; non_eur_rate: unknown }>) {
      const free = (v: unknown) => v != null && Number(v) === 0
      if (free(t.eur_rate) && free(t.non_eur_rate)) freeTickets.add(t.id)
    }
  }

  let booked = false
  if (zero.some(isRatedStay)) {
    const { data: bookings, error: bookingError } = await supabase
      .from('bookings').select('id').eq('itinerary_id', itineraryId).eq('tenant_id', tenantId).neq('status', 'cancelled').limit(1)
    if (bookingError) return { ok: false, status: 503, error: "Could not check this itinerary's services. Try again." }
    booked = (bookings ?? []).length > 0
  }

  const lines = itineraryServiceLines(rows, { freeTickets, booked })
  return { ok: true, completeness: quoteCompleteness(lines), lines, services }
}
