import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { confirmedKeys } from '@/lib/pricing/expired-prices'
import { expiredGate } from '@/lib/pricing/expired-check'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { gateRole } from '@/lib/api-role-gate'
import { appRedirectBase } from '@/lib/oauth-config'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'
import { quoteBooking } from '@/lib/trip-page/one-link'
import { allowsIncomplete, gapRefusal } from '@/lib/pricing/quote-completeness'
import { loadQuotePrices } from '@/lib/quotes/quote-prices'
import { ensureQuoteLink, priceFingerprint, quotePageUrl, QUOTE_LINK_COLUMNS, type QuoteLinkRow } from '@/lib/quotes/quote-link'

/**
 * The quote's web page link, for its staff page (migration 498).
 *   GET  — the latest link and what the customer did with it (views,
 *          accepted, "not for me"), and the latest link without the price.
 *          Row security: this company's links only.
 *   POST — "Copy link": the live link, or a new one when there is none or
 *          the price changed since. Sends nothing. { noPrice: true } — the
 *          link without the price, for a partner to show their own
 *          customers (migration 501); it never touches the client's link.
 * Client (B2C) quotes only (owner decision 1).
 */

type Params = { params: Promise<{ type: string; id: string }> }

function shape(link: QuoteLinkRow | null, base: string) {
  if (!link) return null
  return {
    url: quotePageUrl(base, link.token),
    created_at: link.created_at,
    expires_at: link.expires_at,
    revoked: !!link.revoked_at,
    view_count: link.view_count,
    first_viewed_at: link.first_viewed_at,
    last_viewed_at: link.last_viewed_at,
    accepted_at: link.accepted_at,
    accepted_name: link.accepted_name,
    declined_at: link.declined_at,
    decline_reason: link.decline_reason,
    no_price: link.hide_price === true,
  }
}

export async function GET(request: NextRequest, { params }: Params) {
  const { type, id } = await params
  if (type !== 'b2c') return NextResponse.json({ success: true, link: null, noPriceLink: null })
  // Any member may read it (viewers included): row security limits it to the company.
  const { supabase, tenant_id } = await requireAuth()
  if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })

  const latest = (noPrice: boolean) => supabase
    .from('quote_links')
    .select(QUOTE_LINK_COLUMNS)
    .eq('quote_id', id)
    .eq('tenant_id', tenant_id)
    .eq('hide_price', noPrice)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const [priced, bare] = await Promise.all([latest(false), latest(true)])
  if (priced.error || bare.error) return NextResponse.json({ success: false, error: msg('Could not read the quote page link') }, { status: 500 })
  const base = await customerLinkBaseFor(createAdminClient() as never, tenant_id, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  return NextResponse.json({
    success: true,
    link: shape(priced.data as QuoteLinkRow | null, base),
    noPriceLink: shape(bare.data as QuoteLinkRow | null, base),
  })
}

export async function POST(request: NextRequest, { params }: Params) {
  const { type, id } = await params
  if (type !== 'b2c') {
    return NextResponse.json({ success: false, error: msg('The quote web page is for client quotes only.') }, { status: 400 })
  }
  const gate = await gateRole('staff')
  if (gate) return gate
  const { user, tenant_id } = await requireAuth()
  if (!user || !tenant_id) return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })

  const body = await request.json().catch(() => null) as { noPrice?: unknown; allow_incomplete?: unknown; confirm_expired?: unknown } | null
  const noPrice = body?.noPrice === true

  const admin = createAdminClient()
  const { data: quote } = await admin
    .from('b2c_quotes')
    .select('id, itinerary_id, selling_price, price_per_person, child_prices, currency, num_travelers, tier, valid_until')
    .eq('id', id)
    .eq('tenant_id', tenant_id)
    .maybeSingle()
  if (!quote) return NextResponse.json({ success: false, error: msg('Quote not found') }, { status: 404 })

  // The priced page is a way out like a send: the same check (lib/quotes/quote-prices).
  if (!noPrice) {
    const prices = await loadQuotePrices(admin as never, tenant_id, 'b2c', quote)
    if (!prices.ok) return NextResponse.json({ success: false, error: prices.error }, { status: prices.status })
    const refused = gapRefusal(prices.completeness, allowsIncomplete(body?.allow_incomplete), { of: 'This quote has', hint: '' })
    if (refused) return NextResponse.json({ ...refused, error: refused.error.trim() }, { status: 422 })
    const expired = await expiredGate(admin as never, tenant_id, quote, { userId: user.id, confirmed: confirmedKeys(body?.confirm_expired) })
    if (expired) return NextResponse.json(expired.json, { status: expired.status })
  }

  const made = await ensureQuoteLink(admin as never, {
    tenantId: tenant_id,
    quoteId: id,
    fingerprint: priceFingerprint(quote as Record<string, unknown>),
    validUntil: (quote as { valid_until: string | null }).valid_until,
    createdBy: user.id,
    fresh: false,
    noPrice,
    // Booked: the link the customer holds is the trip's page; never swap it.
    booked: noPrice ? false : !!(await quoteBooking(admin as never, tenant_id, id)),
  })
  if (!made.ok) return NextResponse.json({ success: false, error: msg('The link could not be made') }, { status: 500 })
  const base = await customerLinkBaseFor(admin as never, tenant_id, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  return NextResponse.json({ success: true, link: shape(made.link, base) })
}
