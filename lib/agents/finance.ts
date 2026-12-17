// ============================================
// /api/v1/finance — trip P&L and supplier payables, for finance:read
// ============================================
// Same numbers as the app's own reports, computed by the same code:
//   * trips: lib/trip-pnl-load.ts + lib/trip-pnl.ts (invoiced revenue,
//     recorded costs, commissions, confirmed extras, each converted at the
//     rate of its day; holes reported, never guessed), reading through
//     pgClient(tx) so every row comes through the agent's row-level security.
//   * payables: unpaid supplier costs with their due date and ageing, the
//     rules of GET /api/accounts-payable.

import type { PoolClient } from 'pg'
import type { AgentContext, HandlerResult } from './db'
import { fail } from './http'
import { isUuid } from './queries'
import { pgClient } from './pg-query'
import { loadTripPnls, PnlLoadError, type ExtrasLoader } from '@/lib/trip-pnl-load'
import { buildPnlSummary, type PnlItinerary } from '@/lib/trip-pnl'

export const MAX_TRIPS = 500
const DATE = /^\d{4}-\d{2}-\d{2}$/

/** GET /api/v1/finance/trips?start_date=&end_date=&status=&itinerary_id=&reporting_currency= */
export async function tripPnl(tx: PoolClient, ctx: AgentContext, url: URL): Promise<HandlerResult> {
  const p = url.searchParams
  const start = p.get('start_date'); const end = p.get('end_date')
  const status = p.get('status'); const itineraryId = p.get('itinerary_id')
  const currency = p.get('reporting_currency')
  if ((start && !DATE.test(start)) || (end && !DATE.test(end))) return fail(400, 'bad_date', 'Dates are YYYY-MM-DD.')
  if (itineraryId && !isUuid(itineraryId)) return fail(400, 'bad_id', 'itinerary_id must be a UUID.')
  if (currency && !/^[A-Za-z]{3}$/.test(currency)) return fail(400, 'bad_currency', 'reporting_currency is a 3-letter code.')

  // The trips: overlapping the range (as GET /api/profit-loss), newest first.
  const params: unknown[] = [ctx.tenantId]
  const where = ['tenant_id = $1']
  if (itineraryId) { params.push(itineraryId); where.push(`id = $${params.length}`) }
  if (status) { params.push(status.slice(0, 40)); where.push(`status = $${params.length}`) }
  if (start) { params.push(start); where.push(`(end_date >= $${params.length}::date or (end_date is null and start_date >= $${params.length}::date))`) }
  if (end) { params.push(end); where.push(`start_date <= $${params.length}::date`) }
  params.push(MAX_TRIPS + 1)
  const { rows } = await tx.query<PnlItinerary & { tenant_id: string }>(
    `select id, tenant_id, itinerary_code, trip_name, client_name, start_date::text, end_date::text, status, currency, total_cost, sale
       from public.itineraries where ${where.join(' and ')}
      order by start_date desc nulls last, id limit $${params.length}`,
    params,
  )
  const truncated = rows.length > MAX_TRIPS
  const itineraries = rows.slice(0, MAX_TRIPS)

  let requested = currency?.toUpperCase() ?? null
  if (!requested) {
    const t = (await tx.query<{ c: string | null }>('select default_currency as c from public.tenants where id = $1', [ctx.tenantId])).rows[0]
    requested = t?.c ?? null
  }

  if (itineraries.length === 0) {
    const summary = buildPnlSummary({ trips: [], reportingCurrency: requested || 'EUR', fxIndex: new Map() })
    return { status: 200, body: { data: [], summary, meta: { reporting_currency: summary.reporting_currency, truncated: false } } }
  }

  try {
    const db = pgClient(tx)
    const { pnlData, reportingCurrency, fxContext, commissionsAvailable } = await loadTripPnls(
      db as never, itineraries, requested, { loadExtras: extrasUnderRls(tx) },
    )
    const summary = buildPnlSummary({ trips: pnlData, reportingCurrency, fxIndex: fxContext.fxIndex, liveRate: fxContext.liveRate })
    return {
      status: 200,
      body: {
        data: pnlData,
        summary,
        meta: {
          reporting_currency: reportingCurrency,
          fx_history_available: fxContext.historyAvailable,
          commissions_available: commissionsAvailable,
          truncated,
          max_trips: MAX_TRIPS,
        },
      },
      recordIds: itineraries.map(i => i.id),
    }
  } catch (e) {
    if (e instanceof PnlLoadError) return fail(500, 'finance_unavailable', `${e.message}, so the figures are not shown.`)
    throw e
  }
}

