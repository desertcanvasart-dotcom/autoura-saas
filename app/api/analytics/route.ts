import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { pageReader } from '@/lib/viewer-reads'
import {
  loadFxContext,
  convertMoneyRows,
  resolveReportingCurrency,
  collectCurrencies,
} from '@/lib/fx-report'
import type { FxHole } from '@/lib/fx-conversion'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { bookedPerWeek, bookedTotals, citiesOf, type BookedTrip } from '@/lib/reports/analytics'
import { effectiveItineraryTotal, type PricedService } from '@/lib/itinerary-client-total'

// ============================================
// GET /api/analytics?range=7d|30d|90d|1y
// ============================================
// What was booked in the period, the quotes waiting for an answer and the
// cities of the trips. Requests, reply times and follow-ups have their own
// routes beside this one.
//
// Money is restated into one reporting currency at the day each trip was
// booked; a trip that cannot be converted is left out and reported, never
// added at face value. A trip counts in the period it was BOOKED (its
// booking's date, or its own for one confirmed without a booking), not the
// period it was started in. A failed read is an error, never a 0.

const DAYS: Record<string, number> = { '7d': 7, '30d': 30, '90d': 90, '1y': 365 }

/** Trip statuses that count as booked. */
const REVENUE_STATUSES = ['confirmed', 'completed']

/** Quoted and waiting on the client. A sent quote is saved as 'sent'; the
 *  older 'pending' / 'quoted' are kept so existing rows still count. */
const PENDING_STATUSES = ['sent', 'pending', 'quoted']

type DbError = { message?: string } | null

interface Trip {
  id: string
  status: string | null
  total_cost: number | string | null
  sale: unknown
  margin_percent: unknown
  currency: string | null
  created_at: string
  itinerary_code: string | null
  client_name: string | null
  trip_name: string | null
}

const TRIP_COLS = 'id, itinerary_code, status, total_cost, sale, margin_percent, currency, created_at, client_name, trip_name'

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  const { tenant_id } = auth
  // Costs and mark-ups are read to work out what each client pays; only
  // those totals are sent.
  const supabase = pageReader(auth)
  const params = request.nextUrl.searchParams
  const now = new Date()
  const length = (DAYS[params.get('range') ?? ''] ?? 30) * 864e5
  const from = new Date(now.getTime() - length)
  const before = new Date(from.getTime() - length)

  // Every read is paged: PostgREST cuts a longer answer at 1,000 rows.
  async function all<T>(what: string, page: (a: number, b: number) => unknown): Promise<T[]> {
    const { data, error } = await fetchAllPages<T, DbError>(page as never)
    if (error) throw new Error(`could not read ${what}: ${error.message}`)
    return data
  }
  async function byIds<T>(what: string, ids: string[], page: (ids: string[], a: number, b: number) => unknown): Promise<T[]> {
    const out: T[] = []
    for (let i = 0; i < ids.length; i += 200) out.push(...await all<T>(what, (a, b) => page(ids.slice(i, i + 200), a, b)))
    return out
  }

  try {
    const [started, bookings] = await Promise.all([
      all<Trip>('trips', (a, b) => supabase.from('itineraries').select(TRIP_COLS)
        .eq('tenant_id', tenant_id).gte('created_at', before.toISOString()).order('id').range(a, b)),
      all<{ itinerary_id: string | null; created_at: string }>('bookings', (a, b) => supabase.from('bookings').select('itinerary_id, created_at')
        .eq('tenant_id', tenant_id).gte('created_at', before.toISOString()).order('created_at').order('id').range(a, b)),
    ])
    // Oldest first, so the first booking of a trip is the one kept.
    const bookedOn = new Map<string, string>()
    for (const b of bookings) if (b.itinerary_id && !bookedOn.has(b.itinerary_id)) bookedOn.set(b.itinerary_id, b.created_at)

    const known = new Set(started.map(t => t.id))
    const older = await byIds<Trip>('booked trips', [...bookedOn.keys()].filter(id => !known.has(id)), (ids, a, b) =>
      supabase.from('itineraries').select(TRIP_COLS).eq('tenant_id', tenant_id).in('id', ids).order('id').range(a, b))

    const sold = [...started, ...older].filter(t => REVENUE_STATUSES.includes(t.status ?? ''))
      .map(t => ({ ...t, booked_at: bookedOn.get(t.id) ?? t.created_at }))

    // A trip's amount is what its page shows: the services' client total when
    // it has priced services, else the stored total_cost, a cache that can be
    // 0 or stale.
    const services = new Map<string, PricedService[]>()
    for (const s of await byIds<PricedService & { itinerary_id: string }>('trip prices', sold.map(t => t.id), (ids, a, b) =>
      supabase.from('itinerary_services').select('id, itinerary_id, total_cost, client_price, markup_percent')
        .eq('tenant_id', tenant_id).in('itinerary_id', ids).order('id').range(a, b))) {
      services.set(s.itinerary_id, [...(services.get(s.itinerary_id) ?? []), s])
    }
    const priced = sold.map(t => ({ ...t, total_cost: effectiveItineraryTotal(t, services.get(t.id) ?? []) }))

    const reportingCurrency = resolveReportingCurrency(priced, params.get('reportingCurrency'))
    const fxContext = await loadFxContext(supabase, { currencies: collectCurrencies(priced), reportingCurrency })
    const inPeriod = (t: { booked_at: string }) => Date.parse(t.booked_at) >= from.getTime()
    const convert = (rows: typeof priced) => convertMoneyRows(fxContext, rows, {
      currency: r => r.currency,
      date: r => r.booked_at,
      fields: ['total_cost'],
      kind: 'revenue' as FxHole['kind'],
      reference: r => r.itinerary_code || 'trip',
    })
    const current = convert(priced.filter(inPeriod))
    const previous = convert(priced.filter(t => !inPeriod(t)))
    const money = (rows: typeof priced): BookedTrip[] => rows.map(r => ({ amount: Number(r.total_cost) || 0, bookedAt: r.booked_at }))

    const recent = started.filter(t => Date.parse(t.created_at) >= from.getTime())
    const days = await byIds<{ itinerary_id: string | null; city: string | null }>('trip days', recent.filter(t => t.status !== 'cancelled').map(t => t.id), (ids, a, b) =>
      supabase.from('itinerary_days').select('itinerary_id, city').eq('tenant_id', tenant_id).in('itinerary_id', ids).order('id').range(a, b))

    return NextResponse.json({
      success: true,
      data: {
        booked: bookedTotals(money(current.rows), current.rows.length + current.holes.length, money(previous.rows)),
        weeks: bookedPerWeek(money(current.rows), from, now),
        cities: citiesOf(days),
        quotesWaiting: recent.filter(t => PENDING_STATUSES.includes(t.status ?? ''))
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map(t => ({ id: t.id, name: t.client_name || t.trip_name || t.itinerary_code || 'No name', startedAt: t.created_at })),
        // What currency the money above is in, and how exact it is.
        currency: {
          reporting_currency: reportingCurrency,
          fx: current.fx,
          complete: current.holes.length === 0,
          excluded_trips: current.holes.length,
          fx_history_available: fxContext.historyAvailable,
        },
      },
    })
  } catch (e) {
    console.error('Analytics failed:', e instanceof Error ? e.message : e)
    return NextResponse.json({ success: false, error: msg('Could not load the figures') }, { status: 500 })
  }
}
