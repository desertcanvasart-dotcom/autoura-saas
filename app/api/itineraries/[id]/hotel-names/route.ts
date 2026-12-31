// GET /api/itineraries/[id]/hotel-names — does the customer see this trip's
// hotel and ship names, or only their category (docs/plans/HOTEL-CATEGORIES.md)?
//   → { settingOn, showNames, depositPaid, hidden, unknown: [{ dayNumber, names }], pdfMask? }
// `unknown`: names in the day text the rates do not know, which cannot be
// swapped for a category; the sender checks them before sending.
//
// PUT { showNames: boolean } — "Show hotel names on this trip"
// (itineraries.show_property_names, migration 525).

import { msg } from '@/lib/i18n/core'
import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, createAdminClient } from '@/lib/supabase-server'
import { loadPropertyNameStatus, pdfNameMask, unknownPropertyNames } from '@/lib/customer-page/property-names'

export const dynamic = 'force-dynamic'

async function ownTrip(id: string) {
  const auth = await requireAuth()
  if (auth.error !== null) return { error: NextResponse.json({ success: false, error: auth.error }, { status: auth.status }) }
  const { data: trip } = await auth.supabase!
    .from('itineraries').select('id').eq('id', id).eq('tenant_id', auth.tenant_id!).maybeSingle()
  if (!trip) return { error: NextResponse.json({ success: false, error: msg('Itinerary not found') }, { status: 404 }) }
  return { auth }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const own = await ownTrip(id)
  if (own.error) return own.error
  const admin = createAdminClient()
  const status = await loadPropertyNameStatus(admin as never, own.auth.tenant_id!, id)
  const { data: days } = await admin.from('itinerary_days').select('id, day_number, title, description, overnight_city').eq('itinerary_id', id)
  // ?pdf=1: the words the itinerary PDF prints in place of names (null = names).
  let pdfMask: ReturnType<typeof pdfNameMask> | undefined
  if (request.nextUrl.searchParams.get('pdf') === '1') {
    const dayIds = (days ?? []).map(d => d.id as string)
    const [{ data: trip }, { data: services }] = await Promise.all([
      admin.from('itineraries').select('trip_name').eq('id', id).maybeSingle(),
      dayIds.length
        ? admin.from('itinerary_services').select('id, service_type, service_name, supplier_name, description, rate_table, rate_id').in('itinerary_day_id', dayIds)
        : Promise.resolve({ data: [] }),
    ])
    pdfMask = pdfNameMask((trip as { trip_name?: string | null } | null)?.trip_name ?? null, (days ?? []) as never, (services ?? []) as never, status.rule)
  }
  return NextResponse.json({
    success: true,
    data: {
      settingOn: status.settingOn,
      showNames: status.showNames,
      depositPaid: status.depositPaid,
      hidden: status.rule.hide,
      unknown: unknownPropertyNames(days ?? [], status.rule),
      ...(pdfMask !== undefined ? { pdfMask } : {}),
    },
  }, { headers: { 'Cache-Control': 'no-store' } })
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const own = await ownTrip(id)
  if (own.error) return own.error
  const body = await request.json().catch(() => null) as { showNames?: unknown } | null
  if (typeof body?.showNames !== 'boolean') return NextResponse.json({ success: false, error: 'showNames must be true or false' }, { status: 400 })
  // The member's own client: their role decides whether they may edit the trip (RLS).
  const { data, error } = await own.auth.supabase!
    .from('itineraries').update({ show_property_names: body.showNames }).eq('id', id).eq('tenant_id', own.auth.tenant_id!).select('id')
  if (error) {
    console.error('Hotel names setting:', error.message)
    return NextResponse.json({ success: false, error: msg('Could not save. Try again.') }, { status: 500 })
  }
  if (!data?.length) return NextResponse.json({ success: false, error: msg('You cannot edit this trip.') }, { status: 403 })
  return NextResponse.json({ success: true, data: { showNames: body.showNames } })
}