/** Confirmed extras on these trips, read as the agent (booking_extras is tenant-scoped by RLS). */
function extrasUnderRls(tx: PoolClient): ExtrasLoader {
  return async (ids, tenantId) => {
    const { rows } = await tx.query(
      `select x.title, x.quantity, x.unit_price, x.currency, x.supplier_cost, x.supplier_currency, x.confirmed_at, x.supplier_line_id::text, b.itinerary_id::text
         from public.booking_extras x join public.bookings b on b.id = x.booking_id
        where x.status = 'confirmed' and b.itinerary_id::text = any($1::text[]) and b.tenant_id = $2`,
      [ids, tenantId],
    )
    return rows
  }
}

const PAYABLE_COLS = `e.id, e.expense_number, e.itinerary_id, e.supplier_id, e.supplier_name, e.supplier_type, e.category,
  e.description, e.amount, e.currency, e.expense_date::text, e.status, e.created_at`

/** GET /api/v1/finance/payables?status=&supplier_type= — unpaid supplier costs, oldest first, with ageing. */
export async function payables(tx: PoolClient, ctx: AgentContext, url: URL, today: Date = new Date()): Promise<HandlerResult> {
  const p = url.searchParams
  const status = p.get('status')
  if (status && status !== 'pending' && status !== 'approved') return fail(400, 'bad_status', 'status is pending or approved.')
  const params: unknown[] = [ctx.tenantId]
  const where = [`e.tenant_id = $1`, status ? `e.status = '${status}'` : `e.status in ('pending', 'approved')`]
  const supplierType = p.get('supplier_type')
  if (supplierType) { params.push(supplierType.slice(0, 40)); where.push(`e.supplier_type = $${params.length}`) }

  // Due date: the earliest due date of a live supplier invoice the cost is
  // matched to; otherwise 14 days after the cost (as /api/accounts-payable).
  const { rows } = await tx.query<Record<string, unknown> & { expense_date: string; invoice_due: string | null; invoice_number: string | null; amount: string | number; currency: string | null }>(
    `select ${PAYABLE_COLS}, d.due_date::text as invoice_due, d.supplier_invoice_number as invoice_number
       from public.expenses e
       left join lateral (
         select si.due_date, si.supplier_invoice_number from public.supplier_invoice_expenses l
           join public.supplier_invoices si on si.id = l.supplier_invoice_id
          where l.expense_id = e.id and si.due_date is not null and coalesce(si.status, '') <> 'cancelled'
          order by si.due_date limit 1
       ) d on true
      where ${where.join(' and ')}
      order by e.expense_date, e.id limit 2000`,
    params,
  )
  const data = rows.map(r => ageing(r, today))
  const totals: Record<string, { outstanding: number; overdue: number; current: number; days30: number; days60: number; days90_plus: number }> = {}
  for (const r of data) {
    const c = String(r.currency || 'UNKNOWN').toUpperCase()
    const t = (totals[c] ??= { outstanding: 0, overdue: 0, current: 0, days30: 0, days60: 0, days90_plus: 0 })
    const amt = Number(r.amount) || 0
    t.outstanding += amt
    if (r.is_overdue) t.overdue += amt
    t[r.aging_bucket === '90plus' ? 'days90_plus' : r.aging_bucket === '60' ? 'days60' : r.aging_bucket === '30' ? 'days30' : 'current'] += amt
  }
  for (const t of Object.values(totals)) for (const k of Object.keys(t) as Array<keyof typeof t>) t[k] = Math.round(t[k] * 100) / 100
  return { status: 200, body: { data, totals_by_currency: totals, meta: { truncated: rows.length >= 2000 } }, recordIds: data.map(d => String(d.id)) }
}

const DAY = 86_400_000
function dateOnly(d: string): number {
  const [y, m, dd] = d.slice(0, 10).split('-').map(Number)
  return Date.UTC(y, m - 1, dd)
}

/** The ageing rules of GET /api/accounts-payable, on one unpaid cost. */
export function ageing<T extends { expense_date: string; invoice_due: string | null; invoice_number: string | null }>(row: T, today: Date) {
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const incurred = dateOnly(row.expense_date)
  const due = row.invoice_due ? dateOnly(row.invoice_due) : incurred + 14 * DAY
  const pastDue = Math.round((t - due) / DAY)
  const { invoice_due: _due, invoice_number, ...rest } = row
  void _due
  return {
    ...rest,
    due_date: new Date(due).toISOString().slice(0, 10),
    due_from_supplier_invoice: row.invoice_due ? (invoice_number || 'supplier invoice') : null,
    days_outstanding: Math.max(0, Math.floor((t - incurred) / DAY)),
    days_past_due: pastDue,
    aging_bucket: pastDue > 60 ? '90plus' : pastDue > 30 ? '60' : pastDue > 0 ? '30' : 'current',
    is_overdue: pastDue > 0,
  }
}
