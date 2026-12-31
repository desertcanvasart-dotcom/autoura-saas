import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { fetchAllPages } from '@/lib/db/fetch-all-pages'
import { loadFxContext, normalizeCurrencyCode } from '@/lib/fx-report'
import { convertOnDate } from '@/lib/fx-conversion'
import {
  financeReport, type FinPay, financePeriod,
  type FinBooking, type FinPayment, type FinLine, type FinExpense,
  type FinService, type FinCommission, type FinInvoice,
} from '@/lib/reports/finance'

// ============================================
// GET /api/reports/finance?range=30d|90d|ytd|1y
// ============================================
// The Finance page (Reports): what was sold, received and is still owed,
// both ways, and each booked trip's profit. The counting is in
// lib/reports/finance.ts. Only trip money is read: an expense not tied to a
// trip never is. Every read is filtered by company and paged; a failed read
// is an error, never a 0.

type DbError = { message?: string } | null

export async function GET(request: NextRequest) {
  const auth = await requireAuth()
  if (auth.error !== null) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
  }
  // Margins and what is owed are for managers and admins.
  const denied = roleDenied(auth.role, 'manage')
  if (denied) return denied
  const { supabase, tenant_id } = auth

  const today = new Date().toISOString().slice(0, 10)
  const range = request.nextUrl.searchParams.get('range') ?? 'ytd'
  const { from, previousFrom, previousTo } = financePeriod(range, today)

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
    const [tenant, rawBookings, payments, lines, invoices] = await Promise.all([
      supabase.from('tenants').select('default_currency, supplier_pay_terms').eq('id', tenant_id).maybeSingle(),
      all<Omit<FinBooking, 'client_name'>>('bookings', (a, b) => supabase.from('bookings')
        .select('id, booking_number, itinerary_id, trip_name, booking_date, created_at, start_date, status, total_amount, currency, deposit_amount, total_paid, payment_deadline')
        .eq('tenant_id', tenant_id).order('id').range(a, b)),
      all<FinPayment>('payments', (a, b) => supabase.from('booking_payments')
        .select('booking_id, amount, currency, payment_type, status, payment_date')
        .eq('tenant_id', tenant_id).order('id').range(a, b)),
      all<FinLine>('supplier lines', (a, b) => supabase.from('booking_supplier_status')
        .select('id, booking_id, itinerary_service_id, supplier_name, supplier_type, service_date, quoted_cost, confirmed_cost, cost_currency, status, pay_settled_at, supplier_id, resource_kind, confirmed_at, requested_at, pay_due_on')
        .eq('tenant_id', tenant_id).order('id').range(a, b)),
      all<FinInvoice>('invoices', (a, b) => supabase.from('invoices')
        .select('total_amount, tax_amount, currency, issue_date')
        .eq('tenant_id', tenant_id).not('status', 'in', '(draft,cancelled)')
        .gte('issue_date', from).order('id').range(a, b)),
    ])
    if (tenant.error) throw new Error(`could not read the company: ${tenant.error.message}`)

    const tripIds = [...new Set(rawBookings.map(b => b.itinerary_id).filter((x): x is string => !!x))]
    const [trips, services, expenses, commissions] = await Promise.all([
      byIds<{ id: string; client_name: string | null }>('trips', tripIds, (ids, a, b) => supabase.from('itineraries')
        .select('id, client_name').eq('tenant_id', tenant_id).in('id', ids).order('id').range(a, b)),
      byIds<FinService>('services', tripIds, (ids, a, b) => supabase.from('itinerary_services')
        .select('id, itinerary_id, total_cost').eq('tenant_id', tenant_id).in('itinerary_id', ids).order('id').range(a, b)),
      // Only expenses of these trips: an office cost is not read at all.
      byIds<FinExpense>('expenses', tripIds, (ids, a, b) => supabase.from('expenses')
        .select('itinerary_id, amount, currency, status, payment_date, expense_date, booking_supplier_status_id, itinerary_service_id')
        .eq('tenant_id', tenant_id).in('itinerary_id', ids).order('id').range(a, b)),
      byIds<FinCommission>('commissions', tripIds, (ids, a, b) => supabase.from('commissions')
        .select('itinerary_id, commission_amount, currency, commission_type, status')
        .eq('tenant_id', tenant_id).in('itinerary_id', ids).order('id').range(a, b)),
    ])

    // Supplier payments (migration 541): what goes out is dated by when it is due.
    const supplierIds = [...new Set(lines.map(l => l.supplier_id).filter((x): x is string => !!x))]
    const [terms, linePayments] = await Promise.all([
      byIds<{ id: string; pay_terms: unknown }>('supplier terms', supplierIds, (ids, a, b) => supabase.from('suppliers')
        .select('id, pay_terms').eq('tenant_id', tenant_id).in('id', ids).not('pay_terms', 'is', null).order('id').range(a, b)),
      all<{ line_id: string; amount: number | string; supplier_payments: { paid_on: string } | null }>('supplier payments', (a, b) => supabase.from('supplier_payment_lines')
        .select('line_id, amount, supplier_payments ( paid_on )').eq('tenant_id', tenant_id).order('line_id').range(a, b)),
    ])
    const pay: FinPay = {
      supplierTerms: new Map(terms.map(t => [t.id, t.pay_terms])),
      companyTerms: (tenant.data as { supplier_pay_terms?: unknown } | null)?.supplier_pay_terms ?? null,
      payments: linePayments.filter(p => p.supplier_payments?.paid_on).map(p => ({ line_id: p.line_id, amount: p.amount, paid_on: p.supplier_payments!.paid_on })),
    }

    const clientOf = new Map(trips.map(t => [t.id, t.client_name]))
    const bookings: FinBooking[] = rawBookings.map(b => ({ ...b, client_name: b.itinerary_id ? clientOf.get(b.itinerary_id) ?? null : null }))

    const currency = normalizeCurrencyCode((tenant.data as { default_currency?: string | null } | null)?.default_currency) || 'EUR'
    const fx = await loadFxContext(supabase, {
      currencies: [
        ...bookings.map(b => b.currency), ...payments.map(p => p.currency), ...lines.map(l => l.cost_currency),
        ...expenses.map(e => e.currency), ...commissions.map(c => c.currency), ...invoices.map(i => i.currency),
      ].filter((c): c is string => !!c),
      reportingCurrency: currency,
    })

    const data = financeReport({
      currency, from, to: today, previousFrom, previousTo, today,
      bookings, payments, lines, expenses, services, commissions, invoices, pay,
      convert: (amount, c, date) => convertOnDate(fx.fxIndex, amount, c, currency, date, fx.liveRate).amount,
    })
    return NextResponse.json({ success: true, data: { ...data, range, from } })
  } catch (error) {
    console.error('finance report:', error)
    return NextResponse.json({ success: false, error: msg('The finance figures could not be read.') }, { status: 500 })
  }
}
