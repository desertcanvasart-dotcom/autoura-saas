// GET /api/dashboard/attention — what needs a human before a group flies (C4)
//
// A thin fetch layer over lib/dashboard/attention.ts, which holds every rule
// and is unit-tested without a database. RLS scopes each read to the caller's
// tenant. Any missing table (a migration not applied yet) degrades that
// signal to empty rather than failing the whole list — a dashboard that
// answers nothing is worse than one that answers most of it.

import { NextResponse } from 'next/server'
import { extrasAdmin } from '@/lib/booking-extras-db'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { readCases } from '@/lib/sales/read'
import { stageOf } from '@/lib/sales/stage'
import { resolveCustomerLook } from '@/lib/customer-page/look'
import { ASK_AFTER_DAYS, OFFER_UNTIL_DAYS } from '@/lib/bookings/review-request'
import {
  buildAttentionItems,
  HORIZON_DAYS,
  BALANCE_SOON_DAYS,
  type AttentionBooking,
  type AttentionPassenger,
  type AttentionChangeRequest,
  buildAwaitingReplyItems,
  buildReviewItems,
  buildChatExtraItems,
  type EndedBooking,
  type AwaitingConversation,
  AttentionExtraRequest,
  withoutDismissed,
  type AttentionDismissal,
  type AttentionItem,
} from '@/lib/dashboard/attention'
import { openSuggestions } from '@/lib/extras-chat/suggestions'

/** Extras in a customer's messages that nobody has added (migration 534). */
async function chatExtras(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAuth>>['supabase']>, tenantId: string, today: string
): Promise<AttentionItem[]> {
  const open = await openSuggestions(extrasAdmin(), tenantId)
  if (!open.length) return []
  const { data } = await supabase.from('bookings').select(`${BOOKING_COLS}, clients(id, full_name)`)
    .in('id', [...new Set(open.map(s => s.booking_id))]).neq('status', 'cancelled').gte('end_date', today)
  const rows = (data ?? []) as unknown as Array<AttentionBooking & { clients: { id: string; full_name: string | null } | null }>
  const names = new Map(rows.flatMap(b => (b.clients?.full_name ? [[b.clients.id, b.clients.full_name] as const] : [])))
  return buildChatExtraItems(open, rows, names)
}

const BOOKING_COLS =
  'id, booking_number, trip_name, client_id, start_date, status, itinerary_id, balance_due, payment_deadline'

// Days from the company's today (its timezone), set per request in GET.
const dayFrom = (today: string, offset: number) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 864e5).toISOString().slice(0, 10)

/** What the operator has dismissed (migration 397). A database without the
 *  table hides nothing rather than sinking the list. */
async function dismissalsFor(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAuth>>['supabase']>
): Promise<AttentionDismissal[]> {
  const { data, error } = await supabase
    .from('dashboard_attention_dismissals')
    .select('item_key, fingerprint')
  return error ? [] : ((data ?? []) as AttentionDismissal[])
}

/** The sales board's New column: people nobody has answered. Null where the
 *  board is off, or when it could not be read. */
async function unansweredEnquiries(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAuth>>['supabase']>, tenantId: string, today: string
): Promise<{ total: number; thisWeek: number } | null> {
  try {
    const { data: tenant } = await supabase.from('tenants').select('sales_board_enabled').eq('id', tenantId).maybeSingle()
    if (!tenant?.sales_board_enabled) return null
    const { data, error } = await readCases(supabase, tenantId, 'open', today)
    if (error) throw new Error(error.message)
    const waiting = data.filter(c => stageOf(c, today) === 'new')
    const weekAgo = Date.now() - 7 * 864e5
    return { total: waiting.length, thisWeek: waiting.filter(c => new Date(c.opened_at).getTime() >= weekAgo).length }
  } catch (e) {
    console.error('attention: unanswered enquiries failed:', (e as Error).message)
    return null
  }
}

/** Trips that ended 2 to 30 days ago whose customer was not asked for a
 *  review. None where the company has no review link to send. */
async function reviewsToAsk(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAuth>>['supabase']>, tenantId: string, today: string
): Promise<AttentionItem[]> {
  const { data: tenant } = await supabase.from('tenants').select('customer_page').eq('id', tenantId).maybeSingle()
  if (!resolveCustomerLook({ tenant, publishBrand: null }).reviewUrl) return []
  const { data, error } = await supabase
    .from('bookings')
    .select('id, booking_number, trip_name, end_date, clients ( full_name ), itineraries ( client_name )')
    .eq('tenant_id', tenantId)
    .neq('status', 'cancelled')
    .is('review_requested_at', null)
    .is('partner_id', null)
    .or('quote_type.is.null,quote_type.neq.b2b')
    .gte('end_date', dayFrom(today, -OFFER_UNTIL_DAYS))
    .lte('end_date', dayFrom(today, -ASK_AFTER_DAYS))
    .order('end_date')
    .limit(50)
  if (error) {
    console.error('attention: reviews to ask failed:', error.message)
    return []
  }
  return buildReviewItems(data as unknown as EndedBooking[])
}

function respond(items: AttentionItem[], scannedBookings: number, dismissals: AttentionDismissal[], enquiries: { total: number; thisWeek: number } | null) {
  const visible = withoutDismissed(items, dismissals)
  return NextResponse.json({
    success: true,
    data: { items: visible.items, scannedBookings, dismissed: visible.dismissed, enquiries },
  })
}

