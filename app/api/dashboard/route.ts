import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { pageReader } from '@/lib/viewer-reads'
import { roleAllows } from '@/lib/api-role-gate'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { tenantToday } from '@/lib/tenant-today'
import { sumByCurrency } from '@/lib/currency-totals'
import {
  DEPARTURE_WINDOW_DAYS,
  OPEN_INVOICE_STATUSES,
  LIVE_BOOKING_STATUSES,
  AWAITING_CLIENT_QUOTE_STATUSES,
  summariseOutstanding,
  summariseQuotes,
  isDepartingSoon,
  isEngagedProposal,
  byMostRecentlyViewed,
  daysUntil,
  money,
} from '@/lib/dashboard-metrics'

/**
 * GET /api/dashboard — everything the operator dashboard renders.
 *
 * One request instead of ~16 browser round-trips, and — more importantly —
 * ONE place that reports failure. The previous dashboard ran 11 queries
 * client-side and discarded the error on 10 of them, so a broken card and an
 * empty card looked identical. Here every query's error is collected and
 * returned in `degraded`, so the UI can say "this number is unavailable"
 * instead of confidently showing 0.
 *
 * The session client is used throughout: RLS is what scopes this to the
 * operator's tenant, and a dashboard must never read across tenants.
 */

export const dynamic = 'force-dynamic'

interface Degraded {
  card: string
  reason: string
}

