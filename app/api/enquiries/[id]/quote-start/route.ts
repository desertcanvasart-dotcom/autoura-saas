// ============================================
// GET /api/enquiries/[id]/quote-start — a website request, for the Pricing Grid
// ============================================
// What "Quote this tour" opens the grid with: the client, the date, the
// travellers (children with their ages), and the days of the tour the request names
// (lib/publish/quote-from-enquiry.ts). Read-only, under row-level security:
// the request, its note and the tour are read as the signed-in member.

import { NextRequest, NextResponse } from 'next/server'
import { requireAuth } from '@/lib/supabase-server'
import { childAgesFromNote, ilikeExact, quoteStart, sameTourName, tourTitleFromNote, type EnquiryRow, type TourRow } from '@/lib/publish/quote-from-enquiry'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TOUR_COLS = 'id, template_code, template_name, tour_type, is_active, itinerary'

export async function GET(_request: NextRequest, { params }: Ctx) {
  try {
    const auth = await requireAuth()
    if (auth.error !== null) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status })
    const { supabase, tenant_id } = auth
    if (!supabase || !tenant_id) return NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 401 })

    const { id } = await params
    if (!UUID.test(id)) return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 })

    const { data: enquiry, error } = await supabase.from('publish_enquiries')
      .select('id, client_id, external_ref, dates, travellers, adults, children, tour_template_id')
      .eq('tenant_id', tenant_id).eq('id', id).maybeSingle()
    if (error) throw error
    if (!enquiry) return NextResponse.json({ success: false, error: 'Request not found' }, { status: 404 })

    // The tour title and the children's ages the website sent live in the
    // request's client note.
    let tourTitle: string | null = null
    let childAges: string | null = null
    if (enquiry.client_id && enquiry.external_ref) {
      const { data: notes } = await supabase.from('client_notes')
        .select('note_text').eq('client_id', enquiry.client_id)
        .like('note_text', `[Website enquiry ${ilikeExact(enquiry.external_ref)}]%`).limit(1)
      tourTitle = tourTitleFromNote(notes?.[0]?.note_text, enquiry.external_ref)
      childAges = childAgesFromNote(notes?.[0]?.note_text, enquiry.external_ref)
    }

    let tour: TourRow | null = null
    if (enquiry.tour_template_id) {
      const { data } = await supabase.from('tour_templates').select(TOUR_COLS)
        .eq('tenant_id', tenant_id).eq('id', enquiry.tour_template_id).maybeSingle()
      tour = (data as TourRow | null) ?? null
    }
    if (!tour && tourTitle) {
      const { data } = await supabase.from('tour_templates').select(TOUR_COLS)
        .eq('tenant_id', tenant_id).ilike('template_name', ilikeExact(tourTitle))
        .order('is_active', { ascending: false }).limit(5)
      tour = ((data ?? []) as TourRow[]).find(t => sameTourName(t.template_name, tourTitle)) ?? null
    }

    return NextResponse.json({ success: true, data: quoteStart(enquiry as EnquiryRow, tourTitle, tour, childAges) })
  } catch (err) {
    console.error('[quote-start]', err)
    return NextResponse.json({ success: false, error: 'Could not read the request' }, { status: 500 })
  }
}
