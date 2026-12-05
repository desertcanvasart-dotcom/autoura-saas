// ============================================
// One link from quote to the end of the trip (docs/plans/TRIP-PAGE.md stage C)
// ============================================
// A quote link normally stops opening some weeks after the quote's "valid
// until" date. Once the quote is booked, the same link is the trip's page,
// so it must keep opening until the trip is over: it stays open until
// TRIP_PAGE_DAYS_AFTER days after the trip's last day (§7.5), then the page
// shows "This trip page has ended".
//
// The old links (/share for the itinerary, /portal for the whole booking)
// send the customer here when the trip has such a link, so nothing already
// sent breaks and the customer sees one page in one look.
//
// Edge-safe (the middleware imports it): no Node imports here or below.

import type { SupabaseClient } from '@supabase/supabase-js'
import { isValidQuoteToken, linkIsLive, QUOTE_LINK_COLUMNS, type QuoteLinkRow } from '@/lib/quotes/quote-link'
import { pickBooking, type PickableBooking } from '@/lib/trip-page/pick-booking'

export const TRIP_PAGE_DAYS_AFTER = 30
const DAY_MS = 24 * 60 * 60 * 1000

/** The end of the last day the booked trip's page opens; null for a trip with no dates (it stays open). */
export function tripPageClosesAt(start: string | null, end: string | null): Date | null {
  const last = (end ?? start)?.slice(0, 10)
  if (!last) return null
  const d = new Date(`${last}T23:59:59Z`)
  return Number.isNaN(d.getTime()) ? null : new Date(d.getTime() + TRIP_PAGE_DAYS_AFTER * DAY_MS)
}

export function tripPageOpen(b: { start_date: string | null; end_date: string | null }, now: Date): boolean {
  const closes = tripPageClosesAt(b.start_date, b.end_date)
  return !closes || now.getTime() <= closes.getTime()
}

const BOOKING_WINDOW_COLUMNS = 'id, tenant_id, quote_id, status, start_date, end_date, created_at'

/**
 * The quote's live booking, read with these columns (they must include
 * tenant_id, quote_id, status and created_at).
 *
 * A booking is the quote's through bookings.quote_id. A booking made straight
 * from the itinerary carries no quote (Travel2Egypt's first bookings, 12-05):
 * then a live booking of the same itinerary that is tied to no quote counts,
 * so the client's quote link still becomes the trip's page. A booking tied to
 * another quote never does.
 */
export async function findQuoteBooking<T extends PickableBooking>(
  admin: SupabaseClient, tenantId: string, quoteId: string, columns: string,
): Promise<T | null> {
  const { data } = await admin.from('bookings').select(columns).eq('tenant_id', tenantId).eq('quote_id', quoteId)
  const direct = pickBooking((data ?? []) as unknown as T[], tenantId, quoteId)
  if (direct) return direct
  const { data: quote } = await admin.from('b2c_quotes').select('itinerary_id').eq('id', quoteId).eq('tenant_id', tenantId).maybeSingle()
  const itineraryId = (quote as { itinerary_id?: unknown } | null)?.itinerary_id
  if (typeof itineraryId !== 'string' || !itineraryId) return null
  const { data: loose } = await admin.from('bookings').select(columns)
    .eq('tenant_id', tenantId).eq('itinerary_id', itineraryId).is('quote_id', null)
  return pickBooking((loose ?? []) as unknown as T[], tenantId, null)
}

/** The quote's live booking (not cancelled, newest), or null. */
export async function quoteBooking(admin: SupabaseClient, tenantId: string, quoteId: string) {
  return findQuoteBooking<PickableBooking & { id: string; start_date: string | null; end_date: string | null }>(admin, tenantId, quoteId, BOOKING_WINDOW_COLUMNS)
}

/**
 * Whether a quote link still opens: unrevoked, and either within its own
 * dates or, once the quote is booked, until the trip page closes.
 */
export async function quoteLinkOpens(admin: SupabaseClient, link: Pick<QuoteLinkRow, 'tenant_id' | 'quote_id' | 'revoked_at' | 'expires_at'>, now: Date): Promise<boolean> {
  if (link.revoked_at) return false
  if (linkIsLive(link, now)) return true
  const booking = await quoteBooking(admin, link.tenant_id, link.quote_id)
  return !!booking && tripPageOpen(booking, now)
}

/** The quote's link token when it still opens, for the old links to send the customer to. */
export async function openTripLinkToken(admin: SupabaseClient, tenantId: string, quoteId: string, now: Date): Promise<string | null> {
  const { data } = await admin
    .from('quote_links')
    .select(QUOTE_LINK_COLUMNS)
    .eq('tenant_id', tenantId)
    .eq('quote_id', quoteId)
    // The client's own link: a link without the price is never the trip page.
    .eq('hide_price', false)
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
  const link = (data?.[0] ?? null) as QuoteLinkRow | null
  return link && (await quoteLinkOpens(admin, link, now)) ? link.token : null
}

/** For an itinerary share: the trip page of a quote made from the same itinerary, when one opens. */
export async function openTripLinkForItinerary(admin: SupabaseClient, tenantId: string, itineraryId: string, now: Date): Promise<string | null> {
  const { data: quotes } = await admin
    .from('b2c_quotes')
    .select('id, created_at')
    .eq('tenant_id', tenantId)
    .eq('itinerary_id', itineraryId)
    .order('created_at', { ascending: false })
    .limit(5)
  for (const q of (quotes ?? []) as Array<{ id: string }>) {
    const token = await openTripLinkToken(admin, tenantId, q.id, now)
    if (token) return token
  }
  return null
}

/**
 * Why a quote link no longer opens (docs/plans/TRIP-PAGE.md §8.3):
 *   revoked — a newer link was sent for the quote, or staff took it back;
 *   expired — the quote's own dates passed and it was never booked;
 *   ended   — booked, and the trip page closed some weeks after the trip.
 */
export type QuoteLinkGoneReason = 'revoked' | 'expired' | 'ended'

/**
 * A link that exists but no longer opens: the page answers 410 Gone with a
 * short page saying so, so search engines drop it and the customer knows
 * what happened. Null for a link that opens, and for a token that was never
 * a link (that stays a plain 404).
 */
export async function quoteLinkGone(
  admin: SupabaseClient, token: string, now: Date,
): Promise<{ reason: QuoteLinkGoneReason; link: QuoteLinkRow } | null> {
  if (!isValidQuoteToken(token)) return null
  const { data } = await admin.from('quote_links').select(QUOTE_LINK_COLUMNS).eq('token', token).maybeSingle()
  const link = (data ?? null) as QuoteLinkRow | null
  if (!link) return null
  if (link.revoked_at) return { reason: 'revoked', link }
  if (linkIsLive(link, now)) return null
  const booking = await quoteBooking(admin, link.tenant_id, link.quote_id)
  if (!booking) return { reason: 'expired', link }
  return tripPageOpen(booking, now) ? null : { reason: 'ended', link }
}

/** The quote page's own path, "/q/<token>", and its token; null for anything else. */
export function quotePagePathToken(pathname: string): string | null {
  const m = /^\/q\/([^/]+)\/?$/.exec(pathname)
  return m && isValidQuoteToken(m[1]) ? m[1] : null
}
