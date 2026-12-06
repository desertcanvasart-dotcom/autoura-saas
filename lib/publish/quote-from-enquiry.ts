// ============================================
// "Quote this tour" — a website request, opened in the Pricing Grid
// ============================================
// A website request names a tour the agency already sells. Retyping it into
// the grid, or pasting it to the AI parser, is work the request makes
// unnecessary: the grid opens with the client, the date, the travellers and
// the tour's own days, and each day is matched to the agency's day blocks,
// which price it from the rate sheets. The operator checks and sends.
//
// Which tour: the one the request was filed against (publish_enquiries.
// tour_template_id, set when the request arrives and its tour title is one of
// the agency's tours), else the title its client note records — requests
// filed before the link was kept.
//
// Pure: the route and the tests share it.

import type { PackageType } from '@/lib/package-types'

/** The title of the tour as the website sent it, from the request's client note. */
export function tourTitleFromNote(note: string | null | undefined, reference: string | null | undefined): string | null {
  if (!note || !reference) return null
  if (!note.startsWith(`[Website enquiry ${reference}]`)) return null
  const line = note.split('\n').find(l => l.startsWith('Tour: '))
  if (!line) return null
  // "Tour: <title> (<url>)" — the url is the website's page, not the name.
  const title = line.slice('Tour: '.length).replace(/\s*\(https?:\/\/[^)]*\)\s*$/, '').trim()
  return title || null
}

/** Same tour name, whatever the case, spacing or punctuation. */
export function sameTourName(a: string | null | undefined, b: string | null | undefined): boolean {
  const n = (s: string | null | undefined) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim()
  return n(a) !== '' && n(a) === n(b)
}

/** An ilike pattern that matches the text itself (no wildcards from it). */
export function ilikeExact(text: string): string {
  return text.replace(/[\\%_]/g, c => `\\${c}`)
}

export interface EnquiryRow {
  id: string
  client_id: string | null
  external_ref: string | null
  dates: { from?: string; to?: string; month?: string } | null
  travellers: number | null
  adults: number | null
  children: number | null
}

export interface TourRow {
  id: string
  template_code: string | null
  template_name: string | null
  tour_type: string | null
  is_active: boolean | null
  itinerary: unknown
}

export interface QuoteStartDay {
  dayNumber: number
  title: string
  city: string
  description: string
}

export interface QuoteStart {
  enquiryId: string
  reference: string | null
  clientId: string | null
  /** YYYY-MM-DD, or null: a month or no date was given. */
  startDate: string | null
  pax: number | null
  /** The tour title the request named, matched or not. */
  tourTitle: string | null
  tour: { id: string; code: string | null; name: string; draft: boolean } | null
  packageType: PackageType | null
  days: QuoteStartDay[]
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** A tour's stored days, in order, as grid days are written. */
export function tourDays(itinerary: unknown): QuoteStartDay[] {
  if (!Array.isArray(itinerary)) return []
  return itinerary
    .filter((d): d is Record<string, unknown> => !!d && typeof d === 'object')
    .map((d, i) => ({
      n: Number(d.day) > 0 ? Number(d.day) : i + 1,
      title: typeof d.title === 'string' ? d.title.trim() : '',
      city: typeof d.city === 'string' ? d.city.trim() : '',
      description: typeof d.description === 'string' ? d.description.trim() : '',
    }))
    .sort((a, b) => a.n - b.n)
    .map((d, i) => ({ dayNumber: i + 1, title: d.title || `Day ${i + 1}`, city: d.city, description: d.description }))
}

/** What the grid opens with, for one request and the tour it names. */
export function quoteStart(e: EnquiryRow, tourTitle: string | null, tour: TourRow | null): QuoteStart {
  const from = e.dates?.from
  const pax = (e.adults ?? 0) + (e.children ?? 0) || e.travellers || null
  return {
    enquiryId: e.id,
    reference: e.external_ref,
    clientId: e.client_id,
    startDate: from && ISO_DATE.test(from) ? from : null,
    pax: pax && pax > 0 ? pax : null,
    tourTitle: tourTitle ?? tour?.template_name ?? null,
    tour: tour ? { id: tour.id, code: tour.template_code, name: tour.template_name || tour.template_code || 'Tour', draft: tour.is_active === false } : null,
    packageType: tour?.tour_type === 'day_tour' ? 'day-trips' : null,
    days: tour ? tourDays(tour.itinerary) : [],
  }
}
