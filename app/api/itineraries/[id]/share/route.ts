import { effectiveItineraryTotal } from '@/lib/itinerary-client-total'
import { NextRequest, NextResponse } from 'next/server'
import { toApprovedGaps } from '@/lib/itineraries/share-approval'
import { loadItineraryCompleteness } from '@/lib/pricing/itinerary-completeness'
import { allowsIncomplete, describeGaps } from '@/lib/pricing/quote-completeness'
import { createAdminClient, requireAuth } from '@/lib/supabase-server'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'
import { checkAmountDeliverable } from '@/lib/pricing-guards'
import { generateShareToken } from '@/lib/itinerary-share'
import { appRedirectBase } from '@/lib/oauth-config'
import { openTripLinkForItinerary, quoteBooking } from '@/lib/trip-page/one-link'
import { ensureQuoteLink, priceFingerprint, quotePageUrl } from '@/lib/quotes/quote-link'
import type { SupabaseClient } from '@supabase/supabase-js'

/** The statuses sharing moves to 'sent' (as mark-sent); any later one is kept. */
const PROMOTABLE_TO_SENT = ['draft', 'quoted']

/**
 * The trip page a quote made from this itinerary already has (docs/plans/
 * TRIP-PAGE.md stage C): when one opens, that is the link to give the client,
 * not a separate /share link — an old /share link sends there anyway. Null
 * when there is none, or the lookup fails (the share link is then given).
 */