export async function GET() {
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  const supabase = pageReader(auth)
  const degraded: Degraded[] = []

  // Money (balances, what clients owe) is for staff; a viewer's dashboard
  // shows the counts without it.
  const seesMoney = roleAllows(auth.role, 'staff')

  // "Today" is the company's (Settings → Organization timezone), not the
  // server's UTC date: an Egypt operator at 01:00 saw yesterday's departures
  // as today's. `now` is that day's midnight, so the UTC-anchored day maths in
  // lib/dashboard-metrics counts from the company's today.
  const today = await tenantToday(supabase, auth.tenant_id)
  const now = Date.parse(`${today}T00:00:00Z`)
  const windowEnd = new Date(now + DEPARTURE_WINDOW_DAYS * 86_400_000)
    .toISOString()
    .split('T')[0]

  const [departuresRes, invoicesRes, inboxRes, sharesRes, quotesRes, clientsRes] =
    await Promise.all([
      // 1. Departing soon — bounded in SQL, then re-checked in code so the
      //    window rule lives in one tested place.
      supabase
        .from('bookings')
        // count: the card's number is every departure in the window, not the
        // rows this read returns (it was capped at 25).
        .select('id, booking_number, trip_name, start_date, status, balance_due, total_amount, currency', { count: 'exact' })
        .eq('tenant_id', auth.tenant_id)
        .in('status', LIVE_BOOKING_STATUSES as unknown as string[])
        .gte('start_date', today)
        .lte('start_date', windowEnd)
        .order('start_date', { ascending: true })
        .limit(25),

      // 2. Money outstanding — every open invoice (it stopped at 500), and
      //    only for staff.
      seesMoney
        ? fetchAllPages<{ id: string; invoice_number: string; client_name: string; status: string; balance_due: unknown; due_date: string | null; currency: string | null }, { message?: string }>((from, to) =>
            supabase
              .from('invoices')
              .select('id, invoice_number, client_name, status, balance_due, due_date, currency')
              .eq('tenant_id', auth.tenant_id)
              .in('status', OPEN_INVOICE_STATUSES as unknown as string[])
              .order('id')
              .range(from, to))
        : Promise.resolve({ data: [], error: null }),

      // 3. Needs a reply
      supabase
        .from('communication_inbox')
        .select('id, thread_id, sender_name, message_snippet, channel, received_at', { count: 'exact' })
        // Named here as well as in the row policy (migration 550).
        .eq('tenant_id', auth.tenant_id)
        .eq('status', 'new')
        .order('received_at', { ascending: false })
        .limit(25),

      // 4. Proposals the client has opened
      supabase
        .from('itinerary_shares')
        .select('id, itinerary_id, view_count, last_viewed_at, revoked_at, itineraries(trip_name, client_name, status)')
        .eq('tenant_id', auth.tenant_id)
        .is('revoked_at', null)
        .gt('view_count', 0)
        // Most recently read first BEFORE the cut, or the newest reads could
        // fall outside an arbitrary 50.
        .order('last_viewed_at', { ascending: false, nullsFirst: false })
        .limit(50),

      // 5. Quotes awaiting the client — all of them (it stopped at 200).
      fetchAllPages<{ id: string; status: string; sent_at: string | null; valid_until: string | null }, { message?: string }>((from, to) =>
        supabase
          .from('b2c_quotes')
          .select('id, status, sent_at, valid_until, variant_of')
          .eq('tenant_id', auth.tenant_id)
          .in('status', AWAITING_CLIENT_QUOTE_STATUSES as unknown as string[])
          .order('id')
          .range(from, to)),

      supabase.from('clients').select('id', { count: 'exact', head: true }).eq('tenant_id', auth.tenant_id),
    ])

  const note = (card: string, err: { message?: string } | null) => {
    if (err) degraded.push({ card, reason: err.message || 'query failed' })
  }
  note('departures', departuresRes.error)
  note('outstanding', invoicesRes.error)
  note('inbox', inboxRes.error)
  note('proposals', sharesRes.error)
  note('quotes', quotesRes.error)
  note('clients', clientsRes.error)

  const departures = (departuresRes.data ?? [])
    .filter((b) => isDepartingSoon(b, now))
    .map((b) => ({
      id: b.id,
      reference: b.booking_number,
      tripName: b.trip_name,
      startDate: b.start_date,
      status: b.status,
      balanceDue: seesMoney ? money(b.balance_due) : 0,
      currency: b.currency || 'EUR',
    }))

  const openRows = invoicesRes.data ?? []
  const outstanding = summariseOutstanding(openRows, now)
  // Money in different currencies does not add: the card shows one total per
  // currency (an EGP and a EUR invoice read as one euro figure before).
  const owed = openRows.filter((i) => money(i.balance_due) > 0)
  const totals = sumByCurrency(owed, (i) => i.balance_due, (i) => i.currency)
  const overdueTotals = sumByCurrency(
    owed.filter((i) => { const d = daysUntil(i.due_date, now); return d !== null && d < 0 }),
    (i) => i.balance_due,
    (i) => i.currency,
  )
  const topOwing = owed
    .sort((a, b) => money(b.balance_due) - money(a.balance_due))
    .slice(0, 5)
    .map((i) => ({
      id: i.id,
      reference: i.invoice_number,
      clientName: i.client_name,
      balanceDue: money(i.balance_due),
      currency: i.currency || 'EUR',
      dueDate: i.due_date,
    }))

  const inbox = (inboxRes.data ?? []).map((m) => ({
    id: m.id,
    threadId: m.thread_id,
    sender: m.sender_name,
    snippet: m.message_snippet,
    channel: m.channel,
    receivedAt: m.received_at,
  }))

  // Only proposals still awaiting a decision are actionable — once the trip is
  // confirmed, "they read it" is no longer a prompt to call anyone.
  const proposals = (sharesRes.data ?? [])
    .filter(isEngagedProposal)
    .filter((s) => {
      const it = (s as { itineraries?: { status?: string } }).itineraries
      return !it?.status || !['confirmed', 'cancelled', 'completed'].includes(it.status)
    })
    .sort(byMostRecentlyViewed)
    .slice(0, 5)
    .map((s) => {
      const it = (s as { itineraries?: { trip_name?: string; client_name?: string } }).itineraries
      return {
        id: s.id,
        itineraryId: s.itinerary_id,
        tripName: it?.trip_name ?? 'Itinerary',
        clientName: it?.client_name ?? null,
        viewCount: money(s.view_count),
        lastViewedAt: s.last_viewed_at,
      }
    })

  const quotes = summariseQuotes(quotesRes.data ?? [], now)

  return NextResponse.json({
    success: true,
    generatedAt: new Date(now).toISOString(),
    windowDays: DEPARTURE_WINDOW_DAYS,
    today,
    departures: { count: departuresRes.count ?? departures.length, items: departures.slice(0, 5) },
    outstanding: seesMoney ? { ...outstanding, totals, overdueTotals, items: topOwing } : null,
    // A viewer sees how many need a reply, not who wrote or what.
    inbox: { count: inboxRes.count ?? inbox.length, items: seesMoney ? inbox.slice(0, 3) : [] },
    proposals: { count: proposals.length, items: proposals },
    quotes,
    clients: { total: clientsRes.error ? null : clientsRes.count ?? 0 },
    // Empty means every card is trustworthy. Non-empty means SAY SO in the UI.
    degraded,
  })
}
