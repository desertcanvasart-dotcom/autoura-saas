// ============================================
// A website request, read for the Pricing Grid
// ============================================
// Shared by "Quote this tour" (/api/enquiries/[id]/quote-start) and a chat's
// "Quote this request" (/api/conversations/request-card/quote-start), read
// under the signed-in member's own row-level security.

import type { SupabaseClient } from '@supabase/supabase-js'
import { childAgesFromNote, ilikeExact, quoteStart, sameTourName, tourTitleFromNote, type EnquiryRow, type QuoteStart, type TourRow } from './quote-from-enquiry'

const TOUR_COLS = 'id, template_code, template_name, tour_type, is_active, itinerary'

/** Null when the company has no such request. */
export async function loadEnquiryStart(supabase: SupabaseClient, tenant_id: string, id: string): Promise<QuoteStart | null> {
  const { data: enquiry, error } = await supabase.from('publish_enquiries')
    .select('id, client_id, external_ref, dates, travellers, adults, children, tour_template_id')
    .eq('tenant_id', tenant_id).eq('id', id).maybeSingle()
  if (error) throw error
  if (!enquiry) return null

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

  return quoteStart(enquiry as EnquiryRow, tourTitle, tour, childAges)
}