export async function GET() {
  try {
    const authResult = await requireAuth()
    if (authResult.error !== null) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status })
    }
    const { supabase } = authResult
    if (!supabase) return NextResponse.json({ success: false, error: 'Auth failed' }, { status: 401 })
    // Passports, balances and change requests: staff work, not a viewer's.
    const denied = roleDenied(authResult.role, 'staff')
    if (denied) return denied

    const today = await tenantToday(supabase, authResult.tenant_id)
    const day = (offset: number) => dayFrom(today, offset)
    const dismissalsPromise = dismissalsFor(supabase)
    const reviewsPromise = reviewsToAsk(supabase, authResult.tenant_id, today)
    const chatExtrasPromise = chatExtras(supabase, authResult.tenant_id, today)
    const enquiriesPromise = unansweredEnquiries(supabase, authResult.tenant_id, today)

    const [departing, balanceDue] = await Promise.all([
      supabase
        .from('bookings')
        .select(BOOKING_COLS)
        .neq('status', 'cancelled')
        .gte('start_date', today)
        .lte('start_date', day(HORIZON_DAYS))
        .order('start_date', { ascending: true }),
      supabase
        .from('bookings')
        .select(BOOKING_COLS)
        .neq('status', 'cancelled')
        .gte('start_date', today)
        .gt('balance_due', 0)
        .lte('payment_deadline', day(BALANCE_SOON_DAYS))
        .order('payment_deadline', { ascending: true }),
    ])
    if (departing.error) {
      console.error('attention: bookings read failed:', departing.error.message)
      return NextResponse.json({ success: true, data: { items: [], scannedBookings: 0 } })
    }

    const rows = [...(departing.data ?? []), ...(balanceDue.data ?? [])] as AttentionBooking[]
    const bookingIds = [...new Set(rows.map(b => b.id))]
    const itineraryIds = [...new Set(rows.map(b => b.itinerary_id).filter((v): v is string => !!v))]
    const clientIds = [...new Set(rows.map(b => b.client_id).filter((v): v is string => !!v))]

    // Customers waiting on us — read whether or not there are bookings, since
    // someone who wrote in is waiting either way (migration 366).
    const awaitingRows = await supabase
      .from('unified_conversations')
      .select('id, contact_name, contact_email, awaiting_reply_since, last_inbound_at')
      .not('awaiting_reply_since', 'is', null)
      .order('awaiting_reply_since', { ascending: true })
      .limit(50)
    // A read that fails contributes nothing rather than sinking the list.
    const awaitingItems = buildAwaitingReplyItems(
      (awaitingRows.error ? [] : (awaitingRows.data ?? [])) as AwaitingConversation[]
    )

    if (bookingIds.length === 0) {
      return respond([...(await chatExtrasPromise), ...awaitingItems, ...(await reviewsPromise)], 0, await dismissalsPromise, await enquiriesPromise)
    }

    // Portal extras waiting on the office (migration 321). The ids came from
    // RLS-scoped bookings, so filtering on them is tenant-safe; a database
    // without the table contributes nothing rather than sinking the list.
    const extraRequestsPromise = extrasAdmin()
      .from('booking_extras')
      .select('booking_id, title, status, created_at')
      .in('status', ['requested', 'accepted'])
      .eq('requested_via', 'portal')
      .in('booking_id', bookingIds)
      .then((r: { data: unknown; error: unknown }) => (r.error ? { data: [] } : r))
    const [passengers, changeRequests, itineraries, clients, extraRequests] = await Promise.all([
      // Every passenger: past 1,000 rows the read was cut short and a booking
      // could look like it had passengers missing.
      fetchAllPages<{ booking_id: string; passport_number: string | null; date_of_birth: string | null }, { message?: string }>((from, to) =>
        supabase
          .from('booking_passengers')
          .select('id, booking_id, passport_number, date_of_birth')
          .in('booking_id', bookingIds)
          .order('id')
          .range(from, to)),
      supabase
        .from('booking_change_requests')
        .select('booking_id, kind, requested_count, created_at')
        .eq('status', 'pending')
        .in('booking_id', bookingIds),
      itineraryIds.length
        ? supabase.from('itineraries').select('id, assigned_guide_id').in('id', itineraryIds)
        : Promise.resolve({ data: [], error: null }),
      clientIds.length
        ? supabase.from('clients').select('id, full_name').in('id', clientIds)
        : Promise.resolve({ data: [], error: null }),
      extraRequestsPromise,
    ])

    // A signal whose table is absent (migration pending) contributes nothing
    // rather than sinking the whole list.
    const guideByItinerary = new Map<string, string | null>()
    for (const it of (itineraries.data ?? []) as Array<{ id: string; assigned_guide_id: string | null }>) {
      guideByItinerary.set(it.id, it.assigned_guide_id)
    }
    const clientNames = new Map<string, string>()
    for (const c of (clients.data ?? []) as Array<{ id: string; full_name: string | null }>) {
      if (c.full_name) clientNames.set(c.id, c.full_name)
    }

    const result = buildAttentionItems({
      departing: (departing.data ?? []) as AttentionBooking[],
      balanceDue: (balanceDue.data ?? []) as AttentionBooking[],
      passengers: (passengers.data ?? []) as AttentionPassenger[],
      changeRequests: (changeRequests.data ?? []) as AttentionChangeRequest[],
      extraRequests: ((extraRequests as { data?: unknown }).data ?? []) as AttentionExtraRequest[],
      guideByItinerary,
      clientNames,
      today,
    })

    return respond([...(await chatExtrasPromise), ...awaitingItems, ...result.items, ...(await reviewsPromise)], result.scannedBookings, await dismissalsPromise, await enquiriesPromise)
  } catch (error) {
    console.error('Error building attention list:', error)
    return NextResponse.json({ success: false, error: 'Failed to build the attention list' }, { status: 500 })
  }
}
