// ============================================
// Trip page writing: load what the engine may use, and draft
// ============================================
// docs/plans/TRIP-PAGE.md §4 source order, as far as it exists today:
//   1–2. the company's tour of the same name: its long description and
//        highlights, as the engine's source notes (it cites them);
//   4.   the trip's own days and priced lines (lib/trip-page/load), which
//        always win on facts;
//   and the company's tone of voice from its website settings, when it has one.
// Server only: service role, and the caller has checked the company.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { TourFacts } from '@/lib/publish/contract'
import { toClientItinerary } from '@/lib/itinerary-share'
import { draftNarrative, type DraftResult, type EngineBrand, type ModelCall, type SourceNote } from '@/lib/publish/engine/engine'
import { claudeModelCall, engineBrand } from '@/lib/publish/engine/generate'
import { ARCHETYPES, type Archetype } from '@/lib/publish/brand'
import { loadTripRows } from './load'
import type { StoryDay } from './story'
import { TRIP_WRITING_LANGUAGE, tripFacts, tripTasks, type TripDraft } from './writing'

export interface WritingContext {
  tenantId: string
  itineraryId: string
  tripName: string
  companyName: string
  facts: TourFacts
  brand: EngineBrand
  sources: SourceNote[]
}

const DEFAULT_BRAND: EngineBrand = {
  tone: 'warm, clear and knowledgeable, like a trusted local host; plain words, no hype',
  claims: [],
  avoid: [],
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Everything the engine may use for one trip, or null when it is not this company's. */
export async function loadWritingContext(admin: SupabaseClient, tenantId: string, itineraryId: string): Promise<WritingContext | null> {
  const { data: itin } = await admin
    .from('itineraries').select('id, trip_name').eq('id', itineraryId).eq('tenant_id', tenantId).maybeSingle()
  if (!itin) return null
  const tripName = text((itin as { trip_name?: unknown }).trip_name) || 'Your trip'

  const [rows, tenant, site, tour] = await Promise.all([
    loadTripRows(admin, itineraryId),
    admin.from('tenants').select('company_name').eq('id', tenantId).maybeSingle(),
    admin.from('publish_sites').select('archetype, brand').eq('tenant_id', tenantId).limit(1).maybeSingle(),
    admin.from('tour_templates')
      .select('id, long_description, short_description, highlights')
      .eq('tenant_id', tenantId)
      .ilike('template_name', tripName.replace(/[%_\\]/g, ''))
      .limit(1).maybeSingle(),
  ])

  const days = toClientItinerary({}, rows.dayRows).days as StoryDay[]
  const facts = tripFacts(days, rows.services)

  const s = site.data as { archetype?: unknown; brand?: unknown } | null
  const archetype = (ARCHETYPES as readonly string[]).includes(String(s?.archetype)) ? (s!.archetype as Archetype) : null
  const brand = archetype ? engineBrand(archetype, s?.brand) : DEFAULT_BRAND

  const t = tour.data as { id?: string; long_description?: unknown; short_description?: unknown; highlights?: unknown } | null
  const sources: SourceNote[] = []
  const about = text(t?.long_description) || text(t?.short_description)
  if (t?.id && about) sources.push({ id: 'tour', title: 'The company\'s own description of this tour', text: about.slice(0, 4000) })
  const highlights = Array.isArray(t?.highlights) ? t.highlights.filter((h): h is string => typeof h === 'string' && !!h.trim()) : []
  if (t?.id && highlights.length) sources.push({ id: 'highlights', title: 'The tour\'s highlights', text: highlights.slice(0, 15).join('\n') })

  return {
    tenantId,
    itineraryId,
    tripName,
    companyName: text((tenant.data as { company_name?: unknown } | null)?.company_name),
    facts,
    brand,
    sources,
  }
}

export interface TripDraftResult {
  draft: TripDraft
  ok: boolean
  notes: string[]
  model: string
}

/** Drafts the opening and the days, each through the engine's post-check. */
export async function draftTripWriting(ctx: WritingContext, callModel: ModelCall = claudeModelCall): Promise<TripDraftResult> {
  const tasks = tripTasks(ctx.facts.durationDays)
  const base = {
    language: TRIP_WRITING_LANGUAGE,
    tourName: ctx.tripName,
    companyName: ctx.companyName,
    facts: ctx.facts,
    brand: ctx.brand,
    sources: ctx.sources,
    glossary: [],
    noSlots: true,
  }
  const [overview, days]: DraftResult[] = await Promise.all([
    draftNarrative({ ...base, kind: 'overview', task: tasks.overview }, callModel),
    draftNarrative({ ...base, kind: 'days', task: tasks.days }, callModel),
  ])
  const pick = <K extends 'overview' | 'days'>(r: DraftResult, kind: K) =>
    (r.content?.kind === kind ? r.content : null) as Extract<NonNullable<DraftResult['content']>, { kind: K }> | null
  const failed = (r: DraftResult, what: string) =>
    r.status === 'failed_check' ? [`The ${what} still breaks the rule after ${r.attempts} tries: edit it before approving.`] : []
  return {
    draft: { overview: pick(overview, 'overview'), days: pick(days, 'days') },
    ok: overview.status === 'in_review' && days.status === 'in_review',
    notes: [...failed(overview, 'opening'), ...overview.notes, ...failed(days, 'day text'), ...days.notes],
    model: overview.model || days.model,
  }
}
