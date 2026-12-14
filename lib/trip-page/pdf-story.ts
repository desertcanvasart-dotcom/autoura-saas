// ============================================
// The approved trip story in the client quote PDF (stage E)
// ============================================
// docs/plans/TRIP-PAGE.md §4: "The PDF can use the same text later." When
// staff have approved the trip page's written story, the client quote PDF
// carries it as "Your journey": the opening, then each day with its text.
//
// The page's own rule: each approved part shows only while the facts it was
// written from still hold (lib/trip-page/writing.ts tripWriting). A day the
// trip changed under it shows its title only. With nothing approved (or
// nothing still true) there is no section, and the PDF is as before.
//
// The facts come from loadTripRows + toClientItinerary, exactly as the
// writing is drafted and as the page checks it.

import type { SupabaseClient } from '@supabase/supabase-js'
import { toClientItinerary } from '@/lib/itinerary-share'
import type { NarrativeBundle } from '@/lib/publish/narrative'
import { loadTripRows } from './load'
import { dayStory, type StoryDay, type StoryService } from './story'
import { tripFacts, tripWriting } from './writing'
import { hideNamesInText, loadPropertyNameRule, type PropertyNameRule } from '@/lib/customer-page/property-names'

export interface PdfStoryDay {
  dayNumber: number
  date: string | null
  title: string
  /** The approved text, or empty when the day has none still true. */
  paragraphs: string[]
}

export interface PdfStory {
  opening: string[] | null
  /** Every day, in order, when at least one has text; else empty. */
  days: PdfStoryDay[]
}

/** The story the PDF may print, or null when there is none to print. Pure. */
export function pdfStory(days: StoryDay[], services: StoryService[], bundle: NarrativeBundle | null): PdfStory | null {
  if (!bundle || !days.length) return null
  const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber)
  const writing = tripWriting(bundle, tripFacts(sorted, services))
  const anyDay = sorted.some(d => writing.days.has(d.dayNumber))
  if (!writing.opening && !anyDay) return null
  return {
    opening: writing.opening,
    days: anyDay
      ? sorted.map((d, i) => ({
          dayNumber: d.dayNumber,
          date: d.date,
          title: dayStory(d, services, i === 0, i === sorted.length - 1).title,
          paragraphs: writing.days.get(d.dayNumber) ?? [],
        }))
      : [],
  }
}

/** The approved story for a client quote's PDF. Never throws: no story on any error. */
export async function loadPdfStory(admin: SupabaseClient, tenantId: string, quote: Record<string, unknown>): Promise<PdfStory | null> {
  try {
    const nested = quote.itineraries as { id?: unknown } | null | undefined
    const itineraryId = typeof quote.itinerary_id === 'string' ? quote.itinerary_id
      : typeof nested?.id === 'string' ? nested.id : null
    if (!itineraryId) return null
    const [{ data: writing }, rows] = await Promise.all([
      admin.from('trip_page_writing').select('approved').eq('itinerary_id', itineraryId).eq('tenant_id', tenantId).maybeSingle(),
      loadTripRows(admin, itineraryId),
    ])
    const bundle = ((writing as { approved?: unknown } | null)?.approved ?? null) as NarrativeBundle | null
    if (!bundle) return null
    const days = toClientItinerary({}, rows.dayRows).days as StoryDay[]
    const rule = await loadPropertyNameRule(admin, tenantId, { itineraryId, quoteId: typeof quote.id === 'string' ? quote.id : null })
    return hideNamesInStory(pdfStory(days, rows.services, bundle), rule)
  } catch {
    return null
  }
}

/** The story with each hotel and ship written as its category, until the deposit (lib/customer-page/property-names). */
export function hideNamesInStory(story: PdfStory | null, rule: PropertyNameRule): PdfStory | null {
  if (!story || !rule.hide) return story
  const h = (t: string) => hideNamesInText(t, rule)
  return {
    opening: story.opening ? story.opening.map(h) : null,
    days: story.days.map(d => ({ ...d, title: h(d.title), paragraphs: d.paragraphs.map(h) })),
  }
}
