// ============================================
// The trip page's written story (stage B)
// ============================================
// docs/plans/TRIP-PAGE.md §4. An opening and a few sentences per day,
// drafted by the publish content engine (lib/publish/engine) from the trip's
// facts only, then read, edited and approved by the person who sends the
// quote. The same machinery as a tour page's narrative: the engine is never
// given a price, a date or a number; every draft passes the post-check; each
// approved part carries a fingerprint of the facts it was written from.
//
// Live updates without wrong text: when the trip changes a day (its city,
// its sights, where it sleeps, its meals), that day's text stops showing and
// the page shows the day's facts until it is redrafted. The opening follows
// the whole trip. Prices, hotels, dates and inclusions are never in the text.
//
// Pure: the routes, the page and the tests share it.

import type { TourFacts } from '@/lib/publish/contract'
import { renderableNarrative, toStoredPart, withPart, type NarrativeBundle } from '@/lib/publish/narrative'
import type { EngineContent } from '@/lib/publish/engine/engine'
import { checkSegments, type CheckResult, type Segment } from '@/lib/publish/engine/fact-check'
import { namesFromFacts } from '@/lib/publish/engine/slots'
import { dayVisits, isExperience, tidyName, type StoryDay, type StoryService } from './story'

/** The fingerprint's name: fixed, so renaming the trip keeps its writing. */
export const TRIP_FINGERPRINT_NAME = 'trip-page'
/** The engine writes English; the page's language is the trip's later. */
export const TRIP_WRITING_LANGUAGE = 'en'

const clean = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim()
const onBoard = (s: string | null) => !!s && /^on board\b/i.test(clean(s))

/**
 * The trip's facts in the engine's shape. Only what a sentence may mention:
 * each day's city, places and experiences, meals, and where it sleeps (a
 * hotel by its city only, a cruise by its ship). No price, no dates, no
 * supplier: the price is "on request" here, so no price slot is offered.
 */
export function tripFacts(days: StoryDay[], services: StoryService[]): TourFacts {
  const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber)
  const dayFacts = sorted.map((d, i) => {
    const own = services.filter(s => s.dayNumber === d.dayNumber)
    const sights = [...dayVisits(d, own), ...own.filter(isExperience).map(s => tidyName(s.name))]
      .filter((n, j, all) => n && all.findIndex(x => x.toLowerCase() === n.toLowerCase()) === j)
    const last = i === sorted.length - 1
    return {
      day: d.dayNumber,
      title: clean(d.title) || null,
      city: dayPlace(d, own),
      overnight: !!clean(d.overnightCity) && !d.isDeparture && !last,
      meals: { breakfast: false, lunch: d.lunchIncluded, dinner: d.dinnerIncluded },
      sights,
    }
  })
  const stays: TourFacts['accommodation'] = []
  for (const d of sorted) {
    const where = clean(d.overnightCity)
    if (!where || d.isDeparture) continue
    const stay = onBoard(where)
      ? { kind: 'cruise' as const, name: where.replace(/^on board\s+/i, ''), city: null }
      : { kind: 'hotel' as const, name: `Hotel in ${where}`, city: where }
    if (!stays.some(s => s.kind === stay.kind && s.name === stay.name)) stays.push(stay)
  }
  const nights = dayFacts.filter(d => d.overnight).length
  return {
    durationDays: Math.max(1, sorted.length),
    durationNights: nights,
    images: [],
    days: dayFacts,
    mainAttractions: [...new Set(dayFacts.flatMap(d => d.sights))],
    highlights: [],
    inclusions: [],
    exclusions: [],
    accommodation: stays,
    groupSize: null,
    departureDays: [],
    departures: [],
    cancellation: null,
    price: { status: 'on_request', currency: 'USD', tierLabel: null, fromPrice: null, bands: [], indicative: [] },
    publishable: { ok: true, reasons: [] },
  }
}

/** Where a day is: its city, or "Aswan to Cairo" on a day with a flight, so
 *  a morning visit before the flight is not written as being in the city
 *  the day ends in (live draft, Q-2026-0025 day 7). */
function dayPlace(d: StoryDay, own: StoryService[]): string | null {
  const from = clean(d.flightFrom), to = clean(d.flightTo)
  if (from && to) return `${from} to ${to}`
  const flight = own.find(s => (s.type.toLowerCase() === 'flight' || s.kind === 'flights') && /\S+ to \S+/i.test(s.name))
  if (flight) return clean(flight.name)
  return clean(d.city) || null
}

