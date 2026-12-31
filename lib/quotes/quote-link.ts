// ============================================
// The quote web page link — making it, and what the page may show
// ============================================
// docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md §4. Same security shape as the
// itinerary share link (migration 253, lib/itinerary-share.ts):
//   * a 192-bit token, made in code; anything unknown, revoked or past its
//     expiry is a plain 404;
//   * one live link per quote — a new page send revokes the one before it
//     (owner decision 6), so a customer never holds two prices;
//   * the page reads the quote through toClientQuote(), an allowlist: no
//     cost, margin, season figure, internal note or supplier ever crosses.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChildAge } from '@/lib/pricing/child-price'
import { customerSale, type CustomerSale } from '@/lib/promotions/sale'
import { quoteChildren, quotePartyText, quotePriceRows, type PriceRow } from '@/lib/quotes/quote-travellers'
import { generateShareToken, isValidShareToken } from '@/lib/itinerary-share'

export { isValidShareToken as isValidQuoteToken }

/** How long a link outlives the quote's validity (owner decision 3). */
export const LINK_GRACE_DAYS = 30
/** A quote with no validity date: the link lives this long from the send. */
export const LINK_DEFAULT_DAYS = 90

const DAY_MS = 24 * 60 * 60 * 1000

/** When the link stops opening at all. valid_until is a calendar date: the
 *  quote is good through that whole day, then the grace starts. */
export function linkExpiresAt(validUntil: string | null | undefined, now: Date): Date {
  const until = validUntil ? new Date(`${validUntil.slice(0, 10)}T23:59:59Z`) : null
  if (until && !Number.isNaN(until.getTime())) {
    const end = new Date(until.getTime() + LINK_GRACE_DAYS * DAY_MS)
    // Already past even the grace (an old quote sent again): give it the
    // grace from today, so the customer can still read it and see "expired".
    return end > now ? end : new Date(now.getTime() + LINK_GRACE_DAYS * DAY_MS)
  }
  return new Date(now.getTime() + LINK_DEFAULT_DAYS * DAY_MS)
}

export interface QuoteLinkRow {
  id: string
  tenant_id: string
  quote_id: string
  price_fingerprint: string | null
  token: string
  expires_at: string
  revoked_at: string | null
  view_count: number
  first_viewed_at: string | null
  last_viewed_at: string | null
  accepted_at: string | null
  accepted_name: string | null
  declined_at: string | null
  decline_reason: string | null
  created_at: string
  /** A link without the price, for a partner to show their own customers (migration 501). */
  hide_price: boolean
}

export const QUOTE_LINK_COLUMNS =
  'id, tenant_id, quote_id, price_fingerprint, token, expires_at, revoked_at, view_count, first_viewed_at, last_viewed_at, accepted_at, accepted_name, declined_at, decline_reason, created_at, hide_price'

/** Whether a link still opens. */
export function linkIsLive(link: Pick<QuoteLinkRow, 'revoked_at' | 'expires_at'>, now: Date): boolean {
  return !link.revoked_at && new Date(link.expires_at).getTime() > now.getTime()
}

/**
 * The quote's link. `fresh` (a send of the page) revokes the live link and
 * makes a new one; otherwise ("Copy link") the live one is reused when it
 * still opens and the price has not changed since it was made.
 */
export async function ensureQuoteLink(
  admin: SupabaseClient,
  opts: {
    tenantId: string
    quoteId: string
    /** priceFingerprint(quote) as it is now. */
    fingerprint: string
    validUntil: string | null
    createdBy?: string | null
    fresh: boolean
    /** The quote is booked: its unrevoked link is the trip's page and is never replaced, by a send or by "Copy link". */
    booked?: boolean
    /** The link without the price (migration 501). It lives beside the priced link: one of each per quote. */
    noPrice?: boolean
    now?: Date
  }
): Promise<{ ok: true; link: QuoteLinkRow } | { ok: false; error: string }> {
  const now = opts.now ?? new Date()
  const { data: live, error: readError } = await admin
    .from('quote_links')
    .select(QUOTE_LINK_COLUMNS)
    .eq('quote_id', opts.quoteId)
    .eq('tenant_id', opts.tenantId)
    .eq('hide_price', !!opts.noPrice)
    .is('revoked_at', null)
    .maybeSingle()
  if (readError) return { ok: false, error: readError.message }
  const current = live as QuoteLinkRow | null

  // Without the price, a new price changes nothing on the page: the live
  // link is kept as long as it opens.
  if (opts.noPrice && current && !opts.fresh && linkIsLive(current, now)) {
    return { ok: true, link: current }
  }

  if (current && !opts.fresh && linkIsLive(current, now) && current.price_fingerprint === opts.fingerprint) {
    return { ok: true, link: current }
  }
  // Booked: the customer already holds this link for the whole trip (it
  // stays open until after the trip, lib/trip-page/one-link). A new send, a
  // new price or a passed quote date must not swap it for another: once
  // booked, the page shows the booking's payments, not the quote's price.
  if (current && opts.booked && !opts.noPrice) return { ok: true, link: current }
  if (current) {
    const { error } = await admin.from('quote_links').update({ revoked_at: now.toISOString() }).eq('id', current.id)
    if (error) return { ok: false, error: error.message }
  }
  const { data: made, error } = await admin
    .from('quote_links')
    .insert({
      tenant_id: opts.tenantId,
      quote_id: opts.quoteId,
      price_fingerprint: opts.fingerprint,
      token: generateShareToken(),
      created_by: opts.createdBy ?? null,
      hide_price: !!opts.noPrice,
      expires_at: linkExpiresAt(opts.validUntil, now).toISOString(),
    })
    .select(QUOTE_LINK_COLUMNS)
    .single()
  if (error || !made) return { ok: false, error: error?.message ?? 'The link could not be made' }
  return { ok: true, link: made as QuoteLinkRow }
}

