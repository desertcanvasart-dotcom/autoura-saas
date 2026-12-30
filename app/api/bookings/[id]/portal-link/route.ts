// POST /api/bookings/[id]/portal-link — the operator side of the portal
// (C1a): mint (or reuse) the BOOKING-LEVEL portal link for a booking. The
// lead uses it to fill everyone in and to mint per-traveller private links
// from inside the portal. Staff-authenticated; the same lifecycle helpers as
// the in-portal coordinator, so the one-live-link rule cannot drift.

import { msg } from '@/lib/i18n/core'
import { NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { mintOrReusePassengerLink } from '@/lib/booking-portal'
import { ensureQuoteLink, priceFingerprint, quotePageUrl } from '@/lib/quotes/quote-link'
import { customerLinkBaseFor } from '@/lib/customer-page/host-check'
import { roleDenied } from '@/lib/api-role-gate'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied
    const { supabase, tenant_id, user } = authResult
    if (!supabase || !tenant_id) {
      return NextResponse.json({ success: false, error: msg('Authentication failed') }, { status: 401 })
    }
    const { id } = await params

    // RLS-scoped read proves the booking is the caller's.
    const { data: booking } = await supabase
      .from('bookings')
      .select('id, start_date, end_date, quote_id')
      .eq('id', id)
      .maybeSingle()
    if (!booking) {
      return NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 })
    }

    const admin = createAdminClient()
    const minted = await mintOrReusePassengerLink(admin, {
      tenantId: tenant_id,
      bookingId: id,
      passengerId: null,
      // Open as long as the trip page: 30 days after the last day.
      startDate: booking.end_date ?? booking.start_date,
      createdBy: user?.id ?? null,
    })
    if ('error' in minted) {
      return NextResponse.json({ success: false, error: msg('Could not create the link (database migration pending?)') }, { status: 500 })
    }
    // An absolute link even where NEXT_PUBLIC_APP_URL is unset: a bare
    // "/portal/…" pasted into WhatsApp opened nothing.
    const base = await customerLinkBaseFor(admin as never, tenant_id, process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin)

    // One link (docs/plans/TRIP-PAGE.md stage C): a booking made from a client
    // quote hands out the quote's page, which is the trip's page once booked;
    // the travellers' forms sit behind the same door check there.
    const quoteId = (booking as { quote_id?: string | null }).quote_id
    if (quoteId) {
      const { data: quote } = await admin
        .from('b2c_quotes')
        .select('id, selling_price, price_per_person, child_prices, currency, num_travelers, tier, valid_until')
        .eq('id', quoteId)
        .eq('tenant_id', tenant_id)
        .maybeSingle()
      if (quote) {
        const made = await ensureQuoteLink(admin as never, {
          tenantId: tenant_id,
          quoteId,
          fingerprint: priceFingerprint(quote as Record<string, unknown>),
          validUntil: (quote as { valid_until: string | null }).valid_until,
          createdBy: user?.id ?? null,
          fresh: false,
          booked: true,
        })
        if (made.ok) {
          return NextResponse.json({ success: true, kind: 'trip', url: `${quotePageUrl(base, made.link.token)}#your-trip`, created: minted.created })
        }
      }
    }

    return NextResponse.json({ success: true, kind: 'portal', url: `${base}/portal/${minted.token}`, created: minted.created })
  } catch (error) {
    console.error('portal-link error:', error)
    return NextResponse.json({ success: false, error: msg('Failed') }, { status: 500 })
  }
}

// GET  — whether the booking's portal details are locked.
// PATCH { locked: boolean } — lock or unlock them. Locked, the travellers can
// still read the portal but no longer change their details, documents or
// extras requests (every portal route checks form_locked). Nothing set it
// before: the lock the portal honoured could never be turned on.
async function bookingLinks(id: string) {
  const authResult = await requireAuth()
  if (authResult.error !== null) {
    return { response: NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status }) }
  }
  const { supabase, tenant_id, role } = authResult
  // RLS-scoped read proves the booking is the caller's.
  const { data: booking } = await supabase.from('bookings').select('id').eq('id', id).maybeSingle()
  if (!booking) return { response: NextResponse.json({ success: false, error: msg('Booking not found') }, { status: 404 }) }
  return { tenant_id, role }
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await bookingLinks(id)
  if ('response' in ctx) return ctx.response
  const { data } = await createAdminClient()
    .from('booking_portal_links')
    .select('form_locked')
    .eq('tenant_id', ctx.tenant_id)
    .eq('booking_id', id)
    .is('revoked_at', null)
  const links = data ?? []
  return NextResponse.json({ success: true, hasLink: links.length > 0, locked: links.length > 0 && links.every(l => l.form_locked) })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const ctx = await bookingLinks(id)
  if ('response' in ctx) return ctx.response
  const denied = roleDenied(ctx.role, 'staff')
  if (denied) return denied
  const body = await request.json().catch(() => ({}))
  if (typeof body?.locked !== 'boolean') {
    return NextResponse.json({ success: false, error: msg('locked must be true or false') }, { status: 400 })
  }
  const { error } = await createAdminClient()
    .from('booking_portal_links')
    .update({ form_locked: body.locked })
    .eq('tenant_id', ctx.tenant_id)
    .eq('booking_id', id)
    .is('revoked_at', null)
  if (error) return NextResponse.json({ success: false, error: msg('Could not change the lock') }, { status: 500 })
  return NextResponse.json({ success: true, locked: body.locked })
}
