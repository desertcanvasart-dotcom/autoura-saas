import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { roleDenied } from '@/lib/api-role-gate'
import { tenantToday } from '@/lib/tenant-today'
import { ownTour, setQuoteTour } from '@/lib/promotions/server'
import { quoteSaleEnded, readQuoteSale } from '@/lib/promotions/sale'
import { isOpenQuote } from '@/lib/quotes/variant-choices'

type Params = { params: Promise<{ id: string }> }
const bad = (error: string, status: number) => NextResponse.json({ success: false, error }, { status })

/**
 * GET /api/quotes/b2c/[id]/sale — the quote's sale, its trip's tour, and the
 * tours with a sale on now. Any member may read it.
 */
export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const { supabase, tenant_id } = await requireAuth()
  if (!supabase || !tenant_id) return bad('Authentication failed', 401)
  try {
    const today = await tenantToday(supabase as never, tenant_id)
    const [quote, live] = await Promise.all([
      supabase.from('b2c_quotes').select('status, sale, itineraries ( partner_id, tour_templates ( id, template_name ) )')
        .eq('id', id).eq('tenant_id', tenant_id).maybeSingle(),
      supabase.from('tour_promotion_tours').select('tour_templates!inner ( id, template_name ), tour_promotions!inner ( id )')
        .eq('tenant_id', tenant_id).not('tour_promotions.started_at', 'is', null).is('tour_promotions.stopped_at', null)
        .lte('tour_promotions.starts_on', today).gte('tour_promotions.ends_on', today),
    ])
    if (quote.error || live.error) throw quote.error ?? live.error
    if (!quote.data) return bad('Quote not found', 404)
    const trip = quote.data.itineraries
    const tour = trip?.tour_templates ? { id: trip.tour_templates.id, name: trip.tour_templates.template_name } : null
    const onSale = new Map((live.data ?? []).map(r => [r.tour_templates.id, r.tour_templates.template_name]))
    const sale = readQuoteSale(quote.data.sale)
    return NextResponse.json({
      success: true,
      canChange: isOpenQuote(quote.data.status) && !!trip && !trip.partner_id,
      tour,
      sale: sale && { name: sale.name, endsOn: sale.ends_on, ended: quoteSaleEnded(quote.data, today) },
      tours: [...onSale].map(([tourId, name]) => ({ id: tourId, name })).sort((a, b) => a.name.localeCompare(b.name)),
    })
  } catch (error) {
    console.error('Quote sale GET:', (error as Error)?.message ?? error)
    return bad('Could not read the sale on this quote', 500)
  }
}

/** PUT { tour_id } — which tour this trip is (null: none), and today's sale on it. */
export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params
  const { tenant_id, role, user } = await requireAuth()
  if (!tenant_id || !user) return bad('Authentication failed', 401)
  const denied = roleDenied(role, 'staff')
  if (denied) return denied
  const body = await request.json().catch(() => ({})) as { tour_id?: unknown }
  const admin = createAdminClient()
  try {
    const tourId = body.tour_id ? await ownTour(admin as never, tenant_id, body.tour_id) : null
    if (body.tour_id && !tourId) return bad('This tour is no longer there. Reload the page.', 404)
    const result = await setQuoteTour(admin as never, tenant_id, id, tourId)
    if (!result.ok) return bad(result.error, result.status)
    for (const quoteId of result.changed) {
      const { error } = await admin.rpc('create_b2c_quote_version', { p_quote_id: quoteId, p_changed_by: user.id, p_change_reason: 'Sale price updated' })
      if (error) console.error('Error creating quote version:', error.message)
    }
    return NextResponse.json({ success: true, changed: result.changed.length, refused: result.refused })
  } catch (error) {
    console.error('Quote sale PUT:', (error as Error)?.message ?? error)
    return bad('The sale could not be changed. Please try again.', 500)
  }
}
