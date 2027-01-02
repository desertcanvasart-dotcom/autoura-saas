// ============================================
// /api/itineraries/[id]/invoice-price
// ============================================
// A trip re-priced after its invoice was raised (lib/invoices/trip-price).
// GET  → { mismatch } : the difference and the invoice that would take it,
//        or null when the trip and its invoices agree.
// POST → brings that invoice to the trip's price now: its trip line, total and
//        balance, with its payments, extras, tax rate and discount kept.
//        { invoice_id, new_total } are what the screen showed: a trip priced
//        again, or another invoice raised, in between is refused, not applied.

import { NextRequest, NextResponse } from 'next/server'
import { gateRole } from '@/lib/api-role-gate'
import { createAuthenticatedClient } from '@/lib/supabase-server'
import { tripServices } from '@/lib/itineraries/trip-services'
import { effectiveItineraryTotal, type PricedService } from '@/lib/itinerary-client-total'
import { invoiceBalance } from '@/lib/invoices/invoice-balance'
import { tripPriceMismatch, type PriceInvoice, type TripPriceMismatch } from '@/lib/invoices/trip-price'

export const dynamic = 'force-dynamic'

type Db = Awaited<ReturnType<typeof createAuthenticatedClient>>
type Found = { ok: true; mismatch: TripPriceMismatch | null; paidAt: string | null } | { ok: false; status: number; error: string }

const INVOICE_COLS = 'id, invoice_number, invoice_type, status, currency, total_amount, amount_paid, subtotal, tax_rate, discount_amount, line_items, created_at, paid_at'

async function find(supabase: Db, id: string): Promise<Found> {
  // RLS: the caller's own company only.
  const { data: trip, error } = await supabase
    .from('itineraries')
    .select('id, status, currency, total_cost, margin_percent, sale')
    .eq('id', id)
    .maybeSingle()
  if (error) return { ok: false, status: 500, error: 'Could not read the trip' }
  if (!trip) return { ok: false, status: 404, error: 'Trip not found' }
  // A cancelled trip's invoices are settled by Void and Write off, not by its price.
  if (String(trip.status || '').toLowerCase() === 'cancelled') return { ok: true, mismatch: null, paidAt: null }

  const { data: invoices, error: invError } = await supabase.from('invoices').select(INVOICE_COLS).eq('itinerary_id', id)
  if (invError) return { ok: false, status: 500, error: 'Could not read the invoices' }
  if (!invoices?.length) return { ok: true, mismatch: null, paidAt: null }

  // The trip's price as every document shows it: from its services, not the cached total.
  const services = await tripServices<PricedService>(supabase, id, 'total_cost, client_price, markup_percent')
  if (!services.ok) return { ok: false, status: 500, error: 'Could not read the trip\'s services' }
  const total = effectiveItineraryTotal(trip, services.rows)
  const mismatch = tripPriceMismatch({ total, currency: trip.currency }, invoices as unknown as PriceInvoice[])
  const target = mismatch ? invoices.find(i => i.id === mismatch.invoiceId) : null
  return { ok: true, mismatch, paidAt: (target?.paid_at as string | null) ?? null }
}

/** What the screens need: the figures and the words, not the new lines. */
const shown = (m: TripPriceMismatch | null) => {
  if (!m) return null
  const { update, ...rest } = m
  return { ...rest, canUpdate: update !== null }
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate
  const { id } = await params
  const supabase = await createAuthenticatedClient()
  const found = await find(supabase, id)
  if (!found.ok) return NextResponse.json({ success: false, error: found.error }, { status: found.status })
  return NextResponse.json({ success: true, mismatch: shown(found.mismatch) })
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Staff edit invoices (app/api/invoices/[id] PUT); this is that edit, worked out.
  const roleGate = await gateRole('staff')
  if (roleGate) return roleGate
  const { id } = await params
  const body = await request.json().catch(() => ({})) as { invoice_id?: unknown; new_total?: unknown }
  const supabase = await createAuthenticatedClient()
  const found = await find(supabase, id)
  if (!found.ok) return NextResponse.json({ success: false, error: found.error }, { status: found.status })
  const m = found.mismatch
  if (!m) return NextResponse.json({ success: false, error: 'The invoice already matches the trip\'s price. Refresh the page.' }, { status: 409 })
  if (!m.update) return NextResponse.json({ success: false, error: m.problem }, { status: 409 })
  if (body.invoice_id !== m.invoiceId || Math.abs(Number(body.new_total) - m.newTotal) > 0.005) {
    return NextResponse.json({ success: false, error: 'The trip or its invoices changed since this page was opened. Refresh and check the new amount.', mismatch: shown(m) }, { status: 409 })
  }

  const balance = invoiceBalance({ total: m.update.total_amount, paid: m.amountPaid, currency: m.currency, status: m.invoiceStatus, paidAt: found.paidAt })
  const { data, error } = await supabase
    .from('invoices')
    .update({
      ...m.update,
      balance_due: balance.balance_due,
      status: balance.status,
      paid_at: balance.paid_at,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', m.invoiceId)
    .eq('itinerary_id', id)
    // Only the invoice as it was read: a payment recorded meanwhile is not overwritten.
    .eq('total_amount', m.currentTotal)
    .eq('amount_paid', m.amountPaid)
    .select('id, invoice_number, total_amount, balance_due, status')
    .maybeSingle()
  if (error) {
    console.error('invoice-price: could not update the invoice', error)
    return NextResponse.json({ success: false, error: 'Could not update the invoice' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ success: false, error: 'The invoice changed while it was being updated. Refresh and try again.' }, { status: 409 })
  // It had gone to the customer at the old amount: the screen says to send it again.
  return NextResponse.json({ success: true, invoice: data, wasSent: !['draft'].includes(m.invoiceStatus), previousTotal: m.currentTotal })
}