export function quotePageUrl(base: string, token: string): string {
  return new URL(`/q/${token}`, base).toString()
}

// ============================================
// What the page may show
// ============================================

export interface ClientQuote {
  quoteNumber: string
  /** First name only: the page shows no email, phone or nationality. */
  firstName: string | null
  numTravelers: number | null
  tier: string | null
  currency: string
  totalPrice: number | null
  pricePerPerson: number | null
  /** With children only: "2 adults, 1 child (7)", and what each pays. */
  party: string | null
  childAges: ChildAge[]
  priceRows: PriceRow[] | null
  /** The sale inside the price, with the regular price it came off. */
  sale: CustomerSale | null
  validUntil: string | null
  clientNotes: string | null
  /** What the price covers, by NAME only (the PDF's list): never an amount. */
  included: string[]
  tripName: string
  startDate: string | null
  endDate: string | null
  totalDays: number | null
}

const n = (v: unknown): number | null => {
  const x = typeof v === 'string' ? Number(v) : v
  return typeof x === 'number' && Number.isFinite(x) ? x : null
}
const s = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)

/** The categories the price covers, as the PDF names them. */
export function includedLabels(costBreakdown: unknown): string[] {
  if (!costBreakdown || typeof costBreakdown !== 'object') return []
  return Object.entries(costBreakdown as Record<string, unknown>)
    .filter(([, value]) => Number(value) > 0)
    .map(([key]) => key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()))
}

/**
 * The quote as the customer may see it. Named copies only: the row carries
 * total_cost (the cost base), margin_percent, season_percent, season_premium,
 * internal_notes and supplier sums in cost_breakdown — none of them leaves.
 */
export function toClientQuote(quote: Record<string, unknown>): ClientQuote {
  const client = (quote.clients ?? null) as Record<string, unknown> | null
  const itinerary = (quote.itineraries ?? null) as Record<string, unknown> | null
  const fullName = s(client?.full_name)
  return {
    quoteNumber: s(quote.quote_number) ?? '',
    firstName: fullName ? fullName.split(/\s+/)[0] : null,
    numTravelers: n(quote.num_travelers),
    tier: s(quote.tier),
    currency: s(quote.currency) ?? 'USD',
    totalPrice: n(quote.selling_price),
    pricePerPerson: n(quote.price_per_person),
    party: quotePartyText(quote),
    childAges: quoteChildren(quote).map(c => c.age),
    priceRows: quotePriceRows(quote),
    sale: customerSale(quote),
    validUntil: s(quote.valid_until),
    clientNotes: s(quote.client_notes),
    included: includedLabels(quote.cost_breakdown),
    tripName: s(itinerary?.trip_name) ?? s(quote.trip_name) ?? 'Your trip',
    startDate: s(itinerary?.start_date),
    endDate: s(itinerary?.end_date),
    totalDays: n(itinerary?.total_days),
  }
}

/** What the customer was quoted, in one comparable string. A link made
 *  before a re-price no longer matches, and its page withholds the price. */
export function priceFingerprint(quote: Record<string, unknown>): string {
  const money = (v: unknown) => { const x = n(v); return x == null ? '' : x.toFixed(2) }
  return [
    money(quote.selling_price), money(quote.price_per_person), s(quote.currency) ?? '',
    n(quote.num_travelers) ?? '', s(quote.tier) ?? '', (s(quote.valid_until) ?? '').slice(0, 10),
    // Only with children, so every link sent before child prices still matches.
    ...quoteChildren(quote).map(c => `${c.age ?? ''}:${money(c.price)}`),
  ].join('|')
}

export type QuotePageState =
  | 'open'      // the price can be read and accepted
  | 'accepted'  // the customer accepted it on this link
  | 'declined'  // the customer said it is not for them
  | 'expired'   // past valid_until: no price, no Accept (owner decision 3)
  | 'updated'   // the quote was re-priced after this link was sent: no price
  | 'unpriced'  // a hotel or ship of the trip has no price: no price, no Accept, until the team fixes it
  | 'closed'    // the quote was accepted, rejected or expired another way

/** What the page shows, from the link and the quote as they are now. */
export function quotePageState(
  link: Pick<QuoteLinkRow, 'accepted_at' | 'declined_at' | 'price_fingerprint'>,
  quote: Record<string, unknown>,
  now: Date,
  /** A hotel or ship has no price (missingStay, lib/quotes/quote-prices). */
  missingStay = false,
): QuotePageState {
  if (link.accepted_at) return 'accepted'
  if (link.declined_at) return 'declined'
  if (link.price_fingerprint != null && link.price_fingerprint !== priceFingerprint(quote)) return 'updated'
  const until = s(quote.valid_until)
  if (until) {
    const end = new Date(`${until.slice(0, 10)}T23:59:59Z`)
    if (!Number.isNaN(end.getTime()) && end.getTime() < now.getTime()) return 'expired'
  }
  if (quote.status === 'expired') return 'expired'
  if (quote.status === 'accepted' || quote.status === 'rejected') return 'closed'
  return missingStay ? 'unpriced' : 'open'
}

/** A first visit, or a new visit after a quiet half hour (as the share page). */
export const VISIT_GAP_MS = 30 * 60 * 1000
