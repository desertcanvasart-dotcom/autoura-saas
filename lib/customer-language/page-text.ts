// ============================================
// The quote web page's own text, in one place
// ============================================
// What /q/[token] prints beyond its fixed wording (./page-words.ts): the
// trip's name, the welcome, the chapters, each day, what is and is not
// included, the notes. The page prints these through the translator, and
// the sender approves the same list (pageSources), so nothing the page
// prints can be missed. Stage A covers the quote; a booked trip's page stays
// in English (stage B).

import type { QuotePageData } from '@/lib/quotes/quote-page-data'
import { tripFacts, tripWriting } from '@/lib/trip-page/writing'
import {
  atAGlance, coverIncluded, coverNotIncluded, dayStory, nightsCount, tripChapters, tripCities, welcomeText,
  type Chapter, type CoverItem, type DayStory, type Glance, type StoryDay,
} from '@/lib/trip-page/story'
import { ownHotelsNote } from '@/lib/quotes/own-hotels'
import { withStandard } from '@/lib/customer-page/standard-lines'
import { hideNamesInText, type PropertyNameRule } from '@/lib/customer-page/property-names'

export interface PageDay extends DayStory {
  /** The approved written story's paragraphs for the day, else the day's own description. */
  paragraphs: string[]
  photos: Array<{ url: string; name: string }>
}

export interface PageText {
  tripName: string
  cities: string[]
  welcome: { heading: string | null; paragraphs: string[] } | null
  glance: Glance[]
  chapters: Chapter[]
  days: PageDay[]
  included: CoverItem[]
  notIncluded: CoverItem[]
  /** "2 adults, 1 child (7)", or null: the page then says "N guests". */
  party: string | null
  /** The guide language named on the trip ("Japanese"). */
  guideLanguage: string | null
  priceRows: string[]
  saleName: string | null
  clientNotes: string | null
  versionLabels: string[]
  totalDays: number
}

export function quotePageText(data: QuotePageData, opts: { booked: boolean; noPrice: boolean }): PageText {
  const { quote, services } = data
  const storyDays: StoryDay[] = [...data.days].sort((a, b) => a.dayNumber - b.dayNumber)
  const cities = tripCities(storyDays)
  const totalDays = quote.totalDays ?? storyDays.length
  const welcome = welcomeText({ firstName: quote.firstName, travellers: quote.numTravelers, totalDays, cities, booked: opts.booked, noPrice: opts.noPrice })
  // The approved written story, only the parts still true to the trip today.
  const writing = tripWriting(data.writing, tripFacts(storyDays, services))
  const included = coverIncluded(storyDays, services, data.inclusions, data.ownHotels.map(n => n.day), data.guideNote, data.nightsNote)
  return hideNamesInPage(data.nameRule, {
    tripName: quote.tripName,
    cities,
    welcome: writing.opening || welcome
      ? { heading: welcome?.heading ?? null, paragraphs: writing.opening ?? [welcome!.text] }
      : null,
    glance: atAGlance({ totalDays: quote.totalDays ?? (storyDays.length || null), travellers: quote.numTravelers, language: data.language, tier: quote.tier, nights: nightsCount(storyDays) }),
    chapters: tripChapters(storyDays, services),
    days: storyDays.map((d, i) => {
      const st = dayStory(d, services, i === 0, i === storyDays.length - 1)
      return {
        ...st,
        paragraphs: writing.days.get(d.dayNumber) ?? (st.description ? [st.description] : []),
        photos: (data.sitePhotos[d.dayNumber] ?? []).map(p => ({ url: p.url, name: p.name })),
      }
    }),
    included: withStandard(included.length ? included : quote.included.map(heading => ({ heading, text: null })), data.standard.included),
    notIncluded: withStandard(coverNotIncluded(data.exclusions, ownHotelsNote(data.ownHotels), data.leftOut), data.standard.notIncluded),
    party: quote.party,
    guideLanguage: data.language,
    priceRows: (quote.priceRows ?? []).map(r => r.label),
    saleName: quote.sale?.name ?? null,
    clientNotes: quote.clientNotes?.trim() || null,
    versionLabels: data.versions.options.map(v => v.label),
    totalDays,
  })
}

/**
 * The page's text with every hotel and ship of the rates written as its
 * category, until the deposit (docs/plans/HOTEL-CATEGORIES.md). Done on the
 * finished text, not the trip's facts: the written story is still checked
 * against the facts as they are, and the sender approves what is shown.
 */
export function hideNamesInPage(rule: PropertyNameRule | undefined, text: PageText): PageText {
  if (!rule?.hide) return text
  const h = (s: string) => hideNamesInText(s, rule)
  const hn = (s: string | null) => hideNamesInText(s, rule)
  return {
    ...text,
    tripName: h(text.tripName),
    welcome: text.welcome ? { heading: hn(text.welcome.heading), paragraphs: text.welcome.paragraphs.map(h) } : null,
    chapters: text.chapters.map(c => ({ ...c, title: h(c.title), summary: h(c.summary) })),
    days: text.days.map(d => ({
      ...d,
      title: h(d.title),
      subtitle: hn(d.subtitle),
      facts: d.facts.map(h),
      description: hn(d.description),
      paragraphs: d.paragraphs.map(h),
      timeline: d.timeline.map(t => ({ ...t, heading: h(t.heading), text: hn(t.text) })),
    })),
    included: text.included.map(c => ({ heading: h(c.heading), text: hn(c.text) })),
    notIncluded: text.notIncluded.map(c => ({ heading: h(c.heading), text: hn(c.text) })),
    clientNotes: hn(text.clientNotes),
  }
}

/** Every sentence of the page's own text, each once, in reading order. */
export function pageSources(text: PageText): string[] {
  const out: string[] = []
  const add = (s: string | null | undefined) => {
    const v = (s ?? '').trim()
    // Nothing to translate in "8" or "JA" (a guide language's short code).
    if (!v || !/\p{L}/u.test(v) || /^\p{Lu}{2}$/u.test(v) || out.includes(v)) return
    out.push(v)
  }
  add(text.tripName)
  text.cities.forEach(add)
  text.versionLabels.forEach(add)
  for (const g of text.glance) { add(g.label); add(g.value); add(g.note) }
  add(text.welcome?.heading)
  text.welcome?.paragraphs.forEach(add)
  for (const c of text.chapters) { add(c.title); add(c.summary) }
  for (const d of text.days) {
    add(d.title); add(d.subtitle); d.facts.forEach(add); d.paragraphs.forEach(add)
    for (const s of d.timeline) { add(s.label); add(s.heading); add(s.text) }
    d.photos.forEach(p => add(p.name))
  }
  add(text.party)
  add(text.guideLanguage)
  text.priceRows.forEach(add)
  add(text.saleName)
  for (const c of [...text.included, ...text.notIncluded]) { add(c.heading); add(c.text) }
  add(text.clientNotes)
  return out
}

/**
 * The sentences of every form the page takes before booking: with and
 * without the price (the welcome says "the price and everything it covers"
 * or "everything the trip includes").
 */
export function allPageSources(data: QuotePageData): string[] {
  const out = pageSources(quotePageText(data, { booked: false, noPrice: false }))
  for (const s of pageSources(quotePageText(data, { booked: false, noPrice: true }))) if (!out.includes(s)) out.push(s)
  // Once booked, the same link is the trip's page (stage B): its welcome differs.
  for (const s of pageSources(quotePageText(data, { booked: true, noPrice: false }))) if (!out.includes(s)) out.push(s)
  return out
}