async function tripPageUrl(tenantId: string, itineraryId: string, request: NextRequest): Promise<string | null> {
  const admin = createAdminClient()
  const token = await openTripLinkForItinerary(admin as never, tenantId, itineraryId, new Date()).catch(() => null)
  if (!token) return null
  const base = await customerLinkBaseFor(admin as never, tenantId, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  return quotePageUrl(base, token)
}

/** A trip at the quote stage moves to 'sent' when a link goes to the client; never back from confirmed or later. */
async function markItinerarySent(supabase: SupabaseClient, tenantId: string, id: string): Promise<void> {
  const { error } = await supabase
    .from('itineraries')
    .update({ status: 'sent', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .or(`status.is.null,status.in.(${PROMOTABLE_TO_SENT.join(',')})`)
  if (error) console.error('[share] status not moved to sent:', error.message)
}

/**
 * The web page of the itinerary's latest client quote (one the client has not
 * turned down), made if it has none yet — the same link the quote's own
 * "Copy link" gives. A draft quote becomes 'sent'. Null when the itinerary
 * has no such quote; 'error' when the link could not be made.
 */
async function quotePageForItinerary(tenantId: string, itineraryId: string, userId: string, request: NextRequest): Promise<string | null | 'error'> {
  const admin = createAdminClient()
  const { data: quotes } = await admin
    .from('b2c_quotes')
    .select('id, status, selling_price, price_per_person, child_prices, currency, num_travelers, tier, valid_until')
    .eq('tenant_id', tenantId)
    .eq('itinerary_id', itineraryId)
    .not('status', 'in', '(rejected,expired)')
    .order('created_at', { ascending: false })
    .limit(1)
  const quote = (quotes?.[0] ?? null) as (Record<string, unknown> & { id: string; status: string | null; valid_until: string | null }) | null
  if (!quote) return null
  const made = await ensureQuoteLink(admin as never, {
    tenantId,
    quoteId: quote.id,
    fingerprint: priceFingerprint(quote),
    validUntil: quote.valid_until,
    createdBy: userId,
    fresh: false,
    booked: !!(await quoteBooking(admin as never, tenantId, quote.id)),
  })
  if (!made.ok) return 'error'
  if (!quote.status || quote.status === 'draft') {
    await admin.from('b2c_quotes').update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', quote.id).eq('tenant_id', tenantId)
  }
  const base = await customerLinkBaseFor(admin as never, tenantId, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  return quotePageUrl(base, made.link.token)
}

/**
 * Create / read / revoke the share link for an itinerary.
 *
 * A share link IS a send path — it puts a price in front of a traveller, same
 * as email and WhatsApp — so it runs the same output gate (harness Layer 2):
 * a service with no price or a non-deliverable amount refuses to share.
 *
 * One active link per itinerary, enforced by a partial unique index. POST is
 * idempotent: sharing again returns the existing link, so an operator can
 * always re-copy it, and revoking kills the only URL that exists.
 */

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  const { supabase, tenant_id, user } = auth
  // The share route is called with no body from the page; an override, when an
  // operator confirms one, arrives as { allow_incomplete: true }.
  const body = await request.json().catch(() => ({} as Record<string, unknown>))

  const { data: itinerary, error } = await supabase!
    .from('itineraries')
    .select('id, status, total_cost, currency, tenant_id, margin_percent')
    .eq('id', id)
    .eq('tenant_id', tenant_id!)
    .maybeSingle()

  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  if (!itinerary) return NextResponse.json({ success: false, error: 'Itinerary not found' }, { status: 404 })

  // The client already has a trip page for this itinerary (its quote was
  // sent through the quote's own gate): give that, and make no share link.
  const tripUrl = await tripPageUrl(tenant_id!, id, request)
  if (tripUrl) return NextResponse.json({ success: true, kind: 'trip', url: tripUrl })

  // The gate is the services and the amount below, not the status. A trip
  // saved from the Pricing Grid is stored as 'draft' however fully it is
  // priced — draft means "not sent from the app yet" — so a priced trip,
  // already sent to the client by hand, was refused a link as "not priced".
  // Every service must have a price before a client can open this link. A
  // service with no rate and no cost is a gap; filling it in on the itinerary
  // clears it. Fails CLOSED — a database error refuses rather than reading as
  // complete (lib/pricing/itinerary-completeness.ts).
  const itineraryLines = await loadItineraryCompleteness(supabase!, id, tenant_id)
  if (!itineraryLines.ok) {
    return NextResponse.json({ success: false, error: itineraryLines.error }, { status: itineraryLines.status })
  }
  if (!itineraryLines.completeness.complete && !allowsIncomplete(body?.allow_incomplete)) {
    return NextResponse.json(
      {
        success: false,
        error: `${itineraryLines.completeness.gaps.length} service(s) have no price: ${describeGaps(itineraryLines.completeness.gaps)}. Add the costs on the itinerary, or share it anyway.`,
        gaps: itineraryLines.completeness.gaps,
      },
      { status: 422 }
    )
  }

  // The client total from the services (lib/itinerary-client-total), as the
  // email and WhatsApp sends use — the header cache can be 0 or stale, and a
  // priced trip with a 0 cache was refused a link.
  const clientTotal = effectiveItineraryTotal(itinerary, itineraryLines.services)
  const priceCheck = checkAmountDeliverable(clientTotal, { currency: itinerary.currency })
  if (!priceCheck.ok) {
    return NextResponse.json(
      { success: false, error: 'Itinerary price is not deliverable', violations: priceCheck.violations },
      { status: 422 }
    )
  }

  // The itinerary has a client quote: the client gets the quote's web page —
  // Accept, Ask a question, the PDF, the deposit terms — not the older share
  // page, which has no Accept. Accepting rings the team's bell.
  const quoteUrl = await quotePageForItinerary(tenant_id!, id, user!.id, request)
  if (quoteUrl === 'error') {
    return NextResponse.json({ success: false, error: 'The quote page link could not be made' }, { status: 500 })
  }
  if (quoteUrl) {
    await markItinerarySent(supabase!, tenant_id!, id)
    return NextResponse.json({ success: true, kind: 'trip', url: quoteUrl })
  }

  // What this approval covers, recorded on the link (migration 364). The
  // public page re-checks on every view: a service that loses its cost AFTER
  // the link goes out withholds the price until an operator looks again.
  const approval = itineraryLines.completeness.complete
    ? null
    : {
        incomplete_approved_gaps: toApprovedGaps(itineraryLines.completeness.gaps),
        incomplete_approved_at: new Date().toISOString(),
        incomplete_approved_by: user!.id,
      }

  // Existing active link wins — one URL per itinerary.
  const { data: existing } = await supabase!
    .from('itinerary_shares')
    .select('token')
    .eq('itinerary_id', id)
    .is('revoked_at', null)
    .maybeSingle()

  let token = existing?.token
  // Sharing again after approving different gaps updates the record on the
  // existing link, so what the traveller may see always matches the last
  // approval — not the first one ever given.
  if (token && approval) {
    await supabase!
      .from('itinerary_shares')
      .update(approval)
      .eq('itinerary_id', id)
      .is('revoked_at', null)
  }
  if (!token) {
    token = generateShareToken()
    const { error: insErr } = await supabase!.from('itinerary_shares').insert({
      tenant_id,
      itinerary_id: id,
      token,
      created_by: user!.id,
      ...(approval ?? {}),
    })
    if (insErr) {
      // 23505 = someone shared concurrently; return theirs rather than
      // erroring. ANY OTHER failure (RLS denial, FK violation, connection
      // loss) means no row exists — and `token` still holds the string we
      // just generated, so an early version fell through to success:true and
      // handed the operator a URL that 404s. Clear it first, so only a token
      // that came back from the database can be returned.
      token = undefined

      if (insErr.code === '23505') {
        const { data: raced } = await supabase!
          .from('itinerary_shares')
          .select('token')
          .eq('itinerary_id', id)
          .is('revoked_at', null)
          .maybeSingle()
        token = raced?.token
      }

      if (!token) {
        return NextResponse.json({ success: false, error: insErr.message }, { status: 500 })
      }
    }
  }

  // A link in the client's hands is a send: the trip moves to 'sent', as the
  // email and WhatsApp sends move it — only from the quote stage, never back
  // from confirmed or later. The public page withholds a draft's price, so
  // without this the client would open a link with no price on it.
  await markItinerarySent(supabase!, tenant_id!, id)

  // Absolute URL off the configured app origin — request.url is the container
  // address on Railway (the OAuth-callback lesson).
  // The company's trip address when it has one (lib/customer-page/hosts.ts).
  const base = await customerLinkBaseFor(createAdminClient() as never, tenant_id!, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  return NextResponse.json({
    success: true,
    kind: 'share',
    token,
    url: new URL(`/share/${token}`, base).toString(),
  })
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }

  // Revoke, never delete: the row stays as the record of what was shared.
  const { error } = await auth.supabase!
    .from('itinerary_shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('itinerary_id', id)
    .eq('tenant_id', auth.tenant_id!)
    .is('revoked_at', null)

  if (error) return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  return NextResponse.json({ success: true })
}

// GET — the itinerary's live link, if it has one: the trip page first. The page asked only by
// creating, so on every visit the menu offered "Create share link" (and no
// Revoke) for a trip whose link the client already had.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  const tripUrl = await tripPageUrl(auth.tenant_id!, id, request)
  if (tripUrl) return NextResponse.json({ success: true, kind: 'trip', url: tripUrl })
  const { data } = await auth.supabase!
    .from('itinerary_shares')
    .select('token')
    .eq('itinerary_id', id)
    .eq('tenant_id', auth.tenant_id!)
    .is('revoked_at', null)
    .maybeSingle()
  if (!data?.token) return NextResponse.json({ success: true, kind: null, url: null })
  const base = await customerLinkBaseFor(createAdminClient() as never, auth.tenant_id!, appRedirectBase(process.env.NEXT_PUBLIC_APP_URL, request.url))
  return NextResponse.json({ success: true, kind: 'share', token: data.token, url: new URL(`/share/${data.token}`, base).toString() })
}