/** What the engine is asked for, by the trip's length (§4's table). */
export function tripTasks(totalDays: number): { overview: string; days: string } {
  const who = 'This is a private trip programme for one party, written to them as "you".'
  if (totalDays <= 1) {
    return {
      overview: `${who} Write the opening of this day tour: one short paragraph, two or three sentences, on what the day holds, from its places and sights.`,
      days: 'Write the day: three to five sentences on what the traveller sees and does, in the order of the places given.',
    }
  }
  if (totalDays <= 4) {
    return {
      overview: `${who} Write the opening of the programme: one paragraph of three or four sentences that sets out the journey from its places and where it stays.`,
      days: 'Write a short narrative for each day listed: two or three sentences on what the traveller sees and does, from that day\'s places and sights. Do not number the days in the text; the page shows the day.',
    }
  }
  return {
    overview: `${who} Write the opening of the programme: two short paragraphs that carry the traveller through the journey's chapters — its cities, the river if it has a cruise, its great sights. Separate the paragraphs with a blank line inside a text segment.`,
    days: 'Write a short narrative for each day listed: two to four sentences on what the traveller sees and does, from that day\'s places and sights. Do not number the days in the text; the page shows the day.',
  }
}

// ---------- drafts and approval ----------

/** trip_page_writing.draft: the latest engine draft or a person's edit, per part. */
export interface TripDraft {
  overview: Extract<EngineContent, { kind: 'overview' }> | null
  days: Extract<EngineContent, { kind: 'days' }> | null
}

/** What staff edit: plain text, paragraphs separated by a blank line. */
export interface TripDraftText {
  overview: string
  days: Array<{ day: number; text: string }>
}

const textSegments = (text: string): Segment[] => {
  const t = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return t ? [{ type: 'text', text: t }] : []
}

/** A person's edit as a draft. Their text replaces the engine's, slots and all. */
export function draftFromText(edit: TripDraftText, dayNumbers: number[]): TripDraft {
  const overview = textSegments(edit.overview)
  const days = edit.days
    .filter(d => dayNumbers.includes(d.day))
    .map(d => ({ day: d.day, segments: textSegments(d.text) }))
    .filter(d => d.segments.length)
    .sort((a, b) => a.day - b.day)
  return {
    overview: overview.length ? { kind: 'overview', segments: overview } : null,
    days: days.length ? { kind: 'days', days } : null,
  }
}

/** A draft as staff read and edit it. A slot shows as its value. */
export function draftToText(draft: TripDraft | null, facts: TourFacts): TripDraftText {
  return {
    overview: draft?.overview ? segmentsText(draft.overview.segments, facts) : '',
    days: (draft?.days?.days ?? []).map(d => ({ day: d.day, text: segmentsText(d.segments, facts) })),
  }
}

/** The post-check over the whole draft, as the engine runs it. */
export function checkDraft(draft: TripDraft, facts: TourFacts, names: { tripName: string; companyName: string }): CheckResult {
  const segments = [...(draft.overview?.segments ?? []), ...(draft.days?.days.flatMap(d => d.segments) ?? [])]
  return checkSegments(segments, {
    language: TRIP_WRITING_LANGUAGE,
    allowedTerms: namesFromFacts(facts, [names.tripName, names.companyName]),
    allowedClaims: [],
  })
}

/** The bundle stored on approval: each part with its fingerprint. */
export function approvedBundle(draft: TripDraft, facts: TourFacts): NarrativeBundle {
  let bundle: NarrativeBundle | null = null
  if (draft.overview) bundle = withPart(bundle, toStoredPart(draft.overview, facts, TRIP_FINGERPRINT_NAME))
  if (draft.days) bundle = withPart(bundle, toStoredPart(draft.days, facts, TRIP_FINGERPRINT_NAME))
  return bundle ?? {}
}

// ---------- what the page shows ----------

/** "ten days", for the duration slot: the only slot a trip offers. */
function durationText(facts: TourFacts): string {
  const n = facts.durationDays
  return n === 1 ? 'one day' : `${n} days`
}

/** Segments as the page prints them: text as approved, a slot from the facts. */
export function segmentsText(segments: Segment[], facts: TourFacts): string {
  return segments
    .map(s => (s.type === 'text' ? s.text : s.slot === 'duration' ? durationText(facts) : ''))
    .join(' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .trim()
}

const paragraphs = (text: string) => text.split(/\n\s*\n/).map(clean).filter(Boolean)

export interface TripWriting {
  /** The opening's paragraphs, or null: the page then shows its facts-only lines. */
  opening: string[] | null
  /** Day number → that day's paragraphs, for the days whose text is still true. */
  days: Map<number, string[]>
  /** Parts withheld because the trip changed under them — for staff. */
  stale: string[]
}

/** The approved parts that may show against the trip as it is now. */
export function tripWriting(bundle: NarrativeBundle | null, facts: TourFacts): TripWriting {
  const r = renderableNarrative(bundle, facts, TRIP_FINGERPRINT_NAME)
  const days = new Map<number, string[]>()
  for (const d of r.days) {
    const p = paragraphs(segmentsText(d.segments, facts))
    if (p.length) days.set(d.day, p)
  }
  const opening = r.overview ? paragraphs(segmentsText(r.overview, facts)) : []
  return { opening: opening.length ? opening : null, days, stale: r.stale }
}
